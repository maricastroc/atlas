import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clearSkyLogLux, daylight, solarElevation, solarState, TWILIGHT } from "../src/sun.ts";
import { antisolarPoint } from "../src/terminator.ts";
import { lonDelta, noaaSubsolar } from "./reference.ts";

const at = (iso: string) => Date.parse(iso);

describe("subsolar point", () => {
  it("has declination near zero at the 2024 equinoxes (USNO times)", () => {
    for (const iso of ["2024-03-20T03:06:00Z", "2024-09-22T12:44:00Z"]) {
      assert.ok(Math.abs(solarState(at(iso)).declination) < 0.02, iso);
    }
  });

  it("reaches the obliquity at the 2024 solstices (USNO times)", () => {
    const june = solarState(at("2024-06-20T20:51:00Z")).declination;
    const december = solarState(at("2024-12-21T09:21:00Z")).declination;
    assert.ok(Math.abs(june - 23.436) < 0.02, `june ${june}`);
    assert.ok(Math.abs(december + 23.436) < 0.02, `december ${december}`);
    const dayBefore = solarState(at("2024-06-19T20:51:00Z")).declination;
    const dayAfter = solarState(at("2024-06-21T20:51:00Z")).declination;
    assert.ok(june > dayBefore && june > dayAfter);
  });

  it("follows the equation of time at noon UTC", () => {
    const february = solarState(at("2024-02-11T12:00:00Z")).subsolar[0];
    const november = solarState(at("2024-11-03T12:00:00Z")).subsolar[0];
    assert.ok(Math.abs(february - 14.2 / 4) < 0.15, `february ${february}`);
    assert.ok(Math.abs(november + 16.4 / 4) < 0.15, `november ${november}`);
  });

  it("matches the NOAA algorithm from 1990 to 2045", () => {
    const start = at("1990-01-01T00:00:00Z");
    const end = at("2045-12-31T00:00:00Z");
    let worstLat = 0;
    let worstLon = 0;
    for (let i = 0; i < 2000; i++) {
      const time = start + ((end - start) * i) / 1999 + i * 3600_000 * 7.3;
      const ours = solarState(time).subsolar;
      const reference = noaaSubsolar(time);
      worstLat = Math.max(worstLat, Math.abs(ours[1] - reference.lat));
      worstLon = Math.max(worstLon, lonDelta(ours[0], reference.lon));
    }
    assert.ok(worstLat < 0.02, `latitude ${worstLat}`);
    assert.ok(worstLon < 0.05, `longitude ${worstLon}`);
  });

  it("moves west by 15 degrees per hour", () => {
    const a = solarState(at("2026-11-29T12:00:00Z")).subsolar[0];
    const b = solarState(at("2026-11-29T13:00:00Z")).subsolar[0];
    assert.ok(Math.abs(lonDelta(a, b) - 15) < 0.01);
    assert.ok(b < a);
  });

  it("returns a unit direction vector", () => {
    const [x, y, z] = solarState(at("2026-11-29T17:15:00Z")).directionEcef;
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-12);
  });
});

describe("solar elevation", () => {
  it("is 90 at the subsolar point and -90 at its antipode", () => {
    const { subsolar } = solarState(at("2026-11-29T17:15:00Z"));
    assert.ok(Math.abs(solarElevation(subsolar, subsolar) - 90) < 1e-6);
    assert.ok(Math.abs(solarElevation(antisolarPoint(subsolar), subsolar) + 90) < 1e-6);
  });

  it("puts the London sunset of 2024-06-20 at 20:21 UTC", () => {
    const { subsolar } = solarState(at("2024-06-20T20:21:00Z"));
    const elevation = solarElevation([-0.1276, 51.5072], subsolar);
    assert.ok(Math.abs(elevation - TWILIGHT.sunset) < 0.3, `elevation ${elevation}`);
  });

  it("classifies twilight by the standard thresholds", () => {
    assert.equal(daylight(10), "day");
    assert.equal(daylight(-0.5), "day");
    assert.equal(daylight(-3), "civil");
    assert.equal(daylight(-9), "nautical");
    assert.equal(daylight(-15), "astronomical");
    assert.equal(daylight(-30), "night");
  });
});

describe("clear sky illuminance", () => {
  it("decreases monotonically from day to night", () => {
    let previous = Infinity;
    for (let e = 20; e >= -25; e -= 0.25) {
      const value = clearSkyLogLux(e);
      assert.ok(value <= previous);
      previous = value;
    }
  });

  it("matches the usual twilight reference levels", () => {
    assert.ok(Math.abs(10 ** clearSkyLogLux(0) - 400) < 100);
    assert.ok(Math.abs(10 ** clearSkyLogLux(-6) - 3.2) < 0.5);
    assert.ok(10 ** clearSkyLogLux(-12) < 0.01);
    assert.ok(10 ** clearSkyLogLux(10) > 10000);
  });
});
