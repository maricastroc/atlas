import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const DIRECTORY = join(process.cwd(), "..", "..", "content", "fichas");

export type Block = { kind: "heading"; text: string } | { kind: "paragraph"; text: string } | { kind: "list"; items: string[] };

export interface Sheet {
  slug: string;
  title: string;
  summary: string;
  blocks: Block[];
}

export const SHEET_ORDER = ["terremoto", "magnitude", "profundidade", "ondas-sismicas", "replicas", "enxame-sismico"];

function parse(slug: string, source: string): Sheet {
  const chunks = source.trim().split(/\n\s*\n/);
  const title = chunks.shift()!.replace(/^#\s+/, "").trim();
  const blocks: Block[] = chunks.map((chunk) => {
    const text = chunk.trim();
    if (text.startsWith("## ")) return { kind: "heading", text: text.slice(3).trim() };
    if (text.startsWith("- ")) return { kind: "list", items: text.split("\n").map((line) => line.replace(/^-\s+/, "").trim()) };
    return { kind: "paragraph", text: text.replace(/\s*\n\s*/g, " ") };
  });
  const first = blocks.find((block) => block.kind === "paragraph");
  return { slug, title, summary: first && first.kind === "paragraph" ? first.text : "", blocks };
}

export async function readSheet(slug: string): Promise<Sheet | null> {
  if (!SHEET_ORDER.includes(slug)) return null;
  return parse(slug, await readFile(join(DIRECTORY, `${slug}.md`), "utf8"));
}

export async function readSheets(): Promise<Sheet[]> {
  const files = new Set((await readdir(DIRECTORY)).map((name) => name.replace(/\.md$/, "")));
  const sheets = await Promise.all(SHEET_ORDER.filter((slug) => files.has(slug)).map((slug) => readSheet(slug)));
  return sheets.filter((sheet): sheet is Sheet => sheet !== null);
}
