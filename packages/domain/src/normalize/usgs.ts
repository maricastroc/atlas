import { validPosition, type NormalizedBatch, type QuakeObservation } from "../observation.ts";

interface UsgsFeature {
  id?: unknown;
  geometry?: { coordinates?: unknown } | null;
  properties?: Record<string, unknown> | null;
}

const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

function observation(feature: UsgsFeature): QuakeObservation | null {
  const properties = feature.properties ?? {};
  const coordinates = Array.isArray(feature.geometry?.coordinates) ? (feature.geometry.coordinates as unknown[]) : [];
  const id = text(feature.id);
  const lon = finite(coordinates[0]);
  const lat = finite(coordinates[1]);
  const time = finite(properties.time);
  const magnitude = finite(properties.mag);
  const status = text(properties.status);
  if (!id || lon === null || lat === null || !validPosition(lon, lat) || time === null || magnitude === null) return null;
  const eventType = status === "deleted" ? "deleted" : (text(properties.type) ?? "unknown");
  const tsunami = finite(properties.tsunami);
  return {
    source: "usgs",
    sourceId: id,
    time,
    position: [lon, lat],
    depthKm: finite(coordinates[2]),
    magnitude,
    magnitudeType: text(properties.magType),
    eventType,
    earthquake: eventType === "earthquake",
    place: text(properties.place),
    agency: text(properties.net),
    review: status === "reviewed" ? "reviewed" : "preliminary",
    sourceUpdatedAt: finite(properties.updated) ?? time,
    url: text(properties.url),
    feltReports: finite(properties.felt),
    tsunamiFlag: tsunami === null ? null : tsunami === 1,
    alertLevel: text(properties.alert),
    significance: finite(properties.sig),
    associatedIds: (text(properties.ids) ?? "").split(",").filter((other) => other.length > 0 && other !== id),
  };
}

export function normalizeUsgs(body: string): NormalizedBatch {
  const collection = JSON.parse(body) as { metadata?: { generated?: unknown }; features?: unknown };
  if (!Array.isArray(collection.features)) throw new Error("USGS response without a features list");
  const observations: QuakeObservation[] = [];
  let skipped = 0;
  for (const feature of collection.features as UsgsFeature[]) {
    const normalized = observation(feature);
    if (normalized) observations.push(normalized);
    else skipped++;
  }
  return { source: "usgs", generatedAt: finite(collection.metadata?.generated), observations, skipped };
}
