import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..", "..");

export const config = {
  databaseUrl: process.env.DATABASE_URL ?? "postgres://atlas:atlas@127.0.0.1:54329/atlas",
  dataDir: process.env.ATLAS_DATA_DIR ?? join(root, "var"),
  port: Number(process.env.ENGINE_PORT ?? 4310),
  userAgent: process.env.ENGINE_USER_AGENT ?? "quake-collector/0.1",
  migrationsDir: join(import.meta.dirname, "..", "migrations"),
  fixturesDir: join(root, "fixtures"),
};
