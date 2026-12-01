import type { Moment, MomentDescription, MomentKind, MomentStage, SeismicEvent } from "@atlas/domain";

const ENGINE_URL = process.env.ENGINE_URL ?? "http://127.0.0.1:4310";
const KEY = process.env.ENGINE_SECRET ? { "x-atlas-key": process.env.ENGINE_SECRET } : undefined;

export interface MomentSummary {
  id: string;
  kind: MomentKind;
  stage: MomentStage;
  score: number;
  inFeed: boolean;
  time: number;
  magnitude: number;
  title: string;
  place: string;
  lede: string;
}

export interface MomentPage {
  moment: Moment;
  inFeed: boolean;
  description: MomentDescription;
  events: Pick<SeismicEvent, "id" | "time" | "position" | "depthKm" | "magnitude" | "sources">[];
}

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

export const listMoments = (days: number) => get<{ now: number; moments: MomentSummary[] }>(`/moments?days=${days}`);
export const readMoment = (id: string) => get<MomentPage>(`/moments/${encodeURIComponent(id)}`);
