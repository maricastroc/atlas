import { createOrbit, parseUsgsFeed, type Orbit, type OrbitalElements, type Provenance, type QuakeFeed } from "@atlas/core";

export const USGS_LIVE = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

export interface NightLights {
  bitmap: ImageBitmap;
  url: string;
  size: number;
  provenance: Provenance;
}

export function prefersSmallTextures(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

export async function loadNightLights(): Promise<NightLights> {
  const size = prefersSmallTextures() ? 4096 : 8192;
  const url = `/fixtures/black-marble-2016-${size}.jpg`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`night lights ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob());
  return {
    bitmap,
    url,
    size,
    provenance: {
      kind: "historical",
      source: "NASA Black Marble 2016, via GIBS",
      license: "Domínio público, crédito à NASA",
      asOf: Date.parse("2016-01-01T00:00:00Z"),
      detail: "Composição anual de 2016. É a mais recente publicada como imagem pronta.",
    },
  };
}

export interface QuakeData {
  feed: QuakeFeed;
  provenance: Provenance;
}

export async function loadQuakes(live: boolean): Promise<QuakeData> {
  if (live) {
    try {
      const response = await fetch(USGS_LIVE, { cache: "no-store" });
      if (response.ok) {
        const feed = parseUsgsFeed(await response.json());
        return {
          feed,
          provenance: { kind: "real", source: "USGS, feed das últimas 24 horas", license: "Domínio público", asOf: feed.generated },
        };
      }
    } catch {}
  }
  const response = await fetch("/fixtures/all_day.geojson");
  const feed = parseUsgsFeed(await response.json());
  return {
    feed,
    provenance: {
      kind: "historical",
      source: "USGS, cópia salva do feed das últimas 24 horas",
      license: "Domínio público",
      asOf: feed.generated,
    },
  };
}

export interface StationData {
  orbit: Orbit;
  provenance: Provenance;
}

export async function loadStation(): Promise<StationData> {
  const response = await fetch("/fixtures/iss-25544.omm.json");
  const [elements] = (await response.json()) as OrbitalElements[];
  const orbit = createOrbit(elements!);
  return {
    orbit,
    provenance: {
      kind: "modeled",
      source: "CelesTrak, elementos orbitais no formato OMM",
      license: "Sem licença declarada, crédito ao CelesTrak",
      asOf: orbit.epoch,
      detail: "Posição calculada no navegador com o modelo SGP4.",
    },
  };
}
