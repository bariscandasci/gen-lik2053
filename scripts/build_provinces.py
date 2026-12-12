#!/usr/bin/env python3
"""
Yüksek çözünürlüklü il sınırları üretir: public/data/tr-provinces.json

Kaynak: geoBoundaries gbOpen TUR ADM1 (CC BY 4.0, https://www.geoboundaries.org). Dosya git-lfs'te durur:
  https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/TUR/ADM1/geoBoundaries-TUR-ADM1.geojson

Kullanım: python3 -I scripts/build_provinces.py <geoBoundaries-TUR-ADM1.geojson> [tolerans_derece] [ondalık]
Çıktı (sıkıştırılmış, bkz. src/lib/trGeometry.ts):
  { "v": 1, "s": ÖLÇEK, "p": [{ "n": il, "g": [çokgen: [halka: [x0,y0,dx1,dy1,...]]] }], "b": [çokgen] }
 Koordinatlar ÖLÇEK (10^ondalık) ile çarpılmış tamsayıdır; ilk köşe mutlak, sonrakiler bir öncekine göre farktır.
 - p: her ilin çokgenleri.
 - b: illerin birleşiminin dış halkaları. Kıyı/sınır çizgisi ve Türkiye-dışı maskesi buradan çizilir;
   böylece dolgu, çizgi ve maske birbirine milimetrik oturur.
"""
import json
import sys

from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

src = sys.argv[1]
tol = float(sys.argv[2]) if len(sys.argv) > 2 else 0.00005
dec = int(sys.argv[3]) if len(sys.argv) > 3 else 5
MIN_AREA = 2e-7  # ~2 000 m²: bundan küçük kıyı kırıntıları atılır
out_path = sys.argv[4] if len(sys.argv) > 4 else "public/data/tr-provinces.json"


def polys_of(g):
    g = make_valid(g)
    if g.geom_type == "Polygon":
        return [g]
    if g.geom_type in ("MultiPolygon", "GeometryCollection"):
        out = []
        for p in g.geoms:
            out += polys_of(p) if p.geom_type != "Polygon" else [p]
        return [p for p in out if p.geom_type == "Polygon"]
    return []


def clean(g):
    ps = [p for p in polys_of(g) if p.area >= MIN_AREA]
    return MultiPolygon(ps) if ps else None


SCALE = 10**dec


def rnd(coords):
    """Halkayı tamsayıya çevirip delta kodlar; yinelenen ardışık köşeleri atar."""
    pts = []
    for x, y in coords:
        q = (round(x * SCALE), round(y * SCALE))
        if not pts or q != pts[-1]:
            pts.append(q)
    flat, px, py = [], 0, 0
    for i, (x, y) in enumerate(pts):
        flat += [x, y] if i == 0 else [x - px, y - py]
        px, py = x, y
    return flat


def ring_ok(r):
    return len(r) >= 8  # en az 4 köşe (x,y çiftleri)


def to_json(mp):
    polys = []
    for p in mp.geoms:
        rings = [rnd(p.exterior.coords)]
        rings += [rnd(i.coords) for i in p.interiors if Polygon(i).area >= MIN_AREA]
        rings = [r for r in rings if ring_ok(r)]
        if rings:
            polys.append(rings)
    return polys


data = json.load(open(src))
feats, geoms = [], []
for f in data["features"]:
    name = f["properties"]["shapeName"]
    g = clean(shape(f["geometry"]))
    if g is None:
        raise SystemExit(f"boş geometri: {name}")
    g = clean(g.simplify(tol, preserve_topology=True))
    geoms.append(g)
    feats.append({"n": name, "g": to_json(g)})

union = unary_union([g.buffer(tol * 0.6) for g in geoms]).buffer(-tol * 0.6)
border_polys = [Polygon(p.exterior) for p in polys_of(union) if p.area >= MIN_AREA]
border = to_json(MultiPolygon(border_polys).simplify(tol, preserve_topology=True))

assert len(feats) == 81, len(feats)
out = {"v": 1, "s": SCALE, "p": feats, "b": border}
with open(out_path, "w", encoding="utf-8") as fh:
    json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
npts = sum(len(r) // 2 for f in feats for p in f["g"] for r in p)
print(f"{len(feats)} il, {npts} köşe, sınır poligonu {len(border)}")
