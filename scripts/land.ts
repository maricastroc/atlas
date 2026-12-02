import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

const root = join(import.meta.dirname, "..");
const TOLERANCE = 0.08;

type Ring = [number, number][];

function simplifyClosed(points: Ring, tolerance: number): Ring {
  const [fx, fy] = points[0]!;
  let far = 0;
  points.forEach(([x, y], i) => {
    if (Math.hypot(x - fx, y - fy) > Math.hypot(points[far]![0] - fx, points[far]![1] - fy)) far = i;
  });
  if (far === 0) return [];
  return [...simplify(points.slice(0, far + 1), tolerance).slice(0, -1), ...simplify(points.slice(far), tolerance)];
}

function simplify(points: Ring, tolerance: number): Ring {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = points[a]!;
    const [bx, by] = points[b]!;
    const length = Math.hypot(bx - ax, by - ay) || 1e-12;
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i]!;
      const distance = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
      if (distance > worst) {
        worst = distance;
        at = i;
      }
    }
    if (worst > tolerance) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const data = JSON.parse(gunzipSync(await readFile(join(root, "fixtures/naturalearth/countries.json.gz"))).toString("utf8")) as { source: string; license: string; countries: { polygons: number[][][] }[] };
const rings: number[][] = [];
for (const country of data.countries) {
  for (const polygon of country.polygons) {
    const flat = polygon[0]!;
    const ring: Ring = [];
    for (let i = 0; i < flat.length; i += 2) ring.push([flat[i]!, flat[i + 1]!]);
    const simple = simplifyClosed(ring, TOLERANCE);
    if (simple.length >= 4) rings.push(simple.flat().map((value) => Math.round(value * 100) / 100));
  }
}
const body = JSON.stringify({ source: `${data.source}, simplified to ${TOLERANCE} degrees`, license: data.license, rings });
await writeFile(join(root, "apps/web/src/identity/land.json"), body);
console.log(`${rings.length} rings, ${(body.length / 1024).toFixed(0)} KB`);
