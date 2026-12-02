import {
  angularDistance,
  DAY,
  DEG,
  EARTH_RADIUS_KM,
  flightPose,
  flightSeconds,
  travelSeconds,
  waveFrontDegrees,
  wrapLongitude,
  type CameraPose,
  type Clock,
  type LonLat,
} from "@atlas/core";
import { mixLook, type Look } from "../engines/maplibre/looks";
import type { GlobeEngine, Padding, SeismicStation } from "../engines/types";

const smooth = (x: number) => {
  const f = Math.min(1, Math.max(0, x));
  return f * f * f * (f * (f * 6 - 15) + 10);
};
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const mixPadding = (a: Padding, b: Padding, f: number): Padding => ({
  left: mix(a.left, b.left, f),
  top: mix(a.top, b.top, f),
  right: mix(a.right, b.right, f),
  bottom: mix(a.bottom, b.bottom, f),
});

function timePath(from: number, to: number): (f: number) => number {
  const delta = to - from;
  if (Math.abs(delta) <= 1.5 * DAY) return (f) => from + delta * f;
  let wrapped = ((delta % DAY) + DAY) % DAY;
  if (wrapped > DAY / 2) wrapped -= DAY;
  return (f) => (f >= 1 ? to : from + wrapped * f);
}

export const REPLAY_END_SECONDS = 673;
const REPLAY_LEAD = 2.2;
const REPLAY_RAMP = 8;

export function replaySimSeconds(elapsed: number): number {
  if (elapsed < REPLAY_LEAD) return -18 + (18 / REPLAY_LEAD) * elapsed;
  const u = elapsed - REPLAY_LEAD;
  if (u < REPLAY_RAMP) return 6 * u + (44 / (2 * REPLAY_RAMP)) * u * u;
  return 6 * REPLAY_RAMP + 22 * REPLAY_RAMP + 50 * (u - REPLAY_RAMP);
}

export function replayPose(close: CameraPose, origin: LonLat, seconds: number, elapsed: number, depthKm = 0): CameraPose {
  const front = waveFrontDegrees("P", seconds, depthKm) ?? 0;
  const theta = front * DEG;
  const follow = Math.min(17500, EARTH_RADIUS_KM * (Math.cos(theta) + 4.7 * Math.sin(theta) - 1));
  const settle = smooth(front / 24);
  const push = seconds < 0 ? 1 - 0.035 * Math.min(elapsed, REPLAY_LEAD) : 1 - 0.035 * REPLAY_LEAD;
  return {
    lon: wrapLongitude(mix(close.lon, origin[0], settle)),
    lat: mix(close.lat, origin[1], settle),
    rangeKm: Math.max(close.rangeKm * push, follow),
    heading: close.heading * (1 - settle),
    tilt: close.tilt * (1 - settle),
  };
}

export interface ReplayFrame {
  seconds: number;
  pDegrees: number | null;
  sDegrees: number | null;
  reached: number;
  done: boolean;
}

export interface Flight {
  to: CameraPose;
  padding?: Padding;
  time?: number;
  seconds?: number;
  lift?: number;
}

type Task = { step: (now: number) => boolean; finish: (completed: boolean) => void };

export interface DirectorOptions {
  engine: GlobeEngine;
  clock: Clock;
  padding: Padding;
  looks: { vigilia: Look; prancha: Look };
  onPage: (color: string) => void;
  onReplay: (frame: ReplayFrame) => void;
  still: boolean;
}

export function createDirector({ engine, clock, padding: initialPadding, looks, onPage, onReplay, still }: DirectorOptions) {
  let padding = initialPadding;
  let lookMix = 0;
  let lastTouch = -Infinity;
  let lastTick = 0;
  let drift = !still;
  const tasks = new Map<string, Task>();

  const run = (channel: string, step: (now: number) => boolean) =>
    new Promise<boolean>((resolve) => {
      tasks.get(channel)?.finish(false);
      tasks.set(channel, { step, finish: resolve });
    });

  const applyLook = (f: number) => {
    lookMix = f;
    const look = mixLook(looks.vigilia, looks.prancha, f);
    engine.setLook?.(look);
    onPage(look.page);
  };

  const stationArrivals = (origin: LonLat, stations: SeismicStation[], depthKm: number) =>
    stations.map((station) => travelSeconds("P", angularDistance(origin, station.position), depthKm));

  return {
    padding: () => padding,
    lookMix: () => lookMix,
    busy: () => tasks.has("camera"),
    setDrift(value: boolean) {
      drift = value && !still;
    },
    touch(now: number) {
      lastTouch = now;
      const task = tasks.get("camera");
      if (task) {
        tasks.delete("camera");
        task.finish(false);
      }
    },
    jump(pose: CameraPose, nextPadding?: Padding) {
      if (nextPadding) {
        padding = nextPadding;
        engine.setPadding?.(padding);
      }
      engine.setCamera(pose);
    },
    setLookMix: applyLook,
    fly({ to, padding: toPadding, time, seconds, lift }: Flight): Promise<boolean> {
      const from = engine.getCamera();
      const fromPadding = padding;
      const targetPadding = toPadding ?? padding;
      const duration = (seconds ?? flightSeconds(from, to)) * 1000;
      const path = time === undefined ? null : timePath(clock.now(), time);
      let start = 0;
      return run("camera", (now) => {
        if (!start) start = now;
        const progress = Math.min(1, (now - start) / duration);
        padding = mixPadding(fromPadding, targetPadding, smooth(progress));
        engine.setPadding?.(padding);
        engine.setCamera(flightPose(from, to, progress, lift ?? 1));
        if (path) clock.scrubTo(path(progress >= 1 ? 1 : smooth(progress)));
        return progress >= 1;
      });
    },
    morph(target: number, seconds = 1.5): Promise<boolean> {
      const from = lookMix;
      let start = 0;
      return run("look", (now) => {
        if (!start) start = now;
        const progress = Math.min(1, (now - start) / (seconds * 1000));
        applyLook(mix(from, target, smooth(progress)));
        return progress >= 1;
      });
    },
    replay(close: CameraPose, origin: LonLat, originTime: number, stations: SeismicStation[], depthKm = 0): Promise<boolean> {
      const arrivals = stationArrivals(origin, stations, depthKm);
      let start = 0;
      return run("camera", (now) => {
        if (!start) start = now;
        const elapsed = (now - start) / 1000;
        const seconds = Math.min(REPLAY_END_SECONDS, replaySimSeconds(elapsed));
        const done = seconds >= REPLAY_END_SECONDS;
        clock.scrubTo(originTime + seconds * 1000);
        engine.setCamera(replayPose(close, origin, seconds, elapsed, depthKm));
        const frame = this.waveScene(origin, stations, arrivals, seconds, depthKm);
        onReplay({ ...frame, seconds, done });
        return done;
      });
    },
    waveScene(origin: LonLat, stations: SeismicStation[], arrivals: (number | null)[] | null, seconds: number, depthKm = 0) {
      const times = arrivals ?? stationArrivals(origin, stations, depthKm);
      const pDegrees = seconds > 0 ? waveFrontDegrees("P", seconds, depthKm) : null;
      const sDegrees = seconds > 0 ? waveFrontDegrees("S", seconds, depthKm) : null;
      let reached = 0;
      const marks = stations.map((station, i) => {
        const arrival = times[i];
        const value = arrival === null || arrival === undefined ? 0 : Math.min(1, Math.max(0, (seconds - arrival) / 12));
        if (value > 0) reached++;
        return { position: station.position, reached: value };
      });
      engine.setScene?.({
        wave: seconds > 0 ? { origin, pDegrees, sDegrees, strength: 1 } : null,
        stations: marks,
        focus: origin,
      });
      return { pDegrees, sDegrees, reached };
    },
    clearScene() {
      engine.setScene?.({ wave: null, stations: null, focus: null });
    },
    tick(now: number) {
      for (const [channel, task] of tasks) {
        if (task.step(now)) {
          if (tasks.get(channel) === task) tasks.delete(channel);
          task.finish(true);
        }
      }
      if (drift && !tasks.has("camera") && lastTick && now - lastTouch > 9000) {
        const pose = engine.getCamera();
        const dt = Math.min(0.1, (now - lastTick) / 1000);
        engine.setCamera(pose.tilt > 8 ? { ...pose, heading: pose.heading + dt * 0.32 } : { ...pose, lon: wrapLongitude(pose.lon - dt * 0.25) });
      }
      lastTick = now;
    },
  };
}

export type Director = ReturnType<typeof createDirector>;
