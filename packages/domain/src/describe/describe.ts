import { quakeEnergyRatio } from "@atlas/core";
import type { Basis, SourceId } from "../basis.ts";
import type { CityIndex } from "../context.ts";
import { feltRadiusKm } from "../context.ts";
import type { SeismicEvent } from "../event.ts";
import type { Moment } from "../moment.ts";
import { capitalize, clock, duration, kilometers, longDate, magnitude, number, people, times } from "./format.ts";
import type { Country, MarineArea } from "./geodata.ts";
import { localHistory, type HistoryCatalog } from "./history.ts";
import { localLight, solarOffsetZone } from "./light.ts";
import { describePlace, largestCityWithin, PLACE } from "./place.ts";
import { BOUNDARY_KM, BOUNDARY_TEXT, PLATE_NAMES, tectonicSetting, type PlateData } from "./plates.ts";

export interface Fact {
  id: string;
  basis: Basis;
  label: string;
  display: string;
  detail: string;
}

export interface Paragraph {
  text: string;
  bases: Basis[];
}

export interface MomentDescription {
  title: string;
  lede: string;
  paragraphs: Paragraph[];
  highlights: Fact[];
  facts: Fact[];
  sheets: string[];
  sources: SourceId[];
  place: string;
  timeZone: string;
}

export interface DescriptionContext {
  cities: CityIndex;
  marine: readonly MarineArea[];
  countries: readonly Country[];
  plates: PlateData;
  history: HistoryCatalog;
  now: number;
}

const SOURCE_NAME: Record<SourceId, string> = { usgs: "USGS", emsc: "EMSC" };
const year = (time: number) => new Date(time).getUTCFullYear();

export function momentEvents(moment: Moment, events: readonly SeismicEvent[]): SeismicEvent[] {
  const keys = new Set(moment.observationKeys);
  return events.filter((event) => event.members.some((member) => keys.has(member))).sort((a, b) => a.time - b.time);
}

export function describeMoment(moment: Moment, members: readonly SeismicEvent[], context: DescriptionContext): MomentDescription {
  const anchor = members.find((event) => event.id === moment.anchor.eventId) ?? members[0]!;
  const facts: Fact[] = [];
  const add = (id: string, basis: Basis, label: string, display: string, detail: string): Fact => {
    const fact = { id, basis, label, display, detail };
    facts.push(fact);
    return fact;
  };
  const sources = anchor.sources;
  const sourceText = sources.map((source) => SOURCE_NAME[source]).join(" e ");
  const observed = `Registro ${sources.map((source) => `do ${SOURCE_NAME[source]}`).join(" e ")}, ${anchor.review === "reviewed" ? "já revisado" : "ainda preliminar"}.`;

  const mag = add("magnitude", "observed", "magnitude", magnitude(anchor.magnitude), observed);
  const depth = anchor.depthKm === null ? null : add("depth", "observed", "de profundidade", kilometers(anchor.depthKm), observed);
  const place = describePlace(anchor.position, context.cities, context.marine, context.countries);
  add("place", "calculated", "lugar", place.sentence, `Cidade de ${number(PLACE.minPopulation / 1000)} mil habitantes ou mais mais próxima, pelo GeoNames, e mares do Natural Earth.`);

  const solar = !place.city?.timezone;
  const timeZone = place.city?.timezone ?? solarOffsetZone(anchor.position[0]);
  const withYear = year(anchor.time) !== year(context.now);
  const when = add("localTime", "calculated", solar ? "hora solar" : "hora local", `${capitalize(longDate(anchor.time, timeZone, withYear))}, ${clock(anchor.time, timeZone)}`, solar ? "Hora pelo fuso teórico da longitude, porque não há cidade perto." : `Fuso ${timeZone}, da cidade mais próxima.`);
  const light = localLight(anchor.position, anchor.time);
  const degrees = `${number(Math.abs(Math.round(light.elevation)))}°`;
  const sun = add("sun", "calculated", "altura do Sol", degrees, "Posição do Sol calculada para o epicentro, no instante do tremor.");
  const after = (minutes: number) => add("sunCrossing", "calculated", "", duration(minutes * 60_000), "Calculado minuto a minuto a partir da posição do Sol.").display;
  const lightText =
    light.state === "day"
      ? `Era dia, com o Sol a ${sun.display} de altura.`
      : light.state === "low"
        ? `O Sol estava baixo, a ${sun.display} do horizonte.${light.sunset !== null ? ` Ele se pôs ${after(light.sunset)} depois.` : ""}`
        : light.state === "twilight"
          ? `Estava escuro, com o Sol ${sun.display} abaixo do horizonte.${light.sunrise !== null ? ` Ele nasceu ${after(light.sunrise)} depois.` : ""}`
          : `Era noite.${light.sunrise !== null ? ` O Sol nasceu ${after(light.sunrise)} depois.` : ""}`;
  const lede = `${when.display}${solar ? " pela hora solar" : " no horário local"}. ${lightText}`;

  const paragraphs: Paragraph[] = [];
  const say = (text: string, bases: Basis[]) => paragraphs.push({ text, bases: [...new Set(bases)] });
  const depthClass = anchor.depthKm === null ? "" : anchor.depthKm < 70 ? " Foi um tremor raso." : anchor.depthKm < 300 ? " Foi um tremor de profundidade intermediária." : " Foi um tremor profundo.";
  say(
    `${sources.length > 1 ? "O USGS e o EMSC registraram" : `O ${sourceText} registrou`} um tremor de magnitude ${mag.display}${depth ? `, a ${depth.display} de profundidade` : ""}.${depthClass} O epicentro fica ${place.sentence}.`,
    ["observed", "calculated"],
  );

  const others = members.filter((event) => event !== anchor);
  const aftershocks = others.filter((event) => event.time > anchor.time);
  const foreshocks = others.filter((event) => event.time < anchor.time);
  const largest = (list: readonly SeismicEvent[]) => list.reduce<SeismicEvent | null>((best, event) => (!best || event.magnitude > best.magnitude ? event : best), null);
  const ongoing = moment.stage === "ongoing";
  if (moment.kind === "sequence") {
    const count = add("aftershocks", "observed", "réplicas registradas", number(aftershocks.length), `Tremores registrados depois do principal, na janela de Gardner e Knopoff. ${observed}`);
    const biggest = largest(aftershocks);
    const parts = [`${ongoing ? "Até agora foram registradas" : "Foram registradas"} ${count.display} réplicas.`];
    if (biggest) {
      const m = add("largestAftershock", "observed", "maior réplica", magnitude(biggest.magnitude), observed);
      const delay = add("largestAftershockDelay", "calculated", "", duration(biggest.time - anchor.time), "Diferença entre os instantes registrados.");
      parts.push(`A maior, de magnitude ${m.display}, veio ${delay.display} depois.`);
    }
    const before = largest(foreshocks.filter((event) => anchor.time - event.time <= 14 * 86_400_000 && event.magnitude >= anchor.magnitude - 2));
    let beforeFact: Fact | null = null;
    if (before) {
      beforeFact = add("foreshock", "observed", "tremor anterior", magnitude(before.magnitude), observed);
      const lead = add("foreshockLead", "calculated", "", duration(anchor.time - before.time), "Diferença entre os instantes registrados.");
      parts.push(`${capitalize(lead.display)} antes, um tremor de ${beforeFact.display} tinha atingido a mesma área.`);
    }
    const reference = largest([...(biggest ? [biggest] : []), ...(before ? [before] : [])]);
    if (reference && reference.magnitude < anchor.magnitude) {
      const ratio = add("energy", "calculated", "vezes a energia", times(quakeEnergyRatio(anchor.magnitude, reference.magnitude)), "A energia cresce cerca de 32 vezes a cada ponto de magnitude.");
      parts.push(`O tremor principal liberou cerca de ${ratio.display} vezes a energia do tremor de ${magnitude(reference.magnitude)} ${reference.time > anchor.time ? "que veio depois" : "que veio antes"}.`);
    }
    say(parts.join(" "), ["observed", "calculated"]);
  }
  if (moment.kind === "swarm") {
    const count = add("swarmCount", "observed", "tremores", number(members.length), observed);
    const smallest = members.reduce((min, event) => Math.min(min, event.magnitude), Infinity);
    const low = add("swarmMin", "observed", "", magnitude(smallest), observed);
    const high = add("swarmMax", "observed", "", magnitude(largest(members)!.magnitude), observed);
    const span = add("swarmSpan", "calculated", "", duration(members[members.length - 1]!.time - members[0]!.time), "Do primeiro ao último tremor registrado.");
    say(
      `${ongoing ? "Até agora foram" : "Foram"} ${count.display} tremores de magnitude ${low.display} a ${high.display} em ${span.display}. Nenhum se destaca dos outros. Por isso o conjunto é chamado de enxame, e não de sequência.`,
      ["observed", "calculated"],
    );
  }

  const history = localHistory(context.history, anchor.position, anchor.magnitude, moment.openedAt - 3_600_000);
  const radius = add("historyRadius", "calculated", "raio da busca", kilometers(history.radiusKm), "Raio usado na busca no catálogo.");
  const until = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(history.until);
  const since = add("historySince", "calculated", "início do catálogo", String(year(history.since)), `Busca no catálogo do USGS, de ${year(history.since)} até ${until}. De 1900 a 1972, o catálogo usado só tem tremores de magnitude 6,5 ou mais.`);
  const threshold = add("historyThreshold", "calculated", "", magnitude(history.threshold), "Magnitude de referência da busca.");
  let historyText: string;
  let historyFact: Fact;
  if (history.countAtLeast === 0) {
    historyFact = add("historyFirst", "calculated", `sem tremor de ${threshold.display} ou mais num raio de ${radius.display}`, `desde ${since.display}`, since.detail);
    historyText = `Antes deste, o catálogo do USGS não tem nenhum tremor de magnitude ${threshold.display} ou mais num raio de ${radius.display} desde ${since.display}.`;
  } else if (!history.lastAsStrong) {
    historyFact = add("historyStrongest", "calculated", `o mais forte num raio de ${radius.display}`, `desde ${since.display}`, since.detail);
    historyText = `No catálogo do USGS, é o tremor mais forte num raio de ${radius.display} desde ${since.display}.`;
  } else {
    const recent = year(anchor.time) - year(history.lastAsStrong.time) <= 2;
    const lastWhen = recent ? new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(history.lastAsStrong.time) : String(year(history.lastAsStrong.time));
    const lastYear = add("historyLastYear", "calculated", `último tão forte num raio de ${radius.display}`, lastWhen, since.detail);
    const lastMag = add("historyLastMagnitude", "observed", "", magnitude(history.lastAsStrong.magnitude), "Catálogo do USGS.");
    historyFact = lastYear;
    historyText = `Num raio de ${radius.display}, o último tremor tão forte quanto este foi em ${lastYear.display}, de magnitude ${lastMag.display}.`;
    if (history.countAtLeast > 1) {
      const count = add("historyCount", "calculated", "", number(history.countAtLeast), since.detail);
      historyText += ` Desde ${since.display}, o catálogo do USGS tem ${count.display} tremores de magnitude ${threshold.display} ou mais nessa área.`;
    }
  }
  const setting = tectonicSetting(context.plates, anchor.position);
  let plateText = "";
  if (setting.boundary) {
    const [a, b] = setting.boundary.plates;
    plateText = ` O epicentro fica perto da fronteira entre a ${PLATE_NAMES[a] ?? a} e a ${PLATE_NAMES[b] ?? b}, ${BOUNDARY_TEXT[setting.boundary.kind]}.`;
  } else if (setting.plate) {
    plateText = ` O epicentro fica no interior da ${PLATE_NAMES[setting.plate] ?? setting.plate}, a mais de ${kilometers(BOUNDARY_KM)} de uma fronteira entre placas.`;
  }
  if (plateText) add("plates", "calculated", "placas", plateText.trim(), `Modelo de placas PB2002 (Bird, 2003). Fronteira considerada a até ${kilometers(BOUNDARY_KM)}.`);
  say(`${historyText}${plateText}`, ["calculated", "observed"]);

  const radiusKm = feltRadiusKm(anchor.magnitude);
  const capped = radiusKm >= 500;
  const exposure = largestCityWithin(context.cities, anchor.position, anchor.depthKm, radiusKm);
  const felt = add("feltRadius", "approximate", capped ? "raio considerado" : "raio em que costuma ser sentido", `≈ ${kilometers(radiusKm)}`, `Estimativa simples pela magnitude, limitada a ${kilometers(500)}. Não considera a profundidade nem o terreno.`);
  const reach = felt.display.replace("≈ ", "");
  const clause = capped ? "" : ", a distância em que um tremor desse tamanho costuma ser sentido, numa estimativa simples";
  const city = add("cityThreshold", "calculated", "", `${number(PLACE.minPopulation / 1000)} mil habitantes ou mais`, "").display;
  const population =
    exposure.population > 0
      ? add("population", "approximate", capped ? `a até ${reach}` : "no raio em que costuma ser sentido", `≈ ${people(exposure.population)}`, `Soma das cidades de ${city}, pelo GeoNames.`)
      : add("population", "approximate", `cidade de ${city} ${capped ? `a até ${reach}` : "no raio em que costuma ser sentido"}`, "nenhuma", `Nenhuma cidade de ${city} no raio.`);
  const peopleText =
    exposure.population > 0
      ? `Cerca de ${population.display.replace("≈ ", "")} moram a até ${reach} do epicentro${clause}.`
      : `Nenhuma cidade com ${city} fica a até ${reach} do epicentro${clause}.`;
  const reports = anchor.feltReports && anchor.feltReports > 0 ? add("feltReports", "observed", "relatos de quem sentiu", number(anchor.feltReports), "Relatos enviados ao USGS pelo formulário Did You Feel It?.") : null;
  say(`${peopleText}${reports ? ` ${reports.display} pessoas contaram ao USGS que sentiram o tremor.` : ""}`, reports ? ["approximate", "observed"] : ["approximate"]);
  if (anchor.tsunamiFlag) {
    say(
      "O USGS marcou o tremor com o indicador de tsunami, que liga o registro às informações dos centros de alerta. O indicador não quer dizer que houve tsunami. Os alertas vêm dos centros oficiais de cada região.",
      ["observed"],
    );
  }

  const count = moment.kind === "sequence" ? facts.find((fact) => fact.id === "aftershocks") : moment.kind === "swarm" ? facts.find((fact) => fact.id === "swarmCount") : depth;
  const highlights = [mag, count ?? depth, historyFact, population].filter((fact): fact is Fact => Boolean(fact));

  const big = exposure.largest;
  const bigDistance = big ? add("bigCityDistance", "calculated", "", kilometers(big.distanceKm), "Distância até o epicentro.") : null;
  const title =
    moment.kind === "sequence"
      ? `Tremor de ${mag.display} e ${facts.find((fact) => fact.id === "aftershocks")!.display} réplicas ${place.short}`
      : moment.kind === "swarm"
        ? `${facts.find((fact) => fact.id === "swarmCount")!.display} tremores sem um principal ${place.short}`
        : moment.reasons.includes("strong")
          ? `Tremor de magnitude ${mag.display} ${place.short}`
          : moment.reasons.includes("exposed") && big && bigDistance && big.name !== place.city?.name
            ? `Tremor de ${mag.display} a ${bigDistance.display} de ${big.name}, ${big.country}`
            : moment.reasons.includes("rare") && history.countAtLeast === 0
              ? `Um tremor raro ${place.short}`
              : `Tremor de magnitude ${mag.display} ${place.short}`;

  const sheets = ["terremoto", "magnitude", ...(depth ? ["profundidade"] : []), "ondas-sismicas", ...(moment.kind === "sequence" ? ["replicas"] : []), ...(moment.kind === "swarm" ? ["enxame-sismico"] : [])];
  return { title: capitalize(title), lede, paragraphs, highlights, facts, sheets, sources, place: place.label, timeZone };
}
