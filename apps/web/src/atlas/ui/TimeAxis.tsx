"use client";

import { HOUR, MINUTE, type Clock, type Quake } from "@atlas/core";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatDayLocal, formatHourLocal, formatShortUtc } from "../format";

interface Props {
  clock: Clock;
  anchor: number;
  quakes: Quake[];
  time: number;
  live: boolean;
  playing: boolean;
  interactive: boolean;
}

const PAST = 24 * HOUR;
const FUTURE = 3 * HOUR;
const HEIGHT = 56;
const BASE = 38;

interface TrackProps {
  min: number;
  max: number;
  width: number;
  anchor: number;
  quakes: Quake[];
}

const AxisTrack = memo(function AxisTrack({ min, max, width, anchor, quakes }: TrackProps) {
  const x = (t: number) => ((t - min) / (max - min)) * width;
  const ticks = useMemo(() => {
    const first = Math.ceil(min / HOUR) * HOUR;
    const list: { t: number; major: boolean; label: string | null }[] = [];
    for (let t = first; t <= max; t += HOUR) {
      const hour = new Date(t).getHours();
      const major = hour % 6 === 0;
      list.push({ t, major, label: major ? (hour === 0 ? formatDayLocal(t) : formatHourLocal(t)) : null });
    }
    return list;
  }, [min, max]);
  const marks = useMemo(() => quakes.filter((q) => q.time >= min && q.time <= max), [quakes, min, max]);
  const now = x(anchor);
  return (
    <svg className="axis-svg" width={width} height={HEIGHT} aria-hidden>
      <defs>
        <pattern id="future-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" className="hatch" />
        </pattern>
      </defs>
      <rect x={now} y={8} width={Math.max(0, width - now)} height={BASE - 8} fill="url(#future-hatch)" />
      <text x={now + 8} y={18} className="axis-note">
        Previsão
      </text>
      <line x1={0} x2={width} y1={BASE} y2={BASE} className="axis-line" />
      {ticks.map((tick) => (
        <g key={tick.t}>
          <line x1={x(tick.t)} x2={x(tick.t)} y1={BASE} y2={BASE + (tick.major ? 6 : 3)} className="axis-tick" />
          {tick.label && (
            <text x={x(tick.t)} y={BASE + 16} className="axis-label" textAnchor="middle">
              {tick.label}
            </text>
          )}
        </g>
      ))}
      {marks.map((quake) => (
        <line
          key={quake.id}
          x1={x(quake.time)}
          x2={x(quake.time)}
          y1={BASE - 1}
          y2={BASE - 3 - Math.max(0, quake.magnitude - 1.5) * 4.5}
          className="axis-quake"
          style={{ opacity: Math.min(1, 0.25 + quake.magnitude / 7) }}
        />
      ))}
    </svg>
  );
});

export function TimeAxis({ clock, anchor, quakes, time, live, playing, interactive }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const dragging = useRef(false);
  const min = anchor - PAST;
  const max = anchor + FUTURE;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const toTime = useCallback(
    (clientX: number) => {
      const rect = ref.current!.getBoundingClientRect();
      return min + ((clientX - rect.left) / rect.width) * (max - min);
    },
    [min, max],
  );

  const scrub = (clientX: number) => {
    const target = toTime(clientX);
    if (Math.abs(target - clock.realNow()) < 2 * MINUTE) clock.goLive();
    else clock.scrubTo(target);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrub(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) scrub(event.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? HOUR : 10 * MINUTE;
    if (event.key === "ArrowLeft") clock.scrubTo(time - step);
    else if (event.key === "ArrowRight") clock.scrubTo(time + step);
    else if (event.key === "Home") clock.scrubTo(min);
    else if (event.key === "End" || event.key === "Escape") clock.goLive();
    else return;
    event.preventDefault();
  };

  const position = (t: number) => ((t - min) / (max - min)) * width;

  return (
    <div className="axis">
      <div className="axis-controls">
        <button type="button" className="chip-button" onClick={() => (playing ? clock.pause() : clock.play(600))} disabled={!interactive} aria-label={playing ? "Pausar" : "Reproduzir dez minutos por segundo"}>
          {playing ? "Pausar" : "Reproduzir"}
        </button>
        <button type="button" className="chip-button" onClick={() => clock.goLive()} disabled={live || !interactive}>
          Agora
        </button>
      </div>
      <div
        ref={ref}
        className="axis-track"
        style={{ height: HEIGHT }}
        role="slider"
        tabIndex={0}
        aria-label="Eixo do tempo"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(time)}
        aria-valuetext={formatShortUtc(time)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <AxisTrack min={min} max={max} width={width} anchor={anchor} quakes={quakes} />
        <span className="axis-now" style={{ transform: `translate3d(${position(anchor)}px, ${BASE}px, 0)` }} aria-hidden>
          <i />
        </span>
        <span className="axis-head" style={{ transform: `translate3d(${position(time)}px, 0, 0)` }} aria-hidden>
          <i style={{ top: BASE }} />
        </span>
      </div>
    </div>
  );
}
