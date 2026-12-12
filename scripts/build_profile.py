#!/usr/bin/env python3
"""
81 il için KONUM PROFİLİ üretir: src/data/provinceProfile.ts

Girdiler (hepsi resmî ya da açık veri; hiçbir değer elle yazılmaz, yalnızca liman başkanlığı → il eşlemesi tablodadır):
  --gb       geoBoundaries gbOpen TUR ADM1 geojson (il poligonları, CC BY 4.0)
  --ne       Natural Earth 10m admin_1 geojson (komşu ülkelerin kara sınırını ayırmak için, kamu malı)
  --density  TÜİK ADNKS "İllere göre nüfus yoğunluğu" CSV (2007–2025)
  --gsyh     TÜİK "Bölgesel gayrisafi yurt içi hasıla (cari fiyatlarla)" CSV (İBBS-3, A3 ve A10 kırılımı)
  --ports    Denizcilik GM "Liman başkanlıkları bazında yük elleçleme" xls (en son yıl)
  --tiles    AWS Terrain Tiles (Terrarium) önbellek klasörü (yoksa indirilir)
  --out      çıktı .ts

Türetilenler:
  alan (km²), kıyı uzunluğu (km), arazi istatistikleri (rakım ortalaması / medyan / P90 / yüksek ve alçak alan payı),
  yaklaşık nüfus = yoğunluk × alan.

Kullanım:
  python3 -I scripts/build_profile.py --gb gb.json --ne ne.json --density yog.csv --gsyh gsyh.csv --ports liman.xls --tiles /tmp/tiles --out src/data/provinceProfile.ts
"""
import argparse
import csv
import io
import json
import math
import os
import urllib.request
from collections import defaultdict

import numpy as np
import xlrd
from PIL import Image
from shapely import STRtree, contains_xy
from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

ap = argparse.ArgumentParser()
for k in ("gb", "ne", "density", "gsyh", "ports", "tiles", "out"):
    ap.add_argument("--" + k, required=True)
args = ap.parse_args()

PROVINCES = [
    "Adana", "Adıyaman", "Afyonkarahisar", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin", "Aydın", "Ağrı",
    "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Denizli",
    "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane",
    "Hakkâri", "Hatay", "Isparta", "Iğdır", "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kilis",
    "Kocaeli", "Konya", "Kütahya", "Kırklareli", "Kırıkkale", "Kırşehir", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla",
    "Muş", "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", "Tekirdağ",
    "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak", "Çanakkale", "Çankırı", "Çorum",
    "İstanbul", "İzmir", "Şanlıurfa", "Şırnak",
]
assert len(PROVINCES) == 81

# Türkçe büyük/küçük harf ve aksan farklarını yok sayan anahtar (kaynak dosyalarda yazım farkları olabilir).
_TR = str.maketrans({"İ": "i", "I": "i", "ı": "i", "Ş": "s", "ş": "s", "Ğ": "g", "ğ": "g", "Ü": "u", "ü": "u", "Ö": "o", "ö": "o", "Ç": "c", "ç": "c", "Â": "a", "â": "a", "Î": "i", "î": "i", "Û": "u", "û": "u"})


def key(s: str) -> str:
    return "".join(ch for ch in s.translate(_TR).lower() if ch.isalnum())


BY_KEY = {key(p): p for p in PROVINCES}
BY_KEY.update({"afyon": "Afyonkarahisar", "icel": "Mersin", "kmaras": "Kahramanmaraş", "sanliurfa": "Şanlıurfa", "urfa": "Şanlıurfa"})


def province_of(name: str) -> str:
    k = key(name)
    if k in BY_KEY:
        return BY_KEY[k]
    raise KeyError(name)


def num(s: str) -> float:
    return float(s.replace(".", "").replace(",", ".")) if ("," in s and "." in s) else float(s.replace(",", "."))


# --------------------------------------------------------------------------------------------- geometri
gb = json.load(open(args.gb))
geoms: dict[str, object] = {}
for f in gb["features"]:
    g = make_valid(shape(f["geometry"]))
    geoms[province_of(f["properties"]["shapeName"])] = g
assert set(geoms) == set(PROVINCES), set(PROVINCES) ^ set(geoms)

# Eşit alanlı Lambert azimutal izdüşümü (merkez 39°K 35°D): alan km² doğru çıkar.
R = 6371.0088
LAT0, LON0 = math.radians(39.0), math.radians(35.0)


def laea(lon, lat):
    lon, lat = np.radians(lon), np.radians(lat)
    k = np.sqrt(2.0 / (1 + np.sin(LAT0) * np.sin(lat) + np.cos(LAT0) * np.cos(lat) * np.cos(lon - LON0)))
    x = R * k * np.cos(lat) * np.sin(lon - LON0)
    y = R * k * (np.cos(LAT0) * np.sin(lat) - np.sin(LAT0) * np.cos(lat) * np.cos(lon - LON0))
    return x, y


def polygon_area_km2(poly: Polygon) -> float:
    def ring_area(coords):
        xs, ys = laea(np.array([c[0] for c in coords]), np.array([c[1] for c in coords]))
        return 0.5 * abs(np.dot(xs, np.roll(ys, -1)) - np.dot(ys, np.roll(xs, -1)))

    return ring_area(poly.exterior.coords) - sum(ring_area(i.coords) for i in poly.interiors)


def area_km2(g) -> float:
    polys = [g] if g.geom_type == "Polygon" else [p for p in g.geoms if p.geom_type == "Polygon"]
    return sum(polygon_area_km2(p) for p in polys)


def line_km(g) -> float:
    """Çizgi uzunluğu (km), izdüşümde."""
    total = 0.0
    parts = [g] if g.geom_type == "LineString" else [p for p in getattr(g, "geoms", []) if p.geom_type == "LineString"]
    for ln in parts:
        c = np.array(ln.coords)
        xs, ys = laea(c[:, 0], c[:, 1])
        total += float(np.sum(np.hypot(np.diff(xs), np.diff(ys))))
    return total


# Komşu ülkelerin kara sınırı: Natural Earth admin_1 içinde Türkiye dışındaki ülkeler.
ne = json.load(open(args.ne))
NEIGHBOURS = {"Bulgaria", "Greece", "Georgia", "Armenia", "Azerbaijan", "Iran", "Iraq", "Syria"}
neighbour_geoms = [make_valid(shape(f["geometry"])) for f in ne["features"] if f["properties"].get("admin") in NEIGHBOURS]
assert len(neighbour_geoms) > 50, len(neighbour_geoms)
neighbour_union = unary_union(neighbour_geoms)

NEIGHBOUR_BUF = 0.03  # ~3 km: gb ile Natural Earth sınırı arasındaki hizalama farkı
PROVINCE_BUF = 0.002  # ~200 m: komşu il ile ortak kenar


def coast_km(name: str) -> float:
    g = geoms[name]
    boundary = g.boundary
    others = unary_union([geoms[n] for n in PROVINCES if n != name and geoms[n].distance(g) < PROVINCE_BUF])
    if not others.is_empty:
        boundary = boundary.difference(others.buffer(PROVINCE_BUF))
    boundary = boundary.difference(neighbour_union.buffer(NEIGHBOUR_BUF))
    return line_km(boundary)


# --------------------------------------------------------------------------------------------- arazi (AWS Terrarium)
Z = 8
os.makedirs(args.tiles, exist_ok=True)


def tile_of(lon, lat):
    n = 2**Z
    x = (lon + 180.0) / 360.0 * n
    y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    return x, y


def get_tile(x, y):
    p = os.path.join(args.tiles, f"{Z}_{x}_{y}.png")
    if not os.path.exists(p):
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"
        with urllib.request.urlopen(url, timeout=60) as r:
            open(p, "wb").write(r.read())
    a = np.asarray(Image.open(p).convert("RGB"), dtype=np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


_tiles: dict[tuple[int, int], np.ndarray] = {}


def elevation_at(lons, lats):
    xs, ys = tile_of(lons, lats)
    out = np.empty(len(lons))
    tx, ty = np.floor(xs).astype(int), np.floor(ys).astype(int)
    for t in set(zip(tx.tolist(), ty.tolist())):
        if t not in _tiles:
            _tiles[t] = get_tile(*t)
        m = (tx == t[0]) & (ty == t[1])
        px = np.clip(((xs[m] - t[0]) * 256).astype(int), 0, 255)
        py = np.clip(((ys[m] - t[1]) * 256).astype(int), 0, 255)
        out[m] = _tiles[t][py, px]
    return out


STEP = 0.04  # ~4 km örnekleme ızgarası


def terrain(name: str):
    g = geoms[name]
    minx, miny, maxx, maxy = g.bounds
    gx, gy = np.meshgrid(np.arange(minx, maxx, STEP) + STEP / 2, np.arange(miny, maxy, STEP) + STEP / 2)
    gx, gy = gx.ravel(), gy.ravel()
    inside = contains_xy(g, gx, gy)
    if inside.sum() < 5:  # çok küçük il (Yalova): ızgarayı sıklaştır
        gx, gy = np.meshgrid(np.arange(minx, maxx, STEP / 4) + STEP / 8, np.arange(miny, maxy, STEP / 4) + STEP / 8)
        gx, gy = gx.ravel(), gy.ravel()
        inside = contains_xy(g, gx, gy)
    e = elevation_at(gx[inside], gy[inside])
    e = np.where(e < 0, 0.0, e)  # göl yüzeyi / deniz piksellerini 0'a sabitle
    return {
        "n": int(len(e)),
        "mean": round(float(e.mean())),
        "median": round(float(np.median(e))),
        "p90": round(float(np.percentile(e, 90))),
        "max": round(float(e.max())),
        "low": round(float((e < 200).mean()) * 100, 1),
        "high": round(float((e > 1500).mean()) * 100, 1),
    }


# --------------------------------------------------------------------------------------------- nüfus yoğunluğu
density: dict[str, dict[int, float]] = defaultdict(dict)
for r in csv.DictReader(open(args.density, encoding="utf-8-sig"), delimiter=";"):
    if r["İkamet edilen yer"] == "Türkiye" or not r["Gözlem Değeri"]:
        continue
    density[province_of(r["İkamet edilen yer"])][int(r["Zaman (TIME_PERIOD)"])] = num(r["Gözlem Değeri"])
assert set(density) == set(PROVINCES), set(PROVINCES) ^ set(density)
DENSITY_YEAR = max(min(max(v) for v in density.values()), 2007)
for p in PROVINCES:
    assert DENSITY_YEAR in density[p], (p, DENSITY_YEAR)

# --------------------------------------------------------------------------------------------- GSYH / katma değer yapısı
GVA_YEARS = (2023, 2024, 2025)
TL = "Bin TL"
gsyh: dict[tuple[str, str, str, str], float] = {}
with open(args.gsyh, encoding="utf-8-sig") as fh:
    rd = csv.reader(fh, delimiter=";")
    header = next(rd)
    ix = {h: i for i, h in enumerate(header)}
    for row in rd:
        if row[ix["Düzey Seviye"]] != "İBBS-3 (81 İl)" or row[ix["Ölçü Birimi"]] != TL or not row[ix["Gözlem Değeri"]]:
            continue
        y = int(row[ix["Zaman"]])
        if y not in GVA_YEARS:
            continue
        gsyh[(province_of(row[ix["Coğrafi Kapsam"]]), row[ix["Ekonomik Faaliyet Kırılımı"]][:3], row[ix["Faaliyet Kodu"]], str(y))] = num(row[ix["Gözlem Değeri"]])

A = {
    "agri": ("A3 ", "Tarım, ormancılık ve balıkçılık"),
    "industry": ("A3 ", "Sanayi"),
    "services": ("A3 ", "Hizmetler"),
    "gva3": ("A3 ", "Gayrisafi katma değer (GSKD)"),
    "manufacturing": ("A10", "İmalat sanayi"),
    "industryAll": ("A10", "İmalat; madencilik ve taş ocakçılığı ve diğer sanayiler"),
    "construction": ("A10", "İnşaat"),
    "trade": ("A10", "Ticaret; ulaştırma; konaklama ve yiyecek hizmeti faaliyetleri"),
    "gva10": ("A10", "Gayrisafi katma değer (GSKD)"),
    "gdp": ("A10", "Gayrisafi yurt içi hasıla (GSYH)"),
}


def val(p, k, y):
    return gsyh[(p, A[k][0], A[k][1], str(y))]


def share(p, k, base, years=GVA_YEARS):
    return float(np.mean([val(p, k, y) / val(p, base, y) * 100 for y in years]))


national_gdp = {y: sum(val(p, "gdp", y) for p in PROVINCES) for y in GVA_YEARS}

# --------------------------------------------------------------------------------------------- limanlar
# Liman başkanlığı → il (başkanlığın bağlı olduğu merkez il). Tablodaki adlar: Denizcilik GM 2025 dosyası.
PORT_PROVINCE = {
    "alanya": "Antalya", "aliaga": "İzmir", "ambarli": "İstanbul", "antalya": "Antalya", "ayvalik": "Balıkesir", "bandima": "Balıkesir",
    "bandirma": "Balıkesir", "bartin": "Bartın", "ceyhan": "Adana", "canakkale": "Çanakkale", "cesme": "İzmir", "dikili": "İzmir",
    "enez": "Edirne", "erdek": "Balıkesir", "fatsa": "Ordu", "gemlik": "Bursa", "giresun": "Giresun", "gocek": "Muğla",
    "gulluk": "Muğla", "hopa": "Artvin", "inebolu": "Kastamonu", "iskenderun": "Hatay", "istanbul": "İstanbul", "izmir": "İzmir",
    "karabiga": "Çanakkale", "karadenizeregli": "Zonguldak", "karasu": "Sakarya", "kocaeli": "Kocaeli", "marmaraadasi": "Balıkesir",
    "marmaris": "Muğla", "mersin": "Mersin", "mudanya": "Bursa", "rize": "Rize", "samsun": "Samsun", "surmene": "Trabzon",
    "tasucu": "Mersin", "tekirdag": "Tekirdağ", "tirebolu": "Giresun", "trabzon": "Trabzon", "tuzla": "İstanbul", "unye": "Ordu",
    "yalova": "Yalova", "zonguldak": "Zonguldak",
}
wb = xlrd.open_workbook(args.ports)
sh = wb.sheet_by_index(0)
title = str(sh.cell_value(0, 0)).strip()
PORT_YEAR = int([t for t in title.replace(",", " ").split() if t.isdigit() and len(t) == 4][-1])
port_t: dict[str, float] = defaultdict(float)  # toplam elleçleme (ton)
port_intl: dict[str, float] = defaultdict(float)  # yurt dışı yük taşımaları
port_transit: dict[str, float] = defaultdict(float)
port_top: dict[str, list[tuple[float, str]]] = defaultdict(list)
seen = set()
for r in range(6, sh.nrows):
    row = sh.row_values(r)
    nm = str(row[0]).strip()
    if not nm or nm.lower().startswith("toplam") or nm.lower().startswith("denizcilik"):
        continue
    k = key(nm)
    if k not in PORT_PROVINCE:
        raise SystemExit(f"liman başkanlığı eşlenmedi: {nm!r}")
    p = PORT_PROVINCE[k]
    seen.add(k)
    port_t[p] += row[18]
    port_intl[p] += row[15]
    port_transit[p] += row[17]
    port_top[p].append((row[18], nm))
total_row = next(sh.row_values(r) for r in range(sh.nrows) if str(sh.cell_value(r, 0)).lower().startswith("toplam"))
assert abs(sum(port_t.values()) - total_row[18]) < 1e3, (sum(port_t.values()), total_row[18])

# --------------------------------------------------------------------------------------------- derle
profiles = {}
total_pop = 0.0
for p in PROVINCES:
    a = area_km2(geoms[p])
    d = density[p][DENSITY_YEAR]
    pop = d * a
    total_pop += pop
    c = coast_km(p)
    t = terrain(p)
    profiles[p] = {
        "areaKm2": round(a),
        "density": round(d, 1),
        "population": round(pop, -3),
        "coastKm": round(c) if c >= 5 else 0,
        "terrain": t,
        "gva": {
            "agri": round(share(p, "agri", "gva3"), 1),
            "industry": round(share(p, "industry", "gva3"), 1),
            "services": round(share(p, "services", "gva3"), 1),
            "manufacturing": round(share(p, "manufacturing", "gva10"), 1),
            "construction": round(share(p, "construction", "gva10"), 1),
            "trade": round(share(p, "trade", "gva10"), 1),
        },
        "gdpSharePct": round(float(np.mean([val(p, "gdp", y) / national_gdp[y] * 100 for y in GVA_YEARS])), 2),
        "portMt": round(port_t.get(p, 0.0) / 1e6, 2),
        "portIntlMt": round(port_intl.get(p, 0.0) / 1e6, 2),
        "portTransitMt": round(port_transit.get(p, 0.0) / 1e6, 2),
        "ports": [n for _, n in sorted(port_top.get(p, []), reverse=True)],
    }

body = json.dumps(profiles, ensure_ascii=False, indent=1)
meta = {
    "densityYear": DENSITY_YEAR,
    "gvaYears": list(GVA_YEARS),
    "portYear": PORT_YEAR,
    "terrainZoom": Z,
    "terrainStepDeg": STEP,
    "populationTotal": round(total_pop, -3),
    "portTotalMt": round(sum(port_t.values()) / 1e6, 1),
}
ts = f'''/**
 * 81 il için KONUM PROFİLİ (nüfus, ekonomik yapı, liman, kıyı, arazi). `scripts/build_profile.py` ile üretilir; elle düzenlemeyin.
 * Savunma planı bu profile bakarak eylem seçer ve kapsamı ölçekler (bkz. src/lib/planProfile.ts).
 *
 * Kaynaklar:
 *  - Nüfus yoğunluğu: TÜİK ADNKS, il bazlı ({DENSITY_YEAR}). Yaklaşık nüfus = yoğunluk × alan (alan, il poligonundan; göller dahildir,
 *    TÜİK yoğunlukta göl alanını düşer: Van, Konya gibi göllü illerde nüfus birkaç % yüksek çıkabilir).
 *  - Ekonomik yapı: TÜİK Bölgesel Hesaplar, İBBS-3 (81 il), cari fiyatlarla; paylar {GVA_YEARS[0]}–{GVA_YEARS[-1]} ortalaması (gayrisafi katma değer içindeki yüzde).
 *  - Liman: Denizcilik Genel Müdürlüğü, liman başkanlıkları bazında yük elleçleme ({PORT_YEAR}); başkanlık, bağlı olduğu merkez ile sayılır.
 *  - Kıyı, alan, arazi: geoBoundaries il sınırları, Natural Earth komşu ülke sınırı (kara sınırını kıyıdan ayırmak için),
 *    AWS Terrain Tiles (Terrarium, z{Z}; ~{int(STEP * 111)} km ızgarada örneklenmiş rakım).
 * Bu değerler enerji kaynağı (jeotermal, güneş, rüzgar kurulu gücü) içermez: yüklenen enerji dosyaları il bazlı değil, ülke toplamıdır.
 */
export interface ProvinceProfile {{
  areaKm2: number;
  /** TÜİK ADNKS nüfus yoğunluğu (kişi/km²). */
  density: number;
  /** Yaklaşık nüfus = yoğunluk × il alanı. */
  population: number;
  /** Kıyı şeridi uzunluğu (km); iç illerde 0. */
  coastKm: number;
  terrain: {{ n: number; mean: number; median: number; p90: number; max: number; low: number; high: number }};
  /** Gayrisafi katma değer içindeki paylar (%). */
  gva: {{ agri: number; industry: number; services: number; manufacturing: number; construction: number; trade: number }};
  /** İlin ulusal GSYH içindeki payı (%). */
  gdpSharePct: number;
  /** Liman yük elleçleme (milyon ton) ve bunun yurt dışı / transit bölümü. */
  portMt: number;
  portIntlMt: number;
  portTransitMt: number;
  /** Liman başkanlıkları (elleçleme sırasına göre). */
  ports: string[];
}}

export const PROFILE_META = {json.dumps(meta, ensure_ascii=False)} as const;

export const PROVINCE_PROFILES: Record<string, ProvinceProfile> = {body};
'''
open(args.out, "w", encoding="utf-8").write(ts)
print(f"{len(profiles)} il · yaklaşık toplam nüfus {total_pop/1e6:.2f} M · liman toplamı {meta['portTotalMt']} Mt · kıyı illeri {sum(1 for v in profiles.values() if v['coastKm'])}")
