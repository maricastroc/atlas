import { angularDistance, DEG, EARTH_RADIUS_KM, script, scriptAt, travelSeconds, type Chapter, type LonLat, type Script, type ScriptPoint } from "@atlas/core";
import type { MomentPage } from "./api.ts";
import type { Basis } from "./basis.ts";
import type { Fact } from "./describe/describe.ts";
import { capitalize, magnitude as magnitudeText, number } from "./describe/format.ts";
import type { MomentKind } from "./moment.ts";

export type ReplayChapter = "antes" | "ruptura" | "onda" | "replicas" | "enxame" | "depois";

export type ReplayBeat =
  | "context"
  | "rupture"
  | "nodepth"
  | "deep"
  | "extent"
  | "energy"
  | "p"
  | "s"
  | "stations"
  | "far"
  | "reach"
  | "aftershocks"
  | "association"
  | "rarer"
  | "swarm"
  | "grouping"
  | "largest"
  | "records"
  | "old"
  | "ongoing"
  | "parent";

export const REPLAY = {
  before: 45,
  ruptureMin: 12,
  afterSurface: 6,
  waveEndDegrees: 98,
  labelDegrees: 3,
  farDegrees: 25,
  reachDegrees: 50,
  deepKm: 70,
  extentMagnitude: 8,
  oldYear: 1964,
  network: 0.9,
  waveStart: 0.2,
  gap: 1,
  lastMargin: 1.02,
  reading: { perChar: 1 / 16, pause: 1, min: 4.5, max: 10 },
};

export const CHAPTER_NAMES: Record<ReplayChapter, string> = { antes: "antes", ruptura: "o terremoto", onda: "as ondas", replicas: "réplicas", enxame: "o enxame", depois: "depois" };

export const readingSeconds = (text: string) => Math.round(10 * Math.min(REPLAY.reading.max, Math.max(REPLAY.reading.min, REPLAY.reading.pause + text.length * REPLAY.reading.perChar))) / 10;

export interface ReplayInput {
  time: number;
  depthKm: number | null;
  magnitude: number;
  kind: MomentKind;
  ongoing: boolean;
  later: readonly number[];
  until: number;
  facts: readonly Fact[];
  firstArrival: number | null;
  network: { total: number; existing: number };
}

export interface ReplayCaption {
  chapter: ReplayChapter;
  beat: ReplayBeat;
  screen: number;
  from: number;
  text: string;
}

interface Line {
  beat: ReplayBeat;
  text: string;
  at?: number;
}

const year = (time: number) => new Date(time).getUTCFullYear();
const reachKm = () => `${number(Math.round((REPLAY.waveEndDegrees * DEG * EARTH_RADIUS_KM) / 100) * 100)} km`;

function contextLine(input: ReplayInput, fact: (id: string) => string | null): Line {
  const parentMagnitude = fact("parentMagnitude");
  const parentDate = fact("parentDate");
  const parentDistance = fact("parentDistance");
  if (parentMagnitude && parentDate && parentDistance) return { beat: "context", text: `Em ${parentDate}, um terremoto de magnitude ${parentMagnitude} atingiu esta região, a ${parentDistance} daqui.` };
  const foreshock = fact("foreshock");
  const lead = fact("foreshockLead");
  if (foreshock && lead) return { beat: "context", text: `${capitalize(lead)} antes, um tremor de magnitude ${foreshock} atingiu a mesma região.` };
  const compared = fact("historyMagnitude");
  const radius = fact("historyRadius");
  const size = compared === (fact("magnitude") ?? magnitudeText(input.magnitude)) ? "dessa magnitude ou maior" : `de magnitude ${compared} ou maior`;
  const last = fact("historyLastYear");
  if (compared && radius && last) return { beat: "context", text: `Sem contar réplicas, o último terremoto ${size} a até ${radius} daqui foi em ${last}.` };
  const since = fact("historySince");
  if (compared && radius && since && fact("historyNone")) return { beat: "context", text: `Sem contar réplicas, nenhum terremoto ${size} tinha sido registrado a até ${radius} daqui desde ${since}.` };
  return { beat: "context", text: `A reconstituição começa ${REPLAY.before} segundos antes do terremoto.` };
}

function ruptureLines(input: ReplayInput, fact: (id: string) => string | null): Line[] {
  const size = fact("magnitude") ?? magnitudeText(input.magnitude);
  if (input.depthKm === null) {
    return [
      { beat: "rupture", text: `Uma ruptura nas rochas libera energia e provoca um terremoto de magnitude ${size}.` },
      { beat: "nodepth", text: "O catálogo não informa a profundidade. As ondas são calculadas como se ele tivesse ocorrido perto da superfície." },
    ];
  }
  const depth = fact("depth") ?? `${Math.round(input.depthKm)} km`;
  const lines: Line[] = [{ beat: "rupture", text: `A ${depth} de profundidade, uma ruptura nas rochas libera energia e provoca um terremoto de magnitude ${size}.` }];
  if (input.depthKm >= REPLAY.deepKm) {
    const surface = Math.round(travelSeconds("P", 0, input.depthKm) ?? 0);
    lines.push({ beat: "deep", text: `Dessa profundidade, as primeiras ondas levam cerca de ${surface} segundos para chegar à superfície.` });
  } else if (input.magnitude >= REPLAY.extentMagnitude) {
    lines.push({ beat: "extent", text: "Num terremoto deste tamanho, a ruptura avança por mais de cem quilômetros. As ondas são calculadas a partir de onde ela começou." });
  }
  return lines;
}

function stationsLine(input: ReplayInput): Line {
  const { total, existing } = input.network;
  const when = year(input.time);
  if (total > 0 && existing === 0) return { beat: "stations", text: `Os pontos são estações de monitoramento sísmico de hoje, que ainda não existiam em ${when}. Cada um se acende quando as ondas chegariam lá.` };
  if (total > 0 && existing < total * REPLAY.network) return { beat: "stations", text: `Os pontos são estações de monitoramento sísmico de hoje. Em ${when}, ${existing < total / 2 ? "só " : ""}${number(existing)} delas já funcionavam. Cada um se acende quando as ondas chegariam lá.` };
  return { beat: "stations", text: "Os pontos são estações de monitoramento sísmico. Cada um se acende quando, pelo cálculo do Atlas, as ondas devem chegar lá." };
}

function waveLines(input: ReplayInput, from: number, to: number): Line[] {
  const depth = input.depthKm ?? 0;
  const at = (phase: "P" | "S", degrees: number) => travelSeconds(phase, degrees, depth) ?? from;
  const minutes = Math.round(to / 60);
  return [
    { beat: "energy", at: from, text: "A energia liberada se espalha pelo interior da Terra em ondas sísmicas. Os círculos mostram até onde elas devem ter chegado." },
    { beat: "p", at: at("P", REPLAY.labelDegrees), text: "As ondas P, de primárias, chegam primeiro. Elas comprimem e expandem as rochas na direção em que avançam." },
    { beat: "s", at: at("S", REPLAY.labelDegrees), text: "As ondas S, de secundárias, vêm depois. Elas sacodem as rochas perpendicularmente à direção em que avançam." },
    { ...stationsLine(input), at: input.firstArrival ?? from },
    { beat: "far", at: at("P", REPLAY.farDegrees), text: "Ao se afastarem, as vibrações geralmente enfraquecem. Mesmo quando ninguém sente, instrumentos sensíveis podem detectá-las." },
    { beat: "reach", at: at("P", REPLAY.reachDegrees), text: `Em cerca de ${minutes} minutos, as primeiras ondas chegam a lugares a ${reachKm()} daqui, mais de um quarto da volta ao planeta.` },
  ];
}

function afterLines(input: ReplayInput, inherited: boolean): Line[] {
  if (input.kind === "swarm") {
    return [
      { beat: "swarm", text: "Outros tremores de tamanho parecido seguem na mesma área. Sem um tremor bem maior que os outros, o conjunto é chamado de enxame." },
      { beat: "grouping", text: "Cada ponto é um tremor registrado. Pela distância e pelo tempo, o Atlas estima que ele faça parte do enxame." },
    ];
  }
  return [
    { beat: "aftershocks", text: `${inherited ? "Após um terremoto" : "Após o terremoto principal"}, novos tremores podem ocorrer enquanto as rochas se reajustam. São as réplicas.` },
    { beat: "association", text: "Cada ponto é um tremor registrado. Pela distância, pelo tempo e pela magnitude, o Atlas estima que seja uma réplica." },
    { beat: "rarer", text: "O relógio acelera porque as réplicas ficam cada vez mais raras com o tempo." },
  ];
}

function endLines(input: ReplayInput, after: boolean, inherited: boolean, fact: (id: string) => string | null): Line[] {
  const lines: Line[] = [];
  const largest = fact("largestAftershock");
  const delay = fact("largestAftershockDelay");
  const old = year(input.time) < REPLAY.oldYear;
  const until = input.ongoing ? "Até agora, " : "";
  if (inherited && !after) {
    lines.push({ beat: "parent", text: `Pela distância e pelo tempo, o Atlas estima que este seja uma réplica daquele terremoto de magnitude ${fact("parentMagnitude")}. Réplicas são tremores que seguem um terremoto maior.` });
  } else if (after && input.kind === "swarm") {
    const count = fact("swarmCount");
    const span = fact("swarmSpan");
    lines.push({ beat: "largest", text: count && span ? `${until}${until ? "o enxame reuniu" : "O enxame reuniu"} ${count} tremores registrados, ao longo de ${span}.` : "Os tremores do enxame ficam marcados no globo." });
  } else if (after && largest && delay) {
    lines.push({ beat: "largest", text: inherited ? `${capitalize(`${until}o maior tremor depois deste, de magnitude ${largest}, veio ${delay} depois.`)}` : `${capitalize(`${until}a maior réplica, de magnitude ${largest}, veio ${delay} depois do terremoto principal.`)}` });
  } else if (!old) {
    lines.push({ beat: "records", text: "São os registros reais dessas ondas, em estações do mundo todo, que permitem localizar o terremoto e medir sua magnitude." });
  }
  if (old) lines.push({ beat: "old", text: `Em ${year(input.time)}, a rede mundial de sismógrafos era bem menor que a de hoje. Por isso, a posição${input.depthKm === null ? "" : ", a profundidade"} e a magnitude deste terremoto são menos precisas.` });
  if (input.ongoing) lines.push({ beat: "ongoing", text: `${input.kind === "swarm" ? "O enxame" : "A sequência"} ainda está em andamento. A reconstituição vai até o último tremor registrado.` });
  if (inherited && after) lines.push({ beat: "parent", text: `Pela distância e pelo tempo, o Atlas estima que este tremor seja uma réplica do terremoto de magnitude ${fact("parentMagnitude")} que veio antes.` });
  return lines;
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
const sum = (lines: readonly Line[]) => lines.reduce((total, line) => total + readingSeconds(line.text), 0);

function keysFor(lines: readonly Line[], from: number, to: number): [number, number][] {
  const total = round(sum(lines), 3);
  const keys: [number, number][] = [[0, from]];
  const base = (progress: number) => from + (to - from) * (REPLAY.waveStart * progress + (1 - REPLAY.waveStart) * progress * progress);
  let screen = 0;
  let last = from;
  let lastProgress = 0;
  for (const line of lines) {
    if (screen > 0) {
      const progress = screen / total;
      const at = Math.min(Math.max(line.at ?? last, base(progress), last + Math.max(REPLAY.gap, base(progress) - base(lastProgress))), to - REPLAY.gap * (lines.length - keys.length + 1));
      keys.push([progress, round(at, 3)]);
      last = at;
      lastProgress = progress;
    }
    screen += readingSeconds(line.text);
  }
  keys.push([1, round(to, 3)]);
  return keys;
}

export function replayStory(input: ReplayInput): { script: Script<ReplayChapter>; captions: ReplayCaption[] } {
  const facts = new Map(input.facts.map((entry) => [entry.id, entry.display]));
  const fact = (id: string) => facts.get(id) ?? null;
  const inherited = fact("parentMagnitude") !== null;
  const depth = input.depthKm ?? 0;
  const surface = travelSeconds("P", 0, depth) ?? 0;
  const ruptures = ruptureLines(input, fact);
  const ruptureEnd = Math.max(REPLAY.ruptureMin, surface + REPLAY.afterSurface, sum(ruptures));
  const waveEnd = travelSeconds("P", REPLAY.waveEndDegrees, depth)!;
  const known = (input.until - input.time) / 1000;
  const later = input.later.map((time) => (time - input.time) / 1000).filter((offset) => offset > waveEnd && offset <= known);
  const after = later.length > 0;
  let end = waveEnd;
  if (after) end = Math.min(Math.max(...later) * REPLAY.lastMargin, known);
  const plan: { chapter: Omit<Chapter<ReplayChapter>, "screen">; lines: Line[] }[] = [
    { chapter: { id: "antes", from: -REPLAY.before, to: 0, pace: "linear" }, lines: [contextLine(input, fact)] },
    { chapter: { id: "ruptura", from: 0, to: ruptureEnd, pace: "linear" }, lines: ruptures },
  ];
  const waves = waveLines(input, ruptureEnd, waveEnd);
  plan.push({ chapter: { id: "onda", from: ruptureEnd, to: waveEnd, pace: "keys", keys: keysFor(waves, ruptureEnd, waveEnd) }, lines: waves });
  if (after) plan.push({ chapter: { id: input.kind === "swarm" ? "enxame" : "replicas", from: waveEnd, to: end, pace: "log" }, lines: afterLines(input, inherited) });
  plan.push({ chapter: { id: "depois", from: end, to: end, pace: "linear" }, lines: endLines(input, after, inherited, fact) });
  const story = script(plan.map(({ chapter, lines }) => ({ ...chapter, screen: round(sum(lines), 3) })));
  const captions: ReplayCaption[] = [];
  let start = 0;
  story.chapters.forEach((chapter, index) => {
    let screen = start;
    for (const line of plan[index]!.lines) {
      captions.push({ chapter: chapter.id, beat: line.beat, screen: round(screen, 3), from: round(scriptAt(story, screen).offset, 3), text: line.text });
      screen += readingSeconds(line.text);
    }
    start += chapter.screen;
  });
  return { script: story, captions };
}

export function aftershocksUntil(events: readonly { time: number; magnitude: number }[], origin: number, floor: number, time: number): number {
  let count = 0;
  for (const event of events) if (event.time > origin && event.time <= time && event.magnitude >= floor - 1e-9) count++;
  return count;
}

export const REPLAY_FORMAT = 2;

export interface ReplayStation {
  code: string;
  position: LonLat;
  since?: number | null;
}

export interface ReplayPackage {
  format: number;
  momentId: string;
  origin: { time: number; position: LonLat; depthKm: number | null; magnitude: number };
  script: Script<ReplayChapter>;
  captions: ReplayCaption[];
  aftershocks: { floor: number | null; label: string | null };
  network: { total: number; existing: number };
  events: { time: number; position: LonLat; magnitude: number; depthKm: number | null }[];
  stations: { code: string; position: LonLat; arrival: number | null }[];
  bases: { events: Basis; arrivals: Basis; waves: Basis; association: Basis };
}

export function replayPackage(page: Pick<MomentPage, "moment" | "description" | "events">, stations: readonly ReplayStation[]): ReplayPackage {
  const anchor = page.moment.anchor;
  const label = page.description.facts.find((fact) => fact.id === "countFloor")?.display ?? null;
  const floor = label === null ? null : Number(label.replace(",", "."));
  const swarm = page.moment.kind === "swarm";
  const events = [...page.events].sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  const later = floor === null && !swarm ? [] : events.filter((event) => event.time > anchor.time && (swarm || event.magnitude >= floor! - 1e-9)).map((event) => event.time);
  const until = Math.max(anchor.time, ...events.map((event) => event.time));
  const depth = anchor.depthKm ?? 0;
  const arrivals = stations.map((station) => {
    const arrival = travelSeconds("P", angularDistance(anchor.position, station.position), depth);
    return { code: station.code, position: station.position, arrival: arrival === null ? null : round(arrival, 2) };
  });
  const reached = arrivals.map((station) => station.arrival).filter((arrival): arrival is number => arrival !== null);
  const network = { total: stations.length, existing: stations.filter((station) => station.since === undefined || station.since === null || station.since <= anchor.time).length };
  const { script: story, captions } = replayStory({
    time: anchor.time,
    depthKm: anchor.depthKm,
    magnitude: anchor.magnitude,
    kind: page.moment.kind,
    ongoing: page.moment.stage === "ongoing",
    later,
    until,
    facts: page.description.facts,
    firstArrival: reached.length ? Math.min(...reached) : null,
    network,
  });
  return {
    format: REPLAY_FORMAT,
    momentId: page.moment.id,
    origin: { time: anchor.time, position: anchor.position, depthKm: anchor.depthKm, magnitude: anchor.magnitude },
    script: story,
    captions,
    aftershocks: { floor: swarm ? null : floor, label: swarm ? null : label },
    network,
    events: events.map((event) => ({ time: event.time, position: event.position, magnitude: event.magnitude, depthKm: event.depthKm })),
    stations: arrivals,
    bases: { events: "observed", arrivals: "approximate", waves: "approximate", association: "calculated" },
  };
}

export function captionAt(replay: Pick<ReplayPackage, "captions">, screen: number): ReplayCaption | null {
  let found: ReplayCaption | null = null;
  for (const caption of replay.captions) if (caption.screen <= screen + 1e-6) found = caption;
  return found;
}

export function packageCaption(replay: Pick<ReplayPackage, "captions">, point: Pick<ScriptPoint<ReplayChapter>, "screen">): string {
  return captionAt(replay, point.screen)?.text ?? "";
}

export function beatReached(replay: Pick<ReplayPackage, "captions">, beat: ReplayBeat, screen: number): boolean {
  const caption = replay.captions.find((entry) => entry.beat === beat);
  return caption !== undefined && caption.screen <= screen + 1e-6;
}
