import type { LonLat } from "@atlas/core";
import { distanceKm } from "../event.ts";

export interface NamedQuake {
  name: string;
  usgsId: string;
  usgsTitle: string;
  time: number;
  position: LonLat;
  magnitude: number;
}

export const NAMING = { seconds: 120, magnitude: 0.2, km: 100 };

const named = (name: string, usgsId: string, usgsTitle: string, iso: string, position: LonLat, magnitude: number): NamedQuake => ({ name, usgsId, usgsTitle, time: Date.parse(iso), position, magnitude });

export const NAMED_QUAKES: NamedQuake[] = [
  named("O terremoto de São Francisco", "official19060418131226300_12", "The 1906 San Francisco, California Earthquake", "1906-04-18T13:12:26.300Z", [-122.55, 37.75], 7.9),
  named("O terremoto do Alasca", "official19640328033616_30", "The 1964 Prince William Sound, Alaska Earthquake", "1964-03-28T03:36:16.000Z", [-147.339, 60.908], 9.2),
  named("O terremoto de Sumatra-Andamã", "official20041226005853450_30", "2004 Sumatra - Andaman Islands Earthquake", "2004-12-26T00:58:53.450Z", [95.982, 3.295], 9.1),
  named("O grande terremoto de Tōhoku", "official20110311054624120_30", "2011 Great Tohoku Earthquake, Japan", "2011-03-11T05:46:24.120Z", [142.373, 38.297], 9.1),
];

export function namedQuake(anchor: { time: number; position: LonLat; magnitude: number }): NamedQuake | null {
  return (
    NAMED_QUAKES.find(
      (quake) =>
        Math.abs(quake.time - anchor.time) <= NAMING.seconds * 1000 && Math.abs(quake.magnitude - anchor.magnitude) <= NAMING.magnitude + 1e-9 && distanceKm(quake.position, anchor.position) <= NAMING.km,
    ) ?? null
  );
}
