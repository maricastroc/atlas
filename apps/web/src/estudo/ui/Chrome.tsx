"use client";

import type { LonLat, Quake } from "@atlas/core";
import { Fragment, type ReactNode } from "react";
import { ago, coordinates, lightLine, magnitude, solarClock, utcClock, utcDate } from "../format";
import { BASIS_LABEL, type Basis, type Moment } from "../moments";

export function BasisMark({ basis }: { basis: Basis }) {
  return <i className={`basis basis-${basis}`} role="img" aria-label={BASIS_LABEL[basis]} />;
}

export function Wordmark({ fraction, angle }: { fraction: number; angle: number }) {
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
    </header>
  );
}

export function Readout({ time, live, realNow, zoneLabel, zoneClock, onLive }: { time: number; live: boolean; realNow: number; zoneLabel: string; zoneClock: string; onLive: () => void }) {
  return (
    <section className="hora">
      <span className="hora-utc">
        {utcDate(time)} · {utcClock(time)} UTC
      </span>
      <span className="hora-local">
        {zoneClock} {zoneLabel}
      </span>
      {live ? (
        <span className="hora-state">
          <i aria-hidden /> Agora
        </span>
      ) : (
        <button type="button" className="hora-state hora-back" onClick={onLive}>
          {Math.abs(realNow - time) > 400 * 86_400_000 ? "No arquivo · voltar para agora" : "Voltar para agora"}
        </button>
      )}
    </section>
  );
}

export function Kicker({ moment, realNow }: { moment: Moment; realNow: number }) {
  return (
    <p className="kicker">
      <span>{moment.kind}</span>
      <span>{moment.archive ? "1º jan 2024" : ago(realNow - moment.time)}</span>
      <span>{moment.region}</span>
    </p>
  );
}

export function Facts({ moment }: { moment: Moment }) {
  return (
    <ul className="facts">
      {moment.facts.map((fact) => (
        <li key={fact.figure + fact.text}>
          <b>{fact.figure}</b>
          <span>
            <BasisMark basis={fact.basis} />
            {fact.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function BasisLegend({ bases }: { bases: Basis[] }) {
  return (
    <p className="basis-legend">
      {bases.map((basis) => (
        <span key={basis}>
          <BasisMark basis={basis} />
          {BASIS_LABEL[basis]}
        </span>
      ))}
    </p>
  );
}

export function Rail({ moments, activeId, realNow, onOpen }: { moments: Moment[]; activeId: string | null; realNow: number; onOpen: (moment: Moment) => void }) {
  return (
    <nav className="rail" aria-label="Momentos">
      <p className="rail-title">Momentos das últimas 24 horas</p>
      <ol>
        {moments.map((moment) => (
          <li key={moment.id} className={moment.archive ? "rail-archive" : undefined}>
            <button type="button" className="rail-item" aria-current={moment.id === activeId} onClick={() => onOpen(moment)}>
              <span className="rail-numeral">{moment.numeral}</span>
              <span className="rail-text">
                <span className="rail-kind">
                  {moment.tag} · {moment.archive ? "2024" : ago(realNow - moment.time)}
                </span>
                <span className="rail-name">{moment.title}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function withNotes(text: string): ReactNode[] {
  return text.split(/(\[\d\])/).map((part, i) => {
    const match = /^\[(\d)\]$/.exec(part);
    return match ? <sup key={i}>{match[1]}</sup> : <Fragment key={i}>{part}</Fragment>;
  });
}

export function Sheet({ moment, open, plateLine, onClose }: { moment: Moment | null; open: boolean; plateLine: string; onClose: () => void }) {
  return (
    <aside className="sheet" data-atlas-theme="prancha" data-open={open} aria-hidden={!open}>
      {moment && (
        <div className="sheet-inner">
          <header className="sheet-head">
            <span>Atlas</span>
            <span>
              {moment.plateNumber} · {moment.region}
            </span>
          </header>
          <p className="kicker">
            <span>{moment.kind}</span>
            <span>{plateLine}</span>
          </p>
          <h2 className="sheet-title">{moment.title}</h2>
          <p className="sheet-lede">{moment.lede}</p>
          <div className="sheet-body">
            {moment.body.map((paragraph) => (
              <p key={paragraph}>{withNotes(paragraph)}</p>
            ))}
          </div>
          <dl className="sheet-figures">
            {moment.facts.map((fact) => (
              <div key={fact.figure + fact.text}>
                <dt>{fact.figure}</dt>
                <dd>
                  {fact.text}
                  <sup>{moment.notes.findIndex((note) => note.basis === fact.basis) + 1 || ""}</sup>
                </dd>
              </div>
            ))}
          </dl>
          <ol className="sheet-notes">
            {moment.notes.map((note) => (
              <li key={note.basis}>
                <BasisMark basis={note.basis} />
                <span>
                  <b>{BASIS_LABEL[note.basis]}.</b> {note.text}
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="action action-quiet" onClick={onClose} tabIndex={open ? 0 : -1}>
            Voltar para a vigília
          </button>
        </div>
      )}
    </aside>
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
