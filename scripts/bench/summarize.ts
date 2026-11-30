import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..", "docs", "medicoes");
const raw = join(root, "brutas");

const files: string[] = [];
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith(".json") && !name.startsWith("bundle_")) files.push(path);
  }
};
walk(raw);

type Run = any;
const variantOf = (file: string) => {
  const parts = file.replace(`${raw}/`, "").split("/");
  return parts.length > 2 ? parts[1]! : "";
};
const runs: Run[] = files
  .map((file) => ({ ...JSON.parse(readFileSync(file, "utf8")), file: file.replace(`${root}/`, ""), variant: variantOf(file) }))
  .filter((run) => (run.runner || run.browser !== "chrome") && run.scenario.id !== "probe");

const median = (values: number[]) => {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!sorted.length) return Number.NaN;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};
const fmt = (value: number, digits = 0) => (Number.isFinite(value) ? value.toFixed(digits).replace(".", ",") : "n/d");

function slope(points: { x: number; y: number }[]): number {
  if (points.length < 3) return Number.NaN;
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const num = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const den = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  return den ? num / den : Number.NaN;
}

const groups = new Map<string, Run[]>();
for (const run of runs) {
  const key = [run.scenario.id, run.browser + (run.runner?.label ? `-${run.runner.label}` : "") + (run.variant ? ` (${run.variant})` : ""), run.engine].join("|");
  groups.set(key, [...(groups.get(key) ?? []), run]);
}

const rows: Record<string, unknown>[] = [];
for (const [key, list] of [...groups.entries()].sort()) {
  const [scenario, browser, engine] = key.split("|");
  const pick = (f: (r: Run) => number) => median(list.map(f));
  const row: Record<string, unknown> = {
    scenario,
    browser,
    engine,
    runs: list.length,
    fpsMean: pick((r) => r.frames.fpsMean),
    fpsMedian: pick((r) => r.frames.fpsMedian),
    p95: pick((r) => r.frames.frameMs.p95),
    p99: pick((r) => r.frames.frameMs.p99),
    over33Pct: pick((r) => (100 * r.frames.over["33.3"]) / Math.max(1, r.frames.frames)),
    firstFrameMs: pick((r) => r.startup.firstFrameMs),
    sceneReadyMs: pick((r) => r.startup.sceneReadyMs ?? Number.NaN),
    heapPeakMB: pick((r) => r.memory.heapPeakMB ?? Number.NaN),
    rendererPeakMB: pick((r) => r.runner?.processPeakMB?.renderer ?? Number.NaN),
    gpuPeakMB: pick((r) => r.runner?.processPeakMB?.gpu ?? Number.NaN),
    longTasks: pick((r) => r.longTasks?.count ?? Number.NaN),
    loadAverage: pick((r) => r.runner?.loadAverage?.before ?? Number.NaN),
    fpsMin: Math.min(...list.map((r) => r.frames.fpsMean)),
    fpsMax: Math.max(...list.map((r) => r.frames.fpsMean)),
    errors: list.reduce((s, r) => s + r.errors.length, 0),
    contextLost: list.reduce((s, r) => s + r.contextLost, 0),
    viewport: list[0].environment.viewport,
    drawingBuffer: list[0].environment.drawingBuffer,
    gpu: list[0].environment.gpuRenderer,
    sunCheckDeg: pick((r) => r.diagnostics?.sunDirectionDifferenceDeg ?? Number.NaN),
  };
  if (scenario === "soak") {
    const run = list[0];
    const series = (run.runner?.processSeries ?? []) as { t: number; rendererMB: number; gpuMB: number; jsHeapMB: number }[];
    const warm = series.filter((s) => s.t > 120);
    row.heapSlopeMBPerMin = slope(warm.map((s) => ({ x: s.t / 60, y: s.jsHeapMB })));
    row.rendererSlopeMBPerMin = slope(warm.map((s) => ({ x: s.t / 60, y: s.rendererMB })));
    row.gpuSlopeMBPerMin = slope(warm.map((s) => ({ x: s.t / 60, y: s.gpuMB })));
    const samples = run.samples as { t: number; fpsMean: number }[];
    const third = Math.max(1, Math.floor(samples.length / 3));
    row.fpsFirstThird = median(samples.slice(0, third).map((s) => s.fpsMean));
    row.fpsLastThird = median(samples.slice(-third).map((s) => s.fpsMean));
  }
  rows.push(row);
}

writeFileSync(join(root, "resumo.json"), JSON.stringify(rows, null, 1));

const lines = [
  "# Resumo das medições",
  "",
  `Gerado a partir de ${runs.length} execuções em docs/medicoes/brutas. Valores são a mediana das repetições.`,
  "",
  "| Cenário | Navegador | Motor | Rep. | QPS média | QPS mediana | p95 (ms) | p99 (ms) | Faixa QPS | Quadros > 33 ms | 1º quadro (ms) | Cena pronta (ms) | Heap JS pico (MB) | Renderizador pico (MB) | GPU pico (MB) | Carga do sistema |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows.map((r: any) =>
    `| ${r.scenario} | ${r.browser} | ${r.engine} | ${r.runs} | ${fmt(r.fpsMean, 1)} | ${fmt(r.fpsMedian, 1)} | ${fmt(r.p95, 1)} | ${fmt(r.p99, 1)} | ${fmt(r.fpsMin, 0)} a ${fmt(r.fpsMax, 0)} | ${fmt(r.over33Pct, 1)}% | ${fmt(r.firstFrameMs)} | ${fmt(r.sceneReadyMs)} | ${fmt(r.heapPeakMB)} | ${fmt(r.rendererPeakMB)} | ${fmt(r.gpuPeakMB)} | ${fmt(r.loadAverage, 1)} |`,
  ),
  "",
];
const soak = rows.filter((r: any) => r.scenario === "soak");
if (soak.length) {
  lines.push("## Sessão longa", "", "| Motor | QPS no primeiro terço | QPS no último terço | Heap JS (MB/min) | Renderizador (MB/min) | GPU (MB/min) | Erros | Contexto perdido |", "|---|---|---|---|---|---|---|---|");
  for (const r of soak as any[]) {
    lines.push(`| ${r.engine} | ${fmt(r.fpsFirstThird, 1)} | ${fmt(r.fpsLastThird, 1)} | ${fmt(r.heapSlopeMBPerMin, 2)} | ${fmt(r.rendererSlopeMBPerMin, 2)} | ${fmt(r.gpuSlopeMBPerMin, 2)} | ${r.errors} | ${r.contextLost} |`);
  }
  lines.push("");
}
writeFileSync(join(root, "resumo.md"), lines.join("\n"));
console.log(lines.join("\n"));
