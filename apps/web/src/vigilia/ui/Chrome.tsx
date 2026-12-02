"use client";

import type { Basis } from "@atlas/domain";
import type { LonLat, Quake } from "@atlas/core";
import { BasisMark } from "../../identity/BasisMark";
import { BASIS, type Category } from "../../identity/words";
import { ago, coordinates, lightLine, magnitude, solarClock, utcClock, utcDate } from "../format";

export function CategoryLabel({ category }: { category: Category }) {
  return (
    <p className="categoria" data-category={category.id}>
      <svg className="categoria-mark" viewBox="-10 -10 20 20" width="20" height="20" aria-hidden>
        <circle r="7.5" className="categoria-halo" />
        <circle r="5" className="categoria-ring" />
        <circle r="1.8" className="categoria-core" />
      </svg>
      {category.name}
    </p>
  );
}

export function Wordmark({ fraction, angle, children }: { fraction: number; angle: number; children?: React.ReactNode }) {
  const r = 7;
  const k = 2 * fraction - 1;
  const rx = Math.max(0.01, Math.abs(k) * r);
  const path = `M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 1 : 0} 0 ${-r} Z`;
  return (
    <header className="wordmark">
      <svg viewBox="-9 -9 18 18" width="20" height="20" aria-hidden>
        <circle r={r} className="phase-dark" />
        <path d={path} className="phase-lit" transform={`rotate(${angle.toFixed(0)})`} />
        <circle r={r} className="phase-rim" />
      </svg>
      <span className="wordmark-name">Atlas</span>
      <span className="wordmark-sub">o planeta agora</span>
      {children}
    </header>
  );
}

export function Readout({ time, live, realNow, zoneLabel, zoneClock, onLive, staleSince = null }: { time: number; live: boolean; realNow: number; zoneLabel: string | null; zoneClock: string; onLive: () => void; staleSince?: number | null }) {
  return (
    <section className="hora">
      <span className="hora-utc">
        {utcDate(time)} · {utcClock(time)} UTC
      </span>
      {zoneLabel && (
        <span className="hora-local">
          {zoneClock} {zoneLabel}
        </span>
      )}
      {live && staleSince !== null ? (
        <span className="hora-state hora-stale">Últimos registros {ago(realNow - staleSince)}</span>
      ) : live ? (
        <span className="hora-state">
          <i aria-hidden /> Agora
        </span>
      ) : (
        <button type="button" className="hora-state hora-back" onClick={onLive}>
          {Math.abs(realNow - time) > 400 * 86_400_000 && <span className="hora-back-where">No Arquivo · </span>}
          Voltar para agora
        </button>
      )}
    </section>
  );
}

export function BasisLegend({ bases }: { bases: Basis[] }) {
  return (
    <p className="basis-legend">
      {bases.map((basis) => (
        <span key={basis}>
          <BasisMark basis={basis} />
          {BASIS[basis]}
        </span>
      ))}
    </p>
  );
}

export interface ProbeState {
  x: number;
  y: number;
  position: LonLat;
  quake: Quake | null;
  elevation: number;
  rising: boolean;
  time: number;
}

export function Probe({ probe }: { probe: ProbeState | null }) {
  if (!probe) return <div className="probe" data-on="false" aria-hidden />;
  const [state, sun] = lightLine(probe.elevation, probe.rising);
  const flip = typeof window !== "undefined" && probe.x > window.innerWidth - 620;
  return (
    <div className="probe" data-on="true" data-flip={flip} style={{ transform: `translate3d(${probe.x}px, ${probe.y}px, 0)` }} aria-hidden>
      <i className="probe-reticle" />
      <div className="probe-label">
        {probe.quake ? (
          <>
            <span className="probe-strong">
              <BasisMark basis="observed" />
              Magnitude {magnitude(probe.quake.magnitude)} · {utcClock(probe.quake.time).slice(0, 5)} UTC
            </span>
            <span className="probe-code">
              {Math.round(probe.quake.depthKm)} km de profundidade · {ago(probe.time - probe.quake.time)}
            </span>
          </>
        ) : (
          <>
            <span className="probe-code">{coordinates(probe.position)}</span>
            <span className="probe-strong">
              <BasisMark basis="calculated" />
              {state} · {solarClock(probe.time, probe.position[0])} pelo Sol
            </span>
            <span className="probe-code">{sun}</span>
          </>
        )}
      </div>
    </div>
  );
}
