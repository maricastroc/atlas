import { createServer, type Server } from "node:http";
import { SOURCES } from "@atlas/domain";
import { loadMoments, readStatus, recentObservations, type Db } from "./db.ts";

const clamp = (value: string | null, fallback: number, min: number, max: number) => {
  const parsed = Number(value);
  return value !== null && Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

export function serve(db: Db, port: number): Server {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      response.end(JSON.stringify(body));
    };
    if (request.method !== "GET") return send(405, { error: "method not allowed" });
    const work =
      url.pathname === "/status"
        ? readStatus(db).then((status) => send(200, { now: new Date().toISOString(), sources: SOURCES, ...status }))
        : url.pathname === "/observations"
          ? recentObservations(db, clamp(url.searchParams.get("hours"), 24, 1, 24 * 30), clamp(url.searchParams.get("minmag"), 2.5, -2, 10), 2000).then((entries) =>
              send(200, { basis: "observed", count: entries.length, entries }),
            )
          : url.pathname === "/moments"
            ? loadMoments(db, Date.now() - clamp(url.searchParams.get("days"), 7, 1, 60) * 86_400_000).then((rows) =>
                send(200, { count: rows.length, moments: rows.map((row) => ({ ...row.moment, inFeed: row.inFeed })) }),
              )
            : Promise.resolve(send(404, { error: "not found" }));
    work.catch(() => send(500, { error: "internal error" }));
  });
  server.listen(port, "127.0.0.1");
  return server;
}
