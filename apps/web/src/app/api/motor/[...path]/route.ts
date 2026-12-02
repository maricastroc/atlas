const ENGINE_URL = process.env.ENGINE_URL ?? "http://127.0.0.1:4310";
const KEY = process.env.ENGINE_SECRET ? { "x-atlas-key": process.env.ENGINE_SECRET } : undefined;
const ALLOWED = /^(now|places|places\/[^/]+|archive\/points|archive\/list|moments\/[^/]+(\/replay)?)$/;

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.map((part) => encodeURIComponent(decodeURIComponent(part))).join("/");
  if (!ALLOWED.test(path)) return Response.json({ error: "not found" }, { status: 404 });
  const search = new URL(request.url).search;
  try {
    const response = await fetch(`${ENGINE_URL}/${path}${search}`, { cache: "no-store", headers: KEY, signal: AbortSignal.timeout(20_000) });
    return new Response(response.body, { status: response.status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": response.headers.get("cache-control") ?? "no-store" } });
  } catch {
    return Response.json({ error: "engine offline" }, { status: 503 });
  }
}
