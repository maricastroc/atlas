import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, waitFor } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const base = args.base ?? "http://localhost:3000";
const out = args.out ?? join(import.meta.dirname, "..", "..", "docs", "identidade", "rodada-2", "filme");
const width = Number(args.width ?? 1440);
const height = Number(args.height ?? 810);
const scale = Number(args.scale ?? 1);
const moment = args.moment ?? "noto";
const query = args.query ? `?${args.query}` : "";
const only = args.only?.split(",");

mkdirSync(out, { recursive: true });
const browser = await launch({ width: 1200, height: 700, uncapped: false });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const shot = async (name: string) => {
  const { data } = await browser.page.send<{ data: string }>("Page.captureScreenshot", { format: "jpeg", quality: 84 });
  writeFileSync(join(out, `${name}.jpg`), Buffer.from(data, "base64"));
  console.log(`ok ${name}`);
};
const click = (label: string) =>
  browser.page.evaluate<boolean>(`(() => { const b = [...document.querySelectorAll(".estudo button")].find((n) => n.textContent.trim() === ${JSON.stringify(label)} && n.getAttribute("tabindex") !== "-1"); if (b) b.click(); return !!b; })()`);
const strip = async (prefix: string, times: number[]) => {
  let elapsed = 0;
  for (const [i, at] of times.entries()) {
    await pause(Math.max(0, at - elapsed));
    elapsed = at;
    await shot(`${prefix}-${i + 1}`);
  }
};
const wants = (name: string) => !only || only.includes(name);

try {
  await browser.page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  await browser.page.send("Page.navigate", { url: `${base}/estudo${query}` });
  await waitFor(() => browser.page.evaluate<boolean>(`document.querySelector(".estudo")?.dataset.ready === "true"`), 90_000);
  await pause(7000);
  if (wants("voo")) await shot("voo-0");
  const opened = await browser.page.evaluate<boolean>(`(() => { const b = [...document.querySelectorAll(".estudo .rail-item")].find((n) => n.textContent.includes(${JSON.stringify(args.title ?? "Noto")})); if (b) b.click(); return !!b; })()`);
  console.log(`open ${moment}: ${opened}`);
  if (wants("voo")) await strip("voo", [900, 1900, 2900, 3900, 5400, 8500]);
  else await pause(8500);
  console.log(`play: ${await click("Reconstituir")}`);
  if (wants("replay")) await strip("replay", [2400, 4400, 7000, 10500, 14500, 19000, 24000]);
  else await pause(24000);
  console.log(`plate: ${await click("Ler a prancha")}`);
  if (wants("fusao")) await strip("fusao", [350, 800, 1250, 1900, 4200]);
  else await pause(4200);
  console.log(`back: ${await click("Voltar para a vigília")}`);
  if (wants("volta")) await strip("volta", [800, 4200]);
  const state = await browser.page.evaluate<string>(`JSON.stringify({ scene: document.querySelector(".estudo").dataset.scene, theme: document.querySelector(".estudo").dataset.atlasTheme })`);
  console.log(state);
} finally {
  await browser.close();
}
