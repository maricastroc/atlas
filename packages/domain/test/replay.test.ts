import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { scriptAt, travelSeconds } from "@atlas/core";
import { aftershocksUntil, packageCaption, quakeScript, replayCaption, replayPackage, type Fact, type MomentPage } from "../src/index.ts";

const DAY = 86_400_000;
const origin = Date.parse("2026-11-30T03:07:41Z");
const fact = (id: string, display: string): Fact => ({ id, display, basis: "observed", label: "", detail: "" });

describe("replay script", () => {
  it("gives a shallow sequence five chapters, with the aftershocks until the last one", () => {
    const replay = quakeScript({ time: origin, depthKm: 10, aftershocks: [origin + 3_600_000, origin + 1.9 * DAY], until: origin + 2 * DAY });
    assert.deepEqual(replay.chapters.map((chapter) => chapter.id), ["antes", "ruptura", "onda", "replicas", "depois"]);
    assert.equal(replay.total, 27);
    const replicas = replay.chapters[3]!;
    assert.equal(replicas.pace, "log");
    assert.ok(replicas.to >= 1.9 * 86_400 && replicas.to <= 2 * 86_400);
  });

  it("skips the aftershock chapter when there are none, and waits for a deep wave to reach the surface", () => {
    const replay = quakeScript({ time: origin, depthKm: 598, aftershocks: [], until: origin + 9 * DAY });
    assert.deepEqual(replay.chapters.map((chapter) => chapter.id), ["antes", "ruptura", "onda", "depois"]);
    assert.equal(replay.total, 19);
    assert.ok(Math.abs(replay.chapters[1]!.to - (travelSeconds("P", 0, 598)! + 6)) < 1e-9);
  });

  it("keeps sparse old aftershocks on screen with the log clock", () => {
    const sanriku = { time: origin, depthKm: null, aftershocks: [origin + 108 * DAY, origin + 959 * DAY], until: origin + 4000 * DAY };
    assert.ok(quakeScript(sanriku).chapters[3]!.to > 959 * 86_400);
  });
});

describe("replay captions", () => {
  const facts = [fact("magnitude", "9,1"), fact("foreshock", "7,3"), fact("foreshockLead", "2 dias"), fact("depth", "598 km")];

  it("tells each chapter from the facts of the moment", () => {
    const replay = quakeScript({ time: origin, depthKm: 598, aftershocks: [], until: origin + DAY });
    assert.equal(replayCaption(scriptAt(replay, 1), facts, 598), "2 dias antes, um tremor de magnitude 7,3 sacudiu a mesma região.");
    assert.equal(replayCaption(scriptAt(replay, 4), facts, 598), "A falha se rompe a 598 km de profundidade, com magnitude 9,1. A onda P leva 70 s para chegar à superfície.");
    assert.match(replayCaption(scriptAt(replay, 7), facts, 598), /^A onda P, a mais rápida/);
    assert.match(replayCaption(scriptAt(replay, 16), facts, 598), /^Mais longe do epicentro/);
    assert.equal(replayCaption(scriptAt(replay, 18), facts, 598), "Em 13 minutos, a onda P percorreu mais da metade do caminho até o outro lado do planeta.");
    assert.equal(replayCaption(scriptAt(replay, 4), facts, null), "A falha se rompe, com magnitude 9,1. O catálogo não registra a profundidade, então as ondas são calculadas como se o tremor fosse raso.");
    const sequence = [...facts, fact("largestAftershock", "6,0"), fact("largestAftershockDelay", "5 minutos")];
    assert.equal(replayCaption(scriptAt(replay, 18), sequence, 598), "A maior réplica, de magnitude 6,0, veio 5 minutos depois.");
  });
});

describe("aftershock counter", () => {
  it("counts only what the text counts", () => {
    const events = [{ time: origin, magnitude: 7.4 }, { time: origin + 60_000, magnitude: 4.2 }, { time: origin + 120_000, magnitude: 3.1 }, { time: origin + DAY, magnitude: 4 }];
    assert.equal(aftershocksUntil(events, origin, 4, origin + 2 * DAY), 2);
    assert.equal(aftershocksUntil(events, origin, 4, origin + 90_000), 1);
  });
});

describe("replay package", () => {
  const facts = [fact("magnitude", "7,4"), fact("depth", "10 km"), fact("countFloor", "4"), fact("largestAftershock", "6,0"), fact("largestAftershockDelay", "5 minutos")];
  const event = (id: string, minutes: number, magnitude: number) => ({ id, time: origin + minutes * 60_000, position: [178.7, 51.3] as [number, number], depthKm: 10, magnitude, sources: ["usgs" as const] });
  const page = {
    moment: { id: "usgs:test", anchor: { time: origin, position: [178.7, 51.3], depthKm: 10, magnitude: 7.4 } },
    description: { facts, lede: "lede" },
    events: [event("a", 0, 7.4), event("b", 5, 6), event("c", 90, 4.2), event("d", 1500, 3.1), event("e", 2800, 4.5)],
  } as unknown as Pick<MomentPage, "moment" | "description" | "events">;
  const stations = [{ code: "ANMO", position: [-106.46, 34.95] as [number, number] }, { code: "KONO", position: [9.6, 59.65] as [number, number] }];

  it("is the same byte for byte, whatever the order of the events", () => {
    const shuffled = { ...page, events: [...page.events].reverse() };
    assert.equal(JSON.stringify(replayPackage(page, stations)), JSON.stringify(replayPackage(shuffled, stations)));
  });

  it("ends the script at the last quake of the moment, not at the clock of the computer", () => {
    const replicas = replayPackage(page, stations).script.chapters.find((chapter) => chapter.id === "replicas")!;
    assert.equal(replicas.to, 2800 * 60);
  });

  it("gives the same captions as the scene does", () => {
    const replay = replayPackage(page, stations);
    for (let s = 0; s <= replay.script.total; s += 0.5) {
      const point = scriptAt(replay.script, s);
      assert.equal(packageCaption(replay, point), replayCaption(point, facts, 10), `${s}`);
    }
  });

  it("declares observed quakes and estimated arrivals", () => {
    const replay = replayPackage(page, stations);
    assert.deepEqual(replay.bases, { events: "observed", arrivals: "approximate", waves: "approximate" });
    assert.ok(replay.stations.every((station) => station.arrival !== null && station.arrival > 0));
  });
});
