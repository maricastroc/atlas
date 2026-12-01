import type { LonLat } from "@atlas/core";
import type { ReviewStatus, SourceId } from "./basis.ts";

export type MomentKind = "notable" | "sequence" | "swarm";

export type MomentStage = "candidate" | "confirmed" | "ongoing" | "closed" | "revised" | "retired";

export type MomentReason = "strong" | "rare" | "exposed" | "significant" | "sequence" | "swarm";

export interface ScoreFactors {
  intensity: number;
  localRarity: number;
  exposure: number;
  confidence: number;
}

export interface Signal {
  reason: MomentReason;
  eventId: string;
  evidence: Record<string, number>;
}

export interface MomentAnchor {
  eventId: string;
  time: number;
  position: LonLat;
  depthKm: number | null;
  magnitude: number;
  place: string | null;
  sources: SourceId[];
  review: ReviewStatus;
}

export interface Moment {
  id: string;
  kind: MomentKind;
  stage: MomentStage;
  reasons: MomentReason[];
  score: number;
  factors: ScoreFactors;
  anchor: MomentAnchor;
  openedAt: number;
  updatedAt: number;
  eventCount: number;
  observationKeys: string[];
  evidence: Record<string, number>;
  revision: number;
  replacedBy?: string | null;
}
