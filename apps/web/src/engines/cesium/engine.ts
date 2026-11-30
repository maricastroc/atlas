import {
  Cartesian3,
  CesiumWidget,
  Color,
  ImageryLayer,
  JulianDate,
  Math as CesiumMath,
  Matrix3,
  Matrix4,
  HeadingPitchRange,
  Material,
  PerspectiveFrustum,
  PointPrimitiveCollection,
  PolylineCollection,
  SceneTransforms,
  Simon1994PlanetaryPositions,
  SingleTileImageryProvider,
  SkyAtmosphere,
  Transforms,
  UrlTemplateImageryProvider,
  WebMercatorTilingScheme,
  Cartographic,
  Cartesian2,
  type PointPrimitive,
} from "@cesium/engine";
import "@cesium/engine/Source/Widget/CesiumWidget.css";
import { angularDistance, quakeRadiusPx, unitToLonLat, type CameraPose } from "@atlas/core";
import { PALETTE, PULSE_MAX_AGE, PULSE_PERIOD_MS, quakeOpacity, type RGB } from "../palette";
import { webglInfo, type CreateEngine, type GlobeEngine } from "../types";
import { createTrailPrimitive } from "./trails";

const VERTICAL_FOV = 36.8699;
const color = ([r, g, b]: RGB, alpha = 1) => new Color(r / 255, g / 255, b / 255, alpha);

export const createEngine: CreateEngine = async (container, data, options) => {
  const credits = document.createElement("div");
  credits.style.display = "none";
  const relief = new ImageryLayer(
    new UrlTemplateImageryProvider({
      url: "https://tiles.openfreemap.org/natural_earth/ne2sr/{z}/{x}/{y}.png",
      tilingScheme: new WebMercatorTilingScheme(),
      maximumLevel: 6,
      tileWidth: 256,
      tileHeight: 256,
    }),
    { saturation: 0.42, brightness: 0.75, contrast: 1.05, gamma: 1.05, hue: 0.02, nightAlpha: 0.05 },
  );
  const widget = new CesiumWidget(container, {
    baseLayer: relief,
    skyBox: false,
    skyAtmosphere: new SkyAtmosphere(),
    scene3DOnly: true,
    useBrowserRecommendedResolution: false,
    msaaSamples: 1,
    orderIndependentTranslucency: false,
    contextOptions: { webgl: { alpha: false, antialias: false, powerPreference: "high-performance" } },
    creditContainer: credits,
    shouldAnimate: false,
    requestRenderMode: false,
    showRenderLoopErrors: true,
  });
  const { scene, camera } = widget;
  const globe = scene.globe;
  scene.backgroundColor = Color.fromCssColorString(PALETTE.space);
  if (scene.sun) scene.sun.show = false;
  if (scene.moon) scene.moon.show = false;
  globe.baseColor = Color.fromCssColorString(PALETTE.ocean);
  globe.enableLighting = true;
  globe.dynamicAtmosphereLighting = true;
  globe.dynamicAtmosphereLightingFromSun = true;
  globe.showGroundAtmosphere = false;
  globe.lambertDiffuseMultiplier = 1.1;
  globe.lightingFadeOutDistance = 1;
  globe.lightingFadeInDistance = 2;
  globe.nightFadeOutDistance = 1;
  globe.nightFadeInDistance = 2;
  globe.depthTestAgainstTerrain = false;
  globe.tileCacheSize = 200;
  scene.screenSpaceCameraController.enableInputs = options.interactive;

  const night = new ImageryLayer(new SingleTileImageryProvider({ url: data.nightLightsUrl, tileWidth: data.nightLights.width, tileHeight: data.nightLights.height }), {
    dayAlpha: 0,
    nightAlpha: 1,
    brightness: 2.0,
    contrast: 1.2,
    gamma: 1.1,
  });
  globe.imageryLayers.add(night);

  const frustum = camera.frustum as InstanceType<typeof PerspectiveFrustum>;
  const syncFov = () => {
    const width = scene.canvas.clientWidth || 1;
    const height = scene.canvas.clientHeight || 1;
    const aspect = width / height;
    const vertical = CesiumMath.toRadians(VERTICAL_FOV);
    frustum.fov = aspect >= 1 ? 2 * Math.atan(Math.tan(vertical / 2) * aspect) : vertical;
  };
  syncFov();
  const resizeObserver = new ResizeObserver(syncFov);
  resizeObserver.observe(container);

  const setCamera = (pose: CameraPose) => {
    const target = Cartesian3.fromDegrees(pose.lon, pose.lat, 0);
    camera.lookAt(target, new HeadingPitchRange(CesiumMath.toRadians(pose.heading), -CesiumMath.toRadians(90 - pose.tilt), pose.rangeKm * 1000));
    camera.lookAtTransform(Matrix4.IDENTITY);
  };
  setCamera(options.initialCamera);

  const quakeBase = data.quakes[0]?.time ?? 0;
  const quakeCollection = scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
  const quakePoints = data.quakes.map((quake) =>
    quakeCollection.add({
      position: Cartesian3.fromDegrees(quake.position[0], quake.position[1], 0),
      pixelSize: quakeRadiusPx(quake.magnitude) * 2,
      color: color(PALETTE.quake, 0),
      outlineColor: color(PALETTE.quake, 0),
      outlineWidth: 0.6,
      show: false,
    }),
  );
  const pulseCollection = scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
  const pulsePoints = data.quakes.map((quake) =>
    pulseCollection.add({
      position: Cartesian3.fromDegrees(quake.position[0], quake.position[1], 0),
      color: Color.TRANSPARENT,
      outlineColor: color(PALETTE.quake, 0),
      outlineWidth: 1,
      show: false,
    }),
  );

  const stationCollection = scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
  const stationPoint: PointPrimitive = stationCollection.add({ position: Cartesian3.ZERO, show: false, outlineColor: color(PALETTE.orbit, 0.6), outlineWidth: 4 });
  const orbitLines = scene.primitives.add(new PolylineCollection()) as PolylineCollection;
  const pastLine = orbitLines.add({ positions: [], width: 1.4, material: Material.fromType("Color", { color: color(PALETTE.orbit, 120 / 255) }) });
  const futureLine = orbitLines.add({ positions: [], width: 1, material: Material.fromType("Color", { color: color(PALETTE.orbit, 48 / 255) }) });
  let lastTrackCenter = -1;

  const trails = data.tracks ? createTrailPrimitive(data.tracks, data.trailSeconds, PALETTE.synthetic, 0.55) : null;
  if (trails) scene.primitives.add(trails.primitive);
  const headCollection = data.tracks ? (scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection) : null;
  const headPoints: PointPrimitive[] = [];
  if (data.tracks && headCollection) {
    for (let i = 0; i < data.tracks.phases.length; i++) {
      headPoints.push(headCollection.add({ position: Cartesian3.ZERO, pixelSize: 2.6, color: color(PALETTE.synthetic, 0.9) }));
    }
  }
  const scratch = new Cartesian3();

  let firstFrameResolve: (t: number) => void = () => {};
  let readyResolve: (t: number) => void = () => {};
  const firstFrame = new Promise<number>((resolve) => (firstFrameResolve = resolve));
  const sceneReady = new Promise<number>((resolve) => (readyResolve = resolve));
  let frames = 0;
  let ready = false;
  scene.postRender.addEventListener(() => {
    frames++;
    if (frames === 1) firstFrameResolve(performance.now());
    if (!ready && frames > 2 && globe.tilesLoaded && night.ready) {
      ready = true;
      readyResolve(performance.now());
    }
  });

  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  for (const type of ["pointerdown", "wheel", "touchstart"]) scene.canvas.addEventListener(type, notify, { passive: true });

  let sunCheckDeg = Number.NaN;
  const sunMatrix = new Matrix3();
  const sunScratch = new Cartesian3();

  const engine: GlobeEngine = {
    name: "cesium",
    firstFrame,
    sceneReady,
    update(input) {
      const { frame, realTime } = input;
      const t = frame.time;
      const julian = JulianDate.fromDate(new Date(t));
      widget.clock.currentTime = julian;
      if (Number.isNaN(sunCheckDeg) || frames % 120 === 0) {
        const inertial = Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(julian, sunScratch);
        const toFixed = Transforms.computeIcrfToFixedMatrix(julian, sunMatrix) ?? Transforms.computeTemeToPseudoFixedMatrix(julian, sunMatrix);
        const fixed = Matrix3.multiplyByVector(toFixed, inertial, sunScratch);
        const unit = Cartesian3.normalize(fixed, sunScratch);
        sunCheckDeg = angularDistance(unitToLonLat([unit.x, unit.y, unit.z]), frame.solar.subsolar);
      }
      const phase = (realTime % PULSE_PERIOD_MS) / PULSE_PERIOD_MS;
      for (let i = 0; i < data.quakes.length; i++) {
        const quake = data.quakes[i]!;
        const age = t - quake.time;
        const opacity = quakeOpacity(age);
        const point = quakePoints[i]!;
        point.show = opacity > 0;
        if (opacity > 0) {
          point.color = color(PALETTE.quake, (210 / 255) * opacity);
          point.outlineColor = color(PALETTE.quake, opacity);
        }
        const pulse = pulsePoints[i]!;
        const pulsing = age >= 0 && age < PULSE_MAX_AGE;
        pulse.show = pulsing;
        if (pulsing) {
          pulse.pixelSize = quakeRadiusPx(quake.magnitude) * 2 * (1.4 + 3.2 * phase);
          pulse.outlineColor = color(PALETTE.quake, (150 / 255) * (1 - phase));
        }
      }
      void quakeBase;
      const station = frame.station;
      if (station) {
        stationPoint.show = true;
        stationPoint.position = Cartesian3.fromDegrees(station.position[0], station.position[1], station.altitudeKm * 1000, undefined, scratch);
        const lit = station.illumination === "lit";
        stationPoint.pixelSize = lit ? 8.4 : 6;
        stationPoint.color = lit ? color(PALETTE.stationLit) : color(PALETTE.stationShadow, 0.9);
      } else {
        stationPoint.show = false;
      }
      const track = input.stationTrack;
      if (track && track.center !== lastTrackCenter) {
        lastTrackCenter = track.center;
        const toPositions = (points: [number, number][], altitudes: number[]) =>
          Cartesian3.fromDegreesArrayHeights(points.flatMap(([lon, lat], i) => [lon, lat, (altitudes[i] ?? 420) * 1000]));
        pastLine.positions = toPositions(track.past, track.pastAltitudesKm);
        futureLine.positions = toPositions(track.future, track.futureAltitudesKm);
      }
      if (trails) trails.setTime(input.trackClock);
      if (input.heads && headPoints.length) {
        const heads = input.heads;
        for (let i = 0; i < headPoints.length; i++) {
          headPoints[i]!.position = Cartesian3.fromDegrees(heads[i * 2]!, heads[i * 2 + 1]!, 0, undefined, scratch);
        }
      }
    },
    setCamera,
    getCamera() {
      const canvas = scene.canvas;
      const center = camera.pickEllipsoid(new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2));
      const heading = CesiumMath.toDegrees(camera.heading);
      const tilt = 90 + CesiumMath.toDegrees(camera.pitch);
      if (!center) {
        const position = camera.positionCartographic;
        return { lon: CesiumMath.toDegrees(position.longitude), lat: CesiumMath.toDegrees(position.latitude), rangeKm: position.height / 1000, heading, tilt };
      }
      const target = Cartographic.fromCartesian(center);
      return {
        lon: CesiumMath.toDegrees(target.longitude),
        lat: CesiumMath.toDegrees(target.latitude),
        rangeKm: Cartesian3.distance(camera.positionWC, center) / 1000,
        heading,
        tilt,
      };
    },
    project(lon, lat, altitude) {
      const position = Cartesian3.fromDegrees(lon, lat, altitude);
      const window = SceneTransforms.worldToWindowCoordinates(scene, position);
      return window ? [window.x, window.y] : null;
    },
    onInteraction(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onContextLost(listener) {
      scene.canvas.addEventListener("webglcontextlost", listener);
    },
    info() {
      const gl = (scene as unknown as { context: { _gl: WebGL2RenderingContext } }).context._gl;
      return { ...webglInfo(gl), pixelRatio: widget.resolutionScale * window.devicePixelRatio };
    },
    diagnostics: () => ({ sunDirectionDifferenceDeg: sunCheckDeg }),
    destroy() {
      resizeObserver.disconnect();
      widget.destroy();
    },
  } as GlobeEngine;
  if (process.env.NODE_ENV !== "production") Object.assign(window, { __atlasDebug: { widget, night, relief } });
  return engine;
};
