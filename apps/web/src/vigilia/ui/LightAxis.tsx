"use client";

import { sunElevationAt, type LonLat } from "@atlas/core";
import { memo, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { lightColor } from "../../identity/light";
import type { Basis } from "@atlas/domain";

export interface AxisMark {
  key: string;
  time: number;
  magnitude: number;
  basis: Basis;
  numeral?: string;
  momentId?: string;
  label?: string;
}

export interface AxisTick {
  time: number;
  label: string | null;
}

export interface AxisHandle {
  setTime(time: number): void;
}

interface Props {
  min: number;
  max: number;
  now: number | null;
  place: LonLat;
  theme: string;
  marks: AxisMark[];
  ticks: AxisTick[];
  caption: string;
  note?: string | null;
  nowLabel: string;
  flag: string;
  flagNote?: string | null;
  step: number;
  handle: Ref<AxisHandle>;
  onScrub: (time: number) => void;
  onMoment: (id: string) => void;
  valueTime?: ((value: number) => number | null) | null;
}

const SAMPLES = 108;
const CHAR = { data: 7.3, label: 9.6 };
const GAP = 10;

function shownLabels(ticks: AxisTick[], now: number | null, nowLabel: string, min: number, span: number, width: number): Set<number> {
  const shown = new Set<number>();
  if (!width) return new Set(ticks.map((tick) => tick.time));
  const taken: [number, number][] = [];
  const fits = (center: number, size: number) => center - size / 2 >= -GAP && center + size / 2 <= width + GAP && taken.every(([a, b]) => center + size / 2 + GAP <= a || center - size / 2 - GAP >= b);
  if (now !== null) {
    const center = ((now - min) / span) * width;
    const size = nowLabel.length * CHAR.label;
    taken.push([center - size / 2, center + size / 2]);
  }
  for (const tick of ticks) {
    if (!tick.label) continue;
    const center = ((tick.time - min) / span) * width;
    const size = tick.label.length * CHAR.data;
    if (!fits(center, size)) continue;
    taken.push([center - size / 2, center + size / 2]);
    shown.add(tick.time);
  }
  return shown;
}

export const LightAxis = memo(function LightAxis({ min, max, now, place, theme, marks, ticks, caption, note = null, nowLabel, flag, flagNote = null, step, handle, onScrub, onMoment, valueTime = null }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const width = useRef(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const current = useRef(min);
  const dragging = useRef(false);
  const span = max - min;
  const percent = (time: number) => `${(((time - min) / span) * 100).toFixed(3)}%`;

  const place0 = place[0];
  const place1 = place[1];
  const ribbon = useMemo(() => {
    const stops: string[] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const value = min + (span * i) / SAMPLES;
      const time = valueTime ? valueTime(value) : value;
      stops.push(`${time === null ? "var(--rule)" : lightColor(sunElevationAt([place0, place1], time), theme)} ${((i / SAMPLES) * 100).toFixed(2)}%`);
    }
    return `linear-gradient(to right, ${stops.join(", ")})`;
  }, [min, span, place0, place1, theme, valueTime]);

  const moveHead = () => {
    const node = headRef.current;
    if (!node) return;
    const f = Math.min(1, Math.max(0, (current.current - min) / span));
    node.style.transform = `translate3d(${(f * width.current).toFixed(1)}px, 0, 0)`;
    const label = node.querySelector<HTMLElement>(".luz-flag");
    const flip = label ? f * width.current + label.offsetWidth > width.current + 8 : false;
    if (node.dataset.flip !== String(flip)) node.dataset.flip = String(flip);
  };

  useImperativeHandle(handle, () => ({
    setTime(time: number) {
      if (Math.abs(time - current.current) < span / 4000) return;
      current.current = time;
      moveHead();
    },
  }));

  useEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      width.current = entry!.contentRect.width;
      setTrackWidth(Math.round(entry!.contentRect.width));
      moveHead();
    });
    observer.observe(node);
    return () => observer.disconnect();
  });

  const labeled = useMemo(() => shownLabels(ticks, now !== null && now <= max ? now : null, nowLabel, min, span, trackWidth), [ticks, now, max, nowLabel, min, span, trackWidth]);

  const timeAt = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return min + Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * span;
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onScrub(timeAt(event.clientX));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) onScrub(timeAt(event.clientX));
  };
  const onPointerUp = () => {
    dragging.current = false;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const jump = event.shiftKey ? step * 6 : step;
    if (event.key === "ArrowLeft") onScrub(Math.max(min, current.current - jump));
    else if (event.key === "ArrowRight") onScrub(Math.min(max, current.current + jump));
    else if (event.key === "Home") onScrub(min);
    else if (event.key === "End") onScrub(now ?? max);
    else return;
    event.preventDefault();
  };

  return (
    <div className="luz">
      <p className="luz-caption">
        {caption}
        {note && <span className="luz-caption-note">{note}</span>}
      </p>
      <div ref={trackRef} className="luz-track" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        <div
          className="luz-slider"
          role="slider"
          tabIndex={0}
          aria-label="Linha do tempo"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={Math.round(current.current)}
          aria-valuetext={flagNote ? `${flag}, ${flagNote}` : flag}
          onKeyDown={onKeyDown}
        />
        <div className="luz-stems" aria-hidden>
          {marks.map((mark) =>
            mark.numeral ? null : <i key={mark.key} className={`stem stem-${mark.basis}`} style={{ left: percent(mark.time), height: `${Math.min(30, Math.max(3, (mark.magnitude - 2) * 5.6)).toFixed(1)}px` }} />,
          )}
        </div>
        {marks.map((mark) =>
          mark.numeral && mark.momentId ? (
            <button key={mark.key} type="button" className="stem-moment" style={{ left: percent(mark.time) }} aria-label={mark.label ? `Momento ${mark.numeral}: ${mark.label}` : `Momento ${mark.numeral}`} onClick={() => onMoment(mark.momentId!)}>
              <span aria-hidden>{mark.numeral}</span>
              <i style={{ height: `${Math.min(30, Math.max(3, (mark.magnitude - 2) * 5.6)).toFixed(1)}px` }} />
            </button>
          ) : null,
        )}
        <div className="luz-ribbon" style={{ background: ribbon }} aria-hidden>
          {now !== null && now < max && <div className="luz-future" style={{ left: percent(now) }} />}
        </div>
        <div className="luz-ticks" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick.time} className={tick.label ? "tick tick-major" : "tick"} style={{ left: percent(tick.time) }}>
              {tick.label && labeled.has(tick.time) && <em>{tick.label}</em>}
            </span>
          ))}
          {now !== null && now <= max && (
            <span className="tick tick-now" style={{ left: percent(now) }}>
              <em>{nowLabel}</em>
            </span>
          )}
        </div>
        <div ref={headRef} className="luz-head" aria-hidden>
          <b />
          <span className="luz-flag">
            {flag}
            {flagNote && <em className="luz-flag-note"> · {flagNote}</em>}
          </span>
        </div>
      </div>
    </div>
  );
});
