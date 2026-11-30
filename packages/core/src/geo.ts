export const DEG = Math.PI / 180;
export const EARTH_RADIUS_KM = 6371.0088;
export const WGS84_EQUATORIAL_RADIUS_KM = 6378.137;

export type LonLat = [lon: number, lat: number];
export type Vec3 = [x: number, y: number, z: number];

export function wrapLongitude(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 && lon > 0 ? 180 : wrapped;
}

export function lonLatToUnit([lon, lat]: LonLat): Vec3 {
  const cosLat = Math.cos(lat * DEG);
  return [cosLat * Math.cos(lon * DEG), cosLat * Math.sin(lon * DEG), Math.sin(lat * DEG)];
}

export function unitToLonLat([x, y, z]: Vec3): LonLat {
  return [Math.atan2(y, x) / DEG, Math.atan2(z, Math.hypot(x, y)) / DEG];
}

export function angularDistance(a: LonLat, b: LonLat): number {
  const [x1, y1, z1] = lonLatToUnit(a);
  const [x2, y2, z2] = lonLatToUnit(b);
  const cross = Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2);
  return Math.atan2(cross, x1 * x2 + y1 * y2 + z1 * z2) / DEG;
}

export function destination([lon, lat]: LonLat, bearingDeg: number, distanceDeg: number): LonLat {
  const phi1 = lat * DEG;
  const lambda1 = lon * DEG;
  const theta = bearingDeg * DEG;
  const delta = distanceDeg * DEG;
  const sinPhi2 = Math.sin(phi1) * Math.cos(delta) + Math.cos(phi1) * Math.sin(delta) * Math.cos(theta);
  const phi2 = Math.asin(Math.min(1, Math.max(-1, sinPhi2)));
  const lambda2 =
    lambda1 +
    Math.atan2(
      Math.sin(theta) * Math.sin(delta) * Math.cos(phi1),
      Math.cos(delta) - Math.sin(phi1) * Math.sin(phi2),
    );
  return [wrapLongitude(lambda2 / DEG), phi2 / DEG];
}
