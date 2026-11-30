import type { SourceId } from "@atlas/domain";

export interface Endpoint {
  source: SourceId;
  name: string;
  everySeconds: number;
  url(now: number): string;
}

const HOUR = 3_600_000;
const instant = (time: number) => new Date(time).toISOString().slice(0, 19);
const usgs = (feed: string) => () => `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}.geojson`;
const emsc = (hours: number, limit: number) => (now: number) =>
  `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&orderby=time&limit=${limit}&start=${instant(now - hours * HOUR)}`;

export const ENDPOINTS: Endpoint[] = [
  { source: "usgs", name: "all_hour", everySeconds: 60, url: usgs("all_hour") },
  { source: "usgs", name: "all_day", everySeconds: 900, url: usgs("all_day") },
  { source: "emsc", name: "last_hour", everySeconds: 60, url: emsc(1, 1000) },
  { source: "emsc", name: "last_day", everySeconds: 900, url: emsc(24, 5000) },
];
