import assert from "node:assert/strict";
import { test } from "node:test";
import { screenAt, script, scriptAt } from "../src/index.ts";

const replay = script([
  { id: "antes", screen: 3, from: -45, to: 0, pace: "linear" },
  { id: "onda", screen: 11, from: 12, to: 825, pace: "accelerate" },
  { id: "replicas", screen: 8, from: 825, to: 90 * 86_400, pace: "log" },
  { id: "depois", screen: 2, from: 90 * 86_400, to: 90 * 86_400, pace: "linear" },
]);

test("adds the screen time of every chapter", () => {
  assert.equal(replay.total, 24);
});

test("event time only moves forward as the screen time runs", () => {
  let previous = -Infinity;
  for (let s = 0; s <= replay.total; s += 0.01) {
    const point = scriptAt(replay, s);
    assert.ok(point.offset >= previous, `${s}`);
    previous = point.offset;
  }
});

test("starts each chapter where it says and clamps outside the script", () => {
  assert.equal(scriptAt(replay, 0).offset, -45);
  assert.equal(scriptAt(replay, 3).chapter.id, "onda");
  assert.equal(scriptAt(replay, 3).offset, 12);
  assert.equal(scriptAt(replay, -5).offset, -45);
  assert.equal(scriptAt(replay, 99).chapter.id, "depois");
});

test("the log clock gives each decade of time the same screen time", () => {
  const a = screenAt(replay, 8250)! - screenAt(replay, 825)!;
  const b = screenAt(replay, 82_500)! - screenAt(replay, 8250)!;
  assert.ok(Math.abs(a - b) < 1e-9);
});

test("screen time and event time are inverse", () => {
  for (const s of [0.5, 2.9, 4, 9.5, 13.9, 15, 19, 21.9]) {
    const point = scriptAt(replay, s);
    assert.ok(Math.abs(screenAt(replay, point.offset)! - s) < 1e-6, `${s}`);
  }
});

const keyed = script([
  { id: "onda", screen: 30, from: 12, to: 822, pace: "keys", keys: [[0, 12], [0.2, 48], [0.45, 90], [0.6, 160], [0.8, 300], [1, 822]] },
  { id: "depois", screen: 5, from: 822, to: 822, pace: "linear" },
]);

test("a keyed chapter passes through every key it was given", () => {
  for (const [progress, offset] of keyed.chapters[0]!.keys!) assert.ok(Math.abs(scriptAt(keyed, progress * 30).offset - offset) < 1e-9, `${progress}`);
});

test("a keyed chapter never runs the clock backwards, and the speed has no jumps", () => {
  let previous = -Infinity;
  let speed = 0;
  for (let s = 0.01; s <= 30; s += 0.01) {
    const offset = scriptAt(keyed, s).offset;
    assert.ok(offset >= previous - 1e-9, `${s}`);
    const next = (offset - previous) / 0.01;
    if (s > 0.05) assert.ok(Math.abs(next - speed) < Math.max(2, speed * 0.05), `${s}: ${speed} → ${next}`);
    speed = next;
    previous = offset;
  }
});

test("a keyed chapter can be found back from the event time", () => {
  for (const s of [0.3, 5, 12.5, 21, 29.9]) {
    const point = scriptAt(keyed, s);
    assert.ok(Math.abs(screenAt(keyed, point.offset)! - s) < 1e-6, `${s}`);
  }
});
