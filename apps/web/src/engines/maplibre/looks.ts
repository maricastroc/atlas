import type { RGB } from "../palette";

export interface Look {
  id: string;
  page: string;
  land: string;
  ocean: string;
  relief: { opacity: number; saturation: number; contrast: number; brightnessMin: number; brightnessMax: number };
  coast: { color: string; opacity: number; width: number };
  borders: { color: string; opacity: number; dash: boolean } | null;
  graticule: { color: string; opacity: number } | null;
  labels: boolean;
  atmosphere: number;
  full?: boolean;
  day?: { layer: string; opacity: number; saturation: number; contrast: number; brightnessMin: number; brightnessMax: number; hue: number; tint: number } | null;
  air?: { heightKm: number; scaleKm: number; strength: number; haze: number; day: RGB; dusk: RGB; glow: number; glowColor: RGB } | null;
  night: {
    color: RGB;
    maxDarkness: number;
    bands: boolean;
    lightsColor: RGB;
    lightsGain: number;
    golden: number;
    warm?: RGB;
    cool?: RGB;
    bloom?: number;
    core?: number;
    fullNight?: number;
  };
  wave?: RGB;
  quake: RGB;
  orbit: RGB;
  station: RGB;
  archive: RGB;
}

export const vigilia: Look = {
  id: "vigilia",
  full: true,
  page: "#01030a",
  land: "#0b1622",
  ocean: "#04122a",
  relief: { opacity: 0, saturation: -1, contrast: 0.4, brightnessMin: 0.4, brightnessMax: 1 },
  day: { layer: "BlueMarble_ShadedRelief_Bathymetry", opacity: 1, saturation: -0.24, contrast: 0.08, brightnessMin: 0, brightnessMax: 0.94, hue: 0, tint: 0.22 },
  coast: { color: "#cfe0ee", opacity: 0.1, width: 0.5 },
  borders: null,
  graticule: null,
  labels: false,
  atmosphere: 0,
  air: { heightKm: 150, scaleKm: 30, strength: 1.15, haze: 0.05, day: [112, 168, 255], dusk: [255, 156, 104], glow: 0.045, glowColor: [136, 196, 176] },
  night: {
    color: [2, 5, 14],
    maxDarkness: 0.965,
    bands: false,
    lightsColor: [255, 180, 100],
    lightsGain: 1.9,
    golden: 0.15,
    warm: [255, 168, 112],
    cool: [26, 46, 110],
    bloom: 0.5,
    core: 0.7,
    fullNight: -0.9,
  },
  quake: [255, 196, 120],
  orbit: [206, 216, 236],
  station: [255, 250, 240],
  archive: [255, 196, 120],
  wave: [255, 226, 180],
};


export const prancha: Look = {
  id: "prancha",
  full: true,
  page: "#efe9db",
  land: "#f4eedf",
  ocean: "#dfe3dc",
  relief: { opacity: 0.5, saturation: -1, contrast: 0.4, brightnessMin: 0.4, brightnessMax: 1 },
  day: { ...vigilia.day!, opacity: 0 },
  coast: { color: "#1c2a3f", opacity: 0.85, width: 0.8 },
  borders: { color: "#1c2a3f", opacity: 0.32, dash: true },
  graticule: { color: "#1c2a3f", opacity: 0.16 },
  labels: false,
  atmosphere: 0,
  air: { ...vigilia.air!, strength: 0, glow: 0 },
  night: {
    color: [18, 30, 58],
    maxDarkness: 0.5,
    bands: false,
    lightsColor: [246, 200, 96],
    lightsGain: 1.1,
    golden: 0,
    warm: [246, 200, 96],
    cool: [18, 30, 58],
    bloom: 0,
    core: 0,
    fullNight: -0.9,
  },
  quake: [196, 62, 36],
  orbit: [28, 42, 63],
  station: [28, 42, 63],
  archive: [196, 62, 36],
  wave: [181, 54, 30],
};

export const IDENTITY = { vigilia, prancha } as const;

const parseHex = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const toHex = ([r, g, b]: RGB) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mixNumber = (a: number, b: number, f: number) => a + (b - a) * f;
const mixRgb = (a: RGB, b: RGB, f: number): RGB => [mixNumber(a[0], b[0], f), mixNumber(a[1], b[1], f), mixNumber(a[2], b[2], f)];
const mixHex = (a: string, b: string, f: number) => toHex(mixRgb(parseHex(a), parseHex(b), f));

function mixRecord<T extends Record<string, unknown>>(a: T, b: T, f: number): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(a)) {
    const x = a[key];
    const y = b[key];
    if (typeof x === "number" && typeof y === "number") out[key] = mixNumber(x, y, f);
    else if (typeof x === "string" && typeof y === "string" && x.startsWith("#") && y.startsWith("#")) out[key] = mixHex(x, y, f);
    else if (Array.isArray(x) && Array.isArray(y)) out[key] = mixRgb(x as RGB, y as RGB, f);
    else out[key] = f < 0.5 ? x : y;
  }
  return out as T;
}

export function mixLook(a: Look, b: Look, f: number): Look {
  if (f <= 0) return a;
  if (f >= 1) return b;
  const borders = (look: Look) => look.borders ?? { color: (a.borders ?? b.borders)?.color ?? "#000000", opacity: 0, dash: (a.borders ?? b.borders)?.dash ?? false };
  const grid = (look: Look) => look.graticule ?? { color: (a.graticule ?? b.graticule)?.color ?? "#000000", opacity: 0 };
  return {
    ...mixRecord(a as unknown as Record<string, unknown>, b as unknown as Record<string, unknown>, f) as unknown as Look,
    id: `${a.id}>${b.id}`,
    full: true,
    relief: mixRecord(a.relief, b.relief, f),
    coast: mixRecord(a.coast, b.coast, f),
    borders: mixRecord(borders(a), borders(b), f),
    graticule: mixRecord(grid(a), grid(b), f),
    day: a.day && b.day ? mixRecord(a.day, b.day, f) : (a.day ?? b.day ?? null),
    air: a.air && b.air ? mixRecord(a.air, b.air, f) : (a.air ?? b.air ?? null),
    night: mixRecord(a.night as Record<string, unknown>, b.night as Record<string, unknown>, f) as Look["night"],
  };
}

export function graticule(step = 15): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (let lon = -180; lon < 180; lon += step) {
    const coordinates: [number, number][] = [];
    for (let lat = -85; lat <= 85; lat += 2.5) coordinates.push([lon, lat]);
    features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } });
  }
  for (let lat = -75; lat <= 75; lat += step) {
    const coordinates: [number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 2.5) coordinates.push([lon, lat]);
    features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } });
  }
  return { type: "FeatureCollection", features };
}
