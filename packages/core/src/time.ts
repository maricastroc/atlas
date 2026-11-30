export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export type ClockMode = "live" | "paused" | "playing";

export interface ClockState {
  mode: ClockMode;
  rate: number;
  anchorReal: number;
  anchorSim: number;
}

export interface ClockBounds {
  min: number;
  max: number;
}

export interface Clock {
  now(): number;
  realNow(): number;
  state(): Readonly<ClockState>;
  isLive(): boolean;
  scrubTo(sim: number): void;
  play(rate: number): void;
  pause(): void;
  goLive(): void;
  bounds(): ClockBounds;
  subscribe(listener: () => void): () => void;
}

export interface ClockOptions {
  realNow?: () => number;
  bounds?: (realNow: number) => ClockBounds;
  start?: number;
}

const clamp = (value: number, { min, max }: ClockBounds) => Math.min(max, Math.max(min, value));

export function createClock(options: ClockOptions = {}): Clock {
  const realNow = options.realNow ?? (() => Date.now());
  const boundsOf = options.bounds ?? (() => ({ min: -Infinity, max: Infinity }));
  const listeners = new Set<() => void>();
  const t0 = realNow();
  let state: ClockState =
    options.start === undefined
      ? { mode: "live", rate: 1, anchorReal: t0, anchorSim: t0 }
      : { mode: "paused", rate: 0, anchorReal: t0, anchorSim: options.start };

  const emit = () => listeners.forEach((listener) => listener());

  const raw = (real: number) => {
    if (state.mode === "live") return real;
    if (state.mode === "paused") return state.anchorSim;
    return state.anchorSim + (real - state.anchorReal) * state.rate;
  };

  const now = () => {
    const real = realNow();
    const bounds = boundsOf(real);
    const sim = raw(real);
    if (state.mode === "playing" && (sim > bounds.max || sim < bounds.min)) {
      const edge = clamp(sim, bounds);
      state = { mode: "paused", rate: 0, anchorReal: real, anchorSim: edge };
      queueMicrotask(emit);
      return edge;
    }
    return state.mode === "live" ? sim : clamp(sim, bounds);
  };

  return {
    now,
    realNow,
    state: () => state,
    isLive: () => state.mode === "live",
    bounds: () => boundsOf(realNow()),
    scrubTo(sim) {
      const real = realNow();
      const target = clamp(sim, boundsOf(real));
      state =
        state.mode === "playing"
          ? { ...state, anchorReal: real, anchorSim: target }
          : { mode: "paused", rate: 0, anchorReal: real, anchorSim: target };
      emit();
    },
    play(rate) {
      const real = realNow();
      state = { mode: "playing", rate, anchorReal: real, anchorSim: now() };
      emit();
    },
    pause() {
      const real = realNow();
      state = { mode: "paused", rate: 0, anchorReal: real, anchorSim: now() };
      emit();
    },
    goLive() {
      const real = realNow();
      state = { mode: "live", rate: 1, anchorReal: real, anchorSim: real };
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
