import { angularDistance, DEG, EARTH_RADIUS_KM, type LonLat } from "@atlas/core";
import type { ReviewStatus, SourceId } from "./basis.ts";
import { observationKey, type QuakeObservation } from "./observation.ts";

export interface SeismicEvent {
  id: string;
  time: number;
  position: LonLat;
  depthKm: number | null;
  magnitude: number;
  magnitudeType: string | null;
  place: string | null;
  review: ReviewStatus;
  sources: SourceId[];
  members: string[];
  feltReports: number | null;
  tsunamiFlag: boolean | null;
}

export const FUSION = { seconds: 60, km: 100, magnitude: 0.5 };

export const distanceKm = (a: LonLat, b: LonLat) => angularDistance(a, b) * DEG * EARTH_RADIUS_KM;

function single(observation: QuakeObservation): SeismicEvent {
  const key = observationKey(observation);
  return {
    id: key,
    time: observation.time,
    position: observation.position,
    depthKm: observation.depthKm,
    magnitude: observation.magnitude,
    magnitudeType: observation.magnitudeType,
    place: observation.place,
    review: observation.review,
    sources: [observation.source],
    members: [key],
    feltReports: observation.feltReports,
    tsunamiFlag: observation.tsunamiFlag,
  };
}

export function fuseObservations(observations: readonly QuakeObservation[]): SeismicEvent[] {
  const quakes = observations.filter((observation) => observation.earthquake);
  const usgs = quakes.filter((observation) => observation.source === "usgs").sort((a, b) => a.time - b.time || (a.sourceId < b.sourceId ? -1 : 1));
  const emsc = quakes.filter((observation) => observation.source === "emsc").sort((a, b) => a.time - b.time || (a.sourceId < b.sourceId ? -1 : 1));
  const taken = new Set<number>();
  const events: SeismicEvent[] = [];
  let start = 0;
  for (const primary of usgs) {
    while (start < emsc.length && emsc[start]!.time < primary.time - FUSION.seconds * 1000) start++;
    let best = -1;
    let bestCost = Infinity;
    for (let j = start; j < emsc.length && emsc[j]!.time <= primary.time + FUSION.seconds * 1000; j++) {
      if (taken.has(j)) continue;
      const other = emsc[j]!;
      if (Math.abs(other.magnitude - primary.magnitude) > FUSION.magnitude) continue;
      const km = distanceKm(primary.position, other.position);
      if (km > FUSION.km) continue;
      const cost = Math.abs(other.time - primary.time) / (FUSION.seconds * 1000) + km / FUSION.km;
      if (cost < bestCost) {
        bestCost = cost;
        best = j;
      }
    }
    const event = single(primary);
    if (best >= 0) {
      taken.add(best);
      event.sources = ["usgs", "emsc"];
      event.members = [event.id, observationKey(emsc[best]!)];
    }
    events.push(event);
  }
  emsc.forEach((observation, j) => {
    if (!taken.has(j)) events.push(single(observation));
  });
  return events.sort((a, b) => a.time - b.time || (a.id < b.id ? -1 : 1));
}

export const confirmed = (event: SeismicEvent) => event.review === "reviewed" || event.sources.length > 1;
