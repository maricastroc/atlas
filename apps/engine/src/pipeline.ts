import { applyBatch, normalizeCapture, observationKey, type Capture, type CatalogEntry } from "@atlas/domain";
import { finishCapture, insertCapture, loadEntries, saveChanges, saveEntries, transaction, type Db } from "./db.ts";
import type { CaptureRecord } from "./recorder.ts";

export interface IngestSummary {
  observations: number;
  skipped: number;
  created: number;
  revised: number;
  unreadable: boolean;
}

export async function ingestCapture(db: Db, capture: Capture, record: CaptureRecord): Promise<IngestSummary> {
  return transaction(db, async (client) => {
    const captureId = await insertCapture(client, record);
    if (capture.status !== 200) return { observations: 0, skipped: 0, created: 0, revised: 0, unreadable: false };
    let batch;
    try {
      batch = normalizeCapture(capture);
    } catch {
      return { observations: 0, skipped: 0, created: 0, revised: 0, unreadable: true };
    }
    const known = await loadEntries(client, batch.observations);
    const { catalog, changes } = applyBatch(known, capture.fetchedAt, batch.observations);
    const touched = new Map<string, CatalogEntry>();
    for (const observation of batch.observations) {
      const key = observationKey(observation);
      touched.set(key, catalog.get(key)!);
    }
    await saveEntries(client, [...touched.values()]);
    await saveChanges(client, captureId, changes);
    await finishCapture(client, captureId, batch.observations.length, changes.length);
    return {
      observations: batch.observations.length,
      skipped: batch.skipped,
      created: changes.filter((change) => change.kind === "new").length,
      revised: changes.filter((change) => change.kind === "revised").length,
      unreadable: false,
    };
  });
}
