#!/usr/bin/env node
/**
 * 81 il için deprem riski istatistiklerini üretir: src/data/earthquakeStats.json
 *
 * Girdiler:
 *   1) AFAD Deprem Kataloğu CSV (https://deprem.afad.gov.tr/event-catalog), sütunlar:
 *      Date, Longitude, Latitude, Depth, Rms, Type, Magnitude, Location, EventID
 *   2) public/data/afad-pga-grid.json (AFAD Deprem Tehlike Haritası, PGA g, 475 yıl; scripts/digitize-afad-pga.py)
 *   3) public/data/tr-provinces.json (il sınırları, bkz. src/lib/trGeometry.ts) ve src/data/trPlaces.ts (il merkezleri)
 *
 * Kullanım:
 *   node scripts/process-earthquake-data.mjs [afad.csv] [çıktı.json]
 *   Varsayılan CSV: data/afad_depremler.csv (591 bin satır, depoya eklenmez; bkz. .gitignore)
 *
 * Deprem Riski (0–100): ilin AFAD tehlike bölgesindeki yerleşim ağırlıklı (nüfus vekili) medyan ve maksimum PGA değerinden, bkz. scripts/lib/eq-pga.mjs.
 *   Katalog sayıları (M≥4, M≥5, M≥6, en büyük deprem) bilgi amaçlıdır; skora girmez.
 *   --pga-only: ham CSV olmadan, katalog sayıları mevcut earthquakeStats.json'dan alınır.
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { resolve } from "node:path";
import { loadGrid, provincePga, riskFromPga } from "./lib/eq-pga.mjs";

const ROOT = resolve(import.meta.dirname, "..");

const CSV = process.argv[2] ?? resolve(ROOT, "data/afad_depremler.csv");
const OUT = process.argv[3] ?? resolve(ROOT, "src/data/earthquakeStats.json");
const PROVS = resolve(ROOT, "public/data/tr-provinces.json");
const PLACES = resolve(ROOT, "src/data/trPlaces.ts");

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

/* ----------------------------- PGA (AFAD tehlike haritası) ----------------------------- */
const pga = provincePga(provinces, loadGrid(ROOT), inProvince);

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

/** --pga-only: ham CSV yoksa katalog sayıları mevcut earthquakeStats.json'dan alınır; yalnızca PGA ve skor yeniden hesaplanır. */
const PGA_ONLY = process.argv.includes("--pga-only");
let prev = null;
if (PGA_ONLY) {
  prev = JSON.parse(readFileSync(OUT, "utf8"));
  for (const p of provinces) {
    const o = prev.iller[p.name];
    Object.assign(stats.get(p.key), { toplam: o.toplam, m4: o.m4, m5: o.m5, m6: o.m6 ?? (o.maxMagnitude >= 6 ? 1 : 0), maxMagnitude: o.maxMagnitude, maxMagnitudeYili: o.maxMagnitudeYili });
  }
  rows = prev.meta.katalogKayit;
  matched = prev.meta.ileEslesenKayit;
  [yearMin, yearMax] = prev.meta.katalogYillari;
}
const rl = createInterface({ input: PGA_ONLY ? Readable.from([]) : createReadStream(CSV, { encoding: "utf8" }), crlfDelay: Infinity });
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

const maxEnergy = Math.log10(1 + Math.max(...[...stats.values()].map((s) => s.enerjiLog)));

const iller = {};
for (const p of provinces) {
  const s = stats.get(p.key);
  const g = pga[p.name];
  iller[p.name] = {
    depremRiski: riskFromPga(g.pgaNufus, g.pgaMax),
    pgaNufus: g.pgaNufus,
    pgaBaskin: g.pgaBaskin,
    pgaMax: g.pgaMax,
    pgaOrt: g.pgaOrt,
    toplam: s.toplam,
    m4: s.m4,
    m5: s.m5,
    m6: s.m6,
    maxMagnitude: Math.round(s.maxMagnitude * 10) / 10,
    maxMagnitudeYili: s.maxMagnitudeYili,
    enerjiIndeksi: maxEnergy ? Math.round((100 * Math.log10(1 + s.enerjiLog)) / maxEnergy) : 0,
  };
}

if (PGA_ONLY) for (const [n, v] of Object.entries(iller)) v.enerjiIndeksi = prev.iller[n].enerjiIndeksi;

const out = {
  meta: {
    kaynak: ["AFAD Türkiye Deprem Tehlike Haritası (PGA, 475 yıl)", "AFAD Deprem Kataloğu (deprem.afad.gov.tr/event-catalog)"],
    katalogYillari: [yearMin, yearMax],
    katalogKayit: rows,
    ileEslesenKayit: matched,
    pga: { periyot: 475, asilmaOlasiligi: "50 yılda %10", baskinAgirlik: 0.6, maxAgirlik: 0.4, nufusAgirlikli: true, nufusVekili: "il merkezine Gauss uzaklık ağırlığı (σ 20 km, taban %10)" },
  },
  iller,
};
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");

const top = [...unmatched.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log(`Satır: ${rows} · ile eşleşen: ${matched} · eşleşmeyen (deniz/yurt dışı): ${rows - matched}`);
console.log("Eşleşmeyen en sık konumlar:", top.map(([k, v]) => `${k} (${v})`).join("; "));
console.log("Deprem sayıları (en çok M≥4):", Object.entries(iller).sort((a, b) => b[1].m4 - a[1].m4).slice(0, 10).map(([n, v]) => `${n} toplam ${v.toplam}, M4+ ${v.m4}, M5+ ${v.m5}, M6+ ${v.m6}, max ${v.maxMagnitude}`).join("\n  "));
console.log("PGA en yüksek 10:", Object.entries(iller).sort((a, b) => b[1].pgaBaskin - a[1].pgaBaskin).slice(0, 10).map(([n, v]) => `${n} baskın ${v.pgaBaskin} max ${v.pgaMax}`).join("; "));
const rank = Object.entries(iller).sort((a, b) => b[1].depremRiski - a[1].depremRiski);
console.log("En yüksek 12:", rank.slice(0, 12).map(([n, v]) => `${n} ${v.depremRiski}`).join(", "));
console.log("En düşük 12:", rank.slice(-12).map(([n, v]) => `${n} ${v.depremRiski}`).join(", "));
console.log("Yazıldı:", OUT);
