import raw from "@/data/earthquakeStats.json";

/**
 * 81 il için deprem tehlikesi ve katalog özeti. `scripts/process-earthquake-data.mjs`, AFAD Deprem Tehlike Haritası'ndan
 * (PGA, 50 yılda %10 aşılma olasılığı = 475 yıl) il bazlı PGA'yı, AFAD Deprem Kataloğu'ndan (591 bin kayıt) sayıları üretir.
 */
export interface QuakeStats {
  /** 0–100 bağıl indeks: ilin AFAD tehlike bölgesindeki yerleşim ağırlıklı (%60) ve maksimum (%40) PGA'sından. */
  depremRiski: number;
  /** Yerleşim (nüfus vekili) ağırlıklı medyan PGA, g: il merkezine yakın hücreler daha ağır. Risk bundan hesaplanır. */
  pgaNufus: number;
  /** İl alanında baskın (medyan, ağırlıksız) PGA, g. */
  pgaBaskin: number;
  /** İl içindeki en yüksek PGA, g. */
  pgaMax: number;
  /** İl alanı ortalama PGA, g. */
  pgaOrt: number;
  toplam: number;
  /** M ≥ 4 ve M ≥ 5 deprem sayıları (katalog yıllarında); bilgi amaçlıdır, skora girmez. */
  m4: number;
  m5: number;
  m6?: number;
  maxMagnitude: number;
  maxMagnitudeYili: number | null;
  /** 0–100 log ölçekli sismik enerji endeksi (iller arası bağıl). */
  enerjiIndeksi: number;
}

interface QuakeFile {
  meta: { kaynak: string[]; katalogYillari: [number, number]; katalogKayit: number; ileEslesenKayit: number; pga: { periyot: number; asilmaOlasiligi: string; baskinAgirlik: number; maxAgirlik: number; nufusAgirlikli?: boolean; nufusVekili?: string } };
  iller: Record<string, QuakeStats>;
}

const FILE = raw as unknown as QuakeFile;

export const QUAKE_META = FILE.meta;
export const QUAKE_STATS: Record<string, QuakeStats> = FILE.iller;

/** Il bilinmiyorsa kullanılan Türkiye ortancası. */
export const QUAKE_MEDIAN_RISK: number = (() => {
  const v = Object.values(QUAKE_STATS)
    .map((s) => s.depremRiski)
    .sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] ?? 50;
})();

export const quakeFor = (province: string | null | undefined): QuakeStats | null => (province ? QUAKE_STATS[province] ?? null : null);

/** Deprem Riski bandı (yüksek = kötü). */
export function quakeBand(value: number): { label: string; color: string } {
  if (value >= 75) return { label: "Çok yüksek", color: "#ef4444" };
  if (value >= 55) return { label: "Yüksek", color: "#f97316" };
  if (value >= 35) return { label: "Orta", color: "#f59e0b" };
  return { label: "Düşük", color: "#10b981" };
}

/** PGA (g) → 0–100 risk; scripts/lib/eq-pga.mjs ile aynı eğri. */
const RISK_CURVE: [number, number][] = [[0, 8], [0.1, 24], [0.2, 40], [0.3, 62], [0.4, 82], [0.5, 98]];
export function riskFromPga(baskin: number, max: number): number {
  const b = 0.6 * baskin + 0.4 * max;
  for (let i = 1; i < RISK_CURVE.length; i++) {
    const [x1, y1] = RISK_CURVE[i];
    const [x0, y0] = RISK_CURVE[i - 1];
    if (b <= x1) return Math.round(y0 + ((Math.max(b, 0) - x0) / (x1 - x0)) * (y1 - y0));
  }
  return 98;
}

/** Katalog sayıları ve "en büyük deprem" için uyarı: AFAD'la birebir doğrulanmadı. */
export const CATALOG_CAVEAT = "Katalog: büyüklükler ML/Mw karışık olabilir; açık deniz ve sınır ötesi olaylar illere yazılmış olabilir; resmî AFAD kaydıyla birebir doğrulanmadı.";
export const CATALOG_CAVEAT_SHORT = "ML/Mw karışık, açık deniz olayları dahil olabilir";

const g2 = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "AFAD Deprem Tehlike Bölgesi: 0,33 g (maks. 0,52 g) (50 yılda %10 aşılma olasılığı)" */
export function pgaText(q: Pick<QuakeStats, "pgaBaskin" | "pgaMax">): string {
  return `AFAD Deprem Tehlike Bölgesi: ${g2(q.pgaBaskin)} g (il içi maks. ${g2(q.pgaMax)} g) (50 yılda %10 aşılma olasılığı)`;
}
