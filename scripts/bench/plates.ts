import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, waitFor } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const base = args.base ?? "http://localhost:3000";
const out = args.out ?? join(import.meta.dirname, "..", "..", "docs", "identidade", "chapas");
const only = args.only?.split(",");
const width = Number(args.width ?? 1440);
const height = Number(args.height ?? 810);
const scale = Number(args.scale ?? 1.5);

const NOTO = { lon: 137.271, lat: 37.4874, origin: Date.parse("2024-01-01T07:10:09.476Z") };
const iso = (ms: number) => new Date(ms).toISOString();
const looks: Record<string, { page: string; agora: string; onda: string; perto: string; arquivo: string }> = {
  vigilia: {
    page: "010204",
    agora: "t=2026-11-29T17:15:00Z&lon=-12&lat=24&range=12500&pad=380,120,0,0",
    onda: `t=${iso(NOTO.origin + 372_000)}&lon=${NOTO.lon}&lat=${NOTO.lat}&range=12000&quakes=noto-2024&pad=360,0,0,0`,
    perto: `t=${iso(NOTO.origin + 20 * 60_000)}&lon=136.6&lat=36.6&range=1500&tilt=52&heading=-28&quakes=noto-2024`,
    arquivo: "t=2026-11-29T17:15:00Z&lon=165&lat=8&range=20000&archive=1&debug=noQuakes,noStation&pad=0,0,420,0",
  },
  prancha: {
    page: "efe9db",
    agora: "t=2026-11-29T17:15:00Z&lon=-22&lat=14&range=20000&pad=560,0,0,0",
    onda: `t=${iso(NOTO.origin + 372_000)}&lon=${NOTO.lon}&lat=${NOTO.lat}&range=20000&quakes=noto-2024&pad=0,0,560,0`,
    perto: `t=${iso(NOTO.origin + 20 * 60_000)}&lon=137.2&lat=37.2&range=1700&quakes=noto-2024`,
    arquivo: "t=2026-11-29T23:30:00Z&lon=165&lat=8&range=21500&archive=1&debug=noQuakes,noStation",
  },
  traco: {
    page: "08090b",
    agora: "t=2026-11-29T17:15:00Z&lon=-22&lat=14&range=13000&pad=560,0,0,0",
    onda: `t=${iso(NOTO.origin + 372_000)}&lon=${NOTO.lon}&lat=${NOTO.lat}&range=13000&quakes=noto-2024&pad=560,0,0,0`,
    perto: `t=${iso(NOTO.origin + 20 * 60_000)}&lon=137.2&lat=37.2&range=1700&quakes=noto-2024`,
    arquivo: "t=2026-11-29T17:15:00Z&lon=165&lat=8&range=20000&archive=1&debug=noQuakes,noStation",
  },
};

mkdirSync(out, { recursive: true });
const browser = await launch({ width: 1200, height: 700, uncapped: false });
try {
  await browser.page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  for (const [look, plates] of Object.entries(looks)) {
    for (const name of ["agora", "onda", "perto", "arquivo"] as const) {
      const id = `${name}-${look}`;
      if (only && !only.some((o) => id.includes(o))) continue;
      const query = plates[name];
      const debug = /debug=/.test(query) ? "" : "&debug=noPulse";
      await browser.page.send("Page.navigate", { url: `${base}/?shot=custom&ui=0&look=${look}-r1&page=${plates.page}&${query}${debug}` });
      const ready = await waitFor(() => browser.page.evaluate<boolean>("window.__atlasShotReady === true"), 90_000);
      const { data } = await browser.page.send<{ data: string }>("Page.captureScreenshot", { format: "jpeg", quality: 88 });
      writeFileSync(join(out, `${id}.jpg`), Buffer.from(data, "base64"));
      console.log(`${ready ? "ok" : "timeout"} ${id}`);
    }
  }
  const extras = [
    { id: "hemi-oeste-prancha", look: "prancha", page: "efe9db", query: "t=2026-11-29T17:15:00Z&lon=-95&lat=15&range=30407&debug=noPulse", width: 700, height: 700 },
    { id: "hemi-leste-prancha", look: "prancha", page: "efe9db", query: "t=2026-11-29T17:15:00Z&lon=105&lat=15&range=30407&debug=noPulse", width: 700, height: 700 },
  ];
  for (const extra of extras) {
    if (only && !only.some((o) => extra.id.includes(o))) continue;
    await browser.page.send("Emulation.setDeviceMetricsOverride", { width: extra.width, height: extra.height, deviceScaleFactor: 2, mobile: false });
    await browser.page.send("Page.navigate", { url: `${base}/?shot=custom&ui=0&look=${extra.look}-r1&page=${extra.page}&${extra.query}` });
    const ready = await waitFor(() => browser.page.evaluate<boolean>("window.__atlasShotReady === true"), 90_000);
    const { data } = await browser.page.send<{ data: string }>("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    writeFileSync(join(out, `${extra.id}.jpg`), Buffer.from(data, "base64"));
    console.log(`${ready ? "ok" : "timeout"} ${extra.id}`);
  }
} finally {
  await browser.close();
}
