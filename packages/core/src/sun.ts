import { gstime, jday, sunPos } from "satellite.js";
import { DEG, lonLatToUnit, wrapLongitude, type LonLat, type Vec3 } from "./geo.ts";

export const TWILIGHT = {
  sunset: -0.833,
  civil: -6,
  nautical: -12,
  astronomical: -18,
} as const;

export interface SolarState {
  time: number;
  subsolar: LonLat;
  declination: number;
  directionEcef: Vec3;
  eciAu: { x: number; y: number; z: number };
}

export function solarState(time: number): SolarState {
  const date = new Date(time);
  const jd = jday(date);
  const { rsun, rtasc, decl } = sunPos(jd);
  const gmst = gstime(jd);
  const subsolar: LonLat = [wrapLongitude((rtasc - gmst) / DEG), decl / DEG];
  return {
    time,
    subsolar,
    declination: decl / DEG,
    directionEcef: lonLatToUnit(subsolar),
    eciAu: rsun,
  };
}

export function solarElevation(point: LonLat, subsolar: LonLat): number {
  const [lon, lat] = point;
  const [sunLon, sunLat] = subsolar;
  const sinElevation =
    Math.sin(lat * DEG) * Math.sin(sunLat * DEG) +
    Math.cos(lat * DEG) * Math.cos(sunLat * DEG) * Math.cos((lon - sunLon) * DEG);
  return Math.asin(Math.min(1, Math.max(-1, sinElevation))) / DEG;
}

export type Daylight = "day" | "civil" | "nautical" | "astronomical" | "night";

export function daylight(elevation: number): Daylight {
  if (elevation >= TWILIGHT.sunset) return "day";
  if (elevation >= TWILIGHT.civil) return "civil";
  if (elevation >= TWILIGHT.nautical) return "nautical";
  if (elevation >= TWILIGHT.astronomical) return "astronomical";
  return "night";
}

export const CLEAR_SKY_LOG_LUX: readonly [elevation: number, logLux: number][] = [
  [-18, -3],
  [-12, -2.1],
  [-9, -0.9],
  [-6, 0.5],
  [-3, 1.8],
  [0, 2.6],
  [5, 3.9],
  [10, 4.3],
];

export function clearSkyLogLux(elevation: number): number {
  const table = CLEAR_SKY_LOG_LUX;
  if (elevation <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    const [e1, l1] = table[i]!;
    const [e0, l0] = table[i - 1]!;
    if (elevation <= e1) return l0 + ((l1 - l0) * (elevation - e0)) / (e1 - e0);
  }
  return table[table.length - 1]![1];
}

export function sunElevationAt(point: LonLat, time: number): number {
  return solarElevation(point, solarState(time).subsolar);
}
