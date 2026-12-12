/**
 * Yüksek çözünürlüklü Türkiye il sınırları (public/data/tr-provinces.json).
 * Kaynak: geoBoundaries gbOpen TUR ADM1 (CC BY 4.0). Üretim: scripts/build_provinces.py.
 * Dosya tamsayı + delta kodludur; burada GeoJSON'a açılır. Gömülü düşük çözünürlüklü sınırlar
 * (turkeyProvinces.ts) ilk boyama ve hata durumu için kalır; bu veri gelince harita yalnızca kaynağı değiştirir.
 */

export interface TrGeometry {
  provinces: GeoJSON.Feature<GeoJSON.MultiPolygon, { name: string }>[];
  border: GeoJSON.MultiPolygon;
}

interface Packed {
  v: number;
  s: number;
  p: { n: string; g: number[][][] }[];
  b: number[][][];
}

type Position = [number, number];

function decodeRing(flat: number[], scale: number): Position[] {
  const out: Position[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < flat.length; i += 2) {
    x = i === 0 ? flat[0] : x + flat[i];
    y = i === 0 ? flat[1] : y + flat[i + 1];
    out.push([x / scale, y / scale]);
  }
  // Halka kapalı olmalı (GeoJSON).
  const a = out[0];
  const z = out[out.length - 1];
  if (a && z && (a[0] !== z[0] || a[1] !== z[1])) out.push([a[0], a[1]]);
  return out;
}

const decodePolys = (polys: number[][][], scale: number): Position[][][] => polys.map((rings) => rings.map((r) => decodeRing(r, scale)));

export function decodeTrGeometry(raw: unknown): TrGeometry {
  const d = raw as Packed;
  if (!d || d.v !== 1 || !(d.s > 0) || !Array.isArray(d.p) || d.p.length !== 81 || !Array.isArray(d.b) || d.b.length === 0) {
    throw new Error("tr-provinces.json beklenen biçimde değil");
  }
  return {
    provinces: d.p.map((f) => ({
      type: "Feature" as const,
      properties: { name: String(f.n) },
      geometry: { type: "MultiPolygon" as const, coordinates: decodePolys(f.g, d.s) },
    })),
    border: { type: "MultiPolygon", coordinates: decodePolys(d.b, d.s) },
  };
}

let pending: Promise<TrGeometry> | null = null;
let loaded: TrGeometry | null = null;

/** Yüksek çözünürlüklü sınırlar yüklendiyse (eşzamanlı erişim için) döner; aksi hâlde null. */
export const loadedTrGeometry = (): TrGeometry | null => loaded;

/** Dosyayı bir kez indirir ve açar; başarısız olursa bir sonraki çağrıda yeniden dener. */
export function loadTrGeometry(): Promise<TrGeometry> {
  if (!pending) {
    pending = fetch("/data/tr-provinces.json")
      .then((r) => {
        if (!r.ok) throw new Error(`tr-provinces.json: HTTP ${r.status}`);
        return r.json();
      })
      .then(decodeTrGeometry)
      .then((g) => (loaded = g))
      .catch((e) => {
        pending = null;
        throw e;
      });
  }
  return pending;
}
