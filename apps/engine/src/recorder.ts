import { createHash } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import type { Capture, SourceId } from "@atlas/domain";

export interface CaptureRecord {
  source: SourceId;
  endpoint: string;
  url: string;
  fetchedAt: number;
  status: number;
  bytes: number;
  sha256: string;
  file: string | null;
}

export interface RecordedCapture {
  capture: Capture;
  record: CaptureRecord;
}

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
export const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

const stamp = (time: number) => new Date(time).toISOString().slice(11, 23).replace(/[:.]/g, "");
const capturesDir = (dataDir: string) => join(dataDir, "captures");

export function createRecorder(dataDir: string) {
  const previous = new Map<string, { day: string; sha256: string; file: string }>();
  let seededDay = "";
  const seed = async (day: string, directory: string) => {
    seededDay = day;
    let lines: string[] = [];
    try {
      lines = (await readFile(join(directory, "index.jsonl"), "utf8")).split("\n").filter(Boolean);
    } catch {}
    for (const line of lines) {
      const record = JSON.parse(line) as CaptureRecord;
      if (record.file) previous.set(`${record.source}:${record.endpoint}`, { day, sha256: record.sha256, file: record.file });
    }
  };
  return {
    async record(input: { source: SourceId; endpoint: string; url: string; fetchedAt: number; status: number; body: string }): Promise<CaptureRecord> {
      const day = dayOf(input.fetchedAt);
      const directory = join(capturesDir(dataDir), day);
      await mkdir(directory, { recursive: true });
      if (seededDay !== day) await seed(day, directory);
      const hash = sha256(input.body);
      const key = `${input.source}:${input.endpoint}`;
      const last = previous.get(key);
      let file: string | null = null;
      if (input.status === 200 && input.body.length > 0) {
        if (last && last.day === day && last.sha256 === hash) {
          file = last.file;
        } else {
          file = `${stamp(input.fetchedAt)}-${input.source}-${input.endpoint}.json.gz`;
          await writeFile(join(directory, file), gzipSync(input.body));
          previous.set(key, { day, sha256: hash, file });
        }
      }
      const record: CaptureRecord = {
        source: input.source,
        endpoint: input.endpoint,
        url: input.url,
        fetchedAt: input.fetchedAt,
        status: input.status,
        bytes: Buffer.byteLength(input.body),
        sha256: hash,
        file,
      };
      await appendFile(join(directory, "index.jsonl"), `${JSON.stringify(record)}\n`);
      return record;
    },
  };
}

export async function recordedDays(dataDir: string): Promise<string[]> {
  try {
    const entries = await readdir(capturesDir(dataDir), { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name)).map((entry) => entry.name).sort();
  } catch {
    return [];
  }
}

export async function* readCaptures(dataDir: string, range: { from?: string; to?: string } = {}): AsyncGenerator<RecordedCapture> {
  for (const day of await recordedDays(dataDir)) {
    if ((range.from && day < range.from) || (range.to && day > range.to)) continue;
    const directory = join(capturesDir(dataDir), day);
    const lines = (await readFile(join(directory, "index.jsonl"), "utf8")).split("\n").filter(Boolean);
    const latest = new Map<string, { file: string; body: string }>();
    for (const line of lines) {
      const record = JSON.parse(line) as CaptureRecord;
      let body = "";
      if (record.file) {
        const key = `${record.source}:${record.endpoint}`;
        const cached = latest.get(key);
        body = cached?.file === record.file ? cached.body : gunzipSync(await readFile(join(directory, record.file))).toString("utf8");
        latest.set(key, { file: record.file, body });
      }
      yield { record, capture: { source: record.source, endpoint: record.endpoint, fetchedAt: record.fetchedAt, status: record.status, body } };
    }
  }
}
