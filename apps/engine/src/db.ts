import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import { observationKey, type Catalog, type CatalogEntry, type Moment, type ObservationChange, type QuakeObservation } from "@atlas/domain";
import type { StoredDescription } from "./detection.ts";
import type { CaptureRecord } from "./recorder.ts";

export type Db = pg.Pool;
type Queryable = pg.Pool | pg.PoolClient;

export const READ_RETRY = { attempts: 4, baseMs: 500 };
const TRANSIENT_CODES = new Set(["57P01", "57P02", "57P03", "08000", "08001", "08003", "08006", "ECONNRESET", "ECONNREFUSED", "EPIPE"]);

export const isTransient = (error: unknown) => {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return TRANSIENT_CODES.has(code ?? "") || /Connection terminated|the database system is (starting up|in recovery mode|shutting down)/.test(message ?? "");
};

export function retryReads<T>(query: (...args: any[]) => Promise<T>, wait: (ms: number) => Promise<void>, onRetry: (error: unknown, attempt: number) => void = () => {}) {
  return async (...args: any[]): Promise<T> => {
    const text = typeof args[0] === "string" ? args[0] : (args[0] as { text?: string } | undefined)?.text;
    if (!/^\s*select\b/i.test(text ?? "")) return query(...args);
    for (let attempt = 1; ; attempt++) {
      try {
        return await query(...args);
      } catch (error) {
        if (attempt >= READ_RETRY.attempts || !isTransient(error)) throw error;
        onRetry(error, attempt);
        await wait(READ_RETRY.baseMs * attempt);
      }
    }
  };
}

export function connect(databaseUrl: string, log: (line: string) => void = console.error): Db {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 4, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000, statement_timeout: 300_000 });
  pool.on("error", (error) => log(`database connection lost: ${error.message}`));
  pool.query = retryReads(pool.query.bind(pool) as (...args: any[]) => Promise<any>, (ms) => new Promise((resolve) => setTimeout(resolve, ms)), (error, attempt) =>
    log(`database read failed (${(error as Error).message}), retry ${attempt}`),
  ) as typeof pool.query;
  return pool;
}

export interface Lock {
  release(): Promise<void>;
}

export async function holdLock(db: Db, name: string): Promise<Lock | null> {
  const client = await db.connect();
  try {
    const { rows } = await client.query<{ ok: boolean }>("select pg_try_advisory_lock(hashtext($1)) as ok", [`atlas:${name}`]);
    if (!rows[0]!.ok) {
      client.release();
      return null;
    }
  } catch (error) {
    client.release();
    throw error;
  }
  return {
    async release() {
      try {
        await client.query("select pg_advisory_unlock(hashtext($1))", [`atlas:${name}`]);
      } finally {
        client.release();
      }
    },
  };
}

export async function lastCaptureTime(db: Queryable): Promise<number | null> {
  const { rows } = await db.query<{ last: Date | null }>("select max(fetched_at) as last from capture");
  return rows[0]!.last?.getTime() ?? null;
}

export async function lastSuccessByEndpoint(db: Queryable): Promise<Map<string, number>> {
  const { rows } = await db.query<{ source: string; endpoint: string; last: Date }>("select source, endpoint, max(fetched_at) as last from capture where status = 200 group by source, endpoint");
  return new Map(rows.map((row) => [`${row.source}:${row.endpoint}`, row.last.getTime()]));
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

export async function storedCaptureLines(db: Queryable): Promise<unknown[][]> {
  const result = await db.query<{ source: string; endpoint: string; t: string; status: number; sha256: string }>(
    "select source, endpoint, (extract(epoch from fetched_at) * 1000)::bigint::text as t, status, sha256 from capture",
  );
  return result.rows.map((row) => [row.source, row.endpoint, Number(row.t), row.status, row.sha256]);
}

export async function storedRevisionLines(db: Queryable): Promise<unknown[][]> {
  const result = await db.query<{ source: string; source_id: string; revision: number; kind: string; t: string; fields: string[] }>(
    "select source, source_id, revision, kind, (extract(epoch from seen_at) * 1000)::bigint::text as t, fields from observation_revision",
  );
  return result.rows.map((row) => [`${row.source}:${row.source_id}`, row.revision, row.kind, Number(row.t), [...row.fields].sort()]);
}

export async function reset(db: Queryable): Promise<void> {
  await db.query("truncate observation_revision, observation, capture restart identity");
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

export interface StoredMoment {
  moment: Moment;
  inFeed: boolean;
  description: StoredDescription | null;
}

type MomentRow = { data: Moment; in_feed: boolean; description: StoredDescription | null };
const stored = (row: MomentRow): StoredMoment => ({ moment: row.data, inFeed: row.in_feed, description: row.description });

export async function loadMoment(db: Queryable, id: string): Promise<StoredMoment | null> {
  const result = await db.query<MomentRow>("select data, in_feed, description from moment where id = $1", [id]);
  return result.rows[0] ? stored(result.rows[0]) : null;
}

export async function loadMoments(db: Queryable, since: number): Promise<StoredMoment[]> {
  const result = await db.query<MomentRow>(
    "select data, in_feed, description from moment where updated_at >= to_timestamp($1::double precision / 1000) order by anchor_time, id",
    [since],
  );
  return result.rows.map(stored);
}

export async function lastSuccesses(db: Queryable): Promise<Map<string, number>> {
  const result = await db.query<{ source: string; endpoint: string; last: Date | null }>(
    "select source, endpoint, max(fetched_at) filter (where status = 200) as last from capture group by source, endpoint",
  );
  return new Map(result.rows.filter((row) => row.last !== null).map((row) => [`${row.source}:${row.endpoint}`, row.last!.getTime()]));
}

export async function lastCollection(db: Queryable): Promise<number | null> {
  const result = await db.query<{ last: Date | null }>("select max(fetched_at) as last from capture where status = 200 and endpoint in ('all_hour', 'last_hour')");
  return result.rows[0]?.last?.getTime() ?? null;
}

export async function loadMomentIds(db: Queryable): Promise<string[]> {
  const result = await db.query<{ id: string }>("select id from moment");
  return result.rows.map((row) => row.id);
}

export async function saveMoments(client: Queryable, rows: readonly StoredMoment[], detectedAt: number): Promise<number> {
  if (rows.length === 0) return 0;
  await client.query(
    `with incoming as (
       select r.row->'moment' as data, (r.row->>'inFeed')::boolean as in_feed, r.row->'description' as description from jsonb_array_elements($1::jsonb) as r(row)
     ), upserted as (
       insert into moment (id, kind, stage, score, in_feed, anchor_time, position, magnitude, opened_at, updated_at, revision, detected_at, data, description)
       select data->>'id', data->>'kind', data->>'stage', (data->>'score')::double precision, in_feed,
              to_timestamp((data->'anchor'->>'time')::double precision / 1000),
              st_setsrid(st_makepoint((data->'anchor'->'position'->>0)::double precision, (data->'anchor'->'position'->>1)::double precision), 4326)::geography,
              (data->'anchor'->>'magnitude')::double precision,
              to_timestamp((data->>'openedAt')::double precision / 1000),
              to_timestamp((data->>'updatedAt')::double precision / 1000),
              (data->>'revision')::integer,
              to_timestamp($2::double precision / 1000),
              data,
              case when jsonb_typeof(description) = 'object' then description else null end
       from incoming
       on conflict (id) do update set
         kind = excluded.kind, stage = excluded.stage, score = excluded.score, in_feed = excluded.in_feed, anchor_time = excluded.anchor_time,
         position = excluded.position, magnitude = excluded.magnitude, opened_at = excluded.opened_at, updated_at = excluded.updated_at,
         revision = excluded.revision, detected_at = excluded.detected_at, data = excluded.data, description = excluded.description
       returning id, revision, stage, data
     )
     insert into moment_revision (id, revision, recorded_at, stage, data)
     select id, revision, to_timestamp($2::double precision / 1000), stage, data from upserted
     on conflict (id, revision) do nothing`,
    [JSON.stringify(rows), detectedAt],
  );
  return rows.length;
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
