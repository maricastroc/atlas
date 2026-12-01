import type { LonLat } from "@atlas/core";
import type { MomentDescription } from "./describe/describe.ts";
import type { SeismicEvent } from "./event.ts";
import type { Moment, MomentKind, MomentStage } from "./moment.ts";

export interface MomentSummary {
  id: string;
  kind: MomentKind;
  stage: MomentStage;
  score: number;
  inFeed: boolean;
  archive: boolean;
  time: number;
  position: LonLat;
  magnitude: number;
  title: string;
  place: string;
  country: string | null;
  lede: string;
  timeZone: string;
}

export type PageEvent = Pick<SeismicEvent, "id" | "time" | "position" | "depthKm" | "magnitude" | "sources">;

export interface MomentPage {
  moment: Moment;
  inFeed: boolean;
  archive: boolean;
  description: MomentDescription;
  events: PageEvent[];
  replaced?: string;
}

export type LiveEvent = Pick<SeismicEvent, "id" | "time" | "position" | "depthKm" | "magnitude" | "place">;

export interface NowDay {
  from: number;
  to: number;
  minMagnitude: number;
  count: number;
  strong: number;
  strongMagnitude: number;
  largest: { magnitude: number; time: number; position: LonLat; where: string } | null;
}

export interface NowResponse {
  now: number;
  events: LiveEvent[];
  moments: MomentSummary[];
  onThisDay: MomentSummary | null;
  day: NowDay;
  collectedAt: number | null;
}

export interface MomentList {
  now: number;
  moments: MomentSummary[];
}

export interface ArchivePoint {
  id: string;
  kind: MomentKind;
  time: number;
  lon: number;
  lat: number;
  magnitude: number;
  score: number;
}
