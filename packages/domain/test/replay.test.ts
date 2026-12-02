import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { screenAt, scriptAt, travelSeconds } from "@atlas/core";
import { aftershocksUntil, beatReached, captionAt, packageCaption, readingSeconds, REPLAY, replayPackage, replayStory, type Fact, type MomentPage, type ReplayInput } from "../src/index.ts";

const DAY = 86_400_000;
const origin = Date.parse("2026-11-30T03:07:41Z");
const fact = (id: string, display: string): Fact => ({ id, display, basis: "observed", label: "", detail: "" });

const story = (input: Partial<ReplayInput>) =>
  replayStory({
    time: origin,
    depthKm: 10,
    magnitude: 7.4,
    kind: "notable",
    ongoing: false,
    later: [],
    until: origin,
    facts: [fact("magnitude", "7,4"), fact("depth", "10 km")],
    firstArrival: 60,
    network: { total: 164, existing: 164 },
    ...input,
  });

const texts = (result: ReturnType<typeof replayStory>) => result.captions.map((caption) => caption.text).join("\n");
const beat = (result: ReturnType<typeof replayStory>, id: string) => result.captions.find((caption) => caption.beat === id);

describe("replay script", () => {
  it("gives a shallow sequence five chapters, with the aftershocks until the last one", () => {
    const replay = story({ kind: "sequence", later: [origin + 3_600_000, origin + 1.9 * DAY], until: origin + 2 * DAY, facts: [fact("magnitude", "7,4"), fact("depth", "10 km"), fact("largestAftershock", "6,0"), fact("largestAftershockDelay", "5 minutos")] });
    assert.deepEqual(replay.script.chapters.map((chapter) => chapter.id), ["antes", "ruptura", "onda", "replicas", "depois"]);
    const replicas = replay.script.chapters[3]!;
    assert.equal(replicas.pace, "log");
    assert.ok(replicas.to >= 1.9 * 86_400 && replicas.to <= 2 * 86_400);
  });

  it("skips the aftershock chapter when there are none, and waits for a deep wave to reach the surface", () => {
    const replay = story({ depthKm: 598, magnitude: 7.4, facts: [fact("magnitude", "7,4"), fact("depth", "598 km")] });
    assert.deepEqual(replay.script.chapters.map((chapter) => chapter.id), ["antes", "ruptura", "onda", "depois"]);
    assert.ok(replay.script.chapters[1]!.to >= travelSeconds("P", 0, 598)! + REPLAY.afterSurface - 1e-9);
    assert.match(beat(replay, "deep")!.text, /^Dessa profundidade, as primeiras ondas levam cerca de \d+ segundos para chegar à superfície\.$/);
  });

  it("keeps sparse old aftershocks on screen with the log clock", () => {
    const sanriku = story({ depthKm: null, kind: "sequence", later: [origin + 108 * DAY, origin + 959 * DAY], until: origin + 4000 * DAY });
    assert.ok(sanriku.script.chapters[3]!.to > 959 * 86_400);
  });

  it("never runs the rupture slower than the real clock", () => {
    const tohoku = story({ magnitude: 9.1, depthKm: 29, facts: [fact("magnitude", "9,1"), fact("depth", "29 km")] });
    const rupture = tohoku.script.chapters[1]!;
    assert.ok(rupture.to - rupture.from >= rupture.screen - 1e-9);
  });
});

describe("replay captions", () => {
  const cases: [string, Partial<ReplayInput>][] = [
    ["shallow", {}],
    ["deep", { depthKm: 631, magnitude: 8.2, facts: [fact("magnitude", "8,2"), fact("depth", "631 km")] }],
    ["no depth", { depthKm: null, magnitude: 9.5, facts: [fact("magnitude", "9,5")] }],
    ["great", { magnitude: 9.1, depthKm: 29, facts: [fact("magnitude", "9,1"), fact("depth", "29 km")] }],
    ["far stations", { firstArrival: 420 }],
    ["sequence", { kind: "sequence", later: [origin + 3_600_000, origin + 30 * DAY], until: origin + 30 * DAY }],
  ];

  it("gives every caption at least its reading time", () => {
    for (const [name, input] of cases) {
      const replay = story(input);
      replay.captions.forEach((caption, index) => {
        const next = replay.captions[index + 1]?.screen ?? replay.script.total;
        assert.ok(next - caption.screen >= readingSeconds(caption.text) - 0.01, `${name}: ${caption.beat}`);
      });
    }
  });

  it("explains each element only once it is on the globe", () => {
    for (const [name, input] of cases) {
      const replay = story(input);
      const depth = input.depthKm === undefined ? 10 : (input.depthKm ?? 0);
      const at = (id: string) => scriptAt(replay.script, beat(replay, id)!.screen).offset;
      assert.ok(at("p") >= travelSeconds("P", REPLAY.labelDegrees, depth)! - 1e-3, `${name}: P`);
      assert.ok(at("s") >= travelSeconds("S", REPLAY.labelDegrees, depth)! - 1e-3, `${name}: S`);
      assert.ok(at("stations") >= (input.firstArrival ?? 60) - 1e-3, `${name}: stations`);
      assert.ok(at("far") >= travelSeconds("P", REPLAY.farDegrees, depth)! - 1e-3, `${name}: far`);
    }
  });

  it("introduces the P and S waves in order, and says what the letters mean", () => {
    const replay = story({});
    const order = replay.captions.map((caption) => caption.beat);
    assert.ok(order.indexOf("energy") < order.indexOf("p") && order.indexOf("p") < order.indexOf("s") && order.indexOf("s") < order.indexOf("stations"));
    assert.match(beat(replay, "p")!.text, /ondas P, de primárias/);
    assert.match(beat(replay, "s")!.text, /ondas S, de secundárias/);
    assert.doesNotMatch(texts(replay), /mais forte/);
    for (const caption of replay.captions.slice(0, order.indexOf("p"))) assert.doesNotMatch(caption.text, /onda P|ondas P/);
  });

  it("speeds the wave chapter up smoothly", () => {
    const replay = story({});
    const wave = replay.script.chapters.findIndex((chapter) => chapter.id === "onda");
    let start = 0;
    for (let i = 0; i < wave; i++) start += replay.script.chapters[i]!.screen;
    const speed = (s: number) => (scriptAt(replay.script, s + 0.05).offset - scriptAt(replay.script, s).offset) / 0.05;
    let previous = 0;
    for (let s = start + 1; s < start + replay.script.chapters[wave]!.screen - 1; s += 1) {
      const now = speed(s);
      assert.ok(now >= previous * 0.8, `${s}: ${previous} → ${now}`);
      previous = now;
    }
  });

  it("tells the context from the moment, the closest reason first", () => {
    const parent = story({ magnitude: 4.8, facts: [fact("magnitude", "4,8"), fact("parentMagnitude", "6,0"), fact("parentDate", "27 de novembro de 2025"), fact("parentDistance", "38 km"), fact("historyMagnitude", "4,8"), fact("historyRadius", "300 km"), fact("historyLastYear", "agosto de 2026")] });
    assert.equal(beat(parent, "context")!.text, "Em 27 de novembro de 2025, um terremoto de magnitude 6,0 atingiu esta região, a 38 km daqui.");
    assert.match(beat(parent, "parent")!.text, /o Atlas estima que este seja uma réplica daquele terremoto de magnitude 6,0/);
    const foreshock = story({ facts: [fact("magnitude", "9,1"), fact("foreshock", "7,3"), fact("foreshockLead", "2 dias")] });
    assert.equal(beat(foreshock, "context")!.text, "2 dias antes, um tremor de magnitude 7,3 atingiu a mesma região.");
    const history = story({ magnitude: 4.8, facts: [fact("magnitude", "4,8"), fact("historyMagnitude", "4,8"), fact("historyRadius", "300 km"), fact("historyLastYear", "agosto de 2026")] });
    assert.equal(beat(history, "context")!.text, "Sem contar réplicas, o último terremoto dessa magnitude ou maior a até 300 km daqui foi em agosto de 2026.");
    const small = story({ magnitude: 4.2, facts: [fact("magnitude", "4,2"), fact("historyMagnitude", "4,5"), fact("historyRadius", "300 km"), fact("historyLastYear", "2019")] });
    assert.match(beat(small, "context")!.text, /de magnitude 4,5 ou maior/);
    const none = story({ facts: [fact("magnitude", "8,2"), fact("historyMagnitude", "8,2"), fact("historyRadius", "300 km"), fact("historySince", "1900"), fact("historyNone", "desde 1900")] });
    assert.equal(beat(none, "context")!.text, "Sem contar réplicas, nenhum terremoto dessa magnitude ou maior tinha sido registrado a até 300 km daqui desde 1900.");
    assert.equal(beat(story({ facts: [] }), "context")!.text, "A reconstituição começa 45 segundos antes do terremoto.");
  });

  it("says when the depth is unknown, and keeps a deep or a great rupture precise", () => {
    assert.match(texts(story({ depthKm: null, facts: [fact("magnitude", "9,5")] })), /O catálogo não informa a profundidade/);
    assert.ok(beat(story({ magnitude: 9.1, depthKm: 29 }), "extent"));
    assert.equal(beat(story({ magnitude: 8.2, depthKm: 631 }), "extent"), undefined);
    assert.equal(beat(story({ magnitude: 7.4 }), "extent"), undefined);
  });

  it("calls the aftershocks probable, and the members of a swarm never aftershocks", () => {
    const sequence = story({ kind: "sequence", later: [origin + 3_600_000], until: origin + DAY, facts: [fact("magnitude", "7,4"), fact("largestAftershock", "6,0"), fact("largestAftershockDelay", "5 minutos")] });
    assert.match(beat(sequence, "aftershocks")!.text, /São as réplicas\.$/);
    assert.match(beat(sequence, "association")!.text, /o Atlas estima que seja uma réplica/);
    assert.equal(beat(sequence, "largest")!.text, "A maior réplica, de magnitude 6,0, veio 5 minutos depois do terremoto principal.");
    const swarm = story({ kind: "swarm", later: [origin + 3_600_000], until: origin + DAY, facts: [fact("magnitude", "4,9"), fact("swarmCount", "7"), fact("swarmSpan", "10 horas")] });
    assert.deepEqual(swarm.script.chapters.map((chapter) => chapter.id), ["antes", "ruptura", "onda", "enxame", "depois"]);
    assert.doesNotMatch(texts(swarm).replace("Sem contar réplicas", ""), /réplica/);
    assert.match(texts(swarm), /O enxame reuniu 7 tremores registrados, ao longo de 10 horas\./);
  });

  it("says when a sequence is still going on", () => {
    const ongoing = story({ kind: "sequence", ongoing: true, later: [origin + 3_600_000], until: origin + DAY, facts: [fact("magnitude", "7,4"), fact("largestAftershock", "6,0"), fact("largestAftershockDelay", "5 minutos")] });
    assert.match(beat(ongoing, "largest")!.text, /^Até agora, a maior réplica/);
    assert.match(beat(ongoing, "ongoing")!.text, /ainda está em andamento/);
  });

  it("does not pretend that today's stations or instruments existed in an old quake", () => {
    const old = Date.parse("1933-03-02T17:31:00Z");
    const none = story({ time: old, until: old, network: { total: 164, existing: 0 } });
    assert.match(beat(none, "stations")!.text, /de hoje, que ainda não existiam em 1933/);
    assert.match(beat(none, "old")!.text, /^Em 1933, a rede mundial de sismógrafos era bem menor que a de hoje\./);
    const partial = story({ network: { total: 164, existing: 54 } });
    assert.match(beat(partial, "stations")!.text, /só 54 delas já funcionavam/);
    assert.match(beat(story({}), "stations")!.text, /pelo cálculo do Atlas, as ondas devem chegar lá/);
  });

  it("writes plain sentences, without dashes", () => {
    for (const [, input] of cases) assert.doesNotMatch(texts(story(input)), /[—–]/);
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
    moment: { id: "usgs:test", kind: "sequence", stage: "closed", anchor: { time: origin, position: [178.7, 51.3], depthKm: 10, magnitude: 7.4 } },
    description: { facts, lede: "lede" },
    events: [event("a", 0, 7.4), event("b", 5, 6), event("c", 90, 4.2), event("d", 1500, 3.1), event("e", 2800, 4.5)],
  } as unknown as Pick<MomentPage, "moment" | "description" | "events">;
  const stations = [
    { code: "ANMO", position: [-106.46, 34.95] as [number, number], since: Date.parse("1989-08-31T00:00:00Z") },
    { code: "KONO", position: [9.6, 59.65] as [number, number], since: Date.parse("2027-01-01T00:00:00Z") },
  ];

  it("is the same byte for byte, whatever the order of the events", () => {
    const shuffled = { ...page, events: [...page.events].reverse() };
    assert.equal(JSON.stringify(replayPackage(page, stations)), JSON.stringify(replayPackage(shuffled, stations)));
  });

  it("ends the script at the last quake of the moment, not at the clock of the computer", () => {
    const replicas = replayPackage(page, stations).script.chapters.find((chapter) => chapter.id === "replicas")!;
    assert.equal(replicas.to, 2800 * 60);
  });

  it("finds the caption of any instant by its place in the script", () => {
    const replay = replayPackage(page, stations);
    for (const caption of replay.captions) {
      const point = scriptAt(replay.script, caption.screen + 0.01);
      assert.equal(packageCaption(replay, point), caption.text);
      assert.equal(captionAt(replay, screenAt(replay.script, point.offset) ?? 0)?.beat, caption.chapter === "depois" ? captionAt(replay, point.screen)?.beat : caption.beat);
    }
    assert.ok(beatReached(replay, "p", replay.script.total));
    assert.ok(!beatReached(replay, "stations", 0));
  });

  it("counts the stations that existed at the time of the quake", () => {
    assert.deepEqual(replayPackage(page, stations).network, { total: 2, existing: 1 });
  });

  it("declares observed quakes, estimated arrivals and calculated aftershocks", () => {
    const replay = replayPackage(page, stations);
    assert.deepEqual(replay.bases, { events: "observed", arrivals: "approximate", waves: "approximate", association: "calculated" });
    assert.ok(replay.stations.every((station) => station.arrival !== null && station.arrival > 0));
  });

  it("gives no aftershock chapter to a quake without a counting floor", () => {
    const notable = { ...page, moment: { ...page.moment, kind: "notable" }, description: { ...page.description, facts: facts.filter((entry) => entry.id !== "countFloor") } } as typeof page;
    assert.ok(!replayPackage(notable, stations).script.chapters.some((chapter) => chapter.id === "replicas"));
  });
});
