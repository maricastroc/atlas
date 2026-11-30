import { validPosition, type NormalizedBatch, type QuakeObservation } from "../observation.ts";

interface EmscFeature {
  id?: unknown;
  properties?: Record<string, unknown> | null;
}

const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?Z$/;

export function parseInstant(value: unknown): number | null {
  const match = typeof value === "string" ? INSTANT.exec(value) : null;
  if (!match) return null;
  const [, year, month, day, hour, minute, second, fraction = ""] = match;
  const milliseconds = Number(fraction.padEnd(3, "0").slice(0, 3));
  return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second), milliseconds);
}

function observation(feature: EmscFeature): QuakeObservation | null {
  const properties = feature.properties ?? {};
  const id = text(properties.unid) ?? text(feature.id);
  const lon = finite(properties.lon);
  const lat = finite(properties.lat);
  const time = parseInstant(properties.time);
  const magnitude = finite(properties.mag);
  if (!id || lon === null || lat === null || !validPosition(lon, lat) || time === null || magnitude === null) return null;
  const depth = finite(properties.depth);
  const eventType = text(properties.evtype) ?? "unknown";
  return {
    source: "emsc",
    sourceId: id,
    time,
    position: [lon, lat],
    depthKm: depth === null ? null : Math.abs(depth),
    magnitude,
    magnitudeType: text(properties.magtype),
    eventType,
    earthquake: eventType.endsWith("e"),
    place: text(properties.flynn_region),
    agency: text(properties.auth),
    review: "preliminary",
    sourceUpdatedAt: parseInstant(properties.lastupdate) ?? time,
    url: `https://www.seismicportal.eu/eventdetails.html?unid=${encodeURIComponent(id)}`,
    feltReports: null,
    tsunamiFlag: null,
    alertLevel: null,
    significance: null,
    associatedIds: [],
  };
}

export function normalizeEmsc(body: string): NormalizedBatch {
  const collection = JSON.parse(body) as { features?: unknown };
  if (!Array.isArray(collection.features)) throw new Error("EMSC response without a features list");
  const observations: QuakeObservation[] = [];
  let skipped = 0;
  for (const feature of collection.features as EmscFeature[]) {
    const normalized = observation(feature);
    if (normalized) observations.push(normalized);
    else skipped++;
  }
  return { source: "emsc", generatedAt: null, observations, skipped };
}
