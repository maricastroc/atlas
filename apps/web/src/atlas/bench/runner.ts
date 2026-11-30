import { cameraAt, type BenchScenario, type Clock } from "@atlas/core";
import type { GlobeEngine } from "../../engines/types";
import type { LoopHooks } from "../loop";
import { browserName, FrameRecorder, frameStats, heapMB, type FrameStats } from "./metrics";

export interface Startup {
  dataReadyMs: number;
  engineStartMs: number;
  firstFrameMs: number;
  sceneReadyMs: number | null;
}

export interface BenchSample {
  t: number;
  fpsMean: number;
  frameP95Ms: number;
  heapMB: number | null;
}

export interface BenchResult {
  schema: 1;
  kind: "bench";
  engine: string;
  browser: string;
  scenario: Omit<BenchScenario, "camera"> & { cameraKeyframes: number };
  environment: Record<string, unknown>;
  startup: Startup;
  frames: FrameStats;
  samples: BenchSample[];
  memory: { heapStartMB: number | null; heapEndMB: number | null; heapPeakMB: number | null };
  longTasks: { count: number; totalMs: number } | null;
  errors: string[];
  contextLost: number;
  diagnostics: Record<string, number>;
  startedAt: string;
  url: string;
}

export interface BenchControl {
  hook: LoopHooks;
  run(): Promise<BenchResult>;
  progress(): number;
}

export function createBench(engine: GlobeEngine, clock: Clock, scenario: BenchScenario, startup: () => Startup): BenchControl {
  const recorder = new FrameRecorder();
  let phase: "waiting" | "warmup" | "measure" | "done" = "waiting";
  let measureStart = 0;
  let sampleStart = 0;
  let sampleIndex = 0;
  const samples: BenchSample[] = [];
  const errors: string[] = [];
  let contextLost = 0;
  let heapPeak: number | null = null;
  let finish: () => void = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const simStart = Date.parse(scenario.simStart);

  window.addEventListener("error", (event) => errors.push(String(event.message)));
  window.addEventListener("unhandledrejection", (event) => errors.push(String(event.reason)));
  engine.onContextLost(() => contextLost++);

  let longTaskCount = 0;
  let longTaskTotal = 0;
  let longTasksSupported = false;
  try {
    const observer = new PerformanceObserver((list) => {
      if (phase !== "measure") return;
      for (const entry of list.getEntries()) {
        longTaskCount++;
        longTaskTotal += entry.duration;
      }
    });
    observer.observe({ type: "longtask", buffered: false });
    longTasksSupported = true;
  } catch {}

  const hook: LoopHooks = {
    beforeUpdate(now) {
      if (phase === "measure") {
        const seconds = (now - measureStart) / 1000;
        engine.setCamera(cameraAt(scenario.camera, seconds, true));
        if (seconds >= scenario.durationSeconds) {
          phase = "done";
          finish();
          return;
        }
        recorder.push(now);
        if ((now - sampleStart) / 1000 >= scenario.sampleEverySeconds) {
          const stats = frameStats(recorder.slice(sampleIndex));
          const heap = heapMB();
          if (heap !== null) heapPeak = Math.max(heapPeak ?? 0, heap);
          samples.push({ t: Math.round(seconds), fpsMean: stats.fpsMean, frameP95Ms: stats.frameMs.p95, heapMB: heap });
          sampleIndex = recorder.length;
          sampleStart = now;
        }
      }
    },
  };

  return {
    hook,
    progress: () => (phase === "measure" ? Math.min(1, (performance.now() - measureStart) / 1000 / scenario.durationSeconds) : phase === "done" ? 1 : 0),
    async run() {
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 45_000));
      const ready = await Promise.race([engine.sceneReady, timeout]);
      clock.scrubTo(simStart);
      engine.setCamera(cameraAt(scenario.camera, 0));
      phase = "warmup";
      await new Promise((resolve) => setTimeout(resolve, scenario.warmupSeconds * 1000));
      const heapStart = heapMB();
      clock.scrubTo(simStart);
      clock.play(scenario.simRate);
      measureStart = performance.now();
      sampleStart = measureStart;
      recorder.reset();
      phase = "measure";
      await finished;
      clock.pause();
      const info = engine.info();
      const { camera, ...scenarioRest } = scenario;
      const result: BenchResult = {
        schema: 1,
        kind: "bench",
        engine: engine.name,
        browser: browserName(),
        scenario: { ...scenarioRest, cameraKeyframes: camera.length },
        environment: {
          userAgent: navigator.userAgent,
          platform: (navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform,
          viewport: [innerWidth, innerHeight],
          devicePixelRatio,
          drawingBuffer: info.drawingBuffer,
          enginePixelRatio: info.pixelRatio,
          gpuRenderer: info.renderer,
          gpuVendor: info.vendor,
          webgl: info.webgl,
          maxTextureSize: info.maxTextureSize,
          hardwareConcurrency: navigator.hardwareConcurrency,
          deviceMemory: (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null,
        },
        startup: { ...startup(), sceneReadyMs: ready },
        frames: frameStats(recorder.slice()),
        samples,
        memory: { heapStartMB: heapStart, heapEndMB: heapMB(), heapPeakMB: heapPeak },
        longTasks: longTasksSupported ? { count: longTaskCount, totalMs: Math.round(longTaskTotal) } : null,
        errors,
        contextLost,
        diagnostics: engine.diagnostics?.() ?? {},
        startedAt: new Date(Date.now() - scenario.durationSeconds * 1000).toISOString(),
        url: location.href,
      };
      return result;
    },
  };
}

export async function submitResult(result: unknown): Promise<"saved" | "disabled" | "failed"> {
  try {
    const response = await fetch("/api/bench", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(result) });
    if (response.status === 404) return "disabled";
    return response.ok ? "saved" : "failed";
  } catch {
    return "failed";
  }
}
