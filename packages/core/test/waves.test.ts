import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { AK135 } from "../src/ak135.ts";
import { angularDistance, flightPose, flightSeconds, joinTables, parseKennettTable, smallCircle, sunElevationAt, travelSeconds, WAVE_MAX_DEGREES, waveFrontDegrees, type CameraPose } from "../src/index.ts";

const fixture = (name: string) => parseKennettTable(readFileSync(join(import.meta.dirname, "../../../fixtures/ak135", name), "utf8"));

test("the generated table is the Kennett ak135 fixture, row by row", () => {
  assert.deepEqual(AK135.P, joinTables([fixture("P-shallow.txt"), fixture("P-deep.txt")], 125));
  assert.deepEqual(AK135.S, joinTables([fixture("S-shallow.txt"), fixture("S-deep.txt")], 125));
});

test("matches every published value and TauP between the rows", () => {
  for (const phase of ["P", "S"] as const) {
    const table = AK135[phase];
    table.depths.forEach((depth, row) => {
      for (let degrees = 0; degrees <= WAVE_MAX_DEGREES; degrees++) {
        const published = table.seconds[row]![degrees];
        if (published !== null && published !== undefined) assert.equal(travelSeconds(phase, degrees, depth), published);
      }
    });
  }
  assert.ok(Math.abs(travelSeconds("P", 35, 10)! - 412.51) < 0.05);
});

test("a deep quake reaches the surface late and the far stations early", () => {
  assert.ok(Math.abs(travelSeconds("P", 0, 600)! - 70.07) < 0.01);
  assert.equal(waveFrontDegrees("P", 60, 600), null);
  assert.ok(travelSeconds("P", 70, 600)! < travelSeconds("P", 70, 0)! - 55);
});

test("S front always trails the P front, at any depth", () => {
  for (const depth of [0, 10, 100, 350, 600]) {
    for (let seconds = 140; seconds <= 800; seconds += 35) {
      const p = waveFrontDegrees("P", seconds, depth);
      const s = waveFrontDegrees("S", seconds, depth);
      if (p === null) continue;
      assert.ok(s !== null && s < p, `${depth} km, ${seconds} s`);
    }
  }
});

test("travel time grows with distance and the front radius is its inverse", () => {
  for (const phase of ["P", "S"] as const) {
    for (const depth of [0, 15, 42, 120, 300, 480, 700]) {
      let previous = -1;
      for (let degrees = 0; degrees <= WAVE_MAX_DEGREES; degrees += 0.1) {
        const seconds = travelSeconds(phase, degrees, depth)!;
        assert.ok(seconds > previous, `${phase} ${depth} km ${degrees.toFixed(1)}`);
        previous = seconds;
        if (degrees > 0.5) assert.ok(Math.abs(waveFrontDegrees(phase, seconds, depth)! - degrees) < 1e-6);
      }
    }
  }
  assert.equal(travelSeconds("P", 120), null);
  assert.equal(waveFrontDegrees("P", 5000), null);
});

test("wave front circle sits at the requested distance from the epicenter", () => {
  const center: [number, number] = [137.271, 37.4874];
  for (const point of smallCircle(center, 30, 24)) assert.ok(Math.abs(angularDistance(center, point) - 30) < 1e-6);
});

test("a ring that crosses 180 degrees never jumps across the globe", () => {
  for (const center of [[178.7, 51.3], [169.6, -19.9], [-179.5, -15.2]] as [number, number][]) {
    for (const radius of [5, 22.5, 68]) {
      const ring = smallCircle(center, radius, 360);
      for (let i = 1; i < ring.length; i++) assert.ok(Math.abs(ring[i]![0] - ring[i - 1]![0]) < 180 && angularDistance(ring[i]!, ring[i - 1]!) < 2, `${center} ${radius}`);
      for (const point of ring) assert.ok(Math.abs(angularDistance(center, point) - radius) < 1e-6);
    }
  }
});

test("camera flight starts at the origin, ends at the target and rises in between", () => {
  const from: CameraPose = { lon: -12, lat: 24, rangeKm: 12500, heading: 0, tilt: 0 };
  const to: CameraPose = { lon: 137.2, lat: 37.4, rangeKm: 1500, heading: -28, tilt: 52 };
  const start = flightPose(from, to, 0);
  const end = flightPose(from, to, 1);
  assert.ok(Math.abs(start.lon - from.lon) < 1e-9 && Math.abs(start.rangeKm - from.rangeKm) < 1e-6);
  assert.ok(Math.abs(end.lon - to.lon) < 1e-9 && Math.abs(end.tilt - to.tilt) < 1e-9 && Math.abs(end.rangeKm - to.rangeKm) < 1e-6);
  const middle = flightPose(from, to, 0.5);
  assert.ok(middle.rangeKm > from.rangeKm);
  const total = angularDistance([from.lon, from.lat], [to.lon, to.lat]);
  const a = angularDistance([from.lon, from.lat], [middle.lon, middle.lat]);
  const b = angularDistance([middle.lon, middle.lat], [to.lon, to.lat]);
  assert.ok(Math.abs(a + b - total) < 1e-6);
  assert.ok(flightSeconds(from, to) > flightSeconds(from, { ...from, lon: -20 }));
});

test("sun stood 4.7 degrees above Noto at the origin time", () => {
  const elevation = sunElevationAt([137.271, 37.4874], Date.parse("2024-01-01T07:10:09.476Z"));
  assert.ok(Math.abs(elevation - 4.7) < 0.1, String(elevation));
});
