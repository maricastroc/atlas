import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { shadowFraction } from "satellite.js";
import { EARTH_RADIUS_KM } from "../src/geo.ts";
import { createOrbit, orbitTrack } from "../src/orbit.ts";
import { solarElevation, solarState } from "../src/sun.ts";
import { SECOND } from "../src/time.ts";

const elements = JSON.parse(readFileSync(new URL("../../../fixtures/celestrak/iss-25544.omm.json", import.meta.url), "utf8"))[0];
const orbit = createOrbit(elements);
const track = orbitTrack(orbit, orbit.epoch, orbit.epoch + orbit.periodMs * 15, 5 * SECOND);

function cylindricalShadow(sat: { x: number; y: number; z: number }, sun: { x: number; y: number; z: number }): boolean {
  const norm = Math.hypot(sun.x, sun.y, sun.z);
  const s = { x: sun.x / norm, y: sun.y / norm, z: sun.z / norm };
  const along = sat.x * s.x + sat.y * s.y + sat.z * s.z;
  if (along >= 0) return false;
  const perpendicular = Math.hypot(sat.x - along * s.x, sat.y - along * s.y, sat.z - along * s.z);
  return perpendicular < 6378.137;
}

describe("earth shadow", () => {
  it("is lit on the sunward side and dark directly behind the Earth", () => {
    const sun = { x: 1, y: 0, z: 0 };
    const r = 6378.137 + 420;
    assert.equal(shadowFraction(sun, { x: r, y: 0, z: 0 }), 0);
    assert.equal(shadowFraction(sun, { x: -r, y: 0, z: 0 }), 1);
    assert.equal(shadowFraction(sun, { x: 0, y: r, z: 0 }), 0);
  });

  it("agrees with an independent cylindrical model", () => {
    let agree = 0;
    for (const state of track) {
      const umbra = state.illumination !== "lit";
      if (umbra === cylindricalShadow(state.eciKm, solarState(state.time).eciAu)) agree++;
    }
    assert.ok(agree / track.length > 0.99, `agreement ${agree / track.length}`);
  });

  it("matches the solar elevation under the station", () => {
    for (const state of track) {
      const elevation = solarElevation(state.position, solarState(state.time).subsolar);
      const dip = (Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + state.altitudeKm)) * 180) / Math.PI;
      if (elevation < -dip - 1.5) assert.equal(state.illumination, "umbra");
      if (elevation > -dip + 1.5) assert.equal(state.illumination, "lit");
    }
  });

  it("spends less than 40 percent of each orbit in shadow", () => {
    const dark = track.filter((s) => s.illumination !== "lit").length / track.length;
    assert.ok(dark >= 0 && dark < 0.4, `dark ${dark}`);
  });

  it("crosses the penumbra in under 30 seconds", () => {
    let run = 0;
    for (const state of track) {
      run = state.illumination === "penumbra" ? run + 5 : 0;
      assert.ok(run <= 30);
    }
  });
});
