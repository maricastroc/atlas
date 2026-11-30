import { createServer, type Server } from "node:http";
import { fuseObservations, SOURCES } from "@atlas/domain";
import { archiveEvents, archiveList, archivePoints, archiveRecord, type ArchiveQuery } from "./archive.ts";
import { loadMoment, loadMoments, loadObservations, readStatus, recentObservations, type Db } from "./db.ts";
import { describedPage, momentPage, summarize, type ContextData } from "./detection.ts";

const DAY = 86_400_000;
const HOUR = 3_600_000;

const clamp = (value: string | null, fallback: number, min: number, max: number) => {
  const parsed = Number(value);
  return value !== null && value !== "" && Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

export function serve(db: Db, port: number, data: ContextData): Server {
  const archivePage = async (id: string, now: number) => {
    const record = await archiveRecord(db, id);
    return record ? describedPage(data, record.moment, archiveEvents(record), false, now) : null;
  };
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const query = url.searchParams;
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
        const entries = await recentObservations(db, clamp(query.get("hours"), 24, 1, 24 * 30), clamp(query.get("minmag"), 2.5, -2, 10), 2000);
        return send(200, { basis: "observed", count: entries.length, entries });
      }
      if (url.pathname === "/now") {
        const hours = clamp(query.get("hours"), 27, 1, 24 * 7);
        const events = fuseObservations(await loadObservations(db, now - hours * HOUR))
          .filter((event) => event.magnitude >= 2.5 && event.time <= now)
          .map((event) => ({ id: event.id, time: event.time, position: event.position, depthKm: event.depthKm, magnitude: event.magnitude, place: event.place }));
        const rows = (await loadMoments(db, now - 3 * DAY)).filter((row) => row.inFeed && row.moment.anchor.time >= now - DAY).sort((a, b) => b.moment.anchor.time - a.moment.anchor.time);
        const moments = [];
        for (const row of rows) moments.push(summarize(await momentPage(db, data, row.moment, row.inFeed, now), false));
        const today = new Date(now);
        const [onThisDay] = await archiveList(db, { mode: "day", month: today.getUTCMonth() + 1, day: today.getUTCDate(), minMagnitude: 7, limit: 1 });
        const archive = onThisDay ? summarize(describedPage(data, onThisDay.moment, archiveEvents(onThisDay), false, now), true) : null;
        return send(200, { now, events, moments, onThisDay: archive });
      }
      if (url.pathname === "/archive/points") {
        const points = await archivePoints(db, clamp(query.get("minmag"), 6.5, 4.5, 10));
        return send(200, { count: points.length, points });
      }
      if (url.pathname === "/archive/list") {
        const minMagnitude = clamp(query.get("minmag"), 6.5, 4.5, 10);
        const limit = clamp(query.get("limit"), 12, 1, 40);
        const mode = query.get("mode") ?? "top";
        const requested = query.get("kind");
        const kind = requested === "notable" || requested === "sequence" || requested === "swarm" ? requested : null;
        const spec: ArchiveQuery =
          mode === "year"
            ? { mode, year: clamp(query.get("year"), 2024, 1900, 2100), minMagnitude, limit, kind }
            : mode === "day"
              ? { mode, month: clamp(query.get("month"), 1, 1, 12), day: clamp(query.get("day"), 1, 1, 31), minMagnitude, limit, kind }
              : mode === "place"
                ? { mode, lon: clamp(query.get("lon"), 0, -180, 180), lat: clamp(query.get("lat"), 0, -90, 90), radiusKm: clamp(query.get("radius"), 300, 10, 2000), minMagnitude, limit, kind }
                : { mode: "top", minMagnitude, limit, kind };
        const records = await archiveList(db, spec);
        const moments = records.map((record) => summarize(describedPage(data, record.moment, archiveEvents(record), false, now), true));
        return send(200, { count: moments.length, moments });
      }
      if (url.pathname === "/moments") {
        const rows = await loadMoments(db, now - clamp(query.get("days"), 7, 1, 60) * DAY);
        const feedOnly = query.get("feed") !== "all";
        const listed = rows.filter((row) => !feedOnly || row.inFeed).sort((a, b) => b.moment.anchor.time - a.moment.anchor.time);
        const items = [];
        for (const row of listed) items.push(summarize(await momentPage(db, data, row.moment, row.inFeed, now), false));
        return send(200, { now, count: items.length, moments: items });
      }
      if (single) {
        const id = decodeURIComponent(single[1]!);
        if (/^a-\d{12}/.test(id)) {
          const page = await archivePage(id, now);
          return page ? send(200, { ...page, archive: true }) : send(404, { error: "moment not found" });
        }
        const found = await loadMoment(db, id);
        if (!found) return send(404, { error: "moment not found" });
        return send(200, { ...(await momentPage(db, data, found.moment, found.inFeed, now)), archive: false });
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
