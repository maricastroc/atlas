import { angularDistance, DEG, type LonLat } from "@atlas/core";
import { cityName, countryName, insidePolygon, type ArchivePoint, type City, type Country, type FlatPolygon } from "@atlas/domain";
import type { ContextData } from "./detection.ts";

export type PlaceKind = "country" | "sea" | "city";

export interface Place {
  id: string;
  kind: PlaceKind;
  name: string;
  detail: string | null;
  center: LonLat;
  radiusDegrees: number;
}

interface Entry {
  place: Place;
  words: string[];
  folded: string;
  polygons: FlatPolygon[];
  population: number;
}

export interface PlaceIndex {
  entries: Entry[];
  byId: Map<string, Entry>;
}

export const PLACE_SEARCH = { limit: 8, perKind: { country: 3, sea: 3, city: 5 }, cityRadiusKm: 300, minShare: 0.2, coastKm: 300 };

export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const wordsOf = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const unit = ([lon, lat]: LonLat): [number, number, number] => [Math.cos(lat * DEG) * Math.cos(lon * DEG), Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG)];

function ringArea(ring: number[]): number {
  let lonMin = Infinity;
  let lonMax = -Infinity;
  let latMin = Infinity;
  let latMax = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    lonMin = Math.min(lonMin, ring[i]!);
    lonMax = Math.max(lonMax, ring[i]!);
    latMin = Math.min(latMin, ring[i + 1]!);
    latMax = Math.max(latMax, ring[i + 1]!);
  }
  return (lonMax - lonMin) * (latMax - latMin) * Math.cos(((latMin + latMax) / 2) * DEG);
}

export function frameOf(polygons: readonly FlatPolygon[]): { center: LonLat; radiusDegrees: number } {
  const sized = polygons.map((polygon) => ({ polygon, area: ringArea(polygon[0] ?? []) }));
  const largest = Math.max(...sized.map((item) => item.area));
  const kept = sized.filter((item) => item.area >= largest * PLACE_SEARCH.minShare).map((item) => item.polygon);
  const sum = [0, 0, 0];
  const points: LonLat[] = [];
  for (const polygon of kept) {
    const ring = polygon[0] ?? [];
    for (let i = 0; i < ring.length; i += 2) {
      const point: LonLat = [ring[i]!, ring[i + 1]!];
      points.push(point);
      const v = unit(point);
      sum[0]! += v[0];
      sum[1]! += v[1];
      sum[2]! += v[2];
    }
  }
  const length = Math.hypot(sum[0]!, sum[1]!, sum[2]!) || 1;
  const center: LonLat = [Math.atan2(sum[1]!, sum[0]!) / DEG, Math.asin(sum[2]! / length) / DEG];
  const radiusDegrees = points.reduce((most, point) => Math.max(most, angularDistance(center, point)), 0);
  return { center: [Number(center[0].toFixed(3)), Number(center[1].toFixed(3))], radiusDegrees: Number(radiusDegrees.toFixed(2)) };
}

export function buildPlaces(data: Pick<ContextData, "countries" | "marine" | "cities">): PlaceIndex {
  const entries: Entry[] = [];
  for (const country of data.countries) {
    const name = countryName(country.code);
    entries.push({ place: { id: `country:${country.code}`, kind: "country", name, detail: null, ...frameOf(country.polygons) }, words: wordsOf(name), folded: fold(name), polygons: country.polygons, population: 0 });
  }
  const seas = new Map<string, FlatPolygon[]>();
  for (const area of data.marine) seas.set(area.name, [...(seas.get(area.name) ?? []), ...area.polygons]);
  for (const [name, polygons] of seas) {
    const id = `sea:${fold(name).replace(/[^a-z0-9]+/g, "-")}`;
    entries.push({ place: { id, kind: "sea", name, detail: null, ...frameOf(polygons) }, words: wordsOf(name), folded: fold(name), polygons, population: 0 });
  }
  const cities: City[] = [...data.cities.cells.values()].flat();
  cities.forEach((city, index) => {
    const name = cityName(city);
    const detail = countryName(city[4]);
    const place: Place = { id: `city:${index}`, kind: "city", name, detail, center: [city[0], city[1]], radiusDegrees: PLACE_SEARCH.cityRadiusKm / 111.195 };
    entries.push({ place, words: wordsOf(name), folded: fold(name), polygons: [], population: city[2] });
  });
  return { entries, byId: new Map(entries.map((entry) => [entry.place.id, entry])) };
}

const KIND_ORDER: Record<PlaceKind, number> = { country: 0, sea: 1, city: 2 };

export function searchPlaces(index: PlaceIndex, query: string): Place[] {
  const tokens = wordsOf(query);
  const whole = fold(query.trim());
  if (!tokens.length) return [];
  const scored: { entry: Entry; score: number }[] = [];
  for (const entry of index.entries) {
    if (!tokens.every((token) => entry.words.some((word) => word.startsWith(token)))) continue;
    const score = entry.folded === whole ? 0 : entry.folded.startsWith(whole) ? 1 : 2;
    scored.push({ entry, score });
  }
  const group = (entry: Entry) => (entry.place.kind === "city" ? 1 : 0);
  scored.sort(
    (a, b) =>
      group(a.entry) - group(b.entry) ||
      a.score - b.score ||
      KIND_ORDER[a.entry.place.kind] - KIND_ORDER[b.entry.place.kind] ||
      b.entry.population - a.entry.population ||
      a.entry.place.name.localeCompare(b.entry.place.name, "pt-BR"),
  );
  const taken: Record<PlaceKind, number> = { country: 0, sea: 0, city: 0 };
  const result: Place[] = [];
  for (const { entry } of scored) {
    if (result.length >= PLACE_SEARCH.limit) break;
    if (taken[entry.place.kind] >= PLACE_SEARCH.perKind[entry.place.kind]) continue;
    taken[entry.place.kind]++;
    result.push(entry.place);
  }
  return result;
}

export function insideSea(entry: { polygons: FlatPolygon[] }, position: LonLat): boolean {
  return entry.polygons.some((polygon) => insidePolygon(position, polygon));
}

export function seaMembers(index: PlaceIndex, id: string, points: readonly ArchivePoint[]): ArchivePoint[] {
  const entry = index.byId.get(id);
  if (!entry || entry.place.kind !== "sea") return [];
  return points.filter((point) => insideSea(entry, [point.lon, point.lat]));
}

export function cityMembers(place: Place, points: readonly ArchivePoint[]): ArchivePoint[] {
  return points.filter((point) => angularDistance(place.center, [point.lon, point.lat]) <= place.radiusDegrees);
}

export function nearestCountry(countries: readonly Country[], position: LonLat, maxKm: number): string | null {
  const reach = maxKm / 111.195;
  let best = reach;
  let code: string | null = null;
  for (const country of countries) {
    for (const polygon of country.polygons) {
      const ring = polygon[0] ?? [];
      let lonMin = Infinity;
      let lonMax = -Infinity;
      let latMin = Infinity;
      let latMax = -Infinity;
      for (let i = 0; i < ring.length; i += 2) {
        lonMin = Math.min(lonMin, ring[i]!);
        lonMax = Math.max(lonMax, ring[i]!);
        latMin = Math.min(latMin, ring[i + 1]!);
        latMax = Math.max(latMax, ring[i + 1]!);
      }
      const slack = reach / Math.max(0.1, Math.cos(position[1] * DEG));
      const lon = position[0];
      const inLon = lonMax - lonMin > 300 || (lon >= lonMin - slack && lon <= lonMax + slack) || (lon + 360 >= lonMin - slack && lon + 360 <= lonMax + slack) || (lon - 360 >= lonMin - slack && lon - 360 <= lonMax + slack);
      if (!inLon || position[1] < latMin - reach || position[1] > latMax + reach) continue;
      for (let i = 0; i < ring.length; i += 2) {
        const d = angularDistance(position, [ring[i]!, ring[i + 1]!]);
        if (d < best) {
          best = d;
          code = country.code;
        }
      }
    }
  }
  return code;
}

export function codesByName(countries: readonly Country[]): Map<string, string> {
  return new Map(countries.map((country) => [countryName(country.code), country.code]));
}

export function regionCountry(countries: readonly Country[], byName: ReadonlyMap<string, string>, country: string | null, position: LonLat): string | null {
  const named = country === null ? undefined : byName.get(country);
  return named ?? nearestCountry(countries, position, PLACE_SEARCH.coastKm);
}

export function placeOutline(index: PlaceIndex, id: string): number[][] {
  const entry = index.byId.get(id);
  if (!entry || entry.place.kind !== "country") return [];
  return entry.polygons.map((polygon) => {
    const ring = polygon[0] ?? [];
    const out: number[] = [];
    for (let i = 0; i < ring.length; i += 2) {
      const lon = Math.round(ring[i]! * 100) / 100;
      const lat = Math.round(ring[i + 1]! * 100) / 100;
      if (out.length && out[out.length - 2] === lon && out[out.length - 1] === lat) continue;
      out.push(lon, lat);
    }
    return out;
  });
}
