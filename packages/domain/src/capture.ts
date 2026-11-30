import type { SourceId } from "./basis.ts";
import { applyBatch, type Catalog, type ObservationChange } from "./catalog.ts";
import { normalizeEmsc } from "./normalize/emsc.ts";
import { normalizeUsgs } from "./normalize/usgs.ts";
import type { NormalizedBatch } from "./observation.ts";

export interface Capture {
  source: SourceId;
  endpoint: string;
  fetchedAt: number;
  status: number;
  body: string;
}

export function normalizeCapture(capture: Capture): NormalizedBatch {
  return capture.source === "usgs" ? normalizeUsgs(capture.body) : normalizeEmsc(capture.body);
}

export interface ReplayStep {
  catalog: Catalog;
  changes: ObservationChange[];
  observations: number;
  skipped: number;
  unreadable: boolean;
}

export function replayStep(catalog: Catalog, capture: Capture): ReplayStep {
  if (capture.status !== 200) return { catalog, changes: [], observations: 0, skipped: 0, unreadable: false };
  let batch: NormalizedBatch;
  try {
    batch = normalizeCapture(capture);
  } catch {
    return { catalog, changes: [], observations: 0, skipped: 0, unreadable: true };
  }
  const step = applyBatch(catalog, capture.fetchedAt, batch.observations);
  return { catalog: step.catalog, changes: step.changes, observations: batch.observations.length, skipped: batch.skipped, unreadable: false };
}

export interface ReplayResult {
  catalog: Catalog;
  changes: ObservationChange[];
  captures: number;
  unreadable: number;
}

export function replay(captures: Iterable<Capture>, initial: Catalog = new Map()): ReplayResult {
  let catalog = initial;
  const changes: ObservationChange[] = [];
  let count = 0;
  let unreadable = 0;
  for (const capture of captures) {
    count++;
    const step = replayStep(catalog, capture);
    catalog = step.catalog;
    changes.push(...step.changes);
    if (step.unreadable) unreadable++;
  }
  return { catalog, changes, captures: count, unreadable };
}
