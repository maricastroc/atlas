import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { canonicalCatalog, replay, type Capture } from "@atlas/domain";
import { ENDPOINTS } from "../src/endpoints.ts";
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
    const byName = Object.fromEntries(ENDPOINTS.map((endpoint) => [`${endpoint.source}:${endpoint.name}`, endpoint.url(now)]));
    assert.match(byName["emsc:last_hour"]!, /start=2026-11-30T11:00:00$/);
    assert.match(byName["emsc:last_day"]!, /start=2026-11-29T12:00:00$/);
    assert.equal(byName["usgs:all_hour"], "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson");
    assert.ok(ENDPOINTS.every((endpoint) => endpoint.everySeconds >= 60));
  });
});
