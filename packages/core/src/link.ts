import type { CameraPose } from "./camera.ts";

export interface SceneLink {
  moment: string;
  instant: number | null;
  camera: CameraPose | null;
}

export const LINK_PARAMS = { moment: "momento", instant: "instante", camera: "camera" };

const finite = (values: number[]) => values.every(Number.isFinite);

export function writeSceneLink(base: string, link: SceneLink): string {
  const url = new URL(base);
  url.searchParams.delete(LINK_PARAMS.instant);
  url.searchParams.delete(LINK_PARAMS.camera);
  url.searchParams.set(LINK_PARAMS.moment, link.moment);
  if (link.instant !== null) url.searchParams.set(LINK_PARAMS.instant, String(Math.round(link.instant)));
  if (link.camera) {
    const { lon, lat, rangeKm, heading, tilt } = link.camera;
    url.searchParams.set(LINK_PARAMS.camera, [lon.toFixed(2), lat.toFixed(2), Math.round(rangeKm), Math.round(heading), Math.round(tilt)].join(","));
  }
  return url.toString();
}

export function readSceneLink(search: string): SceneLink | null {
  const query = new URLSearchParams(search);
  const moment = query.get(LINK_PARAMS.moment);
  if (!moment) return null;
  const rawInstant = query.get(LINK_PARAMS.instant);
  const instant = rawInstant === null || rawInstant.trim() === "" ? null : Number(rawInstant);
  const parts = query.get(LINK_PARAMS.camera)?.split(",").map(Number) ?? [];
  const camera =
    parts.length === 5 && finite(parts) && Math.abs(parts[1]!) <= 90 && parts[2]! > 0
      ? { lon: parts[0]!, lat: parts[1]!, rangeKm: parts[2]!, heading: parts[3]!, tilt: Math.min(Math.max(parts[4]!, 0), 85) }
      : null;
  return { moment, instant: instant !== null && Number.isFinite(instant) ? instant : null, camera };
}
