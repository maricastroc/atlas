"use client";

import {
  createClock,
  DAY,
  DEG,
  angularDistance,
  chapterStart,
  destination,
  EARTH_RADIUS_KM,
  HOUR,
  lonLatToUnit,
  MINUTE,
  solarState,
  sunElevationAt,
  LINK_PARAMS,
  readSceneLink,
  screenAt,
  scriptAt,
  writeSceneLink,
  wrapLongitude,
  type CameraPose,
  type Clock,
  type FrameState,
  type LonLat,
  type SceneLink,
  type Script,
} from "@atlas/core";
import { aftershocksUntil, beatReached, captionAt, CHAPTER_NAMES, REPLAY, type Fact, type ReplayBeat, type ReplayChapter } from "@atlas/domain";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { browserName } from "../atlas/bench/metrics";
import { submitResult } from "../atlas/bench/runner";
import { loadNightLightsOrNone, loadStation } from "../atlas/data";
import { startLoop } from "../atlas/loop";
import { IDENTITY } from "../engines/maplibre/looks";
import type { GlobeEngine, Padding, SeismicStation } from "../engines/types";
import { createDirector, type Director, type ReplayFrame } from "./director";
import { ago, dayMonth, hourMinute, hourOf, hourOnly, kilometers, magnitude, paceLabel, replayClock, shortCoordinates, timecode } from "./format";
import { CATEGORY } from "../identity/words";
import { BasisLegend, CategoryLabel, Probe, Readout, Wordmark, type ProbeState } from "./ui/Chrome";
import { LightAxis, type AxisHandle, type AxisMark, type AxisTick } from "./ui/LightAxis";
import "../identity/tokens.css";
import "./stage.css";
import "./vigilia.css";
import { NEARBY, readArchiveList, readArchivePoints, readMoment, readNearby, readNow, readPlaces, readRegion, readReplay, type ServedReplay, toQuake, type ArchiveMode, type ArchivePoint, type PlaceResult, type RegionData, type MomentPage, type MomentSummary, type NowData } from "./data";
import { archiveBuffer, archivePose, inMode, listCenter, rangeForDiameter, regionPose } from "./archive";
import { PlaceSearch } from "./ui/PlaceSearch";
import { DecadeAxis } from "./ui/DecadeAxis";
import { ArchivePanel, Highlights, Kicker, numeral, Rail, Sheet, type PlateStep } from "./ui/Panels";
import { ReplayStat } from "./ui/ReplayStat";

type Scene = "agora" | "momento" | "replay" | "prancha" | "arquivo";
type Theme = "vigilia" | "prancha";

const STATION_DAYS = 14;
const THEME_SWAP_MS = 760;
const PLATE_TILES_MS = 1200;

function tilesLoaded(engine: GlobeEngine, limitMs: number): Promise<void> {
  const start = performance.now();
  return new Promise((resolve) => {
    const check = () => (engine.settled?.() !== false || performance.now() - start >= limitMs ? resolve() : requestAnimationFrame(check));
    check();
  });
}

function heroPose(time: number): CameraPose {
  const [lon] = solarState(time).subsolar;
  return { lon: wrapLongitude(lon + 99), lat: 34, rangeKm: 6600, heading: 62, tilt: 45 };
}

function momentPose(page: MomentPage): CameraPose {
  const [lon, lat] = page.moment.anchor.position;
  const spread = page.events.reduce((max, event) => Math.max(max, angularDistance(page.moment.anchor.position, event.position) * DEG * EARTH_RADIUS_KM), 0);
  const rangeKm = Math.min(4200, Math.max(1100, 900 + Math.min(spread, 600) * 3 + Math.max(0, page.moment.anchor.magnitude - 5) * 350));
  return { lon, lat, rangeKm, heading: -18, tilt: 50 };
}

const platePose = (page: MomentPage): CameraPose => ({ lon: page.moment.anchor.position[0], lat: page.moment.anchor.position[1], rangeKm: 19000, heading: 0, tilt: 0 });

const ownEvents = (page: MomentPage, realNow: number) => page.archive || realNow - page.moment.anchor.time >= DAY;

const LIVE_FLOOR = 3.5;
const STALE_MS = 15 * MINUTE;
const ARCHIVE_TOP = 60;
const archivePanelHeight = (h: number) => 120 + 0.42 * h;

function archiveRange(): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= 760) return 21000;
  return rangeForDiameter(Math.min(w - 40, h - ARCHIVE_TOP - archivePanelHeight(h) - 24), h);
}

function archiveScale(): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= 760) return 1;
  return Math.max(0.55, Math.min(1, Math.min(w - 40, h - ARCHIVE_TOP - archivePanelHeight(h) - 24) / 560));
}

function paddingFor(scene: Scene): Padding {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < 760 && scene === "arquivo") return { left: 0, top: ARCHIVE_TOP, right: 0, bottom: archivePanelHeight(h) + 12 };
  if (w < 760) return { left: 0, top: 0, right: 0, bottom: h * (scene === "prancha" ? 0.5 : scene === "replay" ? 0.48 : 0.34) };
  if (scene === "prancha") return { left: 0, top: 30, right: Math.min(w * 0.44, 640), bottom: 110 };
  if (scene === "replay") return { left: w * 0.2, top: 0, right: 0, bottom: 100 };
  if (scene === "arquivo") return { left: Math.min(560, w * 0.4) + Math.min(44, Math.max(20, w * 0.028)) + 24, top: 0, right: 0, bottom: 110 };
  if (scene === "momento") return { left: w * 0.32, top: 0, right: 0, bottom: 110 };
  return { left: w * 0.22, top: 0, right: 0, bottom: 40 };
}

function bearing(from: LonLat, to: LonLat): number {
  const phi1 = from[1] * DEG;
  const phi2 = to[1] * DEG;
  const delta = (to[0] - from[0]) * DEG;
  return Math.atan2(Math.sin(delta) * Math.cos(phi2), Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(delta)) / DEG;
}

const countFloor = (page: MomentPage) => {
  const display = page.description.facts.find((fact) => fact.id === "countFloor")?.display;
  return display ? Number(display.replace(",", ".")) : null;
};

const aftershockEvents = (page: MomentPage) => {
  const floor = countFloor(page) ?? 0;
  return page.events.filter((event) => event.time > page.moment.anchor.time && event.magnitude >= floor - 1e-9);
};

function aftershockPose(page: MomentPage): CameraPose | null {
  const origin = page.moment.anchor.position;
  const distances = aftershockEvents(page)
    .map((event) => angularDistance(origin, event.position) * DEG * EARTH_RADIUS_KM)
    .sort((a, b) => a - b);
  if (!distances.length) return null;
  const spread = distances[Math.min(distances.length - 1, Math.floor(distances.length * 0.9))]!;
  return { lon: origin[0], lat: origin[1], rangeKm: Math.min(9000, Math.max(800, spread * 6)), heading: 0, tilt: 0 };
}

function momentInUrl(): string | null {
  return new URLSearchParams(location.search).get("momento");
}

function writeUrl(id: string | null, plate = false) {
  if (momentInUrl() === id) return;
  const url = new URL(location.href);
  url.searchParams.delete(LINK_PARAMS.instant);
  url.searchParams.delete(LINK_PARAMS.camera);
  if (id) url.searchParams.set("momento", id);
  else url.searchParams.delete("momento");
  history.pushState({ momento: id, prancha: plate }, "", url);
}

function replaceSceneUrl(link: SceneLink) {
  const next = writeSceneLink(location.href, link);
  if (next !== location.href) history.replaceState(history.state, "", next);
}

const noSubscription = () => () => {};
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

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

export interface FirstCard {
  id: string;
  kicker: string[];
  title: string;
  lede: string;
  highlights: Fact[];
}

export default function Vigilia({ initialMoment, firstCard = null }: { initialMoment?: string | null; firstCard?: FirstCard | null }) {
  const rootRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const api = useRef<Api | null>(null);
  const axisRef = useRef<AxisHandle>(null);
  const freshReplay = useRef(false);
  const nodes = useRef(new Map<string, HTMLElement>());
  const anchors = useRef(new Map<string, Anchor>());
  const sceneRef = useRef<Scene>("agora");
  const themeRef = useRef<Theme>("vigilia");
  const selectedRef = useRef<MomentPage | null>(null);
  const originRef = useRef<"agora" | "arquivo">("agora");
  const nowRef = useRef<NowData | null>(null);
  const captionRef = useRef("");
  const statAt = useRef(0);
  const request = useRef(0);
  const timers = useRef<number[]>([]);
  const returnFocus = useRef<HTMLElement | null>(null);
  const reduced = useRef(false);
  const offlineRef = useRef(false);

  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  const zone = useSyncExternalStore(noSubscription, localZone, () => "UTC");
  const [ready, setReady] = useState(false);
  const [firstGone, setFirstGone] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scene, setSceneState] = useState<Scene>("agora");
  const [selected, setSelectedState] = useState<MomentPage | null>(null);
  const [replayed, setReplayed] = useState(false);
  const [theme, setThemeState] = useState<Theme>("vigilia");
  const [veil, setVeil] = useState(false);
  const [now, setNow] = useState<NowData | null>(null);
  const [tick, setTick] = useState({ time: 0, realNow: 0, live: true });
  const [center, setCenter] = useState<LonLat>([0, 0]);
  const [phase, setPhase] = useState({ fraction: 0.5, angle: 0 });
  const [caption, setCaption] = useState("");
  const [stat, setStat] = useState<{ p: number | null; s: number | null; reached: number; total: number; chapter: ReplayChapter | null; beat: ReplayBeat | null; screen: number; aftershocks: number; at: number; speed: number; playing: boolean; done: boolean; preparing: boolean }>({ p: null, s: null, reached: 0, total: 0, chapter: null, beat: null, screen: 0, aftershocks: 0, at: 0, speed: 0, playing: false, done: false, preparing: false });
  const [replayScript, setReplayScript] = useState<Script<ReplayChapter> | null>(null);
  const [served, setServed] = useState<ServedReplay | null>(null);
  const replayScriptRef = useRef<Script<ReplayChapter> | null>(null);
  const replayRef = useRef<ServedReplay | null>(null);
  const replayPrefetch = useRef<{ id: string; promise: Promise<ServedReplay | null> } | null>(null);
  const [copied, setCopied] = useState<"copied" | "address" | null>(null);
  const copiedTimer = useRef(0);
  const [probe, setProbe] = useState<ProbeState | null>(null);
  const [archiveMode, setArchiveMode] = useState<ArchiveMode>({ mode: "top" });
  const [archiveMagnitude, setArchiveMagnitude] = useState(7);
  const [archiveResult, setArchiveResult] = useState<{ key: string; items: MomentSummary[]; failed: boolean }>({ key: "", items: [], failed: false });
  const [origin, setOrigin] = useState<"agora" | "arquivo">("agora");
  const [archivePoints, setArchivePoints] = useState<ArchivePoint[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [viewport, setViewport] = useState(0);
  const [nearby, setNearby] = useState<{ id: string; items: MomentSummary[] }>({ id: "", items: [] });
  const [trail, setTrail] = useState<PlateStep[]>([]);
  const trailRef = useRef<PlateStep[]>([]);
  const opening = useRef(false);
  const touched = useRef(false);
  const leadRef = useRef<MomentSummary | null>(null);
  const pickedRef = useRef<string | null>(null);
  const [region, setRegion] = useState<RegionData | null>(null);
  const regionIds = useMemo(() => new Set(region?.ids ?? []), [region]);
  const archiveMatch = useMemo(() => (archiveMode.mode === "top" ? null : (point: ArchivePoint) => inMode(archiveMode, point, regionIds)), [archiveMode, regionIds]);
  const framed = useRef("");
  const archiveResultRef = useRef(archiveResult);
  const pickedId = picked && archiveResult.items.some((item) => item.id === picked) ? picked : null;

  const setScene = (next: Scene) => {
    api.current?.engine.setOrbit?.(next === "agora");
    sceneRef.current = next;
    setSceneState(next);
  };
  const select = (page: MomentPage | null) => {
    selectedRef.current = page;
    setSelectedState(page);
  };
  const setTheme = (next: Theme) => {
    themeRef.current = next;
    setThemeState(next);
  };
  const later = (work: () => void, ms: number) => {
    timers.current.push(window.setTimeout(work, ms));
  };
  const clearTimers = () => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  };
  const seconds = (value: number) => (reduced.current ? 0.001 : value);
  const current = (ticket: number) => ticket === request.current;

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
    const offset = frame.point.offset;
    const served = replayRef.current;
    const screen = frame.point.screen;
    const spoken = served ? captionAt(served, screen) : null;
    const pOn = !served || beatReached(served, "p", screen);
    const sOn = !served || beatReached(served, "s", screen);
    if (pOn && frame.pDegrees && frame.pDegrees > REPLAY.labelDegrees) anchors.current.set("wave-p", { position: destination(origin, 22, frame.pDegrees), altitude: 0 });
    else anchors.current.delete("wave-p");
    if (sOn && frame.sDegrees && frame.sDegrees > REPLAY.labelDegrees) anchors.current.set("wave-s", { position: destination(origin, 58, frame.sDegrees), altitude: 0 });
    else anchors.current.delete("wave-s");
    for (const wave of ["p", "s"] as const) {
      const node = nodes.current.get(`wave-${wave}`);
      const focus = String(spoken?.beat === wave);
      if (node && node.dataset.focus !== focus) node.dataset.focus = focus;
    }
    const text = spoken?.text ?? "";
    const a = api.current;
    if (a && !frame.playing) replaceSceneUrl({ moment: page.moment.id, instant: offset, camera: a.director.following() ? null : a.engine.getCamera() });
    else if (frame.playing && new URLSearchParams(location.search).has(LINK_PARAMS.instant)) replaceSceneUrl({ moment: page.moment.id, instant: null, camera: null });
    if (text !== captionRef.current) {
      captionRef.current = text;
      setCaption(text);
    }
    if (at - statAt.current > 240 || frame.done || !frame.playing || freshReplay.current) {
      statAt.current = at;
      freshReplay.current = false;
      const time = page.moment.anchor.time + offset * 1000;
      const floor = page.moment.kind === "swarm" ? -Infinity : (countFloor(page) ?? 0);
      setStat((previous) => ({ ...previous, p: frame.pDegrees, s: frame.sDegrees, reached: frame.reached, chapter: frame.point.chapter.id, beat: spoken?.beat ?? null, screen, aftershocks: aftershocksUntil(page.events, page.moment.anchor.time, floor, time), at: time, speed: frame.speed, playing: frame.playing, done: frame.done, preparing: false }));
    }
  }, []);

  const showLive = useCallback((data: NowData | null) => {
    const a = api.current;
    if (!a || !data) return;
    a.engine.setQuakes?.(data.events.map((event) => toQuake(event, event.place)));
  }, []);

  const showMomentQuakes = useCallback(
    (page: MomentPage) => {
      const a = api.current;
      if (!a) return;
      if (ownEvents(page, a.clock.realNow())) a.engine.setQuakes?.(page.events.map((event) => toQuake(event)));
      else showLive(nowRef.current);
    },
    [showLive],
  );

  const clearWaves = () => {
    api.current?.director.clearScene();
    const link = readSceneLink(location.search);
    if (link && (link.instant !== null || link.camera)) replaceSceneUrl({ ...link, instant: null, camera: null });
    anchors.current.delete("wave-p");
    anchors.current.delete("wave-s");
  };

  const leavePlate = useCallback(async (ticket: number) => {
    const a = api.current;
    if (!a || (themeRef.current === "vigilia" && a.director.lookMix() === 0)) return;
    setVeil(true);
    clearTimers();
    later(() => setTheme("vigilia"), reduced.current ? 0 : THEME_SWAP_MS);
    await a.director.morph(0, seconds(1.6));
    if (current(ticket)) setVeil(false);
  }, []);

  const openMoment = useCallback(
    async (id: string, origin: "agora" | "arquivo", options: { fromHistory?: boolean; still?: boolean } = {}) => {
      const a = api.current;
      if (!a) return;
      const ticket = ++request.current;
      if (!options.fromHistory && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) returnFocus.current = document.activeElement;
      const page = await readMoment(id);
      if (!current(ticket)) return;
      if (!page) {
        setNotice(offlineRef.current ? "Os dados não chegaram, e este momento não pôde ser aberto. Tente de novo em instantes." : "Não encontramos este momento. Ele pode ter sido reunido a outro ou retirado.");
        if (momentInUrl() === id) {
          const url = new URL(location.href);
          url.searchParams.delete("momento");
          history.replaceState(null, "", url);
        }
        return;
      }
      setNotice(null);
      await leavePlate(ticket);
      if (!current(ticket)) return;
      setTrail([]);
      setProbe(null);
      clearWaves();
      setReplayed(false);
      originRef.current = origin;
      setOrigin(origin);
      a.engine.setArchive?.(null);
      showMomentQuakes(page);
      select(page);
      setScene("momento");
      if (!options.fromHistory) writeUrl(page.moment.id);
      requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
      await a.director.fly({ to: momentPose(page), padding: paddingFor("momento"), time: page.moment.anchor.time, seconds: reduced.current || options.still ? 0.001 : undefined });
    },
    [showMomentQuakes, leavePlate],
  );

  const homePose = (time: number): CameraPose => {
    const lead = leadRef.current;
    return lead ? { lon: lead.position[0], lat: lead.position[1], rangeKm: 9000, heading: 0, tilt: 30 } : heroPose(time);
  };

  const goHome = useCallback(
    async (options: { fromHistory?: boolean } = {}) => {
      const a = api.current;
      if (!a) return;
      const ticket = ++request.current;
      await leavePlate(ticket);
      if (!current(ticket)) return;
      setTrail([]);
      clearWaves();
      setReplayed(false);
      select(null);
      setScene("agora");
      a.engine.setArchive?.(null);
      showLive(nowRef.current);
      if (!options.fromHistory) writeUrl(null);
      returnFocus.current?.focus({ preventScroll: true });
      returnFocus.current = null;
      const target = a.clock.realNow();
      const arrived = await a.director.fly({ to: homePose(target), padding: paddingFor("agora"), time: target, seconds: reduced.current ? 0.001 : undefined });
      if (arrived && current(ticket)) a.clock.goLive();
    },
    [showLive, leavePlate],
  );

  const openArchive = useCallback(
    async (options: { fromHistory?: boolean; to?: CameraPose } = {}) => {
      const a = api.current;
      if (!a) return;
      const ticket = ++request.current;
      await leavePlate(ticket);
      if (!current(ticket)) return;
      setTrail([]);
      clearWaves();
      setReplayed(false);
      select(null);
      setProbe(null);
      setScene("arquivo");
      a.engine.setQuakes?.([]);
      if (!options.fromHistory) writeUrl(null);
      setPicked(null);
      const known = archiveResultRef.current.items;
      framed.current = known.map((item) => item.id).join(",");
      const center: LonLat = known.length ? listCenter(known) : [a.engine.getCamera().lon, 12];
      const live = a.clock.isLive();
      const arrived = await a.director.fly({ to: options.to ?? archivePose(center, archiveRange()), padding: paddingFor("arquivo"), time: live ? undefined : a.clock.realNow(), lift: 0, seconds: reduced.current ? 0.001 : undefined });
      if (arrived && current(ticket)) a.clock.goLive();
    },
    [leavePlate],
  );

  const choosePlace = useCallback(
    async (place: PlaceResult) => {
      const data = await readRegion(place.id);
      if (!data) return;
      setRegion(data);
      setArchiveMode({ mode: "region", place: data.place, year: null });
      api.current?.engine.setOutline?.(data.outline.length ? data.outline : null);
      const pad = paddingFor("arquivo");
      const free = Math.min(window.innerWidth - pad.left - pad.right, window.innerHeight - pad.top - pad.bottom);
      const to = regionPose(data.place, (0.68 * free) / window.innerHeight, Math.max(21000, archiveRange()));
      if (sceneRef.current !== "arquivo") {
        void openArchive({ to });
        return;
      }
      setPicked(null);
      const a = api.current;
      if (!a) return;
      const live = a.clock.isLive();
      void a.director.fly({ to, padding: paddingFor("arquivo"), time: live ? undefined : a.clock.realNow(), lift: 0, seconds: reduced.current ? 0.001 : undefined });
    },
    [openArchive],
  );

  const clearPlace = useCallback(() => {
    setRegion(null);
    setArchiveMode({ mode: "top" });
    api.current?.engine.setOutline?.(null);
  }, []);

  const back = useCallback(() => {
    if (originRef.current === "arquivo") void openArchive();
    else void goHome();
  }, [goHome, openArchive]);

  const loadPlan = async (page: MomentPage) => {
    const a = api.current;
    if (!a) return null;
    const early = replayPrefetch.current?.id === page.moment.id ? replayPrefetch.current.promise : null;
    replayPrefetch.current = null;
    const served = replayRef.current?.momentId === page.moment.id ? replayRef.current : await (early ?? readReplay(page.moment.id));
    if (!served) return null;
    replayRef.current = served;
    replayScriptRef.current = served.script;
    setReplayScript(served.script);
    setServed(served);
    const anchor = page.moment.anchor;
    return {
      script: served.script,
      origin: anchor.position,
      originTime: anchor.time,
      depthKm: anchor.depthKm ?? 0,
      stations: served.stations.map((station) => ({ code: station.code, position: station.position })),
      arrivals: served.stations.map((station) => station.arrival),
      stationsFrom: served.captions.find((caption) => caption.beat === "stations")?.screen ?? 0,
      beats: served.captions.map((caption, index) => ({ screen: caption.screen, hold: (served.captions[index + 1]?.screen ?? served.script.total) - caption.screen })),
      close: momentPose(page),
      aftershocks: aftershockPose(page),
      reduced: reduced.current,
    };
  };

  const startFresh = (page: MomentPage) => {
    freshReplay.current = true;
    captionRef.current = "";
    setCaption("");
    if (replayRef.current?.momentId !== page.moment.id) {
      replayRef.current = null;
      replayScriptRef.current = null;
      setReplayScript(null);
      setServed(null);
    }
    setStat((previous) => ({ ...previous, p: null, s: null, reached: 0, chapter: null, beat: null, screen: 0, aftershocks: 0, speed: 0, playing: false, done: false, preparing: true }));
  };

  const play = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    const ticket = ++request.current;
    setProbe(null);
    startFresh(page);
    setScene("replay");
    setReplayed(true);
    clearWaves();
    const plan = await loadPlan(page);
    if (!current(ticket)) return;
    if (!plan) {
      setNotice("A reconstituição não pôde ser carregada. Tente de novo em instantes.");
      setScene("momento");
      setReplayed(false);
      return;
    }
    a.director.prepare(plan);
    const arrived = await a.director.fly({ to: plan.close, padding: paddingFor("replay"), time: plan.originTime + plan.script.chapters[0]!.from * 1000, seconds: seconds(1.6) });
    if (!current(ticket)) return;
    if (arrived) await a.director.replay(plan);
    if (current(ticket) && sceneRef.current === "replay") setScene("momento");
  }, []);

  const openReplayAt = useCallback(async (instant: number, camera: CameraPose | null) => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    const ticket = ++request.current;
    setProbe(null);
    startFresh(page);
    clearWaves();
    const plan = await loadPlan(page);
    if (!current(ticket) || !plan) return;
    setScene("replay");
    setReplayed(true);
    a.director.prepare(plan);
    a.director.jump(camera ?? a.engine.getCamera(), paddingFor("replay"));
    const first = plan.script.chapters[0]!.from;
    const screen = screenAt(plan.script, instant) ?? (instant < first ? 0 : plan.script.total);
    a.director.seek(screen, { follow: camera === null });
  }, []);

  const copyLink = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    const replay = replayScriptRef.current;
    if (!a || !page) return;
    const screen = a.director.replayScreen();
    const link: SceneLink = { moment: page.moment.id, instant: screen !== null && replay ? scriptAt(replay, screen).offset : null, camera: a.director.following() ? null : a.engine.getCamera() };
    const url = writeSceneLink(location.origin + location.pathname, link);
    try {
      await navigator.clipboard.writeText(url);
      setCopied("copied");
    } catch {
      replaceSceneUrl(link);
      setCopied("address");
    }
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(null), 2600);
  }, []);

  const toggleReplay = useCallback(async () => {
    const a = api.current;
    if (!a) return;
    if (a.director.playingReplay()) {
      a.director.pause();
      return;
    }
    const running = a.director.resume();
    setScene("replay");
    if (!running) return;
    const ticket = ++request.current;
    await running;
    if (current(ticket) && sceneRef.current === "replay") setScene("momento");
  }, []);

  const openPlate = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    const ticket = ++request.current;
    if (document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    setProbe(null);
    setVeil(true);
    setScene("prancha");
    clearWaves();
    clearTimers();
    await a.director.fly({ to: platePose(page), padding: paddingFor("prancha"), time: page.moment.anchor.time, seconds: seconds(2.4), lift: 0 });
    if (!current(ticket)) return;
    await tilesLoaded(a.engine, PLATE_TILES_MS);
    if (!current(ticket)) return;
    later(() => setTheme("prancha"), reduced.current ? 0 : THEME_SWAP_MS);
    await a.director.morph(1, seconds(1.6));
    if (!current(ticket)) return;
    setVeil(false);
    document.querySelector<HTMLElement>(".sheet-title")?.focus({ preventScroll: true });
  }, []);

  const turnPlate = useCallback(
    async (id: string, options: { back?: boolean; fromHistory?: boolean } = {}) => {
      const a = api.current;
      const from = selectedRef.current;
      if (!a || !from) return;
      const ticket = ++request.current;
      const page = await readMoment(id);
      if (!current(ticket) || !page) return;
      const step = { id: from.moment.id, title: from.description.title, time: from.moment.anchor.time, timeZone: from.description.timeZone };
      setTrail((list) => (options.back ? list.slice(0, -1) : [...list, step]));
      clearWaves();
      setReplayed(false);
      originRef.current = "arquivo";
      setOrigin("arquivo");
      showMomentQuakes(page);
      select(page);
      if (!options.fromHistory) writeUrl(page.moment.id, true);
      document.querySelector(".sheet")?.scrollTo({ top: 0, behavior: reduced.current ? "auto" : "smooth" });
      requestAnimationFrame(() => document.querySelector<HTMLElement>(".sheet-title")?.focus({ preventScroll: true }));
      await a.director.fly({ to: platePose(page), padding: paddingFor("prancha"), time: page.moment.anchor.time, seconds: seconds(2.4), lift: 0 });
    },
    [showMomentQuakes],
  );

  const closePlate = useCallback(async () => {
    const a = api.current;
    const page = selectedRef.current;
    if (!a || !page) return;
    const ticket = ++request.current;
    setVeil(true);
    clearTimers();
    later(() => setTheme("vigilia"), reduced.current ? 0 : THEME_SWAP_MS);
    void a.director.fly({ to: momentPose(page), padding: paddingFor("momento"), time: page.moment.anchor.time, seconds: seconds(2.4), lift: 0 });
    await a.director.morph(0, seconds(1.6));
    if (!current(ticket)) return;
    setReplayed(false);
    setScene("momento");
    setVeil(false);
    requestAnimationFrame(() => (returnFocus.current ?? titleRef.current)?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    trailRef.current = trail;
  }, [trail]);

  const selectedId = selected?.moment.id ?? null;
  useEffect(() => {
    const page = selectedRef.current;
    if (!page || !selectedId) return;
    let live = true;
    readNearby(page.moment.anchor.position, page.moment.anchor.time).then((result) => {
      const items = (result?.moments ?? []).filter((item) => item.id !== selectedId).slice(0, NEARBY.count);
      if (live) setNearby({ id: selectedId, items: items.sort((a, b) => a.time - b.time) });
    });
    return () => {
      live = false;
    };
  }, [selectedId]);

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = media.matches;
    const onChange = () => (reduced.current = media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const container = containerRef.current;
    const root = rootRef.current;
    if (!container || !root) return;
    const sharedScene = readSceneLink(location.search);
    if (initialMoment && sharedScene?.moment === initialMoment && sharedScene.instant !== null) replayPrefetch.current = { id: initialMoment, promise: readReplay(initialMoment) };
    let cancelled = false;
    let engine: GlobeEngine | null = null;
    let stopLoop: (() => void) | null = null;
    const cleanups: (() => void)[] = [];
    const today = () => {
      const date = new Date();
      return { month: date.getMonth() + 1, day: date.getDate() };
    };
    const receive = (data: NowData | null) => {
      offlineRef.current = data === null;
      setOffline(data === null);
      if (!data) return;
      nowRef.current = data;
      setNow(data);
      leadRef.current = data.moments[0] ?? null;
      const a = api.current;
      if (!opening.current && a && sceneRef.current === "agora") {
        opening.current = true;
        if (leadRef.current && !touched.current) void a.director.fly({ to: homePose(a.clock.realNow()), padding: paddingFor("agora"), seconds: reduced.current ? 0.001 : undefined });
      }
      if (sceneRef.current === "agora" || (sceneRef.current === "momento" && selectedRef.current && !ownEvents(selectedRef.current, Date.now()))) showLive(data);
    };

    (async () => {
      const [lights, stationData, stationText] = await Promise.all([loadNightLightsOrNone(), loadStation(), fetch("/fixtures/stations-2024-01-01.txt").then((response) => response.text())]);
      if (cancelled) return;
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
        { quakes: [], station: stationData.orbit, tracks: null, trailSeconds: 0, nightLights: lights?.bitmap ?? null, archive: null },
        { interactive: true, initialCamera: home, look: IDENTITY.vigilia },
      );
      if (cancelled) {
        engine.destroy();
        return;
      }
      container.querySelector("canvas")?.setAttribute("aria-label", "Globo terrestre com os terremotos, o dia e a noite");
      engine.onContextLost(() => setError("O navegador interrompeu o desenho do globo. Recarregar a página costuma resolver."));
      const director = createDirector({
        engine,
        clock,
        padding: paddingFor("agora"),
        looks: { vigilia: IDENTITY.vigilia, prancha: IDENTITY.prancha },
        onPage: (color) => (root.style.backgroundColor = color),
        onReplay: (frame) => showReplayFrame(frame, performance.now()),
        still: new URLSearchParams(location.search).has("parado") || reduced.current,
      });
      director.jump(home, paddingFor("agora"));
      root.style.backgroundColor = IDENTITY.vigilia.page;
      api.current = { engine, clock, director, stations };
      setStat((previous) => ({ ...previous, total: stations.length }));

      engine.onInteraction(() => {
        touched.current = true;
        director.touch(performance.now());
        setProbe(null);
      });

      const { month, day } = today();
      void readNow(month, day).then((data) => !cancelled && receive(data));
      const refresh = window.setInterval(async () => {
        const date = today();
        receive(await readNow(date.month, date.day));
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
      let blockers: DOMRect[] = [];
      let blockersAt = 0;
      const placeAnchors = (frame: FrameState) => {
        const at = performance.now();
        if (at - blockersAt > 1000) {
          blockersAt = at;
          blockers = [...document.querySelectorAll<HTMLElement>(".wordmark, .hora, .card-replay")].map((node) => node.getBoundingClientRect());
        }
        const stationShown = frame.station && Math.abs(frame.time - stationData.orbit.epoch) < STATION_DAYS * DAY;
        if (stationShown) anchors.current.set("iss", { position: frame.station!.position, altitude: frame.station!.altitudeKm * 1000 });
        else anchors.current.delete("iss");
        const shown: { node: HTMLElement; point: [number, number] }[] = [];
        for (const [id, node] of nodes.current) {
          const anchor = anchors.current.get(id);
          let point = anchor && engine!.visible!(anchor.position[0], anchor.position[1], anchor.altitude) ? engine!.project(anchor.position[0], anchor.position[1], anchor.altitude) : null;
          const size = node.classList.contains("tag") ? (node.textContent?.length ?? 0) * 10 + 24 : 0;
          const x = point && size && point[0] + size > window.innerWidth - 8 ? point[0] - size : (point?.[0] ?? 0);
          if (point && size && blockers.some((box) => x < box.right + 6 && x + size > box.left - 6 && point![1] - 12 < box.bottom + 6 && point![1] + 12 > box.top - 6)) point = null;
          if (point && node.dataset.rank !== undefined) shown.push({ node, point });
          if (point) {
            node.style.transform = `translate3d(${x.toFixed(1)}px, ${point[1].toFixed(1)}px, 0)`;
            if (node.dataset.on !== "true") {
              node.dataset.on = "true";
              if (node instanceof HTMLButtonElement) node.tabIndex = 0;
            }
          } else if (node.dataset.on !== "false") {
            node.dataset.on = "false";
            if (node instanceof HTMLButtonElement) node.tabIndex = -1;
          }
        }
        shown.sort((a, b) => Number(a.node.dataset.rank) - Number(b.node.dataset.rank));
        const labeled: [number, number][] = [];
        for (const { node, point } of shown) {
          const crowded = labeled.some((other) => Math.hypot(other[0] - point[0], other[1] - point[1]) < 34);
          const quiet = crowded ? "true" : "false";
          if (node.dataset.quiet !== quiet) node.dataset.quiet = quiet;
          if (!crowded) labeled.push(point);
        }
      };
      stopLoop = startLoop(engine, clock, stationData.orbit, null, [
        {
          beforeUpdate: (at) => director.tick(at),
          afterUpdate(at, frame) {
            sample(at);
            const screen = director.replayScreen();
            axisRef.current?.setTime(screen !== null ? screen * 1000 : frame.time);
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
      const pressed = new Set<number>();
      let gesture: { start: [number, number]; touches: number } | null = null;
      const onDown = (event: PointerEvent) => {
        pressed.add(event.pointerId);
        if (pressed.size === 1) gesture = { start: [event.clientX, event.clientY], touches: 1 };
        else if (gesture) gesture.touches = Math.max(gesture.touches, pressed.size);
      };
      const onUp = (event: PointerEvent) => {
        pressed.delete(event.pointerId);
        if (pressed.size > 0 || !gesture) return;
        const { start, touches } = gesture;
        gesture = null;
        if (touches > 1 || sceneRef.current !== "arquivo") return;
        if (Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 6) return;
        const pick = engine!.pick!(event.clientX, event.clientY);
        if (pick.position) setArchiveMode({ mode: "place", lon: pick.position[0], lat: pick.position[1], label: shortCoordinates(pick.position) });
      };
      const onCancel = (event: PointerEvent) => {
        pressed.delete(event.pointerId);
        if (pressed.size === 0) gesture = null;
      };
      const onLeave = () => setProbe(null);
      container.addEventListener("pointermove", onMove);
      container.addEventListener("pointerdown", onDown);
      container.addEventListener("pointerup", onUp);
      container.addEventListener("pointercancel", onCancel);
      container.addEventListener("pointerleave", onLeave);
      cleanups.push(
        () => container.removeEventListener("pointermove", onMove),
        () => container.removeEventListener("pointerdown", onDown),
        () => container.removeEventListener("pointerup", onUp),
        () => container.removeEventListener("pointercancel", onCancel),
        () => container.removeEventListener("pointerleave", onLeave),
      );
      const onHistory = (event: PopStateEvent) => {
        const id = momentInUrl();
        const inPlate = sceneRef.current === "prancha" && id !== null;
        if (inPlate && trailRef.current.at(-1)?.id === id) void turnPlate(id, { back: true, fromHistory: true });
        else if (inPlate && (event.state as { prancha?: boolean } | null)?.prancha) void turnPlate(id, { fromHistory: true });
        else if (id) void openMoment(id, id.startsWith("a-") ? "arquivo" : "agora", { fromHistory: true });
        else if (sceneRef.current !== "agora" && sceneRef.current !== "arquivo") {
          if (originRef.current === "arquivo") void openArchive({ fromHistory: true });
          else void goHome({ fromHistory: true });
        }
      };
      window.addEventListener("popstate", onHistory);
      cleanups.push(() => window.removeEventListener("popstate", onHistory));
      setReady(true);
      window.setTimeout(() => setFirstGone(true), 900);
      if (probeMode === "arquivo") window.setTimeout(() => void openArchive(), 1500);
      if (probeMode === "lugar") window.setTimeout(() => void readPlaces("japão").then((found) => found?.places[0] && choosePlace(found.places[0])), 1500);
      if (initialMoment) {
        const link = readSceneLink(location.search);
        void openMoment(initialMoment, initialMoment.startsWith("a-") ? "arquivo" : "agora", { fromHistory: true, still: link?.instant !== null && link?.instant !== undefined }).then(() => {
          if (link && link.moment === initialMoment && link.instant !== null && selectedRef.current?.moment.id === initialMoment) void openReplayAt(link.instant, link.camera);
        });
      }
    })().catch((reason: unknown) => {
      console.error(reason);
      setError(
        /webgl/i.test(String(reason))
          ? "Este navegador não liberou o WebGL 2, que o globo usa para desenhar. Reiniciar o navegador costuma resolver. Se continuar, confira se a aceleração de hardware está ligada nas configurações."
          : "Algo deu errado ao preparar o globo. Recarregar a página costuma resolver.",
      );
    });

    return () => {
      cancelled = true;
      clearTimers();
      stopLoop?.();
      cleanups.forEach((cleanup) => cleanup());
      engine?.destroy();
      api.current = null;
    };
  }, [showReplayFrame, showLive, openMoment, openArchive, choosePlace, goHome, turnPlate, openReplayAt, initialMoment]);

  const archiveKey = JSON.stringify([archiveMode, archiveMagnitude]);
  useEffect(() => {
    if (scene !== "arquivo") return;
    let stale = false;
    readArchiveList(archiveMode, archiveMagnitude).then((result) => {
      if (stale) return;
      const items = result?.moments ?? [];
      setArchiveResult({ key: archiveKey, items, failed: result === null });
      const ids = items.map((item) => item.id).join(",");
      const a = api.current;
      if (!a || ids === framed.current || archiveMode.mode === "place" || archiveMode.mode === "region" || !items.length) return;
      framed.current = ids;
      const live = a.clock.isLive();
      void a.director.fly({ to: archivePose(listCenter(items), archiveRange()), padding: paddingFor("arquivo"), time: live ? undefined : a.clock.realNow(), lift: 0, seconds: reduced.current ? 0.001 : undefined }).then((arrived) => {
        if (arrived) a.clock.goLive();
      });
    });
    return () => {
      stale = true;
    };
  }, [scene, archiveMode, archiveMagnitude, archiveKey]);

  useEffect(() => {
    if (scene !== "arquivo") return;
    let stale = false;
    let timer = 0;
    const load = (attempt: number) =>
      readArchivePoints(archiveMagnitude).then((result) => {
        if (stale) return;
        if (result) setArchivePoints(result.points);
        else if (attempt < 3) timer = window.setTimeout(() => void load(attempt + 1), 2000 * attempt);
      });
    void load(1);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [scene, archiveMagnitude]);

  useEffect(() => {
    if (scene === "arquivo") api.current?.engine.setArchive?.(archiveBuffer(archivePoints, archiveMode, archiveScale(), regionIds));
  }, [scene, archivePoints, archiveMode, viewport, regionIds]);

  useEffect(() => {
    pickedRef.current = pickedId;
    archiveResultRef.current = archiveResult;
  }, [pickedId, archiveResult]);

  const pick = useCallback((item: MomentSummary) => {
    setPicked(item.id);
    void api.current?.director.fly({ to: archivePose(item.position, archiveRange()), padding: paddingFor("arquivo"), lift: 0, seconds: reduced.current ? 0.001 : undefined });
  }, []);

  const scrub = useCallback((time: number) => {
    const a = api.current;
    if (!a) return;
    if (a.director.replayScreen() !== null) {
      if (!freshReplay.current) a.director.seek(time / 1000);
      return;
    }
    if (sceneRef.current === "replay") return;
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
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setViewport((value) => value + 1);
        const a = api.current;
        const now = sceneRef.current;
        if (!a || now === "replay") return;
        const camera = a.engine.getCamera();
        const to = now === "arquivo" ? archivePose([camera.lon, camera.lat], archiveRange()) : camera;
        void a.director.fly({ to, padding: paddingFor(now), lift: 0, seconds: reduced.current ? 0.001 : 0.5 });
      }, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === " " && api.current?.director.replayScreen() !== null && (sceneRef.current === "replay" || sceneRef.current === "momento")) {
        const target = event.target as HTMLElement | null;
        if (target?.closest("button, input, textarea, select, [contenteditable]")) return;
        event.preventDefault();
        void toggleReplay();
        return;
      }
      if (event.key !== "Escape") return;
      if (sceneRef.current === "prancha") void closePlate();
      else if (selectedRef.current) back();
      else if (sceneRef.current === "arquivo" && pickedRef.current) setPicked(null);
      else if (sceneRef.current === "arquivo") void goHome();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePlate, goHome, back, toggleReplay]);

  const live = now;
  const listed = useMemo(() => live?.moments ?? [], [live]);
  const inReplay = selected !== null && (scene === "replay" || replayed);
  const anchorTime = live?.now ?? tick.realNow;
  const axis = useMemo(() => {
    const axisZone = selected?.archive ? selected.description.timeZone : zone;
    const ticks: AxisTick[] = [];
    const marks: AxisMark[] = [];
    const recent = selected !== null && !ownEvents(selected, anchorTime);
    let min = anchorTime - DAY;
    let max = anchorTime + 3 * HOUR;
    let step = 10 * MINUTE;
    let liveAxis = true;
    let timeAt: ((value: number) => number | null) | null = null;
    if (selected && inReplay && scene !== "prancha" && replayScript) {
      const origin = selected.moment.anchor.time;
      min = 0;
      max = replayScript.total * 1000;
      step = 500;
      liveAxis = false;
      replayScript.chapters.forEach((chapter, index) => {
        const start = chapterStart(replayScript, index);
        if (index > 0) ticks.push({ time: start * 1000, label: null });
        ticks.push({ time: (start + chapter.screen / 2) * 1000, label: CHAPTER_NAMES[chapter.id] });
      });
      const floor = countFloor(selected) ?? 0;
      for (const event of selected.events) {
        if (event.time !== origin && (event.time < origin || event.magnitude < floor - 1e-9)) continue;
        const screen = screenAt(replayScript, (event.time - origin) / 1000);
        if (screen === null) continue;
        marks.push({ key: event.id, time: screen * 1000, magnitude: event.magnitude, basis: "observed", numeral: event.time === origin ? "∗" : undefined, momentId: event.time === origin ? selected.moment.id : undefined, label: event.time === origin ? selected.description.title : undefined });
      }
      timeAt = (value) => {
        const point = scriptAt(replayScript, value / 1000);
        return point.chapter.id === "replicas" || (point.chapter.id === "depois" && replayScript.chapters.some((chapter) => chapter.id === "replicas")) ? null : origin + point.offset * 1000;
      };
      return { min, max, ticks, marks, step, zone: axisZone, live: liveAxis, timeAt };
    } else {
      if (selected && !recent) {
        min = selected.moment.anchor.time - 2 * HOUR;
        max = selected.moment.anchor.time + 22 * HOUR;
        liveAxis = false;
      }
      for (let t = Math.ceil(min / HOUR) * HOUR; t <= max; t += HOUR) {
        const hour = hourOf(t, axisZone);
        const near = liveAxis && Math.abs(t - anchorTime) < 70 * MINUTE;
        ticks.push({ time: t, label: hour % 3 === 0 && !near ? (hour === 0 ? dayMonth(t, axisZone) : hourOnly(t, axisZone)) : null });
      }
    }
    const floor = inReplay ? 3 : selected && !recent ? 3.6 : LIVE_FLOOR;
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
        label: found ? found.moment.title : isAnchor ? selected!.description.title : undefined,
      });
    }
    return { min, max, ticks, marks, step, zone: axisZone, live: liveAxis, timeAt };
  }, [selected, inReplay, scene, listed, live, anchorTime, zone, replayScript]);

  const lead = listed[0] ?? null;
  const stale = live !== null && (live.collectedAt === null || tick.realNow - live.collectedAt > STALE_MS);
  const dayCard = !lead && live && !stale ? live.day : null;
  const place: LonLat = selected ? selected.moment.anchor.position : center;
  const atSea = selected?.archive === true && selected.description.timeZone === "UTC";
  const zoneWord = selected?.archive ? (atSea ? "UTC" : "hora local") : "seu horário";
  const axisText =
    selected && inReplay && scene !== "prancha" && replayScript
      ? { caption: "Reconstituição em capítulos", note: "A cor da faixa mostra o dia e a noite no epicentro." }
      : selected
        ? { caption: "O dia e a noite no epicentro, hora a hora", note: null }
        : { caption: `Terremotos de magnitude ${magnitude(LIVE_FLOOR)} ou mais nas últimas 24 horas`, note: "A altura das barras indica a magnitude. A cor da faixa mostra o dia e a noite, hora a hora, no centro do que você vê." };
  const replayStart = replayScript?.chapters[0]?.from ?? -REPLAY.before;
  const replaySeconds = selected ? (stat.preparing ? replayStart : (tick.time - selected.moment.anchor.time) / 1000) : 0;
  const clockTime = selected && inReplay && scene !== "prancha" && stat.preparing ? selected.moment.anchor.time + replayStart * 1000 : tick.time;
  const narrow = mounted && viewport >= 0 && window.innerWidth < 760;
  const flag =
    inReplay && scene !== "prancha" && selected
      ? narrow
        ? replayClock(replaySeconds).value
        : timecode(replaySeconds)
      : selected
        ? hourMinute(tick.time, axis.zone)
        : `${hourMinute(tick.time, axis.zone)} · ${tick.live ? "agora" : ago(tick.realNow - tick.time)}`;
  const archivePins = scene === "arquivo";
  const pins = useMemo(() => {
    if (archivePins) return archiveResult.items.map((moment, index) => ({ id: moment.id, position: moment.position, label: numeral(index), title: moment.title, rank: index }));
    const list: { id: string; position: LonLat; label: string; title: string; rank?: number }[] = listed.map((moment, index) => ({ id: moment.id, position: moment.position, label: numeral(index), title: moment.title }));
    if (selected && !list.some((pin) => pin.id === selected.moment.id)) list.push({ id: selected.moment.id, position: selected.moment.anchor.position, label: "∗", title: selected.description.title });
    return list;
  }, [listed, selected, archivePins, archiveResult.items]);
  useEffect(() => {
    for (const pin of pins) anchors.current.set(pin.id, { position: pin.position, altitude: 0 });
  }, [pins]);
  useEffect(() => {
    if (scene === "arquivo" && archiveMode.mode === "place") anchors.current.set("place", { position: [archiveMode.lon, archiveMode.lat], altitude: 0 });
    else if (scene === "arquivo" && archiveMode.mode === "region" && archiveMode.place.kind === "city") anchors.current.set("place", { position: archiveMode.place.center, altitude: 0 });
    else anchors.current.delete("place");
  }, [scene, archiveMode]);

  const momentZone = (summary: MomentSummary) => summary.timeZone ?? "UTC";

  return (
    <main ref={rootRef} className="stage vigilia" data-atlas-theme={theme} data-scene={scene} data-veil={veil} data-ready={ready} data-replayed={inReplay}>
      <div ref={containerRef} className="globe" />
      <div className="scrim" aria-hidden />
      {firstCard && !firstGone && (
        <div className="first-paint" aria-hidden={ready}>
          <section className="card">
            <p className="kicker">
              {firstCard.kicker.map((part) => (
                <span key={part}>{part}</span>
              ))}
            </p>
            <h1 className="title" data-long={firstCard.title.length > 40}>
              {firstCard.title}
            </h1>
            <p className="lede">{firstCard.lede}</p>
            <Highlights facts={firstCard.highlights} />
            <p className="first-paint-note">O globo está carregando.</p>
          </section>
        </div>
      )}
      <div className="pins" inert={scene === "prancha"}>
        {pins.map((pin) => (
            <button
              key={pin.id}
              ref={register(pin.id)}
              type="button"
              className="pin"
              data-on="false"
              tabIndex={-1}
              aria-label={`Momento ${pin.label}: ${pin.title}`}
              aria-current={pin.id === selected?.moment.id}
              aria-pressed={archivePins ? pin.id === pickedId : undefined}
              data-hover={archivePins && (pin.id === hovered || pin.id === pickedId)}
              data-rank={archivePins ? pin.rank : undefined}
              style={archivePins ? ({ "--rank": pin.rank } as React.CSSProperties) : undefined}
              onMouseEnter={() => archivePins && setHovered(pin.id)}
              onMouseLeave={() => archivePins && setHovered(null)}
              onFocus={() => archivePins && setHovered(pin.id)}
              onBlur={() => archivePins && setHovered(null)}
              onClick={() => (archivePins ? setPicked(pin.id) : void openMoment(pin.id, originRef.current))}
            >
              <i aria-hidden />
              <span aria-hidden>{pin.label}</span>
            </button>
          ))}
        <div ref={register("wave-p")} className="tag tag-wave" data-wave="p" data-on="false" aria-hidden>
          <i className="wave-key" />
          Onda P · cerca de {stat.p ? kilometers(stat.p) : ""}
        </div>
        <div ref={register("wave-s")} className="tag tag-wave" data-wave="s" data-on="false" aria-hidden>
          <i className="wave-key" />
          Onda S · cerca de {stat.s ? kilometers(stat.s) : ""}
        </div>
        <div ref={register("place")} className="tag tag-place" data-on="false" aria-hidden>
          <i />
        </div>
        <div ref={register("iss")} className="tag tag-iss" data-on="false" aria-hidden>
          Estação Espacial
        </div>
      </div>
      <Probe probe={probe} />
      {mounted && (
        <div className="chrome" inert={scene === "prancha"}>
          <Wordmark fraction={phase.fraction} angle={phase.angle}>
            <PlaceSearch onChoose={(place) => void choosePlace(place)} />
            <CategoryLabel category={CATEGORY} />
          </Wordmark>
          <Readout time={clockTime} live={tick.live} realNow={tick.realNow} zoneLabel={selected?.archive ? (atSea ? null : "hora local") : "no seu horário"} zoneClock={hourMinute(clockTime, axis.zone)} onLive={() => void goHome()} staleSince={stale ? (live?.collectedAt ?? null) : null} />
          {scene === "arquivo" ? (
            <ArchivePanel
              mode={archiveMode}
              minMagnitude={archiveMagnitude}
              items={archiveResult.items}
              loading={archiveResult.key !== archiveKey}
              failed={archiveResult.key === archiveKey && archiveResult.failed}
              onMode={setArchiveMode}
              onMagnitude={setArchiveMagnitude}
              onOpen={(item) => void openMoment(item.id, "arquivo")}
              onClose={() => void goHome()}
              hovered={hovered}
              picked={pickedId}
              onHover={setHovered}
              onPick={pick}
              region={region}
              realNow={tick.realNow}
              onOpenRecent={(item) => void openMoment(item.id, "arquivo")}
              onYear={(year) => setArchiveMode((mode) => (mode.mode === "region" ? { ...mode, year } : mode))}
              onClearPlace={clearPlace}
            />
          ) : inReplay && scene !== "prancha" && selected ? (
            <section className="card card-replay" data-playing={stat.playing}>
              <Kicker kind={selected.moment.kind} time={selected.moment.anchor.time} archive={selected.archive} country={selected.description.country ?? null} realNow={tick.realNow} timeZone={selected.description.timeZone} />
              <p className="timecode">
                <span className="timecode-value">{replayClock(replaySeconds).value}</span>
                <span className="timecode-relation">{replayClock(replaySeconds).relation}</span>
              </p>
              <p className="pace" aria-hidden>
                {paceLabel(stat.speed, stat.playing, stat.done, stat.preparing)}
              </p>
              <p className="caption" key={caption} aria-live="polite">
                {caption}
              </p>
              <ReplayStat stat={stat} served={served} page={selected} zone={selected.archive ? selected.description.timeZone : zone} />
              {!stat.playing && <BasisLegend bases={["observed", "calculated", "approximate"]} />}
              <div className="replay-controls" role="group" aria-label="Controles da reconstituição">
                <button type="button" className="action" disabled={stat.preparing} onClick={() => void toggleReplay()}>
                  {stat.done ? (
                    <>
                      Reproduzir<span className="control-long"> novamente</span>
                    </>
                  ) : stat.playing || stat.preparing ? (
                    "Pausar"
                  ) : (
                    "Continuar"
                  )}
                </button>
                <button type="button" className="action action-quiet" aria-label="Capítulo anterior" disabled={stat.preparing} onClick={() => api.current?.director.chapterJump(-1)}>
                  ‹<span className="control-long"> Anterior</span>
                </button>
                <button type="button" className="action action-quiet" aria-label="Próximo capítulo" disabled={stat.preparing} onClick={() => api.current?.director.chapterJump(1)}>
                  <span className="control-long">Próximo </span>›
                </button>
                <button type="button" className="action action-quiet" onClick={() => void copyLink()}>
                  {copied === "copied" ? "Link copiado" : "Copiar link"}
                </button>
                <span className="link-status" role="status">
                  {copied === "address" ? "O endereço da página já aponta para esta cena." : ""}
                </span>
              </div>
              {!stat.playing && !stat.preparing && (
                <div className="actions">
                  <button type="button" className="action" onClick={() => void openPlate()}>
                    Explorar o acontecimento
                  </button>
                  <button type="button" className="action action-quiet" onClick={back}>
                    {origin === "arquivo" ? "Voltar ao Arquivo" : "Voltar para agora"}
                  </button>
                </div>
              )}
            </section>
          ) : scene === "prancha" ? null : selected ? (
            <section className="card" key={selected.moment.id}>
              <Kicker kind={selected.moment.kind} time={selected.moment.anchor.time} archive={selected.archive} country={selected.description.country ?? null} realNow={tick.realNow} timeZone={selected.description.timeZone} />
              <h1 ref={titleRef} tabIndex={-1} className="title" data-long={selected.description.title.length > 40}>
                {selected.description.title}
              </h1>
              <p className="lede">{selected.description.lede}</p>
              <Highlights facts={selected.description.highlights} />
              <div className="actions">
                <button type="button" className="action action-main" onClick={() => void play()}>
                  Ver reconstituição
                </button>
                <button type="button" className="action" onClick={() => void openPlate()}>
                  Explorar o acontecimento
                </button>
                <button type="button" className="action action-quiet" onClick={back}>
                  {origin === "arquivo" ? "Voltar ao Arquivo" : "Voltar para agora"}
                </button>
              </div>
            </section>
          ) : lead ? (
            <section className="card" key={lead.id}>
              {lead.stage === "ongoing" ? (
                <p className="kicker">
                  <span>Em andamento</span>
                  <span>começou {ago(tick.realNow - lead.time)}</span>
                  {lead.country && <span>{lead.country}</span>}
                </p>
              ) : (
                <Kicker kind={lead.kind} time={lead.time} archive={lead.archive} country={lead.country ?? null} realNow={tick.realNow} timeZone={momentZone(lead)} />
              )}
              <h1 className="title" data-long={lead.title.length > 40}>
                {lead.title}
              </h1>
              <p className="lede">{lead.lede}</p>
              <Highlights facts={[{ id: "magnitude", basis: "observed", label: "magnitude", display: magnitude(lead.magnitude), detail: "" }]} />
              <div className="actions">
                <button type="button" className="action action-main" onClick={() => void openMoment(lead.id, lead.archive ? "arquivo" : "agora")}>
                  Ver o momento
                </button>
              </div>
            </section>
          ) : stale && live ? (
            <section className="card">
              <p className="kicker">
                <span>Agora</span>
                <span>USGS e EMSC</span>
              </p>
              <h1 className="title">Os registros das fontes estão atrasados</h1>
              <p className="lede">{live.collectedAt === null ? "Ainda não chegou nenhum registro das fontes." : `Os últimos registros chegaram ${ago(tick.realNow - live.collectedAt)}.`} Sem registros novos, não dá para dizer se o dia está calmo.</p>
            </section>
          ) : dayCard ? (
            <section className="card">
              <p className="kicker">
                <span>Agora</span>
                <span>magnitude {magnitude(dayCard.minMagnitude)} ou mais</span>
                <span>USGS e EMSC</span>
              </p>
              <h1 className="title">{dayCard.count.toLocaleString("pt-BR")} terremotos registrados nas últimas 24 horas</h1>
              <p className="lede">{dayCard.largest ? `Nenhum foi fora do comum. O maior foi ${dayCard.largest.where}.` : "Nenhum foi fora do comum."}</p>
              <Highlights
                facts={[
                  ...(dayCard.largest ? [{ id: "largest", basis: "observed" as const, label: "magnitude do maior", display: magnitude(dayCard.largest.magnitude), detail: "" }] : []),
                  { id: "strong", basis: "observed", label: `de magnitude ${magnitude(dayCard.strongMagnitude)} ou mais`, display: dayCard.strong.toLocaleString("pt-BR"), detail: "" },
                ]}
              />
              {dayCard.largest && (
                <div className="actions">
                  <button type="button" className="action action-main" onClick={() => void api.current?.director.fly({ to: { lon: dayCard.largest!.position[0], lat: dayCard.largest!.position[1], rangeKm: 9000, heading: 0, tilt: 30 }, padding: paddingFor("agora"), seconds: reduced.current ? 0.001 : undefined })}>
                    Ver o maior no globo
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className="card">
              <h1 className="title">{offline ? "Os dados não estão chegando" : "Buscando os terremotos recentes"}</h1>
              <p className="lede">{offline ? "Sem os dados, o globo mostra só o dia, a noite e a Estação Espacial. Tente de novo em alguns minutos." : "O globo já mostra o dia e a noite. Os terremotos chegam em instantes."}</p>
            </section>
          )}
          {scene === "agora" && <Rail moments={listed} onThisDay={live?.onThisDay ?? null} activeId={null} realNow={tick.realNow} onOpen={(moment) => void openMoment(moment.id, moment.archive ? "arquivo" : "agora")} onArchive={() => void openArchive()} />}
          {scene === "arquivo" ? (
            <DecadeAxis points={archivePoints} matches={archiveMatch} year={archiveMode.mode === "year" ? archiveMode.year : null} onYear={(year) => setArchiveMode((mode) => (mode.mode === "region" ? { ...mode, year } : { mode: "year", year }))} />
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
              caption={axisText.caption}
              note={axisText.note}
              nowLabel="agora"
              flag={flag}
              flagNote={inReplay ? null : zoneWord}
              step={axis.step}
              onScrub={scrub}
              onMoment={openFromAxis}
              valueTime={axis.timeAt}
            />
          )}
          {notice && (
            <p className="vigilia-notice" role="status">
              {notice}
            </p>
          )}
        </div>
      )}
      <Sheet
        page={selected}
        open={scene === "prancha"}
        realNow={tick.realNow}
        nearby={nearby.id === selectedId ? nearby.items : []}
        previous={trail.at(-1) ?? null}
        onNearby={(item) => void turnPlate(item.id)}
        onPrevious={() => history.back()}
        onClose={() => void closePlate()}
      />
      {error && (
        <div className="stage-error" role="alert">
          <p>{error}</p>
          <button type="button" className="action" onClick={() => location.reload()}>
            Recarregar
          </button>
        </div>
      )}
    </main>
  );
}
