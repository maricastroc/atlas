import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { indexHistory } from "@atlas/domain";
import { historyObservations } from "../src/archive.ts";
import { catalogDue, catalogFixture, catalogLate, parseCatalogCsv } from "../src/history-catalog.ts";

const DAY = 86_400_000;
const csv = `time,latitude,longitude,depth,mag,magType,nst,gap,dmin,rms,net,id,updated,place,type
1900-01-05T19:00:00.000Z,-3,102,,7,ms,,,,,cent,cent1,2025-04-18T00:16:56.005Z,"Southern Sumatra, Indonesia",earthquake
2011-03-11T05:46:24.120Z,38.297,142.373,29,9.1,mww,541,9.5,,1.09,official,official2011,2024-03-07T00:13:00.000Z,"2011 Great Tohoku Earthquake, Japan",earthquake
1994-06-09T00:33:16.230Z,-13.841,-67.553,631.3,8.2,mw,,,,,us,usp00068pv,2022-04-25T00:00:00.000Z,"northern Bolivia",earthquake
1994-06-09T00:40:00.000Z,abc,1,10,5,mb,,,,,us,bad,2022-04-25T00:00:00.000Z,"nowhere",earthquake`;

describe("history catalog", () => {
  it("keeps the depth the USGS publishes and leaves it empty when there is none", () => {
    const rows = parseCatalogCsv(csv);
    assert.equal(rows.length, 3);
    assert.equal(rows[0]!.depthKm, null);
    assert.equal(rows[1]!.depthKm, 29);
    assert.equal(rows[2]!.depthKm, 631.3);
  });

  it("stores the depth as a fifth column that the archive reads back", () => {
    const fixture = catalogFixture(parseCatalogCsv(csv), "2026-12-02");
    assert.deepEqual(fixture.columns, ["lon", "lat", "magnitude", "minutesSinceEpoch", "depthKm"]);
    const history = indexHistory(fixture);
    const observations = historyObservations(history, Date.parse("2026-12-02"));
    const depth = (iso: string) => observations.find((observation) => observation.time === Math.round(Date.parse(iso) / 60_000) * 60_000)!.depthKm;
    assert.equal(depth("1900-01-05T19:00:00Z"), null);
    assert.ok(Math.abs(depth("1994-06-09T00:33:16Z")! - 631.3) < 0.01);
  });

  it("asks for an update after 31 days and calls it late after 45", () => {
    const to = Date.parse("2026-12-02");
    assert.equal(catalogDue(to, to + 31 * DAY), false);
    assert.equal(catalogDue(to, to + 32 * DAY), true);
    assert.equal(catalogLate(to, to + 45 * DAY), false);
    assert.equal(catalogLate(to, to + 46 * DAY), true);
  });
});
