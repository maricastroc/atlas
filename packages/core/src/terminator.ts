import { destination, type LonLat } from "./geo.ts";

export function solarElevationRing(subsolar: LonLat, elevationDeg = 0, steps = 360): LonLat[] {
  const radius = 90 - elevationDeg;
  const ring: LonLat[] = [];
  for (let i = 0; i <= steps; i++) {
    ring.push(destination(subsolar, (360 * i) / steps, radius));
  }
  return ring;
}

export function antisolarPoint([lon, lat]: LonLat): LonLat {
  return [lon > 0 ? lon - 180 : lon + 180, -lat];
}
