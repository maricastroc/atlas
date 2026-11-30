import type { CameraPose } from "@atlas/core";
import type { Map as MapLibreMap } from "maplibre-gl";

export const MAPLIBRE_EARTH_RADIUS_KM = 6371.0088;

function distanceFactor(map: MapLibreMap): number {
  const fov = (map.getVerticalFieldOfView() * Math.PI) / 180;
  return 0.5 / Math.tan(fov / 2);
}

export function zoomForRange(map: MapLibreMap, rangeKm: number, lat: number): number {
  const height = map.getCanvas().clientHeight || 1;
  const globeRadiusPx = (distanceFactor(map) * height * MAPLIBRE_EARTH_RADIUS_KM) / rangeKm;
  const worldSize = 2 * Math.PI * globeRadiusPx * Math.cos((lat * Math.PI) / 180);
  return Math.log2(worldSize / 512);
}

export function rangeForZoom(map: MapLibreMap, zoom: number, lat: number): number {
  const height = map.getCanvas().clientHeight || 1;
  const worldSize = 512 * Math.pow(2, zoom);
  const globeRadiusPx = worldSize / (2 * Math.PI * Math.cos((lat * Math.PI) / 180));
  return (distanceFactor(map) * height * MAPLIBRE_EARTH_RADIUS_KM) / globeRadiusPx;
}

export function poseToCamera(map: MapLibreMap, pose: CameraPose) {
  return {
    center: [pose.lon, pose.lat] as [number, number],
    zoom: zoomForRange(map, pose.rangeKm, pose.lat),
    bearing: pose.heading,
    pitch: pose.tilt,
  };
}

export function cameraToPose(map: MapLibreMap): CameraPose {
  const center = map.getCenter();
  return {
    lon: center.lng,
    lat: center.lat,
    rangeKm: rangeForZoom(map, map.getZoom(), center.lat),
    heading: map.getBearing(),
    tilt: map.getPitch(),
  };
}

export function lightPositionForSun([sunLon, sunLat]: [number, number]): [number, number, number] {
  const lon = (sunLon * Math.PI) / 180;
  const lat = (sunLat * Math.PI) / 180;
  const target = [-Math.sin(lon) * Math.cos(lat), -Math.sin(lat), -Math.cos(lon) * Math.cos(lat)] as const;
  const polar = Math.acos(Math.max(-1, Math.min(1, target[2])));
  const azimuthal = (Math.atan2(target[1], target[0]) * 180) / Math.PI - 90;
  return [1.5, azimuthal, (polar * 180) / Math.PI];
}
