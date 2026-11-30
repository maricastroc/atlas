import type { LonLat } from "@atlas/core";
import { distanceKm } from "./event.ts";

export interface SeismicityGrid {
  years: number;
  bins: number[];
  cells: Record<string, number[]>;
}

export const RARITY = { radiusKm: 200, priorEvents: 0.5 };

export function annualRate(grid: SeismicityGrid, position: LonLat, magnitude: number): number {
  const [lon, lat] = position;
  const reach = RARITY.radiusKm / 111;
  const lonReach = reach / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  const base = grid.bins[0]!;
  let bin = 0;
  for (let i = 0; i < grid.bins.length; i++) if (magnitude >= grid.bins[i]!) bin = i;
  let counted = 0;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    if (cellLat < -90 || cellLat > 89) continue;
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      const counts = grid.cells[`${cellLat},${cellLon}`];
      if (!counts) continue;
      if (distanceKm(position, [cellLon + 0.5, cellLat + 0.5]) > RARITY.radiusKm) continue;
      counted += counts[bin] ?? 0;
    }
  }
  const reference = magnitude >= base ? grid.bins[bin]! : base;
  return ((counted + RARITY.priorEvents * Math.pow(10, base - reference)) * Math.pow(10, reference - magnitude)) / grid.years;
}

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

export const feltRadiusKm = (magnitude: number) => Math.min(500, Math.max(15, Math.pow(10, 0.5 * magnitude - 0.8)));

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

export function exposedPopulation(index: CityIndex, position: LonLat, depthKm: number | null, radiusKm: number): { population: number; largest: City | null } {
  const [lon, lat] = position;
  const depth = depthKm ?? 0;
  if (depth >= radiusKm) return { population: 0, largest: null };
  const surface = Math.sqrt(radiusKm * radiusKm - depth * depth);
  const reach = surface / 111;
  const lonReach = reach / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  let population = 0;
  let largest: City | null = null;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      for (const city of index.cells.get(`${cellLat},${cellLon}`) ?? []) {
        if (distanceKm(position, [city[0], city[1]]) > surface) continue;
        population += city[2];
        if (!largest || city[2] > largest[2]) largest = city;
      }
    }
  }
  return { population, largest };
}
