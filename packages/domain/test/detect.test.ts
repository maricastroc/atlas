import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";
import {
  clusterEvents,
  detect,
  distanceKm,
  largestCity,
  nearKm,
  fuseObservations,
  gkDays,
  HISTORY,
  historyUntil,
  indexHistory,
  localHistory,
  poissonUpper,
  gkDistanceKm,
  inWindow,
  ruptureLengthKm,
  windowKm,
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
} from "../src/index.ts";

const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
const text = (path: string) => readFileSync(join(fixtures, path), "utf8");
const packed = (path: string) => gunzipSync(readFileSync(join(fixtures, path))).toString("utf8");
const history = indexHistory(JSON.parse(packed("usgs/history.json.gz")));
const cities = indexCities((JSON.parse(text("geonames/cities15000.json")) as { cities: City[] }).cities);
const at = (iso: string) => Date.parse(iso);
const context = (now: number): DetectionContext => ({ history, cities, now });
const withoutParents = (now: number): DetectionContext => ({ ...context(now), windowFrom: at("1900-01-01T00:00:00Z") });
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
  it("uses the Gardner and Knopoff windows, widened by the rupture length from 7.5", () => {
    assert.ok(Math.abs(gkDistanceKm(5) - 40) < 0.5);
    assert.ok(Math.abs(gkDays(5) - 143.7) < 0.5);
    assert.ok(Math.abs(gkDistanceKm(7.5) - 81.6) < 0.5);
    assert.ok(Math.abs(gkDays(7.5) - 952.6) < 2);
    assert.equal(windowKm(7.4), gkDistanceKm(7.4));
    assert.ok(Math.abs(ruptureLengthKm(7.8) - 145) < 1);
    assert.ok(Math.abs(windowKm(9.1) - 849) < 2);
  });

  it("computes the Poisson tail", () => {
    assert.equal(poissonTail(0, 3), 1);
    assert.ok(Math.abs(poissonTail(1, 2) - (1 - Math.exp(-2))) < 1e-12);
    assert.ok(Math.abs(poissonTail(6, 0.27) - 4.3e-7) < 2e-7);
  });

  it("bounds a Poisson rate from above with 90% confidence", () => {
    assert.ok(Math.abs(poissonUpper(0, 0.9) - Math.log(10)) < 1e-6);
    assert.ok(Math.abs(poissonUpper(3, 0.9) - 6.681) < 1e-3);
    assert.ok(Math.abs(poissonUpper(14, 0.9) - 20.128) < 1e-3);
  });

  it("counts people inside the felt radius and none under a deep quake", () => {
    assert.deepEqual([nearKm(4.6), nearKm(5), nearKm(5.9), nearKm(6)], [50, 100, 100, 200]);
    assert.equal(largestCity(cities, [-118.4598, 33.8572], 12.8, nearKm(5))!.city[3], "Los Angeles");
    assert.equal(largestCity(cities, [-118.4598, 33.8572], 600, nearKm(5)), null);
    const urumqi = largestCity(cities, [87.9, 43.5], 10, nearKm(5))!;
    assert.equal(urumqi.city[3], "Ürümqi");
    assert.ok(urumqi.city[2] > 4_000_000);
  });
});

describe("aftershocks of quakes older than the live window", () => {
  const observations = [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations];
  const now = at("2026-11-30T12:00:00Z");
  const { moments, withheld } = detect(observations, context(now));
  const found = (place: string) => moments.find((moment) => moment.anchor.place?.includes(place));

  it("finds the Kamchatka 8,8 of 2025 behind the Yelizovo 6,7, and keeps it as a moment because it is strong", () => {
    const yelizovo = found("Yelizovo")!;
    assert.equal(yelizovo.kind, "notable");
    assert.deepEqual(yelizovo.reasons, ["strong", "significant"]);
    assert.equal(yelizovo.evidence.parentMagnitude, 8.8);
    assert.equal(new Date(yelizovo.evidence.parentTime!).toISOString().slice(0, 10), "2025-07-29");
    assert.equal(yelizovo.factors.localRarity, 0);
  });

  it("keeps an aftershock with many people nearby, and never calls an aftershock rare or a sequence", () => {
    assert.deepEqual(found("Tsunagi")!.reasons, ["exposed"]);
    for (const moment of moments.filter((entry) => entry.evidence.parentTime !== undefined)) {
      assert.equal(moment.kind, "notable", moment.id);
      assert.ok(!moment.reasons.includes("rare"), moment.id);
      assert.ok(moment.evidence.parentTime! < observations.reduce((first, observation) => Math.min(first, observation.time), Infinity), moment.id);
    }
  });

  it("drops the aftershock groups that are not relevant on their own", () => {
    for (const place of ["Ruteng", "Oria Arriba", "Puerto Madero"]) assert.equal(found(place), undefined, place);
    const keys = new Set([...moments, ...withheld].flatMap((moment) => moment.observationKeys));
    const ruteng = fuseObservations(observations).filter((event) => event.place?.includes("Ruteng"));
    assert.ok(ruteng.every((event) => !event.members.some((key) => keys.has(key))));
  });

  it("uses the main quakes of frozen moments, which the live detection leaves out", () => {
    const congo = found("Mwene-Ditu")!;
    const knownMains = [{ time: congo.anchor.time - 86_400_000, magnitude: 6.1, position: congo.anchor.position }];
    const again = detect(observations, { ...context(now), knownMains }).moments;
    assert.equal(again.find((moment) => moment.anchor.place?.includes("Mwene-Ditu")), undefined);
  });

  it("looks for parents only before the window, so the Archive keeps its own groups", () => {
    assert.ok(found("Mwene-Ditu"));
    const isolated = detect(observations, withoutParents(now)).moments;
    assert.ok(isolated.some((moment) => moment.anchor.place?.includes("Ruteng") && moment.kind === "sequence"));
  });
});

describe("relevance by observed impact and big cities nearby", () => {
  const observations = [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations];
  const { moments } = detect(observations, context(at("2026-11-30T12:00:00Z")));
  const found = (place: string) => moments.find((moment) => moment.anchor.place?.includes(place));

  it("brings back the quakes the USGS calls significant: Pinnacles, Point MacKenzie and Vrancea", () => {
    assert.deepEqual(found("Pinnacles")!.reasons, ["significant"]);
    assert.ok(found("Pinnacles")!.evidence.significance! > RULES.significance);
    assert.deepEqual(found("Point MacKenzie")!.reasons, ["significant"]);
    assert.deepEqual(found("Comandău")!.reasons, ["significant"]);
  });

  it("brings back Ürümqi by the city of four million nearby, which has almost no felt reports", () => {
    const urumqi = found("Ürümqi")!;
    assert.deepEqual(urumqi.reasons, ["exposed"]);
    assert.ok(urumqi.evidence.cityPopulation! > 4_000_000);
    assert.ok(urumqi.evidence.cityDistanceKm! < nearKm(5));
  });

  it("leaves out Lea Hill, which the USGS does not call significant", () => {
    assert.equal(found("Lea Hill"), undefined);
  });

  it("calls a quake rare only when some city is near, which leaves out Watson Lake and the Balleny Islands", () => {
    assert.equal(found("Watson Lake"), undefined);
    assert.equal(found("Balleny"), undefined);
    for (const moment of moments.filter((entry) => entry.reasons.includes("rare"))) assert.ok(moment.evidence.cityPopulation !== undefined, moment.id);
    for (const moment of moments.filter((entry) => entry.reasons.includes("exposed"))) assert.ok(moment.evidence.cityPopulation! >= RULES.bigCity, moment.id);
  });

  it("keeps a significant quake in the feed even with a low score", () => {
    const point = found("Point MacKenzie")!;
    assert.ok(point.score < RULES.minScore);
    assert.ok(selectForFeed(moments).has(point.id));
  });
});

describe("rarity and history of the place", () => {
  const month = detect(
    [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations],
    context(at("2026-11-30T12:00:00Z")),
  ).moments;
  const found = (place: string) => month.find((moment) => moment.anchor.place?.includes(place))!;
  const near = (position: [number, number], magnitude: number, iso: string) => localHistory(history, position, magnitude, historyUntil(history, at(iso)))!;

  it("finds Tual not rare, because a 6,7 struck within 300 km in 2025", () => {
    const tual = found("Tual");
    assert.ok(!tual.reasons.includes("rare"));
    assert.ok(tual.evidence.historyCount! >= 10);
    const local = near(tual.anchor.position, tual.anchor.magnitude, "2026-11-16T00:00:00Z");
    assert.equal(new Date(local.last!.time).getUTCFullYear(), 2025);
    assert.equal(local.last!.magnitude, 6.7);
  });

  it("finds Bahia 2020 rare, with no quake of 4,5 or more within 300 km since 2000", () => {
    const local = near([-39.533, -13.2411], 4.6, "2020-08-30T10:44:31Z");
    assert.equal(local.count, 0);
    assert.equal(new Date(local.since).getUTCFullYear(), 2000);
    assert.ok(local.returnYears >= RULES.rareYears);
  });

  it("bounds a place with no record by the years the catalog covers", () => {
    const watson = near([-129.1415, 59.632], 5.1, "2026-11-28T20:13:00Z");
    assert.equal(watson.count, 0);
    assert.ok(watson.returnYears > 20 && watson.returnYears < 25);
    const congo = found("Mwene-Ditu");
    assert.deepEqual(congo.reasons, ["rare"]);
    assert.equal(congo.evidence.historyCount, 0);
  });

  it("no longer calls the remote ridges rare", () => {
    assert.deepEqual(found("Pacific-Antarctic Ridge").reasons, ["strong"]);
    for (const place of ["central Mid-Atlantic Ridge", "Galapagos Triple Junction"]) assert.ok(!month.some((moment) => moment.anchor.place?.includes(place) && moment.reasons.includes("rare")), place);
  });

  it("counts a sequence once, by its main quake", () => {
    const before = near([142.4, 38.3], 7, "2011-03-01T00:00:00Z").count;
    const after = near([142.4, 38.3], 7, "2011-12-31T00:00:00Z").count;
    assert.equal(after - before, 1);
  });

  it("compares quakes below 4,5 with 4,5, and scales the rate by Gutenberg and Richter", () => {
    const small = near([78.0, 22.0], 4.1, "2026-11-01T00:00:00Z");
    const floor = near([78.0, 22.0], 4.5, "2026-11-01T00:00:00Z");
    assert.equal(small.magnitude, HISTORY.floor);
    assert.equal(small.count, floor.count);
    assert.ok(Math.abs(small.returnYears / floor.returnYears - Math.pow(10, -0.4)) < 1e-9);
  });

  it("calls a quake rare only when the bound of its return period passes 5 years", () => {
    for (const moment of month) if (moment.reasons.includes("rare")) assert.ok(moment.evidence.returnYears! >= RULES.rareYears, moment.id);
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
    assert.deepEqual(sequence.reasons, ["sequence", "strong", "rare", "exposed", "significant"]);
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
    assert.equal(moments[0]!.evidence.historyCount, 0);
    assert.ok(moments[0]!.evidence.returnYears! >= RULES.rareYears);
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
    assert.equal(byPlace("Manhattan Beach")?.kind, "notable");
    assert.ok(byPlace("Manhattan Beach")?.reasons.includes("exposed"));
    assert.equal(byPlace("Attu Station")?.kind, "sequence");
    assert.equal(byPlace("Watson Lake"), undefined);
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
    const early = detect(observations, withoutParents(at("2026-11-20T00:00:00Z"))).moments;
    const later = reconcile(early, detect(observations, withoutParents(now)).moments).moments;
    const before = early.find((moment) => moment.anchor.place?.includes("Ruteng"))!;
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
    assert.ok(seen.size > 25);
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

describe("aftershocks", () => {
  const observations = [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations];
  const events = fuseObservations(observations);
  const clusters = clusterEvents(events);
  const around = (test: (event: (typeof events)[number]) => boolean) => clusters.find((cluster) => test(cluster.main))!;

  it("keeps every member inside the window of its own main quake, and the main as the largest", () => {
    for (const cluster of clusters) {
      for (const event of cluster.events) {
        assert.ok(event === cluster.main || inWindow(cluster.main, event), `${event.id} in ${cluster.main.id}`);
        assert.ok(event.magnitude <= cluster.main.magnitude);
      }
    }
  });

  it("gives the same groups whatever the order of the input", () => {
    const shuffled = [...events].sort((a, b) => (a.id < b.id ? 1 : -1));
    const key = (list: typeof clusters) => list.map((cluster) => `${cluster.main.id}:${cluster.events.length}`).join();
    assert.equal(key(clusterEvents(shuffled)), key(clusters));
  });

  it("no longer spreads the Panama quake of 31 October over 173 km", () => {
    const panama = around((event) => event.id === "usgs:us7000tujf");
    const far = Math.max(...panama.events.map((event) => distanceKm(event.position, panama.main.position)));
    assert.ok(far <= gkDistanceKm(5.2), String(far));
    assert.ok(panama.events.length < 200, String(panama.events.length));
  });

  it("starts the Ruteng group no more than 14 days before its main quake", () => {
    const ruteng = around((event) => Boolean(event.place?.includes("Ruteng")) && event.magnitude >= 5.8);
    assert.ok(ruteng.main.time - ruteng.events[0]!.time <= 14 * 86_400_000);
  });

  it("counts aftershocks from magnitude 4, where the networks of every region see them", () => {
    const moment = detect(observations, withoutParents(at("2026-11-30T12:00:00Z"))).moments.find((entry) => entry.anchor.eventId === "usgs:us7000tujf")!;
    assert.equal(moment.kind, "sequence");
    assert.equal(moment.evidence.aftershocks, 19);
    assert.ok(moment.evidence.smallerAftershocks! > 100);
  });

  it("puts every quake of magnitude 6 or more inside some moment", () => {
    const { moments, withheld } = detect(observations, context(at("2026-11-30T12:00:00Z")));
    const keys = new Set([...moments, ...withheld].flatMap((moment) => moment.observationKeys));
    for (const event of events.filter((entry) => entry.magnitude >= 6)) assert.ok(event.members.some((key) => keys.has(key)), event.id);
  });

  it("keeps aftershocks of a group that is not a sequence from becoming moments of their own", () => {
    const { moments } = detect(observations, context(at("2026-11-30T12:00:00Z")));
    const keys = new Map(moments.flatMap((moment) => moment.observationKeys.map((key) => [key, moment] as const)));
    for (const cluster of clusters) {
      const owners = new Set(cluster.events.flatMap((event) => event.members.map((key) => keys.get(key)?.id)).filter(Boolean));
      assert.ok(owners.size <= 1, `${cluster.main.id}: ${[...owners].join(", ")}`);
    }
  });
});

describe("Tōhoku 2011 in the historical catalog", () => {
  const raw = JSON.parse(packed("usgs/history.json.gz")) as { columns: string[]; rows: number[] };
  const width = raw.columns.length;
  const events = [];
  for (let i = 0; i < raw.rows.length; i += width) {
    const [lon, lat, magnitude, minutes] = raw.rows.slice(i, i + 4) as [number, number, number, number];
    const time = minutes * 60_000;
    if (time < at("2005-01-01T00:00:00Z") || time > at("2016-01-01T00:00:00Z") || distanceKm([lon, lat], [142.4, 38.3]) > 1500) continue;
    events.push({ id: `h${i / width}`, time, position: [lon, lat] as [number, number], depthKm: null, magnitude: Math.round(magnitude * 10) / 10, magnitudeType: null, place: null, review: "reviewed" as const, sources: ["usgs" as const], members: [`h${i / width}`], feltReports: null, tsunamiFlag: null });
  }
  const tohoku = clusterEvents(events).find((cluster) => cluster.main.magnitude >= 9)!;

  it("opens with the foreshocks of the last two weeks, close to the epicenter, and not in 2008", () => {
    const foreshocks = tohoku.events.filter((event) => event.time < tohoku.main.time);
    assert.ok(tohoku.main.time - tohoku.events[0]!.time <= 14 * 86_400_000);
    assert.ok(foreshocks.every((event) => distanceKm(event.position, tohoku.main.position) <= gkDistanceKm(tohoku.main.magnitude)));
    assert.ok(foreshocks.some((event) => event.magnitude === 7.3 && new Date(event.time).toISOString().startsWith("2011-03-09")));
  });

  it("ends within the Gardner and Knopoff time window and keeps the 7.9 of the same day", () => {
    const last = tohoku.events[tohoku.events.length - 1]!.time;
    assert.ok(last - tohoku.main.time <= gkDays(tohoku.main.magnitude) * 86_400_000);
    assert.ok(tohoku.events.some((event) => event.magnitude === 7.9 && event.time - tohoku.main.time < 3_600_000));
  });
});
