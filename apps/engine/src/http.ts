import { createServer, type Server } from "node:http";
import { SOURCES } from "@atlas/domain";
import { loadMoment, loadMoments, readStatus, recentObservations, type Db } from "./db.ts";
import { momentPage, type ContextData } from "./detection.ts";

const DAY = 86_400_000;

const clamp = (value: string | null, fallback: number, min: number, max: number) => {
  const parsed = Number(value);
  return value !== null && Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

export function serve(db: Db, port: number, data: ContextData): Server {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      response.end(JSON.stringify(body));
    };
    if (request.method !== "GET") return send(405, { error: "method not allowed" });
    const now = Date.now();
    const single = /^\/moments\/([^/]+)$/.exec(url.pathname);
    const work = (async () => {
      if (url.pathname === "/status") return send(200, { now: new Date(now).toISOString(), sources: SOURCES, ...(await readStatus(db)) });
      if (url.pathname === "/observations") {
        const entries = await recentObservations(db, clamp(url.searchParams.get("hours"), 24, 1, 24 * 30), clamp(url.searchParams.get("minmag"), 2.5, -2, 10), 2000);
        return send(200, { basis: "observed", count: entries.length, entries });
      }
      if (url.pathname === "/moments") {
        const rows = await loadMoments(db, now - clamp(url.searchParams.get("days"), 7, 1, 60) * DAY);
        const feedOnly = url.searchParams.get("feed") !== "all";
        const listed = rows.filter((row) => !feedOnly || row.inFeed).sort((a, b) => b.moment.anchor.time - a.moment.anchor.time);
        const items = [];
        for (const row of listed) {
          const page = await momentPage(db, data, row.moment, row.inFeed, now);
          items.push({
            id: row.moment.id,
            kind: row.moment.kind,
            stage: row.moment.stage,
            score: row.moment.score,
            inFeed: row.inFeed,
            time: row.moment.anchor.time,
            magnitude: row.moment.anchor.magnitude,
            title: page.description.title,
            place: page.description.place,
            lede: page.description.lede,
          });
        }
        return send(200, { now, count: items.length, moments: items });
      }
      if (single) {
        const found = await loadMoment(db, decodeURIComponent(single[1]!));
        if (!found) return send(404, { error: "moment not found" });
        return send(200, await momentPage(db, data, found.moment, found.inFeed, now));
      }
      return send(404, { error: "not found" });
    })();
    work.catch((error: unknown) => {
      console.error(error);
      send(500, { error: "internal error" });
    });
  });
  server.listen(port, "127.0.0.1");
  return server;
}
