import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { angularDistance, DEG, EARTH_RADIUS_KM } from "@atlas/core";
import {
  applyBatch,
  canonicalCatalog,
  normalizeEmsc,
  normalizeUsgs,
  parseInstant,
  replay,
  type Capture,
  type Catalog,
  type CatalogEntry,
  type QuakeObservation,
} from "../src/index.ts";

const fixture = (path: string) => readFileSync(join(import.meta.dirname, "..", "..", "..", "fixtures", path), "utf8");
const usgsDay = fixture("usgs/all_day.geojson");
const emscDay = fixture("emsc/day-2026-11-29.json");
const at = (iso: string) => Date.parse(iso);

describe("normalization", () => {
  it("reads every USGS event that has a magnitude", () => {
    const batch = normalizeUsgs(usgsDay);
    const features = JSON.parse(usgsDay).features.length;
    assert.equal(batch.observations.length + batch.skipped, features);
    assert.equal(batch.generatedAt, at("2026-11-29T17:14:48Z"));
    const ridge = batch.observations.find((o) => o.sourceId === "us6000uea9")!;
    assert.equal(ridge.magnitude, 5.3);
    assert.equal(ridge.review, "reviewed");
    assert.equal(ridge.time, at("2026-11-29T07:34:59.746Z"));
    assert.deepEqual(ridge.position, [-39.5199, 8.2395]);
    assert.equal(ridge.depthKm, 10);
    assert.equal(ridge.earthquake, true);
  });

  it("reads EMSC events with positive depth and millisecond instants", () => {
    const batch = normalizeEmsc(emscDay);
    assert.equal(batch.observations.length, 378);
    assert.equal(batch.skipped, 0);
    const ridge = batch.observations.find((o) => o.sourceId === "20261129_0000104")!;
    assert.equal(ridge.time, at("2026-11-29T07:35:00.580Z"));
    assert.equal(ridge.depthKm, 13);
    assert.equal(ridge.magnitude, 5.3);
    assert.equal(ridge.review, "preliminary");
    assert.ok(batch.observations.every((o) => o.depthKm === null || o.depthKm >= 0));
    assert.ok(batch.observations.filter((o) => o.eventType === "ue").every((o) => o.earthquake));
  });

  it("parses instants with any number of fractional digits", () => {
    assert.equal(parseInstant("2026-11-29T17:06:19.0Z"), at("2026-11-29T17:06:19.000Z"));
    assert.equal(parseInstant("2026-11-29T07:35:00.58Z"), at("2026-11-29T07:35:00.580Z"));
    assert.equal(parseInstant("2026-11-29T17:13:26.722711Z"), at("2026-11-29T17:13:26.722Z"));
    assert.equal(parseInstant("2026-11-29T17:13:26Z"), at("2026-11-29T17:13:26.000Z"));
    assert.equal(parseInstant("yesterday"), null);
  });

  it("skips events without a magnitude or with coordinates off the globe", () => {
    const feature = (id: string, mag: number | null, lon: number, lat: number) => ({
      id,
      geometry: { coordinates: [lon, lat, 10] },
      properties: { mag, time: 1_000, updated: 2_000, status: "automatic", type: "earthquake" },
    });
    const batch = normalizeUsgs(JSON.stringify({ metadata: { generated: 3_000 }, features: [feature("a", 4, 10, 20), feature("b", null, 10, 20), feature("c", 4, 190, 20), feature("d", 4, 10, 95)] }));
    assert.deepEqual(batch.observations.map((o) => o.sourceId), ["a"]);
    assert.equal(batch.skipped, 3);
  });

  it("finds the Mid-Atlantic quake in both sources within 60 s and 100 km", () => {
    const usgs = normalizeUsgs(usgsDay).observations.find((o) => o.sourceId === "us6000uea9")!;
    const emsc = normalizeEmsc(emscDay).observations.find((o) => o.sourceId === "20261129_0000104")!;
    assert.ok(Math.abs(usgs.time - emsc.time) < 60_000);
    assert.ok(angularDistance(usgs.position, emsc.position) * DEG * EARTH_RADIUS_KM < 100);
    assert.ok(Math.abs(usgs.magnitude - emsc.magnitude) <= 0.5);
  });
});

describe("catalog", () => {
  const first = normalizeUsgs(usgsDay).observations.slice(0, 3);
  const revised = (observation: QuakeObservation, patch: Partial<QuakeObservation>): QuakeObservation => ({ ...observation, ...patch });

  it("opens revision 1 for a new observation", () => {
    const { catalog, changes } = applyBatch(new Map(), 1000, first);
    assert.equal(catalog.size, 3);
    assert.deepEqual(changes.map((c) => [c.kind, c.revision]), [["new", 1], ["new", 1], ["new", 1]]);
  });

  it("does nothing when the same batch arrives again, except remembering it was seen", () => {
    const once = applyBatch(new Map(), 1000, first);
    const twice = applyBatch(once.catalog, 2000, first);
    assert.equal(twice.changes.length, 0);
    const entry = [...twice.catalog.values()][0]!;
    assert.equal(entry.revision, 1);
    assert.equal(entry.firstSeenAt, 1000);
    assert.equal(entry.lastSeenAt, 2000);
  });

  it("records which fields changed when the source revises an event", () => {
    const once = applyBatch(new Map(), 1000, first);
    const update = revised(first[0]!, { magnitude: first[0]!.magnitude + 0.2, review: "reviewed", sourceUpdatedAt: first[0]!.sourceUpdatedAt + 60_000 });
    const { catalog, changes } = applyBatch(once.catalog, 2000, [update]);
    assert.equal(changes.length, 1);
    assert.equal(changes[0]!.kind, "revised");
    assert.equal(changes[0]!.revision, 2);
    assert.ok(changes[0]!.fields.includes("magnitude"));
    assert.equal(catalog.get(changes[0]!.key)!.observation.magnitude, update.magnitude);
    assert.equal(once.catalog.get(changes[0]!.key)!.revision, 1);
  });

  it("ignores a version older than the one already stored", () => {
    const newer = revised(first[0]!, { magnitude: 9, sourceUpdatedAt: first[0]!.sourceUpdatedAt + 60_000 });
    const once = applyBatch(new Map(), 1000, [newer]);
    const stale = applyBatch(once.catalog, 2000, [first[0]!]);
    assert.equal(stale.changes.length, 0);
    assert.equal([...stale.catalog.values()][0]!.observation.magnitude, 9);
  });
});

describe("replay", () => {
  const edited = JSON.parse(usgsDay);
  edited.features[0].properties.mag += 0.3;
  edited.features[0].properties.updated += 120_000;
  const captures: Capture[] = [
    { source: "usgs", endpoint: "all_day", fetchedAt: at("2026-11-29T17:15:00Z"), status: 200, body: usgsDay },
    { source: "emsc", endpoint: "last_day", fetchedAt: at("2026-11-29T17:15:02Z"), status: 200, body: emscDay },
    { source: "emsc", endpoint: "last_day", fetchedAt: at("2026-11-29T17:16:02Z"), status: 503, body: "" },
    { source: "usgs", endpoint: "all_day", fetchedAt: at("2026-11-29T17:17:00Z"), status: 200, body: JSON.stringify(edited) },
    { source: "usgs", endpoint: "all_day", fetchedAt: at("2026-11-29T17:18:00Z"), status: 200, body: "not json" },
  ];

  it("gives the same catalog every time for the same recorded captures", () => {
    const a = replay(captures);
    const b = replay(captures);
    assert.equal(canonicalCatalog(a.catalog), canonicalCatalog(b.catalog));
    assert.equal(a.captures, 5);
    assert.equal(a.unreadable, 1);
    assert.equal(a.changes.filter((c) => c.kind === "revised").length, 1);
    assert.equal(a.catalog.size, normalizeUsgs(usgsDay).observations.length + 378);
  });

  it("keeps the same canonical form after a JSON round trip with reordered keys", () => {
    const { catalog } = replay(captures);
    const shuffled: Catalog = new Map(
      [...catalog].map(([key, entry]) => {
        const reordered = Object.fromEntries(Object.entries(entry.observation).reverse()) as unknown as QuakeObservation;
        return [key, JSON.parse(JSON.stringify({ ...entry, observation: reordered })) as CatalogEntry];
      }),
    );
    assert.equal(canonicalCatalog(shuffled), canonicalCatalog(catalog));
  });
});
