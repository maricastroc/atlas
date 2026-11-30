import type { CameraPose, FrameState, Orbit, Quake, StationTrack, SyntheticTracks } from "@atlas/core";

export type EngineName = "maplibre" | "cesium";

export interface EngineData {
  quakes: Quake[];
  station: Orbit | null;
  tracks: SyntheticTracks | null;
  trailSeconds: number;
  nightLights: ImageBitmap;
  nightLightsUrl: string;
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
