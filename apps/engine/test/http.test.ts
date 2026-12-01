import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequest, decimal, whole } from "../src/http.ts";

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
