import { angularDistance, lonLatToUnit, unitToLonLat, wrapLongitude, type LonLat, type Vec3 } from "./geo.ts";

export interface CameraPose {
  lon: number;
  lat: number;
  rangeKm: number;
  heading: number;
  tilt: number;
}

export interface CameraKeyframe extends CameraPose {
  t: number;
}

const smootherstep = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

const lerpAngle = (a: number, b: number, f: number) => {
  let delta = b - a;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return a + delta * f;
};

export function cameraDuration(script: CameraKeyframe[]): number {
  return script[script.length - 1]?.t ?? 0;
}

export function cameraAt(script: CameraKeyframe[], seconds: number, loop = false): CameraPose {
  const first = script[0];
  const last = script[script.length - 1];
  if (!first || !last) throw new Error("empty camera script");
  const duration = last.t;
  const t = loop && duration > 0 ? ((seconds % duration) + duration) % duration : Math.min(Math.max(seconds, 0), duration);
  let i = 0;
  while (i < script.length - 2 && script[i + 1]!.t <= t) i++;
  const a = script[i]!;
  const b = script[i + 1] ?? a;
  const span = b.t - a.t;
  const f = span > 0 ? smootherstep(Math.min(1, Math.max(0, (t - a.t) / span))) : 0;
  return {
    lon: wrapLongitude(lerpAngle(a.lon, b.lon, f)),
    lat: a.lat + (b.lat - a.lat) * f,
    rangeKm: a.rangeKm * Math.pow(b.rangeKm / a.rangeKm, f),
    heading: lerpAngle(a.heading, b.heading, f),
    tilt: a.tilt + (b.tilt - a.tilt) * f,
  };
}

function slerp(a: LonLat, b: LonLat, f: number): LonLat {
  const u = lonLatToUnit(a);
  const v = lonLatToUnit(b);
  const omega = Math.acos(Math.min(1, Math.max(-1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
  if (omega < 1e-6 || Math.PI - omega < 1e-6) return [wrapLongitude(lerpAngle(a[0], b[0], f)), a[1] + (b[1] - a[1]) * f];
  const k0 = Math.sin((1 - f) * omega) / Math.sin(omega);
  const k1 = Math.sin(f * omega) / Math.sin(omega);
  const mixed: Vec3 = [u[0] * k0 + v[0] * k1, u[1] * k0 + v[1] * k1, u[2] * k0 + v[2] * k1];
  return unitToLonLat(mixed);
}

export function flightSeconds(from: CameraPose, to: CameraPose): number {
  const arc = angularDistance([from.lon, from.lat], [to.lon, to.lat]) / 180;
  const zoom = Math.abs(Math.log2(to.rangeKm / from.rangeKm)) / 4;
  return 1.6 + 2.6 * Math.min(1, arc * 1.5) + 0.9 * Math.min(1, zoom);
}

export function flightPose(from: CameraPose, to: CameraPose, progress: number, lift = 1): CameraPose {
  const f = smootherstep(Math.min(1, Math.max(0, progress)));
  const arc = angularDistance([from.lon, from.lat], [to.lon, to.lat]) / 180;
  const [lon, lat] = slerp([from.lon, from.lat], [to.lon, to.lat], f);
  const direct = from.rangeKm * Math.pow(to.rangeKm / from.rangeKm, f);
  const middle = Math.sqrt(from.rangeKm * to.rangeKm);
  const peak = Math.max(middle, Math.max(from.rangeKm, to.rangeKm) * (1 + 1.1 * lift * arc), 26000 * Math.min(1, arc * 1.6) * lift);
  const bump = Math.pow(Math.sin(Math.PI * f), 2);
  const tiltDip = 1 - 0.55 * bump * Math.min(1, arc * 2);
  return {
    lon: wrapLongitude(lon),
    lat,
    rangeKm: direct * Math.pow(peak / middle, bump),
    heading: lerpAngle(from.heading, to.heading, f),
    tilt: (from.tilt + (to.tilt - from.tilt) * f) * tiltDip,
  };
}
