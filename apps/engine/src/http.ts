import { angularDistance, type LonLat } from "@atlas/core";
import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createServer, type Server } from "node:http";
import { describePlace, fuseObservations, replayPackage, RULES, SOURCES, wherePhrase, type ArchivePoint, type Moment, type MomentPage, type MomentSummary, type NowDay, type ReplayStation } from "@atlas/domain";
import { archiveCountryCounts, archiveCountryIds, archiveEvents, archiveList, archivePoints, archiveRecord, archiveRegion, archiveVersion, type ArchiveQuery } from "./archive.ts";
import { buildPlaces, cityMembers, codesByName, insideSea, placeOutline, regionCountry, searchPlaces, seaMembers, type Place, type PlaceIndex } from "./places.ts";
import { lastCollection, lastSuccesses, loadMoment, loadMoments, loadObservations, loadObservationsByKeys, readStatus, recentObservations, type Db, type StoredMoment } from "./db.ts";
import { config } from "./config.ts";
import { collectionHealth } from "./health.ts";
import { catalogLate, catalogTo } from "./history-catalog.ts";
import { canonical, loadContextData, pageEvents, summarize, type ContextData } from "./detection.ts";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const NOW_CACHE_MS = 30_000;
export const NOW_DAY = { minMagnitude: 2.5, strongMagnitude: 4.5 };
export const REGION = { recent: 3, recentDays: 60 };
export const OPEN_PATHS = new Set(["/live", "/health"]);

type DayEvent = { time: number; magnitude: number; position: LonLat };

export function summarizeDay(events: readonly DayEvent[], now: number, where: (position: LonLat, magnitude: number) => string): NowDay {
  const recent = events.filter((event) => event.time >= now - DAY && event.time <= now && event.magnitude >= NOW_DAY.minMagnitude);
  const largest = recent.reduce<DayEvent | null>((best, event) => (!best || event.magnitude > best.magnitude ? event : best), null);
  return {
    from: now - DAY,
    to: now,
    minMagnitude: NOW_DAY.minMagnitude,
    count: recent.length,
    strong: recent.filter((event) => event.magnitude >= NOW_DAY.strongMagnitude).length,
    strongMagnitude: NOW_DAY.strongMagnitude,
    largest: largest ? { magnitude: largest.magnitude, time: largest.time, position: largest.position, where: where(largest.position, largest.magnitude) } : null,
  };
}

export const isCurrent = (moment: Pick<Moment, "stage" | "anchor">, lastEventTime: number, now: number) =>
  moment.anchor.time >= now - DAY || (moment.stage === "ongoing" && now - lastEventTime < RULES.ongoingHours * HOUR);

export class BadRequest extends Error {}

export const decimal = (query: URLSearchParams, name: string, fallback: number, min: number, max: number) => {
  const value = query.get(name);
  if (value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new BadRequest(`${name} must be a number`);
  return Math.min(max, Math.max(min, parsed));
};

export const whole = (query: URLSearchParams, name: string, fallback: number, min: number, max: number) => Math.trunc(decimal(query, name, fallback, min, max));

const sameSecret = (given: string | undefined, expected: string) => {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const visible = (row: StoredMoment) => row.moment.stage !== "retired" && row.description !== null;

export function archiveQuery(query: URLSearchParams): ArchiveQuery {
  const minMagnitude = decimal(query, "minmag", 6.5, 4.5, 10);
  const limit = whole(query, "limit", 12, 1, 40);
  const mode = query.get("mode") ?? "top";
  const requested = query.get("kind");
  const kind: Moment["kind"] | null = requested === "notable" || requested === "sequence" || requested === "swarm" ? requested : null;
  if (mode === "year") return { mode, year: whole(query, "year", 2024, 1900, 2100), minMagnitude, limit, kind };
  if (mode === "day") return { mode, month: whole(query, "month", 1, 1, 12), day: whole(query, "day", 1, 1, 31), minMagnitude, limit, kind };
  if (mode === "place") {
    const before = query.has("before") ? decimal(query, "before", 0, -8.64e15, 8.64e15) : null;
    return { mode, lon: decimal(query, "lon", 0, -180, 180), lat: decimal(query, "lat", 0, -90, 90), radiusKm: decimal(query, "radius", 300, 10, 2000), before, minMagnitude, limit, kind };
  }
  return { mode: "top", minMagnitude, limit, kind };
}

export function parseStations(text: string): ReplayStation[] {
  const seen = new Set<string>();
  const stations: ReplayStation[] = [];
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [, code, lat, lon, , , start] = line.split("|");
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const since = start ? Date.parse(`${start.trim().slice(0, 19)}Z`) : NaN;
    stations.push({ code, position: [Number(lon), Number(lat)], since: Number.isFinite(since) ? since : null });
  }
  return stations;
}

export const REPLAY_CACHE = { archive: "public, max-age=86400", closed: "public, max-age=3600", ongoing: "public, max-age=60" };

export function replayBody(page: MomentPage, stations: readonly ReplayStation[]) {
  const replay = replayPackage(page, stations);
  const made = (page.description as { made?: unknown }).made ?? null;
  const version = createHash("sha256").update(canonical({ replay, made })).digest("hex").slice(0, 16);
  return { version, made, ...replay };
}

export function serve(db: Db, port: number, secret: string | null = process.env.ENGINE_SECRET ?? null, shared?: () => Promise<ContextData>): Server {
  let catalogRead: { at: number; to: number | null } = { at: 0, to: null };
  let stations: Promise<{ code: string; position: LonLat }[]> | null = null;
  const stationList = () => (stations ??= readFile(join(config.fixturesDir, "earthscope", "stations-2024-01-01.txt"), "utf8").then(parseStations));
  const nowCache = new Map<string, { at: number; body: unknown }>();
  let context: Promise<ContextData> | null = null;
  const places = shared ?? (() => (context ??= loadContextData(config.fixturesDir, config.catalogDir)));
  let index: Promise<PlaceIndex> | null = null;
  const placeIndex = () => (index ??= places().then(buildPlaces));
  let regionCache: { version: string; points: Promise<ArchivePoint[]>; counts: Promise<Map<string, number>>; members: Map<string, string[]> } | null = null;
  const codes = () => places().then((data) => codesByName(data.countries));

  async function regionData() {
    const version = (await archiveVersion(db)) ?? "none";
    if (!regionCache || regionCache.version !== version) regionCache = { version, points: archivePoints(db, 4.5), counts: archiveCountryCounts(db), members: new Map() };
    return regionCache;
  }

  const codeOf = (place: Place) => place.id.slice("country:".length);

  async function membersOf(place: Place): Promise<string[]> {
    const cache = await regionData();
    const known = cache.members.get(place.id);
    if (known) return known;
    const ids =
      place.kind === "country"
        ? await archiveCountryIds(db, codeOf(place))
        : place.kind === "sea"
          ? seaMembers(await placeIndex(), place.id, await cache.points).map((point) => point.id)
          : cityMembers(place, await cache.points).map((point) => point.id);
    cache.members.set(place.id, ids);
    return ids;
  }

  async function countOf(place: Place): Promise<number> {
    if (place.kind === "country") return (await (await regionData()).counts).get(codeOf(place)) ?? 0;
    return (await membersOf(place)).length;
  }

  async function recentIn(place: Place, now: number): Promise<MomentSummary[]> {
    const entry = (await placeIndex()).byId.get(place.id)!;
    const { countries } = await places();
    const byName = await codes();
    const inside = (row: StoredMoment) =>
      place.kind === "country"
        ? regionCountry(countries, byName, row.description!.country, row.moment.anchor.position) === codeOf(place)
        : place.kind === "sea"
          ? insideSea(entry, row.moment.anchor.position)
          : angularDistance(place.center, row.moment.anchor.position) <= place.radiusDegrees;
    return (await loadMoments(db, now - REGION.recentDays * DAY))
      .filter((row) => visible(row) && row.inFeed && inside(row))
      .sort((a, b) => b.moment.anchor.time - a.moment.anchor.time)
      .slice(0, REGION.recent)
      .map((row) => summarize(row.moment, row.description!, row.inFeed, false));
  }

  async function livePage(found: StoredMoment, hops = 0): Promise<MomentPage | null> {
    if (found.moment.stage === "retired") {
      if (!found.moment.replacedBy || hops > 3) return null;
      const next = await loadMoment(db, found.moment.replacedBy);
      const page = next ? await livePage(next, hops + 1) : null;
      return page ? { ...page, replaced: found.moment.id } : null;
    }
    if (!found.description) return null;
    const events = fuseObservations(await loadObservationsByKeys(db, found.moment.observationKeys)).sort((a, b) => a.time - b.time);
    return { moment: found.moment, inFeed: found.inFeed, description: found.description, events: pageEvents(events), archive: false };
  }

  async function lastEventTime(moment: Moment): Promise<number> {
    const events = fuseObservations(await loadObservationsByKeys(db, moment.observationKeys));
    return events.reduce((last, event) => Math.max(last, event.time), moment.anchor.time);
  }

  async function nowBody(now: number, query: URLSearchParams) {
    const hours = whole(query, "hours", 27, 1, 24 * 7);
    const today = new Date(now);
    const month = whole(query, "month", today.getUTCMonth() + 1, 1, 12);
    const day = whole(query, "day", today.getUTCDate(), 1, 31);
    const key = `${hours}:${month}:${day}`;
    const cached = nowCache.get(key);
    if (cached && now - cached.at < NOW_CACHE_MS) return cached.body;
    const events = fuseObservations(await loadObservations(db, now - hours * HOUR))
      .filter((event) => event.magnitude >= NOW_DAY.minMagnitude && event.time <= now)
      .map((event) => ({ id: event.id, time: event.time, position: event.position, depthKm: event.depthKm, magnitude: event.magnitude, place: event.place }));
    const current: StoredMoment[] = [];
    for (const row of await loadMoments(db, now - 3 * DAY)) {
      if (!visible(row) || !row.inFeed) continue;
      if (isCurrent(row.moment, row.moment.anchor.time, now) || (row.moment.stage === "ongoing" && isCurrent(row.moment, await lastEventTime(row.moment), now))) current.push(row);
    }
    const moments = current.sort((a, b) => b.moment.anchor.time - a.moment.anchor.time).map((row) => summarize(row.moment, row.description!, row.inFeed, false));
    const [onThisDay] = await archiveList(db, { mode: "day", month, day, minMagnitude: 7, limit: 1 });
    const data = events.length ? await places() : null;
    const daySummary = summarizeDay(events, now, (position, magnitude) => (data ? wherePhrase(describePlace(position, data.cities, data.marine, data.countries, magnitude)) : ""));
    const body = { now, events, moments, onThisDay: onThisDay ? summarize(onThisDay.moment, onThisDay.description, false, true) : null, day: daySummary, collectedAt: await lastCollection(db) };
    nowCache.set(key, { at: now, body });
    if (nowCache.size > 64) nowCache.delete(nowCache.keys().next().value!);
    return body;
  }

  const server = createServer((request, response) => {
    const send = (status: number, body: unknown, cache = "no-store", extra: Record<string, string> = {}) => {
      response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": cache, ...extra });
      response.end(JSON.stringify(body));
    };
    if (request.method !== "GET") return send(405, { error: "method not allowed" });
    const url = new URL(request.url ?? "/", "http://localhost");
    if (secret && !OPEN_PATHS.has(url.pathname) && !sameSecret(request.headers["x-atlas-key"] as string | undefined, secret)) return send(401, { error: "missing or wrong key" });
    const query = url.searchParams;
    const now = Date.now();
    const single = /^\/moments\/([^/]+)(\/replay)?$/.exec(url.pathname);
    const work = (async () => {
      if (url.pathname === "/live") {
        const alive = await db.query("select 1").then(
          () => true,
          () => false,
        );
        return send(alive ? 200 : 503, { ok: alive });
      }
      if (url.pathname === "/status") return send(200, { now: new Date(now).toISOString(), sources: SOURCES, ...(await readStatus(db)) });
      if (url.pathname === "/observations") {
        const entries = await recentObservations(db, whole(query, "hours", 24, 1, 24 * 30), decimal(query, "minmag", 2.5, -2, 10), 2000);
        return send(200, { basis: "observed", count: entries.length, entries });
      }
      if (url.pathname === "/now") return send(200, await nowBody(now, query));
      if (url.pathname === "/health") {
        const health = collectionHealth(await lastSuccesses(db), now);
        if (now - catalogRead.at > HOUR) catalogRead = { at: now, to: await catalogTo(config.catalogDir) };
        const catalog = { to: catalogRead.to, late: catalogRead.to === null || catalogLate(catalogRead.to, now) };
        const ok = health.ok && !catalog.late;
        return send(ok ? 200 : 503, { ...health, ok, catalog });
      }
      if (url.pathname === "/archive/points") {
        const version = (await archiveVersion(db)) ?? "none";
        const minMagnitude = decimal(query, "minmag", 6.5, 4.5, 10);
        const etag = `"${version}:${minMagnitude}"`;
        if (request.headers["if-none-match"] === etag) {
          response.writeHead(304, { etag, "cache-control": "public, max-age=3600" });
          return response.end();
        }
        const points = await archivePoints(db, minMagnitude);
        return send(200, { count: points.length, points }, "public, max-age=3600", { etag });
      }
      if (url.pathname === "/places") {
        const found = searchPlaces(await placeIndex(), (query.get("q") ?? "").slice(0, 60));
        const counts = await Promise.all(found.map(countOf));
        return send(200, { places: found.map((place, i) => ({ ...place, count: counts[i] })) }, "public, max-age=300");
      }
      const region = /^\/places\/([^/]+)$/.exec(url.pathname);
      if (region) {
        const entry = (await placeIndex()).byId.get(decodeURIComponent(region[1]!));
        if (!entry) return send(404, { error: "place not found" });
        const [ids, recent] = await Promise.all([membersOf(entry.place), recentIn(entry.place, now)]);
        const outline = placeOutline(await placeIndex(), entry.place.id);
        return send(200, { place: { ...entry.place, count: ids.length }, ids, recent, outline }, "public, max-age=300");
      }
      if (url.pathname === "/archive/list" && query.get("mode") === "region") {
        const entry = (await placeIndex()).byId.get(query.get("place") ?? "");
        if (!entry) throw new BadRequest("unknown place");
        const minMagnitude = decimal(query, "minmag", 6.5, 4.5, 10);
        const limit = whole(query, "limit", 12, 1, 40);
        const year = query.has("year") ? whole(query, "year", 2000, 1900, 2100) : null;
        const filter = entry.place.kind === "country" ? { countryCode: codeOf(entry.place) } : { ids: await membersOf(entry.place) };
        const moments = (await archiveRegion(db, { ...filter, minMagnitude, year, limit })).map((record) => summarize(record.moment, record.description, false, true));
        return send(200, { count: moments.length, moments });
      }
      if (url.pathname === "/archive/list") {
        const spec = archiveQuery(query);
        const moments = (await archiveList(db, spec)).map((record) => summarize(record.moment, record.description, false, true));
        return send(200, { count: moments.length, moments });
      }
      if (url.pathname === "/moments") {
        const rows = await loadMoments(db, now - whole(query, "days", 7, 1, 60) * DAY);
        const feedOnly = query.get("feed") !== "all";
        const items = rows
          .filter((row) => visible(row) && (!feedOnly || row.inFeed))
          .sort((a, b) => b.moment.anchor.time - a.moment.anchor.time)
          .map((row) => summarize(row.moment, row.description!, row.inFeed, false));
        return send(200, { now, count: items.length, moments: items });
      }
      if (single) {
        let id: string;
        try {
          id = decodeURIComponent(single[1]!);
        } catch {
          throw new BadRequest("malformed id");
        }
        let page: MomentPage | null = null;
        if (/^a-\d{12}/.test(id)) {
          const record = await archiveRecord(db, id);
          if (record) page = { moment: record.moment, inFeed: false, description: record.description, events: pageEvents(archiveEvents(record)), archive: true };
        } else {
          const found = await loadMoment(db, id);
          page = found ? await livePage(found) : null;
        }
        if (!page) return send(404, { error: "moment not found" });
        if (!single[2]) return send(200, page);
        const body = replayBody(page, await stationList());
        const etag = `"${body.version}"`;
        const cache = page.archive ? REPLAY_CACHE.archive : page.moment.stage === "ongoing" ? REPLAY_CACHE.ongoing : REPLAY_CACHE.closed;
        if (request.headers["if-none-match"] === etag) {
          response.writeHead(304, { etag, "cache-control": cache });
          return response.end();
        }
        return send(200, body, cache, { etag });
      }
      return send(404, { error: "not found" });
    })();
    work.catch((error: unknown) => {
      if (error instanceof BadRequest) return send(400, { error: error.message });
      console.error(error);
      send(500, { error: "internal error" });
    });
  });
  server.listen(port, config.host);
  return server;
}
