import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Moment } from "@atlas/domain";
import { archiveEvents, archiveIds, fromLiveFeed, type ArchiveRecord } from "../src/archive.ts";

const at = (iso: string) => Date.parse(iso);

function record(): ArchiveRecord {
  const time = at("2011-03-11T05:46:00Z");
  const moment = {
    id: "a-201103110546",
    kind: "sequence",
    stage: "closed",
    reasons: ["sequence", "strong"],
    score: 1,
    factors: { intensity: 1, localRarity: 1, exposure: 1, confidence: 1 },
    anchor: { eventId: "a-201103110546", time, position: [142.4, 38.3], depthKm: null, magnitude: 9.1, place: null, sources: ["usgs"], review: "reviewed" },
    openedAt: time - 3 * 86_400_000,
    updatedAt: time + 86_400_000,
    eventCount: 4,
    observationKeys: [],
    evidence: {},
    revision: 1,
  } satisfies Moment;
  return {
    moment,
    members: [
      [time - 3 * 86_400_000, 142.8, 38.4, 7.3],
      [time, 142.4, 38.3, 9.1],
      [time + 60_000, 142.9, 37.9, 6.1],
      [time + 60_000, 141.9, 36.4, 6.0],
    ],
  };
}

describe("archive", () => {
  it("names archive moments by their UTC minute, and by place when two share a minute, whatever the order", () => {
    const tohoku = record().moment;
    const valdivia = { ...tohoku, anchor: { ...tohoku.anchor, time: at("1960-05-22T19:11:00Z") } };
    const twin = { ...tohoku, anchor: { ...tohoku.anchor, position: [-72.5, -15.2] as [number, number] } };
    const ids = archiveIds([tohoku, valdivia, twin]);
    assert.equal(ids.get(valdivia), "a-196005221911");
    assert.equal(ids.get(tohoku), "a-201103110546-38n142e");
    assert.equal(ids.get(twin), "a-201103110546-15s72w");
    const reversed = archiveIds([twin, valdivia, tohoku]);
    assert.equal(reversed.get(tohoku), ids.get(tohoku));
    const same = { ...tohoku, anchor: { ...tohoku.anchor, magnitude: 7.1 } };
    assert.deepEqual([...archiveIds([tohoku, same]).values()].sort(), ["a-201103110546-38n142e-m71", "a-201103110546-38n142e-m91"]);
  });

  it("gives every member event a unique id and keeps the anchor id for the main quake", () => {
    const events = archiveEvents(record());
    assert.equal(new Set(events.map((event) => event.id)).size, events.length);
    assert.deepEqual(events.filter((event) => event.id === "a-201103110546").map((event) => event.magnitude), [9.1]);
    assert.ok(events.every((event) => event.sources[0] === "usgs" && event.depthKm === null));
  });
});

describe("where the archive ends", () => {
  const DAY = 86_400_000;
  const firstCollection = at("2026-11-30T18:40:00Z");

  it("starts the live side at the quakes the feeds brought, up to 30 days old", () => {
    assert.equal(fromLiveFeed({ eventTime: firstCollection - 30 * DAY, firstSeenAt: firstCollection }), true);
    assert.equal(fromLiveFeed({ eventTime: firstCollection - 60_000, firstSeenAt: firstCollection }), true);
  });

  it("ignores late revisions of older quakes, so the archive does not shrink", () => {
    assert.equal(fromLiveFeed({ eventTime: at("2026-10-06T18:34:31Z"), firstSeenAt: at("2026-12-01T19:04:07Z") }), false);
    assert.equal(fromLiveFeed({ eventTime: at("2026-10-27T23:14:17Z"), firstSeenAt: at("2026-12-02T00:36:21Z") }), false);
  });
});

