export type Basis = "observed" | "calculated" | "approximate";

export type Timing = "live" | "archive" | "forecast";

export type SourceId = "usgs" | "emsc";

export type ReviewStatus = "preliminary" | "reviewed";

export interface Source {
  id: SourceId;
  name: string;
  attribution: string;
  license: string;
  url: string;
}

export const SOURCES: Record<SourceId, Source> = {
  usgs: {
    id: "usgs",
    name: "USGS Earthquake Hazards Program",
    attribution: "U.S. Geological Survey",
    license: "Public domain",
    url: "https://earthquake.usgs.gov",
  },
  emsc: {
    id: "emsc",
    name: "EMSC SeismicPortal",
    attribution: "European-Mediterranean Seismological Centre",
    license: "CC BY 4.0",
    url: "https://www.seismicportal.eu",
  },
};

export interface ObservedProvenance {
  basis: "observed";
  source: SourceId;
  review: ReviewStatus;
  sourceUpdatedAt: number;
  retrievedAt: number;
}

export interface CalculatedProvenance {
  basis: "calculated";
  method: string;
  inputs: string[];
  precision: string;
}

export interface ApproximateProvenance {
  basis: "approximate";
  model: string;
  limits: string;
}

export type Provenance = ObservedProvenance | CalculatedProvenance | ApproximateProvenance;
