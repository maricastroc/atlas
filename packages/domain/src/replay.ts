import { angularDistance, script, scriptAt, screenAt, travelSeconds, type LonLat, type Script, type ScriptPoint } from "@atlas/core";
import type { MomentPage } from "./api.ts";
import type { Basis } from "./basis.ts";
import type { Fact } from "./describe/describe.ts";

export type ReplayChapter = "antes" | "ruptura" | "onda" | "replicas" | "depois";

export const REPLAY = {
  before: 45,
  screen: { antes: 3, ruptura: 3, onda: 11, replicas: 8, depois: 2 },
  ruptureMin: 12,
  afterSurface: 6,
  waveEndDegrees: 98,
  farDegrees: 25,
  lastMargin: 1.02,
};

export const CHAPTER_NAMES: Record<ReplayChapter, string> = { antes: "antes", ruptura: "ruptura", onda: "a onda", replicas: "réplicas", depois: "depois" };

export interface ReplayInput {
  time: number;
  depthKm: number | null;
  aftershocks: readonly number[];
  until: number;
}

export function quakeScript(input: ReplayInput): Script<ReplayChapter> {
  const depth = input.depthKm ?? 0;
  const surface = travelSeconds("P", 0, depth) ?? 0;
  const ruptureEnd = Math.max(REPLAY.ruptureMin, surface + REPLAY.afterSurface);
  const waveEnd = travelSeconds("P", REPLAY.waveEndDegrees, depth)!;
  const known = (input.until - input.time) / 1000;
  const later = input.aftershocks.map((time) => (time - input.time) / 1000).filter((offset) => offset > waveEnd && offset <= known);
  const chapters: Script<ReplayChapter>["chapters"] = [
    { id: "antes", screen: REPLAY.screen.antes, from: -REPLAY.before, to: 0, pace: "linear" },
    { id: "ruptura", screen: REPLAY.screen.ruptura, from: 0, to: ruptureEnd, pace: "linear" },
    { id: "onda", screen: REPLAY.screen.onda, from: ruptureEnd, to: waveEnd, pace: "accelerate" },
  ];
  let end = waveEnd;
  if (later.length) {
    end = Math.min(Math.max(...later) * REPLAY.lastMargin, known);
    chapters.push({ id: "replicas", screen: REPLAY.screen.replicas, from: waveEnd, to: end, pace: "log" });
  }
  chapters.push({ id: "depois", screen: REPLAY.screen.depois, from: end, to: end, pace: "linear" });
  return script(chapters);
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function replayCaption(point: ScriptPoint<ReplayChapter>, facts: readonly Fact[], depthKm: number | null): string {
  const fact = (id: string) => facts.find((entry) => entry.id === id)?.display ?? null;
  const magnitude = fact("magnitude");
  switch (point.chapter.id) {
    case "antes": {
      const foreshock = fact("foreshock");
      const lead = fact("foreshockLead");
      if (foreshock && lead) return `${capital(lead)} antes, um tremor de magnitude ${foreshock} sacudiu a mesma região.`;
      const last = fact("historyLastYear");
      if (last) return `O último tremor de magnitude ${fact("historyMagnitude")} ou mais num raio de ${fact("historyRadius")} tinha sido em ${last}.`;
      return "Um minuto antes da ruptura.";
    }
    case "ruptura": {
      if (depthKm === null) return `A falha se rompe, com magnitude ${magnitude}. O catálogo não registra a profundidade, então as ondas são calculadas como se o tremor fosse raso.`;
      const depth = fact("depth") ?? `${Math.round(depthKm)} km`;
      const surface = travelSeconds("P", 0, depthKm) ?? 0;
      const deep = depthKm >= 70 ? ` A onda P leva ${Math.round(surface)} s para chegar à superfície.` : "";
      return `A falha se rompe a ${depth} de profundidade, com magnitude ${magnitude}.${deep}`;
    }
    case "onda":
      return point.offset < (travelSeconds("P", REPLAY.farDegrees, depthKm ?? 0) ?? Infinity)
        ? "A onda P, a mais rápida, abre caminho. A onda S vem atrás, mais lenta e mais forte."
        : "Mais longe do epicentro, só os sismógrafos registram a passagem das ondas.";
    case "replicas":
      return "Depois vêm as réplicas. O relógio acelera, porque elas ficam cada vez mais raras.";
    case "depois": {
      const largest = fact("largestAftershock");
      const delay = fact("largestAftershockDelay");
      if (largest && delay) return `A maior réplica, de magnitude ${largest}, veio ${delay} depois.`;
      const minutes = Math.round((travelSeconds("P", REPLAY.waveEndDegrees, depthKm ?? 0) ?? 0) / 60);
      return `Em ${minutes} minutos, a onda P percorreu mais da metade do caminho até o outro lado do planeta.`;
    }
  }
}

export function aftershocksUntil(events: readonly { time: number; magnitude: number }[], origin: number, floor: number, time: number): number {
  let count = 0;
  for (const event of events) if (event.time > origin && event.time <= time && event.magnitude >= floor - 1e-9) count++;
  return count;
}

export const REPLAY_FORMAT = 1;

export interface ReplayCaption {
  chapter: ReplayChapter;
  from: number;
  text: string;
}

export interface ReplayPackage {
  format: number;
  momentId: string;
  origin: { time: number; position: LonLat; depthKm: number | null; magnitude: number };
  script: Script<ReplayChapter>;
  captions: ReplayCaption[];
  aftershocks: { floor: number | null; label: string | null };
  events: { time: number; position: LonLat; magnitude: number; depthKm: number | null }[];
  stations: { code: string; position: LonLat; arrival: number | null }[];
  bases: { events: Basis; arrivals: Basis; waves: Basis };
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

export function replayPackage(page: Pick<MomentPage, "moment" | "description" | "events">, stations: readonly { code: string; position: LonLat }[]): ReplayPackage {
  const anchor = page.moment.anchor;
  const label = page.description.facts.find((fact) => fact.id === "countFloor")?.display ?? null;
  const floor = label === null ? null : Number(label.replace(",", "."));
  const events = [...page.events].sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  const aftershocks = events.filter((event) => event.time > anchor.time && event.magnitude >= (floor ?? 0) - 1e-9).map((event) => event.time);
  const until = Math.max(anchor.time, ...events.map((event) => event.time));
  const replay = quakeScript({ time: anchor.time, depthKm: anchor.depthKm, aftershocks, until });
  const depth = anchor.depthKm ?? 0;
  const captions: ReplayCaption[] = [];
  replay.chapters.forEach((chapter) => {
    const starts = [chapter.from];
    const far = travelSeconds("P", REPLAY.farDegrees, depth);
    if (chapter.id === "onda" && far !== null && far > chapter.from && far < chapter.to) starts.push(far);
    for (const from of starts) {
      const point = scriptAt(replay, screenAt(replay, from) ?? 0);
      const text = replayCaption({ ...point, chapter, offset: from }, page.description.facts, anchor.depthKm);
      captions.push({ chapter: chapter.id, from, text });
    }
  });
  return {
    format: REPLAY_FORMAT,
    momentId: page.moment.id,
    origin: { time: anchor.time, position: anchor.position, depthKm: anchor.depthKm, magnitude: anchor.magnitude },
    script: replay,
    captions,
    aftershocks: { floor, label },
    events: events.map((event) => ({ time: event.time, position: event.position, magnitude: event.magnitude, depthKm: event.depthKm })),
    stations: stations.map((station) => {
      const arrival = travelSeconds("P", angularDistance(anchor.position, station.position), depth);
      return { code: station.code, position: station.position, arrival: arrival === null ? null : round(arrival, 2) };
    }),
    bases: { events: "observed", arrivals: "approximate", waves: "approximate" },
  };
}

export function packageCaption(replay: ReplayPackage, point: ScriptPoint<ReplayChapter>): string {
  let text = "";
  for (const caption of replay.captions) if (caption.chapter === point.chapter.id && caption.from <= point.offset + 1e-6) text = caption.text;
  return text;
}

