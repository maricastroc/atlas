import type { LonLat } from "./geo.ts";
import { orbitState, orbitTrack, type Orbit, type OrbitState } from "./orbit.ts";
import { solarState, type SolarState } from "./sun.ts";
import { DAY, MINUTE } from "./time.ts";

export interface FrameState {
  time: number;
  solar: SolarState;
  station: OrbitState | null;
  quakeWindow: { from: number; to: number };
}

export function computeFrame(time: number, station: Orbit | null): FrameState {
  return {
    time,
    solar: solarState(time),
    station: station ? orbitState(station, time) : null,
    quakeWindow: { from: time - DAY, to: time },
  };
}

export interface StationTrack {
  past: LonLat[];
  future: LonLat[];
  pastAltitudesKm: number[];
  futureAltitudesKm: number[];
  center: number;
}

export function stationTrack(orbit: Orbit, time: number, stepMs = MINUTE / 2): StationTrack {
  const center = Math.round(time / stepMs) * stepMs;
  const half = orbit.periodMs / 2;
  const past = orbitTrack(orbit, center - half, center, stepMs);
  const future = orbitTrack(orbit, center, center + half, stepMs);
  return {
    past: past.map((s) => s.position),
    future: future.map((s) => s.position),
    pastAltitudesKm: past.map((s) => s.altitudeKm),
    futureAltitudesKm: future.map((s) => s.altitudeKm),
    center,
  };
}
