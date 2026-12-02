export type Pace = "linear" | "accelerate" | "log";

export interface Chapter<Id extends string = string> {
  id: Id;
  screen: number;
  from: number;
  to: number;
  pace: Pace;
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

function paced(chapter: Chapter, progress: number): number {
  const { from, to } = chapter;
  if (chapter.pace === "log" && from > 0 && to > from) return from * Math.pow(to / from, progress);
  if (chapter.pace === "accelerate") return from + (to - from) * (START_SPEED * progress + (1 - START_SPEED) * progress * progress);
  return from + (to - from) * progress;
}

function unpaced(chapter: Chapter, offset: number): number {
  const { from, to } = chapter;
  if (to === from) return 0;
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
