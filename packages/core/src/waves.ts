import { destination, type LonLat } from "./geo.ts";

export type WavePhase = "P" | "S";

export const WAVE_TABLE_BASIS = "approximate" as const;

const TABLE: Record<WavePhase, readonly (readonly [degrees: number, seconds: number])[]> = {
  P: [
    [0, 0], [2, 35], [5, 77], [10, 145], [15, 213], [20, 277], [25, 325], [30, 372], [35, 416], [40, 458], [45, 498],
    [50, 536], [55, 573], [60, 608], [65, 641], [70, 673], [75, 703], [80, 732], [85, 758], [90, 783], [95, 806],
  ],
  S: [
    [0, 0], [2, 62], [5, 137], [10, 258], [15, 380], [20, 497], [25, 588], [30, 672], [35, 753], [40, 829], [45, 902],
    [50, 972], [55, 1039], [60, 1103], [65, 1164], [70, 1222], [75, 1278], [80, 1330], [85, 1380], [90, 1426], [95, 1470],
  ],
};

export const WAVE_MAX_DEGREES = 95;

export function travelSeconds(phase: WavePhase, degrees: number): number | null {
  const table = TABLE[phase];
  if (degrees < 0 || degrees > WAVE_MAX_DEGREES) return null;
  for (let i = 1; i < table.length; i++) {
    const [d0, t0] = table[i - 1]!;
    const [d1, t1] = table[i]!;
    if (degrees <= d1) return t0 + ((t1 - t0) * (degrees - d0)) / (d1 - d0);
  }
  return null;
}

export function waveFrontDegrees(phase: WavePhase, seconds: number): number | null {
  const table = TABLE[phase];
  if (seconds <= 0) return null;
  for (let i = 1; i < table.length; i++) {
    const [d0, t0] = table[i - 1]!;
    const [d1, t1] = table[i]!;
    if (seconds <= t1) return d0 + ((d1 - d0) * (seconds - t0)) / (t1 - t0);
  }
  return null;
}

export function smallCircle(center: LonLat, radiusDegrees: number, steps = 180): LonLat[] {
  const points: LonLat[] = [];
  for (let i = 0; i <= steps; i++) points.push(destination(center, (i / steps) * 360, radiusDegrees));
  return points;
}
