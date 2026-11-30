"use client";

import { kindLabel, type DataKind, type Provenance } from "@atlas/core";
import { formatAge, formatLocalTime, formatOffset, formatShortUtc, formatUtcDate, formatUtcTime } from "../format";

export function Brand() {
  return (
    <header className="brand">
      <span className="brand-name">Atlas</span>
      <span className="brand-tagline">O planeta agora</span>
    </header>
  );
}

export function Readout({ time, realNow, live, onLive }: { time: number; realNow: number; live: boolean; onLive: () => void }) {
  return (
    <section className="readout" aria-live="off">
      <span className="readout-date">{formatUtcDate(time)}</span>
      <span className="readout-time">{formatUtcTime(time)}</span>
      <span className="readout-local">{formatLocalTime(time)} no seu horário</span>
      {live ? (
        <span className="state state-live">
          <i aria-hidden /> Agora
        </span>
      ) : (
        <button type="button" className="state state-offset" onClick={onLive}>
          {formatOffset(time - realNow)}. Voltar para agora
        </button>
      )}
    </section>
  );
}

export interface LegendItem {
  id: string;
  name: string;
  detail: string;
  provenance: Provenance;
  symbol: "quake" | "station" | "sun" | "lights" | "synthetic";
}

function KindChip({ kind, time, realNow }: { kind: DataKind; time: number; realNow: number }) {
  const label = kindLabel(kind, time, realNow);
  return <span className={`kind kind-${label === "Previsto" ? "predicted" : kind}`}>{label}</span>;
}

export function Legend({ items, time, realNow }: { items: LegendItem[]; time: number; realNow: number }) {
  return (
    <ul className="legend" aria-label="Camadas e origem dos dados">
      {items.map((item) => (
        <li key={item.id} title={item.provenance.detail ?? item.provenance.source}>
          <span className={`symbol symbol-${item.symbol}`} aria-hidden />
          <span className="legend-name">{item.name}</span>
          <span className="legend-detail">{item.detail}</span>
          <KindChip kind={item.provenance.kind} time={time} realNow={realNow} />
        </li>
      ))}
    </ul>
  );
}

export function StationLabel({ refCallback, lit, altitudeKm }: { refCallback: (node: HTMLDivElement | null) => void; lit: boolean; altitudeKm: number }) {
  return (
    <div ref={refCallback} className="station-label" aria-hidden>
      <span className="station-name">Estação Espacial</span>
      <span className="station-detail">
        {Math.round(altitudeKm)} km · {lit ? "iluminada pelo Sol" : "na sombra da Terra"}
      </span>
    </div>
  );
}

export function Credits({ engine, other }: { engine: string; other: { href: string; label: string } }) {
  return (
    <footer className="credits">
      <span>
        Mapa <a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/">© OpenMapTiles</a> · Dados{" "}
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · Relevo Natural Earth · Luzes NASA Black Marble 2016 via GIBS · Terremotos USGS · Órbita
        CelesTrak
      </span>
      <span className="engine-switch">
        Motor: {engine} · <a href={other.href}>{other.label}</a>
      </span>
    </footer>
  );
}

export function describeAsOf(asOf: number | undefined, realNow: number) {
  if (!asOf) return "";
  return realNow - asOf < 36 * 3600_000 ? `${formatAge(realNow - asOf)}` : formatShortUtc(asOf);
}
