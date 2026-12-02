import assert from "node:assert/strict";
import { test } from "node:test";
import { readSceneLink, writeSceneLink } from "../src/index.ts";

const base = "https://atlas.example/?momento=old&instante=9&outro=1";

test("goes and comes back with the moment, the instant and the camera", () => {
  const link = { moment: "usgs:us6000uee5", instant: 312, camera: { lon: 178.71, lat: 51.25, rangeKm: 4200, heading: -18, tilt: 50 } };
  const url = writeSceneLink(base, link);
  assert.match(url, /momento=usgs%3Aus6000uee5/);
  assert.deepEqual(readSceneLink(new URL(url).search), link);
});

test("keeps other parameters and drops an old instant and camera", () => {
  const url = new URL(writeSceneLink(base, { moment: "a-201103110546", instant: null, camera: null }));
  assert.equal(url.searchParams.get("outro"), "1");
  assert.equal(url.searchParams.get("instante"), null);
  assert.deepEqual(readSceneLink(url.search), { moment: "a-201103110546", instant: null, camera: null });
});

test("accepts the minute before the rupture and ignores a broken camera", () => {
  assert.equal(readSceneLink("?momento=a-1&instante=-20")!.instant, -20);
  assert.equal(readSceneLink("?momento=a-1&instante=abc")!.instant, null);
  assert.equal(readSceneLink("?momento=a-1&camera=1,2,3")!.camera, null);
  assert.equal(readSceneLink("?momento=a-1&camera=10,95,1000,0,0")!.camera, null);
  assert.equal(readSceneLink("?instante=5"), null);
});
