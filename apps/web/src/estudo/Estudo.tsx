"use client";

import {
  createClock,
  DAY,
  DEG,
  destination,
  flightPose,
  HOUR,
  lonLatToUnit,
  MINUTE,
  parseUsgsFeed,
  solarState,
  sunElevationAt,
  wrapLongitude,
  type CameraPose,
  type Clock,
  type FrameState,
  type LonLat,
  type Quake,
} from "@atlas/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserName } from "../atlas/bench/metrics";
import { submitResult } from "../atlas/bench/runner";
import { loadNightLights, loadStation } from "../atlas/data";
import { startLoop } from "../atlas/loop";
import { IDENTITY } from "../engines/maplibre/looks";
import { lookById } from "../engines/maplibre/looks-study";
import type { GlobeEngine, Padding, SeismicStation } from "../engines/types";
import { createDirector, replayPose, type Director } from "../vigilia/director";

const REPLAY_END_SECONDS = 673;
const REPLAY_LEAD = 2.2;
const REPLAY_RAMP = 8;

function replaySimSeconds(elapsed: number): number {
  if (elapsed < REPLAY_LEAD) return -18 + (18 / REPLAY_LEAD) * elapsed;
  const u = elapsed - REPLAY_LEAD;
  if (u < REPLAY_RAMP) return 6 * u + (44 / (2 * REPLAY_RAMP)) * u * u;
  return 6 * REPLAY_RAMP + 22 * REPLAY_RAMP + 50 * (u - REPLAY_RAMP);
}

interface ReplayFrame {
  seconds: number;
  pDegrees: number | null;
  sDegrees: number | null;
  reached: number;
  done: boolean;
}
import "../identity/tokens.css";
import "../vigilia/stage.css";
import { ago, dayMonth, hourMinute, hourOf, hourOnly, kilometers, shortCoordinates, timecode } from "../vigilia/format";
import { HOME_NAME, HOME_ZONE, momentById, MOMENTS, NOW, type Moment } from "./moments";
import { BasisLegend, Probe, Readout, Wordmark, type ProbeState } from "../vigilia/ui/Chrome";
import { LightAxis, type AxisHandle, type AxisMark, type AxisTick } from "../vigilia/ui/LightAxis";
import { Facts, Kicker, Rail, Sheet } from "./ui/Chrome";

type Scene = "agora" | "momento" | "replay" | "prancha";
type Theme = "vigilia" | "prancha";

const PLATE_SECONDS: Record<string, number> = { atlantico: 172, "los-angeles": 300, molucas: 0, yukon: 240, noto: 372 };

function heroPose(time: number): CameraPose {
  const [lon] = solarState(time).subsolar;
  return { lon: wrapLongitude(lon + 99), lat: 34, rangeKm: 6600, heading: 62, tilt: 45 };
}

function paddingFor(scene: Scene): Padding {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < 760) return { left: 0, top: 0, right: 0, bottom: h * (scene === "prancha" ? 0.5 : 0.34) };
  if (scene === "prancha") return { left: 0, top: 30, right: Math.min(w * 0.44, 640), bottom: 110 };
  if (scene === "replay") return { left: w * 0.2, top: 0, right: 0, bottom: 100 };
  if (scene === "momento") return { left: w * 0.3, top: 0, right: 0, bottom: 100 };
  return { left: w * 0.22, top: 0, right: 0, bottom: 40 };
}

function bearing(from: LonLat, to: LonLat): number {
  const phi1 = from[1] * DEG;
  const phi2 = to[1] * DEG;
  const delta = (to[0] - from[0]) * DEG;
  return Math.atan2(Math.sin(delta) * Math.cos(phi2), Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(delta)) / DEG;
}

function captionFor(moment: Moment, seconds: number): string {
  if (seconds < 0) return moment.before;
  if (seconds < 26) return moment.rupture;
  if (seconds < 230) return "A onda P, a mais rápida, abre caminho. A onda S vem atrás, mais lenta e mais forte.";
  if (seconds < REPLAY_END_SECONDS) return "A essa distância ninguém sente. Só os sismógrafos registram.";
  return moment.after;
}

interface Api {
  engine: GlobeEngine;
  clock: Clock;
  director: Director;
  stations: SeismicStation[];
}

interface Anchor {
  position: LonLat;
  altitude: number;
}

declare global {
  interface Window {
    __atlasShotReady?: boolean;
  }
}

export default function Estudo() {
  const rootRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const axisRef = useRef<AxisHandle>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const anchors = useRef(new Map<string, Anchor>());
  const sceneRef = useRef<Scene>("agora");
  const selectedRef = useRef<Moment | null>(null);
  const captionRef = useRef("");
  const statAt = useRef(0);
  const actions = useRef<{ open: (moment: Moment) => Promise<void>; play: () => Promise<void> } | null>(null);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scene, setSceneState] = useState<Scene>("agora");
  const [selected, setSelectedState] = useState<Moment | null>(null);
  const [replayed, setReplayed] = useState(false);
  const [theme, setTheme] = useState<Theme>("vigilia");
  const [veil, setVeil] = useState(false);
  const [tipo, setTipo] = useState("editorial");
  const [quakes, setQuakes] = useState<Quake[]>([]);
  const [tick, setTick] = useState({ time: NOW, realNow: NOW, live: true });
  const [center, setCenter] = useState<LonLat>([0, 0]);
  const [phase, setPhase] = useState({ fraction: 0.5, angle: 0 });
  const [caption, setCaption] = useState("");
  const [stat, setStat] = useState<{ p: number | null; s: number | null; reached: number; total: number }>({ p: null, s: null, reached: 0, total: 0 });
  const [probe, setProbe] = useState<ProbeState | null>(null);

  const setScene = (next: Scene) => {
    sceneRef.current = next;
    setSceneState(next);
  };
  const select = (moment: Moment | null) => {
    selectedRef.current = moment;
    setSelectedState(moment);
  };

  const register = useCallback(
    (id: string) => (node: HTMLElement | null) => {
      if (node) nodes.current.set(id, node);
      else nodes.current.delete(id);
    },
    [],
  );

  const showReplayFrame = useCallback((frame: ReplayFrame, now: number) => {
    const moment = selectedRef.current;
    if (!moment) return;
    if (timecodeRef.current) timecodeRef.current.textContent = timecode(frame.seconds);
    if (frame.pDegrees && frame.pDegrees > 3) anchors.current.set("wave-p", { position: destination(moment.place, 22, frame.pDegrees), altitude: 0 });
    else anchors.current.delete("wave-p");
    if (frame.sDegrees && frame.sDegrees > 3) anchors.current.set("wave-s", { position: destination(moment.place, 58, frame.sDegrees), altitude: 0 });
    else anchors.current.delete("wave-s");
    const text = captionFor(moment, frame.seconds);
    if (text !== captionRef.current) {
      captionRef.current = text;
      setCaption(text);
    }
    if (now - statAt.current > 240 || frame.done) {
      statAt.current = now;
      setStat((previous) => ({ ...previous, p: frame.pDegrees, s: frame.sDegrees, reached: frame.reached }));
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const root = rootRef.current;
    if (!container || !root) return;
    const params = new URLSearchParams(location.search);
    const cena = (params.get("cena") ?? "").split(":");
    const still = params.has("cena") || params.has("still");
    const variant = params.get("v");
    const vigilia = variant === "anil" || variant === "gravura" ? lookById(variant) : IDENTITY.vigilia;
    const prancha = IDENTITY.prancha;
    setTipo(params.get("tipo") === "didone" ? "didone" : "editorial");
    let cancelled = false;
    let engine: GlobeEngine | null = null;
    let stopLoop: (() => void) | null = null;
    const cleanups: (() => void)[] = [];

    (async () => {
      const [lights, day, noto, stationData, stationText] = await Promise.all([
        loadNightLights(),
        fetch("/fixtures/all_day.geojson").then((response) => response.json()),
        fetch("/fixtures/noto-2024.geojson").then((response) => response.json()),
        loadStation(),
        fetch("/fixtures/stations-2024-01-01.txt").then((response) => response.text()),
      ]);
      if (cancelled) return;
      const allQuakes = [...parseUsgsFeed(day).quakes, ...parseUsgsFeed(noto).quakes];
      const seen = new Set<string>();
      const stations: SeismicStation[] = [];
      for (const line of stationText.split("\n")) {
        if (!line || line.startsWith("#")) continue;
        const [, code, lat, lon] = line.split("|");
        if (!code || seen.has(code)) continue;
        seen.add(code);
        stations.push({ code, position: [Number(lon), Number(lat)] });
      }
      const t0 = performance.now();
      const clock = createClock({ realNow: still ? () => NOW : () => NOW + (performance.now() - t0) });
      const target = momentById(cena[1]);
      const mode = target ? cena[0] : "agora";
      const amount = Number(cena[2] ?? (mode === "prancha" || mode === "fusao" ? 1 : 0));
      const home = heroPose(NOW);
      let initialCamera = home;
      let initialPadding = paddingFor("agora");
      let initialTime: number | null = null;
      if (target && mode === "momento") {
        initialCamera = target.pose;
        initialPadding = paddingFor("momento");
        initialTime = target.time;
      } else if (target && mode === "voo") {
        const f = amount;
        const e = f * f * f * (f * (f * 6 - 15) + 10);
        initialCamera = flightPose(home, target.pose, f);
        const a = paddingFor("agora");
        const b = paddingFor("momento");
        initialPadding = { left: a.left + (b.left - a.left) * e, top: 0, right: 0, bottom: a.bottom + (b.bottom - a.bottom) * e };
        const delta = target.time - NOW;
        let wrapped = ((delta % DAY) + DAY) % DAY;
        if (wrapped > DAY / 2) wrapped -= DAY;
        initialTime = NOW + (Math.abs(delta) <= 1.5 * DAY ? delta : wrapped) * e;
      } else if (target && mode === "onda") {
        initialCamera = replayPose(target.pose, target.place, amount, 99);
        initialPadding = paddingFor("replay");
        initialTime = target.time + amount * 1000;
      } else if (target && (mode === "prancha" || mode === "fusao")) {
        initialCamera = mode === "prancha" ? target.plate : flightPose(target.pose, target.plate, amount, 0);
        initialPadding = mode === "prancha" ? paddingFor("prancha") : paddingFor("momento");
        initialTime = target.time + (PLATE_SECONDS[target.id] ?? 0) * 1000;
      }
      if (initialTime !== null) clock.scrubTo(initialTime);

      const { createEngine } = await import("../engines/maplibre/engine");
      if (cancelled) return;
      engine = await createEngine(
        container,
        { quakes: allQuakes, station: stationData.orbit, tracks: null, trailSeconds: 0, nightLights: lights.bitmap, archive: null },
        { interactive: true, initialCamera, look: vigilia },
      );
      if (cancelled) {
        engine.destroy();
        return;
      }
      const director = createDirector({
        engine,
        clock,
        padding: initialPadding,
        looks: { vigilia, prancha },
        onPage: (color) => (root.style.backgroundColor = color),
        onReplay: () => undefined,
        still,
      });
      director.jump(initialCamera, initialPadding);
      root.style.backgroundColor = vigilia.page;
      api.current = { engine, clock, director, stations };
      setQuakes(allQuakes);
      setStat((previous) => ({ ...previous, total: stations.length }));

      if (target && mode !== "agora") {
        select(target);
        if (mode === "momento" || mode === "voo") setScene("momento");
        if (mode === "onda") {
          setScene(amount >= REPLAY_END_SECONDS ? "momento" : "replay");
          setReplayed(true);
          const frame = director.waveScene(target.place, stations, null, amount);
          window.setTimeout(() => showReplayFrame({ ...frame, seconds: amount, done: true }, performance.now()), 60);
        }
        if (mode === "prancha" || mode === "fusao") {
          const seconds = PLATE_SECONDS[target.id] ?? 0;
          if (seconds > 0) {
            const frame = director.waveScene(target.place, stations, null, seconds);
            window.setTimeout(() => showReplayFrame({ ...frame, seconds, done: true }, performance.now()), 60);
          }
          director.setLookMix(amount);
          if (amount >= 0.5) setTheme("prancha");
          if (mode === "prancha") setScene("prancha");
          else setScene("momento");
          if (mode === "fusao" && amount > 0.02 && amount < 0.98) setVeil(true);
        }
      }

      engine.onInteraction(() => {
        director.touch(performance.now());
        setProbe(null);
      });

      const probeMode = params.get("fps");
      const samples: number[] = [];
      let probeStart = 0;
      let lastFrame = 0;
      let probeDone = false;
      const finishProbe = () => {
        probeDone = true;
        const deltas = samples.slice(1).map((value, i) => value - samples[i]!).sort((a, b) => a - b);
        const mean = deltas.reduce((sum, value) => sum + value, 0) / Math.max(1, deltas.length);
        const p95 = deltas[Math.floor(deltas.length * 0.95)] ?? 0;
        const fps = Math.round(10000 / mean) / 10;
        document.title = `fps ${fps} p95 ${p95.toFixed(1)} ms n ${deltas.length} ${probeMode}`;
        void submitResult({
          schema: 1,
          kind: "bench",
          engine: "maplibre",
          browser: browserName(),
          scenario: { id: `estudo-${probeMode}`, label: "Estudo da Vigília, rodada 2" },
          look: vigilia.id,
          fpsMean: fps,
          frameMs: { mean: Math.round(mean * 100) / 100, p95: Math.round(p95 * 100) / 100, max: deltas[deltas.length - 1] ?? 0 },
          frames: deltas.length,
          viewport: [window.innerWidth, window.innerHeight, window.devicePixelRatio],
          userAgent: navigator.userAgent,
          recordedAt: new Date().toISOString(),
        });
      };
      const sample = (now: number) => {
        if (!probeMode || probeDone) return;
        if (lastFrame && now - lastFrame > 1000) {
          samples.length = 0;
          probeStart = 0;
        }
        lastFrame = now;
        if (probeMode === "replay") {
          if (sceneRef.current === "replay") samples.push(now);
          else if (samples.length > 60) finishProbe();
          return;
        }
        if (!probeStart) probeStart = now;
        if (now - probeStart > 4000) samples.push(now);
        if (now - probeStart > 14000) finishProbe();
      };
      let lastUi = 0;
      let lastCenter: LonLat = [999, 999];
      const placeAnchors = (frame: FrameState) => {
        if (frame.station) anchors.current.set("iss", { position: frame.station.position, altitude: frame.station.altitudeKm * 1000 });
        for (const [id, node] of nodes.current) {
          const anchor = anchors.current.get(id);
          const point = anchor && engine!.visible!(anchor.position[0], anchor.position[1], anchor.altitude) ? engine!.project(anchor.position[0], anchor.position[1], anchor.altitude) : null;
          if (point) {
            node.style.transform = `translate3d(${point[0].toFixed(1)}px, ${point[1].toFixed(1)}px, 0)`;
            if (node.dataset.on !== "true") node.dataset.on = "true";
          } else if (node.dataset.on !== "false") node.dataset.on = "false";
        }
      };
      stopLoop = startLoop(engine, clock, stationData.orbit, null, [
        {
          beforeUpdate: (now) => director.tick(now),
          afterUpdate(now, frame) {
            sample(now);
            axisRef.current?.setTime(frame.time);
            placeAnchors(frame);
            if (now - lastUi < 200) return;
            lastUi = now;
            setTick({ time: frame.time, realNow: clock.realNow(), live: clock.isLive() });
            const pose = engine!.getCamera();
            if (Math.abs(pose.lon - lastCenter[0]) > 1 || Math.abs(pose.lat - lastCenter[1]) > 1) {
              lastCenter = [Math.round(pose.lon), Math.round(pose.lat)];
              setCenter(lastCenter);
            }
            const sun = frame.solar.subsolar;
            const [x, y, z] = lonLatToUnit([pose.lon, pose.lat]);
            const [sx, sy, sz] = frame.solar.directionEcef;
            const fraction = Math.round(((1 + x * sx + y * sy + z * sz) / 2) * 40) / 40;
            const angle = Math.round((bearing([pose.lon, pose.lat], sun) - pose.heading - 90) / 5) * 5;
            setPhase((previous) => (previous.fraction === fraction && previous.angle === angle ? previous : { fraction, angle }));
          },
        },
      ]);

      let lastProbe = 0;
      const onMove = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        if (event.buttons || sceneRef.current === "replay" || director.busy()) {
          setProbe(null);
          return;
        }
        const now = performance.now();
        if (now - lastProbe < 45) return;
        lastProbe = now;
        const pick = engine!.pick!(event.clientX, event.clientY);
        if (!pick.position) {
          setProbe(null);
          return;
        }
        const time = clock.now();
        const at = pick.quake?.position ?? pick.position;
        const elevation = sunElevationAt(at, time);
        const screen = pick.quake ? engine!.project(at[0], at[1], 0) : null;
        setProbe({
          x: screen?.[0] ?? event.clientX,
          y: screen?.[1] ?? event.clientY,
          position: at,
          quake: pick.quake,
          elevation,
          rising: sunElevationAt(at, time + MINUTE) > elevation,
          time,
        });
      };
      const onLeave = () => setProbe(null);
      container.addEventListener("pointermove", onMove);
      container.addEventListener("pointerleave", onLeave);
      cleanups.push(() => container.removeEventListener("pointermove", onMove), () => container.removeEventListener("pointerleave", onLeave));

      setReady(true);
      if (probeMode === "replay") {
        window.setTimeout(async () => {
          await actions.current?.open(momentById("noto")!);
          await actions.current?.play();
        }, 3000);
      }
      if (still) {
        await engine.sceneReady;
        for (let i = 0; i < 40 && !engine.settled?.(); i++) await new Promise((resolve) => setTimeout(resolve, 250));
        await new Promise((resolve) => setTimeout(resolve, 2200));
        window.__atlasShotReady = true;
      }
    })().catch((reason: unknown) => {
      console.error(reason);
      setError(String(reason));
    });

    return () => {
      cancelled = true;
      stopLoop?.();
      cleanups.forEach((cleanup) => cleanup());
      engine?.destroy();
      api.current = null;
    };
  }, [showReplayFrame]);

  const openMoment = useCallback(async (moment: Moment) => {
    const a = api.current;
    if (!a || sceneRef.current === "prancha") return;
    setProbe(null);
    a.director.clearScene();
    anchors.current.delete("wave-p");
    anchors.current.delete("wave-s");
    setReplayed(false);
    select(moment);
    setScene("momento");
    await a.director.fly({ to: moment.pose, padding: paddingFor("momento"), time: moment.time });
  }, []);

  const goHome = useCallback(async () => {
    const a = api.current;
    if (!a) return;
    a.director.clearScene();
    anchors.current.delete("wave-p");
    anchors.current.delete("wave-s");
    setReplayed(false);
    select(null);
    setScene("agora");
    const target = a.clock.realNow();
    const arrived = await a.director.fly({ to: heroPose(target), padding: paddingFor("agora"), time: target });
    if (arrived) a.clock.goLive();
  }, []);

  const play = useCallback(async () => {
    const a = api.current;
    const moment = selectedRef.current;
    if (!a || !moment) return;
    setProbe(null);
    setScene("replay");
    setReplayed(true);
    captionRef.current = moment.before;
    setCaption(moment.before);
    a.director.clearScene();
    const arrived = await a.director.fly({ to: moment.pose, padding: paddingFor("replay"), time: moment.time - 18_000, seconds: 1.6 });
    if (arrived) {
      let start = 0;
      await a.director.animate("camera", (now) => {
        if (!start) start = now;
        const elapsed = (now - start) / 1000;
        const seconds = Math.min(REPLAY_END_SECONDS, replaySimSeconds(elapsed));
        const done = seconds >= REPLAY_END_SECONDS;
        a.clock.scrubTo(moment.time + seconds * 1000);
        a.engine.setCamera(replayPose(moment.pose, moment.place, seconds, elapsed));
        const frame = a.director.waveScene(moment.place, a.stations, null, seconds);
        showReplayFrame({ ...frame, seconds, done }, performance.now());
        return done;
      });
    }
    if (sceneRef.current === "replay") setScene("momento");
  }, [showReplayFrame]);

  const openPlate = useCallback(async () => {
    const a = api.current;
    const moment = selectedRef.current;
    if (!a || !moment) return;
    const seconds = PLATE_SECONDS[moment.id] ?? 0;
    setProbe(null);
    setVeil(true);
    setScene("prancha");
    if (seconds > 0) {
      const frame = a.director.waveScene(moment.place, a.stations, null, seconds);
      showReplayFrame({ ...frame, seconds, done: true }, performance.now());
    } else {
      a.director.clearScene();
      anchors.current.delete("wave-p");
      anchors.current.delete("wave-s");
    }
    window.setTimeout(() => setTheme("prancha"), 760);
    a.director.fly({ to: moment.plate, padding: paddingFor("prancha"), time: moment.time + seconds * 1000, seconds: 2.4, lift: 0 });
    await a.director.morph(1, 1.6);
    setVeil(false);
  }, [showReplayFrame]);

  const closePlate = useCallback(async () => {
    const a = api.current;
    const moment = selectedRef.current;
    if (!a || !moment) return;
    setVeil(true);
    window.setTimeout(() => setTheme("vigilia"), 760);
    a.director.fly({ to: moment.pose, padding: paddingFor("momento"), time: moment.time, seconds: 2.4, lift: 0 });
    await a.director.morph(0, 1.6);
    a.director.clearScene();
    anchors.current.delete("wave-p");
    anchors.current.delete("wave-s");
    setReplayed(false);
    setScene("momento");
    setVeil(false);
  }, []);

  useEffect(() => {
    actions.current = { open: openMoment, play };
  }, [openMoment, play]);

  const scrub = useCallback((time: number) => {
    const a = api.current;
    if (!a || sceneRef.current === "replay") return;
    a.director.touch(performance.now());
    if (!selectedRef.current && Math.abs(time - a.clock.realNow()) < 4 * MINUTE) a.clock.goLive();
    else a.clock.scrubTo(time);
  }, []);

  const openById = useCallback(
    (id: string) => {
      const moment = momentById(id);
      if (moment && moment.id !== selectedRef.current?.id) void openMoment(moment);
    },
    [openMoment],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (sceneRef.current === "prancha") void closePlate();
      else if (selectedRef.current) void goHome();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePlate, goHome]);

  const inReplay = selected !== null && (scene === "replay" || replayed);
  const axis = useMemo(() => {
    const zone = selected?.archive ? selected.timeZone : HOME_ZONE;
    const ticks: AxisTick[] = [];
    const marks: AxisMark[] = [];
    let min = NOW - DAY;
    let max = NOW + 3 * HOUR;
    let step = 10 * MINUTE;
    if (selected && inReplay && scene !== "prancha") {
      min = selected.time - MINUTE;
      max = selected.time + 12 * MINUTE;
      step = 10_000;
      for (let t = selected.time; t <= max; t += MINUTE) {
        const minutes = Math.round((t - selected.time) / MINUTE);
        ticks.push({ time: t, label: minutes === 0 ? "ruptura" : minutes % 2 === 0 ? `+${minutes} min` : null });
      }
    } else {
      if (selected?.archive) {
        min = selected.time - 2 * HOUR;
        max = selected.time + 22 * HOUR;
      }
      for (let t = Math.ceil(min / HOUR) * HOUR; t <= max; t += HOUR) {
        const hour = hourOf(t, zone);
        const near = !selected?.archive && Math.abs(t - NOW) < 70 * MINUTE;
        ticks.push({ time: t, label: hour % 3 === 0 && !near ? (hour === 0 ? dayMonth(t, zone) : hourOnly(t, zone)) : null });
      }
    }
    const floor = inReplay ? 3 : 3.6;
    const numbered = new Map(MOMENTS.filter((moment) => (selected?.archive ? moment.id === selected.id : !moment.archive)).map((moment) => [moment.time, moment]));
    for (const quake of quakes) {
      if (quake.time < min || quake.time > max || quake.magnitude < floor) continue;
      const moment = numbered.get(quake.time);
      marks.push({ key: quake.id, time: quake.time, magnitude: quake.magnitude, basis: "observed", numeral: moment?.numeral, momentId: moment?.id });
    }
    return { min, max, ticks, marks, step, zone, live: !selected?.archive };
  }, [selected, inReplay, scene, quakes]);

  const lead = MOMENTS[0]!;
  const shown = selected ?? lead;
  const place = selected ? selected.place : center;
  const zoneName = selected?.archive ? selected.localLabel : `em ${HOME_NAME}`;
  const axisCaption = selected ? `Luz no epicentro · horas ${selected.archive ? selected.localLabel : `de ${HOME_NAME}`}` : `Luz em ${shortCoordinates(center)}, o centro da imagem · horas de ${HOME_NAME}`;
  const flag = inReplay && scene !== "prancha" && selected ? timecode((tick.time - selected.time) / 1000) : `${hourMinute(tick.time, axis.zone)} · ${tick.live ? "agora" : Math.abs(tick.realNow - tick.time) > 400 * DAY ? dayMonth(tick.time, axis.zone) : ago(tick.realNow - tick.time)}`;
  const plateSeconds = selected ? (PLATE_SECONDS[selected.id] ?? 0) : 0;
  const plateLine = plateSeconds > 0 ? `${Math.floor(plateSeconds / 60) ? `${Math.floor(plateSeconds / 60)} min ` : ""}${plateSeconds % 60} s depois da ruptura` : "na hora do primeiro tremor";
  const pins = useMemo(() => MOMENTS.filter((moment) => !moment.archive || moment.id === selected?.id), [selected]);
  useEffect(() => {
    for (const moment of pins) anchors.current.set(moment.id, { position: moment.place, altitude: 0 });
  }, [pins]);

  return (
    <main ref={rootRef} className="stage" data-atlas-theme={theme} data-scene={scene} data-veil={veil} data-tipo={tipo} data-ready={ready} data-replayed={inReplay}>
      <div ref={containerRef} className="globe" />
      <div className="scrim" aria-hidden />
      <div className="pins">
        {pins.map((moment) => (
          <button key={moment.id} ref={register(moment.id)} type="button" className="pin" data-on="false" aria-current={moment.id === selected?.id} onClick={() => void openMoment(moment)}>
            <i aria-hidden />
            <span>{moment.numeral}</span>
          </button>
        ))}
        <div ref={register("wave-p")} className="tag tag-wave" data-on="false">
          <i className="basis basis-approximate" />
          Onda P ≈ {stat.p ? kilometers(stat.p) : ""}
        </div>
        <div ref={register("wave-s")} className="tag tag-wave" data-on="false">
          <i className="basis basis-approximate" />
          Onda S ≈ {stat.s ? kilometers(stat.s) : ""}
        </div>
        <div ref={register("iss")} className="tag tag-iss" data-on="false">
          Estação Espacial
        </div>
      </div>
      <Probe probe={probe} />
      <div className="chrome">
        <Wordmark fraction={phase.fraction} angle={phase.angle} />
        <Readout time={tick.time} live={tick.live} realNow={tick.realNow} zoneLabel={zoneName} zoneClock={hourMinute(tick.time, axis.zone)} onLive={() => void goHome()} />
        {inReplay && scene !== "prancha" && selected ? (
          <section className="card card-replay">
            <Kicker moment={selected} realNow={tick.realNow} />
            <p className="timecode">
              <span ref={timecodeRef}>{timecode((tick.time - selected.time) / 1000)}</span>
            </p>
            <p className="caption" key={caption}>
              {caption}
            </p>
            <p className="stat">
              <span>P ≈ {stat.p ? kilometers(stat.p) : "0 km"}</span>
              <span>S ≈ {stat.s ? kilometers(stat.s) : "0 km"}</span>
              <span>
                {stat.reached} de {stat.total} estações
              </span>
            </p>
            <BasisLegend bases={["observed", "calculated", "approximate"]} />
            {scene === "momento" && (
              <div className="actions">
                <button type="button" className="action" onClick={() => void play()}>
                  Rever
                </button>
                <button type="button" className="action" onClick={() => void openPlate()}>
                  Ler a prancha
                </button>
                <button type="button" className="action action-quiet" onClick={() => void goHome()}>
                  Voltar para agora
                </button>
              </div>
            )}
          </section>
        ) : scene === "prancha" ? null : (
          <section className="card" key={shown.id}>
            <Kicker moment={shown} realNow={tick.realNow} />
            <h1 className="title" data-long={shown.title.length > 40}>{shown.title}</h1>
            <p className="lede">{shown.lede}</p>
            {selected && <Facts moment={selected} />}
            <div className="actions">
              {selected ? (
                <>
                  <button type="button" className="action action-main" onClick={() => void play()}>
                    Reconstituir
                  </button>
                  <button type="button" className="action" onClick={() => void openPlate()}>
                    Ler a prancha
                  </button>
                  <button type="button" className="action action-quiet" onClick={() => void goHome()}>
                    Voltar para agora
                  </button>
                </>
              ) : (
                <button type="button" className="action action-main" onClick={() => void openMoment(lead)}>
                  Ver o momento
                </button>
              )}
            </div>
          </section>
        )}
        <Rail moments={MOMENTS} activeId={selected?.id ?? null} realNow={tick.realNow} onOpen={(moment) => void openMoment(moment)} />
        <LightAxis
          handle={axisRef}
          min={axis.min}
          max={axis.max}
          now={axis.live && !inReplay ? NOW : null}
          place={place}
          theme={theme}
          marks={axis.marks}
          ticks={axis.ticks}
          caption={axisCaption}
          nowLabel="agora"
          flag={flag}
          step={axis.step}
          onScrub={scrub}
          onMoment={openById}
        />
      </div>
      <Sheet moment={selected} open={scene === "prancha"} plateLine={plateLine} onClose={() => void closePlate()} />
      {error && <p className="stage-error">Não foi possível abrir o globo. {error}</p>}
    </main>
  );
}
