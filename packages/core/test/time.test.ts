import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { computeFrame } from "../src/frame.ts";
import { createOrbit } from "../src/orbit.ts";
import { createClock, DAY, HOUR, MINUTE } from "../src/time.ts";

function fakeReal(start: number) {
  let now = start;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

const T0 = Date.parse("2026-11-29T17:00:00Z");

describe("clock", () => {
  it("follows real time when live", () => {
    const real = fakeReal(T0);
    const clock = createClock({ realNow: real.now });
    real.advance(5000);
    assert.equal(clock.now(), T0 + 5000);
    assert.ok(clock.isLive());
  });

  it("freezes on scrub and resumes live on demand", () => {
    const real = fakeReal(T0);
    const clock = createClock({ realNow: real.now });
    clock.scrubTo(T0 - 3 * HOUR);
    real.advance(10 * MINUTE);
    assert.equal(clock.now(), T0 - 3 * HOUR);
    clock.goLive();
    assert.equal(clock.now(), T0 + 10 * MINUTE);
  });

  it("plays at a rate without jumping when the rate changes", () => {
    const real = fakeReal(T0);
    const clock = createClock({ realNow: real.now, start: T0 });
    clock.play(60);
    real.advance(1000);
    assert.equal(clock.now(), T0 + MINUTE);
    const before = clock.now();
    clock.play(600);
    assert.equal(clock.now(), before);
    real.advance(1000);
    assert.equal(clock.now(), before + 10 * MINUTE);
  });

  it("clamps scrubbing and stops playback at the bounds", async () => {
    const real = fakeReal(T0);
    const clock = createClock({ realNow: real.now, bounds: (now) => ({ min: now - DAY, max: now + 3 * HOUR }) });
    clock.scrubTo(T0 - 2 * DAY);
    assert.equal(clock.now(), T0 - DAY);
    clock.scrubTo(T0 + 2 * HOUR);
    clock.play(3600);
    real.advance(2000);
    assert.equal(clock.now(), T0 + 2000 + 3 * HOUR);
    await Promise.resolve();
    assert.equal(clock.state().mode, "paused");
  });

  it("notifies subscribers", () => {
    const clock = createClock({ realNow: fakeReal(T0).now });
    let calls = 0;
    const off = clock.subscribe(() => calls++);
    clock.scrubTo(T0 - HOUR);
    clock.goLive();
    off();
    clock.pause();
    assert.equal(calls, 2);
  });
});

describe("frame synchronization", () => {
  const elements = JSON.parse(readFileSync(new URL("../../../fixtures/celestrak/iss-25544.omm.json", import.meta.url), "utf8"))[0];
  const orbit = createOrbit(elements);

  it("computes sun, station and quake window at the same instant", () => {
    const frame = computeFrame(T0, orbit);
    assert.equal(frame.solar.time, T0);
    assert.equal(frame.station?.time, T0);
    assert.equal(frame.quakeWindow.to, T0);
    assert.equal(frame.quakeWindow.from, T0 - DAY);
  });

  it("gives identical frames for the same clock time", () => {
    const real = fakeReal(T0);
    const a = createClock({ realNow: real.now, start: T0 - HOUR });
    const b = createClock({ realNow: real.now, start: T0 - HOUR });
    assert.deepEqual(computeFrame(a.now(), orbit), computeFrame(b.now(), orbit));
  });

  it("moves every layer together when the clock is scrubbed", () => {
    const clock = createClock({ realNow: fakeReal(T0).now, start: T0 });
    const before = computeFrame(clock.now(), orbit);
    clock.scrubTo(T0 + 30 * MINUTE);
    const after = computeFrame(clock.now(), orbit);
    assert.ok(Math.abs(after.solar.subsolar[0] - before.solar.subsolar[0] + 7.5) < 0.01);
    assert.notDeepEqual(after.station?.position, before.station?.position);
    assert.equal(after.quakeWindow.to - before.quakeWindow.to, 30 * MINUTE);
  });
});
