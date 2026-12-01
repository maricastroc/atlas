const MINUTE = 60_000;

export const number = (value: number, digits = 0) => value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const magnitude = (value: number) => number(value, 1);
export const NBSP = "\u00a0";
export const kilometers = (value: number) => `${number(Math.round(value))}${NBSP}km`;
export const plural = (count: number, one: string, many = `${one}s`) => `${number(count)}${NBSP}${count === 1 ? one : many}`;

export function people(value: number): string {
  if (value >= 1_000_000) return `${number(value / 1_000_000, value >= 10_000_000 ? 0 : 1)} milhões de pessoas`;
  if (value >= 1000) return `${number(Math.round(value / 1000))} mil pessoas`;
  return `${number(value)} pessoas`;
}

export function times(value: number): string {
  if (value < 10) return number(Math.round(value));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  return number(Math.round(value / step) * step);
}

export function duration(ms: number): string {
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 1) return `menos de 1${NBSP}minuto`;
  if (minutes < 60) return plural(minutes, "minuto");
  if (minutes < 48 * 60) {
    if (minutes >= 10 * 60) return plural(Math.round(minutes / 60), "hora");
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0 ? plural(hours, "hora") : `${plural(hours, "hora")} e ${plural(rest, "minuto")}`;
  }
  return plural(Math.round(minutes / (24 * 60)), "dia");
}

const formatters = new Map<string, Intl.DateTimeFormat>();
const formatter = (key: string, options: Intl.DateTimeFormatOptions) => {
  let value = formatters.get(key);
  if (!value) formatters.set(key, (value = new Intl.DateTimeFormat("pt-BR", options)));
  return value;
};

export function clock(time: number, timeZone: string): string {
  const parts = formatter(`clock:${timeZone}`, { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone }).formatToParts(time);
  const hour = Number(parts.find((part) => part.type === "hour")!.value);
  const minute = parts.find((part) => part.type === "minute")!.value;
  return `${hour}h${minute}`;
}

export function longDate(time: number, timeZone: string, withYear: boolean): string {
  return formatter(`date:${timeZone}:${withYear}`, { weekday: "long", day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : {}), timeZone }).format(time);
}

const COMPASS = [
  "norte",
  "norte-nordeste",
  "nordeste",
  "leste-nordeste",
  "leste",
  "leste-sudeste",
  "sudeste",
  "sul-sudeste",
  "sul",
  "sul-sudoeste",
  "sudoeste",
  "oeste-sudoeste",
  "oeste",
  "oeste-noroeste",
  "noroeste",
  "norte-noroeste",
];

export const compass = (bearing: number) => COMPASS[Math.round((((bearing % 360) + 360) % 360) / 22.5) % 16]!;

export const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
