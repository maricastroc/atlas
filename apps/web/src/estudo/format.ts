import { DEG, EARTH_RADIUS_KM, HOUR, MINUTE, type LonLat } from "@atlas/core";

const formatters = new Map<string, Intl.DateTimeFormat>();
const formatter = (key: string, options: Intl.DateTimeFormatOptions) => {
  let value = formatters.get(key);
  if (!value) formatters.set(key, (value = new Intl.DateTimeFormat("pt-BR", options)));
  return value;
};
const clean = (text: string) => text.replace(/\./g, "").replace(/ de /g, " ");

export const hourMinute = (time: number, timeZone: string) => formatter(`hm:${timeZone}`, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }).format(time);
export const hourOnly = (time: number, timeZone: string) => `${Number(formatter(`h:${timeZone}`, { hour: "2-digit", hour12: false, timeZone }).format(time).slice(0, 2))}h`;
export const dayMonth = (time: number, timeZone: string) => clean(formatter(`dm:${timeZone}`, { day: "numeric", month: "short", timeZone }).format(time));
export const hourOf = (time: number, timeZone: string) => Number(formatter(`h:${timeZone}`, { hour: "2-digit", hour12: false, timeZone }).format(time).slice(0, 2)) % 24;
export const utcDate = (time: number) => clean(formatter("ud", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(time)).toUpperCase();
export const utcClock = (time: number) => formatter("uc", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "UTC" }).format(time);

export function ago(delta: number): string {
  const abs = Math.abs(delta);
  if (abs < MINUTE) return "agora";
  const hours = Math.floor(abs / HOUR);
  const minutes = Math.round((abs % HOUR) / MINUTE);
  const text = [hours ? `${hours} h` : "", minutes ? `${minutes} min` : ""].filter(Boolean).join(" ");
  return delta >= 0 ? `há ${text}` : `em ${text}`;
}

export function timecode(seconds: number): string {
  const abs = Math.abs(Math.trunc(seconds));
  const part = (value: number) => String(value).padStart(2, "0");
  return `T ${seconds < 0 ? "−" : "+"} ${part(Math.floor(abs / 3600))}:${part(Math.floor((abs % 3600) / 60))}:${part(abs % 60)}`;
}

export function coordinates([lon, lat]: LonLat): string {
  const part = (value: number, positive: string, negative: string) => {
    const abs = Math.abs(value);
    const degrees = Math.floor(abs);
    const minutes = Math.floor((abs - degrees) * 60);
    return `${String(degrees).padStart(2, "0")}°${String(minutes).padStart(2, "0")}′ ${value >= 0 ? positive : negative}`;
  };
  return `${part(lat, "N", "S")}  ${part(lon, "L", "O")}`;
}

export const shortCoordinates = ([lon, lat]: LonLat) => `${Math.abs(Math.round(lat))}° ${lat >= 0 ? "N" : "S"} ${Math.abs(Math.round(lon))}° ${lon >= 0 ? "L" : "O"}`;

export const kilometers = (degrees: number) => `${(Math.round((degrees * DEG * EARTH_RADIUS_KM) / 50) * 50).toLocaleString("pt-BR")} km`;

export const magnitude = (value: number) => value.toFixed(1).replace(".", ",");

export function solarClock(time: number, lon: number): string {
  const date = new Date(time + (lon / 15) * HOUR);
  return `${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

export function lightLine(elevation: number, rising: boolean): [string, string] {
  const degrees = Math.abs(Math.round(elevation));
  if (elevation >= 6) return ["Dia", `Sol a ${degrees}° de altura`];
  if (elevation >= -0.833) return [rising ? "Amanhece" : "Entardece", `Sol a ${degrees}° de altura`];
  if (elevation >= -6) return [rising ? "Aurora" : "Crepúsculo", `Sol ${degrees}° abaixo do horizonte`];
  if (elevation >= -18) return [rising ? "Fim da noite" : "Começo da noite", `Sol ${degrees}° abaixo do horizonte`];
  return ["Noite", `Sol ${degrees}° abaixo do horizonte`];
}
