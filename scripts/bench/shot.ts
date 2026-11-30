import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { launch, waitFor } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const base = args.base ?? "http://localhost:3000";
const engines = (args.engines ?? "maplibre,cesium").split(",");
const shots = (args.shots ?? "globo,terminador,europa,pacifico,carga").split(",");
const out = args.out ?? join(import.meta.dirname, "..", "..", "docs", "fase-0", "imagens");
const width = Number(args.width ?? 1440);
const height = Number(args.height ?? 928);
const extra = args.query ? `&${args.query}` : "";
const suffix = args.suffix ?? "";

const browser = await launch({ width, height, uncapped: false });
try {
  for (const engine of engines) {
    for (const shot of shots) {
      const path = engine === "maplibre" ? "/" : "/cesium";
      await browser.page.send("Page.navigate", { url: `${base}${path}?shot=${shot}${extra}` });
      const ready = await waitFor(() => browser.page.evaluate<boolean>("window.__atlasShotReady === true"), 90_000);
      const { data } = await browser.page.send<{ data: string }>("Page.captureScreenshot", { format: "jpeg", quality: 85 });
      const file = join(out, `${shot}-${engine}${suffix}.jpg`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, "base64"));
      const viewport = await browser.page.evaluate<number[]>("[innerWidth, innerHeight, devicePixelRatio]");
      console.log(`${ready ? "ok" : "timeout"} ${file} ${viewport.join("x")}`);
    }
  }
} finally {
  await browser.close();
}
