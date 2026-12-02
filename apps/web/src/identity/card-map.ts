import { DEG, smallCircle, type LonLat } from "@atlas/core";

type Vector = [number, number, number];

export interface CardView {
  center: LonLat;
  radiusDegrees: number;
  sizePx: number;
}

function frame(center: LonLat) {
  const lambda0 = center[0] * DEG;
  const phi0 = center[1] * DEG;
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  return ([lon, lat]: LonLat): Vector => {
    const lambda = lon * DEG - lambda0;
    const phi = lat * DEG;
    const cosPhi = Math.cos(phi);
    return [cosPhi * Math.sin(lambda), cosPhi0 * Math.sin(phi) - sinPhi0 * cosPhi * Math.cos(lambda), sinPhi0 * Math.sin(phi) + cosPhi0 * cosPhi * Math.cos(lambda)];
  };
}

function clipRing(points: Vector[], z0: number, closed: boolean): Vector[][] {
  const pieces: Vector[][] = [];
  let current: Vector[] = [];
  const count = closed ? points.length : points.length - 1;
  const cross = (a: Vector, b: Vector): Vector => {
    const t = (z0 - a[2]) / (b[2] - a[2]);
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), z0];
  };
  if (closed) {
    const first = points.findIndex((point) => point[2] >= z0);
    if (first < 0) return [];
    const ring = [...points.slice(first), ...points.slice(0, first)];
    const radius = Math.sqrt(1 - z0 * z0);
    const onEdge = ([x, y]: Vector): Vector => {
      const length = Math.hypot(x, y) || 1;
      return [(x / length) * radius, (y / length) * radius, z0];
    };
    const out: Vector[] = [];
    let exit: Vector | null = null;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const aIn = a[2] >= z0;
      const bIn = b[2] >= z0;
      if (aIn) out.push(a);
      if (aIn && !bIn) {
        exit = onEdge(cross(a, b));
        out.push(exit);
      }
      if (!aIn && bIn) {
        const entry = onEdge(cross(a, b));
        if (exit) {
          const from = Math.atan2(exit[1], exit[0]);
          let sweep = Math.atan2(entry[1], entry[0]) - from;
          if (sweep > Math.PI) sweep -= 2 * Math.PI;
          if (sweep < -Math.PI) sweep += 2 * Math.PI;
          const steps = Math.ceil(Math.abs(sweep) / (3 * DEG));
          for (let k = 1; k < steps; k++) {
            const angle = from + (sweep * k) / steps;
            out.push([Math.cos(angle) * radius, Math.sin(angle) * radius, z0]);
          }
        }
        out.push(entry);
        exit = null;
      }
    }
    return out.length >= 3 ? [out] : [];
  }
  for (let i = 0; i < count; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const aIn = a[2] >= z0;
    const bIn = b[2] >= z0;
    if (aIn) current.push(a);
    if (aIn && !bIn) {
      current.push(cross(a, b));
      pieces.push(current);
      current = [];
    }
    if (!aIn && bIn) current.push(cross(a, b));
  }
  const last = points[points.length - 1]!;
  if (last[2] >= z0) current.push(last);
  if (current.length >= 2) pieces.push(current);
  return pieces;
}

export function cardMap(view: CardView, land: readonly number[][]) {
  const rotate = frame(view.center);
  const k = view.sizePx / 2 / Math.sin(view.radiusDegrees * DEG);
  const half = view.sizePx / 2;
  const z0 = Math.cos(Math.min(89, view.radiusDegrees + 3) * DEG);
  const screen = ([x, y]: Vector) => `${(half + x * k).toFixed(1)},${(half - y * k).toFixed(1)}`;
  const path = (points: Vector[], closed: boolean) => `M${points.map(screen).join("L")}${closed ? "Z" : ""}`;
  const project = (point: LonLat): [number, number] | null => {
    const v = rotate(point);
    return v[2] >= Math.cos(view.radiusDegrees * DEG) ? [half + v[0] * k, half - v[1] * k] : null;
  };
  const shapes = land.flatMap((flat) => {
    const ring: LonLat[] = [];
    for (let i = 0; i < flat.length; i += 2) ring.push([flat[i]!, flat[i + 1]!]);
    return clipRing(ring.map(rotate), z0, true).map((piece) => path(piece, true));
  });
  const lines: string[] = [];
  for (let lon = -180; lon < 180; lon += 10) {
    const meridian: LonLat[] = [];
    for (let lat = -80; lat <= 80; lat += 2) meridian.push([lon, lat]);
    for (const piece of clipRing(meridian.map(rotate), z0, false)) lines.push(path(piece, false));
  }
  for (let lat = -80; lat <= 80; lat += 10) {
    const parallel: LonLat[] = [];
    for (let lon = -180; lon <= 180; lon += 2) parallel.push([lon, lat]);
    for (const piece of clipRing(parallel.map(rotate), z0, false)) lines.push(path(piece, false));
  }
  const ring = (center: LonLat, degrees: number) => clipRing(smallCircle(center, degrees, 240).map(rotate), z0, false).map((piece) => path(piece, false));
  return { land: shapes, graticule: lines, project, ring };
}
