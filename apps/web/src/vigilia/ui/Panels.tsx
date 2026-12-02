"use client";

import { angularDistance, DEG, EARTH_RADIUS_KM, type LonLat } from "@atlas/core";
import type { Basis, Fact, MomentKind } from "@atlas/domain";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ago } from "../format";
import { BasisMark } from "../../identity/BasisMark";
import { BASIS, CATEGORY, KIND, NUMERALS } from "../../identity/words";
import { magnitude } from "../format";
import type { ArchiveMode, MomentPage, MomentSummary, PlaceResult, RegionData } from "../data";
import { placeCount, placeKind } from "./PlaceSearch";

export { KIND };
export const numeral = (index: number) => NUMERALS[index] ?? String(index + 1);

const dateLabel = (time: number, timeZone: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone }).format(time).replace(/\./g, "").replace(/ de /g, " ");
export const whenLabel = (time: number, archive: boolean, realNow: number, timeZone = "UTC") => (archive ? dateLabel(time, timeZone) : ago(realNow - time));

export function Kicker({ kind, time, archive, country, realNow, timeZone }: { kind: MomentKind; time: number; archive: boolean; country: string | null; realNow: number; timeZone?: string }) {
  return (
    <p className="kicker">
      <span>{archive ? "Arquivo" : KIND[kind]}</span>
      {archive && <span>{KIND[kind]}</span>}
      <span>{whenLabel(time, archive, realNow, timeZone)}</span>
      {country && <span>{country}</span>}
    </p>
  );
}

export function Highlights({ facts }: { facts: Fact[] }) {
  return (
    <ul className="facts">
      {facts.map((fact) => (
        <li key={fact.id}>
          <b>{fact.display}</b>
          <span>
            <BasisMark basis={fact.basis} hidden />
            {fact.label}
            <em className="basis-name"> · {BASIS[fact.basis].toLowerCase()}</em>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Rail({ moments, onThisDay, activeId, realNow, onOpen, onArchive }: { moments: MomentSummary[]; onThisDay: MomentSummary | null; activeId: string | null; realNow: number; onOpen: (moment: MomentSummary) => void; onArchive: () => void }) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const check = () => list.toggleAttribute("data-scroll", list.scrollHeight > list.clientHeight + 1);
    const observer = new ResizeObserver(check);
    observer.observe(list);
    check();
    return () => observer.disconnect();
  }, [moments, onThisDay]);
  return (
    <nav className="rail" aria-label={CATEGORY.recent}>
      {moments.length > 0 && <p className="rail-title">{CATEGORY.recent}</p>}
      <ol ref={listRef}>
        {moments.map((moment, index) => (
          <li key={moment.id}>
            <button type="button" className="rail-item" aria-current={moment.id === activeId} aria-label={`Momento ${numeral(index)}: ${moment.title}`} onClick={() => onOpen(moment)}>
              <span className="rail-numeral" aria-hidden>{numeral(index)}</span>
              <span className="rail-text">
                <span className="rail-kind">
                  <span>{KIND[moment.kind]}</span>
                  <span>
                    magnitude {magnitude(moment.magnitude)} · {moment.stage === "ongoing" ? "em andamento" : ago(realNow - moment.time)}
                  </span>
                </span>
                <span className="rail-name">{moment.title}</span>
              </span>
            </button>
          </li>
        ))}
        {onThisDay && (
          <li className="rail-archive">
            <button type="button" className="rail-item" aria-current={onThisDay.id === activeId} aria-label={`Neste dia em ${new Date(onThisDay.time).getUTCFullYear()}: ${onThisDay.title}`} onClick={() => onOpen(onThisDay)}>
              <span className="rail-numeral" aria-hidden>∗</span>
              <span className="rail-short" aria-hidden>Neste dia</span>
              <span className="rail-text">
                <span className="rail-kind">
                  <span>Neste dia em {new Date(onThisDay.time).getUTCFullYear()}</span>
                  <span>magnitude {magnitude(onThisDay.magnitude)}</span>
                </span>
                <span className="rail-name">{onThisDay.title}</span>
              </span>
            </button>
          </li>
        )}
      </ol>
      <button type="button" className="action rail-open" onClick={onArchive}>
        <span className="rail-open-long">Os maiores terremotos desde 1900</span>
        <span className="rail-open-short">Arquivo</span>
      </button>
    </nav>
  );
}

function groupedNotes(facts: Fact[]) {
  const groups = new Map<string, { basis: Basis; labels: string[] }>();
  for (const fact of facts) {
    if (!fact.detail || !fact.label) continue;
    const group = groups.get(fact.detail);
    if (group) {
      if (!group.labels.includes(fact.label)) group.labels.push(fact.label);
    } else groups.set(fact.detail, { basis: fact.basis, labels: [fact.label] });
  }
  return [...groups].map(([detail, group]) => ({ detail, basis: group.basis, title: group.labels.join(", ") }));
}

export interface PlateStep {
  id: string;
  title: string;
  time: number;
  timeZone: string;
}

const yearOf = (time: number, timeZone: string) => new Intl.DateTimeFormat("pt-BR", { year: "numeric", timeZone }).format(time);
const nearbyKm = (from: LonLat, to: LonLat) => `${(Math.max(10, Math.round((angularDistance(from, to) * DEG * EARTH_RADIUS_KM) / 10) * 10)).toLocaleString("pt-BR")} km`;

export function Sheet({
  page,
  open,
  realNow,
  nearby,
  previous,
  onNearby,
  onPrevious,
  onClose,
}: {
  page: MomentPage | null;
  open: boolean;
  realNow: number;
  nearby: MomentSummary[];
  previous: PlateStep | null;
  onNearby: (moment: MomentSummary) => void;
  onPrevious: () => void;
  onClose: () => void;
}) {
  const description = page?.description;
  return (
    <aside className="sheet" data-atlas-theme="prancha" data-open={open} aria-hidden={!open} inert={!open}>
      {page && description && (
        <div className="sheet-inner">
          <header className="sheet-head">
            <span>Atlas</span>
            <span>{description.place}</span>
            <button type="button" className="sheet-close" onClick={onClose} tabIndex={open ? 0 : -1}>
              Voltar ao globo
            </button>
          </header>
          {previous && (
            <button type="button" className="sheet-previous" onClick={onPrevious} tabIndex={open ? 0 : -1}>
              <span className="sheet-previous-label">
                <span aria-hidden>← </span>Prancha anterior
              </span>
              <span className="sheet-previous-name">
                <span className="nearby-year">{yearOf(previous.time, previous.timeZone)}</span> {previous.title}
              </span>
            </button>
          )}
          <Kicker kind={page.moment.kind} time={page.moment.anchor.time} archive={page.archive} country={description.country ?? null} realNow={realNow} timeZone={description.timeZone} />
          <h2 className="sheet-title" tabIndex={-1}>
            {description.title}
          </h2>
          <p className="sheet-lede">{description.lede}</p>
          <div className="sheet-body">
            {description.paragraphs.map((paragraph) => (
              <p key={paragraph.text}>
                <span className="sheet-bases">
                  {paragraph.bases.map((basis) => (
                    <BasisMark key={basis} basis={basis} />
                  ))}
                </span>
                {paragraph.text}
              </p>
            ))}
          </div>
          <dl className="sheet-figures">
            {description.highlights.map((fact) => (
              <div key={fact.id}>
                <dt>{fact.display}</dt>
                <dd>
                  <BasisMark basis={fact.basis} />
                  {fact.label}
                </dd>
              </div>
            ))}
          </dl>
          {nearby.length > 0 && (
            <section className="sheet-nearby" aria-labelledby="sheet-nearby-title">
              <h3 id="sheet-nearby-title">Antes, nesta área</h3>
              <p className="sheet-nearby-note">Os maiores terremotos do Arquivo num raio de 300 km.</p>
              <ol>
                {nearby.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => onNearby(item)} tabIndex={open ? 0 : -1}>
                      <span className="nearby-year">{yearOf(item.time, item.timeZone)}</span>
                      <span className="nearby-name">{item.title}</span>
                      <span className="nearby-meta">
                        magnitude {magnitude(item.magnitude)} · a {nearbyKm(page.moment.anchor.position, item.position)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <ul className="sheet-notes sheet-sources">
            {groupedNotes(description.facts).map((note) => (
              <li key={note.detail}>
                <BasisMark basis={note.basis} />
                <span>
                  <b>{note.title.charAt(0).toUpperCase() + note.title.slice(1)}.</b> {note.detail} <em>{BASIS[note.basis]}.</em>
                </span>
              </li>
            ))}
          </ul>
          <div className="actions">
            <Link className="action" href={`/momentos/${encodeURIComponent(page.moment.id)}`} tabIndex={open ? 0 : -1}>
              Página do momento
            </Link>
            <button type="button" className="action action-quiet" onClick={onClose} tabIndex={open ? 0 : -1}>
              Voltar ao globo
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

const MAGNITUDES = [6.5, 7, 7.5, 8];

const monthName = (month: number) => new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, month - 1, 1));

export function archiveTitle(mode: ArchiveMode, minMagnitude: number): string {
  const floor = minMagnitude.toLocaleString("pt-BR");
  if (mode.mode === "year") return `Os maiores terremotos de ${mode.year}`;
  if (mode.mode === "day") return `Neste dia, ${mode.day} de ${monthName(mode.month)}`;
  if (mode.mode === "place") return `Num raio de 300 km de ${mode.label}`;
  if (mode.mode === "region") return mode.place.kind === "city" ? `Num raio de 300 km de ${mode.place.name}` : mode.place.name;
  return `Os maiores terremotos desde 1900, com magnitude ${floor} ou mais`;
}

export function archiveHint(mode: ArchiveMode, minMagnitude: number): string {
  const floor = minMagnitude.toLocaleString("pt-BR");
  if (mode.mode === "region") return mode.year === null ? `Os maiores terremotos desde 1900, com magnitude ${floor} ou mais. Selecione um ano na linha do tempo para explorá-lo.` : `Os maiores terremotos de ${mode.year}, com magnitude ${floor} ou mais.`;
  if (mode.mode === "place") return "Selecione outro ponto do globo para mudar o lugar.";
  if (mode.mode === "day") return `Terremotos de magnitude ${floor} ou mais que aconteceram num ${mode.day} de ${monthName(mode.month)}, de 1900 até hoje.`;
  return "Selecione um ponto do globo ou um ano na linha do tempo para explorar o Arquivo.";
}

function placeRule(place: PlaceResult): string {
  if (place.kind === "country") return "Os terremotos são associados ao país da cidade de referência. Quando não há um país identificado, são associados ao país costeiro mais próximo, desde que estejam a até 300 km da costa.";
  if (place.kind === "sea") return "Entram os terremotos com epicentro dentro dos limites deste mar, segundo o Natural Earth.";
  return `Entram os terremotos com epicentro a até 300 km de ${place.name}.`;
}

export function ArchivePanel({
  mode,
  minMagnitude,
  items,
  loading,
  failed,
  onMode,
  onMagnitude,
  onOpen,
  onClose,
  hovered,
  picked,
  onHover,
  onPick,
  region,
  realNow,
  onOpenRecent,
  onYear,
  onClearPlace,
}: {
  mode: ArchiveMode;
  minMagnitude: number;
  items: MomentSummary[];
  loading: boolean;
  failed: boolean;
  onMode: (mode: ArchiveMode) => void;
  onMagnitude: (value: number) => void;
  onOpen: (moment: MomentSummary) => void;
  onClose: () => void;
  hovered: string | null;
  picked: string | null;
  onHover: (id: string | null) => void;
  onPick: (moment: MomentSummary) => void;
  region: RegionData | null;
  realNow: number;
  onOpenRecent: (moment: MomentSummary) => void;
  onYear: (year: number | null) => void;
  onClearPlace: () => void;
}) {
  const today = new Date();
  const place = mode.mode === "region" ? mode.place : null;
  const recent = mode.mode === "region" && mode.year === null && region?.place.id === mode.place.id ? region.recent : [];
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (picked) list.current?.querySelector('[data-picked="true"]')?.scrollIntoView({ block: "nearest" });
  }, [picked]);
  return (
    <section className="arquivo-panel">
      <p className="kicker">
        <span>Arquivo</span>
        {place ? <span>{placeKind(place)}</span> : <span>Catálogo do USGS desde 1900</span>}
        {place && <span>{placeCount(place.count, place.kind === "city", false)}</span>}
      </p>
      <h1 className="arquivo-title">{archiveTitle(mode, minMagnitude)}</h1>
      {mode.mode === "region" ? (
        <div className="arquivo-modes" role="group" aria-label="Período">
          <button type="button" className="chip" aria-pressed={mode.year === null} onClick={() => onYear(null)}>
            Desde 1900
          </button>
          {mode.year !== null && (
            <button type="button" className="chip" aria-pressed="true">
              {mode.year}
            </button>
          )}
          <button type="button" className="arquivo-clear" onClick={onClearPlace}>
            Todos os lugares
          </button>
          <span className="arquivo-hint">{archiveHint(mode, minMagnitude)}</span>
        </div>
      ) : (
      <div className="arquivo-modes" role="group" aria-label="O que mostrar">
        <button type="button" className="chip" aria-pressed={mode.mode === "top"} onClick={() => onMode({ mode: "top" })}>
          Os maiores
        </button>
        <button type="button" className="chip" aria-pressed={mode.mode === "day"} onClick={() => onMode({ mode: "day", month: today.getMonth() + 1, day: today.getDate() })}>
          Neste dia
        </button>
        <span className="arquivo-hint">{archiveHint(mode, minMagnitude)}</span>
      </div>
      )}
      <div className="arquivo-filters" role="group" aria-label="Magnitude mínima">
        <span className="arquivo-filters-label" aria-hidden>
          Magnitude
        </span>
        {MAGNITUDES.map((value) => (
          <button key={value} type="button" className="chip" aria-pressed={minMagnitude === value} onClick={() => onMagnitude(value)}>
            {value.toLocaleString("pt-BR")}+
          </button>
        ))}
      </div>
      <ol ref={list} className="arquivo-list" data-loading={loading}>
        {failed && <li className="arquivo-empty">O Arquivo não respondeu. Tente de novo em instantes.</li>}
        {recent.length > 0 && <li className="arquivo-section">Recentes</li>}
        {recent.map((item) => (
          <li key={item.id} className="arquivo-recent">
            <button type="button" className="rail-item" onClick={() => onOpenRecent(item)}>
              <span className="rail-numeral" aria-hidden>·</span>
              <span className="rail-text">
                <span className="rail-kind">
                  <span>{KIND[item.kind]}</span>
                  <span>
                    magnitude {magnitude(item.magnitude)} · {whenLabel(item.time, false, realNow)}
                  </span>
                </span>
                <span className="rail-name">{item.title}</span>
              </span>
            </button>
          </li>
        ))}
        {recent.length > 0 && <li className="arquivo-section">Os maiores desde 1900</li>}
        {items.length === 0 && !loading && !failed && <li className="arquivo-empty">Nenhum terremoto do Arquivo com esses filtros.</li>}
        {items.map((item, index) => (
          <li key={item.id} data-picked={item.id === picked} onMouseEnter={() => onHover(item.id)} onMouseLeave={() => onHover(null)}>
            <button
              type="button"
              className="rail-item"
              data-hover={item.id === hovered || item.id === picked}
              aria-expanded={item.id === picked}
              onFocus={() => onHover(item.id)}
              onBlur={() => onHover(null)}
              onClick={() => onPick(item)}
            >
              <span className="rail-numeral" aria-hidden>{numeral(index)}</span>
              <span className="rail-text">
                <span className="rail-kind">
                  <span>{KIND[item.kind]}</span>
                  <span>
                    magnitude {magnitude(item.magnitude)} · {whenLabel(item.time, true, 0, item.timeZone)}
                  </span>
                </span>
                <span className="rail-name">{item.title}</span>
              </span>
            </button>
            {item.id === picked && (
              <button type="button" className="action arquivo-open" onClick={() => onOpen(item)} onFocus={() => onHover(item.id)} onBlur={() => onHover(null)}>
                Ver o momento
              </button>
            )}
          </li>
        ))}
      </ol>
      <details className="arquivo-about">
        <summary>Sobre os dados</summary>
        {place && (
          <p className="arquivo-note">
            <BasisMark basis="calculated" />
            {placeRule(place)}
          </p>
        )}
        <p className="arquivo-note">
          <BasisMark basis="observed" />
          Entre 1900 e 1972, o catálogo histórico utilizado inclui apenas terremotos de magnitude 6,5 ou superior.
        </p>
      </details>
      <button type="button" className="action action-quiet" onClick={onClose}>
        Voltar para agora
      </button>
    </section>
  );
}
