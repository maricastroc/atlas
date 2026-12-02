import assert from "node:assert/strict";
import { test } from "node:test";
import { destination } from "@atlas/core";
import { cardMap } from "../src/identity/card-map.ts";

const view = { center: [142.37, 38.3] as [number, number], radiusDegrees: 28, sizePx: 500 };
const numbers = (path: string) => [...path.matchAll(/-?\d+(\.\d+)?/g)].map((match) => Number(match[0]));

test("puts the epicenter in the middle and the edge of the view on the edge of the disc", () => {
  const map = cardMap(view, []);
  assert.deepEqual(map.project(view.center)!.map((value) => Math.round(value)), [250, 250]);
  const [x, y] = map.project(destination(view.center, 90, 27.999))!;
  assert.ok(Math.abs(Math.hypot(x - 250, y - 250) - 250) < 0.5);
  assert.equal(map.project(destination(view.center, 90, 40)), null);
});

test("draws nothing from the far side and keeps a clipped country outside the visible disc", () => {
  const far = [-60, -40, -50, -40, -50, -30, -60, -30];
  const wide: number[] = [];
  for (let lon = 100; lon <= 200; lon += 2) wide.push(lon, 30);
  for (let lon = 200; lon >= 100; lon -= 2) wide.push(lon, 70);
  const map = cardMap(view, [far, wide]);
  assert.equal(map.land.length, 1);
  const values = numbers(map.land[0]!);
  for (let i = 0; i < values.length; i += 2) assert.ok(Math.hypot(values[i]! - 250, values[i + 1]! - 250) <= 250 / Math.sin((28 * Math.PI) / 180) * Math.sin((31.01 * Math.PI) / 180));
});
