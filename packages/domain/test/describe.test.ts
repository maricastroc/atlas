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
  NAMED_QUAKES,
  nameNote,
  namedQuake,
  referenceCity,
  regionName,
  momentEvents,
  normalizeEmsc,
  normalizeUsgs,
  plateInterior,
  tectonicSetting,
  times,
  type City,
  type Country,
  type DescriptionContext,
  type Moment,
  type MomentDescription,
  type QuakeObservation,
} from "../src/index.ts";

const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
const text = (path: string) => readFileSync(join(fixtures, path), "utf8");
const packed = (path: string) => gunzipSync(readFileSync(join(fixtures, path))).toString("utf8");
const cities = indexCities((JSON.parse(text("geonames/cities15000.json")) as { cities: City[] }).cities);
const marine = marineAreas(JSON.parse(packed("naturalearth/marine-areas.json.gz")));
const countries = (JSON.parse(packed("naturalearth/countries.json.gz")) as { countries: Country[] }).countries;
const plates = indexPlates(JSON.parse(packed("pb2002/plates.json.gz")));
const history = indexHistory(JSON.parse(packed("usgs/history.json.gz")));
const at = (iso: string) => Date.parse(iso);
const context: DescriptionContext = { cities, marine, countries, plates, history, countFloor: 4 };

function describeAll(observations: QuakeObservation[], now: number): { moment: Moment; description: MomentDescription }[] {
  const { events, moments } = detect(observations, { history, cities, now });
  return moments.map((moment) => ({ moment, description: describeMoment(moment, momentEvents(moment, events), context) }));
}

const spaces = (value: string) => value.replace(/\u00a0/g, " ");
const full = (description: MomentDescription) => spaces([description.title, description.lede, ...description.paragraphs.map((paragraph) => paragraph.text)].join("\n"));
const numbers = (value: string) => value.match(/\d+(?:[.,]\d+)*/g) ?? [];

const notoMoment = describeAll(normalizeUsgs(text("usgs/noto-2024.geojson")).observations, at("2024-01-08T00:00:00Z"))[0]!;
const noto = notoMoment.description;
const monthMoments = describeAll(
  [...normalizeUsgs(packed("month/usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(packed("month/emsc-2026-11-30.json.gz")).observations],
  at("2026-11-30T12:00:00Z"),
);
const month = monthMoments.map((entry) => entry.description);
const all = [noto, ...month];
const described = [notoMoment, ...monthMoments];
const byPlace = (fragment: string) => month.find((description) => full(description).includes(fragment))!;

describe("building blocks", () => {
  it("names the sixteen directions and formats durations", () => {
    assert.equal(compass(0), "norte");
    assert.equal(compass(202.5), "sul-sudoeste");
    assert.equal(compass(-22.5), "norte-noroeste");
    assert.equal(spaces(duration(4 * 60_000)), "4 minutos");
    assert.equal(spaces(duration(60 * 60_000)), "1 hora");
    assert.equal(spaces(duration(131 * 60_000)), "2 horas e 11 minutos");
    assert.equal(spaces(duration((16 * 60 + 59.6) * 60_000)), "17 horas");
    assert.equal(spaces(duration((59.6) * 60_000)), "1 hora");
    assert.equal(spaces(duration((65 * 60 + 59) * 60_000)), "3 dias");
    assert.equal(spaces(duration(10 * 86_400_000)), "10 dias");
    assert.equal(times(355), "360");
    assert.equal(times(2.82), "3");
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

  it("names the five great quakes of the reference by the city a reader knows", () => {
    const short = (position: [number, number], magnitude: number) => spaces(describePlace(position, cities, marine, countries, magnitude).short);
    assert.equal(short([-122.55, 37.75], 7.9), "perto de São Francisco, Estados Unidos");
    assert.equal(short([-147.34, 60.91], 9.2), "a 142 km de Anchorage, Estados Unidos");
    assert.equal(short([-72.9, -36.12], 8.8), "no mar, a 80 km de Concepción, Chile");
    assert.equal(short([142.37, 38.3], 9.1), "no mar, a 131 km de Sendai, Japão");
    assert.equal(short([95.98, 3.3], 9.1), "no mar, a 95 km de Meulaboh, Indonésia");
  });

  it("keeps the nearest town in the sentence and weighs cities by population over distance squared", () => {
    const sf = describePlace([-122.55, 37.75], cities, marine, countries, 7.9);
    assert.match(spaces(sf.sentence), /9 km a oeste-noroeste de Daly City/);
    assert.equal(referenceCity(cities, [-122.55, 37.75], 200)!.city[3], "San Francisco");
    assert.notEqual(referenceCity(cities, [137.271, 37.4874], 200)!.city[3], "Tokyo");
    assert.equal(spaces(describePlace([-39.533, -13.2411], cities, marine, countries, 4.6).short), "perto de Mutuípe, Brasil");
  });

  it("names remote seas by the region the sources send, and by the ocean only as a last resort", () => {
    const remote: [number, number] = [-178.5, -24.5];
    assert.equal(describePlace(remote, cities, marine, countries, 6.1, "Fiji region").short, "na região de Fiji");
    assert.equal(describePlace(remote, cities, marine, countries, 6.1, "SOUTH OF FIJI ISLANDS").short, "ao sul das Ilhas Fiji");
    assert.equal(describePlace(remote, cities, marine, countries, 6.1, "Somewhere Unknown Ridge").short, "no Oceano Pacífico");
    assert.equal(describePlace(remote, cities, marine, countries, 6.1, "120 km S of Somewhere, Fiji").short, "no Oceano Pacífico");
    assert.equal(regionName("Pacific-Antarctic Ridge")!.at, "na Dorsal Pacífico-Antártica");
  });

  it("finds the Noto history and light that the first studies quoted", () => {
    const past = localHistory(history, [137.271, 37.4874], 7.5, at("2024-01-01T06:00:00Z"))!;
    assert.equal(new Date(past.last!.time).getUTCFullYear(), 1964);
    assert.equal(past.last!.magnitude, 7.6);
    assert.equal(new Date(past.since).getUTCFullYear(), 1900);
    const light = localLight([137.271, 37.4874], at("2024-01-01T07:10:09.476Z"));
    assert.ok(Math.abs(light.elevation - 4.7) < 0.1);
    assert.equal(light.sunset, 33);
  });

  it("finds no quake of magnitude 5,1 or more within 300 km of Watson Lake since 1973", () => {
    const yukon = localHistory(history, [-129.1415, 59.632], 5.1, at("2026-11-28T20:00:00Z"))!;
    assert.equal(yukon.count, 0);
    assert.equal(yukon.magnitude, 5.1);
    assert.equal(new Date(yukon.since).getUTCFullYear(), 1973);
  });

  it("only searches the years in which the catalog is complete for the magnitude", () => {
    const year = (time: number) => new Date(time).getUTCFullYear();
    assert.equal(year(localHistory(history, [142.4, 38.3], 7.2, at("2026-11-28T00:00:00Z"))!.since), 1900);
    assert.equal(year(localHistory(history, [142.4, 38.3], 6.8, at("2026-11-28T00:00:00Z"))!.since), 1973);
    assert.equal(year(localHistory(history, [142.4, 38.3], 4.7, at("2026-11-28T00:00:00Z"))!.since), 2000);
    const small = localHistory(history, [142.4, 38.3], 4.1, at("2026-11-28T00:00:00Z"))!;
    assert.equal(small.magnitude, 4.5);
    assert.equal(localHistory(history, [142.4, 38.3], 6.7, at("1960-01-01T00:00:00Z")), null);
    assert.equal(localHistory(history, [142.4, 38.3], 5.5, at("1980-01-01T00:00:00Z")), null);
  });

  it("reads plate settings from PB2002", () => {
    const ridge = tectonicSetting(plates, [-39.5199, 8.2395]);
    assert.ok(["OSR", "OTF"].includes(ridge.boundary!.kind));
    assert.deepEqual([...ridge.boundary!.plates].sort(), ["AF", "SA"]);
    assert.equal(tectonicSetting(plates, [-39.533, -13.2411]).boundary, null);
    assert.equal(tectonicSetting(plates, [-39.533, -13.2411]).plate, "SA");
  });

  it("names the boundaries of the reference cases: Iceland, San Andreas and the Peru trench", () => {
    const iceland = tectonicSetting(plates, [-22.4, 63.87]).boundary!;
    assert.equal(iceland.kind, "OSR");
    assert.deepEqual([...iceland.plates].sort(), ["EU", "NA"]);
    const sanAndreas = tectonicSetting(plates, [-121.24, 36.6]).boundary!;
    assert.equal(sanAndreas.kind, "CTF");
    assert.deepEqual([...sanAndreas.plates].sort(), ["NA", "PA"]);
    const peru = tectonicSetting(plates, [-75.9238, -15.1438]).boundary!;
    assert.equal(peru.kind, "SUB");
    assert.deepEqual([...peru.plates].sort(), ["NZ", "SA"]);
  });

  it("calls a place the interior of a plate only when it is far from boundaries, quiet and without great quakes", () => {
    const bahia = plateInterior(plates, history, [-39.533, -13.2411], "SA")!;
    assert.equal(bahia.plate, "SA");
    assert.ok(bahia.boundaryKm > 1800);
    assert.equal(plateInterior(plates, history, [22.75, -6.97], "AF")!.plate, "AF");
    assert.equal(plateInterior(plates, history, [87.0, 34.7], "EU"), null);
    assert.equal(plateInterior(plates, history, [87.9, 43.5], "EU"), null);
    assert.equal(plateInterior(plates, history, [97.5, 49.0], "EU"), null);
  });
});

describe("moment descriptions", () => {
  it("tells the Noto story with the numbers from the data", () => {
    const story = full(noto);
    assert.equal(spaces(noto.title), "Um grande terremoto e suas réplicas a 88 km de Toyama");
    assert.equal(noto.country, "Japão");
    assert.equal(spaces(noto.lede), "Até agora, foram registradas 99 prováveis réplicas de magnitude 4 ou mais. A maior teve magnitude 6,2.");
    assert.equal(noto.facts.find((fact) => fact.id === "localTime")!.display, "Segunda-feira, 1 de janeiro de 2024, às 16h10, hora local");
    assert.ok(!noto.highlights.some((fact) => fact.id === "aftershocks"));
    assert.match(story, /Um tremor de magnitude 5,8 tinha atingido a mesma área 4 minutos antes\./);
    assert.match(story, /as fontes registraram 99 prováveis réplicas de magnitude 4 ou mais\./);
    assert.match(story, /Desde 1900, o catálogo do USGS tem um só tremor de magnitude 7,5 ou mais num raio de 300 km, sem contar réplicas\. Foi em 1964, de magnitude 7,6\./);
    assert.match(story, /No questionário do USGS, 426 pessoas disseram ter sentido o tremor\./);
  });

  it("tells the Yukon and Molucca Sea stories", () => {
    const congo = byPlace("Mwene-Ditu");
    assert.match(spaces(congo.title), /^Um tremor raro /);
    assert.match(full(congo), /Antes deste, o catálogo do USGS não tem nenhum tremor de magnitude 5,0 ou mais num raio de 300 km desde 1973, sem contar réplicas\./);
    assert.ok(month.every((description) => !/enxame/i.test(description.title)));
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

  it("no longer estimates population or talks about the Sun", () => {
    for (const description of all) {
      assert.ok(!description.facts.some((fact) => ["population", "feltRadius", "sun", "sunCrossing"].includes(fact.id)), description.title);
      assert.ok(!/ Sol |pessoas moram|nenhuma cidade/i.test(full(description)), description.title);
    }
  });

  it("only talks about plates for shallow quakes", () => {
    for (const { moment, description } of described) {
      const talks = /placa/.test(full(description));
      if (moment.anchor.depthKm === null || moment.anchor.depthKm >= 70) assert.ok(!talks, description.title);
      if (/no interior da placa/.test(full(description))) assert.equal(tectonicSetting(plates, moment.anchor.position).boundary, null, description.title);
    }
  });

  it("keeps history claims inside the years the catalog covers", () => {
    for (const { moment, description } of described) {
      const story = full(description);
      if (/desde 1900/.test(story)) assert.ok(moment.anchor.magnitude >= 6.95, description.title);
      if (/num raio de 300 km/.test(story)) assert.match(story, /num raio de 300 km[^.]*sem contar réplicas\./, description.title);
      for (const year of story.match(/desde (\d{4})/g) ?? []) assert.ok(["desde 1900", "desde 1973", "desde 2000"].includes(year), `${year} in ${description.title}`);
    }
  });

  it("tells the history from the same search that scored the moment", () => {
    for (const { moment, description } of described) {
      const count = description.facts.find((fact) => fact.id === "historyCount");
      const none = description.facts.find((fact) => fact.id === "historyNone");
      if (moment.evidence.historyCount === undefined) {
        assert.ok(!count && !none, description.title);
        continue;
      }
      if (moment.evidence.historyCount === 0) assert.ok(none && !count, description.title);
      else assert.equal(count?.display.replace(/\./g, ""), String(moment.evidence.historyCount), description.title);
      if (/raro/.test(description.title)) assert.ok(moment.reasons.includes("rare"), description.title);
    }
  });

  it("keeps the magnitude first among the card numbers and never repeats the opening or the top line", () => {
    for (const description of all) {
      assert.equal(description.highlights[0]!.id, "magnitude", description.title);
      for (const fact of description.highlights.slice(1)) assert.ok(!spaces(description.lede).includes(spaces(fact.display)), `${fact.display} in "${description.lede}"`);
      if (description.country) assert.ok(!description.title.includes(description.country), description.title);
      assert.ok(!/^Tremor de magnitude|Vieram|de quem sentiu|deste tamanho a até/.test(`${description.title} ${description.lede}`), description.title);
    }
  });

  it("uses the name the USGS gives to the great quakes of the archive", () => {
    assert.equal(namedQuake({ time: Date.parse("2011-03-11T05:46:00Z"), position: [142.37, 38.3], magnitude: 9.1 })!.name, "O grande terremoto de Tōhoku");
    assert.equal(namedQuake({ time: Date.parse("2004-12-26T00:59:00Z"), position: [95.98, 3.3], magnitude: 9.1 })!.name, "O terremoto de Sumatra-Andamã");
    assert.equal(namedQuake({ time: Date.parse("2011-03-11T05:46:00Z"), position: [142.37, 38.3], magnitude: 7.9 }), null);
    assert.equal(namedQuake({ time: Date.parse("2011-03-11T06:15:00Z"), position: [142.37, 38.3], magnitude: 9.1 }), null);
  });

  it("uses the Portuguese name when reliable sources support it and keeps the USGS event as the basis", () => {
    const kanto = namedQuake({ time: Date.parse("1923-09-01T02:58:35Z"), position: [139.34, 35.27], magnitude: 7.96 })!;
    assert.equal(kanto.name, "O grande terremoto de Kantō");
    assert.equal(nameNote(kanto), "Nome consagrado em português, usado na Wikipédia em português e na Agência Brasil. O USGS identifica o evento iscgem911526 na tabela de terremotos significativos como Kanto, Japan.");
    assert.equal(namedQuake({ time: Date.parse("1989-10-18T00:04:15Z"), position: [-121.88, 37.04], magnitude: 6.9 })!.name, "O terremoto de Loma Prieta");
    assert.equal(nameNote(namedQuake({ time: Date.parse("1952-11-04T16:58:30Z"), position: [159.78, 52.62], magnitude: 9 })!), "Nome dado pelo USGS ao evento official19521104165830_30 na lista dos 20 maiores terremotos desde 1900: Kamchatka, Russia.");
  });

  it("keeps one name and one USGS event per entry", () => {
    const names = NAMED_QUAKES.map((quake) => quake.name);
    assert.equal(new Set(names).size, names.length);
    assert.equal(new Set(NAMED_QUAKES.map((quake) => quake.usgsId)).size, NAMED_QUAKES.length);
    for (const quake of NAMED_QUAKES) assert.match(quake.name, /^O (grande )?terremoto (de|do|da|das|dos) /);
  });

  it("writes every date with its year, so the text does not depend on the day it is read", () => {
    for (const description of all) assert.match(description.facts.find((fact) => fact.id === "localTime")!.display, /de \d{4}, às \d{1,2}h\d{2}(, hora local| UTC)$/);
  });
});
