import { mkdirSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { launch, waitFor } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const base = args.base ?? "http://localhost:3000";
const engines = (args.engines ?? "maplibre,cesium").split(",");
const scenarios = (args.scenarios ?? "scene,load-10k,load-50k").split(",");
const reps = Number(args.reps ?? 3);
const width = Number(args.width ?? 1280);
const height = Number(args.height ?? 760);
const uncapped = args.uncapped !== "false";
const label = args.label ?? (uncapped ? "uncapped" : "vsync");
const cooldownMs = Number(args.cooldown ?? 30) * 1000;
const day = new Date().toISOString().slice(0, 10);
const out = join(import.meta.dirname, "..", "..", "docs", "medicoes", "brutas", day);
mkdirSync(out, { recursive: true });

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

for (let rep = 1; rep <= reps; rep++) {
  for (const scenario of scenarios) {
    for (const engine of engines) {
      const browser = await launch({ width, height, uncapped });
      const processSeries: { t: number; browserMB: number; rendererMB: number; gpuMB: number; jsHeapMB: number }[] = [];
      const started = Date.now();
      const loadBefore = loadavg()[0]!;
      try {
        const path = engine === "maplibre" ? "/" : "/cesium";
        const url = `${base}${path}?bench=${scenario}&record=0${args.query ? `&${args.query}` : ""}`;
        await browser.page.send("Page.navigate", { url });
        let done = false;
        const sampler = (async () => {
          while (!done) {
            const memory = await browser.processMemory().catch(() => null);
            const metrics = await browser.page.send<{ metrics: { name: string; value: number }[] }>("Performance.getMetrics").catch(() => null);
            const heap = metrics?.metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0;
            if (memory) processSeries.push({ t: Math.round((Date.now() - started) / 1000), ...memory, jsHeapMB: Math.round(heap / 1048576) });
            await sleep(scenario === "soak" ? 10_000 : 2_000);
          }
        })();
        const status = await waitFor(async () => {
          const value = await browser.page.evaluate<string | undefined>("window.__atlasBenchStatus");
          return value?.startsWith("done") ? value : null;
        }, (scenario === "soak" ? 1500 : 180) * 1000, 1000);
        done = true;
        await sampler;
        const result = await browser.page.evaluate<Record<string, unknown> | undefined>("window.__atlasBenchResult");
        if (!result) throw new Error(`no result (${status})`);
        const peak = (key: "browserMB" | "rendererMB" | "gpuMB") => Math.max(0, ...processSeries.map((s) => s[key]));
        const record = {
          ...result,
          runner: {
            label,
            repetition: rep,
            uncapped,
            chrome: browser.version.Browser,
            requestedWindow: [width, height],
            cooldownSeconds: cooldownMs / 1000,
            loadAverage: { before: Math.round(loadBefore * 10) / 10, after: Math.round(loadavg()[0]! * 10) / 10 },
            processPeakMB: { browser: peak("browserMB"), renderer: peak("rendererMB"), gpu: peak("gpuMB") },
            processSeries,
          },
        };
        const file = join(out, `${engine}_${scenario}_chrome-${label}_r${rep}.json`);
        writeFileSync(file, JSON.stringify(record, null, 1));
        const frames = (result as { frames: { fpsMean: number; frameMs: { p95: number } } }).frames;
        const startup = (result as { startup: { firstFrameMs: number; sceneReadyMs: number | null } }).startup;
        console.log(
          [engine, scenario, `r${rep}`, `${frames.fpsMean} fps`, `p95 ${frames.frameMs.p95} ms`, `1st ${Math.round(startup.firstFrameMs)} ms`, `ready ${Math.round(startup.sceneReadyMs ?? -1)} ms`, `gpu ${peak("gpuMB")} MB`, `renderer ${peak("rendererMB")} MB`, `load ${loadBefore.toFixed(1)}`].join("  "),
        );
      } catch (error) {
        console.error(`${engine} ${scenario} r${rep} failed: ${(error as Error).message}`);
      } finally {
        await browser.close();
        await sleep(cooldownMs);
      }
    }
  }
}
