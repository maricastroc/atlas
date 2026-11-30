import { config } from "./config.ts";
import { createCollector } from "./collect.ts";
import { connect, loadCatalog, migrate, readStatus, reset } from "./db.ts";
import { serve } from "./http.ts";
import { ingestCapture } from "./pipeline.ts";
import { readCaptures, recordedDays } from "./recorder.ts";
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
    console.log("commands: migrate | collect [--once] | replay [--from=YYYY-MM-DD] [--to=YYYY-MM-DD] | verify | rebuild | status");
    return 0;
  }
  if (command === "replay") {
    const result = await replayRecorded(config.dataDir, range);
    console.log(`captures   ${result.captures} (${result.unreadable} unreadable), from ${when(result.first)} to ${when(result.last)}`);
    console.log(`events     ${result.observations} (${result.created} new, ${result.revised} revisions)`);
    console.log(`digest     ${result.digest}`);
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
      console.log(`events     ${status.observations} (${status.revisions} revisions)`);
      for (const source of status.bySource) console.log(`  ${source.source.padEnd(6)} ${String(source.observations).padStart(6)} events, latest at ${source.latestEvent ?? "none"}`);
      console.log(`captures   ${status.captures}, recorded days: ${(await recordedDays(config.dataDir)).join(", ") || "none"}`);
      for (const endpoint of status.endpoints) console.log(`  ${`${endpoint.source}:${endpoint.endpoint}`.padEnd(16)} ${String(endpoint.captures).padStart(6)} captures, last ${endpoint.lastStatus} at ${endpoint.lastFetchedAt}`);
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
      const server = serve(db, config.port);
      log(`collecting into ${config.dataDir}, status at http://127.0.0.1:${config.port}/status`);
      collector.start();
      await new Promise<void>((resolve) => {
        process.once("SIGINT", resolve);
        process.once("SIGTERM", resolve);
      });
      log("stopping");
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
