import { angularDistance, DEG, EARTH_RADIUS_KM, type CameraPose, type LonLat } from "@atlas/core";
import { MARK_LIFT_M } from "../engines/types.ts";
import { PLACE_RADIUS_KM, type ArchiveMode, type ArchivePoint, type MomentSummary } from "./data.ts";

const HALF_FOV = Math.tan((36.87 / 2) * DEG);

export function rangeForDiameter(diameterPx: number, viewportHeight: number): number {
  const angle = Math.atan((diameterPx / viewportHeight) * HALF_FOV);
  return EARTH_RADIUS_KM / Math.sin(angle) - EARTH_RADIUS_KM;
}

export function archivePose(center: LonLat, rangeKm = 21000): CameraPose {
  return { lon: center[0], lat: Math.max(-30, Math.min(40, center[1])), rangeKm, heading: 0, tilt: 0 };
}

export function listCenter(items: MomentSummary[]): LonLat {
  const first = items[0]!.position;
  let best: LonLat = first;
  let bestScore = -1;
  for (let lon = -180; lon < 180; lon += 5) {
    for (let lat = -30; lat <= 45; lat += 5) {
      let score = (0.01 * (180 - angularDistance([lon, lat], first))) / 180;
      items.forEach((item, rank) => {
        if (angularDistance([lon, lat], item.position) <= 60) score += 1 / (1 + rank * 0.25);
      });
      if (score > bestScore) {
        bestScore = score;
        best = [lon, lat];
      }
    }
  }
  return best;
}

export function inMode(mode: ArchiveMode, point: ArchivePoint, members?: ReadonlySet<string>): boolean {
  if (mode.mode === "top") return true;
  const date = new Date(point.time);
  if (mode.mode === "region") return (members?.has(point.id) ?? false) && (mode.year === null || date.getUTCFullYear() === mode.year);
  if (mode.mode === "year") return date.getUTCFullYear() === mode.year;
  if (mode.mode === "day") return date.getUTCMonth() + 1 === mode.month && date.getUTCDate() === mode.day;
  return angularDistance([mode.lon, mode.lat], [point.lon, point.lat]) * DEG * EARTH_RADIUS_KM <= PLACE_RADIUS_KM;
}

export function regionPose(place: { center: LonLat; radiusDegrees: number }, fit = 0.6, maxRangeKm = 21000): CameraPose {
  const r = Math.min(80, Math.max(2.5, place.radiusDegrees)) * DEG;
  const range = (EARTH_RADIUS_KM * Math.sin(r)) / (fit * HALF_FOV) - EARTH_RADIUS_KM * (1 - Math.cos(r));
  return { lon: place.center[0], lat: place.center[1], rangeKm: Math.min(maxRangeKm, Math.max(1600, range)), heading: 0, tilt: 0 };
}

export function archiveBuffer(points: ArchivePoint[], mode: ArchiveMode, scale = 1, members?: ReadonlySet<string>) {
  const shown = points.filter((point) => inMode(mode, point, members)).sort((a, b) => b.magnitude - a.magnitude);
  const positions = new Float32Array(shown.length * 3);
  const radii = new Float32Array(shown.length);
  const weights = new Float32Array(shown.length);
  shown.forEach((point, i) => {
    const above = Math.max(0, point.magnitude - 6.5);
    positions[i * 3] = point.lon;
    positions[i * 3 + 1] = point.lat;
    positions[i * 3 + 2] = MARK_LIFT_M;
    radii[i] = (2.2 + 3 * above ** 1.5) * scale;
    const weight = Math.min(1, above / 2.5);
    weights[i] = scale < 1 ? 0.25 + 0.6 * weight : weight;
  });
  return { positions, radii, weights, outline: scale < 1 ? 2 : 3 };
}
