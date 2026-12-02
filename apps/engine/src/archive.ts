import { CLUSTERING, detect, METHODS, selectForFeed, type ArchivePoint, type HistoryCatalog, type Moment, type QuakeObservation, type SeismicEvent } from "@atlas/domain";
import { transaction, type Db } from "./db.ts";
import { describeWith, type ContextData, type StoredDescription } from "./detection.ts";
import { codesByName, regionCountry } from "./places.ts";

export type CompactEvent = [time: number, lon: number, lat: number, magnitude: number, depthKm?: number | null];

export interface ArchiveRecord {
  moment: Moment;
  members: CompactEvent[];
}

export interface DescribedArchiveRecord extends ArchiveRecord {
  description: StoredDescription;
}

const minute = (moment: Moment) => `a-${new Date(moment.anchor.time).toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
const degrees = (value: number, positive: string, negative: string) => `${Math.abs(Math.round(value))}${value >= 0 ? positive : negative}`;

export function archiveIds(moments: readonly Moment[]): Map<Moment, string> {
  const byMinute = new Map<string, Moment[]>();
  for (const moment of moments) byMinute.set(minute(moment), [...(byMinute.get(minute(moment)) ?? []), moment]);
  const ids = new Map<Moment, string>();
  for (const [base, list] of byMinute) {
    if (list.length === 1) {
      ids.set(list[0]!, base);
      continue;
    }
    const placed = (moment: Moment) => `${base}-${degrees(moment.anchor.position[1], "n", "s")}${degrees(moment.anchor.position[0], "e", "w")}`;
    const counts = new Map<string, number>();
    for (const moment of list) counts.set(placed(moment), (counts.get(placed(moment)) ?? 0) + 1);
    for (const moment of list) ids.set(moment, counts.get(placed(moment))! > 1 ? `${placed(moment)}-m${Math.round(moment.anchor.magnitude * 10)}` : placed(moment));
  }
  const holders = new Map<string, Moment[]>();
  for (const [moment, id] of ids) holders.set(id, [...(holders.get(id) ?? []), moment]);
  for (const [id, list] of holders) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.anchor.position[1] - b.anchor.position[1] || a.anchor.position[0] - b.anchor.position[0]);
    list.forEach((moment, index) => ids.set(moment, `${id}-${index + 1}`));
  }
  return ids;
}

export function historyObservations(history: HistoryCatalog, until: number): QuakeObservation[] {
  const observations: QuakeObservation[] = [];
  for (let i = 0; i < history.time.length; i++) {
    const time = history.time[i]!;
    if (time >= until) continue;
    observations.push({
      source: "usgs",
      sourceId: `h${i}`,
      time,
      position: [history.lon[i]!, history.lat[i]!],
      depthKm: Number.isNaN(history.depth[i]!) ? null : history.depth[i]!,
      magnitude: Math.round(history.magnitude[i]! * 10) / 10,
      magnitudeType: null,
      eventType: "earthquake",
      earthquake: true,
      place: null,
      agency: null,
      review: "reviewed",
      sourceUpdatedAt: time,
      url: null,
      feltReports: null,
      tsunamiFlag: null,
      alertLevel: null,
      significance: null,
      associatedIds: [],
    });
  }
  return observations;
}

export const archiveFloor = (history: HistoryCatalog, time: number) => Math.max(CLUSTERING.countFloor, time < history.allFrom ? 6.5 : 4.5);

export const archiveVersionOf = (data: Pick<ContextData, "version">) => `${data.version}:${Object.values(METHODS).join(".")}`;

export function buildArchive(data: ContextData, until: number): { records: DescribedArchiveRecord[]; feed: Set<string>; countries: Map<string, string>; version: string } {
  const end = Math.min(until, data.history.to);
  const { events, moments } = detect(historyObservations(data.history, end), { history: data.history, cities: data.cities, now: end });
  const selected = selectForFeed(moments);
  const byKey = new Map<string, SeismicEvent>();
  for (const event of events) for (const member of event.members) byKey.set(member, event);
  const ids = archiveIds(moments);
  const feed = new Set<string>();
  const records = moments.map((found) => {
    const members = [...new Set(found.observationKeys.map((key) => byKey.get(key)!))]
      .sort((a, b) => a.time - b.time)
      .map((event): CompactEvent => [event.time, event.position[0], event.position[1], event.magnitude, event.depthKm === null ? null : Math.round(event.depthKm * 10) / 10]);
    const id = ids.get(found)!;
    if (selected.has(found.id)) feed.add(id);
    const moment: Moment = { ...found, id, stage: "closed", anchor: { ...found.anchor, eventId: id }, observationKeys: [] };
    const record: ArchiveRecord = { moment, members };
    return { ...record, description: describeWith(data, moment, archiveEvents(record), archiveFloor(data.history, moment.anchor.time)) };
  });
  const byName = codesByName(data.countries);
  const countries = new Map<string, string>();
  for (const record of records) {
    const code = regionCountry(data.countries, byName, record.description.country, record.moment.anchor.position);
    if (code) countries.set(record.moment.id, code);
  }
  return { records, feed, countries, version: archiveVersionOf(data) };
}

export function archiveEvents(record: ArchiveRecord): SeismicEvent[] {
  let anchored = false;
  return record.members.map(([time, lon, lat, magnitude, depthKm = null], index) => {
    const isAnchor = !anchored && Math.abs(time - record.moment.anchor.time) < 1000 && magnitude === record.moment.anchor.magnitude;
    if (isAnchor) anchored = true;
    const id = isAnchor ? record.moment.id : `${record.moment.id}:${index}`;
    return { id, time, position: [lon, lat], depthKm, magnitude, magnitudeType: null, place: null, review: "reviewed", sources: ["usgs"], members: [id], feltReports: null, tsunamiFlag: null };
  });
}

export async function saveArchive(db: Db, built: { records: readonly DescribedArchiveRecord[]; feed: ReadonlySet<string>; countries?: ReadonlyMap<string, string>; version: string }, until: number): Promise<number> {
  return transaction(db, async (client) => {
    await client.query("truncate archive_moment");
    for (let i = 0; i < built.records.length; i += 1000) {
      const rows = built.records.slice(i, i + 1000).map(({ description, ...record }) => ({ record, description, in_feed: built.feed.has(record.moment.id), country_code: built.countries?.get(record.moment.id) ?? null }));
      await client.query(
        `insert into archive_moment (id, kind, score, in_feed, anchor_time, position, magnitude, data, description, country_code)
         select r.row->'record'->'moment'->>'id', r.row->'record'->'moment'->>'kind', (r.row->'record'->'moment'->>'score')::double precision, (r.row->>'in_feed')::boolean,
                to_timestamp((r.row->'record'->'moment'->'anchor'->>'time')::double precision / 1000),
                st_setsrid(st_makepoint((r.row->'record'->'moment'->'anchor'->'position'->>0)::double precision, (r.row->'record'->'moment'->'anchor'->'position'->>1)::double precision), 4326)::geography,
                (r.row->'record'->'moment'->'anchor'->>'magnitude')::double precision,
                r.row->'record',
                r.row->'description',
                r.row->>'country_code'
         from jsonb_array_elements($1::jsonb) as r(row)`,
        [JSON.stringify(rows)],
      );
    }
    await client.query(
      `insert into archive_build (id, built_at, version, until) values (1, now(), $1, to_timestamp($2::double precision / 1000))
       on conflict (id) do update set built_at = excluded.built_at, version = excluded.version, until = excluded.until`,
      [built.version, until],
    );
    return built.records.length;
  });
}

export async function builtArchiveVersion(db: Db): Promise<string | null> {
  const result = await db.query<{ version: string }>("select version from archive_build where id = 1");
  return result.rows[0]?.version ?? null;
}

export async function archiveVersion(db: Db): Promise<string | null> {
  const result = await db.query<{ version: string; built_at: Date }>("select version, built_at from archive_build where id = 1");
  const row = result.rows[0];
  return row ? `${row.version}:${row.built_at.getTime()}` : null;
}

export const LIVE_FEED = { days: 31 };

export const fromLiveFeed = (observation: { eventTime: number; firstSeenAt: number }) => observation.firstSeenAt - observation.eventTime <= LIVE_FEED.days * 86_400_000;

export async function liveStart(db: Db): Promise<number | null> {
  const result = await db.query<{ first: Date | null }>("select min(event_time) as first from observation where first_seen_at - event_time <= make_interval(days => $1)", [LIVE_FEED.days]);
  return result.rows[0]!.first?.getTime() ?? null;
}

export async function archivePoints(db: Db, minMagnitude: number): Promise<ArchivePoint[]> {
  const result = await db.query<{ id: string; kind: Moment["kind"]; t: string; lon: number; lat: number; magnitude: number; score: number }>(
    `select id, kind, (extract(epoch from anchor_time) * 1000)::bigint::text as t, st_x(position::geometry) as lon, st_y(position::geometry) as lat, magnitude, score
     from archive_moment where magnitude >= $1 order by anchor_time`,
    [minMagnitude],
  );
  return result.rows.map((row) => ({ id: row.id, kind: row.kind, time: Number(row.t), lon: row.lon, lat: row.lat, magnitude: row.magnitude, score: row.score }));
}

type ArchiveFilter = { minMagnitude: number; limit: number; kind?: Moment["kind"] | null };

export type ArchiveQuery =
  | ({ mode: "top" } & ArchiveFilter)
  | ({ mode: "year"; year: number } & ArchiveFilter)
  | ({ mode: "day"; month: number; day: number } & ArchiveFilter)
  | ({ mode: "place"; lon: number; lat: number; radiusKm: number; before?: number | null } & ArchiveFilter);

type ArchiveRow = { data: ArchiveRecord; description: StoredDescription | null };
const described = (rows: ArchiveRow[]): DescribedArchiveRecord[] => rows.filter((row) => row.description !== null).map((row) => ({ ...row.data, description: row.description! }));

export async function archiveList(db: Db, query: ArchiveQuery): Promise<DescribedArchiveRecord[]> {
  const kind = query.kind ? ` and kind = '${query.kind === "notable" ? "notable" : query.kind === "sequence" ? "sequence" : "swarm"}'` : "";
  const base = `select data, description from archive_moment where magnitude >= $1${kind}`;
  const order = "order by magnitude desc, score desc, id limit $2";
  const result =
    query.mode === "top"
      ? await db.query<ArchiveRow>(`${base} ${order}`, [query.minMagnitude, query.limit])
      : query.mode === "year"
        ? await db.query<ArchiveRow>(`${base} and extract(year from anchor_time at time zone 'UTC') = $3 ${order}`, [query.minMagnitude, query.limit, query.year])
        : query.mode === "day"
          ? await db.query<ArchiveRow>(
              `${base} and extract(month from anchor_time at time zone 'UTC') = $3 and extract(day from anchor_time at time zone 'UTC') = $4 ${order}`,
              [query.minMagnitude, query.limit, query.month, query.day],
            )
          : await db.query<ArchiveRow>(
              `${base} and st_dwithin(position, st_setsrid(st_makepoint($3, $4), 4326)::geography, $5) and anchor_time < $6 ${order}`,
              [query.minMagnitude, query.limit, query.lon, query.lat, query.radiusKm * 1000, new Date(query.before ?? 8.64e15)],
            );
  return described(result.rows);
}

export interface RegionFilter {
  countryCode?: string;
  ids?: readonly string[];
  minMagnitude: number;
  year: number | null;
  limit: number;
}

export async function archiveRegion(db: Db, filter: RegionFilter): Promise<DescribedArchiveRecord[]> {
  const params: unknown[] = [filter.minMagnitude, filter.limit];
  const where = ["magnitude >= $1"];
  const add = (value: unknown, clause: (slot: string) => string) => {
    params.push(value);
    where.push(clause(`$${params.length}`));
  };
  if (filter.countryCode !== undefined) add(filter.countryCode, (slot) => `country_code = ${slot}`);
  if (filter.ids !== undefined) add(filter.ids, (slot) => `id = any(${slot})`);
  if (filter.year !== null) add(filter.year, (slot) => `extract(year from anchor_time at time zone 'UTC') = ${slot}`);
  const result = await db.query<ArchiveRow>(`select data, description from archive_moment where ${where.join(" and ")} order by magnitude desc, score desc, id limit $2`, params);
  return described(result.rows);
}

export async function archiveCountryIds(db: Db, code: string): Promise<string[]> {
  const result = await db.query<{ id: string }>("select id from archive_moment where country_code = $1", [code]);
  return result.rows.map((row) => row.id);
}

export async function archiveCountryCounts(db: Db): Promise<Map<string, number>> {
  const result = await db.query<{ code: string; n: string }>("select country_code as code, count(*) as n from archive_moment where country_code is not null group by 1");
  return new Map(result.rows.map((row) => [row.code, Number(row.n)]));
}

export async function archiveRecord(db: Db, id: string): Promise<DescribedArchiveRecord | null> {
  const result = await db.query<ArchiveRow>("select data, description from archive_moment where id = $1", [id]);
  return described(result.rows)[0] ?? null;
}
