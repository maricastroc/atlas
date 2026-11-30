import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[a-z0-9-]+\.local)(:\d+)?$/i;
const SAFE = /[^a-z0-9-]/gi;
const MAX_BYTES = 2_000_000;

function enabled(request: Request): boolean {
  if (process.env.ATLAS_BENCH_RECORD !== "1" || process.env.VERCEL) return false;
  return PRIVATE_HOST.test(request.headers.get("host") ?? "");
}

export async function POST(request: Request) {
  if (!enabled(request)) return new Response("Not found", { status: 404 });
  const text = await request.text();
  if (text.length > MAX_BYTES) return new Response("Too large", { status: 413 });
  let body: { schema?: number; kind?: string; engine?: string; browser?: string; scenario?: { id?: string } };
  try {
    body = JSON.parse(text);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (body.schema !== 1 || body.kind !== "bench" || !["maplibre", "cesium"].includes(body.engine ?? "")) {
    return new Response("Invalid result", { status: 400 });
  }
  const day = new Date().toISOString().slice(0, 10);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const name = [body.engine, String(body.scenario?.id ?? "x").replace(SAFE, ""), String(body.browser ?? "x").replace(SAFE, ""), stamp].join("_");
  const directory = resolve(process.cwd(), "..", "..", "docs", "medicoes", "brutas", day);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, `${name}.json`), JSON.stringify(body, null, 1));
  return Response.json({ saved: `${day}/${name}.json` });
}
