import { CLUSTERING, clusterEvents, dominance, poissonTail, type Cluster, type Quake } from "./cluster.ts";
import { largestCity, type CityIndex } from "./context.ts";
import { confirmed, distanceKm, fuseObservations, type SeismicEvent } from "./event.ts";
import { historyUntil, localHistory, parentOf, type HistoryCatalog } from "./history.ts";
import type { Moment, MomentKind, MomentReason, MomentStage, ScoreFactors } from "./moment.ts";
import type { QuakeObservation } from "./observation.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const RULES = {
  strongMagnitude: 6,
  rareYears: 5,
  rareMagnitude: 4,
  exposedMagnitude: 4.5,
  bigCity: 500_000,
  nearKm: [
    { from: 6, km: 200 },
    { from: 5, km: 100 },
    { from: 0, km: 50 },
  ],
  significance: 600,
  pagerAlerts: ["yellow", "orange", "red"],
  sequenceMagnitude: 5,
  sequenceAftershocks: 5,
  sequenceDominance: 0.5,
  swarmMagnitude: 4,
  swarmPeers: 5,
  swarmPeerRange: 1,
  swarmWindowsDays: [1, 3, 7],
  swarmProbability: 0.0001,
  ongoingHours: 48,
  confirmedHours: 24,
  perDay: { notable: 4, sequence: 2, swarm: 2 } as Record<MomentKind, number>,
  minScore: 0.05,
  publishSwarms: false,
};

export interface DetectionContext {
  history: HistoryCatalog;
  cities: CityIndex;
  now: number;
  windowFrom?: number;
  knownMains?: readonly Quake[];
}

interface Assessment {
  factors: ScoreFactors;
  score: number;
  evidence: Record<string, number>;
}

export const nearKm = (magnitude: number) => RULES.nearKm.find((band) => magnitude >= band.from)!.km;

const pagerLevel = (event: SeismicEvent) => RULES.pagerAlerts.indexOf(event.alertLevel ?? "") + 1;

export const significant = (event: SeismicEvent) => (event.significance ?? 0) > RULES.significance || pagerLevel(event) > 0;

export function assess(event: SeismicEvent, firstTime: number, context: DetectionContext, aftershock = false): Assessment {
  const local = localHistory(context.history, event.position, event.magnitude, historyUntil(context.history, firstTime));
  const returnYears = local ? local.returnYears : 0;
  const near = nearKm(event.magnitude);
  const city = largestCity(context.cities, event.position, event.depthKm, near);
  const population = city ? city.city[2] : 0;
  const factors: ScoreFactors = {
    intensity: clamp((event.magnitude - 3.5) / 4),
    localRarity: aftershock ? 0 : clamp(Math.log10(returnYears / 0.1) / Math.log10(500)),
    exposure: clamp(Math.log10(Math.max(population, 1) / 10_000) / 3),
    confidence: confirmed(event) ? 1 : 0.8,
  };
  const score = factors.intensity * (0.3 + 0.7 * factors.localRarity) * (0.3 + 0.7 * factors.exposure) * factors.confidence;
  return {
    factors,
    score: Math.round(score * 1000) / 1000,
    evidence: {
      magnitude: event.magnitude,
      ...(local ? { returnYears: Math.round(returnYears * 10) / 10, historyCount: local.count, historyMagnitude: local.magnitude, historySince: local.since } : {}),
      nearKm: near,
      ...(city ? { cityPopulation: population, cityDistanceKm: Math.round(city.distanceKm) } : {}),
      ...(event.significance != null ? { significance: event.significance } : {}),
      ...(event.feltReports ? { feltReports: event.feltReports } : {}),
      ...(pagerLevel(event) > 0 ? { pagerLevel: pagerLevel(event) } : {}),
    },
  };
}

export function notableReasons(event: SeismicEvent, evidence: Record<string, number>): MomentReason[] {
  const reasons: MomentReason[] = [];
  if (event.magnitude >= RULES.strongMagnitude) reasons.push("strong");
  if (evidence.returnYears! >= RULES.rareYears && event.magnitude >= RULES.rareMagnitude && evidence.cityPopulation !== undefined) reasons.push("rare");
  if (event.magnitude >= RULES.exposedMagnitude && (evidence.cityPopulation ?? 0) >= RULES.bigCity) reasons.push("exposed");
  if (significant(event)) reasons.push("significant");
  return reasons;
}

interface ClusterVerdict {
  kind: "sequence" | "swarm" | null;
  anchor: SeismicEvent;
  members: SeismicEvent[];
  evidence: Record<string, number>;
}

interface Burst {
  from: number;
  to: number;
  count: number;
  days: number;
  expected: number;
  probability: number;
}

function strongestBurst(peers: readonly SeismicEvent[], ratePerYear: number): Burst | null {
  let best: Burst | null = null;
  for (let i = 0; i < peers.length; i++) {
    for (const days of RULES.swarmWindowsDays) {
      const from = peers[i]!.time;
      const to = from + days * DAY;
      let count = 0;
      let last = from;
      for (let j = i; j < peers.length && peers[j]!.time <= to; j++) {
        count++;
        last = peers[j]!.time;
      }
      if (count < RULES.swarmPeers) continue;
      const expected = (ratePerYear * days) / 365.25;
      const probability = poissonTail(count, expected);
      if (!best || probability < best.probability) best = { from, to: last, count, days, expected, probability };
    }
  }
  return best;
}

export function classifyCluster(cluster: Cluster, context: DetectionContext): ClusterVerdict {
  const { main, events } = cluster;
  const gap = dominance(cluster);
  const aftershocks = events.filter((event) => event.time > main.time && event.magnitude >= CLUSTERING.countFloor);
  const smaller = events.filter((event) => event.time > main.time && event.magnitude < CLUSTERING.countFloor).length;
  const first = events[0]!.time;
  const last = events[events.length - 1]!.time;
  const largestOther = events.filter((event) => event !== main).reduce((best, event) => Math.max(best, event.magnitude), -Infinity);
  const evidence: Record<string, number> = {
    events: events.length,
    aftershocks: aftershocks.length,
    smallerAftershocks: smaller,
    dominance: Math.round(gap * 100) / 100,
    largestOther,
    durationHours: Math.round(((last - first) / HOUR) * 10) / 10,
  };
  if (main.magnitude >= RULES.sequenceMagnitude && aftershocks.length >= RULES.sequenceAftershocks && gap >= RULES.sequenceDominance) {
    return { kind: "sequence", anchor: main, members: events, evidence };
  }
  if (main.magnitude >= RULES.swarmMagnitude && gap < RULES.sequenceDominance) {
    const floor = main.magnitude - RULES.swarmPeerRange;
    const peers = events.filter((event) => event.magnitude >= floor);
    const background = localHistory(context.history, main.position, floor, historyUntil(context.history, events[0]!.time));
    const burst = background ? strongestBurst(peers, background.rate) : null;
    if (burst && burst.probability < RULES.swarmProbability) {
      const members = events.filter((event) => event.time >= burst.from);
      const anchor = members.reduce((best, event) => (event.magnitude > best.magnitude ? event : best));
      Object.assign(evidence, {
        events: members.length,
        peers: burst.count,
        peerFloor: Math.round(floor * 10) / 10,
        burstHours: Math.round(((burst.to - burst.from) / HOUR) * 10) / 10,
        windowDays: burst.days,
        expected: Math.round(burst.expected * 1000) / 1000,
        probability: burst.probability,
      });
      return { kind: "swarm", anchor, members, evidence };
    }
  }
  return { kind: null, anchor: main, members: events, evidence };
}

function stageOf(kind: MomentKind, anchor: SeismicEvent, lastEventTime: number, now: number): MomentStage {
  if (!confirmed(anchor)) return "candidate";
  if (kind === "notable") return now - anchor.time < RULES.confirmedHours * HOUR ? "confirmed" : "closed";
  return now - lastEventTime < RULES.ongoingHours * HOUR ? "ongoing" : "closed";
}

function moment(kind: MomentKind, reasons: MomentReason[], anchor: SeismicEvent, members: readonly SeismicEvent[], assessment: Assessment, extra: Record<string, number>, now: number): Moment {
  const first = members.reduce((best, event) => Math.min(best, event.time), anchor.time);
  const last = members.reduce((best, event) => Math.max(best, event.time), anchor.time);
  return {
    id: anchor.id,
    kind,
    stage: stageOf(kind, anchor, last, now),
    reasons,
    score: assessment.score,
    factors: assessment.factors,
    anchor: {
      eventId: anchor.id,
      time: anchor.time,
      position: anchor.position,
      depthKm: anchor.depthKm,
      magnitude: anchor.magnitude,
      place: anchor.place,
      sources: anchor.sources,
      review: anchor.review,
    },
    openedAt: first,
    updatedAt: last,
    eventCount: members.length,
    observationKeys: members.flatMap((event) => event.members).sort(),
    evidence: { ...assessment.evidence, ...extra },
    revision: 1,
  };
}

export interface Detection {
  events: SeismicEvent[];
  moments: Moment[];
  withheld: Moment[];
}

export function detect(observations: readonly QuakeObservation[], context: DetectionContext): Detection {
  const events = fuseObservations(observations.filter((observation) => observation.time <= context.now));
  const moments: Moment[] = [];
  const withheld: Moment[] = [];
  const grouped = new Set<string>();
  const windowFrom = context.windowFrom ?? events.reduce((first, event) => Math.min(first, event.time), Infinity);
  const worth = (event: SeismicEvent) => event.magnitude >= RULES.rareMagnitude || significant(event);
  const inherited = (main: SeismicEvent, members: readonly SeismicEvent[]) => {
    if (!worth(main)) return false;
    const parent = parentOf(context.history, main, windowFrom, context.knownMains);
    if (!parent) return false;
    const assessment = assess(main, members[0]!.time, context, true);
    const reasons = notableReasons(main, assessment.evidence).filter((reason) => reason !== "rare");
    const evidence = { parentMagnitude: parent.magnitude, parentTime: parent.time, parentDistanceKm: Math.round(distanceKm(parent.position, main.position)) };
    if (reasons.length > 0) moments.push(moment("notable", reasons, main, members, assessment, evidence, context.now));
    return true;
  };
  for (const cluster of clusterEvents(events)) {
    for (const event of cluster.events) grouped.add(event.id);
    if (inherited(cluster.main, cluster.events)) continue;
    const verdict = classifyCluster(cluster, context);
    if (verdict.kind) {
      const assessment = assess(verdict.anchor, verdict.members[0]!.time, context);
      const reasons: MomentReason[] = [verdict.kind, ...notableReasons(verdict.anchor, assessment.evidence)];
      const found = moment(verdict.kind, reasons, verdict.anchor, verdict.members, assessment, verdict.evidence, context.now);
      if (verdict.kind === "sequence" || RULES.publishSwarms) {
        moments.push(found);
        continue;
      }
      withheld.push(found);
    }
    if (!worth(cluster.main)) continue;
    const assessment = assess(cluster.main, cluster.events[0]!.time, context);
    const reasons = notableReasons(cluster.main, assessment.evidence);
    if (reasons.length > 0) moments.push(moment("notable", reasons, cluster.main, cluster.events, assessment, verdict.kind ? {} : verdict.evidence, context.now));
  }
  for (const event of events) {
    if (grouped.has(event.id) || !worth(event) || inherited(event, [event])) continue;
    const assessment = assess(event, event.time, context);
    const reasons = notableReasons(event, assessment.evidence);
    if (reasons.length > 0) moments.push(moment("notable", reasons, event, [event], assessment, {}, context.now));
  }
  const order = (a: Moment, b: Moment) => a.anchor.time - b.anchor.time || (a.id < b.id ? -1 : 1);
  return { events, moments: moments.sort(order), withheld: withheld.sort(order) };
}

export function selectForFeed(moments: readonly Moment[]): Set<string> {
  const selected = new Set<string>();
  const byDay = new Map<string, Moment[]>();
  for (const candidate of moments) {
    if (candidate.score < RULES.minScore && !candidate.reasons.includes("strong") && !candidate.reasons.includes("significant")) continue;
    const key = `${new Date(candidate.anchor.time).toISOString().slice(0, 10)}:${candidate.kind}`;
    const list = byDay.get(key);
    if (list) list.push(candidate);
    else byDay.set(key, [candidate]);
  }
  for (const [key, list] of byDay) {
    const kind = key.slice(11) as MomentKind;
    list.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
    for (const chosen of list.slice(0, RULES.perDay[kind])) selected.add(chosen.id);
  }
  return selected;
}
