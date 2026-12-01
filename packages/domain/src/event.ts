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
  significance?: number | null;
  alertLevel?: string | null;
}

export const FUSION = { seconds: 60, km: 100, magnitude: 0.5, closeSeconds: 10, closeKm: 40, closeMagnitude: 1 };

export function supersededUsgs(observations: readonly QuakeObservation[]): Set<string> {
  const byId = new Map(observations.filter((observation) => observation.source === "usgs").map((observation) => [observation.sourceId, observation]));
  const superseded = new Set<string>();
  for (const preferred of byId.values()) {
    for (const other of preferred.associatedIds) {
      const older = byId.get(other);
      if (!older || older === preferred) continue;
      const newer = preferred.sourceUpdatedAt > older.sourceUpdatedAt || (preferred.sourceUpdatedAt === older.sourceUpdatedAt && preferred.sourceId < older.sourceId);
      if (newer) superseded.add(older.sourceId);
    }
  }
  return superseded;
}

const magnitudeTolerance = (seconds: number, km: number) => (seconds <= FUSION.closeSeconds && km <= FUSION.closeKm ? FUSION.closeMagnitude : FUSION.magnitude);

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
    significance: observation.significance,
    alertLevel: observation.alertLevel,
  };
}

const preferred = (a: QuakeObservation, b: QuakeObservation) =>
  (a.agency === "us") !== (b.agency === "us")
    ? a.agency === "us"
    : (a.review === "reviewed") !== (b.review === "reviewed")
      ? a.review === "reviewed"
      : a.sourceUpdatedAt !== b.sourceUpdatedAt
        ? a.sourceUpdatedAt > b.sourceUpdatedAt
        : a.sourceId < b.sourceId;

function networkDuplicates(usgs: readonly QuakeObservation[]): Map<QuakeObservation, QuakeObservation[]> {
  const absorbed = new Map<QuakeObservation, QuakeObservation[]>();
  const gone = new Set<QuakeObservation>();
  for (let i = 0; i < usgs.length; i++) {
    for (let j = i + 1; j < usgs.length && usgs[j]!.time - usgs[i]!.time <= FUSION.closeSeconds * 1000; j++) {
      const a = usgs[i]!;
      const b = usgs[j]!;
      if (gone.has(a) || gone.has(b) || !a.agency || !b.agency || a.agency === b.agency) continue;
      if (distanceKm(a.position, b.position) > FUSION.closeKm || Math.abs(a.magnitude - b.magnitude) > FUSION.closeMagnitude) continue;
      const [keep, drop] = preferred(a, b) ? [a, b] : [b, a];
      gone.add(drop);
      absorbed.set(keep, [...(absorbed.get(keep) ?? []), drop, ...(absorbed.get(drop) ?? [])]);
      absorbed.delete(drop);
    }
  }
  for (const observation of gone) absorbed.set(observation, []);
  return absorbed;
}

export function fuseObservations(observations: readonly QuakeObservation[]): SeismicEvent[] {
  const superseded = supersededUsgs(observations);
  const quakes = observations.filter((observation) => observation.earthquake && !(observation.source === "usgs" && superseded.has(observation.sourceId)));
  const sortedUsgs = quakes.filter((observation) => observation.source === "usgs").sort((a, b) => a.time - b.time || (a.sourceId < b.sourceId ? -1 : 1));
  const duplicates = networkDuplicates(sortedUsgs);
  const usgs = sortedUsgs.filter((observation) => duplicates.get(observation)?.length !== 0);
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
      const km = distanceKm(primary.position, other.position);
      if (km > FUSION.km) continue;
      if (Math.abs(other.magnitude - primary.magnitude) > magnitudeTolerance(Math.abs(other.time - primary.time) / 1000, km)) continue;
      const cost = Math.abs(other.time - primary.time) / (FUSION.seconds * 1000) + km / FUSION.km;
      if (cost < bestCost) {
        bestCost = cost;
        best = j;
      }
    }
    const event = single(primary);
    event.members = [event.id, ...(duplicates.get(primary) ?? []).map(observationKey)];
    if (best >= 0) {
      taken.add(best);
      event.sources = ["usgs", "emsc"];
      event.members.push(observationKey(emsc[best]!));
    }
    events.push(event);
  }
  emsc.forEach((observation, j) => {
    if (!taken.has(j)) events.push(single(observation));
  });
  return events.sort((a, b) => a.time - b.time || (a.id < b.id ? -1 : 1));
}

export const confirmed = (event: SeismicEvent) => event.review === "reviewed" || event.sources.length > 1;
