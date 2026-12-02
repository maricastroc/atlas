export interface TravelTable {
  depths: number[];
  degrees: number[];
  seconds: (number | null)[][];
  slowness: (number | null)[][];
}

export function parseKennettTable(text: string): TravelTable {
  const lines = text.split("\n").filter((line) => line.trim());
  const depths = lines[0]!.trim().split(/\s+/).map(Number);
  const rows = lines.slice(1).map((line) => {
    const values = line.trim().split(/\s+/).map(Number);
    const seconds = depths.map((_, i) => values[1 + 2 * i]! * 60 + values[2 + 2 * i]!);
    const slowness = depths.map((_, i) => values[1 + 2 * depths.length + i]!);
    return { degrees: values[0]!, seconds, slowness };
  });
  return {
    depths,
    degrees: rows.map((row) => row.degrees),
    seconds: depths.map((_, i) => rows.map((row) => row.seconds[i]!)),
    slowness: depths.map((_, i) => rows.map((row) => row.slowness[i]!)),
  };
}

export function joinTables(tables: readonly TravelTable[], maxDegrees: number): TravelTable {
  const degrees = Array.from({ length: maxDegrees + 1 }, (_, i) => i);
  const result: TravelTable = { depths: [], degrees, seconds: [], slowness: [] };
  for (const table of tables) {
    table.depths.forEach((depth, i) => {
      const at = (values: number[] | (number | null)[]) =>
        degrees.map((degree) => {
          const row = table.degrees.indexOf(degree);
          const value = row < 0 ? null : values[row]!;
          return value === null || (value === 0 && degree > 0) ? null : value;
        });
      result.depths.push(depth);
      result.seconds.push(at(table.seconds[i]!));
      result.slowness.push(at(table.slowness[i]!));
    });
  }
  return result;
}

function alongDistance(seconds: readonly (number | null)[], slowness: readonly (number | null)[], degrees: number): number | null {
  const below = Math.floor(degrees);
  let a = below;
  while (a >= 0 && seconds[a] === null) a--;
  let b = below + 1;
  while (b < seconds.length && seconds[b] === null) b++;
  if (a < 0) return null;
  if (degrees === a) return seconds[a]!;
  if (b >= seconds.length) return null;
  const h = b - a;
  const t = (degrees - a) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * seconds[a]! + (t3 - 2 * t2 + t) * h * slowness[a]! + (-2 * t3 + 3 * t2) * seconds[b]! + (t3 - t2) * h * slowness[b]!;
}

export function tableSeconds(table: TravelTable, degrees: number, depthKm: number): number | null {
  if (degrees < 0 || degrees > table.degrees[table.degrees.length - 1]!) return null;
  const depths = table.depths;
  const depth = Math.min(Math.max(depthKm, depths[0]!), depths[depths.length - 1]!);
  let lower = 0;
  while (lower < depths.length - 1 && depths[lower + 1]! <= depth) lower++;
  const upper = Math.min(lower + 1, depths.length - 1);
  const top = alongDistance(table.seconds[lower]!, table.slowness[lower]!, degrees);
  if (depth === depths[lower] || top === null) return top;
  const bottom = alongDistance(table.seconds[upper]!, table.slowness[upper]!, degrees);
  if (bottom === null) return null;
  const w = (depth - table.depths[lower]!) / (table.depths[upper]! - table.depths[lower]!);
  return top + (bottom - top) * w;
}
