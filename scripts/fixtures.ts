import { existsSync } from "node:fs";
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
  describe: (body: Buffer) => string;
};

const blackMarble = (width: number) =>
  `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_Black_Marble&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=${width}&HEIGHT=${width / 2}&FORMAT=image/jpeg&TIME=2016-01-01`;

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
];

const only = [...args].find((a) => a.startsWith("--only="))?.slice(7);
const refresh = args.has("--refresh-usgs");

for (const job of jobs) {
  if (only && !job.name.startsWith(only)) continue;
  const target = join(root, job.path);
  if (existsSync(target) && !(job.refreshable && refresh)) {
    console.log(`skip ${job.name}: ${job.describe(await readFile(target))}`);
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
  await writeFile(target, body);
  console.log(`saved ${job.name}: ${job.describe(body)}`);
}
