"use client";

import {
  createClock,
  DAY,
  DEG,
  angularDistance,
  destination,
  EARTH_RADIUS_KM,
  HOUR,
  lonLatToUnit,
  MINUTE,
  solarState,
  sunElevationAt,
  wrapLongitude,
  type CameraPose,
  type Clock,
  type FrameState,
  type LonLat,
} from "@atlas/core";
import type { MomentKind } from "@atlas/domain";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserName } from "../atlas/bench/metrics";
import { submitResult } from "../atlas/bench/runner";
import { loadNightLights, loadStation } from "../atlas/data";
import { startLoop } from "../atlas/loop";
import { IDENTITY } from "../engines/maplibre/looks";
import type { GlobeEngine, Padding, SeismicStation } from "../engines/types";
import { createDirector, REPLAY_END_SECONDS, type Director, type ReplayFrame } from "../estudo/director";
import { ago, dayMonth, hourMinute, hourOf, hourOnly, kilometers, magnitude, shortCoordinates, timecode } from "../estudo/format";
import { BasisLegend, Probe, Readout, Wordmark, type ProbeState } from "../estudo/ui/Chrome";
import { LightAxis, type AxisHandle, type AxisMark, type AxisTick } from "../estudo/ui/LightAxis";
import "../identity/tokens.css";
import "../estudo/estudo.css";
import "./vigilia.css";
import { readArchiveList, readArchivePoints, readMoment, readNow, toQuake, type ArchiveMode, type ArchivePoint, type MomentPage, type MomentSummary, type NowData } from "./data";
import { DecadeAxis } from "./ui/DecadeAxis";
import { ArchivePanel, Highlights, Kicker, numeral, Rail, Sheet } from "./ui/Panels";

type Scene = "agora" | "momento" | "replay" | "prancha" | "arquivo";
type Theme = "vigilia" | "prancha";

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function heroPose(time: number): CameraPose {
  const [lon] = solarState(time).subsolar;
  return { lon: wrapLongitude(lon + 99), lat: 34, rangeKm: 6600, heading: 62, tilt: 45 };
}

const archivePose = (lon: number): CameraPose => ({ lon, lat: 12, rangeKm: 21000, heading: 0, tilt: 0 });

function momentPose(page: MomentPage): CameraPose {
  const [lon, lat] = page.moment.anchor.position;
  const spread = page.events.reduce((max, event) => Math.max(max, angularDistance(page.moment.anchor.position, event.position) * DEG * EARTH_RADIUS_KM), 0);
  const rangeKm = Math.min(4200, Math.max(1100, 900 + Math.min(spread, 600) * 3 + Math.max(0, page.moment.anchor.magnitude - 5) * 350));
  return { lon, lat, rangeKm, heading: -18, tilt: 50 };
}

const platePose = (page: MomentPage): CameraPose => ({ lon: page.moment.anchor.position[0], lat: page.moment.anchor.position[1], rangeKm: 19000, heading: 0, tilt: 0 });

function paddingFor(scene: Scene): Padding {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < 760) return { left: 0, top: 0, right: 0, bottom: h * (scene === "prancha" ? 0.5 : scene === "arquivo" ? 0.5 : 0.34) };
  if (scene === "prancha") return { left: 0, top: 30, right: Math.min(w * 0.44, 640), bottom: 110 };
  if (scene === "replay") return { left: w * 0.2, top: 0, right: 0, bottom: 100 };
  if (scene === "momento" || scene === "arquivo") return { left: w * 0.32, top: 0, right: 0, bottom: 110 };
  return { left: w * 0.22, top: 0, right: 0, bottom: 40 };
}

function bearing(from: LonLat, to: LonLat): number {
  const phi1 = from[1] * DEG;
  const phi2 = to[1] * DEG;
  const delta = (to[0] - from[0]) * DEG;
  return Math.atan2(Math.sin(delta) * Math.cos(phi2), Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(delta)) / DEG;
}

function captionFor(page: MomentPage, seconds: number): string {
  if (seconds < 0) return page.description.lede;
  if (seconds < 26) return `A ruptura começa. Magnitude ${magnitude(page.moment.anchor.magnitude)}.`;
  if (seconds < 230) return "A onda P, a mais rápida, abre caminho. A onda S vem atrás, mais lenta e mais forte.";
  if (seconds < REPLAY_END_SECONDS) return "A essa distância ninguém sente. Só os sismógrafos registram.";
  return "A frente da onda P já passou de um terço da volta ao planeta.";
}

function archiveBuffer(points: ArchivePoint[]) {
  const positions = new Float32Array(points.length * 3);
  const radii = new Float32Array(points.length);
  points.forEach((point, i) => {
    positions[i * 3] = point.lon;
    positions[i * 3 + 1] = point.lat;
    radii[i] = 2.2 + Math.max(0, point.magnitude - 6.5) * 2.4;
  });
  return { positions, radii };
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

export default function Vigilia({ initialMoment }: { initialMoment?: string | null }) {
  const rootRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const axisRef = useRef<AxisHandle>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const anchors = useRef(new Map<string, Anchor>());
  const sceneRef = useRef<Scene>("agora");
  const selectedRef = useRef<MomentPage | null>(null);
  const originRef = useRef<"agora" | "arquivo">("agora");
  const nowRef = useRef<NowData | null>(null);
  const captionRef = useRef("");
  const statAt = useRef(0);

  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scene, setSceneState] = useState<Scene>("agora");
  const [selected, setSelectedState] = useState<MomentPage | null>(null);
  const [replayed, setReplayed] = useState(false);
  const [theme, setTheme] = useState<Theme>("vigilia");
  const [veil, setVeil] = useState(false);
  const [now, setNow] = useState<NowData | null>(null);
  const [tick, setTick] = useState({ time: 0, realNow: 0, live: true });
  const [center, setCenter] = useState<LonLat>([0, 0]);
  const [phase, setPhase] = useState({ fraction: 0.5, angle: 0 });
  const [caption, setCaption] = useState("");
  const [stat, setStat] = useState<{ p: number | null; s: number | null; reached: number; total: number }>({ p: null, s: null, reached: 0, total: 0 });
  const [probe, setProbe] = useState<ProbeState | null>(null);
  const [archiveMode, setArchiveMode] = useState<ArchiveMode>({ mode: "top" });
  const [archiveMagnitude, setArchiveMagnitude] = useState(7);
  const [archiveKind, setArchiveKind] = useState<MomentKind | null>(null);
  const [archiveResult, setArchiveResult] = useState<{ key: string; items: MomentSummary[] }>({ key: "", items: [] });
  const [origin, setOrigin] = useState<"agora" | "arquivo">("agora");
  const [archivePoints, setArchivePoints] = useState<ArchivePoint[]>([]);

  const setScene = (next: Scene) => {
    sceneRef.current = next;
    setSceneState(next);
  };
  const select = (page: MomentPage | null) => {
    selectedRef.current = page;
    setSelectedState(page);
  };

  const register = useCallback(
    (id: string) => (node: HTMLElement | null) => {
      if (node) nodes.current.set(id, node);
      else nodes.current.delete(id);
    },
    [],
  );

  const showReplayFrame = useCallback((frame: ReplayFrame, at: number) => {
    const page = selectedRef.current;
    if (!page) return;
    const origin = page.moment.anchor.position;
    if (timecodeRef.current) timecodeRef.current.textContent = timecode(frame.seconds);
    if (frame.pDegrees && frame.pDegrees > 3) anchors.current.set("wave-p", { position: destination(origin, 22, frame.pDegrees), altitude: 0 });
    else anchors.current.delete("wave-p");
    if (frame.sDegrees && frame.sDegrees > 3) anchors.current.set("wave-s", { position: destination(origin, 58, frame.sDegrees), altitude: 0 });
    else anchors.current.delete("wave-s");
    const text = captionFor(page, frame.seconds);
    if (text !== captionRef.current) {
      captionRef.current = text;
      setCaption(text);
    }
    if (at - statAt.current > 240 || frame.done) {
      statAt.current = at;
      setStat((previous) => ({ ...previous, p: frame.pDegrees, s: frame.sDegrees, reached: frame.reached }));
    }
  }, []);

  const showLive = useCallback((data: NowData | null) => {
    const a = api.current;
    if (!a || !data) return;
    a.engine.setQuakes?.(data.events.map((event) => toQuake(event, event.place)));
  }, []);

  const showMomentQuakes = useCallback((page: MomentPage) => {
    const a = api.current;
    if (!a) return;
    if (page.archive) a.engine.setQuakes?.(page.events.map((event) => toQuake(event)));
    else showLive(nowRef.current);
  }, [showLive]);

  const clearWaves = () => {
    api.current?.director.clearScene();
    anchors.current.delete("wave-p");
    anchors.current.delete("wave-s");
  };

  const openMoment = useCallback(
    async (id: string, origin: "agora" | "arquivo") => {
      const a = api.current;
      if (!a || sceneRef.current === "prancha") return;
      const page = await readMoment(id);
      if (!page) return;
      setProbe(null);
      clearWaves();
      setReplayed(false);
      originRef.current = origin;
      setOrigin(origin);
      a.engine.setArchive?.(null);
      showMomentQuakes(page);
      select(page);
      setScene("momento");
      await a.director.fly({ to: momentPose(page), padding: paddingFor("momento"), time: page.moment.anchor.time });
    },
    [showMomentQuakes],
  );

  const goHome = useCallback(async () => {
    const a = api.current;
    if (!a) return;
    clearWaves();
    setReplayed(false);
    select(null);
    setScene("agora");
    a.engine.setArchive?.(null);
    showLive(nowRef.current);
    const target = a.clock.realNow();
    const arrived = await a.director.fly({ to: heroPose(target), padding: paddingFor("agora"), time: target });
    if (arrived) a.clock.goLive();
  }, [showLive]);

  const openArchive = useCallback(async () => {
    const a = api.current;
    if (!a) return;
    clearWaves();
    setReplayed(false);
    select(null);
    setProbe(null);
    setScene("arquivo");
    a.engine.setQuakes?.([]);
    const target = a.clock.realNow();
    const arrived = await a.director.fly({ to: archivePose(a.engine.getCamera().lon), padding: paddingFor("arquivo"), time: target, lift: 0 });
    if (arrived) a.clock.goLive();
  }, []);

  const back = useCallback(() => {
    if (originRef.current === "arquivo") void openArchive();
    else void goHome();
  }, [goHome, openArchive]);

  const play = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    setProbe(null);
    setScene("replay");
    setReplayed(true);
    captionRef.current = page.description.lede;
    setCaption(page.description.lede);
    clearWaves();
    const pose = momentPose(page);
    const arrived = await a.director.fly({ to: pose, padding: paddingFor("replay"), time: page.moment.anchor.time - 18_000, seconds: 1.6 });
    if (arrived) await a.director.replay(pose, page.moment.anchor.position, page.moment.anchor.time, a.stations);
    if (sceneRef.current === "replay") setScene("momento");
  }, []);

  const openPlate = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    setProbe(null);
    setVeil(true);
    setScene("prancha");
    clearWaves();
    window.setTimeout(() => setTheme("prancha"), 760);
    a.director.fly({ to: platePose(page), padding: paddingFor("prancha"), time: page.moment.anchor.time, seconds: 2.4, lift: 0 });
    await a.director.morph(1, 1.6);
    setVeil(false);
  }, []);

  const closePlate = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    setVeil(true);
    window.setTimeout(() => setTheme("vigilia"), 760);
    a.director.fly({ to: momentPose(page), padding: paddingFor("momento"), time: page.moment.anchor.time, seconds: 2.4, lift: 0 });
    await a.director.morph(0, 1.6);
    setReplayed(false);
    setScene("momento");
    setVeil(false);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const root = rootRef.current;
    if (!container || !root) return;
    let cancelled = false;
    let engine: GlobeEngine | null = null;
    let stopLoop: (() => void) | null = null;
    const cleanups: (() => void)[] = [];

    (async () => {
      const [lights, stationData, stationText, first] = await Promise.all([
        loadNightLights(),
        loadStation(),
        fetch("/fixtures/stations-2024-01-01.txt").then((response) => response.text()),
        readNow(),
      ]);
      if (cancelled) return;
      nowRef.current = first;
      setNow(first);
      setOffline(first === null);
      const seen = new Set<string>();
      const stations: SeismicStation[] = [];
      for (const line of stationText.split("\n")) {
        if (!line || line.startsWith("#")) continue;
        const [, code, lat, lon] = line.split("|");
        if (!code || seen.has(code)) continue;
        seen.add(code);
        stations.push({ code, position: [Number(lon), Number(lat)] });
      }
      const clock = createClock({ bounds: (real) => ({ min: Date.UTC(1899, 0, 1), max: real + 3 * HOUR }) });
      const home = heroPose(clock.realNow());
      const { createEngine } = await import("../engines/maplibre/engine");
      if (cancelled) return;
      engine = await createEngine(
        container,
        { quakes: (first?.events ?? []).map((event) => toQuake(event, event.place)), station: stationData.orbit, tracks: null, trailSeconds: 0, nightLights: lights.bitmap, archive: null },
        { interactive: true, initialCamera: home, look: IDENTITY.vigilia },
      );
      if (cancelled) {
        engine.destroy();
        return;
      }
      const director = createDirector({
        engine,
        clock,
        padding: paddingFor("agora"),
        looks: { vigilia: IDENTITY.vigilia, prancha: IDENTITY.prancha },
        onPage: (color) => (root.style.backgroundColor = color),
        onReplay: (frame) => showReplayFrame(frame, performance.now()),
        still: new URLSearchParams(location.search).has("parado"),
      });
      director.jump(home, paddingFor("agora"));
      root.style.backgroundColor = IDENTITY.vigilia.page;
      api.current = { engine, clock, director, stations };
      setStat((previous) => ({ ...previous, total: stations.length }));

      engine.onInteraction(() => {
        director.touch(performance.now());
        setProbe(null);
      });

      const refresh = window.setInterval(async () => {
        const data = await readNow();
        setOffline(data === null);
        if (!data) return;
        nowRef.current = data;
        setNow(data);
        if (sceneRef.current === "agora" || (sceneRef.current === "momento" && !selectedRef.current?.archive)) showLive(data);
      }, 60_000);
      cleanups.push(() => window.clearInterval(refresh));

      const probeMode = new URLSearchParams(location.search).get("fps");
      const samples: number[] = [];
      let probeStart = 0;
      let lastFrame = 0;
      let probeDone = false;
      const sample = (at: number) => {
        if (!probeMode || probeDone) return;
        if (lastFrame && at - lastFrame > 1000) {
          samples.length = 0;
          probeStart = 0;
        }
        lastFrame = at;
        if (!probeStart) probeStart = at;
        if (at - probeStart > 4000) samples.push(at);
        if (at - probeStart <= 14000) return;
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
          scenario: { id: `vigilia-${probeMode}`, label: "Tela principal" },
          look: IDENTITY.vigilia.id,
          fpsMean: fps,
          frameMs: { mean: Math.round(mean * 100) / 100, p95: Math.round(p95 * 100) / 100, max: deltas[deltas.length - 1] ?? 0 },
          frames: deltas.length,
          viewport: [window.innerWidth, window.innerHeight, window.devicePixelRatio],
          userAgent: navigator.userAgent,
          recordedAt: new Date().toISOString(),
        });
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
          beforeUpdate: (at) => director.tick(at),
          afterUpdate(at, frame) {
            sample(at);
            axisRef.current?.setTime(frame.time);
            placeAnchors(frame);
            if (at - lastUi < 200) return;
            lastUi = at;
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
        if (event.buttons || sceneRef.current === "replay" || sceneRef.current === "arquivo" || director.busy()) {
          setProbe(null);
          return;
        }
        const at = performance.now();
        if (at - lastProbe < 45) return;
        lastProbe = at;
        const pick = engine!.pick!(event.clientX, event.clientY);
        if (!pick.position) {
          setProbe(null);
          return;
        }
        const time = clock.now();
        const where = pick.quake?.position ?? pick.position;
        const elevation = sunElevationAt(where, time);
        const screen = pick.quake ? engine!.project(where[0], where[1], 0) : null;
        setProbe({ x: screen?.[0] ?? event.clientX, y: screen?.[1] ?? event.clientY, position: where, quake: pick.quake, elevation, rising: sunElevationAt(where, time + MINUTE) > elevation, time });
      };
      let down: [number, number] | null = null;
      const onDown = (event: PointerEvent) => (down = [event.clientX, event.clientY]);
      const onUp = (event: PointerEvent) => {
        if (!down || sceneRef.current !== "arquivo") return;
        const moved = Math.hypot(event.clientX - down[0], event.clientY - down[1]);
        down = null;
        if (moved > 6) return;
        const pick = engine!.pick!(event.clientX, event.clientY);
        if (pick.position) setArchiveMode({ mode: "place", lon: pick.position[0], lat: pick.position[1], label: shortCoordinates(pick.position) });
      };
      const onLeave = () => setProbe(null);
      container.addEventListener("pointermove", onMove);
      container.addEventListener("pointerdown", onDown);
      container.addEventListener("pointerup", onUp);
      container.addEventListener("pointerleave", onLeave);
      cleanups.push(
        () => container.removeEventListener("pointermove", onMove),
        () => container.removeEventListener("pointerdown", onDown),
        () => container.removeEventListener("pointerup", onUp),
        () => container.removeEventListener("pointerleave", onLeave),
      );
      setReady(true);
      if (probeMode === "arquivo") window.setTimeout(() => void openArchive(), 1500);
      if (initialMoment) void openMoment(initialMoment, initialMoment.startsWith("a-") ? "arquivo" : "agora");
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
  }, [showReplayFrame, showLive, openMoment, openArchive, initialMoment]);

  const archiveKey = JSON.stringify([archiveMode, archiveMagnitude, archiveKind]);
  useEffect(() => {
    if (scene !== "arquivo") return;
    let stale = false;
    readArchiveList(archiveMode, archiveMagnitude, archiveKind).then((result) => {
      if (!stale) setArchiveResult({ key: archiveKey, items: result?.moments ?? [] });
    });
    return () => {
      stale = true;
    };
  }, [scene, archiveMode, archiveMagnitude, archiveKind, archiveKey]);

  useEffect(() => {
    if (scene !== "arquivo") return;
    let stale = false;
    readArchivePoints(archiveMagnitude).then((result) => {
      if (!stale) setArchivePoints(result?.points ?? []);
    });
    return () => {
      stale = true;
    };
  }, [scene, archiveMagnitude]);

  const shownPoints = useMemo(() => (archiveKind ? archivePoints.filter((point) => point.kind === archiveKind) : archivePoints), [archivePoints, archiveKind]);
  useEffect(() => {
    if (scene === "arquivo") api.current?.engine.setArchive?.(archiveBuffer(shownPoints));
  }, [scene, shownPoints]);

  const scrub = useCallback((time: number) => {
    const a = api.current;
    if (!a || sceneRef.current === "replay") return;
    a.director.touch(performance.now());
    if (!selectedRef.current && Math.abs(time - a.clock.realNow()) < 4 * MINUTE) a.clock.goLive();
    else a.clock.scrubTo(time);
  }, []);

  const openFromAxis = useCallback(
    (id: string) => {
      if (id !== selectedRef.current?.moment.id) void openMoment(id, originRef.current);
    },
    [openMoment],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (sceneRef.current === "prancha") void closePlate();
      else if (selectedRef.current) back();
      else if (sceneRef.current === "arquivo") void goHome();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePlate, goHome, back]);

  const live = now;
  const listed = useMemo(() => live?.moments ?? [], [live]);
  const inReplay = selected !== null && (scene === "replay" || replayed);
  const anchorTime = live?.now ?? tick.realNow;
  const axis = useMemo(() => {
    const zone = selected?.archive ? selected.description.timeZone : ZONE;
    const ticks: AxisTick[] = [];
    const marks: AxisMark[] = [];
    const recent = selected && !selected.archive && anchorTime - selected.moment.anchor.time < DAY;
    let min = anchorTime - DAY;
    let max = anchorTime + 3 * HOUR;
    let step = 10 * MINUTE;
    let liveAxis = true;
    if (selected && inReplay && scene !== "prancha") {
      const origin = selected.moment.anchor.time;
      min = origin - MINUTE;
      max = origin + 12 * MINUTE;
      step = 10_000;
      liveAxis = false;
      for (let t = origin; t <= max; t += MINUTE) {
        const minutes = Math.round((t - origin) / MINUTE);
        ticks.push({ time: t, label: minutes === 0 ? "ruptura" : minutes % 2 === 0 ? `+${minutes} min` : null });
      }
    } else {
      if (selected && !recent) {
        min = selected.moment.anchor.time - 2 * HOUR;
        max = selected.moment.anchor.time + 22 * HOUR;
        liveAxis = false;
      }
      for (let t = Math.ceil(min / HOUR) * HOUR; t <= max; t += HOUR) {
        const hour = hourOf(t, zone);
        const near = liveAxis && Math.abs(t - anchorTime) < 70 * MINUTE;
        ticks.push({ time: t, label: hour % 3 === 0 && !near ? (hour === 0 ? dayMonth(t, zone) : hourOnly(t, zone)) : null });
      }
    }
    const floor = inReplay ? 3 : 3.6;
    const numbered = new Map(listed.map((moment, index) => [moment.time, { moment, index }]));
    const source = selected && !recent ? selected.events : (live?.events ?? []);
    for (const event of source) {
      if (event.time < min || event.time > max || event.magnitude < floor) continue;
      const found = !selected || recent ? numbered.get(event.time) : undefined;
      const isAnchor = selected && !recent && event.time === selected.moment.anchor.time;
      marks.push({
        key: event.id,
        time: event.time,
        magnitude: event.magnitude,
        basis: "observed",
        numeral: found ? numeral(found.index) : isAnchor ? "∗" : undefined,
        momentId: found ? found.moment.id : isAnchor ? selected!.moment.id : undefined,
      });
    }
    return { min, max, ticks, marks, step, zone, live: liveAxis };
  }, [selected, inReplay, scene, listed, live, anchorTime]);

  const lead = listed[0] ?? live?.onThisDay ?? null;
  const place: LonLat = selected ? selected.moment.anchor.position : center;
  const localZoneLabel = selected?.archive ? "no local" : "no seu horário";
  const axisCaption = selected ? `Luz no epicentro · horas ${selected.archive ? "do local" : "do seu fuso"}` : `Luz em ${shortCoordinates(center)}, o centro da imagem · horas do seu fuso`;
  const flag =
    inReplay && scene !== "prancha" && selected
      ? timecode((tick.time - selected.moment.anchor.time) / 1000)
      : `${hourMinute(tick.time, axis.zone)} · ${tick.live ? "agora" : Math.abs(tick.realNow - tick.time) > 400 * DAY ? dayMonth(tick.time, axis.zone) : ago(tick.realNow - tick.time)}`;
  const pins = useMemo(() => {
    const list = listed.map((moment, index) => ({ id: moment.id, position: moment.position, label: numeral(index) }));
    if (selected && !list.some((pin) => pin.id === selected.moment.id)) list.push({ id: selected.moment.id, position: selected.moment.anchor.position, label: "∗" });
    return list;
  }, [listed, selected]);
  useEffect(() => {
    for (const pin of pins) anchors.current.set(pin.id, { position: pin.position, altitude: 0 });
  }, [pins]);
  useEffect(() => {
    if (scene === "arquivo" && archiveMode.mode === "place") anchors.current.set("place", { position: [archiveMode.lon, archiveMode.lat], altitude: 0 });
    else anchors.current.delete("place");
  }, [scene, archiveMode]);

  return (
    <main ref={rootRef} className="estudo vigilia" data-atlas-theme={theme} data-scene={scene} data-veil={veil} data-ready={ready} data-replayed={inReplay}>
      <div ref={containerRef} className="globe" />
      <div className="scrim" aria-hidden />
      <div className="pins">
        {scene !== "arquivo" &&
          pins.map((pin) => (
            <button key={pin.id} ref={register(pin.id)} type="button" className="pin" data-on="false" aria-current={pin.id === selected?.moment.id} onClick={() => void openMoment(pin.id, originRef.current)}>
              <i aria-hidden />
              <span>{pin.label}</span>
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
        <div ref={register("place")} className="tag tag-place" data-on="false" aria-hidden>
          <i />
        </div>
        <div ref={register("iss")} className="tag tag-iss" data-on="false">
          Estação Espacial
        </div>
      </div>
      <Probe probe={probe} />
      <div className="chrome">
        <Wordmark fraction={phase.fraction} angle={phase.angle} />
        <Readout time={tick.time} live={tick.live} realNow={tick.realNow} zoneLabel={localZoneLabel} zoneClock={hourMinute(tick.time, axis.zone)} onLive={() => void goHome()} />
        {scene === "arquivo" ? (
          <ArchivePanel
            mode={archiveMode}
            minMagnitude={archiveMagnitude}
            kind={archiveKind}
            items={archiveResult.items}
            loading={archiveResult.key !== archiveKey}
            onMode={setArchiveMode}
            onMagnitude={setArchiveMagnitude}
            onKind={setArchiveKind}
            onOpen={(item) => void openMoment(item.id, "arquivo")}
            onClose={() => void goHome()}
          />
        ) : inReplay && scene !== "prancha" && selected ? (
          <section className="card card-replay">
            <Kicker kind={selected.moment.kind} time={selected.moment.anchor.time} archive={selected.archive} place={selected.description.place} realNow={tick.realNow} />
            <p className="timecode">
              <span ref={timecodeRef}>{timecode((tick.time - selected.moment.anchor.time) / 1000)}</span>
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
                <button type="button" className="action action-quiet" onClick={back}>
                  {origin === "arquivo" ? "Voltar ao arquivo" : "Voltar para agora"}
                </button>
              </div>
            )}
          </section>
        ) : scene === "prancha" ? null : selected ? (
          <section className="card" key={selected.moment.id}>
            <Kicker kind={selected.moment.kind} time={selected.moment.anchor.time} archive={selected.archive} place={selected.description.place} realNow={tick.realNow} />
            <h1 className="title" data-long={selected.description.title.length > 40}>
              {selected.description.title}
            </h1>
            <p className="lede">{selected.description.lede}</p>
            <Highlights facts={selected.description.highlights} />
            <div className="actions">
              <button type="button" className="action action-main" onClick={() => void play()}>
                Reconstituir
              </button>
              <button type="button" className="action" onClick={() => void openPlate()}>
                Ler a prancha
              </button>
              <button type="button" className="action action-quiet" onClick={back}>
                {origin === "arquivo" ? "Voltar ao arquivo" : "Voltar para agora"}
              </button>
            </div>
          </section>
        ) : lead ? (
          <section className="card" key={lead.id}>
            <Kicker kind={lead.kind} time={lead.time} archive={lead.archive} place={lead.place} realNow={tick.realNow} />
            <h1 className="title" data-long={lead.title.length > 40}>
              {lead.title}
            </h1>
            <p className="lede">{lead.lede}</p>
            <div className="actions">
              <button type="button" className="action action-main" onClick={() => void openMoment(lead.id, "agora")}>
                Ver o momento
              </button>
            </div>
          </section>
        ) : (
          <section className="card">
            <h1 className="title">{offline ? "O motor não está respondendo" : "Um dia calmo"}</h1>
            <p className="lede">{offline ? "Sem o motor, o globo mostra só o dia, a noite e a Estação Espacial. Rode pnpm engine serve." : "Nenhum tremor se destacou nas últimas 24 horas."}</p>
          </section>
        )}
        {scene === "agora" && <Rail moments={listed} onThisDay={live?.onThisDay ?? null} activeId={null} realNow={tick.realNow} onOpen={(moment) => void openMoment(moment.id, moment.archive ? "arquivo" : "agora")} onArchive={() => void openArchive()} />}
        {scene === "arquivo" ? (
          <DecadeAxis points={shownPoints} year={archiveMode.mode === "year" ? archiveMode.year : null} onYear={(year) => setArchiveMode({ mode: "year", year })} />
        ) : (
          <LightAxis
            handle={axisRef}
            min={axis.min}
            max={axis.max}
            now={axis.live && !inReplay ? anchorTime : null}
            place={place}
            theme={theme}
            marks={axis.marks}
            ticks={axis.ticks}
            caption={axisCaption}
            nowLabel="agora"
            flag={flag}
            step={axis.step}
            onScrub={scrub}
            onMoment={openFromAxis}
          />
        )}
      </div>
      <Sheet page={selected} open={scene === "prancha"} realNow={tick.realNow} onClose={() => void closePlate()} />
      {error && <p className="estudo-error">Não foi possível abrir o globo. {error}</p>}
    </main>
  );
}
