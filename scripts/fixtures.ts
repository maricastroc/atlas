import { existsSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const userAgent = "atlas-prototype/0.0 (fixture download)";
const args = new Set(process.argv.slice(2));

type Job = {
  name: string;
  path: string;
  url: string;
  refreshable: boolean;
  gzip?: boolean;
  describe: (body: Buffer) => string;
};

const usgsQuery = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time-asc";
const emscQuery = "https://www.seismicportal.eu/fdsnws/event/1/query?format=json&orderby=time-asc&limit=20000";
const featureCount = (body: Buffer) => `${JSON.parse(body.toString("utf8")).features.length} events`;
const referenceCase = (name: string, usgs: string, emsc: string): Job[] => [
  { name: `case-${name}-usgs`, path: `fixtures/cases/${name}-usgs.geojson.gz`, url: `${usgsQuery}&${usgs}`, refreshable: false, gzip: true, describe: featureCount },
  { name: `case-${name}-emsc`, path: `fixtures/cases/${name}-emsc.json.gz`, url: `${emscQuery}&${emsc}`, refreshable: false, gzip: true, describe: featureCount },
];

const blackMarble = (width: number) =>
  `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_Black_Marble&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=${width}&HEIGHT=${width / 2}&FORMAT=image/jpeg&TIME=2016-01-01`;

const kennett = "https://raw.githubusercontent.com/obspy/obspy/9c581a46f7c99bf0114be252e680fc3dfd887098/obspy/taup/tests/data/TauP_test_data";
const travelTable = (phase: "P" | "S", range: "shallow" | "deep"): Job => ({
  name: `ak135-${phase.toLowerCase()}-${range}`,
  path: `fixtures/ak135/${phase}-${range}.txt`,
  url: `${kennett}/ak135_${phase}_${range}.txt`,
  refreshable: false,
  describe: (body) => `${body.toString("utf8").trim().split("\n").length - 1} distances`,
});

const ogFont = (name: string, url: string): Job => ({
  name: `og-font-${name}`,
  path: `apps/web/src/identity/fonts/og/${name}.ttf`,
  url,
  refreshable: false,
  describe: (body) => `${(body.length / 1024).toFixed(0)} KB`,
});

const jobs: Job[] = [
  {
    name: "iss",
    path: "fixtures/celestrak/iss-25544.omm.json",
    url: "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=JSON",
    refreshable: false,
    describe: (body) => {
      const [omm] = JSON.parse(body.toString("utf8"));
      return `${omm.OBJECT_NAME} epoch ${omm.EPOCH}`;
    },
  },
  {
    name: "usgs",
    path: "fixtures/usgs/all_day.geojson",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
    refreshable: true,
    describe: (body) => {
      const data = JSON.parse(body.toString("utf8"));
      return `${data.metadata.count} events, generated ${new Date(data.metadata.generated).toISOString()}`;
    },
  },
  {
    name: "blackmarble-8192",
    path: "fixtures/imagery/black-marble-2016-8192.jpg",
    url: blackMarble(8192),
    refreshable: false,
    describe: (body) => `${(body.length / 1e6).toFixed(1)} MB`,
  },
  {
    name: "blackmarble-4096",
    path: "fixtures/imagery/black-marble-2016-4096.jpg",
    url: blackMarble(4096),
    refreshable: false,
    describe: (body) => `${(body.length / 1e6).toFixed(1)} MB`,
  },
  {
    name: "stations",
    path: "fixtures/earthscope/stations-2024-01-01.txt",
    url: "https://service.earthscope.org/fdsnws/station/1/query?network=IU,II,IC,G&level=station&format=text&starttime=2024-01-01T00:00:00&endtime=2024-01-02T00:00:00",
    refreshable: false,
    describe: (body) => `${body.toString("utf8").trim().split("\n").length - 1} stations`,
  },
  {
    name: "emsc",
    path: "fixtures/emsc/day-2026-11-29.json",
    url: "https://www.seismicportal.eu/fdsnws/event/1/query?start=2026-11-28T17:14:00&end=2026-11-29T17:15:00&format=json&limit=5000",
    refreshable: false,
    describe: (body) => `${JSON.parse(body.toString("utf8")).features.length} events`,
  },
  ...referenceCase("turkey-2023", "starttime=2023-02-05&endtime=2023-02-13&minlatitude=35.5&maxlatitude=39.8&minlongitude=35&maxlongitude=41&minmagnitude=4", "start=2023-02-05&end=2023-02-13&minlat=35.5&maxlat=39.8&minlon=35&maxlon=41&minmag=4"),
  ...referenceCase("reykjanes-2023", "starttime=2023-11-07&endtime=2023-11-14&minlatitude=63.4&maxlatitude=64.3&minlongitude=-23.5&maxlongitude=-21.3&minmagnitude=2.5", "start=2023-11-07&end=2023-11-14&minlat=63.4&maxlat=64.3&minlon=-23.5&maxlon=-21.3&minmag=3"),
  ...referenceCase("santorini-2025", "starttime=2025-01-27&endtime=2025-02-14&minlatitude=36.0&maxlatitude=37.2&minlongitude=25.0&maxlongitude=26.4&minmagnitude=2.5", "start=2025-01-27&end=2025-02-14&minlat=36.0&maxlat=37.2&minlon=25.0&maxlon=26.4&minmag=3.5"),
  ...referenceCase("kamchatka-2025", "starttime=2025-07-15&endtime=2025-08-03&minlatitude=47&maxlatitude=57&minlongitude=154&maxlongitude=167&minmagnitude=4.5", "start=2025-07-15&end=2025-08-03&minlat=47&maxlat=57&minlon=154&maxlon=167&minmag=4.5"),
  ...referenceCase("bahia-2020", "starttime=2020-08-28&endtime=2020-09-03&minlatitude=-16&maxlatitude=-10&minlongitude=-43&maxlongitude=-36&minmagnitude=2", "start=2020-08-28&end=2020-09-03&minlat=-16&maxlat=-10&minlon=-43&maxlon=-36&minmag=2"),
  {
    name: "month-usgs",
    path: "fixtures/month/usgs-2026-11-30.geojson.gz",
    url: "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time-asc&starttime=2026-10-31T12:00:00&endtime=2026-11-30T12:00:00",
    refreshable: false,
    gzip: true,
    describe: featureCount,
  },
  {
    name: "month-emsc",
    path: "fixtures/month/emsc-2026-11-30.json.gz",
    url: `${emscQuery}&start=2026-10-31T12:00:00&end=2026-11-30T12:00:00`,
    refreshable: false,
    gzip: true,
    describe: featureCount,
  },
  travelTable("P", "shallow"),
  travelTable("P", "deep"),
  travelTable("S", "shallow"),
  travelTable("S", "deep"),
  ogFont("newsreader-regular", "https://fonts.gstatic.com/s/newsreader/v26/cY9qfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBCzBDXXD9JVF438weI_ADA.ttf"),
  ogFont("newsreader-italic", "https://fonts.gstatic.com/s/newsreader/v26/cY9kfjOCX1hbuyalUrK439vogqC9yFZCYg7oRZaLP4obnf7fTXglsMwoT-ZA.ttf"),
  ogFont("archivo-narrow-600", "https://fonts.gstatic.com/s/archivonarrow/v35/tss5ApVBdCYD5Q7hcxTE1ArZ0Zz8oY2KRmwvKhhv8laKpA.ttf"),
  ogFont("fragment-mono", "https://fonts.gstatic.com/s/fragmentmono/v6/4iCr6K5wfMRRjxp0DA6-2CLnN4Q.ttf"),
];

const only = [...args].find((a) => a.startsWith("--only="))?.slice(7);
const refresh = args.has("--refresh-usgs");

for (const job of jobs) {
  if (only && !job.name.startsWith(only)) continue;
  const target = join(root, job.path);
  if (existsSync(target) && !(job.refreshable && refresh)) {
    const saved = await readFile(target);
    console.log(`skip ${job.name}: ${job.describe(job.gzip ? gunzipSync(saved) : saved)}`);
    continue;
  }
  const response = await fetch(job.url, {
    headers: { "user-agent": userAgent, "accept-encoding": "gzip, br" },
  });
  if (response.status !== 200) {
    console.error(`stop ${job.name}: HTTP ${response.status}. Not retrying.`);
    process.exit(1);
  }
  const body = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, job.gzip ? gzipSync(body, { level: 9 }) : body);
  console.log(`saved ${job.name}: ${job.describe(body)}`);
}
