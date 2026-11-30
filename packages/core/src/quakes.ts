import type { LonLat } from "./geo.ts";

export interface Quake {
  id: string;
  time: number;
  updated: number;
  position: LonLat;
  depthKm: number;
  magnitude: number;
  magnitudeType: string;
  place: string;
  status: "automatic" | "reviewed" | "deleted";
  url: string;
}

export interface QuakeFeed {
  generated: number;
  title: string;
  quakes: Quake[];
}

interface UsgsFeature {
  id: string;
  geometry: { coordinates: [number, number, number] };
  properties: {
    mag: number | null;
    place: string | null;
    time: number;
    updated: number;
    status: string;
    magType: string | null;
    url: string;
    type: string;
  };
}

interface UsgsCollection {
  metadata: { generated: number; title: string };
  features: UsgsFeature[];
}

export function parseUsgsFeed(collection: UsgsCollection): QuakeFeed {
  const quakes: Quake[] = [];
  for (const feature of collection.features) {
    const { properties, geometry } = feature;
    if (properties.mag === null || properties.status === "deleted") continue;
    const [lon, lat, depth] = geometry.coordinates;
    quakes.push({
      id: feature.id,
      time: properties.time,
      updated: properties.updated,
      position: [lon, lat],
      depthKm: depth,
      magnitude: properties.mag,
      magnitudeType: properties.magType ?? "",
      place: properties.place ?? "",
      status: properties.status === "reviewed" ? "reviewed" : "automatic",
      url: properties.url,
    });
  }
  quakes.sort((a, b) => a.time - b.time);
  return { generated: collection.metadata.generated, title: collection.metadata.title, quakes };
}

export function quakesInWindow(quakes: Quake[], from: number, to: number): Quake[] {
  return quakes.filter((quake) => quake.time > from && quake.time <= to);
}

export function quakeRadiusPx(magnitude: number): number {
  return 2 * Math.pow(1.52, Math.max(0, magnitude - 2)) + 1;
}

export function quakeEnergyRatio(a: number, b: number): number {
  return Math.pow(10, 1.5 * (a - b));
}
