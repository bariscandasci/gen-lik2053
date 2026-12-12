"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { Globe2, Loader2, MapPin, Search, X } from "lucide-react";
import { searchPlaces, type PlaceResult } from "@/lib/search";
import type { CityAnalysis } from "@/lib/types";

interface Props {
  cities: CityAnalysis[];
  /** Ülke merkezi analizi sürerken girişte spinner gösterilir. */
  busy?: boolean;
  onPickCity: (id: string) => void;
  onPickCountry: (place: PlaceResult) => void;
  /** Üst barda satır içi kullanım: konum sınıfı üst bileşende, açılır liste aşağıya taşar. */
  inline?: boolean;
}

/** Boş girişte gösterilen örnek aramalar. */
const QUICK_QUERIES = ["İstanbul", "Türkiye", "Almanya", "ABD", "Japonya", "Brezilya"];

/**
 * Harita üzerindeki arama çubuğu: ülke adı ya da hazır şehir yazarak haritada
 * o noktaya uçar. Ülke seçilirse ülke merkezinde anlık analiz başlatılır.
 */
export default function MapSearch({ cities, busy = false, onPickCity, onPickCountry, inline = false }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchPlaces(query, cities), [query, cities]);
  const quickPicks = useMemo(() => {
    const seen = new Set<string>();
    return QUICK_QUERIES.flatMap((q) => searchPlaces(q, cities, 1)).filter((place) => {
      if (seen.has(place.key)) return false;
      seen.add(place.key);
      return true;
    });
  }, [cities]);

  const trimmed = query.trim();
  const searching = trimmed.length > 0;

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // "/" kısayolu: sayfadayken aramaya odaklan (bir metin alanında yazılmıyorsa).
  useEffect(() => {
    const onSlash = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      event.preventDefault();
      inputRef.current?.focus();
      setOpen(true);
    };
    document.addEventListener("keydown", onSlash);
    return () => document.removeEventListener("keydown", onSlash);
  }, []);

  const commit = (place: PlaceResult) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    if (place.kind === "city") onPickCity(place.id);
    else onPickCountry(place);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!results.length) return;
      event.preventDefault();
      setOpen(true);
      setActive((i) => (event.key === "ArrowDown" ? (i + 1) % results.length : (i - 1 + results.length) % results.length));
      return;
    }
    if (event.key === "Enter") {
      const pick = results[active] ?? results[0];
      if (pick) {
        event.preventDefault();
        commit(pick);
      }
    }
  };

  return (
    <div ref={boxRef} className={inline ? "relative w-full" : "absolute right-3 top-3 z-[900] w-[252px] sm:w-[320px]"}>
      <div
        className={`flex items-center gap-2 rounded-xl border bg-slate-950/90 px-2.5 py-1.5 backdrop-blur transition-colors ${
          open ? "border-emerald-400/60 shadow-[0_0_18px_rgba(16,185,129,0.25)]" : "border-slate-700/80 hover:border-emerald-400/40"
        }`}
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-controls="map-search-results"
          aria-autocomplete="list"
          aria-activedescendant={open && searching && results[active] ? `map-search-${results[active].key}` : undefined}
          aria-label="Ülke veya şehir ara"
          placeholder="Ülke / şehir ara…"
          className="w-full min-w-0 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-300" aria-label="Analiz ediliyor" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(true);
              inputRef.current?.focus();
            }}
            className="shrink-0 rounded p-0.5 text-slate-500 hover:text-slate-200"
            aria-label="Aramayı temizle"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden shrink-0 rounded border border-slate-700 px-1 font-mono text-[9px] text-slate-500 sm:block">/</kbd>
        )}
      </div>

      {open && (
        <div
          className={`mt-1 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950/95 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur ${
            inline ? "absolute left-0 top-full z-50 w-full min-w-[280px]" : ""
          }`}
        >
          {searching ? (
            results.length > 0 ? (
              <ul id="map-search-results" role="listbox" aria-label="Arama sonuçları" className="max-h-[232px] overflow-y-auto py-1">
                {results.map((place, index) => {
                  const isActive = index === active;
                  return (
                    <li key={place.key} id={`map-search-${place.key}`} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        onMouseEnter={() => setActive(index)}
                        onClick={() => commit(place)}
                        className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors ${
                          isActive ? "bg-emerald-400/10 text-white" : "text-slate-300 hover:bg-slate-800/60"
                        }`}
                      >
                        <span className="text-sm leading-none">{place.flag}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{place.name}</span>
                          <span className="block truncate text-[10px] text-slate-500">
                            {place.subtitle} · {place.lat.toFixed(2)}°, {place.lon.toFixed(2)}°
                          </span>
                        </span>
                        <span
                          className={`flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                            place.kind === "city" ? "bg-emerald-400/15 text-emerald-200" : "bg-sky-400/15 text-sky-200"
                          }`}
                        >
                          {place.kind === "city" ? <MapPin className="h-2.5 w-2.5" /> : <Globe2 className="h-2.5 w-2.5" />}
                          {place.kind === "city" ? "hazır" : "ülke"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-3 py-2 text-[11px] text-slate-400">
                Sonuç yok. Ülke adı (örn. <span className="text-slate-200">Almanya</span>) ya da hazır şehir (örn.{" "}
                <span className="text-slate-200">İstanbul</span>) dene.
              </p>
            )
          ) : (
            <div className="p-2">
              <p className="px-1 pb-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">Hızlı erişim</p>
              <div className="flex flex-wrap gap-1">
                {quickPicks.map((place) => (
                  <button
                    key={place.key}
                    type="button"
                    onClick={() => commit(place)}
                    className="flex items-center gap-1 rounded-md border border-slate-700/80 px-1.5 py-1 text-[11px] text-slate-300 transition-colors hover:border-emerald-400/50 hover:text-emerald-100"
                  >
                    <span>{place.flag}</span>
                    {place.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="border-t border-slate-800/80 px-3 py-1.5 text-[10px] text-slate-500">
            Ülke seçince merkez noktası anlık analiz edilir · ↑↓ gez · Enter seç
          </p>
        </div>
      )}
    </div>
  );
}
