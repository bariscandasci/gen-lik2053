"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TODAY_YEAR, YEAR_MAX } from "@/lib/climateEngine";

/**
 * Yıl animasyonu: mevcut yıldan YEAR_MAX'a doğru ilerler (geçmişte 20'şer, bugünden sonra 1'er yıl).
 * Son yıla ulaşınca durur; sondaysa yeniden başlarken TODAY_YEAR'dan başlar.
 * Bitişte `onCommit` bir kez çağrılır (Yeşil YZ sayacı için tek analiz).
 */
export function useYearPlayer(year: number, onYear: (y: number) => void, onCommit: () => void) {
  const [playing, setPlaying] = useState(false);
  const yearRef = useRef(year);
  yearRef.current = year;
  const cbs = useRef({ onYear, onCommit });
  cbs.current = { onYear, onCommit };

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const y = yearRef.current;
      if (y >= YEAR_MAX) {
        setPlaying(false);
        cbs.current.onCommit();
        return;
      }
      const next = y < TODAY_YEAR ? Math.min(y + 20, TODAY_YEAR) : y + 1;
      yearRef.current = next;
      cbs.current.onYear(next);
    }, 280);
    return () => window.clearInterval(id);
  }, [playing]);

  const toggle = useCallback(() => {
    setPlaying((p) => {
      if (!p && yearRef.current >= YEAR_MAX) {
        yearRef.current = TODAY_YEAR;
        cbs.current.onYear(TODAY_YEAR);
      }
      return !p;
    });
  }, []);

  const stop = useCallback(() => setPlaying(false), []);
  return { playing, toggle, stop };
}
