import { lonLatToUnit, quakeRadiusPx, smallCircle, type CameraPose, type LonLat, type Quake } from "@atlas/core";
import { TripsLayer } from "@deck.gl/geo-layers";
import { PathLayer, ScatterplotLayer } from "@deck.gl/layers";
import { MapLibreOverlay } from "@deck.gl/maplibre";
import { addProtocol, Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { PALETTE, PULSE_MAX_AGE, PULSE_PERIOD_MS, quakeOpacity } from "../palette";
import { MARK_LIFT_M, webglInfo, type ArchiveBuffer, type CreateEngine, type EngineFrame, type EngineScene, type GlobeEngine } from "../types";
import { cameraToPose, lightPositionForSun, poseToCamera } from "./camera";
import { AtmosphereLayer } from "./atmosphere-layer";
import { NightLayer } from "./night-layer";
import { TrailLinesLayer } from "./trail-lines-layer";
import { vigilia } from "./looks";
import { applyLook, atlasStyle, FIRST_LABEL_LAYER, GIBS, lookPaint } from "./style";

const STATION_TRAIL_POINTS = 13;
const SETTLED = 0.3;

function fillHeads(source: Float32Array, target: Float32Array): Float32Array {
  for (let i = 0, n = source.length / 2; i < n; i++) {
    target[i * 3] = source[i * 2]!;
    target[i * 3 + 1] = source[i * 2 + 1]!;
  }
  return target;
}

function installGlStats() {
  const counts = new Map<string, number>();
  const proto = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>;
  for (const name of Object.getOwnPropertyNames(proto)) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, name);
    if (!descriptor || typeof descriptor.value !== "function") continue;
    const original = descriptor.value as (...args: unknown[]) => unknown;
    proto[name] = function (this: unknown, ...args: unknown[]) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
      return original.apply(this, args);
    };
  }
  return counts;
}

type QuakeDatum = { position: [number, number]; radius: number; time: number; opacity: number; quake: Quake };

function dashes(points: LonLat[], on: number, off: number): { path: LonLat[] }[] {
  const list: { path: LonLat[] }[] = [];
  for (let i = 0; i + on < points.length; i += on + off) list.push({ path: points.slice(i, i + on + 1) });
  return list;
}

const ARCHIVE = { fill: [8, 36], line: [115, 255], halo: [1, 3, 10, 140] as [number, number, number, number], haloWidth: 3 };

function archiveShape(archive: ArchiveBuffer) {
  return { length: archive.radii.length, attributes: { getPosition: { value: archive.positions, size: 3 }, getRadius: { value: archive.radii, size: 1 } } };
}

function archiveAttributes(archive: ArchiveBuffer, rgb: readonly [number, number, number] | null) {
  const shape = archiveShape(archive);
  if (!rgb || !archive.weights) return shape;
  const fill = new Uint8Array(shape.length * 4);
  const line = new Uint8Array(shape.length * 4);
  for (let i = 0; i < shape.length; i++) {
    const weight = archive.weights[i]!;
    fill.set([rgb[0], rgb[1], rgb[2], Math.round(ARCHIVE.fill[0]! + (ARCHIVE.fill[1]! - ARCHIVE.fill[0]!) * weight)], i * 4);
    line.set([rgb[0], rgb[1], rgb[2], Math.round(ARCHIVE.line[0]! + (ARCHIVE.line[1]! - ARCHIVE.line[0]!) * weight)], i * 4);
  }
  return { length: shape.length, attributes: { ...shape.attributes, getFillColor: { value: fill, size: 4, normalized: true }, getLineColor: { value: line, size: 4, normalized: true } } };
}

let gibsReady = false;

function registerGibs() {
  if (gibsReady) return;
  gibsReady = true;
  addProtocol("gibs", async (params, abort) => {
    const [layer, z, y, x] = params.url.slice("gibs://".length).split("/") as [string, string, string, string];
    const response = await fetch(GIBS(layer, z, y, x), { signal: abort.signal });
    if (!response.ok) throw new Error(`GIBS ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob());
    const zoom = Number(z);
    if (Number(x) !== 2 ** zoom - 1 || zoom < 4) return { data: bitmap };
    const edge = 2 ** Math.max(0, zoom - 5) + 1;
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    context.drawImage(bitmap, bitmap.width - edge - 1, 0, 1, bitmap.height, bitmap.width - edge, 0, edge, bitmap.height);
    bitmap.close();
    return { data: await createImageBitmap(canvas) };
  });
}

export const createEngine: CreateEngine = async (container, data, options) => {
  const debug = new Set(new URLSearchParams(location.search).get("debug")?.split(",") ?? []);
  setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  registerGibs();
  const glStats = debug.has("glstats") ? installGlStats() : null;
  const nightLights = data.nightLights ?? (await createImageBitmap(new ImageData(1, 1)));
  let statFrames = 0;
  let look = options.look ?? vigilia;
  const refined = look.full === true;
  const style = atlasStyle(look);
  let paint = lookPaint(look);
  let scene: EngineScene = { wave: null, stations: null, focus: null };
  if (debug.has("noVector")) style.layers = style.layers.filter((layer) => layer.id === "background" || layer.id === "relief");
  else if (debug.has("noLabels")) style.layers = style.layers.filter((layer) => layer.type !== "symbol");
  const beforeId = style.layers.some((layer) => layer.id === FIRST_LABEL_LAYER) ? FIRST_LABEL_LAYER : undefined;
  const map = new MapLibreMap({
    container,
    style,
    center: [options.initialCamera.lon, options.initialCamera.lat],
    zoom: 1.5,
    attributionControl: false,
    interactive: options.interactive,
    pixelRatio: Number(new URLSearchParams(location.search).get("dpr")) || window.devicePixelRatio,
    canvasContextAttributes: { antialias: false, powerPreference: "high-performance" },
    fadeDuration: 0,
    maxPitch: 70,
  });
  const pad = (new URLSearchParams(location.search).get("pad") ?? "").split(",").map(Number);
  if (pad.length === 4 && pad.every(Number.isFinite)) map.setPadding({ left: pad[0]!, top: pad[1]!, right: pad[2]!, bottom: pad[3]! });
  map.jumpTo(poseToCamera(map, options.initialCamera));

  let quakes: QuakeDatum[] = data.quakes.map((quake) => ({
    position: quake.position,
    radius: quakeRadiusPx(quake.magnitude),
    time: quake.time,
    opacity: 0,
    quake,
  }));
  let visibleQuakes: QuakeDatum[] = [];
  const tripsData = data.tracks
    ? {
        length: data.tracks.phases.length,
        startIndices: data.tracks.startIndices,
        attributes: {
          getPath: { value: data.tracks.positions, size: 2 },
          getTimestamps: { value: data.tracks.timestamps, size: 1 },
        },
      }
    : null;
  const heads3 = data.tracks ? new Float32Array(data.tracks.phases.length * 3) : null;
  let quakeBucket = Number.NaN;
  let archive: ArchiveBuffer | null = data.archive;
  let outlinePaths: number[][][] | null = null;
  let archiveVersion = 0;
  let archiveData = archive ? archiveAttributes(archive, refined ? look.station : null) : null;
  let archiveHaloData = archive ? archiveShape(archive) : null;

  let firstFrameResolve: (t: number) => void = () => {};
  let readyResolve: (t: number) => void = () => {};
  const firstFrame = new Promise<number>((resolve) => (firstFrameResolve = resolve));
  const sceneReady = new Promise<number>((resolve) => (readyResolve = resolve));
  let deckRendered = false;
  let ready = false;
  let lastLight: [number, number] | null = null;
  let lastTrackCenter = -1;
  let stationLayers: (PathLayer | null)[] = [null];
  let orbitOn = true;

  const overlay = new MapLibreOverlay({
    interleaved: !debug.has("overlaid"),
    layers: [],
    onAfterRender: () => {
      if (!deckRendered) {
        deckRendered = true;
        firstFrameResolve(performance.now());
      }
    },
  });

  await new Promise<void>((resolve) => map.once("style.load", () => resolve()));
  map.addControl(overlay);

  const checkReady = () => {
    if (debug.has("noDeck") && !deckRendered) {
      deckRendered = true;
      firstFrameResolve(performance.now());
    }
    if (!ready && deckRendered && map.isStyleLoaded() && map.areTilesLoaded()) {
      ready = true;
      readyResolve(performance.now());
    }
  };
  map.on("render", checkReady);

  const listeners = new Set<() => void>();
  map.on("movestart", (event) => {
    if ((event as { originalEvent?: Event }).originalEvent) listeners.forEach((listener) => listener());
  });

  function buildStationTrack(input: EngineFrame) {
    const track = input.stationTrack;
    if (!track || track.center === lastTrackCenter) return;
    lastTrackCenter = track.center;
    const withAltitude = (points: [number, number][], altitudes: number[]) =>
      points.map(([lon, lat], i) => [lon, lat, (altitudes[i] ?? 420) * 1000]);
    const recent = track.past.slice(-STATION_TRAIL_POINTS);
    const recentAltitudes = track.pastAltitudesKm.slice(-STATION_TRAIL_POINTS);
    stationLayers = [
      new PathLayer({
        id: "station-past",
        data: [{ path: withAltitude(recent, recentAltitudes) }],
        getPath: (d: { path: number[][] }) => d.path as never,
        getColor: [...look.orbit, 120],
        getWidth: 1.4,
        widthUnits: "pixels",
        parameters: { depthCompare: "less-equal" },
      }),
    ];
  }

  const depth = { depthCompare: debug.has("noDepth") ? ("always" as const) : ("less-equal" as const), depthWriteEnabled: false };

  function classicMarks(phase: number, recent: QuakeDatum[]) {
    return [
      !debug.has("noQuakes") && new ScatterplotLayer<QuakeDatum>({
        id: "quakes",
        data: visibleQuakes,
        getPosition: (d) => d.position,
        getRadius: (d) => d.radius,
        radiusUnits: "pixels",
        getFillColor: (d) => [...look.quake, Math.round(210 * d.opacity)],
        stroked: true,
        getLineColor: (d) => [...look.quake, Math.round(255 * d.opacity)],
        lineWidthMinPixels: 0.6,
        updateTriggers: { getFillColor: quakeBucket, getLineColor: quakeBucket },
        parameters: depth,
      }),
      !debug.has("noQuakes") && !debug.has("noPulse") && new ScatterplotLayer<QuakeDatum>({
        id: "quake-pulses",
        data: recent,
        getPosition: (d) => d.position,
        getRadius: (d) => d.radius * (1.4 + 3.2 * phase),
        radiusUnits: "pixels",
        filled: false,
        stroked: true,
        getLineColor: [...look.quake, Math.round(150 * (1 - phase))],
        lineWidthMinPixels: 1,
        updateTriggers: { getRadius: phase, getLineColor: phase },
        parameters: depth,
      }),
    ];
  }

  function refinedMarks(t: number, phase: number, recent: QuakeDatum[]) {
    if (debug.has("noQuakes")) return [];
    const trigger = `${quakeBucket}:${look.id}`;
    const wave = scene.wave;
    const ring = (id: string, degrees: number | null, on: number, off: number, width: number, alpha: number) =>
      wave && degrees !== null && degrees > 0.2
        ? new PathLayer<{ path: LonLat[] }>({
            id,
            data: dashes(smallCircle(wave.origin, degrees, 360), on, off),
            getPath: (d) => d.path.map((point) => [point[0], point[1], MARK_LIFT_M]) as never,
            getColor: [...(look.wave ?? look.quake), Math.round(alpha * wave.strength)],
            getWidth: width,
            widthUnits: "pixels",
            capRounded: true,
            parameters: depth,
          })
        : null;
    return [
      new ScatterplotLayer<QuakeDatum>({
        id: "quake-halos",
        data: visibleQuakes,
        getPosition: (d) => [d.position[0], d.position[1], MARK_LIFT_M],
        getRadius: (d) => d.radius * 2.1,
        radiusUnits: "pixels",
        getFillColor: (d) => [...look.quake, scene.fade ? 0 : Math.round(26 * d.opacity)],
        updateTriggers: { getFillColor: trigger },
        parameters: depth,
      }),
      new ScatterplotLayer<QuakeDatum>({
        id: "quake-rings",
        data: visibleQuakes,
        getPosition: (d) => [d.position[0], d.position[1], MARK_LIFT_M],
        getRadius: (d) => d.radius,
        radiusUnits: "pixels",
        filled: false,
        stroked: true,
        getLineColor: (d) => [...look.quake, d.opacity === SETTLED ? 0 : Math.round((d.quake.magnitude >= 2.5 ? 235 : 0) * d.opacity)],
        getLineWidth: (d) => (d.quake.magnitude >= 4.5 ? 1.3 : 0.9),
        lineWidthUnits: "pixels",
        updateTriggers: { getLineColor: trigger },
        parameters: depth,
      }),
      new ScatterplotLayer<QuakeDatum>({
        id: "quake-cores",
        data: visibleQuakes,
        getPosition: (d) => [d.position[0], d.position[1], MARK_LIFT_M],
        getRadius: (d) => Math.max(1.1, d.radius * 0.2),
        radiusUnits: "pixels",
        getFillColor: (d) => [...look.quake, d.opacity === SETTLED ? 120 : Math.round(255 * Math.min(1, d.opacity * 1.4))],
        updateTriggers: { getFillColor: trigger },
        parameters: depth,
      }),
      !debug.has("noPulse") && new ScatterplotLayer<QuakeDatum>({
        id: "quake-pulses",
        data: recent,
        getPosition: (d) => [d.position[0], d.position[1], MARK_LIFT_M],
        getRadius: (d) => d.radius * (1.2 + 2.6 * phase),
        radiusUnits: "pixels",
        filled: false,
        stroked: true,
        getLineColor: [...look.quake, Math.round(130 * (1 - phase) * (1 - phase))],
        getLineWidth: 1,
        lineWidthUnits: "pixels",
        updateTriggers: { getRadius: phase, getLineColor: phase },
        parameters: depth,
      }),
      ring("wave-p", wave?.pDegrees ?? null, 6, 3, 1.2, 215),
      ring("wave-s", wave?.sDegrees ?? null, 1, 3, 2.6, 245),
      scene.stations &&
        new ScatterplotLayer<{ position: LonLat; reached: number }>({
          id: "seismic-stations",
          data: scene.stations,
          getPosition: (d) => [d.position[0], d.position[1], MARK_LIFT_M],
          getRadius: (d) => 2 + 1.1 * d.reached,
          radiusUnits: "pixels",
          stroked: true,
          getFillColor: (d) => [...(look.wave ?? look.quake), Math.round(255 * d.reached)],
          getLineColor: (d) => [...(look.wave ?? look.quake), Math.round(120 + 135 * d.reached)],
          getLineWidth: 1,
          lineWidthUnits: "pixels",
          updateTriggers: { getRadius: t, getFillColor: t, getLineColor: t },
          parameters: depth,
        }),
    ];
  }

  const cameraUnit = (): [number, number, number] | null => {
    const deck = (overlay as unknown as { _deck?: { getViewports: () => { cameraPosition?: number[] }[] } })._deck;
    if (!deckRendered || !deck) return null;
    const position = deck.getViewports()[0]?.cameraPosition;
    return position ? [-position[1]! / 256, position[0]! / 256, position[2]! / 256] : null;
  };

  const engine: GlobeEngine = {
    name: "maplibre",
    firstFrame,
    sceneReady,
    update(input) {
      const { frame, realTime } = input;
      const { subsolar, directionEcef } = frame.solar;
      if (!lastLight || Math.abs(lastLight[0] - subsolar[0]) > 0.25 || Math.abs(lastLight[1] - subsolar[1]) > 0.1) {
        lastLight = [subsolar[0], subsolar[1]];
        map.setLight({ anchor: "map", position: lightPositionForSun(subsolar), intensity: 0.5 });
      }
      if (glStats) {
        statFrames++;
        if (statFrames === 120) glStats.clear();
      }
      if (debug.has("noDeck")) {
        map.triggerRepaint();
        return;
      }
      buildStationTrack(input);
      const station = frame.station;
      const t = frame.time;
      const stationVisible = orbitOn && !debug.has("noStation") && data.station !== null && Math.abs(t - data.station.epoch) < 14 * 86_400_000;
      const fade = scene.fade ?? null;
      const bucket = fade ? t : Math.floor(t / 30_000);
      if (bucket !== quakeBucket) {
        quakeBucket = bucket;
        visibleQuakes = [];
        for (const quake of quakes) {
          const age = t - quake.time;
          quake.opacity = fade ? (age < 0 ? 0 : age <= fade.recentMs ? 1 : SETTLED) : quakeOpacity(age);
          if (quake.opacity > 0) visibleQuakes.push(quake);
        }
      }
      const pulseAge = fade ? fade.recentMs : PULSE_MAX_AGE;
      const recent = visibleQuakes.filter((q) => t - q.time < pulseAge);
      const phase = (realTime % PULSE_PERIOD_MS) / PULSE_PERIOD_MS;
      const layers = [
        !debug.has("noNight") && new NightLayer({
          id: "night",
          image: nightLights,
          sunDirection: directionEcef,
          look: look.night,
          parameters: {
            depthWriteEnabled: false,
            depthCompare: "always",
            cullMode: "back",
            blend: true,
            blendColorSrcFactor: "one",
            blendColorDstFactor: "one-minus-src-alpha",
            blendAlphaSrcFactor: "one",
            blendAlphaDstFactor: "one-minus-src-alpha",
          },
        }),
        !debug.has("noOccluder") && !debug.has("noNight") && new NightLayer({
          id: "occluder",
          image: nightLights,
          sunDirection: directionEcef,
          elevation: -20000,
          resolution: 4,
          parameters: { depthWriteEnabled: true, depthCompare: "always", cullMode: "back", colorMask: [false, false, false, false] as never },
        }),
        look.air && look.air.strength + look.air.glow > 0 && !debug.has("noAir") && new AtmosphereLayer({
          id: "air",
          sunDirection: directionEcef,
          air: look.air,
          parameters: {
            depthWriteEnabled: false,
            depthCompare: "always",
            cullMode: "back",
            blend: true,
            blendColorSrcFactor: "one",
            blendColorDstFactor: "one-minus-src-alpha",
            blendAlphaSrcFactor: "one",
            blendAlphaDstFactor: "one-minus-src-alpha",
          },
        }),
        ...(refined ? refinedMarks(t, phase, recent) : classicMarks(phase, recent)),
        outlinePaths &&
          new PathLayer<number[][]>({
            id: "region-outline",
            data: outlinePaths,
            getPath: (d) => d as never,
            getColor: [...look.station, 190],
            getWidth: 1.3,
            widthUnits: "pixels",
            jointRounded: true,
            parameters: depth,
          }),
        archive &&
          refined &&
          new ScatterplotLayer({
            id: `archive-halo-${archiveVersion}`,
            data: archiveHaloData!,
            radiusUnits: "pixels",
            filled: false,
            stroked: true,
            getLineColor: ARCHIVE.halo,
            lineWidthUnits: "pixels",
            getLineWidth: archive.outline ?? ARCHIVE.haloWidth,
            parameters: { depthCompare: "less-equal", depthWriteEnabled: false },
          }),
        archive &&
          new ScatterplotLayer({
            id: `archive-${archiveVersion}`,
            data: archiveData!,
            radiusUnits: "pixels",
            getFillColor: refined ? [...look.station, 34] : [...look.archive, 150],
            stroked: refined,
            getLineColor: [...look.station, 210],
            lineWidthUnits: "pixels",
            getLineWidth: 1,
            parameters: { depthCompare: "less-equal", depthWriteEnabled: false },
          }),
        ...(stationVisible ? stationLayers.map((layer) => layer?.clone({})) : []),
        station &&
          stationVisible &&
          new ScatterplotLayer({
            id: "station",
            data: [station],
            getPosition: () => [station.position[0], station.position[1], station.altitudeKm * 1000],
            getRadius: station.illumination === "lit" ? 4.2 : 3,
            radiusUnits: "pixels",
            getFillColor: station.illumination === "lit" ? [...look.station, 255] : [...PALETTE.stationShadow, 230],
            stroked: true,
            getLineColor: [...look.orbit, 160],
            lineWidthMinPixels: 4,
            updateTriggers: { getPosition: station.time, getRadius: station.illumination, getFillColor: station.illumination },
            parameters: { depthCompare: "less-equal" },
          }),
        data.tracks &&
          !debug.has("noTrails") &&
          !debug.has("trips") &&
          new TrailLinesLayer({
            id: "synthetic-trail-lines",
            tracks: data.tracks,
            currentTime: input.trackClock,
            trailLength: data.trailSeconds,
            color: [...PALETTE.synthetic, 140],
            parameters: {
              depthCompare: "less-equal",
              depthWriteEnabled: false,
              blend: true,
              blendColorSrcFactor: "one",
              blendColorDstFactor: "one-minus-src-alpha",
              blendAlphaSrcFactor: "one",
              blendAlphaDstFactor: "one-minus-src-alpha",
            },
          }),
        data.tracks &&
          !debug.has("noTrails") &&
          debug.has("trips") &&
          new TripsLayer({
            id: "synthetic-trails",
            data: tripsData!,
            _pathType: "open",
            getColor: [...PALETTE.synthetic],
            opacity: 0.55,
            widthUnits: "pixels",
            getWidth: 1.2,
            trailLength: data.trailSeconds,
            currentTime: input.trackClock,
            fadeTrail: true,
            parameters: { depthCompare: "less-equal" },
          }),
        data.tracks &&
          input.heads &&
          !debug.has("noHeads") &&
          new ScatterplotLayer({
            id: "synthetic-heads",
            data: { length: data.tracks.phases.length, attributes: { getPosition: { value: fillHeads(input.heads, heads3!), size: 3 } } },
            radiusUnits: "pixels",
            getRadius: 1.3,
            getFillColor: [...PALETTE.synthetic, 230],
            parameters: { depthCompare: "less-equal" },
          }),
      ];
      overlay.setProps({ layers: layers.map((layer) => layer && (beforeId ? layer.clone({ beforeId } as never) : layer)) });
    },
    setCamera(pose: CameraPose) {
      map.jumpTo(poseToCamera(map, pose));
    },
    getCamera: () => cameraToPose(map),
    project(lon, lat, altitude) {
      const deck = (overlay as unknown as { _deck?: { getViewports: () => { project: (p: number[]) => number[] }[] } })._deck;
      if (!deckRendered || !deck) return null;
      try {
        const viewport = deck.getViewports()[0];
        if (!viewport) return null;
        const [x, y] = viewport.project([lon, lat, altitude]);
        return Number.isFinite(x) && Number.isFinite(y) ? [x!, y!] : null;
      } catch {
        return null;
      }
    },
    onInteraction(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onContextLost(listener) {
      map.on("webglcontextlost", listener);
    },
    info() {
      const canvas = map.getCanvas();
      const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGL2RenderingContext;
      return { ...webglInfo(gl), pixelRatio: map.getPixelRatio() };
    },
    setLook(next) {
      look = next;
      paint = applyLook(map, next, paint);
    },
    setScene(next) {
      if ((next.fade ?? null) !== (scene.fade ?? null)) quakeBucket = Number.NaN;
      scene = next;
    },
    setQuakes(next) {
      quakes = next.map((quake) => ({ position: quake.position, radius: quakeRadiusPx(quake.magnitude), time: quake.time, opacity: 0, quake }));
      quakeBucket = Number.NaN;
    },
    setArchive(next) {
      archive = next;
      archiveData = next ? archiveAttributes(next, refined ? look.station : null) : null;
      archiveHaloData = next ? archiveShape(next) : null;
      archiveVersion++;
    },
    setOrbit(visible) {
      orbitOn = visible;
    },
    setOutline(outline) {
      outlinePaths = outline
        ? outline.map((ring) => {
            const path: number[][] = [];
            for (let i = 0; i < ring.length; i += 2) path.push([ring[i]!, ring[i + 1]!, MARK_LIFT_M]);
            return path;
          })
        : null;
    },
    setPadding(padding) {
      map.setPadding(padding);
    },
    settled: () => map.isStyleLoaded() === true && map.areTilesLoaded(),
    visible(lon, lat, altitudeMeters = 0) {
      const camera = cameraUnit();
      if (!camera) return false;
      const [x, y, z] = lonLatToUnit([lon, lat]);
      const r = 1 + altitudeMeters / 6_371_008;
      return x * camera[0] + y * camera[1] + z * camera[2] > 1 / r;
    },
    pick(x, y) {
      let position: LonLat | null = null;
      try {
        const point = map.unproject([x, y]);
        const back = map.project(point);
        if (Math.hypot(back.x - x, back.y - y) < 2) position = [point.lng, point.lat];
      } catch {}
      let quake: Quake | null = null;
      let best = 14;
      for (const datum of visibleQuakes) {
        if (datum.quake.magnitude < 2.5 || !engine.visible!(datum.position[0], datum.position[1])) continue;
        const screen = engine.project(datum.position[0], datum.position[1], 0);
        if (!screen) continue;
        const distance = Math.hypot(screen[0] - x, screen[1] - y) - datum.radius;
        if (distance < best) {
          best = distance;
          quake = datum.quake;
        }
      }
      return { position, quake };
    },
    diagnostics() {
      if (!glStats || statFrames <= 120) return {};
      const frames = statFrames - 120;
      const result: Record<string, number> = {};
      let total = 0;
      for (const count of glStats.values()) total += count;
      result["gl.total"] = Math.round(total / frames);
      for (const [name, count] of [...glStats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14)) {
        result[`gl.${name}`] = Math.round((count / frames) * 10) / 10;
      }
      for (const name of ["getParameter", "getError", "readPixels", "getUniformLocation", "isEnabled", "checkFramebufferStatus", "finish", "getBufferSubData"]) {
        if (glStats.has(name)) result[`gl.${name}`] = Math.round((glStats.get(name)! / frames) * 10) / 10;
      }
      return result;
    },
    destroy() {
      overlay.finalize();
      map.remove();
    },
  };
  if (process.env.NODE_ENV !== "production") Object.assign(window, { __atlasDebug: { map, overlay } });
  return engine;
};
