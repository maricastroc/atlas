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

export const HISTORY = { radiusKm: 300, largeMagnitude: 6.5, floor: 4.5 };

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

export interface LocalHistory {
  radiusKm: number;
  since: number;
  until: number;
  threshold: number;
  countAtLeast: number;
  lastAsStrong: { time: number; magnitude: number } | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function localHistory(catalog: HistoryCatalog, position: LonLat, magnitude: number, before: number): LocalHistory {
  const until = Math.min(before, catalog.to);
  const since = magnitude >= HISTORY.largeMagnitude ? catalog.largeFrom : catalog.allFrom;
  const threshold = Math.max(HISTORY.floor, Math.floor(magnitude * 2) / 2);
  const thresholdSince = threshold >= HISTORY.largeMagnitude ? catalog.largeFrom : catalog.allFrom;
  const [lon, lat] = position;
  const reach = HISTORY.radiusKm / 111;
  const lonReach = reach / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  let countAtLeast = 0;
  let lastAsStrong: LocalHistory["lastAsStrong"] = null;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      for (const i of catalog.cells.get(`${cellLat},${cellLon}`) ?? []) {
        const time = catalog.time[i]!;
        if (time >= until) continue;
        if (distanceKm(position, [catalog.lon[i]!, catalog.lat[i]!]) > HISTORY.radiusKm) continue;
        const m = round1(catalog.magnitude[i]!);
        const eligible = (from: number, floor: number) => time >= from && (time >= catalog.allFrom || m >= HISTORY.largeMagnitude) && m >= floor;
        if (eligible(thresholdSince, threshold)) countAtLeast++;
        if (eligible(since, magnitude) && (!lastAsStrong || time > lastAsStrong.time)) lastAsStrong = { time, magnitude: m };
      }
    }
  }
  return { radiusKm: HISTORY.radiusKm, since: thresholdSince < since ? thresholdSince : since, until, threshold, countAtLeast, lastAsStrong };
}
