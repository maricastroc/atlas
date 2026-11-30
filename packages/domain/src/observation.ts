import type { LonLat } from "@atlas/core";
import type { ObservedProvenance, ReviewStatus, SourceId } from "./basis.ts";

export interface QuakeObservation {
  source: SourceId;
  sourceId: string;
  time: number;
  position: LonLat;
  depthKm: number | null;
  magnitude: number;
  magnitudeType: string | null;
  eventType: string;
  earthquake: boolean;
  place: string | null;
  agency: string | null;
  review: ReviewStatus;
  sourceUpdatedAt: number;
  url: string | null;
  feltReports: number | null;
  tsunamiFlag: boolean | null;
  alertLevel: string | null;
  significance: number | null;
  associatedIds: string[];
}

export interface NormalizedBatch {
  source: SourceId;
  generatedAt: number | null;
  observations: QuakeObservation[];
  skipped: number;
}

export const observationKey = (observation: Pick<QuakeObservation, "source" | "sourceId">) => `${observation.source}:${observation.sourceId}`;

export function observationProvenance(observation: QuakeObservation, retrievedAt: number): ObservedProvenance {
  return { basis: "observed", source: observation.source, review: observation.review, sourceUpdatedAt: observation.sourceUpdatedAt, retrievedAt };
}

export const validPosition = (lon: number | null, lat: number | null): boolean => lon !== null && lat !== null && lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90;
