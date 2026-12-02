import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { normalizeEmsc, normalizeUsgs, type Capture } from "@atlas/domain";
import { buildArchive, liveStart, saveArchive } from "./archive.ts";
import { createCollector } from "./collect.ts";
import { config } from "./config.ts";
import { connect, holdLock, lastSuccesses, loadCatalog, migrate, readStatus, reset, storedCaptureLines, storedRevisionLines, type Db, type Lock } from "./db.ts";
import { collectionHealth } from "./health.ts";
import { catalogDue, catalogLate, catalogTo, CATALOG, updateCatalog } from "./history-catalog.ts";
import { detectIn, loadContextData, planDetection, runDetection, type ContextData, type DetectionPlan } from "./detection.ts";
import { serve } from "./http.ts";
import { ingestCapture } from "./pipeline.ts";
import { createRecorder, readCaptures, recordedDays } from "./recorder.ts";
import { reviewReport } from "./report.ts";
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
const WRITERS = new Set(["collect", "backfill", "rebuild", "detect"]);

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

async function refreshCatalog(db: Db): Promise<ContextData> {
  const to = new Date().toISOString().slice(0, 10);
  const result = await updateCatalog({ fixturesDir: config.fixturesDir, cacheDir: join(config.dataDir, "usgs-catalog"), userAgent: config.userAgent, to, refreshRecent: true, log });
  log(`catalog    ${result.events} quakes until ${result.to}, ${result.withoutDepth} without depth, ${result.downloaded} files downloaded`);
  const data = await loadContextData(config.fixturesDir);
  const until = (await liveStart(db)) ?? data.history.to;
  const saved = await saveArchive(db, buildArchive(data, until), until);
  log(`archive    ${saved} moments until ${new Date(Math.min(until, data.history.to)).toISOString().slice(0, 10)}`);
  return data;
}

async function main(): Promise<number> {
  if (command === "help") {
    console.log("commands: migrate | collect [--once] | serve | archive | catalog | backfill | detect | report [--source=db|fixtures] [--out=FILE] | replay [--from=YYYY-MM-DD] [--to=YYYY-MM-DD] | verify | rebuild | status");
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
      const catalogEnd = await catalogTo(config.fixturesDir);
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
      await writeReport(await planDetection(db, await loadContextData(config.fixturesDir), now), now, "banco local do motor, sem gravar nada");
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
        const data = await loadContextData(config.fixturesDir);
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
      log(`serving moments at http://127.0.0.1:${config.port}/moments`);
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
        const recorder = createRecorder(config.dataDir);
        const start = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 19);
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
        return 0;
      }
      if (command === "detect") {
        const now = Date.now();
        const result = await runDetection(db, await loadContextData(config.fixturesDir), now);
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
      let context = await loadContextData(config.fixturesDir);
      const server = serve(db, config.port);
      log(`collecting into ${config.dataDir}, status at http://127.0.0.1:${config.port}/status`);
      collector.start();
      let detecting: Promise<void> = Promise.resolve();
      let stopping = false;
      const detectNow = () => {
        if (stopping) return;
        detecting = detecting.then(() =>
          runDetection(db, context, Date.now()).then(
            (result) => log(`detection ${result.moments.length} moments, ${result.feed.size} in the feed, ${result.withheld.length} swarms held back, ${result.written} new or changed`),
            (error: unknown) => log(`detection failed: ${error instanceof Error ? error.message : String(error)}`),
          ),
        );
      };
      let catalogTried = 0;
      const catalogNow = () => {
        const now = Date.now();
        if (stopping || !catalogDue(context.history.to, now) || now - catalogTried < CATALOG.retryHours * 3_600_000) return;
        catalogTried = now;
        detecting = detecting.then(async () => {
          const lock = await holdLock(db, "archive");
          if (!lock) return log("catalog update skipped: an archive build is running");
          try {
            context = await refreshCatalog(db);
          } catch (error) {
            log(`catalog update failed, next try in ${CATALOG.retryHours} h: ${error instanceof Error ? error.message : String(error)}`);
          } finally {
            await lock.release();
          }
        });
      };
      const first = setTimeout(detectNow, 20_000);
      const every = setInterval(detectNow, 300_000);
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
      clearTimeout(catalogFirst);
      clearInterval(catalogEvery);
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
