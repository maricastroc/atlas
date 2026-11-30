import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { launch, waitFor } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const base = args.base ?? "http://localhost:3000";
const width = Number(args.width ?? 1440);
const height = Number(args.height ?? 810);
const scale = Number(args.scale ?? 1);
const ready = args.ready ?? "window.__atlasShotReady === true";
const frames = (args.frames ?? "").split(";;").filter(Boolean).map((entry) => {
  const [file, ...rest] = entry.split("::");
  return { file: file!, path: rest.join("::") };
});

const browser = await launch({ width: 1200, height: 700, uncapped: false });
try {
  await browser.page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: width < 600 });
  for (const frame of frames) {
    await browser.page.send("Page.navigate", { url: `${base}${frame.path}` });
    const ok = await waitFor(() => browser.page.evaluate<boolean>(ready), 90_000);
    if (args.hover) {
      const [x, y] = args.hover.split(",").map(Number);
      await browser.page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x! - 8, y: y! - 6 });
      await new Promise((resolve) => setTimeout(resolve, 120));
      await browser.page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (args.settle) await new Promise((resolve) => setTimeout(resolve, Number(args.settle)));
    if (args.print) console.log(await browser.page.evaluate<string>(args.print));
    const { data } = await browser.page.send<{ data: string }>("Page.captureScreenshot", { format: "jpeg", quality: Number(args.quality ?? 86) });
    mkdirSync(dirname(frame.file), { recursive: true });
    writeFileSync(frame.file, Buffer.from(data, "base64"));
    console.log(`${ok ? "ok" : "timeout"} ${frame.file}`);
  }
} finally {
  await browser.close();
}
