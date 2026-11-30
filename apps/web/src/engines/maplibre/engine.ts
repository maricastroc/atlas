import { quakeRadiusPx, type CameraPose } from "@atlas/core";
import { TripsLayer } from "@deck.gl/geo-layers";
import { PathLayer, ScatterplotLayer } from "@deck.gl/layers";
import { MapLibreOverlay } from "@deck.gl/maplibre";
import { Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { PALETTE, PULSE_MAX_AGE, PULSE_PERIOD_MS, quakeOpacity } from "../palette";
import { webglInfo, type CreateEngine, type EngineFrame, type GlobeEngine } from "../types";
import { cameraToPose, lightPositionForSun, poseToCamera } from "./camera";
import { NightLayer } from "./night-layer";
import { TrailLinesLayer } from "./trail-lines-layer";
import { atlasStyle, FIRST_LABEL_LAYER } from "./style";

function fillHeads(source: Float32Array, target: Float32Array): Float32Array {
  for (let i = 0, n = source.length / 2; i < n; i++) {
    target[i * 3] = source[i * 2]!;
    target[i * 3 + 1] = source[i * 2 + 1]!;
  }
  return target;
}

type QuakeDatum = { position: [number, number]; radius: number; time: number; opacity: number };

export const createEngine: CreateEngine = async (container, data, options) => {
  const debug = new Set(new URLSearchParams(location.search).get("debug")?.split(",") ?? []);
  setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  const map = new MapLibreMap({
    container,
    style: atlasStyle(),
    center: [options.initialCamera.lon, options.initialCamera.lat],
    zoom: 1.5,
    attributionControl: false,
    interactive: options.interactive,
    pixelRatio: Number(new URLSearchParams(location.search).get("dpr")) || window.devicePixelRatio,
    canvasContextAttributes: { antialias: false, powerPreference: "high-performance" },
    fadeDuration: 0,
    maxPitch: 70,
  });
  map.jumpTo(poseToCamera(map, options.initialCamera));

  const quakes: QuakeDatum[] = data.quakes.map((quake) => ({
    position: quake.position,
    radius: quakeRadiusPx(quake.magnitude),
    time: quake.time,
    opacity: 0,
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

  let firstFrameResolve: (t: number) => void = () => {};
  let readyResolve: (t: number) => void = () => {};
  const firstFrame = new Promise<number>((resolve) => (firstFrameResolve = resolve));
  const sceneReady = new Promise<number>((resolve) => (readyResolve = resolve));
  let deckRendered = false;
  let ready = false;
  let lastLight: [number, number] | null = null;
  let lastTrackCenter = -1;
  let stationLayers: (PathLayer | null)[] = [null, null];

  const overlay = new MapLibreOverlay({
    interleaved: true,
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
    stationLayers = [
      new PathLayer({
        id: "station-past",
        data: [{ path: withAltitude(track.past, track.pastAltitudesKm) }],
        getPath: (d: { path: number[][] }) => d.path as never,
        getColor: [...PALETTE.orbit, 120],
        getWidth: 1.4,
        widthUnits: "pixels",
        parameters: { depthCompare: "less-equal" },
      }),
      new PathLayer({
        id: "station-future",
        data: [{ path: withAltitude(track.future, track.futureAltitudesKm) }],
        getPath: (d: { path: number[][] }) => d.path as never,
        getColor: [...PALETTE.orbit, 48],
        getWidth: 1,
        widthUnits: "pixels",
        parameters: { depthCompare: "less-equal" },
      }),
    ];
  }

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
      buildStationTrack(input);
      const station = frame.station;
      const t = frame.time;
      const bucket = Math.floor(t / 30_000);
      if (bucket !== quakeBucket) {
        quakeBucket = bucket;
        visibleQuakes = [];
        for (const quake of quakes) {
          quake.opacity = quakeOpacity(t - quake.time);
          if (quake.opacity > 0) visibleQuakes.push(quake);
        }
      }
      const recent = visibleQuakes.filter((q) => t - q.time < PULSE_MAX_AGE);
      const phase = (realTime % PULSE_PERIOD_MS) / PULSE_PERIOD_MS;
      const layers = [
        new NightLayer({
          id: "night",
          image: data.nightLights,
          sunDirection: directionEcef,
          beforeId: FIRST_LABEL_LAYER,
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
        !debug.has("noOccluder") && new NightLayer({
          id: "occluder",
          image: data.nightLights,
          sunDirection: directionEcef,
          elevation: -20000,
          resolution: 4,
          beforeId: FIRST_LABEL_LAYER,
          parameters: { depthWriteEnabled: true, depthCompare: "always", cullMode: "back", colorMask: [false, false, false, false] as never },
        }),
        new ScatterplotLayer<QuakeDatum>({
          id: "quakes",
          data: visibleQuakes,
          getPosition: (d) => d.position,
          getRadius: (d) => d.radius,
          radiusUnits: "pixels",
          getFillColor: (d) => [...PALETTE.quake, Math.round(210 * d.opacity)],
          stroked: true,
          getLineColor: (d) => [...PALETTE.quake, Math.round(255 * d.opacity)],
          lineWidthMinPixels: 0.6,
          updateTriggers: { getFillColor: quakeBucket, getLineColor: quakeBucket },
          parameters: { depthCompare: debug.has("noDepth") ? "always" : "less-equal" },
        }),
        new ScatterplotLayer<QuakeDatum>({
          id: "quake-pulses",
          data: recent,
          getPosition: (d) => d.position,
          getRadius: (d) => d.radius * (1.4 + 3.2 * phase),
          radiusUnits: "pixels",
          filled: false,
          stroked: true,
          getLineColor: [...PALETTE.quake, Math.round(150 * (1 - phase))],
          lineWidthMinPixels: 1,
          updateTriggers: { getRadius: phase, getLineColor: phase },
          parameters: { depthCompare: "less-equal" },
        }),
        ...stationLayers,
        station &&
          new ScatterplotLayer({
            id: "station",
            data: [station],
            getPosition: () => [station.position[0], station.position[1], station.altitudeKm * 1000],
            getRadius: station.illumination === "lit" ? 4.2 : 3,
            radiusUnits: "pixels",
            getFillColor: station.illumination === "lit" ? [...PALETTE.stationLit, 255] : [...PALETTE.stationShadow, 230],
            stroked: true,
            getLineColor: [...PALETTE.orbit, 160],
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
      overlay.setProps({ layers: layers.map((layer) => layer && layer.clone({ beforeId: FIRST_LABEL_LAYER } as never)) });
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
    destroy() {
      overlay.finalize();
      map.remove();
    },
  };
  if (process.env.NODE_ENV !== "production") Object.assign(window, { __atlasDebug: { map, overlay } });
  return engine;
};
