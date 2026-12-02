export type Pace = "linear" | "accelerate" | "log" | "keys";

export interface Chapter<Id extends string = string> {
  id: Id;
  screen: number;
  from: number;
  to: number;
  pace: Pace;
  keys?: [number, number][];
}

export interface Script<Id extends string = string> {
  chapters: Chapter<Id>[];
  total: number;
}

export interface ScriptPoint<Id extends string = string> {
  chapter: Chapter<Id>;
  index: number;
  progress: number;
  offset: number;
  screen: number;
}

const START_SPEED = 0.2;

export function script<Id extends string>(chapters: Chapter<Id>[]): Script<Id> {
  return { chapters, total: chapters.reduce((sum, chapter) => sum + chapter.screen, 0) };
}

export function chapterStart(script: Script, index: number): number {
  let start = 0;
  for (let i = 0; i < index; i++) start += script.chapters[i]!.screen;
  return start;
}

function slopes(keys: readonly [number, number][]): number[] {
  const n = keys.length;
  const h: number[] = [];
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(keys[i + 1]![0] - keys[i]![0]);
    d.push((keys[i + 1]![1] - keys[i]![1]) / h[i]!);
  }
  if (n === 2) return [d[0]!, d[0]!];
  const edge = (h0: number, h1: number, d0: number, d1: number) => {
    const m = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(m) !== Math.sign(d0)) return 0;
    if (Math.sign(d0) !== Math.sign(d1) && Math.abs(m) > 3 * Math.abs(d0)) return 3 * d0;
    return m;
  };
  const m = [edge(h[0]!, h[1]!, d[0]!, d[1]!)];
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!;
    const b = d[i]!;
    if (a === 0 || b === 0 || Math.sign(a) !== Math.sign(b)) m.push(0);
    else {
      const w1 = 2 * h[i]! + h[i - 1]!;
      const w2 = h[i]! + 2 * h[i - 1]!;
      m.push((w1 + w2) / (w1 / a + w2 / b));
    }
  }
  m.push(edge(h[n - 2]!, h[n - 3]!, d[n - 2]!, d[n - 3]!));
  return m;
}

const slopeCache = new WeakMap<readonly [number, number][], number[]>();

function keyed(keys: readonly [number, number][], progress: number): number {
  let m = slopeCache.get(keys);
  if (!m) slopeCache.set(keys, (m = slopes(keys)));
  let i = 0;
  while (i < keys.length - 2 && progress > keys[i + 1]![0]) i++;
  const [x0, y0] = keys[i]!;
  const [x1, y1] = keys[i + 1]!;
  const h = x1 - x0;
  const t = h > 0 ? Math.min(1, Math.max(0, (progress - x0) / h)) : 0;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1]!;
}

function paced(chapter: Chapter, progress: number): number {
  const { from, to } = chapter;
  if (chapter.pace === "keys" && chapter.keys && chapter.keys.length >= 2) return keyed(chapter.keys, progress);
  if (chapter.pace === "log" && from > 0 && to > from) return from * Math.pow(to / from, progress);
  if (chapter.pace === "accelerate") return from + (to - from) * (START_SPEED * progress + (1 - START_SPEED) * progress * progress);
  return from + (to - from) * progress;
}

function unpaced(chapter: Chapter, offset: number): number {
  const { from, to } = chapter;
  if (to === from) return 0;
  if (chapter.pace === "keys" && chapter.keys && chapter.keys.length >= 2) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 48; i++) {
      const mid = (low + high) / 2;
      if (keyed(chapter.keys, mid) < offset) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }
  if (chapter.pace === "log" && from > 0 && to > from) return Math.log(offset / from) / Math.log(to / from);
  const f = (offset - from) / (to - from);
  if (chapter.pace === "accelerate") {
    const a = 1 - START_SPEED;
    return (-START_SPEED + Math.sqrt(START_SPEED * START_SPEED + 4 * a * f)) / (2 * a);
  }
  return f;
}

export function scriptAt<Id extends string>(script: Script<Id>, screen: number): ScriptPoint<Id> {
  const clamped = Math.min(Math.max(screen, 0), script.total);
  let start = 0;
  for (let index = 0; index < script.chapters.length; index++) {
    const chapter = script.chapters[index]!;
    const last = index === script.chapters.length - 1;
    if (clamped < start + chapter.screen || last) {
      const progress = chapter.screen > 0 ? Math.min(1, (clamped - start) / chapter.screen) : 1;
      return { chapter, index, progress, offset: paced(chapter, progress), screen: clamped };
    }
    start += chapter.screen;
  }
  throw new Error("empty script");
}

export function screenAt(script: Script, offset: number): number | null {
  let start = 0;
  for (const chapter of script.chapters) {
    const low = Math.min(chapter.from, chapter.to);
    const high = Math.max(chapter.from, chapter.to);
    if (offset >= low && offset <= high && chapter.to !== chapter.from) return start + Math.min(1, Math.max(0, unpaced(chapter, offset))) * chapter.screen;
    start += chapter.screen;
  }
  return null;
}
