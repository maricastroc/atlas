import type { LonLat } from "@atlas/core";
import { distanceKm } from "../event.ts";

export interface HistoryCatalog {
  to: number;
  allFrom: number;
  largeFrom: number;
  lon: Float32Array;
  lat: Float32Array;
  magnitude: Float32Array;
  time: Float64Array;
  cells: Map<string, number[]>;
}

export const HISTORY = {
  radiusKm: 300,
  floor: 4.5,
  recordMargin: 0.3,
  complete: [
    { magnitude: 7, from: "1900-01-01" },
    { magnitude: 5, from: "1973-01-01" },
    { magnitude: 4.5, from: "2000-01-01" },
  ],
};

export function indexHistory(raw: { from: { large: string; all: string }; to: string; rows: number[] }): HistoryCatalog {
  const count = raw.rows.length / 4;
  const lon = new Float32Array(count);
  const lat = new Float32Array(count);
  const magnitude = new Float32Array(count);
  const time = new Float64Array(count);
  const cells = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    lon[i] = raw.rows[i * 4]!;
    lat[i] = raw.rows[i * 4 + 1]!;
    magnitude[i] = raw.rows[i * 4 + 2]!;
    time[i] = raw.rows[i * 4 + 3]! * 60_000;
    const key = `${Math.floor(lat[i]!)},${Math.floor(lon[i]!)}`;
    const list = cells.get(key);
    if (list) list.push(i);
    else cells.set(key, [i]);
  }
  return { to: Date.parse(raw.to), allFrom: Date.parse(raw.from.all), largeFrom: Date.parse(raw.from.large), lon, lat, magnitude, time, cells };
}

export function completeSince(magnitude: number): number | null {
  const rule = HISTORY.complete.find((entry) => magnitude >= entry.magnitude);
  return rule ? Date.parse(rule.from) : null;
}

export interface LocalHistory {
  radiusKm: number;
  until: number;
  reference: number;
  referenceSince: number;
  threshold: number;
  thresholdSince: number;
  countAtLeast: number;
  lastAtLeast: { time: number; magnitude: number } | null;
  strongestBefore: number | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function localHistory(catalog: HistoryCatalog, position: LonLat, magnitude: number, at: number): LocalHistory | null {
  const until = Math.min(at, catalog.to);
  const reference = Math.max(HISTORY.floor, round1(magnitude));
  const threshold = Math.max(HISTORY.floor, Math.floor(magnitude * 2) / 2);
  const referenceSince = completeSince(reference);
  const thresholdSince = completeSince(threshold);
  if (referenceSince === null || thresholdSince === null || referenceSince >= until) return null;
  const [lon, lat] = position;
  const reach = HISTORY.radiusKm / 111;
  const lonReach = reach / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  let countAtLeast = 0;
  let lastAtLeast: LocalHistory["lastAtLeast"] = null;
  let strongestBefore: number | null = null;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      for (const i of catalog.cells.get(`${cellLat},${cellLon}`) ?? []) {
        const time = catalog.time[i]!;
        if (time >= until) continue;
        if (distanceKm(position, [catalog.lon[i]!, catalog.lat[i]!]) > HISTORY.radiusKm) continue;
        const m = round1(catalog.magnitude[i]!);
        if (time >= thresholdSince && m >= threshold) countAtLeast++;
        if (time < referenceSince) continue;
        if (m >= reference && (!lastAtLeast || time > lastAtLeast.time)) lastAtLeast = { time, magnitude: m };
        if (strongestBefore === null || m > strongestBefore) strongestBefore = m;
      }
    }
  }
  return { radiusKm: HISTORY.radiusKm, until, reference, referenceSince, threshold, thresholdSince, countAtLeast, lastAtLeast, strongestBefore };
}
