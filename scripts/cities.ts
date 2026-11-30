import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const cache = join(root, "var", "geonames");
const archive = join(cache, "cities15000.zip");
const target = join(root, "fixtures", "geonames", "cities15000.json");

await mkdir(cache, { recursive: true });
const response = await fetch("https://download.geonames.org/export/dump/cities15000.zip", { headers: { "user-agent": "quake-collector/0.1 (city list download)" } });
if (response.status !== 200) {
  console.error(`stop: HTTP ${response.status}. Not retrying.`);
  process.exit(1);
}
await writeFile(archive, Buffer.from(await response.arrayBuffer()));
const table = execFileSync("unzip", ["-p", archive, "cities15000.txt"], { maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
const cities: [number, number, number, string, string][] = [];
for (const line of table.split("\n")) {
  const columns = line.split("\t");
  const population = Number(columns[14]);
  if (!(population > 0)) continue;
  cities.push([Math.round(Number(columns[5]) * 1000) / 1000, Math.round(Number(columns[4]) * 1000) / 1000, population, columns[1]!, columns[8]!]);
}
cities.sort((a, b) => b[2] - a[2]);
await mkdir(join(root, "fixtures", "geonames"), { recursive: true });
await writeFile(
  target,
  JSON.stringify({ source: "GeoNames cities15000", license: "CC BY 4.0", retrieved: new Date().toISOString().slice(0, 10), columns: ["lon", "lat", "population", "name", "country"], cities }),
);
console.log(`saved ${cities.length} cities`);
