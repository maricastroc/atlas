import {
  angularDistance,
  chapterStart,
  DAY,
  DEG,
  EARTH_RADIUS_KM,
  flightPose,
  flightSeconds,
  scriptAt,
  travelSeconds,
  waveFrontDegrees,
  wrapLongitude,
  type CameraPose,
  type Clock,
  type LonLat,
  type Script,
  type ScriptPoint,
} from "@atlas/core";
import type { ReplayChapter } from "@atlas/domain";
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

const REPLAY_LEAD = 2.2;
const STILL_SECONDS = 3.5;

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
  point: ScriptPoint<ReplayChapter>;
  speed: number;
  playing: boolean;
  pDegrees: number | null;
  sDegrees: number | null;
  reached: number;
  done: boolean;
}

export interface ReplayPlan {
  script: Script<ReplayChapter>;
  origin: LonLat;
  originTime: number;
  depthKm: number;
  stations: SeismicStation[];
  arrivals?: (number | null)[];
  stationsFrom?: number;
  beats?: { screen: number; hold: number }[];
  close: CameraPose;
  aftershocks: CameraPose | null;
  reduced: boolean;
}

function stills(plan: ReplayPlan): { screen: number; hold: number }[] {
  if (plan.beats?.length) return plan.beats.map((beat) => ({ screen: Math.min(plan.script.total, beat.screen + beat.hold * 0.6), hold: Math.max(STILL_SECONDS, beat.hold) }));
  const at: Record<ReplayChapter, number> = { antes: 0.5, ruptura: 0.999, onda: 0.55, replicas: 0.5, enxame: 0.5, depois: 0 };
  return plan.script.chapters.map((chapter, index) => ({ screen: chapterStart(plan.script, index) + chapter.screen * at[chapter.id], hold: STILL_SECONDS }));
}

function replayCamera(plan: ReplayPlan, point: ScriptPoint<ReplayChapter>): CameraPose {
  const { script, close, origin, depthKm } = plan;
  const id = point.chapter.id;
  if (id === "antes" || id === "ruptura") {
    const opening = script.chapters[0]!.screen + script.chapters[1]!.screen;
    return { ...close, rangeKm: close.rangeKm * (1 - 0.08 * smooth(point.screen / opening)) };
  }
  if (id === "onda") return replayPose(close, origin, point.offset, Infinity, depthKm);
  const wave = script.chapters.find((chapter) => chapter.id === "onda")!;
  const far = replayPose(close, origin, wave.to, Infinity, depthKm);
  if (!plan.aftershocks || !script.chapters.some((chapter) => chapter.id === "replicas")) return far;
  return id === "replicas" ? flightPose(far, plan.aftershocks, point.progress / 0.3, 0) : plan.aftershocks;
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
  let plan: ReplayPlan | null = null;
  let arrivals: (number | null)[] = [];
  let screenNow = 0;
  let follow = true;
  let runStart = 0;
  let runFrom = 0;
  let playing = false;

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
      if (tasks.has("replay")) follow = false;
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
    animate: run,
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
    prepare(next: ReplayPlan) {
      plan = next;
      arrivals = next.arrivals ?? stationArrivals(next.origin, next.stations, next.depthKm);
      follow = true;
      playing = false;
      screenNow = 0;
    },
    following: () => follow,
    replay(next: ReplayPlan, from = 0): Promise<boolean> {
      plan = next;
      arrivals = next.arrivals ?? stationArrivals(next.origin, next.stations, next.depthKm);
      follow = true;
      playing = true;
      runStart = 0;
      runFrom = from;
      const keys = stills(next);
      let still = 0;
      let stillStart = 0;
      return run("replay", (now) => {
        if (!playing) {
          runStart = 0;
          return false;
        }
        if (!runStart) {
          runStart = now;
          stillStart = now;
          const found = keys.findIndex((key) => key.screen >= runFrom - 1e-6);
          still = found === -1 ? keys.length - 1 : found;
        }
        if (next.reduced && now - stillStart >= keys[Math.min(still, keys.length - 1)]!.hold * 1000) {
          still++;
          stillStart = now;
        }
        const elapsed = (now - runStart) / 1000;
        const screen = next.reduced ? keys[Math.min(still, keys.length - 1)]!.screen : runFrom + elapsed;
        const done = next.reduced ? still >= keys.length : screen >= next.script.total;
        if (done) playing = false;
        this.showReplay(Math.min(screen, next.script.total));
        return done;
      });
    },
    seek(screen: number, options: { follow?: boolean } = {}) {
      if (!plan) return;
      if (options.follow !== undefined) follow = options.follow;
      runStart = 0;
      runFrom = Math.min(Math.max(screen, 0), plan.script.total);
      this.showReplay(runFrom);
    },
    pause() {
      if (!plan || !playing) return;
      playing = false;
      runFrom = screenNow;
      this.showReplay(screenNow);
    },
    resume(): Promise<boolean> | null {
      if (!plan) return null;
      if (tasks.has("replay")) {
        playing = true;
        runStart = 0;
        runFrom = screenNow;
        return null;
      }
      return this.replay(plan, screenNow >= plan.script.total ? 0 : screenNow);
    },
    playingReplay: () => playing,
    chapterJump(step: -1 | 1) {
      if (!plan) return;
      const point = scriptAt(plan.script, screenNow);
      const start = chapterStart(plan.script, point.index);
      const last = plan.script.chapters.length - 1;
      const target =
        step > 0
          ? point.index >= last
            ? plan.script.total
            : chapterStart(plan.script, point.index + 1)
          : screenNow - start > 1 || point.index === 0
            ? start
            : chapterStart(plan.script, point.index - 1);
      this.seek(target, { follow: true });
    },
    replayScreen: () => (plan ? screenNow : null),
    showReplay(screen: number) {
      if (!plan) return;
      screenNow = screen;
      const point = scriptAt(plan.script, screen);
      const id = point.chapter.id;
      clock.scrubTo(plan.originTime + point.offset * 1000);
      const wave = id === "ruptura" || id === "onda";
      const settled = plan.script.chapters.some((chapter) => chapter.id === "replicas") && (id === "replicas" || id === "depois");
      const recentMs = id === "replicas" ? (scriptAt(plan.script, screen + 0.3).offset - point.offset) * 1000 : 0;
      const frame = this.waveScene(plan.origin, plan.stations, arrivals, wave ? point.offset : Math.max(point.offset, 0), plan.depthKm, {
        rings: wave,
        fade: settled ? { recentMs } : null,
        stations: screen >= (plan.stationsFrom ?? 0) - 1e-6,
      });
      if (follow) engine.setCamera(replayCamera(plan, point));
      const speed = (scriptAt(plan.script, Math.min(screen + 0.05, plan.script.total)).offset - point.offset) / 0.05;
      onReplay({ point, speed, playing, pDegrees: frame.pDegrees, sDegrees: frame.sDegrees, reached: frame.reached, done: screen >= plan.script.total });
    },
    waveScene(origin: LonLat, stations: SeismicStation[], arrivals: (number | null)[] | null, seconds: number, depthKm = 0, options: { rings: boolean; fade: { recentMs: number } | null; stations?: boolean } = { rings: true, fade: null }) {
      const times = arrivals ?? stationArrivals(origin, stations, depthKm);
      const pDegrees = options.rings && seconds > 0 ? waveFrontDegrees("P", seconds, depthKm) : null;
      const sDegrees = options.rings && seconds > 0 ? waveFrontDegrees("S", seconds, depthKm) : null;
      let reached = 0;
      const marks = stations.map((station, i) => {
        const arrival = times[i];
        const value = arrival === null || arrival === undefined ? 0 : Math.min(1, Math.max(0, (seconds - arrival) / 12));
        if (value > 0) reached++;
        return { position: station.position, reached: value };
      });
      engine.setScene?.({
        wave: options.rings && seconds > 0 ? { origin, pDegrees, sDegrees, strength: 1 } : null,
        stations: options.stations === false ? null : marks,
        focus: origin,
        fade: options.fade,
      });
      return { pDegrees, sDegrees, reached };
    },
    clearScene() {
      plan = null;
      playing = false;
      tasks.get("replay")?.finish(false);
      tasks.delete("replay");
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
