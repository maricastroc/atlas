import type { LonLat, Quake } from "@atlas/core";
import type { ArchivePoint, MomentPage, MomentSummary, NowResponse, ReplayPackage } from "@atlas/domain";

export type { ArchivePoint, LiveEvent, MomentPage, MomentSummary, NowResponse as NowData } from "@atlas/domain";

export const PLACE_RADIUS_KM = 300;

export interface PlaceResult {
  id: string;
  kind: "country" | "sea" | "city";
  name: string;
  detail: string | null;
  center: LonLat;
  radiusDegrees: number;
  count: number;
}

export interface RegionData {
  place: PlaceResult;
  ids: string[];
  recent: MomentSummary[];
  outline: number[][];
}

export type ArchiveMode =
  | { mode: "top" }
  | { mode: "year"; year: number }
  | { mode: "day"; month: number; day: number }
  | { mode: "place"; lon: number; lat: number; label: string }
  | { mode: "region"; place: PlaceResult; year: number | null };

async function read<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`/api/motor/${path}`, { cache: "no-store" });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export const readNow = (month: number, day: number) => read<NowResponse>(`now?month=${month}&day=${day}`);
export const readMoment = (id: string) => read<MomentPage>(`moments/${encodeURIComponent(id)}`);
export const readArchivePoints = (minMagnitude: number) => read<{ points: ArchivePoint[] }>(`archive/points?minmag=${minMagnitude}`);

export const readPlaces = (text: string) => read<{ places: PlaceResult[] }>(`places?q=${encodeURIComponent(text)}`);
export const readRegion = (id: string) => read<RegionData>(`places/${encodeURIComponent(id)}`);

export function readArchiveList(mode: ArchiveMode, minMagnitude: number) {
  const query = new URLSearchParams({ mode: mode.mode, minmag: String(minMagnitude), limit: "12" });
  if (mode.mode === "region") {
    query.set("place", mode.place.id);
    if (mode.year !== null) query.set("year", String(mode.year));
  }
  if (mode.mode === "year") query.set("year", String(mode.year));
  if (mode.mode === "day") {
    query.set("month", String(mode.month));
    query.set("day", String(mode.day));
  }
  if (mode.mode === "place") {
    query.set("lon", mode.lon.toFixed(3));
    query.set("lat", mode.lat.toFixed(3));
    query.set("radius", String(PLACE_RADIUS_KM));
  }
  return read<{ moments: MomentSummary[] }>(`archive/list?${query}`);
}

export type ServedReplay = ReplayPackage & { version: string };

export function readReplay(id: string) {
  return read<ServedReplay>(`moments/${encodeURIComponent(id)}/replay`);
}

export const NEARBY = { count: 3, minMagnitude: 4.5 };

export function readNearby(position: LonLat, before: number) {
  const query = new URLSearchParams({
    mode: "place",
    minmag: String(NEARBY.minMagnitude),
    limit: String(NEARBY.count + 1),
    lon: position[0].toFixed(3),
    lat: position[1].toFixed(3),
    radius: String(PLACE_RADIUS_KM),
    before: String(before),
  });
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
