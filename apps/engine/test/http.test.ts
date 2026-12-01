import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequest, decimal, isCurrent, summarizeDay, whole } from "../src/http.ts";

describe("query parameters", () => {
  const query = (text: string) => new URLSearchParams(text);

  it("truncates whole numbers instead of failing with 12.5", () => {
    assert.equal(whole(query("limit=12.5"), "limit", 12, 1, 40), 12);
    assert.equal(whole(query("hours=1.5"), "hours", 27, 1, 168), 1);
  });

  it("keeps values inside their range and uses the default when missing", () => {
    assert.equal(whole(query("limit=900"), "limit", 12, 1, 40), 40);
    assert.equal(decimal(query("minmag="), "minmag", 6.5, 4.5, 10), 6.5);
    assert.equal(decimal(query(""), "minmag", 6.5, 4.5, 10), 6.5);
  });

  it("answers bad input with a 400, not a 500", () => {
    assert.throws(() => whole(query("limit=abc"), "limit", 12, 1, 40), BadRequest);
    assert.throws(() => decimal(query("lat=NaN"), "lat", 0, -90, 90), BadRequest);
  });
});

describe("now", () => {
  const HOUR = 3_600_000;
  const now = Date.UTC(2026, 11, 1, 19, 0);
  const at = (hoursAgo: number, magnitude: number) => ({ time: now - hoursAgo * HOUR, magnitude, position: [0, 0] as [number, number] });

  it("counts exactly the 24 hours the text names, from the edge to now", () => {
    const day = summarizeDay([at(24, 3), at(24 + 1 / 3_600_000, 6), at(0, 2.5), at(-1 / 3_600_000, 5), at(1, 2.4)], now, () => "no lugar");
    assert.equal(day.count, 2);
    assert.equal(day.from, now - 24 * HOUR);
    assert.equal(day.to, now);
    assert.equal(day.largest?.magnitude, 3);
  });

  it("counts the strong ones inside the same window and names the place of the largest", () => {
    const day = summarizeDay([at(2, 4.5), at(3, 5.2), at(30, 7)], now, (_, magnitude) => `perto de M${magnitude}`);
    assert.equal(day.strong, 2);
    assert.equal(day.largest?.where, "perto de M5.2");
  });

  it("keeps a sequence current while its last tremor is less than 48 hours old", () => {
    const anchor = { time: now - 40 * HOUR, position: [0, 0] as [number, number], eventId: "x", depthKm: 10, magnitude: 7.4, place: null, sources: [], review: "reviewed" as const };
    assert.equal(isCurrent({ stage: "ongoing", anchor }, now - 20 * HOUR, now), true);
    assert.equal(isCurrent({ stage: "ongoing", anchor }, now - 48 * HOUR, now), false);
    assert.equal(isCurrent({ stage: "closed", anchor }, now - 1 * HOUR, now), false);
    assert.equal(isCurrent({ stage: "closed", anchor: { ...anchor, time: now - 23 * HOUR } }, now - 23 * HOUR, now), true);
  });
});
