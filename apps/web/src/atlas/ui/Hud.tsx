"use client";

export interface HudState {
  fps: number;
  p95: number;
  heap: number | null;
  firstFrame: number | null;
  ready: number | null;
  progress: number | null;
  status: string;
}

export function Hud({ state, engine, scenario }: { state: HudState; engine: string; scenario: string | null }) {
  return (
    <aside className="hud" aria-label="Medições">
      <span>{engine}</span>
      {scenario && <span>{scenario}</span>}
      <span>{state.fps.toFixed(0)} qps</span>
      <span>p95 {state.p95.toFixed(1)} ms</span>
      {state.heap !== null && <span>{state.heap.toFixed(0)} MB JS</span>}
      {state.firstFrame !== null && <span>1º quadro {(state.firstFrame / 1000).toFixed(2)} s</span>}
      {state.ready !== null && <span>cena pronta {(state.ready / 1000).toFixed(2)} s</span>}
      {state.progress !== null && <span>{Math.round(state.progress * 100)}%</span>}
      {state.status && <span>{state.status}</span>}
    </aside>
  );
}
