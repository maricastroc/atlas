"use client";

import { Fragment, type ReactNode } from "react";
import { BasisMark } from "../../identity/BasisMark";
import { BASIS } from "../../identity/words";
import { ago } from "../../vigilia/format";
import type { Moment } from "../moments";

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
                  <b>{BASIS[note.basis]}.</b> {note.text}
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

