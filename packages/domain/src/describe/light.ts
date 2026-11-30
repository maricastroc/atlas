import { sunElevationAt, type LonLat } from "@atlas/core";

const MINUTE = 60_000;
const SUNSET = -0.833;

export interface LocalLight {
  elevation: number;
  state: "day" | "low" | "twilight" | "night";
  sunrise: number | null;
  sunset: number | null;
}

function crossing(position: LonLat, from: number, direction: 1 | -1, limitMinutes: number): number | null {
  let previous = sunElevationAt(position, from);
  for (let minute = 1; minute <= limitMinutes; minute++) {
    const time = from + direction * minute * MINUTE;
    const elevation = sunElevationAt(position, time);
    const rising = direction === 1 ? previous < SUNSET && elevation >= SUNSET : previous >= SUNSET && elevation < SUNSET;
    const setting = direction === 1 ? previous >= SUNSET && elevation < SUNSET : previous < SUNSET && elevation >= SUNSET;
    if (rising || setting) return minute;
    previous = elevation;
  }
  return null;
}

export function localLight(position: LonLat, time: number): LocalLight {
  const elevation = sunElevationAt(position, time);
  const state = elevation >= 6 ? "day" : elevation >= SUNSET ? "low" : elevation >= -18 ? "twilight" : "night";
  const next = crossing(position, time, 1, 120);
  const nextIsSunrise = next !== null && sunElevationAt(position, time + next * MINUTE) >= SUNSET;
  return {
    elevation,
    state,
    sunrise: next !== null && nextIsSunrise ? next : null,
    sunset: next !== null && !nextIsSunrise ? next : null,
  };
}

export function solarOffsetZone(lon: number): string {
  const offset = Math.round(lon / 15);
  return offset === 0 ? "Etc/GMT" : `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}`;
}
