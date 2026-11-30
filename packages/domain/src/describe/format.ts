const HOUR = 3_600_000;
const MINUTE = 60_000;

export const number = (value: number, digits = 0) => value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const magnitude = (value: number) => number(value, 1);
export const kilometers = (value: number) => `${number(value < 10 ? Math.round(value) : Math.round(value))} km`;

export function people(value: number): string {
  if (value >= 1_000_000) return `${number(value / 1_000_000, value >= 10_000_000 ? 0 : 1)} milhões de pessoas`;
  if (value >= 1000) return `${number(Math.round(value / 1000))} mil pessoas`;
  return `${number(value)} pessoas`;
}

export function times(value: number): string {
  const digits = Math.max(0, 1 - Math.floor(Math.log10(value)));
  const rounded = Math.round(value / 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1)) * 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  return number(value < 10 ? value : rounded, value < 10 ? Math.min(1, digits) : 0);
}

export function duration(ms: number): string {
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 1) return "menos de 1 minuto";
  if (minutes < 60) return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
  const hours = ms / HOUR;
  if (hours < 48) {
    const whole = Math.floor(hours);
    const rest = Math.round((hours - whole) * 60);
    return rest === 0 || whole >= 10 ? `${whole + (rest >= 30 && whole >= 10 ? 1 : 0)} horas` : `${whole} h ${rest} min`;
  }
  return `${Math.round(hours / 24)} dias`;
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
