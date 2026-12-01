import type { LonLat } from "@atlas/core";
import { nearestCity, type City, type CityIndex } from "../context.ts";
import { distanceKm } from "../event.ts";
import { nearKm } from "../detect.ts";
import { compass, kilometers } from "./format.ts";
import { countryAt, marineAreaAt, preposition, type Country, type MarineArea } from "./geodata.ts";
import { REGIONS } from "./regions.ts";

const COUNTRY = new Intl.DisplayNames(["pt-BR"], { type: "region" });
const COUNTRY_FIX: Record<string, string> = { CD: "República Democrática do Congo", CG: "República do Congo" };

const NAMES: Record<string, string> = {
  "Beijing|CN": "Pequim",
  "Shanghai|CN": "Xangai",
  "Tokyo|JP": "Tóquio",
  "Kyoto|JP": "Quioto",
  "Seoul|KR": "Seul",
  "Taipei|TW": "Taipé",
  "Moscow|RU": "Moscou",
  "Saint Petersburg|RU": "São Petersburgo",
  "Mexico City|MX": "Cidade do México",
  "New York City|US": "Nova York",
  "San Francisco|US": "São Francisco",
  "Philadelphia|US": "Filadélfia",
  "Istanbul|TR": "Istambul",
  "Tehran|IR": "Teerã",
  "Baghdad|IQ": "Bagdá",
  "Kabul|AF": "Cabul",
  "New Delhi|IN": "Nova Délhi",
  "Kolkata|IN": "Calcutá",
  "Jakarta|ID": "Jacarta",
  "Bangkok|TH": "Bangcoc",
  "Singapore|SG": "Singapura",
  "Hanoi|VN": "Hanói",
  "Ho Chi Minh City|VN": "Cidade de Ho Chi Minh",
  "Kathmandu|NP": "Katmandu",
  "London|GB": "Londres",
  "Rome|IT": "Roma",
  "Naples|IT": "Nápoles",
  "Milan|IT": "Milão",
  "Florence|IT": "Florença",
  "Athens|GR": "Atenas",
  "Lisbon|PT": "Lisboa",
  "Berlin|DE": "Berlim",
  "Munich|DE": "Munique",
  "Vienna|AT": "Viena",
  "Warsaw|PL": "Varsóvia",
  "Bucharest|RO": "Bucareste",
  "Budapest|HU": "Budapeste",
  "Brussels|BE": "Bruxelas",
  "Copenhagen|DK": "Copenhague",
  "Stockholm|SE": "Estocolmo",
  "Geneva|CH": "Genebra",
  "Cape Town|ZA": "Cidade do Cabo",
  "Johannesburg|ZA": "Joanesburgo",
  "Addis Ababa|ET": "Adis Abeba",
  "Algiers|DZ": "Argel",
  "Jerusalem|IL": "Jerusalém",
  "Beirut|LB": "Beirute",
  "Damascus|SY": "Damasco",
  "Montevideo|UY": "Montevidéu",
  "Asunción|PY": "Assunção",
  "Guatemala City|GT": "Cidade da Guatemala",
  "Port-au-Prince|HT": "Porto Príncipe",
  "Guōlèmùdé|CN": "Golmud",
  "Acapulco de Juárez|MX": "Acapulco",
  "Tapachula de Córdova y Ordóñez|MX": "Tapachula",
  "Ciudad Lázaro Cárdenas|MX": "Lázaro Cárdenas",
  "Miguel Alemán (La Doce)|MX": "Miguel Alemán",
  "Coalcomán de Vázquez Pallares|MX": "Coalcomán",
  "Miahuatlán de Porfirio Díaz|MX": "Miahuatlán",
  "Mianzhu, Deyang, Sichuan|CN": "Mianzhu",
  "Linxia Chengguanzhen|CN": "Linxia",
  "Thị Trấn Thuận Châu|VN": "Thuận Châu",
  "Namyang-nodongjagu|KP": "Namyang",
  "Tamuning-Tumon-Harmon Village|GU": "Tamuning",
};

const ROMANIAN: Record<string, string> = { ş: "ș", Ş: "Ș", ţ: "ț", Ţ: "Ț" };

const BY_COUNTRY: Record<string, (name: string) => string> = {
  RO: (name) => name.replace(/[şŞţŢ]/g, (letter) => ROMANIAN[letter]!),
  CN: (name) => name.replace(/ (Zhen|County)$/, ""),
};

export const cityName = (city: City) => NAMES[`${city[3]}|${city[4]}`] ?? BY_COUNTRY[city[4]]?.(city[3]) ?? city[3];
export const countryName = (code: string) => COUNTRY_FIX[code] ?? COUNTRY.of(code) ?? code;

export const PLACE = { nearKm: 500, titleKm: 60, seaCityKm: 2000, referenceKm: 300, closeKm: 10, minPopulation: 15_000 };

function bearingFrom(from: LonLat, to: LonLat): number {
  const rad = Math.PI / 180;
  const phi1 = from[1] * rad;
  const phi2 = to[1] * rad;
  const delta = (to[0] - from[0]) * rad;
  return Math.atan2(Math.sin(delta) * Math.cos(phi2), Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(delta)) / rad;
}

export interface PlaceDescription {
  sentence: string;
  short: string;
  label: string;
  numbers: string[];
  city: { name: string; country: string; distanceKm: number; timezone: string | null } | null;
  reference: { name: string; country: string; distanceKm: number } | null;
  sea: string | null;
}

function sameCountryIndex(cities: CityIndex, code: string): CityIndex {
  const cells = new Map<string, City[]>();
  for (const [key, list] of cities.cells) {
    const kept = list.filter((city) => city[4] === code);
    if (kept.length) cells.set(key, kept);
  }
  return { cells };
}

const byCountry = new WeakMap<CityIndex, Map<string, CityIndex>>();

export function referenceCity(index: CityIndex, position: LonLat, maxKm: number): { city: City; distanceKm: number } | null {
  const [lon, lat] = position;
  const reach = maxKm / 111;
  const lonReach = Math.min(180, reach / Math.max(0.05, Math.cos((lat * Math.PI) / 180)));
  const seen = new Set<string>();
  let best: { city: City; distanceKm: number; weight: number } | null = null;
  for (let cellLat = Math.floor(lat - reach); cellLat <= Math.floor(lat + reach); cellLat++) {
    for (let step = Math.floor(lon - lonReach); step <= Math.floor(lon + lonReach); step++) {
      const cellLon = ((((step + 180) % 360) + 360) % 360) - 180;
      const key = `${cellLat},${cellLon}`;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const city of index.cells.get(key) ?? []) {
        if (city[2] < PLACE.minPopulation) continue;
        const km = distanceKm(position, [city[0], city[1]]);
        if (km > maxKm) continue;
        const weight = city[2] / Math.max(km, PLACE.closeKm) ** 2;
        if (!best || weight > best.weight || (weight === best.weight && km < best.distanceKm)) best = { city, distanceKm: km, weight };
      }
    }
  }
  return best && { city: best.city, distanceKm: best.distanceKm };
}

export function describePlace(position: LonLat, cities: CityIndex, marine: readonly MarineArea[], countries: readonly Country[] = [], magnitude = 0, region: string | null = null): PlaceDescription {
  const area = marineAreaAt(marine, position);
  const sea = area ? `${preposition(area.name)} ${area.name}` : null;
  const land = area ? null : countryAt(countries, position);
  let pool = cities;
  let found: { city: City; distanceKm: number } | null = null;
  if (land) {
    let cache = byCountry.get(cities);
    if (!cache) byCountry.set(cities, (cache = new Map()));
    let local = cache.get(land);
    if (!local) cache.set(land, (local = sameCountryIndex(cities, land)));
    pool = local;
    found = nearestCity(local, position, PLACE.nearKm, PLACE.minPopulation);
  }
  found ??= nearestCity(cities, position, PLACE.seaCityKm, PLACE.minPopulation);
  const chosen = referenceCity(pool, position, nearKm(magnitude)) ?? referenceCity(pool, position, PLACE.referenceKm);
  const reference = chosen ? { name: cityName(chosen.city), country: countryName(chosen.city[4]), distanceKm: chosen.distanceKm } : null;
  const named = area && !reference ? regionName(region) : null;
  const shortFor = (name: string, country: string, km: number, atSea: boolean) =>
    km <= PLACE.titleKm ? `perto de ${name}, ${country}` : `${atSea ? "no mar, " : ""}a ${kilometers(km)} de ${name}, ${country}`;
  if (!found) {
    const fallback = named?.at ?? sea ?? "longe de qualquer cidade";
    return { sentence: sea ?? "longe de qualquer cidade", short: fallback, label: named?.name ?? area?.name ?? "Lugar remoto", numbers: [], city: null, reference: null, sea: area?.name ?? null };
  }
  const { city, distanceKm } = found;
  const where = [cityName(city), city[6], countryName(city[4])].filter(Boolean).join(", ");
  const distance = kilometers(distanceKm);
  const relative = distanceKm < 3 ? `em ${where}` : distanceKm <= PLACE.nearKm ? `${distance} a ${compass(bearingFrom([city[0], city[1]], position))} de ${where}` : `a ${distance} de ${where}`;
  const info = { name: cityName(city), country: countryName(city[4]), distanceKm, timezone: distanceKm <= PLACE.nearKm && (!land || land === city[4] || !sea) ? (city[5] ?? null) : null };
  const short = reference
    ? shortFor(reference.name, reference.country, reference.distanceKm, Boolean(area))
    : area
      ? (named?.at ?? sea!)
      : shortFor(info.name, info.country, distanceKm, false);
  const label = reference ? `${reference.name}, ${reference.country}` : area ? (named?.name ?? area.name) : `${info.name}, ${info.country}`;
  return {
    sentence: sea ? `${sea}, ${relative}` : relative,
    short,
    label,
    numbers: [distance, ...(reference ? [kilometers(reference.distanceKm)] : [])],
    city: info,
    reference,
    sea: area?.name ?? null,
  };
}

export function regionName(source: string | null): { at: string; name: string } | null {
  if (!source || /\bkm\b/i.test(source)) return null;
  return REGIONS[source.trim().toLowerCase()] ?? null;
}
