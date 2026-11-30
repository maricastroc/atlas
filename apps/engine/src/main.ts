import { config } from "./config.ts";
import { createCollector } from "./collect.ts";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { normalizeEmsc, normalizeUsgs, type Capture } from "@atlas/domain";
import { connect, loadCatalog, migrate, readStatus, reset } from "./db.ts";
import { buildArchive, saveArchive } from "./archive.ts";
import { detectIn, loadContextData, runDetection } from "./detection.ts";
import { serve } from "./http.ts";
import { ingestCapture } from "./pipeline.ts";
import { createRecorder, readCaptures, recordedDays } from "./recorder.ts";
import { reviewReport } from "./report.ts";
import { digestOf, replayRecorded } from "./replay.ts";

const [command = "help", ...rest] = process.argv.slice(2);
const flags = new Map(rest.filter((arg) => arg.startsWith("--")).map((arg) => {
  const [key, ...value] = arg.slice(2).split("=");
  return [key!, value.join("=") || "true"] as const;
}));
const log = (line: string) => console.log(`${new Date().toISOString().slice(11, 19)} ${line}`);
const range = { from: flags.get("from"), to: flags.get("to") };
const when = (time: number | null) => (time === null ? "nothing" : new Date(time).toISOString());

async function main(): Promise<number> {
  if (command === "help") {
    console.log("commands: migrate | collect [--once] | serve | archive | backfill | detect | report [--source=db|fixtures] [--out=FILE] | replay [--from=YYYY-MM-DD] [--to=YYYY-MM-DD] | verify | rebuild | status");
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
    const result = detectIn(observations, await loadContextData(config.fixturesDir), now);
    const text = reviewReport(result.moments, result.feed, { now, days: 30, events: result.events, origin: "30 dias de USGS e EMSC salvos em `fixtures/month`" });
    if (flags.has("out")) await writeFile(flags.get("out")!, text);
    else process.stdout.write(text);
    return 0;
  }
  const db = connect(config.databaseUrl);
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
      return 0;
    }
    if (command === "backfill") {
      await migrate(db, config.migrationsDir);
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
    if (command === "detect" || command === "report") {
      await migrate(db, config.migrationsDir);
      const now = Date.now();
      const result = await runDetection(db, await loadContextData(config.fixturesDir), now);
      if (command === "report") {
        const text = reviewReport(result.moments, result.feed, { now, days: 30, events: result.events, origin: "banco local do motor" });
        if (flags.has("out")) await writeFile(flags.get("out")!, text);
        else process.stdout.write(text);
        return 0;
      }
      const kinds = (kind: string) => result.moments.filter((moment) => moment.kind === kind).length;
      console.log(`events     ${result.events} after joining the sources`);
      console.log(`moments    ${result.moments.length} (${kinds("notable")} notable, ${kinds("sequence")} sequences, ${kinds("swarm")} swarms), ${result.feed.size} in the feed`);
      console.log(`stored     ${result.written} new or changed`);
      for (const moment of result.moments.filter((entry) => entry.anchor.time > now - 3 * 86_400_000)) {
        console.log(`  ${new Date(moment.anchor.time).toISOString().slice(5, 16)} ${moment.kind.padEnd(8)} M${moment.anchor.magnitude.toFixed(1)} ${moment.score.toFixed(2)} ${result.feed.has(moment.id) ? "feed" : "    "} ${moment.stage.padEnd(9)} ${moment.anchor.place ?? ""}`);
      }
      return 0;
    }
    if (command === "archive") {
      await migrate(db, config.migrationsDir);
      const started = performance.now();
      const data = await loadContextData(config.fixturesDir);
      const { records, feed } = buildArchive(data);
      const saved = await saveArchive(db, records, feed);
      const kinds = (kind: string) => records.filter((record) => record.moment.kind === kind).length;
      console.log(`archive    ${saved} moments from ${data.history.time.length} historical quakes in ${((performance.now() - started) / 1000).toFixed(1)} s`);
      console.log(`           ${kinds("notable")} notable, ${kinds("sequence")} sequences, ${kinds("swarm")} swarms, ${feed.size} within the daily ceiling`);
      return 0;
    }
    if (command === "serve") {
      await migrate(db, config.migrationsDir);
      const server = serve(db, config.port, await loadContextData(config.fixturesDir));
      log(`serving moments at http://127.0.0.1:${config.port}/moments`);
      await new Promise<void>((resolve) => {
        process.once("SIGINT", resolve);
        process.once("SIGTERM", resolve);
      });
      await new Promise<void>((resolve) => server.close(() => resolve()));
      return 0;
    }
    if (command === "verify") {
      const [recorded, stored] = await Promise.all([replayRecorded(config.dataDir), loadCatalog(db)]);
      const storedDigest = digestOf(stored);
      console.log(`replay     ${recorded.observations} events from ${recorded.captures} captures, digest ${recorded.digest}`);
      console.log(`database   ${stored.size} events, digest ${storedDigest}`);
      console.log(recorded.digest === storedDigest ? "match      the database is exactly what the recorded captures produce" : "MISMATCH   the database differs from the recorded captures");
      return recorded.digest === storedDigest ? 0 : 1;
    }
    if (command === "rebuild") {
      await migrate(db, config.migrationsDir);
      await reset(db);
      let count = 0;
      for await (const { capture, record } of readCaptures(config.dataDir)) {
        await ingestCapture(db, capture, record);
        count++;
      }
      console.log(`rebuilt the database from ${count} recorded captures`);
      return 0;
    }
    if (command === "collect") {
      await migrate(db, config.migrationsDir);
      const collector = createCollector({ db, dataDir: config.dataDir, userAgent: config.userAgent, log });
      if (flags.has("once")) {
        await collector.once();
        return 0;
      }
      const context = await loadContextData(config.fixturesDir);
      const server = serve(db, config.port, context);
      log(`collecting into ${config.dataDir}, status at http://127.0.0.1:${config.port}/status`);
      collector.start();
      const detectNow = () =>
        runDetection(db, context, Date.now()).then(
          (result) => log(`detection ${result.moments.length} moments, ${result.feed.size} in the feed, ${result.written} new or changed`),
          (error: unknown) => log(`detection failed: ${error instanceof Error ? error.message : String(error)}`),
        );
      const first = setTimeout(() => void detectNow(), 20_000);
      const every = setInterval(() => void detectNow(), 300_000);
      await new Promise<void>((resolve) => {
        process.once("SIGINT", resolve);
        process.once("SIGTERM", resolve);
      });
      log("stopping");
      clearTimeout(first);
      clearInterval(every);
      await collector.stop();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      return 0;
    }
    console.error(`unknown command: ${command}`);
    return 2;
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
