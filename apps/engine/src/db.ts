import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import { observationKey, type Catalog, type CatalogEntry, type Moment, type ObservationChange, type QuakeObservation } from "@atlas/domain";
import type { CaptureRecord } from "./recorder.ts";

export type Db = pg.Pool;
type Queryable = pg.Pool | pg.PoolClient;

export function connect(databaseUrl: string): Db {
  return new pg.Pool({ connectionString: databaseUrl, max: 4 });
}

export async function migrate(db: Db, directory: string): Promise<string[]> {
  await db.query("create table if not exists schema_migration (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await db.query<{ name: string }>("select name from schema_migration")).rows.map((row) => row.name));
  const files = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const name of files) {
    if (done.has(name)) continue;
    const client = await db.connect();
    try {
      await client.query("begin");
      await client.query(await readFile(join(directory, name), "utf8"));
      await client.query("insert into schema_migration (name) values ($1)", [name]);
      await client.query("commit");
      applied.push(name);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  return applied;
}

export async function transaction<T>(db: Db, work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function insertCapture(client: Queryable, record: CaptureRecord): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into capture (source, endpoint, fetched_at, status, bytes, sha256, path)
     values ($1, $2, to_timestamp($3::double precision / 1000), $4, $5, $6, $7) returning id`,
    [record.source, record.endpoint, record.fetchedAt, record.status, record.bytes, record.sha256, record.file],
  );
  return result.rows[0]!.id;
}

export async function finishCapture(client: Queryable, id: string, observations: number, changes: number): Promise<void> {
  await client.query("update capture set observations = $2, changes = $3 where id = $1", [id, observations, changes]);
}

export async function loadEntries(client: Queryable, observations: readonly QuakeObservation[]): Promise<Map<string, CatalogEntry>> {
  const keys = observations.map((observation) => ({ source: observation.source, source_id: observation.sourceId }));
  const result = await client.query<{ entry: CatalogEntry }>(
    `select o.entry from observation o
     join jsonb_to_recordset($1::jsonb) as k(source text, source_id text) on k.source = o.source and k.source_id = o.source_id`,
    [JSON.stringify(keys)],
  );
  return new Map(result.rows.map((row) => [observationKey(row.entry.observation), row.entry]));
}

export async function saveEntries(client: Queryable, entries: readonly CatalogEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await client.query(
    `insert into observation (source, source_id, revision, event_time, position, depth_km, magnitude, earthquake, review, first_seen_at, last_seen_at, entry)
     select e.entry->'observation'->>'source',
            e.entry->'observation'->>'sourceId',
            (e.entry->>'revision')::integer,
            to_timestamp((e.entry->'observation'->>'time')::double precision / 1000),
            st_setsrid(st_makepoint((e.entry->'observation'->'position'->>0)::double precision, (e.entry->'observation'->'position'->>1)::double precision), 4326)::geography,
            (e.entry->'observation'->>'depthKm')::double precision,
            (e.entry->'observation'->>'magnitude')::double precision,
            (e.entry->'observation'->>'earthquake')::boolean,
            e.entry->'observation'->>'review',
            to_timestamp((e.entry->>'firstSeenAt')::double precision / 1000),
            to_timestamp((e.entry->>'lastSeenAt')::double precision / 1000),
            e.entry
     from jsonb_array_elements($1::jsonb) as e(entry)
     on conflict (source, source_id) do update set
       revision = excluded.revision,
       event_time = excluded.event_time,
       position = excluded.position,
       depth_km = excluded.depth_km,
       magnitude = excluded.magnitude,
       earthquake = excluded.earthquake,
       review = excluded.review,
       last_seen_at = excluded.last_seen_at,
       entry = excluded.entry`,
    [JSON.stringify(entries)],
  );
}

export async function saveChanges(client: Queryable, captureId: string, changes: readonly ObservationChange[]): Promise<void> {
  if (changes.length === 0) return;
  await client.query(
    `insert into observation_revision (source, source_id, revision, kind, seen_at, capture_id, fields, observation)
     select c.change->'observation'->>'source',
            c.change->'observation'->>'sourceId',
            (c.change->>'revision')::integer,
            c.change->>'kind',
            to_timestamp((c.change->>'seenAt')::double precision / 1000),
            $2::bigint,
            array(select jsonb_array_elements_text(c.change->'fields')),
            c.change->'observation'
     from jsonb_array_elements($1::jsonb) as c(change)`,
    [JSON.stringify(changes), captureId],
  );
}

export async function loadCatalog(db: Queryable): Promise<Catalog> {
  const result = await db.query<{ entry: CatalogEntry }>("select entry from observation");
  return new Map(result.rows.map((row) => [observationKey(row.entry.observation), row.entry]));
}

export async function reset(db: Queryable): Promise<void> {
  await db.query("truncate moment_revision, moment, observation_revision, observation, capture restart identity");
}

export async function loadObservations(db: Queryable, since: number): Promise<QuakeObservation[]> {
  const result = await db.query<{ observation: QuakeObservation }>(
    "select entry->'observation' as observation from observation where event_time >= to_timestamp($1::double precision / 1000)",
    [since],
  );
  return result.rows.map((row) => row.observation);
}

export async function loadObservationsByKeys(db: Queryable, keys: readonly string[]): Promise<QuakeObservation[]> {
  if (keys.length === 0) return [];
  const pairs = keys.map((key) => {
    const at = key.indexOf(":");
    return { source: key.slice(0, at), source_id: key.slice(at + 1) };
  });
  const result = await db.query<{ observation: QuakeObservation }>(
    `select o.entry->'observation' as observation from observation o
     join jsonb_to_recordset($1::jsonb) as k(source text, source_id text) on k.source = o.source and k.source_id = o.source_id`,
    [JSON.stringify(pairs)],
  );
  return result.rows.map((row) => row.observation);
}

export async function loadMoment(db: Queryable, id: string): Promise<{ moment: Moment; inFeed: boolean } | null> {
  const result = await db.query<{ data: Moment; in_feed: boolean }>("select data, in_feed from moment where id = $1", [id]);
  const row = result.rows[0];
  return row ? { moment: row.data, inFeed: row.in_feed } : null;
}

export async function loadMoments(db: Queryable, since: number): Promise<{ moment: Moment; inFeed: boolean }[]> {
  const result = await db.query<{ data: Moment; in_feed: boolean }>(
    "select data, in_feed from moment where updated_at >= to_timestamp($1::double precision / 1000) order by anchor_time",
    [since],
  );
  return result.rows.map((row) => ({ moment: row.data, inFeed: row.in_feed }));
}

export async function saveMoments(client: Queryable, moments: readonly Moment[], feed: ReadonlySet<string>, detectedAt: number): Promise<number> {
  if (moments.length === 0) return 0;
  const rows = moments.map((moment) => ({ moment, in_feed: feed.has(moment.id) }));
  const written = await client.query(
    `with incoming as (
       select r.row->'moment' as data, (r.row->>'in_feed')::boolean as in_feed from jsonb_array_elements($1::jsonb) as r(row)
     ), upserted as (
       insert into moment (id, kind, stage, score, in_feed, anchor_time, position, magnitude, opened_at, updated_at, revision, detected_at, data)
       select data->>'id', data->>'kind', data->>'stage', (data->>'score')::double precision, in_feed,
              to_timestamp((data->'anchor'->>'time')::double precision / 1000),
              st_setsrid(st_makepoint((data->'anchor'->'position'->>0)::double precision, (data->'anchor'->'position'->>1)::double precision), 4326)::geography,
              (data->'anchor'->>'magnitude')::double precision,
              to_timestamp((data->>'openedAt')::double precision / 1000),
              to_timestamp((data->>'updatedAt')::double precision / 1000),
              (data->>'revision')::integer,
              to_timestamp($2::double precision / 1000),
              data
       from incoming
       on conflict (id) do update set
         kind = excluded.kind, stage = excluded.stage, score = excluded.score, in_feed = excluded.in_feed, anchor_time = excluded.anchor_time,
         position = excluded.position, magnitude = excluded.magnitude, opened_at = excluded.opened_at, updated_at = excluded.updated_at,
         revision = excluded.revision, data = excluded.data
       returning id, revision, stage, data
     )
     insert into moment_revision (id, revision, recorded_at, stage, data)
     select id, revision, to_timestamp($2::double precision / 1000), stage, data from upserted
     on conflict (id, revision) do nothing`,
    [JSON.stringify(rows), detectedAt],
  );
  return written.rowCount ?? 0;
}

export interface Status {
  moments: number;
  observations: number;
  revisions: number;
  captures: number;
  endpoints: { source: string; endpoint: string; lastFetchedAt: string; lastStatus: number; captures: number }[];
  bySource: { source: string; observations: number; latestEvent: string | null }[];
}

export async function readStatus(db: Queryable): Promise<Status> {
  const [moments, observations, revisions, captures, endpoints, bySource] = await Promise.all([
    db.query<{ n: string }>("select count(*) as n from moment"),
    db.query<{ n: string }>("select count(*) as n from observation"),
    db.query<{ n: string }>("select count(*) as n from observation_revision where kind = 'revised'"),
    db.query<{ n: string }>("select count(*) as n from capture"),
    db.query<{ source: string; endpoint: string; last: Date; status: number; n: string }>(
      `select source, endpoint, max(fetched_at) as last, (array_agg(status order by fetched_at desc))[1] as status, count(*) as n
       from capture group by source, endpoint order by source, endpoint`,
    ),
    db.query<{ source: string; n: string; latest: Date | null }>("select source, count(*) as n, max(event_time) as latest from observation group by source order by source"),
  ]);
  return {
    moments: Number(moments.rows[0]!.n),
    observations: Number(observations.rows[0]!.n),
    revisions: Number(revisions.rows[0]!.n),
    captures: Number(captures.rows[0]!.n),
    endpoints: endpoints.rows.map((row) => ({ source: row.source, endpoint: row.endpoint, lastFetchedAt: row.last.toISOString(), lastStatus: row.status, captures: Number(row.n) })),
    bySource: bySource.rows.map((row) => ({ source: row.source, observations: Number(row.n), latestEvent: row.latest?.toISOString() ?? null })),
  };
}

export async function recentObservations(db: Queryable, hours: number, minMagnitude: number, limit: number): Promise<CatalogEntry[]> {
  const result = await db.query<{ entry: CatalogEntry }>(
    `select entry from observation
     where event_time >= now() - make_interval(hours => $1) and magnitude >= $2 and earthquake
     order by event_time desc limit $3`,
    [hours, minMagnitude, limit],
  );
  return result.rows.map((row) => row.entry);
}
