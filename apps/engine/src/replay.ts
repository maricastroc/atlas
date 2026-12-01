import { canonicalCatalog, replayStep, type Catalog, type ObservationChange } from "@atlas/domain";
import type { CaptureRecord } from "./recorder.ts";
import { readCaptures, sha256 } from "./recorder.ts";

export interface ReplaySummary {
  captures: number;
  unreadable: number;
  created: number;
  revised: number;
  observations: number;
  digest: string;
  capturesDigest: string;
  revisionsDigest: string;
  first: number | null;
  last: number | null;
  catalog: Catalog;
}

export const digestOf = (catalog: Catalog) => sha256(canonicalCatalog(catalog));

export const captureLine = (record: Pick<CaptureRecord, "source" | "endpoint" | "fetchedAt" | "status" | "sha256">) => [record.source, record.endpoint, record.fetchedAt, record.status, record.sha256];

export const revisionLine = (change: Pick<ObservationChange, "key" | "revision" | "kind" | "seenAt" | "fields">) => [change.key, change.revision, change.kind, change.seenAt, [...change.fields].sort()];

export const digestLines = (lines: unknown[][]) =>
  sha256(
    JSON.stringify(
      lines.map((line) => JSON.stringify(line)).sort(),
    ),
  );

export async function replayRecorded(dataDir: string, range: { from?: string; to?: string } = {}): Promise<ReplaySummary> {
  let catalog: Catalog = new Map();
  const summary = { captures: 0, unreadable: 0, created: 0, revised: 0, first: null as number | null, last: null as number | null };
  const captures: unknown[][] = [];
  const revisions: unknown[][] = [];
  for await (const { capture, record } of readCaptures(dataDir, range)) {
    const step = replayStep(catalog, capture);
    catalog = step.catalog;
    summary.captures++;
    captures.push(captureLine(record));
    if (step.unreadable) summary.unreadable++;
    for (const change of step.changes) {
      revisions.push(revisionLine(change));
      if (change.kind === "new") summary.created++;
      else summary.revised++;
    }
    summary.first ??= capture.fetchedAt;
    summary.last = capture.fetchedAt;
  }
  return { ...summary, observations: catalog.size, digest: digestOf(catalog), capturesDigest: digestLines(captures), revisionsDigest: digestLines(revisions), catalog };
}
