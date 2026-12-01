import { ENDPOINTS, type Endpoint } from "./endpoints.ts";

export const HEALTH = { minLateMs: 15 * 60_000, factor: 3 };

export interface EndpointHealth {
  endpoint: string;
  lastSuccess: number | null;
  lateAfterMs: number;
  late: boolean;
}

export interface Health {
  ok: boolean;
  checkedAt: number;
  endpoints: EndpointHealth[];
}

export function collectionHealth(lastSuccess: ReadonlyMap<string, number>, now: number, endpoints: readonly Endpoint[] = ENDPOINTS): Health {
  const checked = endpoints.map((endpoint) => {
    const key = `${endpoint.source}:${endpoint.name}`;
    const last = lastSuccess.get(key) ?? null;
    const lateAfterMs = Math.max(HEALTH.minLateMs, HEALTH.factor * endpoint.everySeconds * 1000);
    return { endpoint: key, lastSuccess: last, lateAfterMs, late: last === null || now - last > lateAfterMs };
  });
  return { ok: checked.every((endpoint) => !endpoint.late), checkedAt: now, endpoints: checked };
}
