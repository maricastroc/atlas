"use client";

import {
  angularDistance,
  createClock,
  DAY,
  HOUR,
  SCENARIOS,
  SHOTS,
  solarState,
  syntheticTracks,
  wrapLongitude,
  type CameraPose,
  type Clock,
  type FrameState,
  type Quake,
} from "@atlas/core";
import { useEffect, useRef, useState } from "react";
import { lookById } from "../engines/maplibre/looks-study";
import type { EngineName, GlobeEngine } from "../engines/types";
import { createBench, submitResult, type Startup } from "./bench/runner";
import { FrameRecorder, frameStats, heapMB } from "./bench/metrics";
import { loadArchive, loadNightLights, loadQuakes, loadStation } from "./data";
import { startLoop, type LoopHooks } from "./loop";
import { Brand, Credits, describeAsOf, Legend, Readout, StationLabel, type LegendItem } from "./ui/Overlay";
import { Hud, type HudState } from "./ui/Hud";
import { TimeAxis } from "./ui/TimeAxis";

declare global {
  interface Window {
    __atlasBenchResult?: unknown;
    __atlasBenchStatus?: string;
    __atlasShotReady?: boolean;
    __atlasStartup?: Startup;
  }
}

interface Session {
  clock: Clock;
  anchor: number;
  quakes: Quake[];
  legend: LegendItem[];
  interactive: boolean;
  scenarioLabel: string | null;
}

interface UiState {
  time: number;
  realNow: number;
  live: boolean;
  playing: boolean;
  stationLit: boolean;
  stationAltitude: number;
}

const EARTH_RADIUS = 6371;

function contemplativePose(time: number): CameraPose {
  const [lon] = solarState(time).subsolar;
  return { lon: wrapLongitude(lon + 62), lat: 18, rangeKm: 21000, heading: 0, tilt: 0 };
}

export default function Atlas({ engine: engineName }: { engine: EngineName }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [ui, setUi] = useState<UiState | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uiMode, setUiMode] = useState("");
  const [pageColor, setPageColor] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const params = new URLSearchParams(location.search);
    setUiMode(params.get("ui") ?? "");
    setPageColor(/^[0-9a-f]{6}$/i.test(params.get("page") ?? "") ? `#${params.get("page")}` : "");
    const scenario = params.get("bench") ? SCENARIOS[params.get("bench")!] ?? null : null;
    const number = (key: string, fallback: number) => (params.has(key) ? Number(params.get(key)) : fallback);
    const shot: (typeof SHOTS)[number] | null =
      params.get("shot") === "custom"
        ? {
            id: "custom",
            label: "",
            time: params.get("t") ?? new Date().toISOString(),
            camera: { lon: number("lon", 0), lat: number("lat", 0), rangeKm: number("range", 20000), heading: number("heading", 0), tilt: number("tilt", 0) },
            tracks: 0,
          }
        : params.get("shot")
          ? (SHOTS.find((s) => s.id === params.get("shot")) ?? null)
          : null;
    const quakeFile = /^[a-z0-9-]+$/.test(params.get("quakes") ?? "") ? `${params.get("quakes")}.geojson` : undefined;
    const showHud = params.has("hud") || scenario !== null;
    const fixed = scenario ?? shot;
    let cancelled = false;
    let engine: GlobeEngine | null = null;
    let stop: (() => void) | null = null;

    (async () => {
      const [lights, quakeData, stationData, archive] = await Promise.all([
        loadNightLights(),
        loadQuakes(!fixed && !quakeFile, quakeFile),
        loadStation(),
        params.has("archive") ? loadArchive() : Promise.resolve(null),
      ]);
      if (cancelled) return;
      const dataReadyMs = performance.now();
      const trackCount = scenario?.tracks ?? shot?.tracks ?? Number(params.get("carga") ?? 0);
      const tracks = trackCount > 0 ? syntheticTracks({ count: trackCount, seed: Number(params.get("seed") ?? 1) }) : null;
      const anchor = fixed ? Date.parse(scenario?.simStart ?? shot!.time) : Date.now();
      const clock = fixed ? createClock({ start: anchor }) : createClock({ bounds: (now) => ({ min: now - DAY, max: now + 3 * HOUR }) });
      const initialCamera = shot?.camera ?? scenario?.camera[0] ?? contemplativePose(clock.now());
      const interactive = scenario === null;
      const { createEngine } = await import("../engines/maplibre/engine");
      if (cancelled) return;
      const engineStartMs = performance.now();
      engine = await createEngine(
        container,
        { quakes: quakeData.feed.quakes, station: stationData.orbit, tracks, trailSeconds: scenario?.trailSeconds ?? 1200, nightLights: lights.bitmap, archive },
        { interactive, initialCamera, look: lookById(params.get("look") ?? "fase0") },
      );
      if (cancelled) {
        engine.destroy();
        return;
      }
      const startup: Startup = { dataReadyMs, engineStartMs, firstFrameMs: Number.NaN, sceneReadyMs: null };
      engine.firstFrame.then((t) => (startup.firstFrameMs = t));
      engine.sceneReady.then((t) => (startup.sceneReadyMs = t));
      window.__atlasStartup = startup;

      const realNow = Date.now();
      const legend: LegendItem[] = [
        { id: "quakes", name: "Terremotos", detail: `USGS, ${describeAsOf(quakeData.provenance.asOf, realNow)}`, provenance: quakeData.provenance, symbol: "quake" },
        { id: "station", name: "Estação Espacial", detail: `Elementos de ${describeAsOf(stationData.provenance.asOf, realNow)}`, provenance: stationData.provenance, symbol: "station" },
        { id: "sun", name: "Dia e noite", detail: "Posição do Sol", provenance: { kind: "modeled", source: "Cálculo astronômico", license: "" }, symbol: "sun" },
        { id: "lights", name: "Luzes das cidades", detail: "NASA, 2016", provenance: lights.provenance, symbol: "lights" },
      ];
      if (tracks) {
        legend.push({
          id: "synthetic",
          name: `${tracks.phases.length.toLocaleString("pt-BR")} trilhas de teste`,
          detail: "Não representam nada real",
          provenance: { kind: "synthetic", source: "Gerador com semente fixa", license: "" },
          symbol: "synthetic",
        });
      }
      setSession({ clock, anchor, quakes: quakeData.feed.quakes, legend, interactive, scenarioLabel: scenario?.label ?? null });

      let lastInteraction = -Infinity;
      engine.onInteraction(() => (lastInteraction = performance.now()));
      let lastUi = 0;
      let lastFrameAt = 0;
      const recorder = new FrameRecorder(1 << 14);
      const placeLabel = (frame: FrameState) => {
        const node = labelRef.current;
        const station = frame.station;
        if (!node || !station || !engine) return;
        const camera = engine.getCamera();
        const horizon =
          (Math.acos(EARTH_RADIUS / (EARTH_RADIUS + camera.rangeKm)) + Math.acos(EARTH_RADIUS / (EARTH_RADIUS + station.altitudeKm))) * (180 / Math.PI);
        const visible = angularDistance([camera.lon, camera.lat], station.position) < horizon - 2;
        const point = visible ? engine.project(station.position[0], station.position[1], station.altitudeKm * 1000) : null;
        if (point) {
          node.style.transform = `translate(${point[0] + 12}px, ${point[1] - 10}px)`;
          node.style.opacity = "1";
        } else {
          node.style.opacity = "0";
        }
      };

      const hooks: LoopHooks[] = [];
      if (scenario) {
        const bench = createBench(engine, clock, scenario, () => startup);
        hooks.push(bench.hook);
        window.__atlasBenchStatus = "running";
        bench.run().then(async (result) => {
          window.__atlasBenchResult = result;
          const saved = params.get("record") === "0" ? "disabled" : await submitResult(result);
          window.__atlasBenchStatus = `done:${saved}`;
          const suite = params.get("suite")?.split(",").filter(Boolean) ?? [];
          if (suite.length) {
            const [next, ...rest] = suite;
            const [nextScenario, nextDebug, nextUi] = next!.split(":");
            const target = new URL("/", location.href);
            target.searchParams.set("bench", nextScenario ?? "scene");
            if (nextDebug) target.searchParams.set("debug", nextDebug.replace(/\+/g, ","));
            if (nextUi) target.searchParams.set("ui", nextUi.replace(/\+/g, " "));
            if (rest.length) target.searchParams.set("suite", rest.join(","));
            setTimeout(() => location.assign(target.toString()), 3000);
          }
          setHud((h) => (h ? { ...h, status: saved === "saved" ? "Resultado salvo" : saved === "disabled" ? "Gravação desligada" : "Falha ao salvar" } : h));
        });
        const updateProgress = () => setHud((h) => (h ? { ...h, progress: bench.progress() } : h));
        const progressTimer = setInterval(updateProgress, 1000);
        const previousStop = () => clearInterval(progressTimer);
        stop = previousStop;
      }
      hooks.push({
        beforeUpdate(now: number) {
          recorder.push(now);
          if (interactive && !shot && clock.isLive() && now - lastInteraction > 12_000 && lastFrameAt) {
            const pose = engine!.getCamera();
            if (pose.tilt < 5) engine!.setCamera({ ...pose, lon: wrapLongitude(pose.lon - ((now - lastFrameAt) / 1000) * 0.35) });
          }
          lastFrameAt = now;
        },
        afterUpdate(now: number, frame: FrameState) {
          placeLabel(frame);
          if (now - lastUi > 250) {
            lastUi = now;
            const state = clock.state();
            setUi({
              time: frame.time,
              realNow: clock.realNow(),
              live: state.mode === "live",
              playing: state.mode === "playing",
              stationLit: frame.station?.illumination === "lit",
              stationAltitude: frame.station?.altitudeKm ?? 0,
            });
            if (showHud) {
              const stats = frameStats(recorder.slice(Math.max(0, recorder.length - 300)));
              if (recorder.length > 12000) recorder.reset();
              setHud((h) => ({
                fps: stats.fpsMean || 0,
                p95: stats.frameMs.p95 || 0,
                heap: heapMB(),
                firstFrame: Number.isFinite(startup.firstFrameMs) ? startup.firstFrameMs : null,
                ready: startup.sceneReadyMs,
                progress: h?.progress ?? null,
                status: h?.status ?? "",
              }));
            }
          }
        },
      });
      const stopLoop = startLoop(engine, clock, stationData.orbit, tracks, hooks);
      const stopBench = stop;
      stop = () => {
        stopLoop();
        stopBench?.();
      };
      if (shot) {
        await engine.sceneReady;
        await new Promise((resolve) => setTimeout(resolve, 2500));
        window.__atlasShotReady = true;
      }
    })().catch((reason: unknown) => {
      console.error(reason);
      setError(String(reason));
    });

    return () => {
      cancelled = true;
      stop?.();
      engine?.destroy();
    };
  }, [engineName]);

  return (
    <main className={`atlas atlas-${engineName}`} data-ui={uiMode} style={pageColor ? { background: pageColor } : undefined}>
      <div ref={containerRef} className="globe" />
      {uiMode !== "0" && <div className="vignette" aria-hidden />}
      {uiMode !== "0" && <Brand />}
      {uiMode !== "0" && session && ui && (
        <>
          <Readout time={ui.time} realNow={ui.realNow} live={ui.live} onLive={() => session.clock.goLive()} />
          <StationLabel refCallback={(node) => (labelRef.current = node)} lit={ui.stationLit} altitudeKm={ui.stationAltitude} />
          <div className="bottom">
            <Legend items={session.legend} time={ui.time} realNow={ui.realNow} />
            <TimeAxis clock={session.clock} anchor={session.anchor} quakes={session.quakes} time={ui.time} live={ui.live} playing={ui.playing} interactive={session.interactive} />
            <Credits />
          </div>
        </>
      )}
      {uiMode !== "0" && hud && <Hud state={hud} engine={engineName} scenario={session?.scenarioLabel ?? null} />}
      {error && <p className="error">Não foi possível abrir o globo. {error}</p>}
    </main>
  );
}
