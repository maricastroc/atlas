"use client";

import type { Basis, Fact, MomentKind } from "@atlas/domain";
import Link from "next/link";
import { ago } from "../../estudo/format";
import { BasisMark } from "../../estudo/ui/Chrome";
import type { ArchiveMode, MomentPage, MomentSummary } from "../data";

export const KIND: Record<MomentKind, string> = { notable: "Notável", sequence: "Sequência", swarm: "Enxame" };
const BASIS: Record<Basis, string> = { observed: "Observado", calculated: "Calculado", approximate: "Reconstrução aproximada" };
const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const numeral = (index: number) => NUMERALS[index] ?? String(index + 1);

const dateLabel = (time: number, timeZone: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone }).format(time).replace(/\./g, "").replace(/ de /g, " ");
export const whenLabel = (time: number, archive: boolean, realNow: number, timeZone = "UTC") => (archive ? dateLabel(time, timeZone) : ago(realNow - time));

export function Kicker({ kind, time, archive, place, realNow, timeZone }: { kind: MomentKind; time: number; archive: boolean; place: string; realNow: number; timeZone?: string }) {
  return (
    <p className="kicker">
      <span>{archive ? "Arquivo" : KIND[kind]}</span>
      {archive && <span>{KIND[kind]}</span>}
      <span>{whenLabel(time, archive, realNow, timeZone)}</span>
      <span>{place}</span>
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
            <BasisMark basis={fact.basis} />
            {fact.label}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Rail({ moments, onThisDay, activeId, realNow, onOpen, onArchive }: { moments: MomentSummary[]; onThisDay: MomentSummary | null; activeId: string | null; realNow: number; onOpen: (moment: MomentSummary) => void; onArchive: () => void }) {
  return (
    <nav className="rail" aria-label="Momentos">
      <p className="rail-title">{moments.length ? "Momentos das últimas 24 horas" : "Nenhum momento nas últimas 24 horas"}</p>
      <ol>
        {moments.map((moment, index) => (
          <li key={moment.id}>
            <button type="button" className="rail-item" aria-current={moment.id === activeId} aria-label={`Momento ${numeral(index)}: ${moment.title}`} onClick={() => onOpen(moment)}>
              <span className="rail-numeral" aria-hidden>{numeral(index)}</span>
              <span className="rail-text">
                <span className="rail-kind">
                  {KIND[moment.kind]} · {ago(realNow - moment.time)}
                </span>
                <span className="rail-name">{moment.title}</span>
              </span>
            </button>
          </li>
        ))}
        {onThisDay && (
          <li className="rail-archive">
            <button type="button" className="rail-item" aria-current={onThisDay.id === activeId} aria-label={`Neste dia, ${new Date(onThisDay.time).getUTCFullYear()}: ${onThisDay.title}`} onClick={() => onOpen(onThisDay)}>
              <span className="rail-numeral" aria-hidden>∗</span>
              <span className="rail-text">
                <span className="rail-kind">Neste dia · {new Date(onThisDay.time).getUTCFullYear()}</span>
                <span className="rail-name">{onThisDay.title}</span>
              </span>
            </button>
          </li>
        )}
      </ol>
      <button type="button" className="action rail-open" onClick={onArchive}>
        Abrir o arquivo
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

export function Sheet({ page, open, realNow, onClose }: { page: MomentPage | null; open: boolean; realNow: number; onClose: () => void }) {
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
          <Kicker kind={page.moment.kind} time={page.moment.anchor.time} archive={page.archive} place={description.place} realNow={realNow} timeZone={description.timeZone} />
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
const KINDS: (MomentKind | null)[] = [null, "notable", "sequence"];
const KIND_FILTER: Record<string, string> = { all: "Todos", notable: "Notáveis", sequence: "Sequências", swarm: "Enxames" };

export function archiveTitle(mode: ArchiveMode, minMagnitude: number): string {
  const floor = minMagnitude.toLocaleString("pt-BR");
  if (mode.mode === "year") return `Os maiores de ${mode.year}`;
  if (mode.mode === "day") return `Neste dia, ${mode.day} de ${new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, mode.month - 1, 1))}`;
  if (mode.mode === "place") return `Num raio de 300 km de ${mode.label}`;
  return `Os maiores desde 1900, de magnitude ${floor} ou mais`;
}

export function ArchivePanel({
  mode,
  minMagnitude,
  kind,
  items,
  loading,
  failed,
  onMode,
  onMagnitude,
  onKind,
  onOpen,
  onClose,
}: {
  mode: ArchiveMode;
  minMagnitude: number;
  kind: MomentKind | null;
  items: MomentSummary[];
  loading: boolean;
  failed: boolean;
  onMode: (mode: ArchiveMode) => void;
  onMagnitude: (value: number) => void;
  onKind: (value: MomentKind | null) => void;
  onOpen: (moment: MomentSummary) => void;
  onClose: () => void;
}) {
  const today = new Date();
  return (
    <section className="arquivo-panel">
      <p className="kicker">
        <span>Arquivo</span>
        <span>Catálogo do USGS desde 1900</span>
      </p>
      <h1 className="arquivo-title">{archiveTitle(mode, minMagnitude)}</h1>
      <div className="arquivo-modes" role="group" aria-label="O que mostrar">
        <button type="button" className="chip" aria-pressed={mode.mode === "top"} onClick={() => onMode({ mode: "top" })}>
          Os maiores
        </button>
        <button type="button" className="chip" aria-pressed={mode.mode === "day"} onClick={() => onMode({ mode: "day", month: today.getMonth() + 1, day: today.getDate() })}>
          Neste dia
        </button>
        <span className="arquivo-hint">{mode.mode === "place" ? "Toque em outro ponto do globo para mudar o lugar." : "Toque no globo para ver um lugar. Toque no eixo para ver um ano."}</span>
      </div>
      <div className="arquivo-filters">
        <div role="group" aria-label="Magnitude mínima">
          {MAGNITUDES.map((value) => (
            <button key={value} type="button" className="chip" aria-pressed={minMagnitude === value} onClick={() => onMagnitude(value)}>
              {value.toLocaleString("pt-BR")}+
            </button>
          ))}
        </div>
        <div role="group" aria-label="Tipo de momento">
          {KINDS.map((value) => (
            <button key={value ?? "all"} type="button" className="chip" aria-pressed={kind === value} onClick={() => onKind(value)}>
              {KIND_FILTER[value ?? "all"]}
            </button>
          ))}
        </div>
      </div>
      <ol className="arquivo-list" data-loading={loading}>
        {failed && <li className="arquivo-empty">O arquivo não respondeu. Tente de novo em instantes.</li>}
        {items.length === 0 && !loading && !failed && <li className="arquivo-empty">Nenhum momento com esses filtros.</li>}
        {items.map((item, index) => (
          <li key={item.id}>
            <button type="button" className="rail-item" onClick={() => onOpen(item)}>
              <span className="rail-numeral" aria-hidden>{numeral(index)}</span>
              <span className="rail-text">
                <span className="rail-kind">
                  {KIND[item.kind]} · {whenLabel(item.time, true, 0, item.timeZone)}
                </span>
                <span className="rail-name">{item.title}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="arquivo-note">
        <BasisMark basis="observed" />
        De 1900 a 1972, o catálogo usado só tem tremores de magnitude 6,5 ou mais.
      </p>
      <button type="button" className="action action-quiet" onClick={onClose}>
        Voltar para agora
      </button>
    </section>
  );
}
