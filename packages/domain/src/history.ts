import type { LonLat } from "@atlas/core";
import { clusterEvents, gkDays, inWindow, poissonTail, type Quake } from "./cluster.ts";
import { distanceKm, type SeismicEvent } from "./event.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const YEAR = 365.25 * DAY;

export interface HistoryCatalog {
  to: number;
  allFrom: number;
  largeFrom: number;
  lon: Float32Array;
  lat: Float32Array;
  magnitude: Float64Array;
  time: Float64Array;
  depth: Float32Array;
  main: Uint8Array;
  mains: Map<string, number[]>;
  byTime: Int32Array;
}

export const HISTORY = {
  radiusKm: 300,
  floor: 4.5,
  confidence: 0.9,
  minYears: 10,
  complete: [
    { magnitude: 7, from: "1900-01-01" },
    { magnitude: 5, from: "1973-01-01" },
    { magnitude: 4.5, from: "2000-01-01" },
  ],
};

const round1 = (value: number) => Math.round(value * 10) / 10;

export function indexHistory(raw: { from: { large: string; all: string }; to: string; columns?: string[]; rows: (number | null)[] }): HistoryCatalog {
  const width = raw.columns?.length ?? 4;
  const depthAt = raw.columns?.indexOf("depthKm") ?? -1;
  const count = raw.rows.length / width;
  const lon = new Float32Array(count);
  const lat = new Float32Array(count);
  const magnitude = new Float64Array(count);
  const time = new Float64Array(count);
  const depth = new Float32Array(count).fill(Number.NaN);
  const events: SeismicEvent[] = [];
  for (let i = 0; i < count; i++) {
    lon[i] = raw.rows[i * width]!;
    lat[i] = raw.rows[i * width + 1]!;
    magnitude[i] = round1(raw.rows[i * width + 2]!);
    time[i] = raw.rows[i * width + 3]! * 60_000;
    if (depthAt >= 0 && raw.rows[i * width + depthAt] !== null) depth[i] = raw.rows[i * width + depthAt]!;
    const id = String(i);
    events.push({ id, time: time[i]!, position: [lon[i]!, lat[i]!], depthKm: null, magnitude: magnitude[i]!, magnitudeType: null, place: null, review: "reviewed", sources: ["usgs"], members: [id], feltReports: null, tsunamiFlag: null });
  }
  const main = new Uint8Array(count).fill(1);
  for (const cluster of clusterEvents(events)) for (const event of cluster.events) if (event !== cluster.main) main[Number(event.id)] = 0;
  const mains = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    if (!main[i]) continue;
    const key = `${Math.floor(lat[i]!)},${Math.floor(lon[i]!)}`;
    const list = mains.get(key);
    if (list) list.push(i);
    else mains.set(key, [i]);
  }
  for (const list of mains.values()) list.sort((a, b) => magnitude[b]! - magnitude[a]! || time[a]! - time[b]!);
  const byTime = Int32Array.from([...main.keys()].filter((i) => main[i]).sort((a, b) => time[a]! - time[b]! || a - b));
  return { to: Date.parse(raw.to), allFrom: Date.parse(raw.from.all), largeFrom: Date.parse(raw.from.large), lon, lat, magnitude, time, depth, main, mains, byTime };
}

export function completeSince(magnitude: number): number | null {
  const rule = HISTORY.complete.find((entry) => magnitude >= entry.magnitude);
  return rule ? Date.parse(rule.from) : null;
}

export function poissonUpper(count: number, confidence: number): number {
  let low = 0;
  let high = count + 10 + 10 * Math.sqrt(count + 1);
  for (let step = 0; step < 100; step++) {
    const middle = (low + high) / 2;
    if (1 - poissonTail(count + 1, middle) > 1 - confidence) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export const historyUntil = (catalog: HistoryCatalog, firstTime: number) => Math.min(firstTime - HOUR, catalog.to);

export interface LocalHistory {
  radiusKm: number;
  until: number;
  magnitude: number;
  since: number;
  years: number;
  count: number;
  last: { time: number; magnitude: number } | null;
  rate: number;
  returnYears: number;
}

export function localHistory(catalog: HistoryCatalog, position: LonLat, magnitude: number, until: number): LocalHistory | null {
  const compared = Math.max(HISTORY.floor, round1(magnitude));
  const since = completeSince(compared);
  if (since === null) return null;
  const years = (until - since) / YEAR;
  if (years < HISTORY.minYears) return null;
  const [lon, lat] = position;
  const reach = HISTORY.radiusKm / 111;
  const lonReach = Math.min(180, reach / Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  const seen = new Set<string>();
  let count = 0;
  let last: LocalHistory["last"] = null;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      const key = `${cellLat},${cellLon}`;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const i of catalog.mains.get(key) ?? []) {
        if (catalog.magnitude[i]! < compared) break;
        const time = catalog.time[i]!;
        if (time < since || time >= until) continue;
        if (distanceKm(position, [catalog.lon[i]!, catalog.lat[i]!]) > HISTORY.radiusKm) continue;
        count++;
        if (!last || time > last.time) last = { time, magnitude: catalog.magnitude[i]! };
      }
    }
  }
  const rate = (poissonUpper(count, HISTORY.confidence) / years) * Math.pow(10, Math.max(0, HISTORY.floor - magnitude));
  return { radiusKm: HISTORY.radiusKm, until, magnitude: compared, since, years, count, last, rate, returnYears: 1 / rate };
}

const PARENT_REACH = gkDays(10) * DAY;

export function parentOf(catalog: HistoryCatalog, event: Quake, before: number, known: readonly Quake[] = []): Quake | null {
  let best: Quake | null = null;
  const consider = (candidate: Quake) => {
    if (candidate.time >= event.time || candidate.magnitude < event.magnitude || !inWindow(candidate, event)) return;
    if (!best || candidate.magnitude > best.magnitude || (candidate.magnitude === best.magnitude && candidate.time < best.time)) best = candidate;
  };
  const from = before - PARENT_REACH;
  let low = 0;
  let high = catalog.byTime.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (catalog.time[catalog.byTime[middle]!]! < from) low = middle + 1;
    else high = middle;
  }
  for (let k = low; k < catalog.byTime.length; k++) {
    const i = catalog.byTime[k]!;
    if (catalog.time[i]! >= before) break;
    if (catalog.magnitude[i]! < event.magnitude) continue;
    consider({ time: catalog.time[i]!, magnitude: catalog.magnitude[i]!, position: [catalog.lon[i]!, catalog.lat[i]!] });
  }
  for (const candidate of known) consider(candidate);
  return best;
}
