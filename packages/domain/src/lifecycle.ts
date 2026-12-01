import { distanceKm, type SeismicEvent } from "./event.ts";
import type { Moment, MomentAnchor } from "./moment.ts";

const DAY = 86_400_000;

export const LIFECYCLE = { freezeDays: 3, windowDays: 37, guardDays: 2 };

const settled = (moment: Moment) => moment.stage === "closed" || moment.stage === "revised" || moment.stage === "retired";

export const isFrozen = (moment: Moment, now: number) => settled(moment) && now - moment.updatedAt > LIFECYCLE.freezeDays * DAY;

export interface Reconciled {
  moments: Moment[];
  retired: Moment[];
}

const sameStory = (known: Moment, found: Moment) =>
  known.kind === found.kind &&
  known.eventCount === found.eventCount &&
  known.anchor.magnitude === found.anchor.magnitude &&
  known.anchor.eventId === found.anchor.eventId &&
  known.reasons.join() === found.reasons.join();

function inherit(known: Moment, found: Moment, id: string): Moment {
  const changed = !sameStory(known, found);
  const stage = known.stage === "retired" ? found.stage : changed && settled(known) ? "revised" : known.stage === "revised" && found.stage === "closed" ? "revised" : found.stage;
  return { ...found, id, stage, revision: changed || stage !== known.stage ? known.revision + 1 : known.revision };
}

export function reconcile(previous: readonly Moment[], current: readonly Moment[], reserved: ReadonlySet<string> = new Set()): Reconciled {
  const owner = new Map<string, Moment>();
  for (const known of previous) for (const key of known.observationKeys) owner.set(key, known);
  const assigned = new Map<Moment, Moment>();
  const claimed = new Set<Moment>();
  const holders = current.map((found) => new Set(found.observationKeys));
  const anchorOf = (moment: Moment) => moment.anchor.eventId;

  current.forEach((found, index) => {
    const anchored = previous.filter((known) => !claimed.has(known) && holders[index]!.has(anchorOf(known)));
    if (anchored.length === 0) return;
    const shared = (known: Moment) => known.observationKeys.filter((key) => holders[index]!.has(key)).length;
    const rank = (known: Moment) => (anchorOf(known) === anchorOf(found) ? 0 : 1);
    anchored.sort((a, b) => rank(a) - rank(b) || shared(b) - shared(a) || (a.id < b.id ? -1 : 1));
    assigned.set(found, anchored[0]!);
    claimed.add(anchored[0]!);
  });

  current.forEach((found) => {
    if (assigned.has(found)) return;
    const votes = new Map<Moment, number>();
    for (const key of found.observationKeys) {
      const known = owner.get(key);
      if (known && !claimed.has(known)) votes.set(known, (votes.get(known) ?? 0) + 1);
    }
    const winner = [...votes].sort((a, b) => b[1] - a[1] || (a[0].id < b[0].id ? -1 : 1))[0];
    if (!winner) return;
    assigned.set(found, winner[0]);
    claimed.add(winner[0]);
  });

  const taken = new Set<string>([...reserved, ...previous.map((known) => known.id)]);
  for (const known of claimed) taken.delete(known.id);
  const used = new Set<string>();
  const moments = current.map((found) => {
    const known = assigned.get(found);
    if (known) {
      used.add(known.id);
      return inherit(known, found, known.id);
    }
    let id = found.id;
    for (let n = 2; taken.has(id) || used.has(id); n++) id = `${found.id}-${n}`;
    used.add(id);
    return { ...found, id };
  });

  const finalId = new Map<string, string>();
  current.forEach((found, index) => {
    for (const key of found.observationKeys) finalId.set(key, moments[index]!.id);
  });
  const retired: Moment[] = [];
  for (const known of previous) {
    if (claimed.has(known) || known.stage === "retired") continue;
    const counts = new Map<string, number>();
    for (const key of known.observationKeys) {
      const holder = finalId.get(key);
      if (holder) counts.set(holder, (counts.get(holder) ?? 0) + 1);
    }
    const replacedBy = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
    retired.push({ ...known, stage: "retired", replacedBy, revision: known.revision + 1 });
  }
  return { moments, retired };
}

export function refreshFrozen(moment: Moment, events: readonly SeismicEvent[]): Moment {
  const event = events.find((candidate) => candidate.members.includes(moment.anchor.eventId));
  if (!event || moment.stage === "retired") return moment;
  const anchor: MomentAnchor = {
    ...moment.anchor,
    position: event.position,
    depthKm: event.depthKm,
    magnitude: event.magnitude,
    place: event.place,
    sources: event.sources,
    review: event.review,
  };
  const moved = distanceKm(anchor.position, moment.anchor.position) >= 1 || Math.abs((anchor.depthKm ?? 0) - (moment.anchor.depthKm ?? 0)) >= 1 || (anchor.depthKm === null) !== (moment.anchor.depthKm === null);
  const resized = Math.abs(anchor.magnitude - moment.anchor.magnitude) >= 0.05;
  const relabeled = anchor.review !== moment.anchor.review || anchor.sources.join() !== moment.anchor.sources.join() || anchor.place !== moment.anchor.place;
  if (!moved && !resized && !relabeled) return moment;
  return { ...moment, anchor, stage: moved || resized ? "revised" : moment.stage, revision: moment.revision + 1 };
}
