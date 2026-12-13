"use client";

import { Info } from "lucide-react";
import { useId, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  label?: string;
  /** Balonun hizası: tetikleyiciye göre. */
  align?: "left" | "center" | "right";
  width?: string;
}

/** Küçük (i) ikonu: üzerine gelince ya da klavye odağında ayrıntıyı balon olarak gösterir. */
export default function InfoTip({ children, label = "Ayrıntı", align = "center", width = "w-72" }: Props) {
  const id = useId();
  const pos = align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        className="grid h-4 w-4 place-items-center rounded-full text-slate-500 transition hover:text-emerald-300 focus-visible:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none invisible absolute top-full z-50 mt-1.5 ${width} max-w-[80vw] ${pos} max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:w-auto max-sm:max-w-none max-sm:translate-x-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-left text-[11px] font-normal normal-case leading-relaxed tracking-normal text-slate-300 opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100`}
      >
        {children}
      </span>
    </span>
  );
}
