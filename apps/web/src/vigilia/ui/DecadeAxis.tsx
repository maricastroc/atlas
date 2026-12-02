"use client";

import { memo, useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { ArchivePoint } from "../data";

const FROM = 1900;
const TO = new Date().getUTCFullYear() + 1;
const YEAR = 365.2425 * 86_400_000;
const start = Date.UTC(FROM, 0, 1);
const span = Date.UTC(TO, 0, 1) - start;

const Stems = memo(function Stems({ points, matches }: { points: ArchivePoint[]; matches: ((point: ArchivePoint) => boolean) | null }) {
  return (
    <svg className="decadas-stems" viewBox={`0 0 1000 40`} preserveAspectRatio="none" aria-hidden>
      <rect x={0} y={0} width={((Date.UTC(1973, 0, 1) - start) / span) * 1000} height={40} className="decadas-sparse" />
      {points.map((point) => {
        const x = ((point.time - start) / span) * 1000;
        const height = Math.min(38, 4 + (point.magnitude - 6) * 11);
        return <line key={point.id} x1={x} x2={x} y1={40} y2={40 - height} className={`decadas-stem decadas-${point.kind}${matches ? (matches(point) ? " decadas-match" : " decadas-context") : ""}`} />;
      })}
    </svg>
  );
});

export function DecadeAxis({ points, matches, year, onYear }: { points: ArchivePoint[]; matches: ((point: ArchivePoint) => boolean) | null; year: number | null; onYear: (year: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const yearAt = (clientX: number) => {
    const rect = track.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return Math.min(TO - 1, Math.floor(FROM + (f * span) / YEAR));
  };
  useEffect(() => {
    const node = cursor.current;
    const host = track.current;
    if (!node || !host) return;
    const place = () => {
      if (year === null) return;
      node.style.transform = `translate3d(${(((Date.UTC(year, 6, 1) - start) / span) * host.clientWidth).toFixed(1)}px, 0, 0)`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(host);
    return () => observer.disconnect();
  }, [year]);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => onYear(yearAt(event.clientX));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = year ?? 2000;
    if (event.key === "ArrowLeft") onYear(Math.max(FROM, current - (event.shiftKey ? 10 : 1)));
    else if (event.key === "ArrowRight") onYear(Math.min(TO - 1, current + (event.shiftKey ? 10 : 1)));
    else return;
    event.preventDefault();
  };
  const decades = Array.from({ length: (TO - FROM) / 10 + 1 }, (_, i) => FROM + i * 10).filter((value) => value < TO);
  return (
    <div className="decadas">
      <p className="luz-caption">
        Terremotos do Arquivo por ano
        <span className="luz-caption-note">A altura das barras indica a magnitude. Em âmbar, os que tiveram uma sequência de réplicas.</span>
      </p>
      <div ref={track} className="decadas-track" role="slider" tabIndex={0} aria-label="Linha do tempo do Arquivo, por ano" aria-valuemin={FROM} aria-valuemax={TO - 1} aria-valuenow={year ?? undefined} onPointerDown={onPointerDown} onKeyDown={onKeyDown}>
        <Stems points={points} matches={matches} />
        <div className="decadas-ticks" aria-hidden>
          {decades.map((value) => (
            <span key={value} style={{ left: `${(((Date.UTC(value, 0, 1) - start) / span) * 100).toFixed(2)}%` }}>
              <em>{value}</em>
            </span>
          ))}
        </div>
        <div ref={cursor} className="decadas-cursor" data-on={year !== null} aria-hidden>
          <b />
          <span>{year}</span>
        </div>
      </div>
    </div>
  );
}
