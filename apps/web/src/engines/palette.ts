import { HOUR } from "@atlas/core";

export type RGB = [number, number, number];

export const PALETTE = {
  space: "#02050a",
  ocean: "#0e2233",
  night: [3, 6, 13] as RGB,
  lights: [255, 196, 120] as RGB,
  golden: [255, 170, 96] as RGB,
  quake: [232, 168, 98] as RGB,
  stationLit: [255, 248, 232] as RGB,
  stationShadow: [104, 118, 140] as RGB,
  orbit: [173, 153, 245] as RGB,
  synthetic: [138, 170, 196] as RGB,
};

export const QUAKE_FADE = { full: 3 * HOUR, gone: 24 * HOUR };

export function quakeOpacity(ageMs: number): number {
  if (ageMs < 0 || ageMs > QUAKE_FADE.gone) return 0;
  if (ageMs <= QUAKE_FADE.full) return 1;
  return 1 - (ageMs - QUAKE_FADE.full) / (QUAKE_FADE.gone - QUAKE_FADE.full);
}

export const PULSE_PERIOD_MS = 3200;
export const PULSE_MAX_AGE = HOUR;

export const NIGHT_SHADING = {
  dayEdge: 4.3,
  fullNight: -3,
  lightsOn: -1,
  lightsFull: -7,
  lightsGain: 1.35,
  lightsThreshold: 0.05,
  goldenTop: 8,
};

export function hex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
