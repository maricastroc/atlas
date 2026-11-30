export interface FrameStats {
  frames: number;
  durationSeconds: number;
  fpsMean: number;
  fpsMedian: number;
  frameMs: { p50: number; p90: number; p95: number; p99: number; max: number };
  over: { "16.7": number; "33.3": number; "50": number; "100": number };
}

export class FrameRecorder {
  private values: Float32Array;
  private count = 0;
  private last = 0;

  constructor(capacity = 1 << 18) {
    this.values = new Float32Array(capacity);
  }

  reset() {
    this.count = 0;
    this.last = 0;
  }

  push(now: number) {
    if (this.last > 0 && this.count < this.values.length) this.values[this.count++] = now - this.last;
    this.last = now;
  }

  slice(from = 0) {
    return this.values.subarray(from, this.count);
  }

  get length() {
    return this.count;
  }
}

const quantile = (sorted: Float32Array, q: number) => {
  if (!sorted.length) return Number.NaN;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[index]!;
};

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

export function frameStats(intervals: Float32Array): FrameStats {
  const sorted = Float32Array.from(intervals).sort();
  const total = intervals.reduce((sum, value) => sum + value, 0);
  const over = (limit: number) => intervals.filter((value) => value > limit).length;
  return {
    frames: intervals.length,
    durationSeconds: round(total / 1000, 3),
    fpsMean: round(intervals.length / (total / 1000)),
    fpsMedian: round(1000 / quantile(sorted, 0.5)),
    frameMs: {
      p50: round(quantile(sorted, 0.5)),
      p90: round(quantile(sorted, 0.9)),
      p95: round(quantile(sorted, 0.95)),
      p99: round(quantile(sorted, 0.99)),
      max: round(sorted[sorted.length - 1] ?? Number.NaN),
    },
    over: { "16.7": over(16.7), "33.3": over(33.3), "50": over(50), "100": over(100) },
  };
}

export function heapMB(): number | null {
  const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return memory ? round(memory.usedJSHeapSize / 1048576, 1) : null;
}

export function browserName(): string {
  const ua = navigator.userAgent;
  const mobile = /Mobile|Android|iPhone|iPad/.test(ua) ? "-mobile" : "";
  if (/Edg\//.test(ua)) return `edge${mobile}`;
  if (/Chrome\//.test(ua) || /CriOS\//.test(ua)) return `chrome${mobile}`;
  if (/Firefox\//.test(ua)) return `firefox${mobile}`;
  if (/Safari\//.test(ua)) return `safari${mobile}`;
  return `other${mobile}`;
}
