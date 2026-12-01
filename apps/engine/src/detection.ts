import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import {
  CLUSTERING,
  describeMoment,
  detect,
  fuseObservations,
  indexCities,
  indexHistory,
  indexPlates,
  isFrozen,
  LIFECYCLE,
  marineAreas,
  METHODS,
  momentEvents,
  observationKey,
  reconcile,
  refreshFrozen,
  selectForFeed,
  type City,
  type CityIndex,
  type Country,
  type HistoryCatalog,
  type MarineArea,
  type MethodVersions,
  type Moment,
  type MomentDescription,
  type PlateData,
  type QuakeObservation,
  type SeismicEvent,
} from "@atlas/domain";
import { loadMomentIds, loadMoments, loadObservations, loadObservationsByKeys, saveMoments, transaction, type Db, type StoredMoment } from "./db.ts";

const DAY = 86_400_000;

export interface ContextData {
  cities: CityIndex;
  marine: MarineArea[];
  countries: Country[];
  plates: PlateData;
  history: HistoryCatalog;
  version: string;
}

const CONTEXT_FILES = [
  ["geonames", "cities15000.json"],
  ["naturalearth", "marine-areas.json.gz"],
  ["naturalearth", "countries.json.gz"],
  ["pb2002", "plates.json.gz"],
  ["usgs", "history.json.gz"],
] as const;

export async function loadContextData(fixturesDir: string): Promise<ContextData> {
  const raw = await Promise.all(CONTEXT_FILES.map((parts) => readFile(join(fixturesDir, ...parts))));
  const hash = createHash("sha256");
  for (const bytes of raw) hash.update(bytes);
  const json = (bytes: Buffer, gzip: boolean) => JSON.parse((gzip ? gunzipSync(bytes) : bytes).toString("utf8"));
  const [cities, marine, countries, plates, history] = raw.map((bytes, i) => json(bytes, CONTEXT_FILES[i]![1].endsWith(".gz")));
  return {
    cities: indexCities((cities as { cities: City[] }).cities),
    marine: marineAreas(marine),
    countries: (countries as { countries: Country[] }).countries,
    plates: indexPlates(plates),
    history: indexHistory(history),
    version: hash.digest("hex").slice(0, 12),
  };
}

export const RUNTIME = `Node ${process.version}, ICU ${process.versions.icu}, tz ${process.versions.tz}`;

export interface Made {
  methods: MethodVersions;
  data: string;
  runtime: string;
  momentRevision: number;
}

export type StoredDescription = MomentDescription & { made: Made };

export function describeWith(data: ContextData, moment: Moment, events: readonly SeismicEvent[], countFloor: number): StoredDescription {
  const description = describeMoment(moment, events, { cities: data.cities, marine: data.marine, countries: data.countries, plates: data.plates, history: data.history, countFloor });
  return { ...description, made: { methods: METHODS, data: data.version, runtime: RUNTIME, momentRevision: moment.revision } };
}

export const isCurrent = (data: ContextData, moment: Moment, description: StoredDescription | null) =>
  description !== null &&
  description.made.data === data.version &&
  description.made.runtime === RUNTIME &&
  description.made.momentRevision === moment.revision &&
  canonical(description.made.methods) === canonical(METHODS);

export interface MomentPage {
  moment: Moment;
  inFeed: boolean;
  description: StoredDescription;
  events: Pick<SeismicEvent, "id" | "time" | "position" | "depthKm" | "magnitude" | "sources">[];
}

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
  timeZone: string;
}

export const summarize = (moment: Moment, description: MomentDescription, inFeed: boolean, archive: boolean): MomentSummary => ({
  id: moment.id,
  kind: moment.kind,
  stage: moment.stage,
  score: moment.score,
  inFeed,
  archive,
  time: moment.anchor.time,
  position: moment.anchor.position,
  magnitude: moment.anchor.magnitude,
  title: description.title,
  place: description.place,
  lede: description.lede,
  timeZone: description.timeZone,
});

export const pageEvents = (events: readonly SeismicEvent[]): MomentPage["events"] => events.map(({ id, time, position, depthKm, magnitude, sources }) => ({ id, time, position, depthKm, magnitude, sources }));

export function detectIn(observations: readonly QuakeObservation[], data: ContextData, now: number) {
  const result = detect(observations, { history: data.history, cities: data.cities, now });
  return { events: result.events.length, moments: result.moments, withheld: result.withheld, retired: [] as Moment[], feed: selectForFeed(result.moments) };
}

export interface DetectionPlan {
  events: number;
  moments: Moment[];
  withheld: Moment[];
  retired: Moment[];
  feed: Set<string>;
  rows: StoredMoment[];
}

export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === "object" && !Array.isArray(inner) ? Object.fromEntries(Object.entries(inner as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : inner,
  );

const unique = (observations: readonly QuakeObservation[]) => [...new Map(observations.map((observation) => [observationKey(observation), observation])).values()];

export async function planDetection(db: Db, data: ContextData, now: number): Promise<DetectionPlan> {
  const since = now - LIFECYCLE.windowDays * DAY;
  const [stored, allIds] = await Promise.all([loadMoments(db, since - 30 * DAY), loadMomentIds(db)]);
  const frozen = stored.filter((row) => isFrozen(row.moment, now));
  const active = stored.filter((row) => !isFrozen(row.moment, now));
  const frozenKeys = new Set(frozen.flatMap((row) => row.moment.observationKeys));
  const [windowed, carried, frozenObservations] = await Promise.all([
    loadObservations(db, since),
    loadObservationsByKeys(db, active.flatMap((row) => row.moment.observationKeys)),
    loadObservationsByKeys(db, [...frozenKeys]),
  ]);
  const observations = unique([...windowed, ...carried]).filter((observation) => !frozenKeys.has(observationKey(observation)));
  const knownMains = frozen.map(({ moment }) => ({ time: moment.anchor.time, magnitude: moment.anchor.magnitude, position: moment.anchor.position }));
  const result = detect(observations, { history: data.history, cities: data.cities, now, windowFrom: since, knownMains });
  const previous = active.map((row) => row.moment);
  const known = new Set(previous.map((moment) => moment.id));
  const reserved = new Set(allIds.filter((id) => !known.has(id)));
  const reconciled = reconcile(previous, result.moments, reserved);
  const guard = since + LIFECYCLE.guardDays * DAY;
  const live = reconciled.moments.filter((moment) => known.has(moment.id) || moment.openedAt >= guard);
  const frozenEvents = fuseObservations(frozenObservations);
  const refreshed = frozen.map((row) => ({ row, moment: refreshFrozen(row.moment, frozenEvents) }));
  const published = [...live, ...refreshed.map((entry) => entry.moment).filter((moment) => moment.stage !== "retired")];
  const feed = selectForFeed(published);
  const byId = new Map(stored.map((row) => [row.moment.id, row]));
  const rows: StoredMoment[] = [];
  const consider = (moment: Moment, events: readonly SeismicEvent[] | null, always: boolean) => {
    const before = byId.get(moment.id) ?? null;
    const inFeed = moment.stage !== "retired" && feed.has(moment.id);
    const fresh = events !== null && (always || !isCurrent(data, moment, before?.description ?? null));
    const description = fresh ? describeWith(data, moment, momentEvents(moment, events), CLUSTERING.countFloor) : (before?.description ?? null);
    if (before && before.inFeed === inFeed && canonical(before.moment) === canonical(moment) && canonical(before.description) === canonical(description)) return;
    rows.push({ moment, inFeed, description });
  };
  for (const moment of live) consider(moment, result.events, true);
  for (const { moment } of refreshed) consider(moment, moment.stage === "retired" ? null : frozenEvents, false);
  for (const moment of reconciled.retired) consider(moment, null, false);
  return { events: result.events.length, moments: published, withheld: result.withheld, retired: reconciled.retired, feed, rows };
}

export interface DetectionRun extends DetectionPlan {
  written: number;
}

export async function runDetection(db: Db, data: ContextData, now: number): Promise<DetectionRun> {
  const plan = await planDetection(db, data, now);
  const written = await transaction(db, (client) => saveMoments(client, plan.rows, now));
  return { ...plan, written };
}
