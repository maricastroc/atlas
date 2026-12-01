import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { canonicalCatalog, normalizeUsgs, replay, type Capture } from "@atlas/domain";
import { createCollector } from "../src/collect.ts";
import { ENDPOINTS, revisionsSince } from "../src/endpoints.ts";
import { createRecorder, readCaptures, recordedDays, sha256 } from "../src/recorder.ts";
import { replayRecorded } from "../src/replay.ts";

const fixture = (path: string) => readFile(join(import.meta.dirname, "..", "..", "..", "fixtures", path), "utf8");
const at = (iso: string) => Date.parse(iso);
const scratch = () => mkdtemp(join(tmpdir(), "atlas-recorder-"));

describe("recorder", () => {
  it("stores each body once and replays every capture in order", async () => {
    const dataDir = await scratch();
    try {
      const recorder = createRecorder(dataDir);
      const base = { source: "emsc" as const, endpoint: "last_hour", url: "https://example.test/query" };
      await recorder.record({ ...base, fetchedAt: at("2026-11-29T23:58:00Z"), status: 200, body: "{\"features\":[]}" });
      await recorder.record({ ...base, fetchedAt: at("2026-11-29T23:59:00Z"), status: 200, body: "{\"features\":[]}" });
      await recorder.record({ ...base, fetchedAt: at("2026-11-29T23:59:30Z"), status: 503, body: "" });
      await recorder.record({ ...base, fetchedAt: at("2026-11-30T00:00:10Z"), status: 200, body: "{\"features\":[]}" });
      assert.deepEqual(await recordedDays(dataDir), ["2026-11-29", "2026-11-30"]);
      const firstDay = (await readdir(join(dataDir, "captures", "2026-11-29"))).filter((name) => name.endsWith(".gz"));
      assert.equal(firstDay.length, 1);
      const read: { fetchedAt: number; status: number; body: string; file: string | null }[] = [];
      for await (const { capture, record } of readCaptures(dataDir)) read.push({ fetchedAt: capture.fetchedAt, status: capture.status, body: capture.body, file: record.file });
      assert.deepEqual(read.map((entry) => entry.status), [200, 200, 503, 200]);
      assert.equal(read[0]!.file, read[1]!.file);
      assert.equal(read[1]!.body, "{\"features\":[]}");
      assert.equal(read[2]!.file, null);
      assert.equal(read[2]!.body, "");
      const onlySecondDay: number[] = [];
      for await (const { capture } of readCaptures(dataDir, { from: "2026-11-30" })) onlySecondDay.push(capture.fetchedAt);
      assert.deepEqual(onlySecondDay, [at("2026-11-30T00:00:10Z")]);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("keeps reusing a stored body after the process restarts", async () => {
    const dataDir = await scratch();
    try {
      const input = { source: "usgs" as const, endpoint: "all_hour", url: "https://example.test/feed", status: 200, body: "{\"features\":[]}" };
      const first = await createRecorder(dataDir).record({ ...input, fetchedAt: at("2026-11-30T10:00:00Z") });
      const second = await createRecorder(dataDir).record({ ...input, fetchedAt: at("2026-11-30T10:01:00Z") });
      assert.equal(second.file, first.file);
      assert.equal(second.sha256, sha256(input.body));
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("replays recorded files to the same catalog the pure replay gives", async () => {
    const dataDir = await scratch();
    try {
      const captures: Capture[] = [
        { source: "usgs", endpoint: "all_day", fetchedAt: at("2026-11-29T17:15:00Z"), status: 200, body: await fixture("usgs/all_day.geojson") },
        { source: "emsc", endpoint: "last_day", fetchedAt: at("2026-11-29T17:15:02Z"), status: 200, body: await fixture("emsc/day-2026-11-29.json") },
      ];
      const recorder = createRecorder(dataDir);
      for (const capture of captures) await recorder.record({ ...capture, url: "https://example.test" });
      const recorded = await replayRecorded(dataDir);
      assert.equal(recorded.captures, 2);
      assert.equal(recorded.digest, sha256(canonicalCatalog(replay(captures).catalog)));
      assert.equal((await replayRecorded(dataDir)).digest, recorded.digest);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe("endpoints", () => {
  it("asks EMSC for a window that ends now and USGS for a fixed feed", () => {
    const now = at("2026-11-30T12:00:00Z");
    const byName = Object.fromEntries(ENDPOINTS.map((endpoint) => [`${endpoint.source}:${endpoint.name}`, endpoint.url(now, null)]));
    assert.match(byName["emsc:last_hour"]!, /start=2026-11-30T11:00:00$/);
    assert.match(byName["emsc:last_day"]!, /start=2026-11-29T12:00:00$/);
    assert.equal(byName["usgs:all_hour"], "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson");
    assert.ok(ENDPOINTS.every((endpoint) => endpoint.everySeconds >= 60));
  });

  it("asks USGS for every event revised since the last good answer, with a short overlap", () => {
    const now = at("2026-11-30T12:00:00Z");
    const revisions = ENDPOINTS.find((endpoint) => endpoint.name === "updated")!;
    assert.match(revisions.url(now, null), /updatedafter=2026-11-30T09:00:00&/);
    assert.match(revisions.url(now, at("2026-11-30T11:00:00Z")), /updatedafter=2026-11-30T10:50:00&/);
    assert.match(revisions.url(now, at("2026-11-01T00:00:00Z")), /updatedafter=2026-11-23T12:00:00&/);
    assert.match(revisions.url(now, null), /starttime=2026-10-01T12:00:00&/);
    assert.match(revisions.url(now, null), /includedeleted=true/);
    assert.equal(revisionsSince(now, null), at("2026-11-30T09:00:00Z"));
  });

  it("turns an event deleted by USGS into a revision that is no longer an earthquake", () => {
    const feature = { id: "us1", geometry: { coordinates: [10, 20, 5] }, properties: { mag: 4.6, time: 1_000, updated: 2_000, status: "deleted", type: "earthquake" } };
    const [deleted] = normalizeUsgs(JSON.stringify({ features: [feature] })).observations;
    assert.equal(deleted!.eventType, "deleted");
    assert.equal(deleted!.earthquake, false);
  });
});

describe("collector", () => {
  const response = (body: string) => new Response(body, { status: 200 });
  const feed = JSON.stringify({ metadata: { generated: 1 }, features: [] });

  it("keeps captures in order on disk and applies them in the same order once the database is back", async () => {
    const dataDir = await scratch();
    try {
      let clock = at("2026-11-30T12:00:00Z");
      let up = false;
      const applied: number[] = [];
      const lines: string[] = [];
      const endpoint = { source: "usgs" as const, name: "all_hour", everySeconds: 60, url: () => "https://example.test/feed" };
      const collector = createCollector({
        db: {} as never,
        dataDir,
        userAgent: "test",
        log: (line) => lines.push(line),
        now: () => (clock += 1000),
        endpoints: [endpoint],
        fetcher: async () => response(feed),
        ingest: async (_db, capture) => {
          if (!up) throw new Error("connection refused");
          applied.push(capture.fetchedAt);
          return { observations: 0, skipped: 0, created: 0, revised: 0, unreadable: false };
        },
      });
      await collector.once();
      await collector.once();
      assert.equal(collector.pending(), 2);
      assert.equal(lines.filter((line) => line.includes("ingest failed")).length, 1);
      up = true;
      await collector.once();
      assert.equal(collector.pending(), 0);
      assert.equal(applied.length, 3);
      assert.deepEqual([...applied].sort((a, b) => a - b), applied);
      const onDisk: number[] = [];
      for await (const { capture } of readCaptures(dataDir)) onDisk.push(capture.fetchedAt);
      assert.deepEqual(onDisk, applied);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
