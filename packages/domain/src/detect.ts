import { clusterEvents, dominance, poissonTail, type Cluster } from "./cluster.ts";
import { annualRate, exposedPopulation, feltRadiusKm, type CityIndex, type SeismicityGrid } from "./context.ts";
import { confirmed, fuseObservations, type SeismicEvent } from "./event.ts";
import type { Moment, MomentKind, MomentReason, MomentStage, ScoreFactors } from "./moment.ts";
import type { QuakeObservation } from "./observation.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const RULES = {
  strongMagnitude: 6,
  rareYears: 5,
  rareMagnitude: 4,
  rareAloneMagnitude: 4.8,
  rarePopulation: 20_000,
  exposedMagnitude: 4.5,
  exposedPopulation: 500_000,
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
};

export interface DetectionContext {
  grid: SeismicityGrid;
  cities: CityIndex;
  now: number;
}

interface Assessment {
  factors: ScoreFactors;
  score: number;
  evidence: Record<string, number>;
}

export function assess(event: SeismicEvent, context: DetectionContext): Assessment {
  const rate = annualRate(context.grid, event.position, event.magnitude);
  const returnYears = 1 / rate;
  const radius = feltRadiusKm(event.magnitude);
  const { population } = exposedPopulation(context.cities, event.position, event.depthKm, radius);
  const factors: ScoreFactors = {
    intensity: clamp((event.magnitude - 3.5) / 4),
    localRarity: clamp(Math.log10(returnYears / 0.1) / Math.log10(500)),
    exposure: clamp(Math.log10(Math.max(population, 1) / 10_000) / 3),
    confidence: confirmed(event) ? 1 : 0.8,
  };
  const score = factors.intensity * (0.3 + 0.7 * factors.localRarity) * (0.3 + 0.7 * factors.exposure) * factors.confidence;
  return {
    factors,
    score: Math.round(score * 1000) / 1000,
    evidence: {
      magnitude: event.magnitude,
      returnYears: Math.round(returnYears * 100) / 100,
      feltRadiusKm: Math.round(radius),
      population,
    },
  };
}

export function notableReasons(event: SeismicEvent, evidence: Record<string, number>): MomentReason[] {
  const reasons: MomentReason[] = [];
  if (event.magnitude >= RULES.strongMagnitude) reasons.push("strong");
  if (
    evidence.returnYears! >= RULES.rareYears &&
    event.magnitude >= RULES.rareMagnitude &&
    (event.magnitude >= RULES.rareAloneMagnitude || evidence.population! >= RULES.rarePopulation)
  ) {
    reasons.push("rare");
  }
  if (event.magnitude >= RULES.exposedMagnitude && evidence.population! >= RULES.exposedPopulation) reasons.push("exposed");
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
  const aftershocks = events.filter((event) => event.time > main.time);
  const first = events[0]!.time;
  const last = events[events.length - 1]!.time;
  const largestOther = events.filter((event) => event !== main).reduce((best, event) => Math.max(best, event.magnitude), -Infinity);
  const evidence: Record<string, number> = {
    events: events.length,
    aftershocks: aftershocks.length,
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
    const burst = strongestBurst(peers, annualRate(context.grid, main.position, floor));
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
}

export function detect(observations: readonly QuakeObservation[], context: DetectionContext): Detection {
  const events = fuseObservations(observations.filter((observation) => observation.time <= context.now));
  const moments: Moment[] = [];
  const grouped = new Set<string>();
  for (const cluster of clusterEvents(events)) {
    const verdict = classifyCluster(cluster, context);
    if (!verdict.kind) continue;
    const assessment = assess(verdict.anchor, context);
    const reasons: MomentReason[] = [verdict.kind, ...notableReasons(verdict.anchor, assessment.evidence)];
    moments.push(moment(verdict.kind, reasons, verdict.anchor, verdict.members, assessment, verdict.evidence, context.now));
    for (const event of verdict.members) grouped.add(event.id);
  }
  for (const event of events) {
    if (grouped.has(event.id) || event.magnitude < RULES.rareMagnitude) continue;
    const assessment = assess(event, context);
    const reasons = notableReasons(event, assessment.evidence);
    if (reasons.length > 0) moments.push(moment("notable", reasons, event, [event], assessment, {}, context.now));
  }
  moments.sort((a, b) => a.anchor.time - b.anchor.time || (a.id < b.id ? -1 : 1));
  return { events, moments };
}

export function selectForFeed(moments: readonly Moment[]): Set<string> {
  const selected = new Set<string>();
  const byDay = new Map<string, Moment[]>();
  for (const candidate of moments) {
    if (candidate.score < RULES.minScore && !candidate.reasons.includes("strong")) continue;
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

const FACTS = ["kind", "eventCount"] as const;

export function reconcile(previous: readonly Moment[], current: readonly Moment[]): Moment[] {
  const owner = new Map<string, Moment>();
  for (const known of previous) for (const key of known.observationKeys) owner.set(key, known);
  const claimed = new Set<string>();
  return current.map((found) => {
    const votes = new Map<string, number>();
    for (const key of found.observationKeys) {
      const known = owner.get(key);
      if (known && !claimed.has(known.id)) votes.set(known.id, (votes.get(known.id) ?? 0) + 1);
    }
    const winner = [...votes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    const known = winner ? previous.find((candidate) => candidate.id === winner[0])! : null;
    if (!known) return found;
    claimed.add(known.id);
    const changed =
      FACTS.some((field) => known[field] !== found[field]) ||
      known.anchor.magnitude !== found.anchor.magnitude ||
      known.anchor.eventId !== found.anchor.eventId ||
      known.reasons.join() !== found.reasons.join();
    const wasClosed = known.stage === "closed" || known.stage === "revised";
    const stage = changed && wasClosed ? "revised" : known.stage === "revised" && found.stage === "closed" ? "revised" : found.stage;
    return { ...found, id: known.id, stage, revision: changed || stage !== known.stage ? known.revision + 1 : known.revision };
  });
}
