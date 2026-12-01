import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = join(import.meta.dirname, "..");
const cache = join(root, "var", "context");
const catalog = join(root, "var", "usgs-catalog");
const userAgent = "quake-collector/0.1 (context data download)";
const NATURAL_EARTH = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";
const PB2002 = "https://raw.githubusercontent.com/fraxen/tectonicplates/339b0c56563c118307b1f4542703047f5f698fae/GeoJSON";
const HISTORY_END = "2026-11-28";
const CITIES_RETRIEVED = "2026-11-30";
const NOT_A_CITY = new Set(["PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"]);
const MISPLACED = new Map([["11250625", "Arif Wala, a copy of Arifwala (1184370) placed in Balochistan, where no city has that population"]]);

const downloads: Record<string, string> = {
  "cities15000.zip": "https://download.geonames.org/export/dump/cities15000.zip",
  "admin1CodesASCII.txt": "https://download.geonames.org/export/dump/admin1CodesASCII.txt",
  "ne_10m_geography_marine_polys.geojson": `${NATURAL_EARTH}/ne_10m_geography_marine_polys.geojson`,
  "ne_50m_admin_0_countries.geojson": `${NATURAL_EARTH}/ne_50m_admin_0_countries.geojson`,
  "PB2002_steps.json": `${PB2002}/PB2002_steps.json`,
  "PB2002_plates.json": `${PB2002}/PB2002_plates.json`,
  "m65-1900-1972.csv": "https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=1900-01-01&endtime=1973-01-01&minmagnitude=6.5&eventtype=earthquake&orderby=time-asc",
};

async function cached(name: string): Promise<string> {
  const directory = name.endsWith(".csv") ? catalog : cache;
  const path = join(directory, name);
  if (!existsSync(path)) {
    await mkdir(directory, { recursive: true });
    const response = await fetch(downloads[name]!, { headers: { "user-agent": userAgent } });
    if (response.status !== 200) throw new Error(`${name}: HTTP ${response.status}. Not retrying.`);
    await writeFile(path, Buffer.from(await response.arrayBuffer()));
    console.log(`downloaded ${name}`);
  }
  return path;
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
type Ring = [number, number][];
type Geometry = { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
const polygons = (geometry: Geometry): Ring[][] => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates);
const compact = (geometry: Geometry, digits: number) => polygons(geometry).map((polygon) => polygon.map((ring) => ring.flatMap(([lon, lat]) => [round(lon, digits), round(lat, digits)])));
const save = async (path: string, data: unknown, gzip = true) => {
  await mkdir(join(root, path, ".."), { recursive: true });
  const text = JSON.stringify(data);
  await writeFile(join(root, path), gzip ? gzipSync(text, { level: 9 }) : text);
  console.log(`saved ${path}`);
};

async function cities() {
  const archive = await cached("cities15000.zip");
  const table = execFileSync("unzip", ["-p", archive, "cities15000.txt"], { maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
  const states = new Map<string, string>();
  for (const line of (await readFile(await cached("admin1CodesASCII.txt"), "utf8")).split("\n")) {
    const [code, name] = line.split("\t");
    if (code?.startsWith("BR.") && name) states.set(code, name);
  }
  const rows: [number, number, number, string, string, string, string][] = [];
  const left = new Map<string, number>();
  for (const line of table.split("\n")) {
    const c = line.split("\t");
    const population = Number(c[14]);
    if (!(population > 0) || MISPLACED.has(c[0]!)) continue;
    if (NOT_A_CITY.has(c[7]!)) {
      left.set(c[7]!, (left.get(c[7]!) ?? 0) + 1);
      continue;
    }
    const lon = round(Number(c[5]), 3);
    const lat = round(Number(c[4]), 3);
    const country = c[8]!;
    rows.push([lon, lat, population, c[1]!, country, c[17]!, country === "BR" ? (states.get(`BR.${c[10]}`) ?? "") : ""]);
  }
  rows.sort((a, b) => b[2] - a[2]);
  await save(
    "fixtures/geonames/cities15000.json",
    {
      source: "GeoNames cities15000 and admin1 codes",
      license: "CC BY 4.0",
      retrieved: CITIES_RETRIEVED,
      built: new Date().toISOString().slice(0, 10),
      left: `Without ${[...NOT_A_CITY].join(", ")}: sections of a city, historical, abandoned or destroyed places.`,
      misplaced: Object.fromEntries(MISPLACED),
      columns: ["lon", "lat", "population", "name", "country", "timezone", "state"],
      cities: rows,
    },
    false,
  );
  console.log(`${rows.length} cities, left ${[...left].map(([code, count]) => `${count} ${code}`).join(", ")}`);
}

async function marine() {
  const data = JSON.parse(await readFile(await cached("ne_10m_geography_marine_polys.geojson"), "utf8")) as { features: { properties: Record<string, string>; geometry: Geometry }[] };
  const areas = data.features
    .filter((feature) => feature.properties.name_pt && feature.geometry)
    .map((feature) => ({ name: feature.properties.name_pt!, kind: feature.properties.featurecla!, polygons: compact(feature.geometry, 2) }));
  await save("fixtures/naturalearth/marine-areas.json.gz", { source: "Natural Earth 10m marine areas v5.1.2", license: "Public domain", areas });
}

async function countries() {
  const data = JSON.parse(await readFile(await cached("ne_50m_admin_0_countries.geojson"), "utf8")) as { features: { properties: Record<string, string>; geometry: Geometry }[] };
  const list = data.features
    .map((feature) => ({ code: feature.properties.ISO_A2_EH ?? feature.properties.ISO_A2 ?? "", polygons: compact(feature.geometry, 2) }))
    .filter((country) => /^[A-Z]{2}$/.test(country.code));
  await save("fixtures/naturalearth/countries.json.gz", { source: "Natural Earth 50m admin 0 countries v5.1.2", license: "Public domain", countries: list });
  console.log(`${list.length} countries`);
}

async function plates() {
  const steps = JSON.parse(await readFile(await cached("PB2002_steps.json"), "utf8")) as { features: { properties: Record<string, string | number> }[] };
  const rows = steps.features.map(({ properties: p }) => {
    const [a, b] = String(p.PLATEBOUND).split(/[-/\\]/);
    return [p.STEPCLASS, a, b, round(Number(p.STARTLONG), 3), round(Number(p.STARTLAT), 3), round(Number(p.FINALLONG), 3), round(Number(p.FINALLAT), 3)];
  });
  const shapes = JSON.parse(await readFile(await cached("PB2002_plates.json"), "utf8")) as { features: { properties: Record<string, string>; geometry: Geometry }[] };
  const plateShapes = shapes.features.map((feature) => ({ code: feature.properties.Code!, polygons: compact(feature.geometry, 2) }));
  await save("fixtures/pb2002/plates.json.gz", {
    source: "PB2002 (Bird, 2003), conversion by Hugo Ahlenius, Nordpil",
    license: "ODC-BY 1.0",
    columns: ["class", "plateA", "plateB", "lon1", "lat1", "lon2", "lat2"],
    steps: rows,
    plates: plateShapes,
  });
}

async function yearly(year: number): Promise<string> {
  const path = join(catalog, `m45-${year}.csv`);
  if (existsSync(path)) return path;
  await mkdir(catalog, { recursive: true });
  const end = year === Number(HISTORY_END.slice(0, 4)) ? HISTORY_END : `${year + 1}-01-01`;
  const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=${year}-01-01&endtime=${end}&minmagnitude=4.5&eventtype=earthquake&orderby=time-asc`;
  const response = await fetch(url, { headers: { "user-agent": userAgent } });
  if (response.status !== 200) throw new Error(`m45-${year}.csv: HTTP ${response.status}. Not retrying.`);
  const body = await response.text();
  if (body.trim().split("\n").length > 19_990) throw new Error(`m45-${year}.csv: the query limit was reached`);
  await writeFile(path, body);
  console.log(`downloaded m45-${year}.csv`);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return path;
}

async function history() {
  const files = [await cached("m65-1900-1972.csv")];
  for (let year = 1973; year <= Number(HISTORY_END.slice(0, 4)); year++) files.push(await yearly(year));
  const rows: number[] = [];
  for (const file of files) {
    const lines = (await readFile(file, "utf8")).trim().split("\n");
    for (const line of lines.slice(1)) {
      const c = line.split(",");
      const time = Date.parse(c[0]!);
      const lat = Number(c[1]);
      const lon = Number(c[2]);
      const magnitude = Number(c[4]);
      if (![time, lat, lon, magnitude].every(Number.isFinite)) continue;
      rows.push(round(lon, 2), round(lat, 2), round(magnitude, 1), Math.round(time / 60_000));
    }
  }
  await save("fixtures/usgs/history.json.gz", {
    source: "USGS ComCat: magnitude 6.5 or more from 1900 to 1972, and 4.5 or more from 1973",
    from: { large: "1900-01-01", all: "1973-01-01" },
    to: HISTORY_END,
    columns: ["lon", "lat", "magnitude", "minutesSinceEpoch"],
    events: rows.length / 4,
    rows,
  });
  console.log(`${rows.length / 4} historical quakes`);
}

const only = process.argv[2];
for (const [name, step] of Object.entries({ cities, marine, countries, plates, history })) if (!only || only === name) await step();
