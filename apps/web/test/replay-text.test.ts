import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { replayStory, type ReplayPackage } from "@atlas/domain";
import { paceLabel, replayClock, timecode } from "../src/vigilia/format.ts";
import { replayStatLine } from "../src/vigilia/replay-text.ts";

describe("the replay clock", () => {
  it("says on which side of the quake it is, without a sign to decode", () => {
    assert.deepEqual(replayClock(-27.4), { value: "00:00:27", relation: "antes do terremoto" });
    assert.deepEqual(replayClock(0.4), { value: "00:00:00", relation: "início do terremoto" });
    assert.deepEqual(replayClock(227), { value: "00:03:47", relation: "após o terremoto" });
    assert.equal(replayClock(5 * 86_400).value, "5 dias");
    assert.equal(replayClock(2.9 * 365.25 * 86_400).value, "2,9 anos");
    assert.equal(timecode(227), "00:03:47 · após o terremoto");
  });

  it("names the pace in words, and the long compressions by what a second stands for", () => {
    assert.equal(paceLabel(0, false, false, true), "Preparando a reconstituição");
    assert.equal(paceLabel(68, true, true), "Fim da reconstituição");
    assert.equal(paceLabel(68, false, false), "Pausado");
    assert.equal(paceLabel(0, true, false), "Relógio parado");
    assert.equal(paceLabel(1.1, true, false), "Tempo real");
    assert.equal(paceLabel(68.4, true, false), "Reprodução acelerada · 68×");
    assert.equal(paceLabel(5 * 86_400, true, false), "Cada segundo da reprodução representa 5 dias");
  });
});

describe("the line under the caption", () => {
  const origin = Date.parse("2026-11-30T03:07:41Z");
  const build = (network: { total: number; existing: number }, kind: "notable" | "sequence" | "swarm" = "sequence") => {
    const story = replayStory({ time: origin, depthKm: 10, magnitude: 7.4, kind, ongoing: false, later: [origin + 3_600_000], until: origin + 86_400_000, facts: [], firstArrival: 60, network });
    return { ...story, aftershocks: { floor: kind === "swarm" ? null : 4, label: kind === "swarm" ? null : "4" }, network } as Pick<ReplayPackage, "script" | "captions" | "aftershocks" | "network">;
  };
  const screenOf = (replay: ReturnType<typeof build>, beat: string) => replay.captions.find((caption) => caption.beat === beat)!.screen;
  const line = (replay: ReturnType<typeof build>, chapter: "onda" | "replicas" | "enxame" | "depois", screen: number, reached = 45, aftershocks = 12, inherited = false) => replayStatLine({ replay, chapter, screen, reached, aftershocks, at: origin + 86_400_000, inherited, timeZone: "UTC" });

  it("stays quiet until the stations are introduced, then says the arrivals are estimated", () => {
    const replay = build({ total: 164, existing: 164 });
    assert.equal(line(replay, "onda", screenOf(replay, "stations") - 0.5), null);
    assert.deepEqual(line(replay, "onda", screenOf(replay, "stations")), { basis: "approximate", text: "Estima-se que as primeiras ondas já tenham alcançado 45 das 164 estações de monitoramento sísmico." });
    assert.match(line(replay, "onda", screenOf(replay, "stations"), 0)!.text, /ainda não tenham alcançado nenhuma/);
  });

  it("speaks of today's stations in the conditional for an old quake", () => {
    const replay = build({ total: 164, existing: 54 });
    assert.equal(line(replay, "onda", screenOf(replay, "stations"))!.text, "Pelo cálculo, as primeiras ondas teriam alcançado 45 das 164 estações de hoje.");
  });

  it("counts probable aftershocks as a calculation, and never calls the members of a swarm aftershocks", () => {
    const replay = build({ total: 164, existing: 164 });
    assert.deepEqual(line(replay, "replicas", 0, 45, 4574), { basis: "calculated", text: "4.574 prováveis réplicas de magnitude 4 ou mais até 1 de dezembro de 2026" });
    assert.equal(line(replay, "replicas", 0, 45, 1)!.text, "1 provável réplica de magnitude 4 ou mais até 1 de dezembro de 2026");
    assert.equal(line(replay, "replicas", 0, 45, 3, true)!.text, "3 tremores de magnitude 4 ou mais depois deste, até 1 de dezembro de 2026");
    const swarm = build({ total: 164, existing: 164 }, "swarm");
    assert.equal(line(swarm, "enxame", 0, 45, 6)!.text, "6 tremores do enxame depois deste, até 1 de dezembro de 2026");
  });
});
