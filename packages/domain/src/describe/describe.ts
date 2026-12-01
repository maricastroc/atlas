import { quakeEnergyRatio } from "@atlas/core";
import type { Basis, SourceId } from "../basis.ts";
import { CLUSTERING } from "../cluster.ts";
import type { CityIndex } from "../context.ts";
import type { SeismicEvent } from "../event.ts";
import type { Moment } from "../moment.ts";
import { capitalize, clock, duration, kilometers, longDate, magnitude, NBSP, number, times } from "./format.ts";
import type { Country, MarineArea } from "./geodata.ts";
import { HISTORY, localHistory, type HistoryCatalog } from "./history.ts";
import { describePlace } from "./place.ts";
import { BOUNDARY_KM, BOUNDARY_TEXT, PLATE_NAMES, SHALLOW_KM, tectonicSetting, type PlateData } from "./plates.ts";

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
  countFloor: number;
}

const SOURCE_NAME: Record<SourceId, string> = { usgs: "USGS", emsc: "EMSC" };
const year = (time: number) => new Date(time).getUTCFullYear();
const dayMonthYear = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const COMPLETENESS = `O catálogo só está completo para tremores de ${magnitude(HISTORY.complete[0]!.magnitude)} ou mais desde ${HISTORY.complete[0]!.from.slice(0, 4)}, de ${magnitude(HISTORY.complete[1]!.magnitude)} ou mais desde ${HISTORY.complete[1]!.from.slice(0, 4)} e de ${magnitude(HISTORY.complete[2]!.magnitude)} ou mais desde ${HISTORY.complete[2]!.from.slice(0, 4)}, e a busca respeita esses limites.`;

export function momentEvents(moment: Moment, events: readonly SeismicEvent[]): SeismicEvent[] {
  const keys = new Set(moment.observationKeys);
  return events.filter((event) => event.members.some((member) => keys.has(member))).sort((a, b) => a.time - b.time);
}

export function describeMoment(moment: Moment, members: readonly SeismicEvent[], context: DescriptionContext): MomentDescription {
  const anchor = members.find((event) => event.members.includes(moment.anchor.eventId)) ?? members.find((event) => event.id === moment.anchor.eventId) ?? members[0]!;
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
  add("place", "calculated", "lugar", place.sentence, "Cidade de 15 mil habitantes ou mais mais próxima, pelo GeoNames, e mares do Natural Earth.");
  const cityDistance = place.city ? add("cityDistance", "calculated", `até ${place.city.name}`, kilometers(place.city.distanceKm), "Distância do epicentro até a cidade, pela superfície da Terra.") : null;

  const zone = place.city?.timezone ?? null;
  const timeZone = zone ?? "UTC";
  const when = add(
    "localTime",
    "calculated",
    zone ? "hora local" : "UTC",
    `${capitalize(longDate(anchor.time, timeZone, true))}, às ${clock(anchor.time, timeZone)}${zone ? ", hora local" : " UTC"}`,
    zone ? `Fuso ${zone}, o da cidade de referência.` : "No mar, longe de cidades, não há hora local. A hora vai em UTC, o tempo universal.",
  );
  const lede = `${when.display}.`;

  const paragraphs: Paragraph[] = [];
  const say = (text: string, bases: Basis[]) => paragraphs.push({ text, bases: [...new Set(bases)] });
  const depthClass = anchor.depthKm === null ? "" : anchor.depthKm < SHALLOW_KM ? " Foi um tremor raso." : anchor.depthKm < 300 ? " Foi um tremor de profundidade intermediária." : " Foi um tremor profundo.";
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
    const floor = add("countFloor", "observed", "magnitude mínima contada", magnitude(context.countFloor), "Abaixo disso, as fontes não registram todos os tremores em todo o planeta, então a contagem para aí.");
    const count = add("aftershocks", "observed", `réplicas de ${floor.display} ou mais`, number(aftershocks.length), `Tremores de magnitude ${floor.display} ou mais registrados depois do principal, na janela de Gardner e Knopoff. ${observed}`);
    const parts = [`${ongoing ? "Até agora, as fontes registraram" : "As fontes registraram"} ${count.display}${NBSP}${aftershocks.length === 1 ? "réplica" : "réplicas"} de magnitude ${floor.display} ou mais.`];
    const biggest = largest(aftershocks);
    if (biggest) {
      const m = add("largestAftershock", "observed", "maior réplica", magnitude(biggest.magnitude), observed);
      const delay = add("largestAftershockDelay", "calculated", "", duration(biggest.time - anchor.time), "Diferença entre os instantes registrados.");
      parts.push(`A maior, de magnitude ${m.display}, veio ${delay.display} depois.`);
    }
    const before = largest(foreshocks.filter((event) => anchor.time - event.time <= 14 * 86_400_000 && event.magnitude >= anchor.magnitude - 2));
    if (before) {
      const beforeFact = add("foreshock", "observed", "tremor anterior", magnitude(before.magnitude), observed);
      const lead = add("foreshockLead", "calculated", "", duration(anchor.time - before.time), "Diferença entre os instantes registrados.");
      parts.push(`Um tremor de magnitude ${beforeFact.display} tinha atingido a mesma área ${lead.display} antes.`);
    }
    const reference = largest([...(biggest ? [biggest] : []), ...(before ? [before] : [])]);
    const ratio = reference ? quakeEnergyRatio(anchor.magnitude, reference.magnitude) : 0;
    if (reference && ratio >= 2) {
      const mixed = anchor.magnitudeType !== null && reference.magnitudeType !== null && anchor.magnitudeType.toLowerCase() !== reference.magnitudeType.toLowerCase();
      const energy = add(
        "energy",
        mixed ? "approximate" : "calculated",
        "vezes a energia",
        times(ratio),
        mixed
          ? `A energia cresce cerca de 32 vezes a cada ponto de magnitude. É aproximado, porque as duas magnitudes são de tipos diferentes (${anchor.magnitudeType} e ${reference.magnitudeType}).`
          : "A energia cresce cerca de 32 vezes a cada ponto de magnitude.",
      );
      parts.push(`O tremor principal liberou cerca de ${energy.display} vezes a energia do tremor de ${magnitude(reference.magnitude)} ${reference.time > anchor.time ? "que veio depois" : "que veio antes"}.`);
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
      `${ongoing ? "Até agora, as fontes registraram" : "As fontes registraram"} ${count.display}${NBSP}tremores de magnitude ${low.display} a ${high.display} em ${span.display}. Nenhum se destaca dos outros. Por isso o conjunto é chamado de enxame, e não de sequência.`,
      ["observed", "calculated"],
    );
  }

  let historyFact: Fact | null = null;
  let firstOfItsSize = false;
  const history = localHistory(context.history, anchor.position, anchor.magnitude, Math.max(moment.openedAt, anchor.time - CLUSTERING.foreshockDays * 86_400_000) - 3_600_000);
  if (history) {
    const radius = add("historyRadius", "calculated", "raio da busca", kilometers(history.radiusKm), "Raio usado na busca no catálogo.");
    const detail = `Busca no catálogo do USGS até ${dayMonthYear.format(history.until)}. ${COMPLETENESS}`;
    const since = add("historySince", "calculated", "início da busca", String(year(history.referenceSince)), detail);
    const countSince = history.thresholdSince === history.referenceSince ? since : add("historyCountSince", "calculated", "", String(year(history.thresholdSince)), detail);
    const threshold = add("historyThreshold", "calculated", "", magnitude(history.threshold), "Magnitude de referência da busca.");
    const reference = add("historyReference", "calculated", "", magnitude(history.reference), "Magnitude comparada na busca.");
    const asStrong = history.reference === Math.round(anchor.magnitude * 10) / 10;
    const countText =
      history.countAtLeast > 0
        ? ` Desde ${countSince.display}, o catálogo do USGS tem ${add("historyCount", "calculated", "", number(history.countAtLeast), detail).display} ${history.countAtLeast === 1 ? "tremor" : "tremores"} de magnitude ${threshold.display} ou mais nessa área.`
        : "";
    let text: string;
    if (history.lastAtLeast) {
      const recent = year(anchor.time) - year(history.lastAtLeast.time) <= 2;
      const lastYear = add("historyLastYear", "calculated", asStrong ? `último tão forte num raio de ${radius.display}` : `último de ${reference.display} ou mais num raio de ${radius.display}`, recent ? monthYear.format(history.lastAtLeast.time) : String(year(history.lastAtLeast.time)), detail);
      const lastMag = add("historyLastMagnitude", "observed", "", magnitude(history.lastAtLeast.magnitude), "Catálogo do USGS.");
      historyFact = lastYear;
      text = asStrong
        ? `Num raio de ${radius.display}, o último tremor tão forte quanto este foi em ${lastYear.display}, de magnitude ${lastMag.display}.${countText}`
        : `Num raio de ${radius.display}, o último tremor de magnitude ${reference.display} ou mais foi em ${lastYear.display}, de magnitude ${lastMag.display}.${countText}`;
    } else if (!asStrong || history.strongestBefore === null || history.countAtLeast === 0) {
      firstOfItsSize = true;
      historyFact = add("historyFirst", "calculated", `sem tremor de ${threshold.display} ou mais num raio de ${radius.display}`, `desde ${countSince.display}`, detail);
      text = `Antes deste, o catálogo do USGS não tem nenhum tremor de magnitude ${threshold.display} ou mais num raio de ${radius.display} desde ${countSince.display}.`;
    } else if (anchor.magnitude - history.strongestBefore >= HISTORY.recordMargin - 1e-9) {
      firstOfItsSize = true;
      historyFact = add("historyStrongest", "calculated", `o mais forte num raio de ${radius.display}`, `desde ${since.display}`, detail);
      text = `No catálogo do USGS, é o tremor mais forte num raio de ${radius.display} desde ${since.display}.${countText}`;
    } else {
      historyFact = add("historyAmongStrongest", "calculated", `um dos mais fortes num raio de ${radius.display}`, `desde ${since.display}`, detail);
      text = `No catálogo do USGS, é um dos tremores mais fortes num raio de ${radius.display} desde ${since.display}.${countText}`;
    }
    say(text, ["calculated", "observed"]);
  }

  if (anchor.depthKm !== null && anchor.depthKm < SHALLOW_KM) {
    const setting = tectonicSetting(context.plates, anchor.position);
    if (setting.boundary) {
      const [a, b] = setting.boundary.plates;
      const text = `O epicentro fica perto da fronteira entre a ${PLATE_NAMES[a] ?? a} e a ${PLATE_NAMES[b] ?? b}, ${BOUNDARY_TEXT[setting.boundary.kind]}.`;
      add("plates", "calculated", "placas", text, `Modelo de placas PB2002 (Bird, 2003). Só para tremores rasos, a menos de ${kilometers(SHALLOW_KM)} de profundidade, com uma fronteira a até ${kilometers(BOUNDARY_KM)}.`);
      say(text, ["calculated"]);
    }
  }

  const reports =
    anchor.feltReports && anchor.feltReports > 0
      ? add(
          "feltReports",
          "observed",
          "relatos de quem sentiu",
          number(anchor.feltReports),
          "Relatos enviados ao USGS pelo formulário Did You Feel It?. Fora dos Estados Unidos o formulário é pouco usado, então poucos relatos não querem dizer que pouca gente sentiu.",
        )
      : null;
  if (reports) say(`O USGS recebeu ${reports.display}${NBSP}${anchor.feltReports === 1 ? "relato" : "relatos"} de quem sentiu o tremor.`, ["observed"]);
  if (anchor.tsunamiFlag) {
    say(
      "O USGS marcou o tremor com o indicador de tsunami, que liga o registro às informações dos centros de alerta. O indicador não quer dizer que houve tsunami. Os alertas vêm dos centros oficiais de cada região.",
      ["observed"],
    );
  }

  const count = moment.kind === "sequence" ? facts.find((fact) => fact.id === "aftershocks") : moment.kind === "swarm" ? facts.find((fact) => fact.id === "swarmCount") : null;
  const highlights = [mag, count, historyFact, reports, depth, cityDistance].filter((fact): fact is Fact => Boolean(fact)).slice(0, 4);

  const title =
    moment.kind === "sequence"
      ? `Tremor de ${mag.display} e réplicas ${place.short}`
      : moment.kind === "swarm"
        ? `Enxame de tremores ${place.short}`
        : moment.reasons.includes("rare") && !moment.reasons.includes("strong") && firstOfItsSize
          ? `Um tremor raro ${place.short}`
          : `Tremor de magnitude ${mag.display} ${place.short}`;

  const sheets = ["terremoto", "magnitude", ...(depth ? ["profundidade"] : []), "ondas-sismicas", ...(moment.kind === "sequence" ? ["replicas"] : []), ...(moment.kind === "swarm" ? ["enxame-sismico"] : [])];
  return { title: capitalize(title), lede, paragraphs, highlights, facts, sheets, sources, place: place.label, timeZone };
}
