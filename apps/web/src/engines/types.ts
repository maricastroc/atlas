import type { CameraPose, FrameState, LonLat, Orbit, Quake, StationTrack, SyntheticTracks } from "@atlas/core";
import type { Look } from "./maplibre/looks";

export type EngineName = "maplibre";

export const MARK_LIFT_M = 2000;

export interface ArchiveBuffer {
  positions: Float32Array;
  radii: Float32Array;
  weights?: Float32Array;
  outline?: number;
}

export interface EngineData {
  quakes: Quake[];
  station: Orbit | null;
  tracks: SyntheticTracks | null;
  trailSeconds: number;
  nightLights: ImageBitmap | null;
  archive: ArchiveBuffer | null;
}

export interface EngineFrame {
  frame: FrameState;
  stationTrack: StationTrack | null;
  trackClock: number;
  heads: Float32Array | null;
  realTime: number;
}

export interface EngineOptions {
  interactive: boolean;
  initialCamera: CameraPose;
  look?: Look;
}

export interface SeismicStation {
  code: string;
  position: LonLat;
}

export interface EngineScene {
  wave: { origin: LonLat; pDegrees: number | null; sDegrees: number | null; strength: number } | null;
  stations: { position: LonLat; reached: number }[] | null;
  focus: LonLat | null;
  fade?: { recentMs: number } | null;
}

export interface Padding {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Pick {
  position: LonLat | null;
  quake: Quake | null;
}

export interface EngineInfo {
  drawingBuffer: [number, number];
  pixelRatio: number;
  renderer: string;
  vendor: string;
  maxTextureSize: number;
  webgl: string;
}

export interface GlobeEngine {
  readonly name: EngineName;
  readonly firstFrame: Promise<number>;
  readonly sceneReady: Promise<number>;
  update(input: EngineFrame): void;
  setCamera(pose: CameraPose): void;
  getCamera(): CameraPose;
  project(lon: number, lat: number, altitudeMeters: number): [number, number] | null;
  onInteraction(listener: () => void): () => void;
  onContextLost(listener: () => void): void;
  info(): EngineInfo;
  diagnostics?(): Record<string, number>;
  setLook?(look: Look): void;
  setScene?(scene: EngineScene): void;
  setOrbit?(visible: boolean): void;
  setQuakes?(quakes: Quake[]): void;
  setArchive?(archive: ArchiveBuffer | null): void;
  setOutline?(outline: number[][] | null): void;
  setPadding?(padding: Padding): void;
  pick?(x: number, y: number): Pick;
  visible?(lon: number, lat: number, altitudeMeters?: number): boolean;
  settled?(): boolean;
  destroy(): void;
}

export type CreateEngine = (container: HTMLElement, data: EngineData, options: EngineOptions) => Promise<GlobeEngine>;

export function webglInfo(gl: WebGL2RenderingContext | WebGLRenderingContext): Omit<EngineInfo, "pixelRatio"> {
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    renderer: String(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)),
    vendor: String(debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)),
    maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
    webgl: String(gl.getParameter(gl.VERSION)),
  };
}
