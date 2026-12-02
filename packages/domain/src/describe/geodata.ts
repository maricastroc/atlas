import type { LonLat } from "@atlas/core";

export type FlatPolygon = number[][];

export function insidePolygon([lon, lat]: LonLat, polygon: FlatPolygon): boolean {
  const ring = (coordinates: number[]) => {
    let inside = false;
    for (let i = 0, j = coordinates.length - 2; i < coordinates.length; j = i, i += 2) {
      const xi = coordinates[i]!;
      const yi = coordinates[i + 1]!;
      const xj = coordinates[j]!;
      const yj = coordinates[j + 1]!;
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  if (!polygon[0] || !ring(polygon[0])) return false;
  return !polygon.slice(1).some(ring);
}

export interface MarineArea {
  name: string;
  kind: string;
  polygons: FlatPolygon[];
}

const SPELLING: Record<string, string> = { Gronelândia: "Groenlândia" };
const BRAZILIAN: Record<string, string> = { "Mar das Caraíbas": "Mar do Caribe" };
const USABLE = /^(Oceano|Mar|Golfo|Baía) /;

export function marineAreas(raw: { areas: MarineArea[] }): MarineArea[] {
  return raw.areas
    .map((area) => ({ ...area, name: area.name.replace(/^mar /, "Mar ").replace(/\p{L}+/gu, (word) => SPELLING[word] ?? word) }))
    .map((area) => ({ ...area, name: BRAZILIAN[area.name] ?? area.name }))
    .filter((area) => USABLE.test(area.name));
}

export function marineAreaAt(areas: readonly MarineArea[], position: LonLat): MarineArea | null {
  let found: MarineArea | null = null;
  for (const area of areas) {
    if (!area.polygons.some((polygon) => insidePolygon(position, polygon))) continue;
    if (!found || (found.kind === "ocean" && area.kind !== "ocean")) found = area;
  }
  return found;
}

export const preposition = (name: string) => (name.startsWith("Baía") ? "na" : "no");

export interface Country {
  code: string;
  polygons: FlatPolygon[];
}

export function countryAt(countries: readonly Country[], position: LonLat): string | null {
  return countries.find((country) => country.polygons.some((polygon) => insidePolygon(position, polygon)))?.code ?? null;
}
