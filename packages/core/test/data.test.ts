import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { cameraAt } from "../src/camera.ts";
import { angularDistance } from "../src/geo.ts";
import { kindLabel } from "../src/provenance.ts";
import { parseUsgsFeed, quakeRadiusPx, quakesInWindow } from "../src/quakes.ts";
import { TOUR } from "../src/scenarios.ts";
import { syntheticClockSeconds, syntheticHeads, syntheticTracks } from "../src/synthetic.ts";

const feed = parseUsgsFeed(JSON.parse(readFileSync(new URL("../../../fixtures/usgs/all_day.geojson", import.meta.url), "utf8")));

describe("earthquakes", () => {
  it("parses the USGS fixture in time order", () => {
    assert.ok(feed.quakes.length > 50);
    for (let i = 1; i < feed.quakes.length; i++) assert.ok(feed.quakes[i]!.time >= feed.quakes[i - 1]!.time);
  });

  it("filters by an exclusive start and inclusive end", () => {
    const pivot = feed.quakes[10]!.time;
    const inside = quakesInWindow(feed.quakes, pivot - 1, pivot);
    assert.ok(inside.every((q) => q.time === pivot));
  });

  it("grows the symbol with magnitude", () => {
    assert.ok(quakeRadiusPx(7) > quakeRadiusPx(5) && quakeRadiusPx(5) > quakeRadiusPx(2));
  });
});

describe("synthetic tracks", () => {
  it("is reproducible from the seed", () => {
    const a = syntheticTracks({ count: 100, seed: 7 });
    const b = syntheticTracks({ count: 100, seed: 7 });
    const c = syntheticTracks({ count: 100, seed: 8 });
    assert.deepEqual(a.positions, b.positions);
    assert.notDeepEqual(a.positions, c.positions);
  });

  it("keeps every head on its own path and always active", () => {
    const tracks = syntheticTracks({ count: 200, seed: 3 });
    const { loopSeconds, pointsPerTrack } = tracks.options;
    for (const simTime of [0, 1234567, 1e12]) {
      const clock = syntheticClockSeconds(simTime, loopSeconds);
      assert.ok(clock >= loopSeconds && clock < 2 * loopSeconds);
      const heads = syntheticHeads(tracks, clock);
      for (let t = 0; t < 200; t++) {
        const phase = tracks.phases[t]!;
        assert.ok(clock >= phase && clock <= phase + (pointsPerTrack - 1) * tracks.options.stepSeconds);
        const i = Math.floor((clock - phase) / tracks.options.stepSeconds);
        const p = (t * pointsPerTrack + i) * 2;
        const head: [number, number] = [heads[t * 2]!, heads[t * 2 + 1]!];
        const vertex: [number, number] = [tracks.positions[p]!, tracks.positions[p + 1]!];
        assert.ok(angularDistance(head, vertex) < 0.3);
      }
    }
  });
});

describe("camera script", () => {
  it("hits keyframes exactly and wraps longitude the short way", () => {
    assert.deepEqual(cameraAt(TOUR, 0), { lon: -30, lat: 10, rangeKm: 20000, heading: 0, tilt: 0 });
    const mid = cameraAt(TOUR, 30);
    assert.ok(mid.lon > 138 || mid.lon < -170);
  });
});

describe("provenance", () => {
  it("labels model output as predicted only in the future", () => {
    assert.equal(kindLabel("modeled", 10, 20), "Calculado");
    assert.equal(kindLabel("modeled", 30, 20), "Previsto");
    assert.equal(kindLabel("synthetic", 0, 0), "Sintético");
  });
});
