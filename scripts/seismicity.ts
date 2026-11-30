import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const cache = join(root, "var", "usgs-catalog");
const target = join(root, "fixtures", "usgs", "seismicity-m45-1973-2026.json");
const FROM = 1973;
const TO = 2026;
const END = "2026-11-28";
const BINS = [4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8];
const userAgent = "quake-collector/0.1 (catalog download)";

await mkdir(cache, { recursive: true });
const cells = new Map<string, number[]>();
let total = 0;
for (let year = FROM; year <= TO; year++) {
  const file = join(cache, `m45-${year}.csv`);
  if (!existsSync(file)) {
    const end = year === TO ? END : `${year + 1}-01-01`;
    const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=${year}-01-01&endtime=${end}&minmagnitude=4.5&eventtype=earthquake&orderby=time-asc`;
    const response = await fetch(url, { headers: { "user-agent": userAgent } });
    if (response.status !== 200) {
      console.error(`stop ${year}: HTTP ${response.status}. Not retrying.`);
      process.exit(1);
    }
    await writeFile(file, await response.text());
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  const lines = (await readFile(file, "utf8")).trim().split("\n");
  const header = lines[0]!.split(",");
  const lat = header.indexOf("latitude");
  const lon = header.indexOf("longitude");
  const mag = header.indexOf("mag");
  let count = 0;
  for (const line of lines.slice(1)) {
    const columns = line.split(",");
    const magnitude = Number(columns[mag]);
    const latitude = Number(columns[lat]);
    const longitude = Number(columns[lon]);
    if (!Number.isFinite(magnitude) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    const key = `${Math.floor(latitude)},${Math.floor(longitude)}`;
    const counts = cells.get(key) ?? BINS.map(() => 0);
    for (let i = 0; i < BINS.length; i++) if (magnitude >= BINS[i]!) counts[i]!++;
    cells.set(key, counts);
    count++;
  }
  if (count >= 19_990) {
    console.error(`stop ${year}: ${count} events, the query limit was reached`);
    process.exit(1);
  }
  total += count;
  console.log(`${year}: ${count}`);
}
const years = (Date.parse(END) - Date.parse(`${FROM}-01-01`)) / (365.25 * 86_400_000);
await writeFile(
  target,
  JSON.stringify({
    source: "USGS ComCat, earthquakes of magnitude 4.5 or more",
    from: `${FROM}-01-01`,
    to: END,
    years: Math.round(years * 100) / 100,
    cellDegrees: 1,
    bins: BINS,
    events: total,
    cells: Object.fromEntries([...cells].sort(([a], [b]) => (a < b ? -1 : 1))),
  }),
);
console.log(`saved ${cells.size} cells, ${total} events, ${years.toFixed(2)} years`);
