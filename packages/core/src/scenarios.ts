import type { CameraKeyframe, CameraPose } from "./camera.ts";

export const TOUR: CameraKeyframe[] = [
  { t: 0, lon: -30, lat: 10, rangeKm: 20000, heading: 0, tilt: 0 },
  { t: 12, lon: 15, lat: 42, rangeKm: 8000, heading: 0, tilt: 0 },
  { t: 24, lon: 138, lat: 36, rangeKm: 3500, heading: 20, tilt: 35 },
  { t: 36, lon: -170, lat: 5, rangeKm: 14000, heading: 0, tilt: 0 },
  { t: 48, lon: -48, lat: -15, rangeKm: 6000, heading: -15, tilt: 30 },
  { t: 60, lon: -30, lat: 10, rangeKm: 20000, heading: 0, tilt: 0 },
];

export interface BenchScenario {
  id: string;
  label: string;
  warmupSeconds: number;
  durationSeconds: number;
  simStart: string;
  simRate: number;
  tracks: number;
  trailSeconds: number;
  camera: CameraKeyframe[];
  sampleEverySeconds: number;
}

const base = {
  warmupSeconds: 5,
  durationSeconds: 60,
  simStart: "2026-11-29T17:15:00Z",
  simRate: 60,
  trailSeconds: 1200,
  camera: TOUR,
  sampleEverySeconds: 5,
};

export const SCENARIOS: Record<string, BenchScenario> = {
  scene: { ...base, id: "scene", label: "Cena base", tracks: 0 },
  "load-10k": { ...base, id: "load-10k", label: "10 mil trilhas", tracks: 10000 },
  "load-50k": { ...base, id: "load-50k", label: "50 mil trilhas", tracks: 50000 },
  probe: {
    ...base,
    id: "probe",
    label: "Sonda de 10 s",
    warmupSeconds: 3,
    durationSeconds: 10,
    tracks: 0,
    camera: [
      { t: 0, lon: 15, lat: 30, rangeKm: 14000, heading: 0, tilt: 0 },
      { t: 10, lon: -15, lat: 30, rangeKm: 14000, heading: 0, tilt: 0 },
    ],
    sampleEverySeconds: 5,
  },
  soak: {
    ...base,
    id: "soak",
    label: "Sessão longa",
    durationSeconds: 1200,
    simRate: 600,
    tracks: 10000,
    sampleEverySeconds: 10,
  },
};

export interface Shot {
  id: string;
  label: string;
  time: string;
  camera: CameraPose;
  tracks: number;
}

export const SHOTS: Shot[] = [
  {
    id: "globo",
    label: "Globo inteiro com dia e noite",
    time: "2026-11-29T17:15:00Z",
    camera: { lon: 40, lat: 15, rangeKm: 21000, heading: 0, tilt: 0 },
    tracks: 0,
  },
  {
    id: "terminador",
    label: "Terminador sobre o Atlântico",
    time: "2026-11-29T20:30:00Z",
    camera: { lon: -40, lat: -8, rangeKm: 9000, heading: 0, tilt: 20 },
    tracks: 0,
  },
  {
    id: "europa",
    label: "Europa à noite",
    time: "2026-11-29T21:30:00Z",
    camera: { lon: 10, lat: 47, rangeKm: 3200, heading: 0, tilt: 35 },
    tracks: 0,
  },
  {
    id: "pacifico",
    label: "Terremotos no Pacífico",
    time: "2026-11-29T17:15:00Z",
    camera: { lon: 170, lat: 10, rangeKm: 14000, heading: 0, tilt: 0 },
    tracks: 0,
  },
  {
    id: "carga",
    label: "10 mil trilhas sintéticas",
    time: "2026-11-29T17:15:00Z",
    camera: { lon: 0, lat: 25, rangeKm: 16000, heading: 0, tilt: 0 },
    tracks: 10000,
  },
];
