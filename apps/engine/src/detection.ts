import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import {
  describeMoment,
  detect,
  fuseObservations,
  indexCities,
  indexHistory,
  indexPlates,
  marineAreas,
  reconcile,
  selectForFeed,
  type City,
  type CityIndex,
  type Country,
  type HistoryCatalog,
  type MarineArea,
  type Moment,
  type MomentDescription,
  type PlateData,
  type QuakeObservation,
  type SeismicEvent,
  type SeismicityGrid,
} from "@atlas/domain";
import { loadMoments, loadObservations, loadObservationsByKeys, saveMoments, transaction, type Db } from "./db.ts";

const DAY = 86_400_000;

export interface ContextData {
  grid: SeismicityGrid;
  cities: CityIndex;
  marine: MarineArea[];
  countries: Country[];
  plates: PlateData;
  history: HistoryCatalog;
}

const packed = async (path: string) => JSON.parse(gunzipSync(await readFile(path)).toString("utf8"));

export async function loadContextData(fixturesDir: string): Promise<ContextData> {
  const [grid, cities, marine, countries, plates, history] = await Promise.all([
    readFile(join(fixturesDir, "usgs", "seismicity-m45-1973-2026.json"), "utf8"),
    readFile(join(fixturesDir, "geonames", "cities15000.json"), "utf8"),
    packed(join(fixturesDir, "naturalearth", "marine-areas.json.gz")),
    packed(join(fixturesDir, "naturalearth", "countries.json.gz")),
    packed(join(fixturesDir, "pb2002", "plates.json.gz")),
    packed(join(fixturesDir, "usgs", "history.json.gz")),
  ]);
  return {
    grid: JSON.parse(grid) as SeismicityGrid,
    cities: indexCities((JSON.parse(cities) as { cities: City[] }).cities),
    marine: marineAreas(marine),
    countries: (countries as { countries: Country[] }).countries,
    plates: indexPlates(plates),
    history: indexHistory(history),
  };
}

export interface MomentPage {
  moment: Moment;
  inFeed: boolean;
  description: MomentDescription;
  events: Pick<SeismicEvent, "id" | "time" | "position" | "depthKm" | "magnitude" | "sources">[];
}

const pages = new Map<string, { key: string; page: MomentPage }>();

export interface MomentSummary {
  id: string;
  kind: Moment["kind"];
  stage: Moment["stage"];
  score: number;
  inFeed: boolean;
  archive: boolean;
  time: number;
  position: [number, number];
  magnitude: number;
  title: string;
  place: string;
  lede: string;
}

export const summarize = (page: MomentPage, archive: boolean): MomentSummary => ({
  id: page.moment.id,
  kind: page.moment.kind,
  stage: page.moment.stage,
  score: page.moment.score,
  inFeed: page.inFeed,
  archive,
  time: page.moment.anchor.time,
  position: page.moment.anchor.position,
  magnitude: page.moment.anchor.magnitude,
  title: page.description.title,
  place: page.description.place,
  lede: page.description.lede,
});

export function describedPage(data: ContextData, moment: Moment, events: SeismicEvent[], inFeed: boolean, now: number): MomentPage {
  const key = `${moment.revision}:${moment.stage}:${new Date(now).getUTCFullYear()}`;
  const cached = pages.get(moment.id);
  if (cached?.key === key) return { ...cached.page, inFeed };
  const description = describeMoment(moment, events, { cities: data.cities, marine: data.marine, countries: data.countries, plates: data.plates, history: data.history, now });
  const page: MomentPage = {
    moment,
    inFeed,
    description,
    events: events.map(({ id, time, position, depthKm, magnitude, sources }) => ({ id, time, position, depthKm, magnitude, sources })),
  };
  pages.set(moment.id, { key, page });
  return page;
}

export async function momentPage(db: Db, data: ContextData, moment: Moment, inFeed: boolean, now: number): Promise<MomentPage> {
  const key = `${moment.revision}:${moment.stage}:${new Date(now).getUTCFullYear()}`;
  const cached = pages.get(moment.id);
  if (cached?.key === key) return { ...cached.page, inFeed };
  const events = fuseObservations(await loadObservationsByKeys(db, moment.observationKeys)).sort((a, b) => a.time - b.time);
  return describedPage(data, moment, events, inFeed, now);
}

export interface DetectionRun {
  events: number;
  moments: Moment[];
  feed: Set<string>;
  written: number;
}

export function detectIn(observations: readonly QuakeObservation[], data: ContextData, now: number, previous: readonly Moment[] = []): { events: number; moments: Moment[]; feed: Set<string> } {
  const result = detect(observations, { grid: data.grid, cities: data.cities, now });
  const moments = reconcile(previous, result.moments);
  return { events: result.events.length, moments, feed: selectForFeed(moments) };
}

export async function runDetection(db: Db, data: ContextData, now: number, days = 37): Promise<DetectionRun> {
  const since = now - days * DAY;
  const [observations, stored] = await Promise.all([loadObservations(db, since), loadMoments(db, since - 30 * DAY)]);
  const result = detectIn(observations, data, now, stored.map((row) => row.moment));
  const written = await transaction(db, (client) => saveMoments(client, result.moments, result.feed, now));
  return { ...result, written };
}
