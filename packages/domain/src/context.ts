import type { LonLat } from "@atlas/core";
import { distanceKm } from "./event.ts";

export type City = [lon: number, lat: number, population: number, name: string, country: string, timezone?: string, state?: string];

export interface CityIndex {
  cells: Map<string, City[]>;
}

export function indexCities(cities: readonly City[]): CityIndex {
  const cells = new Map<string, City[]>();
  for (const city of cities) {
    const key = `${Math.floor(city[1])},${Math.floor(city[0])}`;
    const list = cells.get(key);
    if (list) list.push(city);
    else cells.set(key, [city]);
  }
  return { cells };
}

export function nearestCity(index: CityIndex, position: LonLat, maxKm: number, minPopulation = 0): { city: City; distanceKm: number } | null {
  const [lon, lat] = position;
  const cosLat = Math.max(0.02, Math.cos((lat * Math.PI) / 180));
  const visited = new Set<string>();
  let best: { city: City; distanceKm: number } | null = null;
  for (let ring = 0; ; ring++) {
    const bound = (ring - 1) * 100;
    if (bound > maxKm || (best && bound > best.distanceKm)) break;
    const lonRing = Math.min(180, Math.ceil(ring / cosLat));
    for (let cellLat = Math.floor(lat) - ring; cellLat <= Math.floor(lat) + ring; cellLat++) {
      if (cellLat < -90 || cellLat > 89) continue;
      for (let step = Math.floor(lon) - lonRing; step <= Math.floor(lon) + lonRing; step++) {
        const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
        const key = `${cellLat},${cellLon}`;
        if (visited.has(key)) continue;
        visited.add(key);
        for (const city of index.cells.get(key) ?? []) {
          if (city[2] < minPopulation) continue;
          const km = distanceKm(position, [city[0], city[1]]);
          if (km <= maxKm && (!best || km < best.distanceKm)) best = { city, distanceKm: km };
        }
      }
    }
  }
  return best;
}

export function largestCity(index: CityIndex, position: LonLat, depthKm: number | null, maxKm: number): { city: City; distanceKm: number } | null {
  const depth = depthKm ?? 0;
  if (depth >= maxKm) return null;
  const surface = Math.sqrt(maxKm * maxKm - depth * depth);
  const [lon, lat] = position;
  const reach = surface / 111;
  const lonReach = Math.min(180, reach / Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  const seen = new Set<string>();
  let best: { city: City; distanceKm: number } | null = null;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      const key = `${cellLat},${cellLon}`;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const city of index.cells.get(key) ?? []) {
        const surfaceKm = distanceKm(position, [city[0], city[1]]);
        if (surfaceKm > surface) continue;
        const km = Math.hypot(surfaceKm, depth);
        if (!best || city[2] > best.city[2] || (city[2] === best.city[2] && km < best.distanceKm)) best = { city, distanceKm: km };
      }
    }
  }
  return best;
}
