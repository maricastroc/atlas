import type { Capture } from "@atlas/domain";
import { lastCaptureTime, lastSuccessByEndpoint, type Db } from "./db.ts";
import { ENDPOINTS, type Endpoint } from "./endpoints.ts";
import { ingestCapture, type IngestSummary } from "./pipeline.ts";
import { createRecorder, dayOf, readCaptures, type CaptureRecord, type RecordedCapture } from "./recorder.ts";

export interface CollectorOptions {
  db: Db;
  dataDir: string;
  userAgent: string;
  log: (line: string) => void;
  now?: () => number;
  endpoints?: readonly Endpoint[];
  fetcher?: typeof fetch;
  ingest?: (db: Db, capture: Capture, record: CaptureRecord) => Promise<IngestSummary>;
}

const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function createCollector({ db, dataDir, userAgent, log, now = Date.now, endpoints = ENDPOINTS, fetcher = fetch, ingest = ingestCapture }: CollectorOptions) {
  const recorder = createRecorder(dataDir);
  const backlog: RecordedCapture[] = [];
  const lastSuccess = new Map<string, number>();
  const timers = new Set<NodeJS.Timeout>();
  const inFlight = new Set<Promise<void>>();
  const abort = new AbortController();
  let chain: Promise<void> = Promise.resolve();
  let recording: Promise<void> = Promise.resolve();
  let stopped = false;
  let failing = false;

  const drain = (): Promise<void> => {
    chain = chain.then(async () => {
      while (backlog.length > 0) {
        const { capture, record } = backlog[0]!;
        let summary: IngestSummary;
        try {
          summary = await ingest(db, capture, record);
        } catch (error) {
          if (!failing) log(`${record.source}:${record.endpoint} ingest failed, ${backlog.length} captures waiting in order: ${message(error)}`);
          failing = true;
          return;
        }
        backlog.shift();
        if (failing) log(`database back, ${backlog.length} captures left to apply`);
        failing = false;
        if (capture.status === 200 && !summary.unreadable) lastSuccess.set(`${record.source}:${record.endpoint}`, record.fetchedAt);
        const detail = summary.unreadable
          ? "unreadable body"
          : `${summary.observations} events, ${summary.created} new, ${summary.revised} revised${summary.skipped ? `, ${summary.skipped} skipped` : ""}`;
        log(`${record.source}:${record.endpoint} ${record.status || "no response"} ${size(record.bytes)} ${detail}`);
      }
    });
    return chain;
  };

  async function fetchOnce(endpoint: Endpoint): Promise<void> {
    const url = endpoint.url(now(), lastSuccess.get(`${endpoint.source}:${endpoint.name}`) ?? null);
    let status = 0;
    let body = "";
    try {
      const response = await fetcher(url, { headers: { "user-agent": userAgent, accept: "application/json" }, signal: AbortSignal.any([AbortSignal.timeout(60_000), abort.signal]) });
      status = response.status;
      body = status === 200 ? await response.text() : "";
    } catch (error) {
      if (stopped) return;
      log(`${endpoint.source}:${endpoint.name} request failed: ${message(error)}`);
    }
    const fetchedAt = now();
    recording = recording.then(async () => {
      try {
        const record = await recorder.record({ source: endpoint.source, endpoint: endpoint.name, url, fetchedAt, status, body });
        backlog.push({ record, capture: { source: endpoint.source, endpoint: endpoint.name, fetchedAt, status, body } });
      } catch (error) {
        log(`${endpoint.source}:${endpoint.name} could not be written to disk: ${message(error)}`);
      }
    });
    await recording;
    await drain();
  }

  const tracked = (work: Promise<void>) => {
    inFlight.add(work);
    void work.finally(() => inFlight.delete(work));
    return work;
  };

  return {
    async recover(): Promise<number> {
      for (const [key, time] of await lastSuccessByEndpoint(db)) lastSuccess.set(key, time);
      const last = await lastCaptureTime(db);
      let found = 0;
      for await (const recorded of readCaptures(dataDir, last === null ? {} : { from: dayOf(last) })) {
        if (last !== null && recorded.record.fetchedAt <= last) continue;
        backlog.push(recorded);
        found++;
      }
      if (found > 0) log(`applying ${found} recorded captures that never reached the database`);
      await drain();
      return found;
    },
    async once(): Promise<void> {
      for (const endpoint of endpoints) await tracked(fetchOnce(endpoint));
    },
    pending: () => backlog.length,
    start(): void {
      endpoints.forEach((endpoint, index) => {
        const loop = async () => {
          if (stopped) return;
          const started = now();
          await tracked(fetchOnce(endpoint));
          if (stopped) return;
          const wait = Math.max(1000, endpoint.everySeconds * 1000 - (now() - started));
          const timer = setTimeout(() => {
            timers.delete(timer);
            void loop();
          }, wait);
          timers.add(timer);
        };
        const first = setTimeout(() => {
          timers.delete(first);
          void loop();
        }, index * 1500);
        timers.add(first);
      });
    },
    async stop(): Promise<void> {
      stopped = true;
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      abort.abort();
      await Promise.allSettled([...inFlight]);
      await chain;
    },
  };
}
