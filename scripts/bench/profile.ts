import { launch } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const engine = args.engine ?? "maplibre";
const scenario = args.scenario ?? "load-50k";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await launch({ width: 1280, height: 760, uncapped: true });
try {
  const page = browser.page;
  await page.send("Profiler.enable");
  await page.send("Profiler.setSamplingInterval", { interval: 200 });
  await page.send("Page.navigate", { url: `http://localhost:3000${engine === "maplibre" ? "/" : "/cesium"}?bench=${scenario}&record=0${args.query ? `&${args.query}` : ""}` });
  await sleep(20_000);
  await page.send("Profiler.start");
  await sleep(6_000);
  const { profile } = await page.send<{ profile: { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; hitCount: number }[]; samples: number[]; timeDeltas: number[] } }>("Profiler.stop");
  const self = new Map<string, number>();
  const counts = new Map<number, number>();
  for (const sample of profile.samples) counts.set(sample, (counts.get(sample) ?? 0) + 1);
  const total = profile.samples.length;
  for (const node of profile.nodes) {
    const hits = counts.get(node.id) ?? 0;
    if (!hits) continue;
    const { functionName, url, lineNumber } = node.callFrame;
    const key = `${functionName || "(anon)"} ${url.split("/").pop()}:${lineNumber}`;
    self.set(key, (self.get(key) ?? 0) + hits);
  }
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  for (const [key, hits] of top) console.log(`${((100 * hits) / total).toFixed(1)}%  ${key}`);
} finally {
  await browser.close();
}
