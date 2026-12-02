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

const NBSP = "\u00a0";

export function span(delta: number): string {
  const minutes = Math.round(Math.abs(delta) / MINUTE);
  if (minutes < 60) return `${minutes}${NBSP}min`;
  if (minutes < 10 * 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0 ? `${hours}${NBSP}h` : `${hours}${NBSP}h ${rest}${NBSP}min`;
  }
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)}${NBSP}h`;
  const days = Math.round(minutes / (24 * 60));
  if (days < 60) return `${days}${NBSP}dias`;
  if (days < 730) return `${Math.round(days / 30.44)}${NBSP}meses`;
  return `${Math.round(days / 365.25)}${NBSP}anos`;
}

export function ago(delta: number): string {
  if (Math.round(Math.abs(delta) / MINUTE) < 1) return "agora";
  return delta >= 0 ? `há ${span(delta)}` : `em ${span(delta)}`;
}

export function replayClock(seconds: number): { value: string; relation: string } {
  const abs = Math.abs(Math.trunc(seconds));
  const days = abs / 86_400;
  const relation = seconds < 0 ? "antes do terremoto" : abs < 1 ? "início do terremoto" : "após o terremoto";
  const part = (value: number) => String(value).padStart(2, "0");
  if (days >= 730) return { value: `${(days / 365.25).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} anos`, relation };
  if (days >= 60) return { value: `${Math.floor(days / 30.44)} meses`, relation };
  if (days >= 2) return { value: `${Math.floor(days)} dias`, relation };
  return { value: `${part(Math.floor(abs / 3600))}:${part(Math.floor((abs % 3600) / 60))}:${part(abs % 60)}`, relation };
}

export function timecode(seconds: number): string {
  const { value, relation } = replayClock(seconds);
  return `${value} · ${relation}`;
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

function paceSpan(seconds: number): string {
  const unit = (value: number, one: string, many: string) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${value === 1 ? one : many}`;
  if (seconds < 3600) return unit(Math.max(1, Math.round(seconds / 60)), "minuto", "minutos");
  if (seconds < 2 * 86_400) return unit(Math.round(seconds / 3600), "hora", "horas");
  if (seconds < 60 * 86_400) return unit(Math.round(seconds / 86_400), "dia", "dias");
  if (seconds < 730 * 86_400) return unit(Math.round(seconds / (30.44 * 86_400)), "mês", "meses");
  return unit(Math.round((seconds / (365.25 * 86_400)) * 10) / 10, "ano", "anos");
}

export function paceLabel(speed: number, playing: boolean, done: boolean, preparing = false): string {
  if (preparing) return "Preparando a reconstituição";
  if (done) return "Fim da reconstituição";
  if (!playing) return "Pausado";
  if (speed < 0.5) return "Relógio parado";
  if (speed < 1.5) return "Tempo real";
  if (speed < 200) return `Reprodução acelerada · ${Math.round(speed)}×`;
  return `Cada segundo da reprodução representa ${paceSpan(speed)}`;
}
