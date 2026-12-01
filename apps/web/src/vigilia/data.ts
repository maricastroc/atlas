import type { LonLat, Quake } from "@atlas/core";
import type { Moment, MomentDescription, MomentKind, MomentStage } from "@atlas/domain";

export interface MomentSummary {
  id: string;
  kind: MomentKind;
  stage: MomentStage;
  score: number;
  inFeed: boolean;
  archive: boolean;
  time: number;
  position: LonLat;
  magnitude: number;
  title: string;
  place: string;
  lede: string;
  timeZone?: string;
}

export interface LiveEvent {
  id: string;
  time: number;
  position: LonLat;
  depthKm: number | null;
  magnitude: number;
  place: string | null;
}

export interface NowData {
  now: number;
  events: LiveEvent[];
  moments: MomentSummary[];
  onThisDay: MomentSummary | null;
}

export interface MomentPage {
  moment: Moment;
  inFeed: boolean;
  archive: boolean;
  description: MomentDescription;
  events: { id: string; time: number; position: LonLat; depthKm: number | null; magnitude: number }[];
  replaced?: string;
}

export interface ArchivePoint {
  id: string;
  kind: MomentKind;
  time: number;
  lon: number;
  lat: number;
  magnitude: number;
  score: number;
}

export type ArchiveMode = { mode: "top" } | { mode: "year"; year: number } | { mode: "day"; month: number; day: number } | { mode: "place"; lon: number; lat: number; label: string };

async function read<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`/api/motor/${path}`, { cache: "no-store" });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export const readNow = (month: number, day: number) => read<NowData>(`now?month=${month}&day=${day}`);
export const readMoment = (id: string) => read<MomentPage>(`moments/${encodeURIComponent(id)}`);
export const readArchivePoints = (minMagnitude: number) => read<{ points: ArchivePoint[] }>(`archive/points?minmag=${minMagnitude}`);

export function readArchiveList(mode: ArchiveMode, minMagnitude: number, kind: MomentKind | null) {
  const query = new URLSearchParams({ mode: mode.mode, minmag: String(minMagnitude), limit: "12" });
  if (kind) query.set("kind", kind);
  if (mode.mode === "year") query.set("year", String(mode.year));
  if (mode.mode === "day") {
    query.set("month", String(mode.month));
    query.set("day", String(mode.day));
  }
  if (mode.mode === "place") {
    query.set("lon", mode.lon.toFixed(3));
    query.set("lat", mode.lat.toFixed(3));
  }
  return read<{ moments: MomentSummary[] }>(`archive/list?${query}`);
}

export const toQuake = (event: { id: string; time: number; position: LonLat; depthKm: number | null; magnitude: number }, place: string | null = null): Quake => ({
  id: event.id,
  time: event.time,
  updated: event.time,
  position: event.position,
  depthKm: event.depthKm ?? 0,
  magnitude: event.magnitude,
  magnitudeType: "",
  place: place ?? "",
  status: "reviewed",
  url: "",
});
