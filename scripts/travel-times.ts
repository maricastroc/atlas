import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { joinTables, parseKennettTable } from "../packages/core/src/traveltimes.ts";

const root = join(import.meta.dirname, "..");
const read = async (name: string) => parseKennettTable(await readFile(join(root, "fixtures/ak135", name), "utf8"));
const MAX_DEGREES = 125;
const CASES = ["us6000uee5", "us6000ucij", "us6000ucvm"];
const FAMILY: Record<string, "P" | "S"> = { P: "P", Pn: "P", Pg: "P", Pb: "P", S: "S", Sn: "S", Sg: "S", Sb: "S" };

if (process.argv.includes("--check")) {
  const { travelSeconds, WAVE_MAX_DEGREES } = await import("../packages/core/src/waves.ts");
  const get = async (url: string) => {
    const response = await fetch(url, { headers: { "user-agent": "atlas-prototype/0.0 (travel time check)" } });
    if (response.status !== 200) throw new Error(`${response.status} ${url}`);
    return response.text();
  };
  for (const id of CASES) {
    const detail = JSON.parse(await get(`https://earthquake.usgs.gov/fdsnws/event/1/query?eventid=${id}&format=geojson`));
    const xml = await get(detail.properties.products["phase-data"][0].contents["quakeml.xml"].url);
    const origin = xml.slice(xml.indexOf("<origin "));
    const originTime = Date.parse(origin.match(/<time>\s*<value>([^<]+)<\/value>/)![1]!);
    const depthKm = Number(origin.match(/<depth>\s*<value>([^<]+)<\/value>/)![1]!) / 1000;
    const picks = new Map<string, number>();
    for (const match of xml.matchAll(/<pick publicID="([^"]+)">[\s\S]*?<time>\s*<value>([^<]+)<\/value>/g)) picks.set(match[1]!, Date.parse(match[2]!));
    const residuals: Record<"P" | "S", number[]> = { P: [], S: [] };
    for (const match of xml.matchAll(/<arrival publicID="[^"]+">([\s\S]*?)<\/arrival>/g)) {
      const body = match[1]!;
      const phase = FAMILY[body.match(/<phase>([^<]+)<\/phase>/)?.[1] ?? ""];
      const degrees = Number(body.match(/<distance>([^<]+)<\/distance>/)?.[1]);
      const pick = picks.get(body.match(/<pickID>([^<]+)<\/pickID>/)?.[1] ?? "");
      if (!phase || pick === undefined || !(degrees <= WAVE_MAX_DEGREES)) continue;
      residuals[phase].push((pick - originTime) / 1000 - travelSeconds(phase, degrees, depthKm)!);
    }
    for (const phase of ["P", "S"] as const) {
      const values = residuals[phase].sort((a, b) => a - b);
      if (!values.length) continue;
      const within = values.filter((value) => Math.abs(value) <= 3).length;
      console.log(`${id} ${depthKm.toFixed(0)} km ${phase}: ${values.length} arrivals, median ${values[Math.floor(values.length / 2)]!.toFixed(1)} s, ${Math.round((100 * within) / values.length)}% within 3 s`);
    }
  }
} else {
  const tables = {
    P: joinTables([await read("P-shallow.txt"), await read("P-deep.txt")], MAX_DEGREES),
    S: joinTables([await read("S-shallow.txt"), await read("S-deep.txt")], MAX_DEGREES),
  };
  const body = `import type { TravelTable } from "./traveltimes.ts";

export const AK135: Record<"P" | "S", TravelTable> = ${JSON.stringify(tables)};
`;
  await writeFile(join(root, "packages/core/src/ak135.ts"), body);
  const missing = (table: typeof tables.P) => table.seconds.flat().filter((value) => value === null).length;
  console.log(`ak135: ${tables.P.depths.length} depths, 0 to ${MAX_DEGREES} degrees, ${missing(tables.P)} P and ${missing(tables.S)} S values missing`);
}
