import { computeFrame, stationTrack, syntheticClockSeconds, syntheticHeads, type Clock, type FrameState, type Orbit, type StationTrack, type SyntheticTracks } from "@atlas/core";
import type { GlobeEngine } from "../engines/types";

export interface LoopHooks {
  beforeUpdate?(now: number): void;
  afterUpdate?(now: number, frame: FrameState): void;
}

export function startLoop(engine: GlobeEngine, clock: Clock, station: Orbit | null, tracks: SyntheticTracks | null, hooks: LoopHooks[]): () => void {
  let handle = 0;
  let track: StationTrack | null = null;
  const heads = tracks ? new Float32Array(tracks.phases.length * 2) : null;
  const tick = (now: number) => {
    handle = requestAnimationFrame(tick);
    for (const hook of hooks) hook.beforeUpdate?.(now);
    const time = clock.now();
    const frame = computeFrame(time, station);
    if (station && (!track || Math.abs(time - track.center) > 30_000)) track = stationTrack(station, time);
    const trackClock = tracks ? syntheticClockSeconds(time, tracks.options.loopSeconds) : 0;
    if (tracks && heads) syntheticHeads(tracks, trackClock, heads);
    engine.update({ frame, stationTrack: track, trackClock, heads, realTime: now });
    for (const hook of hooks) hook.afterUpdate?.(now, frame);
  };
  handle = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(handle);
}
