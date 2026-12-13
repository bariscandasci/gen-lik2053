#!/usr/bin/env node
/**
 * 81 il için deprem riski istatistiklerini üretir: src/data/earthquakeStats.json
 *
 * Girdiler:
 *   1) AFAD Deprem Kataloğu CSV (https://deprem.afad.gov.tr/event-catalog), sütunlar:
 *      Date, Longitude, Latitude, Depth, Rms, Type, Magnitude, Location, EventID
 *   2) public/data/turkiye_fay_hatlari.geojson (diri fay segmentleri; net_slip_rate = "(ortalama,min,maks)" mm/yıl)
 *   3) public/data/tr-provinces.json (il sınırları, bkz. src/lib/trGeometry.ts) ve src/data/trPlaces.ts (il merkezleri)
 *
 * Kullanım:
 *   node scripts/process-earthquake-data.mjs [afad.csv] [çıktı.json]
 *   Varsayılan CSV: data/afad_depremler.csv (591 bin satır, depoya eklenmez; bkz. .gitignore)
 *
 * Deprem Riski (0–100) = %60 fay bileşeni + %40 AFAD katalog bileşeni:
 *   Fay bileşeni: ilin sınırına (içinden geçiyorsa 0 km) yakın, kayma hızıyla ağırlıklı fay segmentinin
 *     yakınlık puanı (%75) + il çevresindeki ağırlıklı fay uzunluğu (%25).
 *   Ham puan iller arasında [12, 98] bandına doğrusal yayılır (bağıl indeks).
 *   Katalog bileşeni: M≥4 sayısı (%40) + M≥5 sayısı (%30) + en büyük deprem (%30); sayılar log ölçeğinde,
 *     iller arası en büyük değere göre normalleştirilir.
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { resolve } from "node:path";
import { applyBands } from "./lib/eq-score.mjs";

const ROOT = resolve(import.meta.dirname, "..");

/** --rescore: ham CSV olmadan, mevcut earthquakeStats.json üzerinde yalnızca bant/skor adımını yeniden çalıştırır. */
if (process.argv.includes("--rescore")) {
  const f = resolve(ROOT, "src/data/earthquakeStats.json");
  const j = JSON.parse(readFileSync(f, "utf8"));
  applyBands(j.iller, j.meta.agirlik.fay);
  writeFileSync(f, JSON.stringify(j, null, 1) + "\n");
  const r = Object.entries(j.iller).sort((a, b) => b[1].depremRiski - a[1].depremRiski);
  console.log("En yüksek 10:", r.slice(0, 10).map(([n, v]) => `${n} ${v.depremRiski}`).join(", "));
  console.log("En düşük 10:", r.slice(-10).map(([n, v]) => `${n} ${v.depremRiski}`).join(", "));
  process.exit(0);
}
const CSV = process.argv[2] ?? resolve(ROOT, "data/afad_depremler.csv");
const OUT = process.argv[3] ?? resolve(ROOT, "src/data/earthquakeStats.json");
const FAULTS = resolve(ROOT, "public/data/turkiye_fay_hatlari.geojson");
const PROVS = resolve(ROOT, "public/data/tr-provinces.json");
const PLACES = resolve(ROOT, "src/data/trPlaces.ts");

const FAULT_W = 0.75;
const CATALOG_W = 0.4;
const FAULT_SHARE = 0.6;
const DECAY_KM = 30;
const NEIGHBOUR_KM = 25;
const STEP_KM = 2;

const FOLD = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
const fold = (s) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (c) => FOLD[c])
    .replace(/[^a-z]/g, "");

const ALIASES = { afyon: "afyonkarahisar", icel: "mersin", kmaras: "kahramanmaras", urfa: "sanliurfa", antep: "gaziantep", izmit: "kocaeli" };

const R = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;
function haversine(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* ----------------------------- il sınırları ve merkezleri ----------------------------- */
function decodeRing(flat, scale) {
  const out = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < flat.length; i += 2) {
    x = i === 0 ? flat[0] : x + flat[i];
    y = i === 0 ? flat[1] : y + flat[i + 1];
    out.push([x / scale, y / scale]);
  }
  return out;
}

const placesSrc = readFileSync(PLACES, "utf8");
const block = placesSrc.slice(placesSrc.indexOf("const PROVINCES"), placesSrc.indexOf("];", placesSrc.indexOf("const PROVINCES")));
const provinces = [...block.matchAll(/\["([^"]+)",\s*(-?[\d.]+),\s*(-?[\d.]+)\]/g)].map((m) => ({ name: m[1], lat: +m[2], lon: +m[3], key: fold(m[1]) }));
if (provinces.length !== 81) throw new Error(`81 il beklenirdi, ${provinces.length} bulundu`);
const byKey = new Map(provinces.map((p) => [p.key, p]));

const packed = JSON.parse(readFileSync(PROVS, "utf8"));
for (const f of packed.p) {
  const p = byKey.get(fold(f.n));
  if (!p) throw new Error(`Sınır dosyasındaki il eşleşmedi: ${f.n}`);
  p.polys = f.g.map((rings) => rings.map((r) => decodeRing(r, packed.s)));
  // Köşeleri ~800 noktaya seyrelt: sınıra uzaklık hesabında birkaç km'den az hata verir.
  const all = p.polys.flatMap((rings) => rings.flat());
  const step = Math.max(1, Math.floor(all.length / 800));
  p.thin = all.filter((_, i) => i % step === 0);
  const lons = all.map((c) => c[0]);
  const lats = all.map((c) => c[1]);
  p.bbox = [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// İlk halka dış sınır, sonrakiler delik.
const inProvince = (p, x, y) =>
  x >= p.bbox[0] && x <= p.bbox[2] && y >= p.bbox[1] && y <= p.bbox[3] &&
  p.polys.some((rings) => inRing(x, y, rings[0]) && !rings.slice(1).some((h) => inRing(x, y, h)));

/* ----------------------------- fay noktaları (2 km aralıklı, ağırlıklı) ----------------------------- */
const geo = JSON.parse(readFileSync(FAULTS, "utf8"));
const slipW = (rate) => Math.min(1, 0.55 + (0.45 * Math.min(rate, 15)) / 15);
const faultPts = [];
for (const f of geo.features) {
  const rate = parseFloat(String(f.properties.net_slip_rate ?? "").replace(/[()]/g, "").split(",")[0]);
  const w = slipW(Number.isFinite(rate) ? rate : 0.5);
  const c = f.geometry.coordinates;
  for (let i = 0; i < c.length - 1; i++) {
    const [x1, y1] = c[i];
    const [x2, y2] = c[i + 1];
    const n = Math.max(1, Math.round(haversine(y1, x1, y2, x2) / STEP_KM));
    for (let k = 0; k < n; k++) faultPts.push({ x: x1 + ((x2 - x1) * k) / n, y: y1 + ((y2 - y1) * k) / n, w });
  }
  const last = c[c.length - 1];
  faultPts.push({ x: last[0], y: last[1], w });
}

const MARGIN_DEG = 1.5;
for (const p of provinces) {
  const [x0, y0, x1, y1] = p.bbox;
  let nearest = Infinity;
  let nearW = 0;
  let lenW = 0;
  let crossing = false;
  for (const f of faultPts) {
    if (f.x < x0 - MARGIN_DEG || f.x > x1 + MARGIN_DEG || f.y < y0 - MARGIN_DEG || f.y > y1 + MARGIN_DEG) continue;
    // Merkeze uzaklık (rapor edilen enYakinFayKm)
    const dc = haversine(p.lat, p.lon, f.y, f.x);
    if (dc < nearest) nearest = dc;
    // Sınıra uzaklık (içindeyse 0)
    let d = 0;
    if (inProvince(p, f.x, f.y)) crossing = true;
    else {
      d = Infinity;
      for (const v of p.thin) {
        const dd = haversine(f.y, f.x, v[1], v[0]);
        if (dd < d) d = dd;
      }
    }
    nearW = Math.max(nearW, f.w * Math.exp(-d / DECAY_KM));
    if (d <= NEIGHBOUR_KM) lenW += f.w * STEP_KM;
  }
  const dens = 1 - Math.exp(-lenW / 120);
  p.faultScore = 100 * (FAULT_W * nearW + (1 - FAULT_W) * dens);
  p.enYakinFayKm = Number.isFinite(nearest) ? Math.round(nearest * 10) / 10 : 999;
  p.fayIlIcinde = crossing;
}

/* ----------------------------- AFAD kataloğu ----------------------------- */
function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') q = !q;
    else if (ch === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const stats = new Map(provinces.map((p) => [p.key, { toplam: 0, m4: 0, m5: 0, m6: 0, maxMagnitude: 0, maxMagnitudeYili: null, enerjiLog: 0 }]));
const unmatched = new Map();
let rows = 0;
let matched = 0;
let yearMin = 9999;
let yearMax = 0;

/** --faults-only: ham CSV yoksa katalog sayıları mevcut earthquakeStats.json'dan alınır, yalnızca fay bileşeni yeniden hesaplanır. */
const FAULTS_ONLY = process.argv.includes("--faults-only");
let prev = null;
if (FAULTS_ONLY) {
  prev = JSON.parse(readFileSync(OUT, "utf8"));
  for (const p of provinces) {
    const o = prev.iller[p.name];
    Object.assign(stats.get(p.key), { toplam: o.toplam, m4: o.m4, m5: o.m5, m6: o.m6 ?? (o.maxMagnitude >= 6 ? 1 : 0), maxMagnitude: o.maxMagnitude, maxMagnitudeYili: o.maxMagnitudeYili });
  }
  rows = prev.meta.katalogKayit;
  matched = prev.meta.ileEslesenKayit;
  [yearMin, yearMax] = prev.meta.katalogYillari;
}
const rl = createInterface({ input: FAULTS_ONLY ? Readable.from([]) : createReadStream(CSV, { encoding: "utf8" }), crlfDelay: Infinity });
let header = true;
for await (const raw of rl) {
  if (header) {
    header = false;
    continue;
  }
  if (!raw.trim()) continue;
  const c = parseCsvLine(raw);
  const mag = parseFloat(c[6]);
  if (!Number.isFinite(mag)) continue;
  rows++;
  const year = parseInt((c[0].match(/(\d{4})/) ?? [])[1] ?? "", 10);
  if (year >= 1900 && year <= 2100) {
    yearMin = Math.min(yearMin, year);
    yearMax = Math.max(yearMax, year);
  }
  const loc = c[7] ?? "";
  const lon = parseFloat(c[1]);
  const lat = parseFloat(c[2]);
  // Boylam ≈ 26–45, enlem ≈ 36–42: sütunlar ters girilmişse kayıt güvenli biçimde atlanır, koordinat takas edilmez.
  const hasXY = Number.isFinite(lon) && Number.isFinite(lat) && lon > 20 && lon < 50 && lat > 30 && lat < 46;
  // 1) nokta-poligon  2) Location sonundaki (İl)  3) il merkezine ≤ 50 km
  let s = hasXY ? stats.get(provinces.find((p) => inProvince(p, lon, lat))?.key ?? "") : undefined;
  if (!s) {
    const m = loc.match(/\(([^)]+)\)\]?\s*$/);
    let key = m ? fold(m[1]) : null;
    if (key && ALIASES[key]) key = ALIASES[key];
    s = key ? stats.get(key) : undefined;
    if (!s && !m) s = stats.get(ALIASES[fold(loc)] ?? fold(loc));
  }
  if (!s && hasXY) {
    let bd = 50;
    for (const p of provinces) {
      const d = haversine(lat, lon, p.lat, p.lon);
      if (d <= bd) {
        bd = d;
        s = stats.get(p.key);
      }
    }
  }
  if (!s) {
    unmatched.set(loc, (unmatched.get(loc) ?? 0) + 1);
    continue;
  }
  matched++;
  s.toplam++;
  if (mag >= 4) s.m4++;
  if (mag >= 5) s.m5++;
  if (mag >= 6) s.m6++;
  if (mag >= 3) s.enerjiLog += 10 ** (1.5 * (mag - 3));
  if (mag > s.maxMagnitude) {
    s.maxMagnitude = mag;
    s.maxMagnitudeYili = Number.isFinite(year) && year >= 1900 ? year : null;
  }
}

const maxLog4 = Math.log1p(Math.max(...[...stats.values()].map((s) => s.m4)));
const maxLog5 = Math.log1p(Math.max(...[...stats.values()].map((s) => s.m5)));
const maxEnergy = Math.log10(1 + Math.max(...[...stats.values()].map((s) => s.enerjiLog)));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const iller = {};
for (const p of provinces) {
  const s = stats.get(p.key);
  const s4 = maxLog4 ? Math.log1p(s.m4) / maxLog4 : 0;
  const s5 = maxLog5 ? Math.log1p(s.m5) / maxLog5 : 0;
  const sM = clamp((s.maxMagnitude - 4) / (7.8 - 4), 0, 1);
  const katalog = 100 * (CATALOG_W * s4 + 0.3 * s5 + 0.3 * sM);
  const fay = clamp(p.faultScore, 0, 100);
  iller[p.name] = {
    depremRiski: 0,
    fayBileseni: Math.round(fay),
    katalogBileseni: Math.round(katalog),
    enYakinFayKm: p.enYakinFayKm,
    fayIlIcinde: p.fayIlIcinde,
    toplam: s.toplam,
    m4: s.m4,
    m5: s.m5,
    m6: s.m6,
    maxMagnitude: Math.round(s.maxMagnitude * 10) / 10,
    maxMagnitudeYili: s.maxMagnitudeYili,
    enerjiIndeksi: maxEnergy ? Math.round((100 * Math.log10(1 + s.enerjiLog)) / maxEnergy) : 0,
  };
}

if (FAULTS_ONLY) for (const [n, v] of Object.entries(iller)) v.enerjiIndeksi = prev.iller[n].enerjiIndeksi;
applyBands(iller, FAULT_SHARE);

const out = {
  meta: {
    kaynak: ["AFAD Deprem Kataloğu (deprem.afad.gov.tr/event-catalog)", "TUCBS / MTA Türkiye Diri Fay Haritası"],
    katalogYillari: [yearMin, yearMax],
    katalogKayit: rows,
    ileEslesenKayit: matched,
    fayParcasi: geo.features.length,
    agirlik: { fay: FAULT_SHARE, katalog: 1 - FAULT_SHARE },
  },
  iller,
};
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");

const top = [...unmatched.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log(`Satır: ${rows} · ile eşleşen: ${matched} · eşleşmeyen (deniz/yurt dışı): ${rows - matched}`);
console.log("Eşleşmeyen en sık konumlar:", top.map(([k, v]) => `${k} (${v})`).join("; "));
console.log("Deprem sayıları (en çok M≥4):", Object.entries(iller).sort((a, b) => b[1].m4 - a[1].m4).slice(0, 10).map(([n, v]) => `${n} toplam ${v.toplam}, M4+ ${v.m4}, M5+ ${v.m5}, M6+ ${v.m6}, max ${v.maxMagnitude}`).join("\n  "));
const rank = Object.entries(iller).sort((a, b) => b[1].depremRiski - a[1].depremRiski);
console.log("En yüksek 12:", rank.slice(0, 12).map(([n, v]) => `${n} ${v.depremRiski}`).join(", "));
console.log("En düşük 12:", rank.slice(-12).map(([n, v]) => `${n} ${v.depremRiski}`).join(", "));
console.log("Yazıldı:", OUT);
