"use client";

import { RefreshCw } from "lucide-react";

/** Veri setleri (Supabase ve statik yedek) yüklenemediğinde gösterilir; sahte veriyle çalışmaz. */
export default function DataUnavailable() {
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
      <div className="panel p-6" role="alert">
        <h1 className="text-lg font-black text-white">Veri yüklenemedi</h1>
        <p className="mt-2 text-sm text-slate-400">
          İklim veri setlerine şu an ulaşılamıyor (hem veritabanı hem yedek dosya). Bağlantınızı kontrol edip yeniden deneyin.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/20"
        >
          <RefreshCw className="h-4 w-4" /> Yeniden dene
        </button>
      </div>
    </main>
  );
}
