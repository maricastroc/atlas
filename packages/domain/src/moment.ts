export type MomentKind = "notable" | "sequence" | "swarm";

export type MomentStage = "candidate" | "confirmed" | "ongoing" | "closed" | "revised";

export interface ScoreFactors {
  intensity: number;
  localRarity: number;
  exposure: number;
  confidence: number;
}

export interface Signal {
  kind: MomentKind;
  detectedAt: number;
  anchorKey: string;
  observationKeys: string[];
  factors: ScoreFactors;
  evidence: Record<string, number>;
}

export interface Moment {
  id: string;
  kind: MomentKind;
  stage: MomentStage;
  openedAt: number;
  updatedAt: number;
  revision: number;
  anchorKey: string;
  observationKeys: string[];
  factors: ScoreFactors;
  evidence: Record<string, number>;
}
