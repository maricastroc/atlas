import type { SourceId } from "@atlas/domain";

export interface Endpoint {
  source: SourceId;
  name: string;
  everySeconds: number;
  url(now: number, lastSuccess: number | null): string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const instant = (time: number) => new Date(time).toISOString().slice(0, 19);
const usgs = (feed: string) => () => `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}.geojson`;
const emsc = (hours: number, limit: number) => (now: number) =>
  `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&orderby=time&limit=${limit}&start=${instant(now - hours * HOUR)}`;

export const REVISIONS = { everySeconds: 3600, firstLookBackHours: 3, overlapMinutes: 10, maxLookBackDays: 7, eventsFromDays: 60, minMagnitude: 2 };

export function revisionsSince(now: number, lastSuccess: number | null): number {
  const from = lastSuccess === null ? now - REVISIONS.firstLookBackHours * HOUR : lastSuccess - REVISIONS.overlapMinutes * 60_000;
  return Math.max(from, now - REVISIONS.maxLookBackDays * DAY);
}

const usgsRevisions = (now: number, lastSuccess: number | null) =>
  `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${instant(now - REVISIONS.eventsFromDays * DAY)}&updatedafter=${instant(revisionsSince(now, lastSuccess))}&minmagnitude=${REVISIONS.minMagnitude}&includedeleted=true&orderby=time&limit=20000`;

export const ENDPOINTS: Endpoint[] = [
  { source: "usgs", name: "all_hour", everySeconds: 60, url: usgs("all_hour") },
  { source: "usgs", name: "all_day", everySeconds: 900, url: usgs("all_day") },
  { source: "usgs", name: "updated", everySeconds: REVISIONS.everySeconds, url: usgsRevisions },
  { source: "emsc", name: "last_hour", everySeconds: 60, url: emsc(1, 1000) },
  { source: "emsc", name: "last_day", everySeconds: 900, url: emsc(24, 5000) },
];
