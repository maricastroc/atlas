import type { Capture } from "@atlas/domain";
import type { Db } from "./db.ts";
import { ENDPOINTS, type Endpoint } from "./endpoints.ts";
import { ingestCapture } from "./pipeline.ts";
import { createRecorder } from "./recorder.ts";

export interface CollectorOptions {
  db: Db;
  dataDir: string;
  userAgent: string;
  log: (line: string) => void;
  now?: () => number;
}

const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);

export function createCollector({ db, dataDir, userAgent, log, now = Date.now }: CollectorOptions) {
  const recorder = createRecorder(dataDir);
  let queue: Promise<unknown> = Promise.resolve();
  const timers = new Set<NodeJS.Timeout>();
  let stopped = false;

  async function fetchOnce(endpoint: Endpoint): Promise<void> {
    const url = endpoint.url(now());
    let status = 0;
    let body = "";
    try {
      const response = await fetch(url, { headers: { "user-agent": userAgent, accept: "application/json" }, signal: AbortSignal.timeout(25_000) });
      status = response.status;
      body = status === 200 ? await response.text() : "";
    } catch (error) {
      log(`${endpoint.source}:${endpoint.name} request failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    const fetchedAt = now();
    const work = queue.then(async () => {
      const record = await recorder.record({ source: endpoint.source, endpoint: endpoint.name, url, fetchedAt, status, body });
      const capture: Capture = { source: endpoint.source, endpoint: endpoint.name, fetchedAt, status, body };
      const summary = await ingestCapture(db, capture, record);
      const detail = summary.unreadable
        ? "unreadable body"
        : `${summary.observations} events, ${summary.created} new, ${summary.revised} revised${summary.skipped ? `, ${summary.skipped} skipped` : ""}`;
      log(`${endpoint.source}:${endpoint.name} ${status || "no response"} ${size(record.bytes)} ${detail}`);
    });
    queue = work.catch((error: unknown) => log(`${endpoint.source}:${endpoint.name} ingest failed: ${error instanceof Error ? error.message : String(error)}`));
    await queue;
  }

  return {
    async once(): Promise<void> {
      for (const endpoint of ENDPOINTS) await fetchOnce(endpoint);
    },
    start(): void {
      ENDPOINTS.forEach((endpoint, index) => {
        const loop = async () => {
          if (stopped) return;
          const started = now();
          await fetchOnce(endpoint);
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
      await queue;
    },
  };
}
