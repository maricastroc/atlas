import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { angularDistance } from "../src/geo.ts";
import { createOrbit, orbitState, orbitTrack, parseEpoch, splitAtAntimeridian } from "../src/orbit.ts";
import { MINUTE, SECOND } from "../src/time.ts";

const elements = JSON.parse(readFileSync(new URL("../../../fixtures/celestrak/iss-25544.omm.json", import.meta.url), "utf8"))[0];
const orbit = createOrbit(elements);

describe("orbit propagation", () => {
  it("parses OMM epochs with fractional seconds as UTC", () => {
    assert.equal(parseEpoch("2026-11-28T21:05:16.896192"), Date.parse("2026-11-28T21:05:16.896Z") + 0.192);
    assert.equal(parseEpoch("2026-01-01T00:00:00Z"), Date.parse("2026-01-01T00:00:00Z"));
  });

  it("derives the period from the mean motion", () => {
    assert.ok(Math.abs(orbit.periodMs / MINUTE - 1440 / elements.MEAN_MOTION) < 1e-9);
    assert.ok(orbit.periodMs / MINUTE > 90 && orbit.periodMs / MINUTE < 95);
  });

  it("keeps the station in low Earth orbit for a day around the epoch", () => {
    for (const state of orbitTrack(orbit, orbit.epoch - 12 * 60 * MINUTE, orbit.epoch + 12 * 60 * MINUTE, MINUTE)) {
      assert.ok(state.altitudeKm > 370 && state.altitudeKm < 450, `altitude ${state.altitudeKm}`);
      assert.ok(Math.abs(state.position[1]) <= orbit.inclination + 0.3);
    }
  });

  it("reaches the inclination as its highest latitude", () => {
    const track = orbitTrack(orbit, orbit.epoch, orbit.epoch + orbit.periodMs * 2, 10 * SECOND);
    const highest = Math.max(...track.map((s) => Math.abs(s.position[1])));
    assert.ok(Math.abs(highest - orbit.inclination) < 0.35, `highest ${highest}`);
  });

  it("moves continuously along the ground track", () => {
    const track = orbitTrack(orbit, orbit.epoch, orbit.epoch + orbit.periodMs, 10 * SECOND);
    for (let i = 1; i < track.length; i++) {
      const step = angularDistance(track[i - 1]!.position, track[i]!.position);
      assert.ok(step > 0.55 && step < 0.75, `step ${step}`);
    }
  });

  it("crosses the equator northbound once per period", () => {
    const track = orbitTrack(orbit, orbit.epoch, orbit.epoch + orbit.periodMs * 4, 5 * SECOND);
    const crossings: number[] = [];
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1]!;
      const b = track[i]!;
      if (a.position[1] < 0 && b.position[1] >= 0) {
        const f = -a.position[1] / (b.position[1] - a.position[1]);
        crossings.push(a.time + f * (b.time - a.time));
      }
    }
    assert.ok(crossings.length >= 3);
    for (let i = 1; i < crossings.length; i++) {
      const period = crossings[i]! - crossings[i - 1]!;
      assert.ok(Math.abs(period / orbit.periodMs - 1) < 0.01, `period ${period / MINUTE}`);
    }
  });

  it("is deterministic", () => {
    const time = orbit.epoch + 3 * 60 * MINUTE;
    assert.deepEqual(orbitState(orbit, time), orbitState(orbit, time));
  });

  it("splits tracks at the antimeridian", () => {
    const segments = splitAtAntimeridian([[170, 0], [178, 1], [-178, 2], [-170, 3]]);
    assert.equal(segments.length, 2);
  });
});
