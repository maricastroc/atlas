import { canonicalCatalog, replayStep, type Catalog } from "@atlas/domain";
import { readCaptures, sha256 } from "./recorder.ts";

export interface ReplaySummary {
  captures: number;
  unreadable: number;
  created: number;
  revised: number;
  observations: number;
  digest: string;
  first: number | null;
  last: number | null;
  catalog: Catalog;
}

export const digestOf = (catalog: Catalog) => sha256(canonicalCatalog(catalog));

export async function replayRecorded(dataDir: string, range: { from?: string; to?: string } = {}): Promise<ReplaySummary> {
  let catalog: Catalog = new Map();
  const summary = { captures: 0, unreadable: 0, created: 0, revised: 0, first: null as number | null, last: null as number | null };
  for await (const { capture } of readCaptures(dataDir, range)) {
    const step = replayStep(catalog, capture);
    catalog = step.catalog;
    summary.captures++;
    if (step.unreadable) summary.unreadable++;
    for (const change of step.changes) {
      if (change.kind === "new") summary.created++;
      else summary.revised++;
    }
    summary.first ??= capture.fetchedAt;
    summary.last = capture.fetchedAt;
  }
  return { ...summary, observations: catalog.size, digest: digestOf(catalog), catalog };
}
