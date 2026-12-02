import type { MomentList, MomentPage } from "@atlas/domain";

export type { MomentPage, MomentSummary } from "@atlas/domain";

const ENGINE_URL = process.env.ENGINE_URL ?? "http://127.0.0.1:4310";
const KEY = process.env.ENGINE_SECRET ? { "x-atlas-key": process.env.ENGINE_SECRET } : undefined;

export type Loaded<T> = { ok: true; data: T } | { ok: false; reason: "offline" | "missing" };

async function get<T>(path: string): Promise<Loaded<T>> {
  try {
    const response = await fetch(`${ENGINE_URL}${path}`, { cache: "no-store", headers: KEY, signal: AbortSignal.timeout(20_000) });
    if (response.status === 404) return { ok: false, reason: "missing" };
    if (!response.ok) return { ok: false, reason: "offline" };
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, reason: "offline" };
  }
}

export const listMoments = (days: number) => get<MomentList>(`/moments?days=${days}`);
export const readMoment = (id: string) => get<MomentPage>(`/moments/${encodeURIComponent(id)}`);
