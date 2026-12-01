import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";
import { normalizeEmsc, normalizeUsgs } from "@atlas/domain";
import { detectIn, loadContextData } from "../src/detection.ts";
import { reviewReport } from "../src/report.ts";

const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");
const packed = async (path: string) => gunzipSync(await readFile(join(fixtures, "month", path))).toString("utf8");

describe("review report", () => {
  it("lists the moments of the saved 30 days with the reason for each one", async () => {
    const observations = [...normalizeUsgs(await packed("usgs-2026-11-30.geojson.gz")).observations, ...normalizeEmsc(await packed("emsc-2026-11-30.json.gz")).observations];
    const now = Date.parse("2026-11-30T12:00:00Z");
    const result = detectIn(observations, await loadContextData(fixtures), now);
    const report = reviewReport(result.moments, result.feed, { now, days: 30, events: result.events, origin: "teste", withheld: result.withheld });
    const row = (fragment: string) => report.split("\n").find((line) => line.includes(fragment)) ?? "";
    assert.match(row("Manhattan Beach"), /Sequência \| 5,0 .*réplicas.*perto de gente \(\d+,\d milhões de pessoas a até 5\d km\).*\| sim \| em andamento \|/);
    assert.match(row("Watson Lake"), /Notável \| 5,1 .*raro ali \(um assim a cada 429 anos na região\)/);
    const [list, held] = report.split("## Enxames candidatos, não publicados");
    assert.match(held!, /Enxame \| 5,4 \| 170 km NW of Tobelo.*enxame \(\d+ tremores de 4,4 ou mais em \d+ h/);
    assert.equal(list!.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| Quando")).length, result.moments.length);
    assert.match(report, /A quantidade é resultado dos critérios, não um alvo/);
  });
});
