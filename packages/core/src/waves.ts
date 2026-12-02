import { destination, type LonLat } from "./geo.ts";
import { AK135 } from "./ak135.ts";
import { tableSeconds } from "./traveltimes.ts";

export type WavePhase = "P" | "S";

export const WAVE_TABLE_BASIS = "approximate" as const;

export const WAVE_MAX_DEGREES = 98;

export const WAVE_MAX_DEPTH_KM = 700;

export function travelSeconds(phase: WavePhase, degrees: number, depthKm = 0): number | null {
  if (degrees < 0 || degrees > WAVE_MAX_DEGREES) return null;
  return tableSeconds(AK135[phase], degrees, depthKm);
}

export function waveFrontDegrees(phase: WavePhase, seconds: number, depthKm = 0): number | null {
  const first = travelSeconds(phase, 0, depthKm);
  const last = travelSeconds(phase, WAVE_MAX_DEGREES, depthKm);
  if (first === null || last === null || seconds <= first || seconds > last) return null;
  let low = 0;
  let high = WAVE_MAX_DEGREES;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (travelSeconds(phase, middle, depthKm)! < seconds) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function smallCircle(center: LonLat, radiusDegrees: number, steps = 180): LonLat[] {
  const points: LonLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const [lon, lat] = destination(center, (i / steps) * 360, radiusDegrees);
    const previous = points[i - 1]?.[0];
    points.push([previous === undefined ? lon : lon + 360 * Math.round((previous - lon) / 360), lat]);
  }
  return points;
}
