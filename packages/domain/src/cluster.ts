import { distanceKm, type SeismicEvent } from "./event.ts";

const DAY = 86_400_000;

export const gkDistanceKm = (magnitude: number) => Math.pow(10, 0.1238 * magnitude + 0.983);
export const gkDays = (magnitude: number) => (magnitude >= 6.5 ? Math.pow(10, 0.032 * magnitude + 2.7389) : Math.pow(10, 0.5409 * magnitude - 0.547));

export const CLUSTERING = { foreshockDays: 14, minMagnitude: 2.5 };

export interface Cluster {
  events: SeismicEvent[];
  main: SeismicEvent;
}

const larger = (a: SeismicEvent, b: SeismicEvent) => a.magnitude > b.magnitude || (a.magnitude === b.magnitude && (a.time < b.time || (a.time === b.time && a.id < b.id)));

export function clusterEvents(all: readonly SeismicEvent[]): Cluster[] {
  const events = all.filter((event) => event.magnitude >= CLUSTERING.minMagnitude);
  const parent = events.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  const cells = new Map<string, number[]>();
  events.forEach((event, i) => {
    const key = `${Math.floor(event.position[1])},${Math.floor(event.position[0])}`;
    const list = cells.get(key);
    if (list) list.push(i);
    else cells.set(key, [i]);
  });
  events.forEach((event, i) => {
    const reachKm = gkDistanceKm(event.magnitude);
    const after = gkDays(event.magnitude) * DAY;
    const before = Math.min(CLUSTERING.foreshockDays, gkDays(event.magnitude)) * DAY;
    const [lon, lat] = event.position;
    const reach = reachKm / 111;
    const lonReach = reach / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
      for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
        const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
        for (const j of cells.get(`${cellLat},${cellLon}`) ?? []) {
          if (j === i || !larger(event, events[j]!)) continue;
          const other = events[j]!;
          const delta = other.time - event.time;
          if (delta > after || delta < -before) continue;
          if (distanceKm(event.position, other.position) > reachKm) continue;
          parent[find(j)] = find(i);
        }
      }
    }
  });
  const groups = new Map<number, SeismicEvent[]>();
  events.forEach((event, i) => {
    const root = find(i);
    const list = groups.get(root);
    if (list) list.push(event);
    else groups.set(root, [event]);
  });
  const clusters: Cluster[] = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    members.sort((a, b) => a.time - b.time || (a.id < b.id ? -1 : 1));
    clusters.push({ events: members, main: members.reduce((best, event) => (larger(event, best) ? event : best)) });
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
