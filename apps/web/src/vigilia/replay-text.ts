import { beatReached, REPLAY, type Basis, type ReplayChapter, type ReplayPackage } from "@atlas/domain";

export interface StatInput {
  replay: Pick<ReplayPackage, "script" | "captions" | "aftershocks" | "network"> | null;
  chapter: ReplayChapter | null;
  screen: number;
  reached: number;
  aftershocks: number;
  at: number;
  inherited: boolean;
  timeZone: string;
}

const count = (value: number) => value.toLocaleString("pt-BR");
const longDate = (time: number, timeZone: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone }).format(time);

export function replayStatLine({ replay, chapter, screen, reached, aftershocks, at, inherited, timeZone }: StatInput): { basis: Basis; text: string } | null {
  if (!replay || chapter === null) return null;
  const after = replay.script.chapters.find((entry) => entry.id === "replicas" || entry.id === "enxame");
  if (after && (chapter === after.id || chapter === "depois")) {
    const until = longDate(at, timeZone);
    const n = aftershocks;
    if (after.id === "enxame") return { basis: "calculated", text: `${n === 0 ? "Nenhum outro tremor" : n === 1 ? "1 tremor" : `${count(n)} tremores`} do enxame depois deste, até ${until}` };
    const floor = replay.aftershocks.label;
    const size = floor ? ` de magnitude ${floor} ou mais` : "";
    if (inherited) return { basis: "calculated", text: `${n === 0 ? "Nenhum tremor" : n === 1 ? "1 tremor" : `${count(n)} tremores`}${size} depois deste, até ${until}` };
    return { basis: "calculated", text: `${n === 0 ? "Nenhuma provável réplica" : n === 1 ? "1 provável réplica" : `${count(n)} prováveis réplicas`}${size} até ${until}` };
  }
  if (!beatReached(replay, "stations", screen)) return null;
  const { total, existing } = replay.network;
  if (total > 0 && existing < total * REPLAY.network) {
    return { basis: "approximate", text: reached === 0 ? `Pelo cálculo, as primeiras ondas ainda não teriam alcançado nenhuma das ${count(total)} estações de hoje.` : `Pelo cálculo, as primeiras ondas teriam alcançado ${count(reached)} das ${count(total)} estações de hoje.` };
  }
  return {
    basis: "approximate",
    text: reached === 0 ? `Estima-se que as primeiras ondas ainda não tenham alcançado nenhuma das ${count(total)} estações de monitoramento sísmico.` : `Estima-se que as primeiras ondas já tenham alcançado ${count(reached)} das ${count(total)} estações de monitoramento sísmico.`,
  };
}
