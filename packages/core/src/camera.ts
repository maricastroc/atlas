import { wrapLongitude } from "./geo.ts";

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
