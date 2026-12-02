import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { retryReads } from "../src/db.ts";
import { collectionHealth } from "../src/health.ts";
import type { MomentPage } from "@atlas/domain";
import { archiveQuery, BadRequest, decimal, isCurrent, parseStations, replayBody, summarizeDay, whole } from "../src/http.ts";

describe("query parameters", () => {
  const query = (text: string) => new URLSearchParams(text);

  it("truncates whole numbers instead of failing with 12.5", () => {
    assert.equal(whole(query("limit=12.5"), "limit", 12, 1, 40), 12);
    assert.equal(whole(query("hours=1.5"), "hours", 27, 1, 168), 1);
  });

  it("keeps values inside their range and uses the default when missing", () => {
    assert.equal(whole(query("limit=900"), "limit", 12, 1, 40), 40);
    assert.equal(decimal(query("minmag="), "minmag", 6.5, 4.5, 10), 6.5);
    assert.equal(decimal(query(""), "minmag", 6.5, 4.5, 10), 6.5);
  });

  it("answers bad input with a 400, not a 500", () => {
    assert.throws(() => whole(query("limit=abc"), "limit", 12, 1, 40), BadRequest);
    assert.throws(() => decimal(query("lat=NaN"), "lat", 0, -90, 90), BadRequest);
  });

  it("cuts the place search before a moment only when asked", () => {
    const tohoku = Date.UTC(2011, 2, 11, 5, 46);
    assert.deepEqual(archiveQuery(query(`mode=place&lon=142.4&lat=38.3&radius=300&minmag=4.5&limit=3&before=${tohoku}`)), { mode: "place", lon: 142.4, lat: 38.3, radiusKm: 300, before: tohoku, minMagnitude: 4.5, limit: 3, kind: null });
    assert.equal((archiveQuery(query("mode=place&lon=142.4&lat=38.3")) as { before: number | null }).before, null);
    assert.throws(() => archiveQuery(query("mode=place&before=ontem")), BadRequest);
  });
});

describe("now", () => {
  const HOUR = 3_600_000;
  const now = Date.UTC(2026, 11, 1, 19, 0);
  const at = (hoursAgo: number, magnitude: number) => ({ time: now - hoursAgo * HOUR, magnitude, position: [0, 0] as [number, number] });

  it("counts exactly the 24 hours the text names, from the edge to now", () => {
    const day = summarizeDay([at(24, 3), at(24 + 1 / 3_600_000, 6), at(0, 2.5), at(-1 / 3_600_000, 5), at(1, 2.4)], now, () => "no lugar");
    assert.equal(day.count, 2);
    assert.equal(day.from, now - 24 * HOUR);
    assert.equal(day.to, now);
    assert.equal(day.largest?.magnitude, 3);
  });

  it("counts the strong ones inside the same window and names the place of the largest", () => {
    const day = summarizeDay([at(2, 4.5), at(3, 5.2), at(30, 7)], now, (_, magnitude) => `perto de M${magnitude}`);
    assert.equal(day.strong, 2);
    assert.equal(day.largest?.where, "perto de M5.2");
  });

  it("keeps a sequence current while its last tremor is less than 48 hours old", () => {
    const anchor = { time: now - 40 * HOUR, position: [0, 0] as [number, number], eventId: "x", depthKm: 10, magnitude: 7.4, place: null, sources: [], review: "reviewed" as const };
    assert.equal(isCurrent({ stage: "ongoing", anchor }, now - 20 * HOUR, now), true);
    assert.equal(isCurrent({ stage: "ongoing", anchor }, now - 48 * HOUR, now), false);
    assert.equal(isCurrent({ stage: "closed", anchor }, now - 1 * HOUR, now), false);
    assert.equal(isCurrent({ stage: "closed", anchor: { ...anchor, time: now - 23 * HOUR } }, now - 23 * HOUR, now), true);
  });
});

describe("database reads", () => {
  const noWait = async () => {};

  it("retries a read when the connection drops, then answers", async () => {
    let calls = 0;
    const query = retryReads(async () => {
      calls++;
      if (calls < 3) throw Object.assign(new Error("Connection terminated unexpectedly"), {});
      return "rows";
    }, noWait);
    assert.equal(await query("select 1"), "rows");
    assert.equal(calls, 3);
  });

  it("never retries a write, nor an error that is not about the connection", async () => {
    let calls = 0;
    const failing = retryReads(async () => {
      calls++;
      throw Object.assign(new Error("Connection terminated unexpectedly"), {});
    }, noWait);
    await assert.rejects(failing("insert into moment values (1)"));
    assert.equal(calls, 1);
    calls = 0;
    const syntax = retryReads(async () => {
      calls++;
      throw Object.assign(new Error("syntax error"), { code: "42601" });
    }, noWait);
    await assert.rejects(syntax("select nope"));
    assert.equal(calls, 1);
  });

  it("gives up after a few attempts so a request does not hang", async () => {
    let calls = 0;
    const query = retryReads(async () => {
      calls++;
      throw Object.assign(new Error("the database system is in recovery mode"), { code: "57P03" });
    }, noWait);
    await assert.rejects(query({ text: "select 1" }));
    assert.equal(calls, 4);
  });
});

describe("collection health", () => {
  const now = Date.UTC(2026, 11, 1, 19, 0);
  const endpoints = [
    { source: "usgs" as const, name: "all_hour", everySeconds: 60, url: () => "" },
    { source: "usgs" as const, name: "updated", everySeconds: 3600, url: () => "" },
  ];

  it("is up to date when each endpoint succeeded within its window", () => {
    const health = collectionHealth(new Map([["usgs:all_hour", now - 10 * 60_000], ["usgs:updated", now - 2 * 3_600_000]]), now, endpoints);
    assert.equal(health.ok, true);
  });

  it("is late after 15 minutes for the minute feeds and after three intervals for the slow ones", () => {
    const minute = collectionHealth(new Map([["usgs:all_hour", now - 16 * 60_000], ["usgs:updated", now - 60_000]]), now, endpoints);
    assert.equal(minute.ok, false);
    assert.deepEqual(minute.endpoints.filter((e) => e.late).map((e) => e.endpoint), ["usgs:all_hour"]);
    const slow = collectionHealth(new Map([["usgs:all_hour", now - 60_000], ["usgs:updated", now - 3 * 3_600_000 - 1]]), now, endpoints);
    assert.deepEqual(slow.endpoints.filter((e) => e.late).map((e) => e.endpoint), ["usgs:updated"]);
  });

  it("counts an endpoint that never succeeded as late", () => {
    const health = collectionHealth(new Map(), now, endpoints);
    assert.equal(health.endpoints.every((e) => e.late), true);
  });
});

describe("replay package", () => {
  const page = {
    moment: { id: "usgs:test", stage: "closed", anchor: { time: Date.UTC(2026, 10, 23, 2, 40), position: [169.6, -19.9], depthKm: 598, magnitude: 6.5 } },
    description: { facts: [{ id: "magnitude", display: "6,5", basis: "observed", label: "", detail: "" }], lede: "lede", made: { methods: { description: 11 }, data: "abc" } },
    events: [{ id: "a", time: Date.UTC(2026, 10, 23, 2, 40), position: [169.6, -19.9], depthKm: 598, magnitude: 6.5, sources: ["usgs"] }],
    archive: false,
    inFeed: true,
  } as unknown as MomentPage;
  const stations = parseStations("#Network|Station|Latitude|Longitude\nIU|ANMO|34.95|-106.46\nIU|ANMO|34.95|-106.46\nG|KOG|5.2|-52.73\n");

  it("reads each station once", () => {
    assert.deepEqual(stations.map((station) => station.code), ["ANMO", "KOG"]);
  });

  it("gives the same version for the same moment and a new one when the text method changes", () => {
    const first = replayBody(page, stations);
    assert.equal(first.version, replayBody(structuredClone(page), stations).version);
    const changed = { ...page, description: { ...page.description, made: { methods: { description: 12 }, data: "abc" } } } as unknown as MomentPage;
    assert.notEqual(first.version, replayBody(changed, stations).version);
    assert.equal(first.format, 2);
  });

  it("keeps the start date of each station, to tell which ones existed at the time of a quake", () => {
    const dated = parseStations("#Network|Station|Latitude|Longitude|Elevation|SiteName|StartTime|EndTime\nIU|ANMO|34.95|-106.46|1850|Albuquerque|1989-08-31T00:00:00.0000|\nG|XYZ|5.2|-52.73|0|Nowhere||\n");
    assert.deepEqual(dated.map((station) => station.since), [Date.UTC(1989, 7, 31), null]);
  });
});
