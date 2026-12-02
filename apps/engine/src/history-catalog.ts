import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const DAY = 86_400_000;

export const CATALOG = {
  refreshDays: 31,
  lateDays: 45,
  overlapDays: 60,
  retryHours: 24,
  firstYear: 1973,
  queryLimit: 19_990,
  pauseMs: 1500,
  source: "USGS ComCat: magnitude 6.5 or more from 1900 to 1972, and 4.5 or more from 1973",
  from: { large: "1900-01-01", all: "1973-01-01" },
  columns: ["lon", "lat", "magnitude", "minutesSinceEpoch", "depthKm"],
};

const QUERY = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&eventtype=earthquake&orderby=time-asc";

export const catalogPath = (catalogDir: string) => join(catalogDir, "usgs", "history.json.gz");

export const catalogDue = (to: number, now: number) => now - to > CATALOG.refreshDays * DAY;

export const catalogLate = (to: number, now: number) => now - to > CATALOG.lateDays * DAY;

export interface CatalogRow {
  time: number;
  lon: number;
  lat: number;
  magnitude: number;
  depthKm: number | null;
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

export function parseCatalogCsv(text: string): CatalogRow[] {
  const lines = text.trim().split("\n");
  const header = lines[0]!.split(",");
  const at = (name: string) => header.indexOf(name);
  const [time, lat, lon, depth, mag] = [at("time"), at("latitude"), at("longitude"), at("depth"), at("mag")];
  const rows: CatalogRow[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const row = { time: Date.parse(cells[time]!), lat: Number(cells[lat]), lon: Number(cells[lon]), magnitude: Number(cells[mag]) };
    if (![row.time, row.lat, row.lon, row.magnitude].every(Number.isFinite) || cells[mag] === "") continue;
    const depthKm = cells[depth] === "" ? null : Number(cells[depth]);
    rows.push({ ...row, depthKm: depthKm !== null && Number.isFinite(depthKm) ? depthKm : null });
  }
  return rows;
}

export function catalogFixture(rows: readonly CatalogRow[], to: string) {
  const flat: (number | null)[] = [];
  for (const row of rows) flat.push(round(row.lon, 2), round(row.lat, 2), round(row.magnitude, 1), Math.round(row.time / 60_000), row.depthKm === null ? null : round(row.depthKm, 1));
  return { source: CATALOG.source, from: CATALOG.from, to, columns: CATALOG.columns, events: rows.length, rows: flat };
}

export async function catalogTo(catalogDir: string): Promise<number | null> {
  const path = catalogPath(catalogDir);
  if (!existsSync(path)) return null;
  const raw = JSON.parse(gunzipSync(await readFile(path)).toString("utf8")) as { to: string };
  return Date.parse(raw.to);
}

async function download(path: string, url: string, userAgent: string, log: (line: string) => void) {
  const response = await fetch(url, { headers: { "user-agent": userAgent }, signal: AbortSignal.timeout(120_000) });
  if (response.status !== 200) throw new Error(`${url}: HTTP ${response.status}`);
  const body = await response.text();
  if (body.trim().split("\n").length > CATALOG.queryLimit) throw new Error(`${path}: the query limit was reached`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.part`, body);
  await rename(`${path}.part`, path);
  log(`downloaded ${path.split("/").pop()}`);
  await new Promise((resolve) => setTimeout(resolve, CATALOG.pauseMs));
}

export interface CatalogUpdate {
  to: string;
  events: number;
  withoutDepth: number;
  downloaded: number;
}

export async function updateCatalog(options: { catalogDir: string; cacheDir: string; userAgent: string; to: string; refreshRecent: boolean; log: (line: string) => void }): Promise<CatalogUpdate> {
  const { cacheDir, userAgent, to, log } = options;
  const end = Date.parse(to);
  const lastYear = new Date(end - 1).getUTCFullYear();
  const recentFrom = new Date(end - CATALOG.overlapDays * DAY).getUTCFullYear();
  let downloaded = 0;
  const files: string[] = [];
  const large = join(cacheDir, "m65-1900-1972.csv");
  if (!existsSync(large)) {
    await download(large, `${QUERY}&starttime=1900-01-01&endtime=1973-01-01&minmagnitude=6.5`, userAgent, log);
    downloaded++;
  }
  files.push(large);
  for (let year = CATALOG.firstYear; year <= lastYear; year++) {
    const path = join(cacheDir, `m45-${year}.csv`);
    const stop = year === lastYear ? to : `${year + 1}-01-01`;
    if (!existsSync(path) || (options.refreshRecent && year >= recentFrom)) {
      await download(path, `${QUERY}&starttime=${year}-01-01&endtime=${stop}&minmagnitude=4.5`, userAgent, log);
      downloaded++;
    }
    files.push(path);
  }
  const rows: CatalogRow[] = [];
  for (const file of files) for (const row of parseCatalogCsv(await readFile(file, "utf8"))) if (row.time < end) rows.push(row);
  const target = catalogPath(options.catalogDir);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(`${target}.part`, gzipSync(JSON.stringify(catalogFixture(rows, to)), { level: 9 }));
  await rename(`${target}.part`, target);
  return { to, events: rows.length, withoutDepth: rows.filter((row) => row.depthKm === null).length, downloaded };
}

export async function seedCatalog(fixturesDir: string, catalogDir: string): Promise<"same" | "kept" | "copied"> {
  if (catalogPath(fixturesDir) === catalogPath(catalogDir)) return "same";
  const [shipped, kept] = await Promise.all([catalogTo(fixturesDir), catalogTo(catalogDir)]);
  if (kept !== null && (shipped === null || kept >= shipped)) return "kept";
  const target = catalogPath(catalogDir);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(catalogPath(fixturesDir), `${target}.part`);
  await rename(`${target}.part`, target);
  return "copied";
}
