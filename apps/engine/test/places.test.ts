import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { angularDistance, type LonLat } from "@atlas/core";
import { config } from "../src/config.ts";
import { loadContextData, type ContextData } from "../src/detection.ts";
import { buildPlaces, codesByName, fold, frameOf, nearestCountry, placeOutline, regionCountry, searchPlaces, type PlaceIndex } from "../src/places.ts";

let data: ContextData;
let index: PlaceIndex;

before(async () => {
  data = await loadContextData(config.fixturesDir);
  index = buildPlaces(data);
});

const names = (query: string) => searchPlaces(index, query).map((place) => `${place.kind}:${place.name}`);
const country = (code: string) => data.countries.find((item) => item.code === code)!;

describe("place search", () => {
  it("ignores accents and case and finds the start of any word", () => {
    assert.equal(fold("São PAULO"), "sao paulo");
    assert.deepEqual(names("jap").slice(0, 2), ["country:Japão", "sea:Mar do Japão"]);
    assert.equal(names("japao")[0], "country:Japão");
    assert.ok(names("sao paulo").includes("city:São Paulo"));
  });

  it("puts countries and seas before cities, and the larger city first", () => {
    const found = names("chi");
    const firstCity = found.findIndex((name) => name.startsWith("city:"));
    assert.ok(firstCity > 0);
    assert.ok(found.slice(firstCity).every((name) => name.startsWith("city:")));
    assert.ok(found.length <= 8);
    assert.ok(found.filter((name) => name.startsWith("country:")).length <= 3);
  });

  it("finds the Caribbean by its Brazilian name", () => {
    assert.deepEqual(names("caribe"), ["sea:Mar do Caribe"]);
    assert.deepEqual(names("caraíbas"), []);
  });

  it("answers nothing for an empty query", () => {
    assert.deepEqual(searchPlaces(index, "  "), []);
  });
});

describe("framing a place", () => {
  it("frames Chile along its whole length", () => {
    const frame = frameOf(country("CL").polygons);
    assert.ok(frame.center[1] < -30 && frame.center[1] > -50);
    assert.ok(frame.radiusDegrees > 18 && frame.radiusDegrees < 30);
  });

  it("frames a country across 180° without swinging around the globe", () => {
    const fiji = frameOf(country("FJ").polygons);
    assert.ok(Math.abs(Math.abs(fiji.center[0]) - 179) < 3);
    assert.ok(fiji.radiusDegrees < 5);
    const russia = frameOf(country("RU").polygons);
    assert.ok(russia.radiusDegrees < 60);
  });

  it("keeps Alaska in the United States frame and leaves small islands out", () => {
    const frame = frameOf(country("US").polygons);
    assert.ok(angularDistance(frame.center, [-150, 61]) < frame.radiusDegrees);
    assert.ok(angularDistance(frame.center, [-155.5, 19.6]) > frame.radiusDegrees);
  });
});

describe("which country a moment belongs to", () => {
  const byName = () => codesByName(data.countries);
  const unimak: LonLat = [-163.5, 52.75];
  const kurils: LonLat = [149.6, 44.8];

  it("keeps the country the card shows, even far out at sea", () => {
    assert.equal(regionCountry(data.countries, byName(), "Japão", [143.1, 38.3]), "JP");
  });

  it("gives a moment without a country to the nearest coast within 300 km", () => {
    assert.equal(regionCountry(data.countries, byName(), null, unimak), "US");
    assert.equal(regionCountry(data.countries, byName(), null, kurils), "RU");
  });

  it("leaves the open ocean without a country", () => {
    assert.equal(nearestCountry(data.countries, [-150, 0], 300), null);
    assert.equal(regionCountry(data.countries, byName(), null, [-120, -50]), null);
  });

  it("falls back to the drawn outline for territories the map draws as part of another country", () => {
    assert.equal(regionCountry(data.countries, byName(), "Guadalupe", [-61.5, 16.2]), "FR");
  });
});

describe("the outline", () => {
  it("draws only outer rings for countries, rounded to two decimals", () => {
    const outline = placeOutline(index, "country:JP");
    assert.ok(outline.length > 3);
    assert.ok(outline.every((ring) => ring.every((value) => Number(value.toFixed(2)) === value)));
    assert.deepEqual(placeOutline(index, searchPlaces(index, "mar do japao")[0]!.id), []);
  });
});
