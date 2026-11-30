import { observationKey, type QuakeObservation } from "./observation.ts";

export interface CatalogEntry {
  observation: QuakeObservation;
  revision: number;
  firstSeenAt: number;
  lastSeenAt: number;
}

export type Catalog = ReadonlyMap<string, CatalogEntry>;

export interface ObservationChange {
  kind: "new" | "revised";
  key: string;
  revision: number;
  seenAt: number;
  fields: string[];
  observation: QuakeObservation;
}

const FIELDS = [
  "source",
  "sourceId",
  "time",
  "position",
  "depthKm",
  "magnitude",
  "magnitudeType",
  "eventType",
  "earthquake",
  "place",
  "agency",
  "review",
  "sourceUpdatedAt",
  "url",
  "feltReports",
  "tsunamiFlag",
  "alertLevel",
  "significance",
  "associatedIds",
] as const satisfies readonly (keyof QuakeObservation)[];

const IDENTITY = new Set<string>(["source", "sourceId", "sourceUpdatedAt", "url"]);

const same = (a: unknown, b: unknown): boolean =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((value, i) => value === b[i]) : a === b;

export function changedFields(before: QuakeObservation, after: QuakeObservation): string[] {
  return FIELDS.filter((field) => !IDENTITY.has(field) && !same(before[field], after[field]));
}

export function applyBatch(catalog: Catalog, seenAt: number, observations: readonly QuakeObservation[]): { catalog: Catalog; changes: ObservationChange[] } {
  const next = new Map(catalog);
  const changes: ObservationChange[] = [];
  for (const observation of observations) {
    const key = observationKey(observation);
    const entry = next.get(key);
    if (!entry) {
      next.set(key, { observation, revision: 1, firstSeenAt: seenAt, lastSeenAt: seenAt });
      changes.push({ kind: "new", key, revision: 1, seenAt, fields: [], observation });
      continue;
    }
    if (observation.sourceUpdatedAt < entry.observation.sourceUpdatedAt) {
      next.set(key, { ...entry, lastSeenAt: seenAt });
      continue;
    }
    const fields = changedFields(entry.observation, observation);
    if (fields.length === 0) {
      next.set(key, { ...entry, observation, lastSeenAt: seenAt });
      continue;
    }
    const revision = entry.revision + 1;
    next.set(key, { observation, revision, firstSeenAt: entry.firstSeenAt, lastSeenAt: seenAt });
    changes.push({ kind: "revised", key, revision, seenAt, fields, observation });
  }
  return { catalog: next, changes };
}

export function canonicalObservation(observation: QuakeObservation): unknown[] {
  return FIELDS.map((field) => observation[field]);
}

export function canonicalCatalog(catalog: Catalog): string {
  const keys = [...catalog.keys()].sort();
  return JSON.stringify(
    keys.map((key) => {
      const entry = catalog.get(key)!;
      return [key, entry.revision, entry.firstSeenAt, entry.lastSeenAt, canonicalObservation(entry.observation)];
    }),
  );
}
