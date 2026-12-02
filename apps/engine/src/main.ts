import { spawn, type ChildProcess } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { normalizeEmsc, normalizeUsgs, type Capture } from "@atlas/domain";
import { archiveVersionOf, buildArchive, builtArchiveVersion, liveStart, saveArchive } from "./archive.ts";
import { backup, backupDue, restore } from "./backup.ts";
import { createCollector } from "./collect.ts";
import { config } from "./config.ts";
import { connect, holdLock, lastSuccesses, loadCatalog, migrate, readStatus, reset, storedCaptureLines, storedRevisionLines, type Db, type Lock } from "./db.ts";
import { collectionHealth } from "./health.ts";
import { catalogDue, catalogLate, catalogTo, CATALOG, seedCatalog, updateCatalog } from "./history-catalog.ts";
import { detectIn, loadContextData, planDetection, runDetection, type ContextData, type DetectionPlan } from "./detection.ts";
import { serve } from "./http.ts";
import { ingestCapture } from "./pipeline.ts";
import { createRecorder, readCaptures, recordedDays } from "./recorder.ts";
import { reviewReport } from "./report.ts";
import { bucketConfig, createBucket } from "./s3.ts";
import { digestLines, digestOf, replayRecorded } from "./replay.ts";

const [command = "help", ...rest] = process.argv.slice(2);
const flags = new Map(
  rest
    .filter((arg) => arg.startsWith("--"))
    .map((arg) => {
      const [key, ...value] = arg.slice(2).split("=");
      return [key!, value.join("=") || "true"] as const;
    }),
);
const log = (line: string) => console.log(`${new Date().toISOString().slice(11, 19)} ${line}`);
const range = { from: flags.get("from"), to: flags.get("to") };
const when = (time: number | null) => (time === null ? "nothing" : new Date(time).toISOString());
const WRITERS = new Set(["collect", "backfill", "rebuild", "detect", "restore"]);
const bucketSettings = bucketConfig();
const bucket = bucketSettings ? createBucket(bucketSettings) : null;
const SWITCHES = { inline: process.env.ATLAS_ARCHIVE_INLINE === "1", rebuild: process.env.ATLAS_ARCHIVE_REBUILD === "1", backups: process.env.ATLAS_BACKUP !== "off", restore: process.env.ATLAS_RESTORE ?? null };
let running: ChildProcess | null = null;

function runCommand(name: string): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: "inherit", env: process.env });
    running = child;
    child.once("exit", (code, signal) => {
      running = null;
      resolve(code ?? (signal ? 1 : 0));
    });
    child.once("error", (error) => {
      running = null;
      log(`${name} could not start: ${error.message}`);
      resolve(1);
    });
  });
}

async function writeReport(plan: Pick<DetectionPlan, "moments" | "feed" | "events" | "withheld" | "retired">, now: number, origin: string) {
  const text = reviewReport(plan.moments, plan.feed, { now, days: 30, events: plan.events, origin, withheld: plan.withheld, retired: plan.retired });
  if (flags.has("out")) await writeFile(flags.get("out")!, text);
  else process.stdout.write(text);
}

async function withLock(db: Db, name: string, work: () => Promise<number>): Promise<number> {
  const lock: Lock | null = await holdLock(db, name);
  if (!lock) {
    console.error(`another ${name === "writer" ? "command that writes to the database" : `${name} build`} is running. Stop it first.`);
    return 1;
  }
  try {
    return await work();
  } finally {
    await lock.release();
  }
}

const context = () => loadContextData(config.fixturesDir, config.catalogDir);
const address = `http://${config.host.includes(":") ? `[${config.host}]` : config.host}:${config.port}`;

async function rebuildArchive(db: Db, data: ContextData): Promise<void> {
  const started = performance.now();
  const until = (await liveStart(db)) ?? data.history.to;
  const saved = await saveArchive(db, buildArchive(data, until), until);
  log(`archive    ${saved} moments until ${new Date(Math.min(until, data.history.to)).toISOString().slice(0, 10)}, in ${((performance.now() - started) / 1000).toFixed(1)} s`);
}

async function refreshCatalog(db: Db): Promise<ContextData> {
  const to = new Date().toISOString().slice(0, 10);
  const result = await updateCatalog({ catalogDir: config.catalogDir, cacheDir: join(config.dataDir, "usgs-catalog"), userAgent: config.userAgent, to, refreshRecent: true, log });
  log(`catalog    ${result.events} quakes until ${result.to}, ${result.withoutDepth} without depth, ${result.downloaded} files downloaded`);
  const data = await context();
  await rebuildArchive(db, data);
  return data;
}

const BACKFILL_DAYS = 30;

async function backfill(db: Db): Promise<void> {
  const recorder = createRecorder(config.dataDir);
  const start = new Date(Date.now() - BACKFILL_DAYS * 86_400_000).toISOString().slice(0, 19);
  const jobs = [
    { source: "usgs" as const, endpoint: "all_month", url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson" },
    { source: "emsc" as const, endpoint: "last_month", url: `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&orderby=time&limit=20000&start=${start}` },
  ];
  for (const job of jobs) {
    const response = await fetch(job.url, { headers: { "user-agent": config.userAgent, accept: "application/json" }, signal: AbortSignal.timeout(180_000) });
    const body = response.status === 200 ? await response.text() : "";
    const fetchedAt = Date.now();
    const record = await recorder.record({ ...job, fetchedAt, status: response.status, body });
    const capture: Capture = { source: job.source, endpoint: job.endpoint, fetchedAt, status: response.status, body };
    const summary = await ingestCapture(db, capture, record);
    log(`${job.source}:${job.endpoint} ${response.status} ${summary.observations} events, ${summary.created} new, ${summary.revised} revised`);
  }
}

async function hasObservations(db: Db): Promise<boolean> {
  const result = await db.query<{ found: boolean }>("select exists (select 1 from observation) as found");
  return result.rows[0]!.found;
}

async function main(): Promise<number> {
  if (command === "help") {
    console.log("commands: migrate | collect [--once] | serve | archive | catalog | backfill | detect | backup | restore [--snapshot=KEY] | report [--source=db|fixtures] [--out=FILE] | replay [--from=YYYY-MM-DD] [--to=YYYY-MM-DD] | verify | rebuild | status");
    return 0;
  }
  if (command === "replay") {
    const result = await replayRecorded(config.dataDir, range);
    console.log(`captures   ${result.captures} (${result.unreadable} unreadable), from ${when(result.first)} to ${when(result.last)}`);
    console.log(`events     ${result.observations} (${result.created} new, ${result.revised} revisions)`);
    console.log(`digest     ${result.digest}`);
    return 0;
  }
  if (command === "report" && flags.get("source") === "fixtures") {
    const packed = async (path: string) => gunzipSync(await readFile(join(config.fixturesDir, "month", path))).toString("utf8");
    const observations = [...normalizeUsgs(await packed("usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(await packed("emsc-2026-11-30.json.gz")).observations];
    const now = Date.parse("2026-11-30T12:00:00Z");
    await writeReport(detectIn(observations, await loadContextData(config.fixturesDir), now), now, "30 dias de USGS e EMSC salvos em `fixtures/month`");
    return 0;
  }
  const seeded = await seedCatalog(config.fixturesDir, config.catalogDir);
  if (seeded === "copied") log(`catalog    copied from the repository into ${config.catalogDir}`);
  const db = connect(config.databaseUrl, log);
  try {
    if (command === "migrate") {
      const applied = await migrate(db, config.migrationsDir);
      console.log(applied.length ? `applied ${applied.join(", ")}` : "nothing to apply");
      return 0;
    }
    if (command === "status") {
      const status = await readStatus(db);
      console.log(`moments    ${status.moments}`);
      console.log(`events     ${status.observations} (${status.revisions} revisions)`);
      for (const source of status.bySource) console.log(`  ${source.source.padEnd(6)} ${String(source.observations).padStart(6)} events, latest at ${source.latestEvent ?? "none"}`);
      console.log(`captures   ${status.captures}, recorded days: ${(await recordedDays(config.dataDir)).join(", ") || "none"}`);
      for (const endpoint of status.endpoints) console.log(`  ${`${endpoint.source}:${endpoint.endpoint}`.padEnd(16)} ${String(endpoint.captures).padStart(6)} captures, last ${endpoint.lastStatus} at ${endpoint.lastFetchedAt}`);
      const health = collectionHealth(await lastSuccesses(db), Date.now());
      const late = health.endpoints.filter((endpoint) => endpoint.late);
      const catalogEnd = await catalogTo(config.catalogDir);
      const catalogDays = catalogEnd === null ? null : Math.floor((Date.now() - catalogEnd) / 86_400_000);
      const catalogBehind = catalogEnd === null || catalogLate(catalogEnd, Date.now());
      if (catalogEnd !== null) console.log(`catalog    until ${new Date(catalogEnd).toISOString().slice(0, 10)}, ${catalogDays} days ago`);
      if (!late.length) console.log("collection up to date");
      else {
        console.log("COLLECTION LATE");
        for (const endpoint of late) {
          const age = endpoint.lastSuccess === null ? "never succeeded" : `last success ${Math.round((Date.now() - endpoint.lastSuccess) / 60_000)} min ago`;
          console.log(`  ${endpoint.endpoint.padEnd(16)} ${age}, late after ${Math.round(endpoint.lateAfterMs / 60_000)} min`);
        }
      }
      if (catalogBehind) console.log(`CATALOG LATE: the history catalog should be updated every ${CATALOG.refreshDays} days. Run pnpm engine catalog.`);
      return late.length || catalogBehind ? 1 : 0;
    }
    if (command === "report") {
      await migrate(db, config.migrationsDir);
      const now = Date.now();
      await writeReport(await planDetection(db, await context(), now), now, "banco local do motor, sem gravar nada");
      return 0;
    }
    if (command === "verify") {
      const [recorded, stored, captures, revisions] = await Promise.all([replayRecorded(config.dataDir), loadCatalog(db), storedCaptureLines(db), storedRevisionLines(db)]);
      const checks = [
        { name: "catalog", replay: recorded.digest, database: digestOf(stored), detail: `${recorded.observations} events in the captures, ${stored.size} in the database` },
        { name: "captures", replay: recorded.capturesDigest, database: digestLines(captures), detail: `${recorded.captures} recorded, ${captures.length} in the database` },
        { name: "revisions", replay: recorded.revisionsDigest, database: digestLines(revisions), detail: `${recorded.created + recorded.revised} in the captures, ${revisions.length} in the database` },
      ];
      for (const check of checks) console.log(`${check.name.padEnd(10)} ${check.replay === check.database ? "match   " : "MISMATCH"} ${check.detail}`);
      const ok = checks.every((check) => check.replay === check.database);
      console.log(ok ? "the database is exactly what the recorded captures produce" : "the database differs from the recorded captures. Run rebuild with the collector stopped.");
      return ok ? 0 : 1;
    }
    if (command === "backup") {
      if (!bucket) {
        console.error("no bucket configured: set BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY and ENDPOINT");
        return 1;
      }
      const result = await backup({ db, bucket, dataDir: config.dataDir, catalogDir: config.catalogDir, now: Date.now() });
      console.log(`backup     ${result.uploaded} capture files (${(result.bytes / 1e6).toFixed(1)} MB), ${result.moments} moments and ${result.revisions} revisions in ${result.snapshot}, ${result.removedSnapshots} old snapshots removed${result.catalog ? ", catalog uploaded" : ""}`);
      return 0;
    }
    if (command === "catalog") {
      await migrate(db, config.migrationsDir);
      return await withLock(db, "archive", async () => {
        await refreshCatalog(db);
        return 0;
      });
    }
    if (command === "archive") {
      await migrate(db, config.migrationsDir);
      return await withLock(db, "archive", async () => {
        const started = performance.now();
        const data = await context();
        const until = (await liveStart(db)) ?? data.history.to;
        const built = buildArchive(data, until);
        const saved = await saveArchive(db, built, until);
        const kinds = (kind: string) => built.records.filter((record) => record.moment.kind === kind).length;
        console.log(`archive    ${saved} moments until ${new Date(Math.min(until, data.history.to)).toISOString().slice(0, 10)}, in ${((performance.now() - started) / 1000).toFixed(1)} s`);
        console.log(`           ${kinds("notable")} notable, ${kinds("sequence")} sequences, ${built.feed.size} within the daily ceiling`);
        return 0;
      });
    }
    if (command === "serve") {
      await migrate(db, config.migrationsDir);
      const server = serve(db, config.port);
      log(`serving moments at ${address}/moments`);
      await new Promise<void>((resolve) => {
        process.once("SIGINT", resolve);
        process.once("SIGTERM", resolve);
      });
      await new Promise<void>((resolve) => server.close(() => resolve()));
      return 0;
    }
    if (!WRITERS.has(command)) {
      console.error(`unknown command: ${command}`);
      return 2;
    }
    await migrate(db, config.migrationsDir);
    return await withLock(db, "writer", async () => {
      if (command === "backfill") {
        await backfill(db);
        return 0;
      }
      if (command === "restore") {
        if (!bucket) {
          console.error("no bucket configured: set BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY and ENDPOINT");
          return 1;
        }
        const result = await restore({ db, bucket, dataDir: config.dataDir, catalogDir: config.catalogDir, snapshot: flags.get("snapshot") ?? "latest", log });
        console.log(`restored   ${result.captures} captures (${result.downloaded} downloaded), ${result.moments} moments, ${result.revisions} revisions${result.catalog ? ", newer catalog" : ""}. Run collect: detection reconciles the moments and the archive is rebuilt.`);
        return 0;
      }
      if (command === "detect") {
        const now = Date.now();
        const result = await runDetection(db, await context(), now);
        const kinds = (kind: string) => result.moments.filter((moment) => moment.kind === kind).length;
        console.log(`events     ${result.events} after joining the sources`);
        console.log(`moments    ${result.moments.length} (${kinds("notable")} notable, ${kinds("sequence")} sequences), ${result.feed.size} in the feed`);
        console.log(`held back  ${result.withheld.length} swarms, not published. Retired ${result.retired.length}.`);
        console.log(`stored     ${result.written} new or changed`);
        for (const moment of result.moments.filter((entry) => entry.anchor.time > now - 3 * 86_400_000)) {
          console.log(`  ${new Date(moment.anchor.time).toISOString().slice(5, 16)} ${moment.kind.padEnd(8)} M${moment.anchor.magnitude.toFixed(1)} ${moment.score.toFixed(2)} ${result.feed.has(moment.id) ? "feed" : "    "} ${moment.stage.padEnd(9)} ${moment.anchor.place ?? ""}`);
        }
        return 0;
      }
      if (command === "rebuild") {
        await reset(db);
        let count = 0;
        for await (const { capture, record } of readCaptures(config.dataDir)) {
          await ingestCapture(db, capture, record);
          count++;
        }
        console.log(`rebuilt the observations from ${count} recorded captures. Moments were kept, and the next detection reconciles them.`);
        return 0;
      }
      const collector = createCollector({ db, dataDir: config.dataDir, userAgent: config.userAgent, log });
      await collector.recover();
      if (flags.has("once")) {
        await collector.once();
        return 0;
      }
      let data = await context();
      const server = serve(db, config.port, undefined, () => Promise.resolve(data));
      log(`collecting into ${config.dataDir}, status at ${address}/status`);
      if (!(await hasObservations(db))) {
        if (SWITCHES.restore && bucket) {
          log(`empty database: restoring ${SWITCHES.restore} from the bucket`);
          await restore({ db, bucket, dataDir: config.dataDir, catalogDir: config.catalogDir, snapshot: SWITCHES.restore, log });
          data = await context();
        } else {
          log(`empty database: fetching the last ${BACKFILL_DAYS} days first`);
          await backfill(db);
        }
      }
      collector.start();
      let detecting: Promise<void> = Promise.resolve();
      let stopping = false;
      const detectNow = () => {
        if (stopping) return;
        detecting = detecting.then(() =>
          runDetection(db, data, Date.now()).then(
            (result) => log(`detection ${result.moments.length} moments, ${result.feed.size} in the feed, ${result.withheld.length} swarms held back, ${result.written} new or changed`),
            (error: unknown) => log(`detection failed: ${error instanceof Error ? error.message : String(error)}`),
          ),
        );
      };
      const archiveNow = (force: boolean) => {
        detecting = detecting.then(async () => {
          if (stopping || (!force && (await builtArchiveVersion(db)) === archiveVersionOf(data))) return;
          log(`archive    ${force ? "rebuild requested" : "missing or built by other methods or data"}, building it ${SWITCHES.inline ? "in this process" : "in a separate process"}`);
          if (!SWITCHES.inline) {
            const code = await runCommand("archive");
            if (code !== 0) log(`archive build failed with code ${code}`);
            return;
          }
          const lock = await holdLock(db, "archive");
          if (!lock) return log("archive build skipped: another archive build is running");
          try {
            await rebuildArchive(db, data);
          } catch (error) {
            log(`archive build failed: ${error instanceof Error ? error.message : String(error)}`);
          } finally {
            await lock.release();
          }
        });
      };
      const backupNow = () => {
        if (stopping || !bucket || !SWITCHES.backups) return;
        detecting = detecting.then(async () => {
          if (!(await backupDue(config.dataDir, Date.now()))) return;
          try {
            const result = await backup({ db, bucket, dataDir: config.dataDir, catalogDir: config.catalogDir, now: Date.now() });
            log(`backup     ${result.uploaded} capture files (${(result.bytes / 1e6).toFixed(1)} MB), ${result.moments} moments in ${result.snapshot}${result.catalog ? ", catalog uploaded" : ""}`);
          } catch (error) {
            log(`backup failed, next try in an hour: ${error instanceof Error ? error.message : String(error)}`);
          }
        });
      };
      let catalogTried = 0;
      const catalogNow = () => {
        const now = Date.now();
        if (stopping || !catalogDue(data.history.to, now) || now - catalogTried < CATALOG.retryHours * 3_600_000) return;
        catalogTried = now;
        detecting = detecting.then(async () => {
          if (!SWITCHES.inline) {
            const code = await runCommand("catalog");
            if (code === 0) data = await context();
            else log(`catalog update failed with code ${code}, next try in ${CATALOG.retryHours} h`);
            return;
          }
          const lock = await holdLock(db, "archive");
          if (!lock) return log("catalog update skipped: an archive build is running");
          try {
            data = await refreshCatalog(db);
          } catch (error) {
            log(`catalog update failed, next try in ${CATALOG.retryHours} h: ${error instanceof Error ? error.message : String(error)}`);
          } finally {
            await lock.release();
          }
        });
      };
      const first = setTimeout(() => {
        detectNow();
        archiveNow(SWITCHES.rebuild);
        backupNow();
      }, 20_000);
      const every = setInterval(detectNow, 300_000);
      const backupEvery = setInterval(backupNow, 3_600_000);
      const catalogFirst = setTimeout(catalogNow, 60_000);
      const catalogEvery = setInterval(catalogNow, 3_600_000);
      await new Promise<void>((resolve) => {
        process.once("SIGINT", resolve);
        process.once("SIGTERM", resolve);
      });
      log("stopping");
      stopping = true;
      clearTimeout(first);
      clearInterval(every);
      clearInterval(backupEvery);
      clearTimeout(catalogFirst);
      clearInterval(catalogEvery);
      running?.kill("SIGTERM");
      await collector.stop();
      await detecting;
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (collector.pending() > 0) log(`${collector.pending()} captures are on disk and will be applied on the next start`);
      return 0;
    });
  } finally {
    await db.end();
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
