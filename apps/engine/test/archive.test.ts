import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Moment } from "@atlas/domain";
import { archiveEvents, archiveId, type ArchiveRecord } from "../src/archive.ts";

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
  it("names archive moments by their UTC minute", () => {
    assert.equal(archiveId(record().moment), "a-201103110546");
    assert.equal(archiveId({ ...record().moment, anchor: { ...record().moment.anchor, time: at("1960-05-22T19:11:00Z") } }), "a-196005221911");
  });

  it("gives every member event a unique id and keeps the anchor id for the main quake", () => {
    const events = archiveEvents(record());
    assert.equal(new Set(events.map((event) => event.id)).size, events.length);
    assert.deepEqual(events.filter((event) => event.id === "a-201103110546").map((event) => event.magnitude), [9.1]);
    assert.ok(events.every((event) => event.sources[0] === "usgs" && event.depthKm === null));
  });
});
