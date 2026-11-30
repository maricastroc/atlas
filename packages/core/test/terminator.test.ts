import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { solarElevation, solarState, TWILIGHT } from "../src/sun.ts";
import { solarElevationRing } from "../src/terminator.ts";

const times = ["2024-03-20T03:06:00Z", "2024-06-20T20:51:00Z", "2026-11-29T17:15:00Z", "2031-08-02T05:00:00Z"].map(Date.parse);

describe("terminator", () => {
  it("places every ring point at the requested solar elevation", () => {
    for (const time of times) {
      const { subsolar } = solarState(time);
      for (const elevation of [0, TWILIGHT.civil, TWILIGHT.nautical, TWILIGHT.astronomical]) {
        for (const point of solarElevationRing(subsolar, elevation, 180)) {
          assert.ok(Math.abs(solarElevation(point, subsolar) - elevation) < 1e-6);
        }
      }
    }
  });

  it("closes the ring", () => {
    const ring = solarElevationRing(solarState(times[2]!).subsolar, 0, 90);
    const first = ring[0]!;
    const last = ring[ring.length - 1]!;
    assert.ok(Math.abs(first[0] - last[0]) < 1e-9 && Math.abs(first[1] - last[1]) < 1e-9);
  });

  it("reaches latitude 90 minus the declination", () => {
    for (const time of times) {
      const { subsolar, declination } = solarState(time);
      const ring = solarElevationRing(subsolar, 0, 3600);
      const highest = Math.max(...ring.map(([, lat]) => Math.abs(lat)));
      assert.ok(Math.abs(highest - (90 - Math.abs(declination))) < 0.01);
    }
  });

  it("keeps the polar night and polar day on the right sides at the June solstice", () => {
    const { subsolar } = solarState(times[1]!);
    assert.ok(solarElevation([0, 89], subsolar) > 0);
    assert.ok(solarElevation([0, -89], subsolar) < 0);
  });
});
