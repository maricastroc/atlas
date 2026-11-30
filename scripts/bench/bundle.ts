import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, waitFor } from "./chrome.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [key, ...rest] = a.replace(/^--/, "").split("="); return [key, rest.join("=")]; }));
const base = args.base ?? "http://localhost:3000";
const engines = (args.engines ?? "maplibre,cesium").split(",");
const day = new Date().toISOString().slice(0, 10);
const out = join(import.meta.dirname, "..", "..", "docs", "medicoes", "brutas", day);
mkdirSync(out, { recursive: true });

for (const engine of engines) {
  const browser = await launch({ width: 1280, height: 760, uncapped: false });
  try {
    const page = browser.page;
    const requests = new Map<string, { url: string; type: string; host: string }>();
    const totals: Record<string, { count: number; transferKB: number; decodedKB: number }> = {};
    const socket = (page as unknown as { socket: WebSocket }).socket;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.method === "Network.responseReceived") {
        const { requestId, type, response } = message.params;
        requests.set(requestId, { url: response.url, type, host: new URL(response.url).host });
      }
      if (message.method === "Network.loadingFinished") {
        const request = requests.get(message.params.requestId);
        if (!request) return;
        const local = request.host.startsWith("localhost");
        const key = `${local ? "local" : "remote"}:${request.type}`;
        totals[key] ??= { count: 0, transferKB: 0, decodedKB: 0 };
        totals[key].count++;
        totals[key].transferKB += message.params.encodedDataLength / 1024;
      }
    });
    await page.send("Network.enable");
    await page.send("Network.setCacheDisabled", { cacheDisabled: true });
    await page.send("Page.navigate", { url: `${base}${engine === "maplibre" ? "/" : "/cesium"}?shot=globo` });
    await waitFor(() => page.evaluate<boolean>("window.__atlasShotReady === true"), 120_000);
    const scripts = await page.evaluate<{ name: string; transfer: number; decoded: number }[]>(
      "performance.getEntriesByType('resource').filter(e => e.initiatorType === 'script' || e.name.endsWith('.js') || e.name.endsWith('.mjs')).map(e => ({ name: e.name.replace(location.origin, ''), transfer: e.transferSize, decoded: e.decodedBodySize }))",
    );
    const round = (value: number) => Math.round(value * 10) / 10;
    const record = {
      engine,
      measuredAt: new Date().toISOString(),
      chrome: browser.version.Browser,
      note: "Bytes transferidos na rede com cache desligado, servidor next start com compressão gzip.",
      totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, { count: v.count, transferKB: round(v.transferKB) }])),
      scripts: {
        count: scripts.length,
        transferKB: round(scripts.reduce((s, e) => s + e.transfer, 0) / 1024),
        decodedKB: round(scripts.reduce((s, e) => s + e.decoded, 0) / 1024),
        files: scripts.sort((a, b) => b.decoded - a.decoded).slice(0, 25).map((e) => ({ ...e, transfer: round(e.transfer / 1024), decoded: round(e.decoded / 1024) })),
      },
    };
    writeFileSync(join(out, `bundle_${engine}.json`), JSON.stringify(record, null, 1));
    console.log(engine, `JS ${record.scripts.transferKB} KB transferidos, ${record.scripts.decodedKB} KB descomprimidos, ${record.scripts.count} arquivos`);
    console.log(JSON.stringify(record.totals));
  } finally {
    await browser.close();
  }
}
