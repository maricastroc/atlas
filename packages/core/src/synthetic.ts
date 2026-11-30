import { destination, type LonLat } from "./geo.ts";

export interface SyntheticTrackOptions {
  count: number;
  seed: number;
  stepSeconds: number;
  pointsPerTrack: number;
  speedMetersPerSecond: number;
  loopSeconds: number;
}

export interface SyntheticTracks {
  options: SyntheticTrackOptions;
  positions: Float32Array;
  timestamps: Float32Array;
  startIndices: Uint32Array;
  phases: Float32Array;
}

export const DEFAULT_TRACKS: Omit<SyntheticTrackOptions, "count"> = {
  seed: 1,
  stepSeconds: 120,
  pointsPerTrack: 61,
  speedMetersPerSecond: 250,
  loopSeconds: 3600,
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EARTH_RADIUS_M = 6371008.8;

export function syntheticTracks(input: Partial<SyntheticTrackOptions> & { count: number }): SyntheticTracks {
  const options: SyntheticTrackOptions = { ...DEFAULT_TRACKS, ...input };
  const { count, seed, stepSeconds, pointsPerTrack, speedMetersPerSecond, loopSeconds } = options;
  const random = mulberry32(seed);
  const positions = new Float32Array(count * pointsPerTrack * 2);
  const timestamps = new Float32Array(count * pointsPerTrack);
  const startIndices = new Uint32Array(count + 1);
  const phases = new Float32Array(count);
  const stepDeg = ((speedMetersPerSecond * stepSeconds) / EARTH_RADIUS_M) * (180 / Math.PI);
  for (let track = 0; track < count; track++) {
    const lon = random() * 360 - 180;
    const lat = (Math.asin(random() * 2 - 1) * 180) / Math.PI * 0.9;
    const bearing = random() * 360;
    const phase = random() * loopSeconds;
    phases[track] = phase;
    startIndices[track] = track * pointsPerTrack;
    let point: LonLat = [lon, lat];
    for (let i = 0; i < pointsPerTrack; i++) {
      const index = track * pointsPerTrack + i;
      if (i > 0) point = destination([lon, lat], bearing, stepDeg * i);
      positions[index * 2] = point[0];
      positions[index * 2 + 1] = point[1];
      timestamps[index] = phase + i * stepSeconds;
    }
  }
  startIndices[count] = count * pointsPerTrack;
  return { options, positions, timestamps, startIndices, phases };
}

export function syntheticClockSeconds(simTime: number, loopSeconds: number): number {
  const seconds = simTime / 1000;
  return loopSeconds + (((seconds % loopSeconds) + loopSeconds) % loopSeconds);
}

export function syntheticHeads(tracks: SyntheticTracks, clockSeconds: number, out = new Float32Array(tracks.phases.length * 2)): Float32Array {
  const { pointsPerTrack, stepSeconds } = tracks.options;
  const { positions, phases } = tracks;
  for (let track = 0; track < phases.length; track++) {
    const along = (clockSeconds - phases[track]!) / stepSeconds;
    const i = Math.min(pointsPerTrack - 2, Math.max(0, Math.floor(along)));
    const f = Math.min(1, Math.max(0, along - i));
    const a = (track * pointsPerTrack + i) * 2;
    const b = a + 2;
    let lonA = positions[a]!;
    let lonB = positions[b]!;
    if (lonB - lonA > 180) lonA += 360;
    else if (lonA - lonB > 180) lonB += 360;
    let lon = lonA + (lonB - lonA) * f;
    if (lon > 180) lon -= 360;
    out[track * 2] = lon;
    out[track * 2 + 1] = positions[a + 1]! + (positions[b + 1]! - positions[a + 1]!) * f;
  }
  return out;
}
