import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inMode, regionPose } from "../src/vigilia/archive.ts";
import type { ArchivePoint, PlaceResult } from "../src/vigilia/data.ts";

const japan: PlaceResult = { id: "country:JP", kind: "country", name: "Japão", detail: null, center: [139, 38.6], radiusDegrees: 8, count: 2 };
const point = (id: string, year: number): ArchivePoint => ({ id, kind: "notable", time: Date.UTC(year, 2, 11), lon: 142, lat: 38, magnitude: 7, score: 0.5 });

describe("a place in the archive", () => {
  const members = new Set(["a-1", "a-2"]);

  it("keeps only the place's moments, and the chosen year when there is one", () => {
    assert.equal(inMode({ mode: "region", place: japan, year: null }, point("a-1", 2011), members), true);
    assert.equal(inMode({ mode: "region", place: japan, year: null }, point("a-9", 2011), members), false);
    assert.equal(inMode({ mode: "region", place: japan, year: 2011 }, point("a-2", 1933), members), false);
    assert.equal(inMode({ mode: "region", place: japan, year: 2011 }, point("a-1", 2011), members), true);
  });

  it("shows nothing before the place's moments arrive", () => {
    assert.equal(inMode({ mode: "region", place: japan, year: null }, point("a-1", 2011)), false);
  });

  it("frames larger places from farther away, within the limits", () => {
    const near = regionPose({ center: [135, 34.7], radiusDegrees: 2.7 });
    const country = regionPose(japan);
    const ocean = regionPose({ center: [-128, -8], radiusDegrees: 103 });
    assert.equal(near.rangeKm, 1600);
    assert.ok(country.rangeKm > near.rangeKm && country.rangeKm < 21000);
    assert.equal(ocean.rangeKm, 21000);
    assert.ok(regionPose(japan, 0.25, 40000).rangeKm > country.rangeKm);
    assert.deepEqual([country.lon, country.lat], [139, 38.6]);
  });
});
