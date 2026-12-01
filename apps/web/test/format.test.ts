import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ago, span } from "../src/vigilia/format.ts";

const MINUTE = 60_000;
const plain = (text: string) => text.replace(/\u00a0/g, " ");

describe("how long ago", () => {
  it("rounds the whole span before splitting it, so it never says 60 min", () => {
    assert.equal(plain(ago((16 * 60 + 59.6) * MINUTE)), "há 17 h");
    assert.equal(plain(ago((65 * 60 + 59) * MINUTE)), "há 3 dias");
    assert.equal(plain(ago(59.6 * MINUTE)), "há 1 h");
    assert.equal(plain(ago((2 * 60 + 11) * MINUTE)), "há 2 h 11 min");
    assert.equal(plain(ago(10 * 60 * MINUTE + 31 * MINUTE)), "há 11 h");
    assert.equal(ago(20_000), "agora");
  });

  it("moves to days, months and years for old moments", () => {
    assert.equal(plain(span(3 * 86_400_000)), "3 dias");
    assert.equal(plain(span(400 * 86_400_000)), "13 meses");
    assert.equal(plain(span(3500 * 3_600_000)), "5 meses");
    assert.equal(plain(span(3 * 365.25 * 86_400_000)), "3 anos");
  });

  it("keeps the number and the unit together", () => {
    assert.match(ago(5 * MINUTE), /^há 5\u00a0min$/);
  });
});
