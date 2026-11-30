import { HOUR, MINUTE } from "@atlas/core";

const utcTime = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC", hour12: false });
const utcDate = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const localTime = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false });
const shortUtc = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", hour12: false });
const hourLocal = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", hour12: false });
const dayLocal = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

const clean = (text: string) => text.replace(/\./g, "").replace(/ de /g, " ");

export const formatUtcTime = (time: number) => `${utcTime.format(time)} UTC`;
export const formatUtcDate = (time: number) => clean(utcDate.format(time));
export const formatLocalTime = (time: number) => localTime.format(time);
export const formatShortUtc = (time: number) => `${clean(shortUtc.format(time))} UTC`;
export const formatHourLocal = (time: number) => `${hourLocal.format(time)}h`;
export const formatDayLocal = (time: number) => clean(dayLocal.format(time));

export function formatOffset(delta: number): string {
  const abs = Math.abs(delta);
  const hours = Math.floor(abs / HOUR);
  const minutes = Math.round((abs % HOUR) / MINUTE);
  const parts = [hours ? `${hours} h` : "", minutes || !hours ? `${minutes} min` : ""].filter(Boolean).join(" ");
  return delta < 0 ? `Há ${parts}` : `Daqui a ${parts}`;
}

export function formatAge(delta: number): string {
  if (delta < HOUR) return `há ${Math.max(1, Math.round(delta / MINUTE))} min`;
  return `há ${Math.round(delta / HOUR)} h`;
}
