import {
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
  shadowFraction,
  type OMMJsonObject,
  type SatRec,
} from "satellite.js";
import { DEG, wrapLongitude, type LonLat } from "./geo.ts";
import { solarState } from "./sun.ts";
import { MINUTE } from "./time.ts";

export type OrbitalElements = OMMJsonObject;

export interface Orbit {
  name: string;
  noradId: number;
  epoch: number;
  periodMs: number;
  inclination: number;
  satrec: SatRec;
}

export type Illumination = "lit" | "penumbra" | "umbra";

export interface OrbitState {
  time: number;
  position: LonLat;
  altitudeKm: number;
  eciKm: { x: number; y: number; z: number };
  shadow: number;
  illumination: Illumination;
}

export function parseEpoch(epoch: string): number {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(epoch) ? epoch : `${epoch}Z`;
  const [main = iso, fraction = ""] = iso.replace(/[zZ]$/, "").split(".");
  const ms = Date.parse(`${main}Z`);
  return fraction ? ms + Number(`0.${fraction}`) * 1000 : ms;
}

export function createOrbit(elements: OrbitalElements): Orbit {
  const satrec = json2satrec(elements);
  return {
    name: String(elements.OBJECT_NAME ?? elements.NORAD_CAT_ID),
    noradId: Number(elements.NORAD_CAT_ID),
    epoch: parseEpoch(String(elements.EPOCH)),
    periodMs: (1440 / Number(elements.MEAN_MOTION)) * MINUTE,
    inclination: Number(elements.INCLINATION),
    satrec,
  };
}

export function illuminationOf(shadow: number): Illumination {
  if (shadow <= 0) return "lit";
  if (shadow >= 1) return "umbra";
  return "penumbra";
}

export function orbitState(orbit: Orbit, time: number): OrbitState | null {
  const date = new Date(time);
  const result = propagate(orbit.satrec, date);
  if (!result) return null;
  const eci = result.position;
  const geodetic = eciToGeodetic(eci, gstime(date));
  const shadow = shadowFraction(solarState(time).eciAu, eci);
  return {
    time,
    position: [wrapLongitude(geodetic.longitude / DEG), geodetic.latitude / DEG],
    altitudeKm: geodetic.height,
    eciKm: { x: eci.x, y: eci.y, z: eci.z },
    shadow,
    illumination: illuminationOf(shadow),
  };
}

export function orbitTrack(orbit: Orbit, from: number, to: number, stepMs: number): OrbitState[] {
  const track: OrbitState[] = [];
  for (let time = from; time <= to; time += stepMs) {
    const state = orbitState(orbit, time);
    if (state) track.push(state);
  }
  return track;
}

export function elementsAgeHours(orbit: Orbit, time: number): number {
  return (time - orbit.epoch) / (60 * MINUTE);
}

export function splitAtAntimeridian(points: LonLat[]): LonLat[][] {
  const segments: LonLat[][] = [];
  let current: LonLat[] = [];
  for (const point of points) {
    const previous = current[current.length - 1];
    if (previous && Math.abs(point[0] - previous[0]) > 180) {
      segments.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length) segments.push(current);
  return segments;
}
