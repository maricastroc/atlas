import { script, travelSeconds, type Script, type ScriptPoint } from "@atlas/core";
import type { Fact } from "./describe/describe.ts";

export type ReplayChapter = "antes" | "ruptura" | "onda" | "replicas" | "depois";

export type AftershockClock = "log" | "days";

export const REPLAY = {
  before: 45,
  screen: { antes: 3, ruptura: 3, onda: 11, replicas: 8, depois: 2 },
  ruptureMin: 12,
  afterSurface: 6,
  waveEndDegrees: 98,
  farDegrees: 25,
  firstDays: 3,
  lastMargin: 1.02,
};

export const CHAPTER_NAMES: Record<ReplayChapter, string> = { antes: "antes", ruptura: "ruptura", onda: "a onda", replicas: "réplicas", depois: "depois" };

export interface ReplayInput {
  time: number;
  depthKm: number | null;
  aftershocks: readonly number[];
  until: number;
}

export function quakeScript(input: ReplayInput, clock: AftershockClock = "log"): Script<ReplayChapter> {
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
    end = clock === "days" ? Math.min(REPLAY.firstDays * 86_400, known) : Math.min(Math.max(...later) * REPLAY.lastMargin, known);
    chapters.push({ id: "replicas", screen: REPLAY.screen.replicas, from: waveEnd, to: end, pace: clock === "days" ? "linear" : "log" });
  }
  chapters.push({ id: "depois", screen: REPLAY.screen.depois, from: end, to: end, pace: "linear" });
  return script(chapters);
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function replayCaption(point: ScriptPoint<ReplayChapter>, facts: readonly Fact[], depthKm: number | null, clock: AftershockClock = "log"): string {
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
      return clock === "days" ? "Depois vêm as réplicas dos primeiros 3 dias." : "Depois vêm as réplicas. O relógio acelera, porque elas ficam cada vez mais raras.";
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
