#!/usr/bin/env node
/**
 * public/data/turkiye_fay_hatlari.geojson dosyasını Türkiye kara sınırı + 15 km kıyı/sınır tamponuyla kırpar.
 * Sınır dışına (Yunanistan, Bulgaristan, Gürcistan, Ermenistan, İran, Irak, Suriye) taşan parçalar atılır;
 * çizgiler ~1 km aralıkla örneklenip tampon içinde kalan ardışık parçalar ayrı LineString olarak yazılır.
 * İdempotent. Kullanım: node scripts/clip-faults.mjs [dosya.geojson] [tampon_km]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const file = process.argv[2] ?? resolve(import.meta.dirname, "../public/data/turkiye_fay_hatlari.geojson");
const BUFFER_KM = Number(process.argv[3] ?? 15);
const STEP_KM = 1;

const src = readFileSync(resolve(import.meta.dirname, "../src/data/turkeyBorder.ts"), "utf8");
const body = src.slice(src.indexOf("coordinates:") + "coordinates:".length, src.lastIndexOf("}"));
const polys = JSON.parse(body.trim().replace(/;\s*$/, "").replace(/,\s*$/, ""));

const KX = (lat) => 111.32 * Math.cos((lat * Math.PI) / 180);
const KY = 110.574;
const inRing = (x, y, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const inside = (x, y) => polys.some((rings) => inRing(x, y, rings[0]) && !rings.slice(1).some((h) => inRing(x, y, h)));
const edges = polys.flatMap((rings) => rings.flatMap((r) => r.slice(1).map((p, i) => [r[i], p])));
function distKm(x, y) {
  const kx = KX(y);
  let best = Infinity;
  for (const [[x1, y1], [x2, y2]] of edges) {
    if (Math.abs(y1 - y) > 0.5 && Math.abs(y2 - y) > 0.5 && (y1 - y) * (y2 - y) > 0) continue;
    const ax = (x1 - x) * kx, ay = (y1 - y) * KY, bx = (x2 - x) * kx, by = (y2 - y) * KY;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
const keep = (x, y) => inside(x, y) || distKm(x, y) <= BUFFER_KM;
const r4 = (n) => Math.round(n * 1e4) / 1e4;

const geo = JSON.parse(readFileSync(file, "utf8"));
const out = [];
let dropped = 0;
for (const f of geo.features) {
  const c = f.geometry.coordinates;
  const pts = [];
  for (let i = 0; i < c.length - 1; i++) {
    const [x1, y1] = c[i], [x2, y2] = c[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot((x2 - x1) * KX(y1), (y2 - y1) * KY) / STEP_KM));
    for (let k = 0; k < n; k++) pts.push([x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n, k === 0]);
  }
  pts.push([...c[c.length - 1], true]);
  let run = [];
  const flush = () => {
    // Özgün köşe noktalarını koru, ara örnekleri at; uçlar tampon sınırına oturmuş olur.
    const line = run.filter((p, i) => p[2] || i === 0 || i === run.length - 1).map(([x, y]) => [r4(x), r4(y)]);
    if (line.length >= 2) out.push({ type: "Feature", properties: f.properties, geometry: { type: "LineString", coordinates: line } });
    run = [];
  };
  for (const p of pts) (keep(p[0], p[1]) ? run.push(p) : flush());
  flush();
  if (!out.some((o) => o.properties === f.properties)) dropped++;
}
const before = geo.features.length;
writeFileSync(file, JSON.stringify({ type: "FeatureCollection", features: out }));
console.log(`${before} segment → ${out.length} parça (${dropped} segment tamamen sınır dışı), tampon ${BUFFER_KM} km`);
