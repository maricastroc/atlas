import { quakeEnergyRatio } from "@atlas/core";
import type { Basis, SourceId } from "../basis.ts";
import type { CityIndex } from "../context.ts";
import type { SeismicEvent } from "../event.ts";
import { HISTORY, historyUntil, localHistory, type HistoryCatalog } from "../history.ts";
import type { Moment } from "../moment.ts";
import { capitalize, clock, duration, kilometers, longDate, magnitude, NBSP, number, times } from "./format.ts";
import type { Country, MarineArea } from "./geodata.ts";
import { nameNote, namedQuake } from "./named.ts";
import { describePlace, type PlaceDescription } from "./place.ts";
import { BOUNDARY_KM, BOUNDARY_TEXT, INTERIOR, PLATE_NAMES, plateInterior, SHALLOW_KM, tectonicSetting, type PlateData } from "./plates.ts";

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
  country: string | null;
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

export const TITLE = { strong: 6, great: 7, nearKm: 60, feltReports: 100, deepKm: 300, rareYears: 5, maxChars: 55 };
const year = (time: number) => new Date(time).getUTCFullYear();
const dayMonthYear = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const COMPLETENESS = `O catálogo só está completo para tremores de ${magnitude(HISTORY.complete[0]!.magnitude)} ou mais desde ${HISTORY.complete[0]!.from.slice(0, 4)}, de ${magnitude(HISTORY.complete[1]!.magnitude)} ou mais desde ${HISTORY.complete[1]!.from.slice(0, 4)} e de ${magnitude(HISTORY.complete[2]!.magnitude)} ou mais desde ${HISTORY.complete[2]!.from.slice(0, 4)}, e a busca respeita esses limites.`;

export function wherePhrase(place: PlaceDescription): string {
  const cityName = place.reference?.name ?? place.city?.name ?? null;
  const cityKm = place.reference?.distanceKm ?? place.city?.distanceKm ?? 0;
  if (!cityName || (!place.reference && place.sea)) return place.short;
  return cityKm <= TITLE.nearKm ? `perto de ${cityName}` : place.sea ? `ao largo de ${cityName}` : `a ${kilometers(cityKm)} de ${cityName}`;
}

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
  const place = describePlace(anchor.position, context.cities, context.marine, context.countries, anchor.magnitude, anchor.place);
  add("place", "calculated", "lugar", place.sentence, "Cidade de 15 mil habitantes ou mais mais próxima, pelo GeoNames, e mares do Natural Earth.");
  const cityDistance = place.city ? add("cityDistance", "calculated", `até ${place.city.name}`, kilometers(place.city.distanceKm), "Distância do epicentro até a cidade, pela superfície da Terra.") : null;
  if (place.reference && place.reference.name !== place.city?.name) {
    add(
      "referenceDistance",
      "calculated",
      `até ${place.reference.name}`,
      kilometers(place.reference.distanceKm),
      "Distância do epicentro até a cidade do título. É a cidade que pesa mais quando a população é dividida pelo quadrado da distância, primeiro a até 50, 100 ou 200 km, conforme a magnitude, depois a até 300 km.",
    );
  }

  const zone = place.city?.timezone ?? null;
  const timeZone = zone ?? "UTC";
  const when = add(
    "localTime",
    "calculated",
    zone ? "hora local" : "UTC",
    `${capitalize(longDate(anchor.time, timeZone, true))}, às ${clock(anchor.time, timeZone)}${zone ? ", hora local" : " UTC"}`,
    zone ? `Fuso ${zone}, o da cidade de referência.` : "No mar, longe de cidades, não há hora local. A hora vai em UTC, o tempo universal.",
  );

  const paragraphs: Paragraph[] = [];
  const say = (text: string, bases: Basis[]) => paragraphs.push({ text, bases: [...new Set(bases)] });
  const depthClass = anchor.depthKm === null ? "" : anchor.depthKm < SHALLOW_KM ? " Foi um tremor raso." : anchor.depthKm < 300 ? " Foi um tremor de profundidade intermediária." : " Foi um tremor profundo.";
  say(
    `${sources.length > 1 ? "O USGS e o EMSC registraram" : `O ${sourceText} registrou`} um tremor de magnitude ${mag.display}${depth ? `, a ${depth.display} de profundidade` : ""}.${depthClass} O epicentro fica ${place.sentence}.`,
    ["observed", "calculated"],
  );

  const parentTime = moment.evidence.parentTime;
  const inherited = parentTime !== undefined;
  if (inherited) {
    const parentMag = add("parentMagnitude", "observed", "terremoto anterior", magnitude(moment.evidence.parentMagnitude!), "Catálogo do USGS.");
    const parentDate = add("parentDate", "observed", "", dayMonthYear.format(parentTime), "Catálogo do USGS, em UTC.");
    const parentDistance = add("parentDistance", "calculated", "", kilometers(moment.evidence.parentDistanceKm!), "Distância entre os dois epicentros, pela superfície da Terra.");
    say(
      `O tremor fica na área e no período das réplicas de um terremoto maior, de magnitude ${parentMag.display}, em ${parentDate.display}, com epicentro a ${parentDistance.display} daqui. Pela distância e pelo tempo, o Atlas o considera uma provável réplica daquele terremoto.`,
      ["observed", "calculated"],
    );
  }

  const others = members.filter((event) => event !== anchor);
  const allAfter = others.filter((event) => event.time > anchor.time);
  const aftershocks = allAfter.filter((event) => event.magnitude >= context.countFloor);
  const smaller = allAfter.length - aftershocks.length;
  const foreshocks = others.filter((event) => event.time < anchor.time);
  const largest = (list: readonly SeismicEvent[]) => list.reduce<SeismicEvent | null>((best, event) => (!best || event.magnitude > best.magnitude ? event : best), null);
  const ongoing = moment.stage === "ongoing";
  if (moment.kind === "sequence" || (moment.kind === "notable" && aftershocks.length > 0)) {
    const floor = add("countFloor", "observed", "magnitude mínima contada", Number.isInteger(context.countFloor) ? number(context.countFloor) : magnitude(context.countFloor), "A partir dessa magnitude, as fontes registram as réplicas em quase todo o planeta, então a contagem se compara entre regiões.");
    const count = add(
      "aftershocks",
      "calculated",
      inherited ? `tremores de ${floor.display} ou mais depois dele` : `prováveis réplicas de ${floor.display} ou mais`,
      number(aftershocks.length),
      `Tremores de magnitude ${floor.display} ou mais registrados depois ${inherited ? "deste" : "do principal"}, dentro da janela de espaço e tempo de Gardner e Knopoff.${smaller > 0 ? ` As redes também registraram ${number(smaller)} ${smaller === 1 ? "tremor menor" : "tremores menores"}, que não entram na conta porque a cobertura muda muito de uma região para outra.` : ""} ${observed}`,
    );
    const parts = [
      inherited
        ? `${ongoing ? "Até agora, depois dele," : "Depois dele,"} as fontes registraram ${count.display}${NBSP}${aftershocks.length === 1 ? "tremor" : "tremores"} de magnitude ${floor.display} ou mais na mesma área.`
        : `${ongoing ? "Até agora, as fontes registraram" : "As fontes registraram"} ${count.display}${NBSP}${aftershocks.length === 1 ? "provável réplica" : "prováveis réplicas"} de magnitude ${floor.display} ou mais.`,
    ];
    const biggest = largest(allAfter);
    if (biggest) {
      const m = add("largestAftershock", "observed", "maior réplica", magnitude(biggest.magnitude), observed);
      const delay = add("largestAftershockDelay", "calculated", "", duration(biggest.time - anchor.time), "Diferença entre os instantes registrados.");
      parts.push(`${inherited ? "O maior" : "A maior"}, de magnitude ${m.display}, veio ${delay.display} depois.`);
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
      parts.push(`${inherited ? "Este tremor" : "O tremor principal"} liberou cerca de ${energy.display} vezes a energia do tremor de ${magnitude(reference.magnitude)} ${reference.time > anchor.time ? "que veio depois" : "que veio antes"}.`);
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
  const local = localHistory(context.history, anchor.position, anchor.magnitude, historyUntil(context.history, moment.openedAt));
  if (local) {
    const radius = add("historyRadius", "calculated", "raio da busca", kilometers(local.radiusKm), "Raio usado na busca no catálogo.");
    const detail = `Busca no catálogo do USGS até ${dayMonthYear.format(local.until)}. As réplicas ficam de fora, separadas pelo mesmo método dos momentos: cada sequência conta uma vez, pelo tremor principal. ${COMPLETENESS}`;
    const since = add("historySince", "calculated", "início da busca", String(year(local.since)), detail);
    const compared = add("historyMagnitude", "calculated", "", magnitude(local.magnitude), `Magnitude comparada na busca. Abaixo de ${magnitude(HISTORY.floor)}, a comparação é com ${magnitude(HISTORY.floor)}, o menor tamanho que o catálogo guarda.`);
    let text: string;
    if (local.last) {
      const count = add("historyCount", "calculated", "", number(local.count), detail);
      const recent = year(anchor.time) - year(local.last.time) <= 2;
      const lastYear = add("historyLastYear", "calculated", `último de ${compared.display} ou mais num raio de ${radius.display}`, recent ? monthYear.format(local.last.time) : String(year(local.last.time)), detail);
      const lastMag = add("historyLastMagnitude", "observed", "", magnitude(local.last.magnitude), "Catálogo do USGS.");
      historyFact = lastYear;
      text =
        local.count === 1
          ? `Desde ${since.display}, o catálogo do USGS tem um só tremor de magnitude ${compared.display} ou mais num raio de ${radius.display}, sem contar réplicas. Foi em ${lastYear.display}, de magnitude ${lastMag.display}.`
          : `Desde ${since.display}, o catálogo do USGS tem ${count.display}${NBSP}tremores de magnitude ${compared.display} ou mais num raio de ${radius.display}, sem contar réplicas. O último foi em ${lastYear.display}, de magnitude ${lastMag.display}.`;
    } else {
      historyFact = add("historyNone", "calculated", `sem tremor de ${compared.display} ou mais num raio de ${radius.display}`, `desde ${since.display}`, detail);
      text = `Antes deste, o catálogo do USGS não tem nenhum tremor de magnitude ${compared.display} ou mais num raio de ${radius.display} desde ${since.display}, sem contar réplicas.`;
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
    } else {
      const inside = plateInterior(context.plates, context.history, anchor.position, setting.plate);
      if (inside) {
        const far = add("boundaryDistance", "calculated", "até a fronteira de placas mais próxima", kilometers(Math.round(inside.boundaryKm / 100) * 100), "Distância até o trecho de fronteira mais próximo do modelo PB2002, arredondada para centenas de quilômetros.");
        const text = `O epicentro fica no interior da ${PLATE_NAMES[inside.plate] ?? inside.plate}, a cerca de ${far.display} da fronteira de placas mais próxima.`;
        add(
          "plates",
          "calculated",
          "placas",
          text,
          `Modelo de placas PB2002 (Bird, 2003). Só para tremores rasos, a mais de ${kilometers(INTERIOR.boundaryKm)} de qualquer fronteira, num lugar com menos de ${INTERIOR.recentFewerThan} tremores principais de ${magnitude(INTERIOR.recentMagnitude)} ou mais a até ${kilometers(HISTORY.radiusKm)} desde 2000 e nenhum de ${number(INTERIOR.greatMagnitude)} ou mais desde 1900. Assim faixas largas de colisão, como o Tibete, não são chamadas de interior.`,
        );
        say(text, ["calculated"]);
      }
    }
  }

  const reports =
    anchor.feltReports && anchor.feltReports > 0
      ? add(
          "feltReports",
          "observed",
          anchor.feltReports === 1 ? "disse ter sentido" : "disseram ter sentido",
          number(anchor.feltReports),
          "Respostas ao questionário Did You Feel It?, do USGS. Fora dos Estados Unidos o questionário é pouco usado, então poucas respostas não querem dizer que pouca gente sentiu.",
        )
      : null;
  if (reports) say(`No questionário do USGS, ${reports.display}${NBSP}${anchor.feltReports === 1 ? "pessoa disse" : "pessoas disseram"} ter sentido o tremor.`, ["observed"]);
  if (anchor.tsunamiFlag) {
    say(
      "O USGS marcou o tremor com o indicador de tsunami, que liga o registro às informações dos centros de alerta. O indicador não quer dizer que houve tsunami. Os alertas vêm dos centros oficiais de cada região.",
      ["observed"],
    );
  }

  const fact = (id: string) => facts.find((entry) => entry.id === id) ?? null;
  const country = place.reference?.country ?? (place.sea ? null : (place.city?.country ?? null));
  const reference = place.reference;
  const where = wherePhrase(place);
  const size = anchor.magnitude >= TITLE.great ? "grande terremoto" : anchor.magnitude >= TITLE.strong ? "tremor forte" : "tremor";
  const felt = anchor.feltReports ?? 0;
  const isFelt = moment.reasons.includes("significant") && felt >= TITLE.feltReports;
  const pager = (moment.evidence.pagerLevel ?? 0) > 0;
  const rareInText = moment.reasons.includes("rare") && (!local?.last || year(anchor.time) - year(local.last.time) >= TITLE.rareYears);
  const named = namedQuake(anchor);
  if (named) add("name", "observed", "nome", named.name, nameNote(named));

  const title = named
    ? named.name
    : moment.kind === "sequence"
      ? `Um ${size} e suas réplicas ${where}`.length <= TITLE.maxChars
        ? `Um ${size} e suas réplicas ${where}`
        : `Um ${size} ${where}`
      : moment.kind === "swarm"
        ? `Um enxame de tremores ${where}`
        : moment.reasons.includes("strong")
          ? `Um ${size} ${where}`
          : isFelt
            ? `Sentido por ${felt >= 1000 ? "milhares" : "centenas"} de pessoas ${where}`
            : rareInText
              ? `Um tremor raro ${where}`
              : pager
                ? `Um tremor com alerta de impacto ${where}`
                : `Um tremor ${where}`;

  const withoutCountry = (text: string) => (country ? text.replace(new RegExp(`, ${country}$`), "") : text);
  const plate = fact("plates");
  const robustPlate = plate && /interior da placa|dorsal oceânica|fundo do oceano|subducção/.test(plate.display) ? plate : null;
  const compactPlate = (text: string) => {
    if (/interior da placa/.test(text)) return text.replace(/^O epicentro fica no interior/, "Fica no interior");
    const found = text.match(/fronteira entre a (.+?) e a (.+?), (numa dorsal oceânica|numa falha no fundo do oceano|numa zona de subducção)/);
    if (!found) return text;
    const [, a, b, kind] = found;
    if (kind === "numa dorsal oceânica") return `Fica numa dorsal oceânica, onde a ${a} e a ${b} se afastam.`;
    if (kind === "numa zona de subducção") return `Fica numa zona de subducção, entre a ${a} e a ${b}.`;
    return `Fica numa falha no fundo do oceano, onde a ${a} e a ${b} deslizam lado a lado.`;
  };
  const historySince = fact("historySince");
  const historyMagnitude = fact("historyMagnitude");
  const historyLast = fact("historyLastYear");
  const aftershockCount = fact("aftershocks");
  const largestAfter = fact("largestAftershock");
  const depthText = depth ? `O tremor ocorreu a ${depth.display} de profundidade.` : "";
  const openings: [boolean, () => string, Fact | null][] = [
    [Boolean(named) && moment.kind !== "sequence", () => `O epicentro ficou ${place.sea && reference ? "no mar, " : ""}${where}.`, null],
    [inherited, () => `Provável réplica do terremoto de magnitude ${fact("parentMagnitude")!.display} de ${fact("parentDate")!.display}, cujo epicentro ficou a ${fact("parentDistance")!.display}.`, null],
    [
      moment.kind === "sequence" && aftershockCount !== null,
      () => `${ongoing ? "Até agora, foram registradas" : "Foram registradas"} ${aftershockCount!.display}${NBSP}prováveis réplicas de magnitude ${fact("countFloor")!.display} ou mais.${largestAfter ? ` A maior teve magnitude ${largestAfter.display}.` : ""}`,
      aftershockCount,
    ],
    [
      rareInText && historySince !== null && historyMagnitude !== null,
      () =>
        historyLast
          ? `Sem contar réplicas, o último tremor de magnitude ${historyMagnitude!.display} ou mais num raio de ${fact("historyRadius")!.display} tinha sido em ${historyLast.display}.`
          : `Sem contar réplicas, foi o primeiro tremor de magnitude ${historyMagnitude!.display} ou mais num raio de ${fact("historyRadius")!.display} desde ${historySince!.display}.`,
      historyFact,
    ],
    [isFelt && reports !== null, () => `No questionário do USGS, ${reports!.display}${NBSP}pessoas disseram ter sentido o tremor.`, reports],
    [pager, () => "O USGS deu alerta amarelo no PAGER, o sistema que estima o impacto de um terremoto.", null],
    [anchor.depthKm !== null && anchor.depthKm >= TITLE.deepKm, () => depthText, depth],
    [robustPlate !== null, () => compactPlate(robustPlate!.display), null],
    [anchor.depthKm !== null && anchor.depthKm >= SHALLOW_KM, () => depthText, depth],
    [true, () => `O epicentro ficou ${withoutCountry(place.sentence)}.`, cityDistance],
  ];
  const [, opening, used] = openings.find(([applies]) => applies)!;
  const lede = opening();

  const count = moment.kind === "sequence" ? fact("aftershocks") : moment.kind === "swarm" ? fact("swarmCount") : null;
  const inLede = (entry: Fact) => entry !== mag && (entry === used || lede.includes(entry.display));
  const highlights = [mag, count, historyFact, reports, depth, cityDistance].filter((entry): entry is Fact => Boolean(entry) && !inLede(entry!)).slice(0, 4);

  const sheets = ["terremoto", "magnitude", ...(depth ? ["profundidade"] : []), "ondas-sismicas", ...(moment.kind === "sequence" || inherited ? ["replicas"] : []), ...(moment.kind === "swarm" ? ["enxame-sismico"] : [])];
  return { title: capitalize(title), lede, paragraphs, highlights, facts, sheets, sources, place: place.label, country, timeZone };
}
