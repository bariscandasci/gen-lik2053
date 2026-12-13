/**
 * AFAD Deprem Tehlike Haritası (PGA, 475 yıl) ızgarasından il bazlı tehlike ve skor.
 * Izgara: public/data/afad-pga-grid.json (bkz. scripts/digitize-afad-pga.py).
 *
 * Her il için ızgara hücreleri il poligonuyla (nokta-poligon) seçilir:
 *   pgaBaskin = ilin hücrelerinin medyanı (il alanında baskın tehlike), pgaMax = en yüksek hücre (aykırı değerlere karşı %98 yüzdelik).
 * pgaNufus = YERLEŞİM AĞIRLIKLI medyan: depoda nüfus ızgarası olmadığından, hücre ağırlığı il merkezine (nüfusun çoğunun yaşadığı
 *   kent merkezi) uzaklıkla Gauss biçiminde azalır (σ = 20 km) ve tabanda %10 ağırlık kalır (kırsal nüfus). Yaklaşık bir vekildir.
 * Deprem Riski (0–100) = parçalı doğrusal eğri(b), b = 0.6·pgaNufus + 0.4·pgaMax (g).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const RISK_CURVE = [
  [0, 8],
  [0.1, 24],
  [0.2, 40],
  [0.3, 62],
  [0.4, 82],
  [0.5, 98],
];
export const BASKIN_W = 0.6;
export const POP_SIGMA_KM = 20;
export const POP_FLOOR = 0.1;

export function riskFromPga(baskin, max) {
  const b = BASKIN_W * baskin + (1 - BASKIN_W) * max;
  if (b <= RISK_CURVE[0][0]) return RISK_CURVE[0][1];
  for (let i = 1; i < RISK_CURVE.length; i++) {
    const [x1, y1] = RISK_CURVE[i];
    const [x0, y0] = RISK_CURVE[i - 1];
    if (b <= x1) return Math.round(y0 + ((b - x0) / (x1 - x0)) * (y1 - y0));
  }
  return RISK_CURVE[RISK_CURVE.length - 1][1];
}

export function loadGrid(root) {
  const j = JSON.parse(readFileSync(resolve(root, "public/data/afad-pga-grid.json"), "utf8"));
  return { ...j, bytes: Buffer.from(j.data, "base64") };
}

/** provinces: [{ name, bbox }] ve inProvince(p, x, y) → { ad: { pgaBaskin, pgaMax, pgaOrt } } */
export function provincePga(provinces, grid, inProvince) {
  const out = {};
  for (const p of provinces) {
    const v = [];
    const wv = [];
    const i0 = Math.max(0, Math.floor((p.bbox[0] - grid.lon0) / grid.step));
    const i1 = Math.min(grid.nx - 1, Math.floor((p.bbox[2] - grid.lon0) / grid.step));
    const j0 = Math.max(0, Math.floor((grid.lat1 - p.bbox[3]) / grid.step));
    const j1 = Math.min(grid.ny - 1, Math.floor((grid.lat1 - p.bbox[1]) / grid.step));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const lon = grid.lon0 + (i + 0.5) * grid.step;
        const lat = grid.lat1 - (j + 0.5) * grid.step;
        if (inProvince(p, lon, lat)) {
          v.push(grid.bytes[j * grid.nx + i] / grid.scale);
          const dy = (lat - p.lat) * 111.2;
          const dx = (lon - p.lon) * 111.2 * Math.cos((p.lat * Math.PI) / 180);
          wv.push(Math.exp(-(dx * dx + dy * dy) / (2 * POP_SIGMA_KM ** 2)) + POP_FLOOR);
        }
      }
    if (!v.length) throw new Error(`${p.name}: ızgarada hücre yok`);
    const idx = v.map((_, k) => k).sort((a, b) => v[a] - v[b]);
    const wTot = wv.reduce((a, b) => a + b, 0);
    let acc = 0;
    let pop = v[idx[idx.length - 1]];
    for (const k of idx) {
      acc += wv[k];
      if (acc >= wTot / 2) {
        pop = v[k];
        break;
      }
    }
    v.sort((a, b) => a - b);
    const r2 = (x) => Math.round(x * 100) / 100;
    out[p.name] = { pgaNufus: r2(pop), pgaBaskin: r2(v[Math.floor(v.length / 2)]), pgaMax: r2(v[Math.floor(0.98 * (v.length - 1))]), pgaOrt: r2(v.reduce((a, b) => a + b, 0) / v.length) };
  }
  return out;
}
