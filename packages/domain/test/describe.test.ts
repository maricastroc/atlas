import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";
import {
  compass,
  describeMoment,
  describePlace,
  detect,
  duration,
  indexCities,
  indexHistory,
  indexPlates,
  localHistory,
  localLight,
  marineAreas,
  momentEvents,
  normalizeEmsc,
  normalizeUsgs,
  tectonicSetting,
  times,
  type City,
  type Country,
  type DescriptionContext,
  type MomentDescription,
  type QuakeObservation,
  type SeismicityGrid,
} from "../src/index.ts";

const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
const text = (path: string) => readFileSync(join(fixtures, path), "utf8");
const packed = (path: string) => gunzipSync(readFileSync(join(fixtures, path))).toString("utf8");
const grid = JSON.parse(text("usgs/seismicity-m45-1973-2026.json")) as SeismicityGrid;
const cities = indexCities((JSON.parse(text("geonames/cities15000.json")) as { cities: City[] }).cities);
const marine = marineAreas(JSON.parse(packed("naturalearth/marine-areas.json.gz")));
const countries = (JSON.parse(packed("naturalearth/countries.json.gz")) as { countries: Country[] }).countries;
const plates = indexPlates(JSON.parse(packed("pb2002/plates.json.gz")));
const history = indexHistory(JSON.parse(packed("usgs/history.json.gz")));
const at = (iso: string) => Date.parse(iso);
const context = (now: number): DescriptionContext => ({ cities, marine, countries, plates, history, now });

function describeAll(observations: QuakeObservation[], now: number): MomentDescription[] {
  const { events, moments } = detect(observations, { grid, cities, now });
  return moments.map((moment) => describeMoment(moment, momentEvents(moment, events), context(now)));
}

const full = (description: MomentDescription) => [description.title, description.lede, ...description.paragraphs.map((paragraph) => paragraph.text)].join("\n");
const numbers = (value: string) => value.match(/\d+(?:[.,]\d+)*/g) ?? [];

const noto = describeAll(normalizeUsgs(text("usgs/noto-2024.geojson")).observations, at("2024-01-08T00:00:00Z"))[0]!;
const month = describeAll(
  [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations],
  at("2026-11-30T12:00:00Z"),
);
const all = [noto, ...month];
const byPlace = (fragment: string) => month.find((description) => full(description).includes(fragment))!;

describe("building blocks", () => {
  it("names the sixteen directions and formats durations", () => {
    assert.equal(compass(0), "norte");
    assert.equal(compass(202.5), "sul-sudoeste");
    assert.equal(compass(-22.5), "norte-noroeste");
    assert.equal(duration(4 * 60_000), "4 minutos");
    assert.equal(duration(131 * 60_000), "2 h 11 min");
    assert.equal(duration(10 * 86_400_000), "10 dias");
    assert.equal(times(355), "360");
    assert.equal(times(2.82), "2,8");
  });

  it("places a quake in the sea and near the nearest town in the same country", () => {
    const ridge = describePlace([-39.5199, 8.2395], cities, marine, countries);
    assert.equal(ridge.sea, "Oceano Atlântico");
    const yukon = describePlace([-129.1415, 59.632], cities, marine, countries);
    assert.equal(yukon.city?.country, "Canadá");
    assert.match(yukon.sentence, /a leste-sudeste de Whitehorse, Canadá$/);
    const bahia = describePlace([-39.533, -13.2411], cities, marine, countries);
    assert.match(bahia.sentence, /de Mutuípe, Bahia, Brasil$/);
  });

  it("finds the Noto history and light that the first studies quoted", () => {
    const past = localHistory(history, [137.271, 37.4874], 7.5, at("2024-01-01T07:00:00Z"));
    assert.equal(new Date(past.lastAsStrong!.time).getUTCFullYear(), 1964);
    assert.equal(past.lastAsStrong!.magnitude, 7.6);
    const light = localLight([137.271, 37.4874], at("2024-01-01T07:10:09.476Z"));
    assert.ok(Math.abs(light.elevation - 4.7) < 0.1);
    assert.equal(light.sunset, 33);
  });

  it("finds no quake of magnitude 5 or more within 300 km of Watson Lake since 1973", () => {
    const yukon = localHistory(history, [-129.1415, 59.632], 5.1, at("2026-11-28T20:00:00Z"));
    assert.equal(yukon.countAtLeast, 0);
    assert.equal(yukon.threshold, 5);
  });

  it("reads plate settings from PB2002", () => {
    const ridge = tectonicSetting(plates, [-39.5199, 8.2395]);
    assert.ok(["OSR", "OTF"].includes(ridge.boundary!.kind));
    assert.deepEqual([...ridge.boundary!.plates].sort(), ["AF", "SA"]);
    assert.equal(tectonicSetting(plates, [-39.533, -13.2411]).boundary, null);
    assert.equal(tectonicSetting(plates, [-39.533, -13.2411]).plate, "SA");
  });
});

describe("moment descriptions", () => {
  it("tells the Noto story with the numbers from the data", () => {
    const story = full(noto);
    assert.match(noto.title, /^Tremor de 7,5 e \d+ réplicas perto de /);
    assert.match(noto.lede, /16h10 no horário local\. O Sol estava baixo, a 5° do horizonte\. Ele se pôs 33 minutos depois\.$/);
    assert.match(story, /4 minutos antes, um tremor de 5,8 tinha atingido a mesma área\./);
    assert.match(story, /o último tremor tão forte quanto este foi em 1964, de magnitude 7,6\./);
    assert.match(story, /426 pessoas contaram ao USGS/);
  });

  it("tells the Yukon and Molucca Sea stories", () => {
    const yukon = byPlace("Whitehorse");
    assert.equal(yukon.title, "Um tremor raro a 348 km de Whitehorse, Canadá");
    assert.match(full(yukon), /não tem nenhum tremor de magnitude 5,0 ou mais num raio de 300 km desde 1973/);
    const swarm = byPlace("no Mar das Molucas");
    assert.match(swarm.title, /^\d+ tremores sem um principal no Mar das Molucas$/);
  });

  it("only uses numbers that exist in the facts", () => {
    for (const description of all) {
      const known = new Set(description.facts.flatMap((fact) => numbers(fact.display)));
      for (const token of numbers(full(description))) assert.ok(known.has(token), `${token} in "${description.title}"`);
    }
  });

  it("gives every fact and paragraph a basis, and never uses a dash as punctuation", () => {
    for (const description of all) {
      assert.ok(description.facts.every((fact) => ["observed", "calculated", "approximate"].includes(fact.basis)));
      assert.ok(description.paragraphs.every((paragraph) => paragraph.bases.length > 0));
      assert.ok(!/[—–]/.test(full(description)), description.title);
      assert.ok(description.highlights.length >= 3);
    }
  });

  it("marks the population near the quake as an approximate reconstruction", () => {
    for (const description of all) assert.equal(description.facts.find((fact) => fact.id === "population")?.basis, "approximate");
  });
});
