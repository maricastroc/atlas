type Stop = [elevation: number, color: [number, number, number]];

const RAMPS: Record<string, Stop[]> = {
  vigilia: [
    [-18, [9, 16, 38]],
    [-12, [18, 28, 68]],
    [-6, [58, 46, 108]],
    [-2.5, [150, 84, 112]],
    [0, [236, 136, 92]],
    [3, [255, 194, 124]],
    [9, [246, 226, 190]],
    [28, [241, 236, 226]],
  ],
  prancha: [
    [-18, [18, 30, 58]],
    [-12, [34, 48, 84]],
    [-6, [82, 88, 124]],
    [-2.5, [170, 134, 128]],
    [0, [224, 160, 108]],
    [3, [246, 200, 96]],
    [9, [248, 232, 190]],
    [28, [250, 246, 236]],
  ],
};

export function lightColor(elevation: number, theme: string): string {
  const ramp = RAMPS[theme] ?? RAMPS.vigilia!;
  if (elevation <= ramp[0]![0]) return `rgb(${ramp[0]![1].join(",")})`;
  for (let i = 1; i < ramp.length; i++) {
    const [e1, c1] = ramp[i]!;
    const [e0, c0] = ramp[i - 1]!;
    if (elevation <= e1) {
      const f = (elevation - e0) / (e1 - e0);
      return `rgb(${c0.map((value, k) => Math.round(value + (c1[k]! - value) * f)).join(",")})`;
    }
  }
  return `rgb(${ramp[ramp.length - 1]![1].join(",")})`;
}
