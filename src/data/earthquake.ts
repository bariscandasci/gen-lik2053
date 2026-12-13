import raw from "@/data/earthquakeStats.json";

/**
 * 81 il için deprem istatistikleri. `scripts/process-earthquake-data.mjs` AFAD Deprem Kataloğu'ndan (591 bin kayıt)
 * ve TUCBS / MTA diri fay haritasından üretir; tarayıcıya yalnızca bu hafif özet gider.
 */
export interface QuakeStats {
  /** 0–100 bağıl indeks: %60 diri fay yakınlığı ve etkinliği + %40 AFAD tarihsel sismisite. */
  depremRiski: number;
  fayBileseni: number;
  katalogBileseni: number;
  /** İl merkezinin en yakın diri fay parçasına uzaklığı (km). */
  enYakinFayKm: number;
  /** Diri fay il sınırının içinden geçiyor. */
  fayIlIcinde: boolean;
  toplam: number;
  /** M ≥ 4 ve M ≥ 5 deprem sayıları (katalog yıllarında). */
  m4: number;
  m5: number;
  /** M ≥ 6 sayısı (AFAD CSV ile yeniden üretildiğinde gerçek sayıdır). */
  m6?: number;
  /** Risk bandı: high 82–98 · mid 50–78 · low 12–38. */
  riskBandi?: "high" | "mid" | "low";
  maxMagnitude: number;
  maxMagnitudeYili: number | null;
  /** 0–100 log ölçekli sismik enerji endeksi (iller arası bağıl). */
  enerjiIndeksi: number;
}

interface QuakeFile {
  meta: { kaynak: string[]; katalogYillari: [number, number]; katalogKayit: number; ileEslesenKayit: number; fayParcasi: number; agirlik: { fay: number; katalog: number } };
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
