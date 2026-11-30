import { cpSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const web = join(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const engine = dirname(require.resolve("@cesium/engine/package.json"));
const cesiumTarget = join(web, "public", "cesium");
for (const dir of ["Assets", "ThirdParty", "Workers", "Widgets"]) {
  cpSync(join(engine, "Build", dir), join(cesiumTarget, dir), { recursive: true });
}

const maplibre = dirname(require.resolve("maplibre-gl/package.json"));
mkdirSync(join(web, "public", "maplibre"), { recursive: true });
cpSync(join(maplibre, "dist", "maplibre-gl-worker.mjs"), join(web, "public", "maplibre", "maplibre-gl-worker.mjs"));

const fixtures = join(web, "..", "..", "fixtures");
const fixturesTarget = join(web, "public", "fixtures");
mkdirSync(fixturesTarget, { recursive: true });
for (const file of [
  "celestrak/iss-25544.omm.json",
  "usgs/all_day.geojson",
  "imagery/black-marble-2016-8192.jpg",
  "imagery/black-marble-2016-4096.jpg",
]) {
  const source = join(fixtures, file);
  if (!existsSync(source)) {
    console.warn(`missing fixture ${file}: run pnpm fixtures`);
    continue;
  }
  cpSync(source, join(fixturesTarget, file.split("/").pop()!));
}
