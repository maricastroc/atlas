import type { LonLat } from "@atlas/core";
import { distanceKm } from "../event.ts";
import { localHistory, type HistoryCatalog } from "../history.ts";
import { insidePolygon, type FlatPolygon } from "./geodata.ts";

export type BoundaryClass = "OSR" | "OTF" | "SUB" | "OCB" | "CRB" | "CTF" | "CCB";

export const PLATE_NAMES: Record<string, string> = {
  AF: "placa Africana",
  AM: "placa de Amur",
  AN: "placa Antártica",
  AP: "placa do Altiplano",
  AR: "placa Arábica",
  AS: "placa do Mar Egeu",
  AT: "placa da Anatólia",
  AU: "placa Australiana",
  BH: "placa da Cabeça de Pássaro",
  BR: "placa do Recife Balmoral",
  BS: "placa do Mar de Banda",
  BU: "placa de Burma",
  CA: "placa do Caribe",
  CL: "placa das Carolinas",
  CO: "placa de Cocos",
  CR: "placa do Recife Conway",
  EA: "placa da Ilha de Páscoa",
  EU: "placa Euroasiática",
  FT: "placa de Futuna",
  GP: "placa de Galápagos",
  IN: "placa Indiana",
  JF: "placa Juan de Fuca",
  JZ: "placa Juan Fernández",
  KE: "placa de Kermadec",
  MA: "placa das Marianas",
  MN: "placa de Manus",
  MO: "placa de Maoke",
  MS: "placa do Mar das Molucas",
  NA: "placa Norte-Americana",
  NB: "placa de Bismarck do Norte",
  ND: "placa dos Andes do Norte",
  NH: "placa das Novas Hébridas",
  NI: "placa de Niuafo'ou",
  NZ: "placa de Nazca",
  OK: "placa de Okhotsk",
  ON: "placa de Okinawa",
  PA: "placa do Pacífico",
  PM: "placa do Panamá",
  PS: "placa do Mar das Filipinas",
  RI: "placa de Rivera",
  SA: "placa Sul-Americana",
  SB: "placa de Bismarck do Sul",
  SC: "placa de Scotia",
  SL: "placa de Shetland",
  SO: "placa Somali",
  SS: "placa do Mar de Salomão",
  SU: "placa de Sunda",
  SW: "placa de Sandwich",
  TI: "placa de Timor",
  TO: "placa de Tonga",
  WL: "placa de Woodlark",
  YA: "placa do Yangtzé",
};

export const BOUNDARY_TEXT: Record<BoundaryClass, string> = {
  OSR: "numa dorsal oceânica, onde as duas se afastam e se forma crosta nova",
  OTF: "numa falha no fundo do oceano, onde as duas deslizam lado a lado",
  SUB: "numa zona de subducção, onde uma das placas mergulha sob a outra",
  OCB: "num trecho no fundo do oceano onde as duas se aproximam",
  CRB: "numa fenda, onde as duas se afastam",
  CTF: "numa falha onde as duas deslizam lado a lado",
  CCB: "num trecho onde as duas se aproximam e se comprimem",
};

type Step = [BoundaryClass, string, string, number, number, number, number];

export interface PlateData {
  steps: Step[];
  plates: { code: string; polygons: FlatPolygon[] }[];
  cells: Map<string, number[]>;
}

export function indexPlates(raw: { steps: Step[]; plates: { code: string; polygons: FlatPolygon[] }[] }): PlateData {
  const cells = new Map<string, number[]>();
  raw.steps.forEach((step, i) => {
    for (const [lon, lat] of [
      [step[3], step[4]],
      [step[5], step[6]],
    ] as const) {
      const key = `${Math.floor(lat)},${Math.floor(lon)}`;
      const list = cells.get(key);
      if (!list) cells.set(key, [i]);
      else if (list[list.length - 1] !== i) list.push(i);
    }
  });
  return { steps: raw.steps, plates: raw.plates, cells };
}

export const BOUNDARY_KM = 150;
export const SUBDUCTION_MARGIN_KM = 25;
export const SHALLOW_KM = 70;

export interface TectonicSetting {
  boundary: { kind: BoundaryClass; plates: [string, string]; distanceKm: number } | null;
  plate: string | null;
}

export function tectonicSetting(data: PlateData, position: LonLat): TectonicSetting {
  const [lon, lat] = position;
  const reach = BOUNDARY_KM / 111 + 1;
  const lonReach = reach / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  let best: TectonicSetting["boundary"] = null;
  let subduction: TectonicSetting["boundary"] = null;
  const seen = new Set<number>();
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      for (const index of data.cells.get(`${cellLat},${cellLon}`) ?? []) {
        if (seen.has(index)) continue;
        seen.add(index);
        const [kind, a, b, lon1, lat1, lon2, lat2] = data.steps[index]!;
        const km = Math.min(distanceKm(position, [lon1, lat1]), distanceKm(position, [lon2, lat2]), distanceKm(position, [(lon1 + lon2) / 2, (lat1 + lat2) / 2]));
        if (km > BOUNDARY_KM) continue;
        if (!best || km < best.distanceKm) best = { kind, plates: [a, b], distanceKm: km };
        if (kind === "SUB" && (!subduction || km < subduction.distanceKm)) subduction = { kind, plates: [a, b], distanceKm: km };
      }
    }
  }
  const plate = data.plates.find((candidate) => candidate.polygons.some((polygon) => insidePolygon(position, polygon)))?.code ?? null;
  const boundary = subduction && best && subduction.distanceKm - best.distanceKm <= SUBDUCTION_MARGIN_KM ? subduction : best;
  return { boundary, plate };
}

export const INTERIOR = { boundaryKm: 300, recentMagnitude: 4.5, recentFewerThan: 20, greatMagnitude: 7 };

export function nearestBoundaryKm(data: PlateData, position: LonLat): number {
  let best = Infinity;
  for (const [, , , lon1, lat1, lon2, lat2] of data.steps) {
    best = Math.min(best, distanceKm(position, [lon1, lat1]), distanceKm(position, [lon2, lat2]), distanceKm(position, [(lon1 + lon2) / 2, (lat1 + lat2) / 2]));
  }
  return best;
}

export function plateInterior(data: PlateData, history: HistoryCatalog, position: LonLat, plate: string | null): { plate: string; boundaryKm: number } | null {
  if (!plate) return null;
  const recent = localHistory(history, position, INTERIOR.recentMagnitude, history.to);
  if (!recent || recent.count >= INTERIOR.recentFewerThan) return null;
  const great = localHistory(history, position, INTERIOR.greatMagnitude, history.to);
  if (!great || great.count > 0) return null;
  const boundaryKm = nearestBoundaryKm(data, position);
  return boundaryKm >= INTERIOR.boundaryKm ? { plate, boundaryKm } : null;
}
