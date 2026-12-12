"use client";

import { MONTH_NAMES, PM25_YEARS } from "@/lib/pm25";

interface Props {
  year: number;
  month: number;
  onYear: (y: number) => void;
  onMonth: (m: number) => void;
  compact?: boolean;
}

const sel =
  "rounded-md border border-slate-700 bg-slate-900/70 font-semibold text-slate-200 outline-none transition hover:border-slate-500 focus-visible:ring-2 focus-visible:ring-emerald-400/60";

/** PM2.5 katmanı dönem seçici: yıl (2013–2026) ve ay ("Yıllık ortalama" ya da tek ay). */
export default function Pm25Controls({ year, month, onYear, onMonth, compact }: Props) {
  const size = compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-[11px]";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="sr-only" htmlFor={`pm25-year-${compact ? "c" : "m"}`}>
        PM2.5 yılı
      </label>
      <select id={`pm25-year-${compact ? "c" : "m"}`} value={year} onChange={(e) => onYear(Number(e.target.value))} className={`${sel} ${size}`}>
        {PM25_YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`pm25-month-${compact ? "c" : "m"}`}>
        PM2.5 ayı
      </label>
      <select id={`pm25-month-${compact ? "c" : "m"}`} value={month} onChange={(e) => onMonth(Number(e.target.value))} className={`${sel} ${size}`}>
        <option value={0}>Yıllık ortalama</option>
        {MONTH_NAMES.map((n, i) => (
          <option key={n} value={i + 1}>
            {n}
          </option>
        ))}
      </select>
    </div>
  );
}
