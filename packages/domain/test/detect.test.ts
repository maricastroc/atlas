import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";
import {
  annualRate,
  clusterEvents,
  detect,
  exposedPopulation,
  feltRadiusKm,
  fuseObservations,
  gkDays,
  gkDistanceKm,
  indexCities,
  normalizeEmsc,
  normalizeUsgs,
  poissonTail,
  isFrozen,
  reconcile,
  refreshFrozen,
  RULES,
  selectForFeed,
  type City,
  type DetectionContext,
  type Moment,
  type QuakeObservation,
  type SeismicityGrid,
} from "../src/index.ts";

const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
const text = (path: string) => readFileSync(join(fixtures, path), "utf8");
const packed = (path: string) => gunzipSync(readFileSync(join(fixtures, path))).toString("utf8");
const grid = JSON.parse(text("usgs/seismicity-m45-1973-2026.json")) as SeismicityGrid;
const cities = indexCities((JSON.parse(text("geonames/cities15000.json")) as { cities: City[] }).cities);
const at = (iso: string) => Date.parse(iso);
const context = (now: number): DetectionContext => ({ grid, cities, now });
const both = (name: string) => [...normalizeUsgs(packed(`cases/${name}-usgs.geojson.gz`)).observations, ...normalizeEmsc(packed(`cases/${name}-emsc.json.gz`)).observations];
const run = (observations: QuakeObservation[], now?: number) => detect(observations, context(now ?? Math.max(...observations.map((o) => o.time)) + 3_600_000));
const main = (moments: Moment[]) => moments.reduce((best, moment) => (moment.score > best.score ? moment : best));

describe("fusion", () => {
  const day = [...normalizeUsgs(text("usgs/all_day.geojson")).observations, ...normalizeEmsc(text("emsc/day-2026-11-29.json")).observations];
  const events = fuseObservations(day);

  it("joins the two sources when they are within 60 s, 100 km and 0.5 of magnitude", () => {
    const ridge = events.find((event) => event.members.includes("usgs:us6000uea9"))!;
    assert.deepEqual(ridge.members, ["usgs:us6000uea9", "emsc:20261129_0000104"]);
    assert.deepEqual(ridge.sources, ["usgs", "emsc"]);
    assert.equal(ridge.magnitude, 5.3);
  });

  it("never loses or duplicates an observation", () => {
    const members = events.flatMap((event) => event.members);
    assert.equal(new Set(members).size, members.length);
    assert.equal(members.length, day.filter((observation) => observation.earthquake).length);
  });
});

describe("windows and statistics", () => {
  it("uses the Gardner and Knopoff windows", () => {
    assert.ok(Math.abs(gkDistanceKm(5) - 40) < 0.5);
    assert.ok(Math.abs(gkDays(5) - 143.7) < 0.5);
    assert.ok(Math.abs(gkDistanceKm(7.5) - 81.6) < 0.5);
    assert.ok(Math.abs(gkDays(7.5) - 952.6) < 2);
  });

  it("computes the Poisson tail", () => {
    assert.equal(poissonTail(0, 3), 1);
    assert.ok(Math.abs(poissonTail(1, 2) - (1 - Math.exp(-2))) < 1e-12);
    assert.ok(Math.abs(poissonTail(6, 0.27) - 4.3e-7) < 2e-7);
  });

  it("says a magnitude 5 is frequent off Japan and rare in Bahia", () => {
    assert.ok(1 / annualRate(grid, [141.9, 38.3], 5) < 0.2);
    assert.ok(1 / annualRate(grid, [-39.533, -13.2411], 5) > 50);
  });

  it("counts people inside the felt radius and none under a deep quake", () => {
    assert.ok(Math.abs(feltRadiusKm(5) - 50.1) < 0.1);
    assert.ok(exposedPopulation(cities, [-118.4598, 33.8572], 12.8, feltRadiusKm(5)).population > 5_000_000);
    assert.equal(exposedPopulation(cities, [-118.4598, 33.8572], 600, feltRadiusKm(5)).population, 0);
  });
});

describe("reference cases", () => {
  it("keeps Türkiye 2023 as one sequence with both mainshocks", () => {
    const { moments } = run(both("turkey-2023"));
    const sequence = main(moments);
    assert.equal(sequence.kind, "sequence");
    assert.equal(sequence.anchor.magnitude, 7.8);
    assert.equal(sequence.evidence.largestOther, 7.5);
    assert.ok(sequence.eventCount > 300);
    assert.deepEqual(sequence.reasons, ["sequence", "strong", "rare", "exposed"]);
    assert.equal(moments.filter((moment) => moment.kind === "sequence").length, 1);
  });

  it("sees Noto 2024 as a sequence with a foreshock", () => {
    const { moments } = run(normalizeUsgs(text("usgs/noto-2024.geojson")).observations, at("2024-01-08T00:00:00Z"));
    assert.equal(moments.length, 1);
    assert.equal(moments[0]!.kind, "sequence");
    assert.equal(moments[0]!.anchor.magnitude, 7.5);
    assert.ok(moments[0]!.openedAt < moments[0]!.anchor.time);
    assert.ok(moments[0]!.evidence.dominance! >= 1.2);
  });

  it("still recognizes Reykjanes 2023 as a swarm, and holds it back from publication", () => {
    const { moments, withheld } = run(both("reykjanes-2023"));
    assert.equal(withheld.length, 1);
    assert.equal(withheld[0]!.kind, "swarm");
    assert.ok(withheld[0]!.evidence.dominance! < 0.5);
    assert.ok(withheld[0]!.evidence.probability! < RULES.swarmProbability);
    assert.ok(moments.every((moment) => moment.kind !== "swarm"));
  });

  it("still recognizes Santorini and Amorgos 2025 as a swarm, and lets only its largest quake stand alone", () => {
    const { moments, withheld } = run(both("santorini-2025"));
    assert.equal(withheld.length, 1);
    assert.equal(withheld[0]!.anchor.magnitude, 5.3);
    assert.ok(withheld[0]!.eventCount > 400);
    assert.ok(moments.every((moment) => moment.kind === "notable" && moment.observationKeys.length === 1));
    assert.ok(moments.length <= 1);
  });

  it("sees Kamchatka 2025 as a sequence with the 7.4 as a foreshock", () => {
    const { moments } = run(both("kamchatka-2025"));
    const sequence = main(moments);
    assert.equal(sequence.kind, "sequence");
    assert.equal(sequence.anchor.magnitude, 8.8);
    assert.equal(sequence.evidence.largestOther, 7.4);
    assert.ok(sequence.openedAt < sequence.anchor.time - 5 * 86_400_000);
  });

  it("makes a small quake in Bahia a moment only because it is rare there", () => {
    const { moments } = run(both("bahia-2020"));
    assert.equal(moments.length, 1);
    assert.equal(moments[0]!.kind, "notable");
    assert.deepEqual(moments[0]!.reasons, ["rare"]);
    assert.ok(moments[0]!.evidence.returnYears! > 20);
    assert.equal(moments[0]!.anchor.magnitude, 4.6);
  });
});

describe("thirty days of both sources", () => {
  const observations = [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations];
  const now = at("2026-11-30T12:00:00Z");
  const result = detect(observations, context(now));
  const feed = selectForFeed(result.moments);

  it("is deterministic", () => {
    assert.deepEqual(detect(observations, context(now)).moments, result.moments);
  });

  it("finds the moments of 28 and 29 November", () => {
    const byPlace = (fragment: string) => result.moments.find((moment) => moment.anchor.place?.includes(fragment));
    assert.equal(byPlace("Manhattan Beach")?.kind, "sequence");
    assert.deepEqual(byPlace("Watson Lake")?.reasons, ["rare"]);
    assert.equal(result.withheld.find((moment) => moment.anchor.place?.includes("Tobelo"))?.kind, "swarm");
    assert.equal(byPlace("Tobelo")?.kind, undefined);
  });

  it("keeps the feed within the daily ceiling for each kind", () => {
    const perDay = new Map<string, number>();
    for (const moment of result.moments) {
      if (!feed.has(moment.id)) continue;
      const key = `${new Date(moment.anchor.time).toISOString().slice(0, 10)}:${moment.kind}`;
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
    }
    for (const [key, count] of perDay) assert.ok(count <= RULES.perDay[key.slice(11) as Moment["kind"]], key);
    assert.ok(feed.size >= 20 && feed.size <= 240, String(feed.size));
  });

  it("never puts the same event in two moments", () => {
    const keys = result.moments.flatMap((moment) => moment.observationKeys);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(clusterEvents(result.events).length > 100);
  });

  it("keeps the identity of a moment as it grows and marks a closed one as revised", () => {
    const early = detect(observations, context(at("2026-11-28T23:00:00Z"))).moments;
    const later = reconcile(early, result.moments).moments;
    const before = early.find((moment) => moment.anchor.place?.includes("Manhattan Beach"))!;
    const after = later.find((moment) => moment.id === before.id)!;
    assert.ok(after.eventCount > before.eventCount);
    assert.equal(after.revision, before.revision + 1);
    const closed = early.find((moment) => moment.stage === "closed")!;
    const edited = result.moments.map((moment) => (moment.id === closed.id ? { ...moment, anchor: { ...moment.anchor, magnitude: moment.anchor.magnitude + 0.2 } } : moment));
    assert.equal(reconcile(early, edited).moments.find((moment) => moment.id === closed.id)!.stage, "revised");
  });

  it("gives every moment its own id across a whole month of detection runs", () => {
    let stored: Moment[] = [];
    const seen = new Set<string>();
    for (let day = 2; day <= 30; day += 2) {
      const now = at(`2026-11-${String(day).padStart(2, "0")}T12:00:00Z`);
      const { moments, retired } = reconcile(stored, detect(observations, context(now)).moments);
      const ids = moments.map((moment) => moment.id);
      assert.equal(new Set(ids).size, ids.length, `day ${day}`);
      for (const moment of retired) assert.ok(!ids.includes(moment.id), `retired ${moment.id} on day ${day}`);
      for (const id of ids) seen.add(id);
      stored = [...moments, ...retired.filter((moment) => !ids.includes(moment.id))];
    }
    assert.ok(seen.size > 40);
  });
});

describe("lifecycle", () => {
  const time = at("2026-11-01T00:00:00Z");
  const base = (id: string, keys: string[], patch: Partial<Moment> = {}): Moment => ({
    id,
    kind: "notable",
    stage: "closed",
    reasons: ["rare"],
    score: 0.2,
    factors: { intensity: 0.3, localRarity: 0.5, exposure: 0.1, confidence: 1 },
    anchor: { eventId: keys[0]!, time, position: [10, 10], depthKm: 10, magnitude: 5, place: null, sources: ["usgs"], review: "reviewed" },
    openedAt: time,
    updatedAt: time,
    eventCount: keys.length,
    observationKeys: keys,
    evidence: {},
    revision: 1,
    ...patch,
  });

  it("never hands the same id to two moments when a group splits", () => {
    const stored = base("usgs:Y", ["usgs:X", "usgs:Y", "usgs:Z"], { kind: "sequence", anchor: { ...base("", ["usgs:X"]).anchor, eventId: "usgs:X" } });
    const first = base("usgs:Z", ["usgs:Y", "usgs:Z"]);
    const second = base("usgs:Y", ["usgs:X"], { anchor: { ...base("", ["usgs:X"]).anchor, eventId: "usgs:X" } });
    const { moments } = reconcile([stored], [first, second]);
    const ids = moments.map((moment) => moment.id);
    assert.equal(new Set(ids).size, 2);
    assert.equal(moments[1]!.id, "usgs:Y");
  });

  it("retires a moment that was absorbed by another and points to the one that replaced it", () => {
    const a = base("usgs:A", ["usgs:A"]);
    const b = base("usgs:B", ["usgs:B"], { anchor: { ...base("", ["usgs:B"]).anchor, magnitude: 4.6 } });
    const merged = base("usgs:A", ["usgs:A", "usgs:B"], { kind: "sequence" });
    const { moments, retired } = reconcile([a, b], [merged]);
    assert.deepEqual(moments.map((moment) => moment.id), ["usgs:A"]);
    assert.equal(retired.length, 1);
    assert.equal(retired[0]!.id, "usgs:B");
    assert.equal(retired[0]!.stage, "retired");
    assert.equal(retired[0]!.replacedBy, "usgs:A");
    assert.equal(retired[0]!.revision, 2);
  });

  it("does not reuse an id that belongs to a frozen moment", () => {
    const fresh = base("usgs:A", ["usgs:A2"]);
    const { moments } = reconcile([], [fresh], new Set(["usgs:A"]));
    assert.equal(moments[0]!.id, "usgs:A-2");
  });

  it("freezes a settled moment after three days without activity, and still follows revisions of its main quake", () => {
    const moment = base("usgs:A", ["usgs:A"]);
    assert.equal(isFrozen(moment, time + 2 * 86_400_000), false);
    assert.equal(isFrozen(moment, time + 4 * 86_400_000), true);
    assert.equal(isFrozen({ ...moment, stage: "ongoing" }, time + 40 * 86_400_000), false);
    const event = { id: "usgs:A", time, position: [10, 10] as [number, number], depthKm: 10, magnitude: 5.2, magnitudeType: "mww", place: null, review: "reviewed" as const, sources: ["usgs" as const], members: ["usgs:A"], feltReports: null, tsunamiFlag: null };
    const refreshed = refreshFrozen(moment, [event]);
    assert.equal(refreshed.anchor.magnitude, 5.2);
    assert.equal(refreshed.stage, "revised");
    assert.equal(refreshed.revision, 2);
    assert.equal(refreshed.observationKeys, moment.observationKeys);
    assert.equal(refreshFrozen(refreshed, [event]), refreshed);
  });
});
