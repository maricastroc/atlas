import { distanceKm, type SeismicEvent } from "./event.ts";

const DAY = 86_400_000;

export const gkDistanceKm = (magnitude: number) => Math.pow(10, 0.1238 * magnitude + 0.983);
export const gkDays = (magnitude: number) => (magnitude >= 6.5 ? Math.pow(10, 0.032 * magnitude + 2.7389) : Math.pow(10, 0.5409 * magnitude - 0.547));
export const ruptureLengthKm = (magnitude: number) => Math.pow(10, -2.44 + 0.59 * magnitude);

export const CLUSTERING = { foreshockDays: 14, minMagnitude: 2.5, ruptureFrom: 7.5, countFloor: 4 };

export const windowKm = (magnitude: number) => (magnitude >= CLUSTERING.ruptureFrom ? Math.max(gkDistanceKm(magnitude), ruptureLengthKm(magnitude)) : gkDistanceKm(magnitude));
export const windowBeforeDays = (magnitude: number) => Math.min(CLUSTERING.foreshockDays, gkDays(magnitude));

export interface Cluster {
  events: SeismicEvent[];
  main: SeismicEvent;
}

const larger = (a: SeismicEvent, b: SeismicEvent) => a.magnitude > b.magnitude || (a.magnitude === b.magnitude && (a.time < b.time || (a.time === b.time && a.id < b.id)));

export type Quake = Pick<SeismicEvent, "time" | "magnitude" | "position">;

export function inWindow(main: Quake, event: Quake): boolean {
  const delta = event.time - main.time;
  if (delta > gkDays(main.magnitude) * DAY || delta < -windowBeforeDays(main.magnitude) * DAY) return false;
  return distanceKm(main.position, event.position) <= (delta < 0 ? gkDistanceKm(main.magnitude) : windowKm(main.magnitude));
}

export function clusterEvents(all: readonly SeismicEvent[]): Cluster[] {
  const events = all.filter((event) => event.magnitude >= CLUSTERING.minMagnitude);
  const cells = new Map<string, number[]>();
  events.forEach((event, i) => {
    const key = `${Math.floor(event.position[1])},${Math.floor(event.position[0])}`;
    const list = cells.get(key);
    if (list) list.push(i);
    else cells.set(key, [i]);
  });
  const order = events.map((_, i) => i).sort((a, b) => (larger(events[a]!, events[b]!) ? -1 : larger(events[b]!, events[a]!) ? 1 : 0));
  const owner = new Int32Array(events.length).fill(-1);
  const clusters: Cluster[] = [];
  for (const i of order) {
    if (owner[i] !== -1) continue;
    const main = events[i]!;
    owner[i] = i;
    const members = [main];
    const reach = windowKm(main.magnitude) / 111;
    const [lon, lat] = main.position;
    const lonReach = Math.min(180, reach / Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
    const seen = new Set<string>();
    for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
      for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
        const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
        const key = `${cellLat},${cellLon}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const j of cells.get(key) ?? []) {
          if (owner[j] !== -1 || !inWindow(main, events[j]!)) continue;
          owner[j] = i;
          members.push(events[j]!);
        }
      }
    }
    if (members.length < 2) continue;
    members.sort((a, b) => a.time - b.time || (a.id < b.id ? -1 : 1));
    clusters.push({ events: members, main });
  }
  return clusters.sort((a, b) => a.main.time - b.main.time || (a.main.id < b.main.id ? -1 : 1));
}

export function dominance(cluster: Cluster): number {
  const others = cluster.events.filter((event) => event !== cluster.main).map((event) => event.magnitude).sort((a, b) => b - a).slice(0, 3);
  if (others.length === 0) return Infinity;
  return cluster.main.magnitude - others.reduce((sum, value) => sum + value, 0) / others.length;
}

export function poissonTail(count: number, expected: number): number {
  if (count <= 0) return 1;
  let term = Math.exp(-expected);
  let below = term;
  for (let k = 1; k < count; k++) {
    term *= expected / k;
    below += term;
  }
  return Math.max(0, 1 - below);
}
