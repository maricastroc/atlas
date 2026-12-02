import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { transaction, type Db } from "./db.ts";
import { catalogPath, catalogTo } from "./history-catalog.ts";
import { ingestCapture } from "./pipeline.ts";
import { readCaptures } from "./recorder.ts";
import type { Bucket } from "./s3.ts";

export const BACKUP = {
  everyHours: 24,
  keepSnapshots: 14,
  stateFile: "backup-state.json",
  prefix: { captures: "captures/", moments: "moments/" },
  catalogKey: "catalog/history.json.gz",
};

export interface BackupState {
  files: Record<string, number>;
  catalogTo: number | null;
  lastRunAt: number | null;
}

export interface BackupSummary {
  uploaded: number;
  bytes: number;
  moments: number;
  revisions: number;
  snapshot: string;
  removedSnapshots: number;
  catalog: boolean;
}

export interface RestoreSummary {
  downloaded: number;
  captures: number;
  moments: number;
  revisions: number;
  snapshot: string | null;
  catalog: boolean;
}

const capturesRoot = (dataDir: string) => join(dataDir, "captures");
const statePath = (dataDir: string) => join(dataDir, BACKUP.stateFile);

async function writeAtomic(path: string, body: Uint8Array | string) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.part`, body);
  await rename(`${path}.part`, path);
}

export async function localCaptureFiles(dataDir: string): Promise<Map<string, number>> {
  const files = new Map<string, number>();
  const root = capturesRoot(dataDir);
  if (!existsSync(root)) return files;
  for (const day of (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) {
    for (const name of (await readdir(join(root, day))).sort()) {
      if (name.endsWith(".part")) continue;
      files.set(`${day}/${name}`, (await stat(join(root, day, name))).size);
    }
  }
  return files;
}

export function pendingFiles(local: ReadonlyMap<string, number>, uploaded: Readonly<Record<string, number>>): string[] {
  return [...local].filter(([path, size]) => uploaded[path] !== size).map(([path]) => path);
}

export function snapshotName(now: number): string {
  return `${BACKUP.prefix.moments}${new Date(now).toISOString().slice(0, 16).replace(":", "")}.json.gz`;
}

export function snapshotsToRemove(keys: readonly string[], keep = BACKUP.keepSnapshots): string[] {
  const sorted = keys.filter((key) => key.startsWith(BACKUP.prefix.moments)).sort();
  return sorted.slice(0, Math.max(0, sorted.length - keep));
}

export function latestSnapshot(keys: readonly string[]): string | null {
  return keys.filter((key) => key.startsWith(BACKUP.prefix.moments)).sort().at(-1) ?? null;
}

export async function readBackupState(dataDir: string, bucket: Bucket): Promise<BackupState> {
  try {
    return JSON.parse(await readFile(statePath(dataDir), "utf8")) as BackupState;
  } catch {
    const files: Record<string, number> = {};
    for (const object of await bucket.list(BACKUP.prefix.captures)) files[object.key.slice(BACKUP.prefix.captures.length)] = object.size;
    return { files, catalogTo: null, lastRunAt: null };
  }
}

export async function backupDue(dataDir: string, now: number): Promise<boolean> {
  try {
    const state = JSON.parse(await readFile(statePath(dataDir), "utf8")) as BackupState;
    return state.lastRunAt === null || now - state.lastRunAt >= BACKUP.everyHours * 3_600_000;
  } catch {
    return true;
  }
}

export async function backup(options: { db: Db; bucket: Bucket; dataDir: string; catalogDir: string; now: number }): Promise<BackupSummary> {
  const { db, bucket, dataDir, catalogDir, now } = options;
  const state = await readBackupState(dataDir, bucket);
  let uploaded = 0;
  let bytes = 0;
  for (const path of pendingFiles(await localCaptureFiles(dataDir), state.files)) {
    const body = await readFile(join(capturesRoot(dataDir), path));
    await bucket.put(`${BACKUP.prefix.captures}${path}`, body, path.endsWith(".jsonl") ? "application/x-ndjson" : "application/gzip");
    state.files[path] = body.length;
    uploaded++;
    bytes += body.length;
  }
  const moments = (await db.query<{ rows: unknown[] }>("select coalesce(jsonb_agg(to_jsonb(m) order by m.id), '[]'::jsonb) as rows from moment m")).rows[0]!.rows;
  const revisions = (await db.query<{ rows: unknown[] }>("select coalesce(jsonb_agg(to_jsonb(r) order by r.id, r.revision), '[]'::jsonb) as rows from moment_revision r")).rows[0]!.rows;
  const snapshot = snapshotName(now);
  await bucket.put(snapshot, gzipSync(JSON.stringify({ format: 1, createdAt: new Date(now).toISOString(), moments, revisions })), "application/gzip");
  const old = snapshotsToRemove((await bucket.list(BACKUP.prefix.moments)).map((object) => object.key));
  for (const key of old) await bucket.remove(key);
  const currentCatalog = await catalogTo(catalogDir);
  const catalog = currentCatalog !== null && currentCatalog !== state.catalogTo;
  if (catalog) {
    await bucket.put(BACKUP.catalogKey, await readFile(catalogPath(catalogDir)), "application/gzip");
    state.catalogTo = currentCatalog;
  }
  state.lastRunAt = now;
  await writeAtomic(statePath(dataDir), JSON.stringify(state));
  return { uploaded, bytes, moments: moments.length, revisions: revisions.length, snapshot, removedSnapshots: old.length, catalog };
}

export async function restore(options: { db: Db; bucket: Bucket; dataDir: string; catalogDir: string; snapshot: string; log: (line: string) => void }): Promise<RestoreSummary> {
  const { db, bucket, dataDir, catalogDir, log } = options;
  const used = await db.query<{ found: boolean }>("select exists (select 1 from observation) or exists (select 1 from moment) as found");
  if (used.rows[0]!.found) throw new Error("restore needs an empty database: it found observations or moments");

  const local = await localCaptureFiles(dataDir);
  let downloaded = 0;
  for (const object of await bucket.list(BACKUP.prefix.captures)) {
    const path = object.key.slice(BACKUP.prefix.captures.length);
    if (local.get(path) === object.size) continue;
    const body = await bucket.get(object.key);
    if (!body) throw new Error(`missing ${object.key}`);
    await writeAtomic(join(capturesRoot(dataDir), path), body);
    downloaded++;
  }
  log(`restore    ${downloaded} capture files downloaded`);

  const remoteCatalog = await bucket.get(BACKUP.catalogKey);
  let catalog = false;
  if (remoteCatalog) {
    const remoteTo = Date.parse((JSON.parse(gunzipSync(remoteCatalog).toString("utf8")) as { to: string }).to);
    const localTo = await catalogTo(catalogDir);
    if (localTo === null || remoteTo > localTo) {
      await writeAtomic(catalogPath(catalogDir), remoteCatalog);
      catalog = true;
    }
  }

  let captures = 0;
  for await (const { capture, record } of readCaptures(dataDir)) {
    await ingestCapture(db, capture, record);
    captures++;
  }
  log(`restore    ${captures} captures applied to the database`);

  const keys = (await bucket.list(BACKUP.prefix.moments)).map((object) => object.key);
  const chosen = options.snapshot === "latest" ? latestSnapshot(keys) : keys.includes(options.snapshot) ? options.snapshot : null;
  if (options.snapshot !== "latest" && !chosen) throw new Error(`snapshot ${options.snapshot} not found`);
  let moments = 0;
  let revisions = 0;
  if (chosen) {
    const body = await bucket.get(chosen);
    if (!body) throw new Error(`missing ${chosen}`);
    const saved = JSON.parse(gunzipSync(body).toString("utf8")) as { format: number; moments: unknown[]; revisions: unknown[] };
    if (saved.format !== 1) throw new Error(`unknown snapshot format ${saved.format}`);
    await transaction(db, async (client) => {
      await client.query("insert into moment select * from jsonb_populate_recordset(null::moment, $1::jsonb)", [JSON.stringify(saved.moments)]);
      await client.query("insert into moment_revision select * from jsonb_populate_recordset(null::moment_revision, $1::jsonb)", [JSON.stringify(saved.revisions)]);
    });
    moments = saved.moments.length;
    revisions = saved.revisions.length;
  }
  log(`restore    ${moments} moments and ${revisions} revisions from ${chosen ?? "no snapshot"}`);

  const files: Record<string, number> = {};
  for (const [path, size] of await localCaptureFiles(dataDir)) files[path] = size;
  await writeAtomic(statePath(dataDir), JSON.stringify({ files, catalogTo: await catalogTo(catalogDir), lastRunAt: null } satisfies BackupState));
  return { downloaded, captures, moments, revisions, snapshot: chosen, catalog };
}
