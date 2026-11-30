import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { detect, indexCities, reconcile, selectForFeed, type City, type CityIndex, type Moment, type QuakeObservation, type SeismicityGrid } from "@atlas/domain";
import { loadMoments, loadObservations, saveMoments, transaction, type Db } from "./db.ts";

const DAY = 86_400_000;

export interface ContextData {
  grid: SeismicityGrid;
  cities: CityIndex;
}

export async function loadContextData(fixturesDir: string): Promise<ContextData> {
  const [grid, cities] = await Promise.all([
    readFile(join(fixturesDir, "usgs", "seismicity-m45-1973-2026.json"), "utf8"),
    readFile(join(fixturesDir, "geonames", "cities15000.json"), "utf8"),
  ]);
  return { grid: JSON.parse(grid) as SeismicityGrid, cities: indexCities((JSON.parse(cities) as { cities: City[] }).cities) };
}

export interface DetectionRun {
  events: number;
  moments: Moment[];
  feed: Set<string>;
  written: number;
}

export function detectIn(observations: readonly QuakeObservation[], data: ContextData, now: number, previous: readonly Moment[] = []): { events: number; moments: Moment[]; feed: Set<string> } {
  const result = detect(observations, { ...data, now });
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
