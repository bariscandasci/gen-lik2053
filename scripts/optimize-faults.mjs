#!/usr/bin/env node
/**
 * public/data/turkiye_fay_hatlari.geojson dosyasını tarayıcı için hafifletir:
 *  - koordinatlar 4 ondalığa (~11 m) yuvarlanır, art arda tekrarlayan noktalar atılır
 *  - yalnızca haritada ve analizde kullanılan alanlar kalır: catalog_id, slip_type, net_slip_rate (+ sayısal rate)
 * Kaynak: EMME / MTA diri fay verisi. İdempotent: tekrar çalıştırmak aynı sonucu verir.
 *
 * Kullanım: node scripts/optimize-faults.mjs [dosya.geojson]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const file = process.argv[2] ?? resolve(import.meta.dirname, "../public/data/turkiye_fay_hatlari.geojson");
const geo = JSON.parse(readFileSync(file, "utf8"));
const r4 = (n) => Math.round(n * 1e4) / 1e4;

const features = [];
for (const f of geo.features) {
  const coords = [];
  for (const [x, y] of f.geometry.coordinates) {
    const p = [r4(x), r4(y)];
    const last = coords[coords.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) coords.push(p);
  }
  if (coords.length < 2) continue;
  const { catalog_id, slip_type, net_slip_rate } = f.properties;
  // rate: ortalama kayma hızı (mm/yıl); harita çizgi kalınlığı/rengi bunu kullanır.
  const rate = parseFloat(String(net_slip_rate ?? "").replace(/[()]/g, "").split(",")[0]);
  features.push({
    type: "Feature",
    properties: { catalog_id, slip_type, net_slip_rate, rate: Number.isFinite(rate) ? rate : 0.5 },
    geometry: { type: "LineString", coordinates: coords },
  });
}

const before = readFileSync(file).length;
writeFileSync(file, JSON.stringify({ type: "FeatureCollection", features }));
console.log(`${geo.features.length} → ${features.length} segment · ${(before / 1024).toFixed(0)} KB → ${(readFileSync(file).length / 1024).toFixed(0)} KB`);
