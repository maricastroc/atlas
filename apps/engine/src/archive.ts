import { detect, selectForFeed, type HistoryCatalog, type Moment, type QuakeObservation, type SeismicEvent } from "@atlas/domain";
import { transaction, type Db } from "./db.ts";
import type { ContextData } from "./detection.ts";

export type CompactEvent = [time: number, lon: number, lat: number, magnitude: number];

export interface ArchiveRecord {
  moment: Moment;
  members: CompactEvent[];
}

export const archiveId = (moment: Moment) => `a-${new Date(moment.anchor.time).toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;

export function historyObservations(history: HistoryCatalog): QuakeObservation[] {
  const observations: QuakeObservation[] = [];
  for (let i = 0; i < history.time.length; i++) {
    const time = history.time[i]!;
    observations.push({
      source: "usgs",
      sourceId: `h${i}`,
      time,
      position: [history.lon[i]!, history.lat[i]!],
      depthKm: null,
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

export function buildArchive(data: ContextData): { records: ArchiveRecord[]; feed: Set<string> } {
  const { events, moments } = detect(historyObservations(data.history), { grid: data.grid, cities: data.cities, now: data.history.to });
  const selected = selectForFeed(moments);
  const byKey = new Map<string, SeismicEvent>();
  for (const event of events) for (const member of event.members) byKey.set(member, event);
  const feed = new Set<string>();
  const used = new Set<string>();
  const records = moments.map((moment) => {
    const members = [...new Set(moment.observationKeys.map((key) => byKey.get(key)!))]
      .sort((a, b) => a.time - b.time)
      .map((event): CompactEvent => [event.time, event.position[0], event.position[1], event.magnitude]);
    let id = archiveId(moment);
    for (let n = 2; used.has(id); n++) id = `${archiveId(moment)}-${n}`;
    used.add(id);
    if (selected.has(moment.id)) feed.add(id);
    return { moment: { ...moment, id, anchor: { ...moment.anchor, eventId: id }, observationKeys: [] }, members };
  });
  return { records, feed };
}

export function archiveEvents(record: ArchiveRecord): SeismicEvent[] {
  let anchored = false;
  return record.members.map(([time, lon, lat, magnitude], index) => {
    const isAnchor = !anchored && Math.abs(time - record.moment.anchor.time) < 1000 && magnitude === record.moment.anchor.magnitude;
    if (isAnchor) anchored = true;
    const id = isAnchor ? record.moment.id : `${record.moment.id}:${index}`;
    return { id, time, position: [lon, lat], depthKm: null, magnitude, magnitudeType: null, place: null, review: "reviewed", sources: ["usgs"], members: [id], feltReports: null, tsunamiFlag: null };
  });
}

export async function saveArchive(db: Db, records: readonly ArchiveRecord[], feed: ReadonlySet<string>): Promise<number> {
  return transaction(db, async (client) => {
    await client.query("truncate archive_moment");
    for (let i = 0; i < records.length; i += 1000) {
      const rows = records.slice(i, i + 1000).map((record) => ({ record, in_feed: feed.has(record.moment.id) }));
      await client.query(
        `insert into archive_moment (id, kind, score, in_feed, anchor_time, position, magnitude, data)
         select r.row->'record'->'moment'->>'id', r.row->'record'->'moment'->>'kind', (r.row->'record'->'moment'->>'score')::double precision, (r.row->>'in_feed')::boolean,
                to_timestamp((r.row->'record'->'moment'->'anchor'->>'time')::double precision / 1000),
                st_setsrid(st_makepoint((r.row->'record'->'moment'->'anchor'->'position'->>0)::double precision, (r.row->'record'->'moment'->'anchor'->'position'->>1)::double precision), 4326)::geography,
                (r.row->'record'->'moment'->'anchor'->>'magnitude')::double precision,
                r.row->'record'
         from jsonb_array_elements($1::jsonb) as r(row)`,
        [JSON.stringify(rows)],
      );
    }
    return records.length;
  });
}

export interface ArchivePoint {
  id: string;
  kind: Moment["kind"];
  time: number;
  lon: number;
  lat: number;
  magnitude: number;
  score: number;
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
  | ({ mode: "place"; lon: number; lat: number; radiusKm: number } & ArchiveFilter);

export async function archiveList(db: Db, query: ArchiveQuery): Promise<ArchiveRecord[]> {
  const kind = query.kind ? ` and kind = '${query.kind === "notable" ? "notable" : query.kind === "sequence" ? "sequence" : "swarm"}'` : "";
  const base = `select data from archive_moment where magnitude >= $1${kind}`;
  const order = "order by magnitude desc, score desc limit $2";
  const result =
    query.mode === "top"
      ? await db.query<{ data: ArchiveRecord }>(`${base} ${order}`, [query.minMagnitude, query.limit])
      : query.mode === "year"
        ? await db.query<{ data: ArchiveRecord }>(`${base} and extract(year from anchor_time at time zone 'UTC') = $3 ${order}`, [query.minMagnitude, query.limit, query.year])
        : query.mode === "day"
          ? await db.query<{ data: ArchiveRecord }>(
              `${base} and extract(month from anchor_time at time zone 'UTC') = $3 and extract(day from anchor_time at time zone 'UTC') = $4 ${order}`,
              [query.minMagnitude, query.limit, query.month, query.day],
            )
          : await db.query<{ data: ArchiveRecord }>(
              `${base} and st_dwithin(position, st_setsrid(st_makepoint($3, $4), 4326)::geography, $5) ${order}`,
              [query.minMagnitude, query.limit, query.lon, query.lat, query.radiusKm * 1000],
            );
  return result.rows.map((row) => row.data);
}

export async function archiveRecord(db: Db, id: string): Promise<ArchiveRecord | null> {
  const result = await db.query<{ data: ArchiveRecord }>("select data from archive_moment where id = $1", [id]);
  return result.rows[0]?.data ?? null;
}
