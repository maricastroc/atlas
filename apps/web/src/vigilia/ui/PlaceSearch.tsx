"use client";

import { useEffect, useId, useRef, useState } from "react";
import { readPlaces, type PlaceResult } from "../data";

const SEA_WORD = /^(Oceano|Mar|Golfo|Baía)/;

export function placeKind(place: Pick<PlaceResult, "kind" | "name">): string {
  if (place.kind === "country") return "País";
  if (place.kind === "city") return "Cidade";
  return place.name.match(SEA_WORD)?.[1] ?? "Mar";
}

export function placeCount(count: number, city: boolean): string {
  const around = city ? " a até 300 km" : "";
  if (count === 0) return city ? "Nenhum momento a até 300 km" : "Nenhum momento no Arquivo";
  return `${count.toLocaleString("pt-BR")} ${count === 1 ? "momento" : "momentos"}${city ? around : " no Arquivo"}`;
}

export function PlaceSearch({ onChoose }: { onChoose: (place: PlaceResult) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [results, setResults] = useState<{ text: string; places: PlaceResult[] } | null>(null);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    const query = text.trim();
    if (query.length < 2) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      void readPlaces(query).then((found) => {
        if (stale) return;
        setResults({ text: query, places: found?.places ?? [] });
        setActive(0);
      });
    }, 140);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [text]);

  const close = () => {
    setOpen(false);
    setText("");
    setResults(null);
  };
  const choose = (place: PlaceResult) => {
    close();
    onChoose(place);
  };
  const places = text.trim().length >= 2 && results ? results.places : [];
  const showList = text.trim().length >= 2 && results !== null;

  if (!open) {
    return (
      <div className="busca">
        <button type="button" className="busca-open" onClick={() => setOpen(true)}>
          <span className="busca-long">Buscar um lugar</span>
          <span className="busca-short">Buscar</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={root}
      className="busca"
      data-open="true"
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null)) close();
      }}
    >
      <input
        ref={input}
        className="busca-input"
        type="search"
        role="combobox"
        aria-label="Buscar um país, mar ou cidade"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-activedescendant={places[active] ? `${id}-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        placeholder="País, mar ou cidade"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
          else if (event.key === "ArrowDown" && places.length) {
            event.preventDefault();
            setActive((active + 1) % places.length);
          } else if (event.key === "ArrowUp" && places.length) {
            event.preventDefault();
            setActive((active - 1 + places.length) % places.length);
          } else if (event.key === "Enter" && places[active]) {
            event.preventDefault();
            choose(places[active]);
          }
        }}
      />
      {showList && (
        <ol id={`${id}-list`} className="busca-list" role="listbox" aria-label="Lugares">
          {places.length === 0 && <li className="busca-empty">Nenhum país, mar ou cidade com esse nome.</li>}
          {places.map((place, index) => (
            <li key={place.id} id={`${id}-${index}`} role="option" aria-selected={index === active}>
              <button type="button" tabIndex={-1} className="busca-option" onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(place)}>
                <span className="busca-name">{place.name}</span>
                <span className="busca-line">
                  {[placeKind(place), place.kind === "city" ? place.detail : null, placeCount(place.count, place.kind === "city")].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
