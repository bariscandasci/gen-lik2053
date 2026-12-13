#!/usr/bin/env python3
"""
AFAD "Türkiye Deprem Tehlike Haritası" (tdth-tr.jpg; PGA, 475 yıl) görselini sayısallaştırır.
Görsel dosyası depoya eklenmez (AFAD telif notu): yolu argüman olarak verin.

Çıktılar:
  public/data/afad-pga.png        RGBA, 0.02° piksel, AFAD paletiyle renklendirilmiş, Türkiye sınırı dışı saydam
  public/data/afad-pga-grid.json  0.05° ızgara (uint8, değer = PGA × 200 → 0.005 g adımı), tooltip için
Yöntem: harita eşit-dikdörtgen (enlem eksenine 1/cos φ ölçeği) kabul edilip Türkiye kara sınırıyla afin uyumlandı
(IoU ≈ 0.96). Piksel renkleri lejant gradyanına (0–0.58 g) en yakın renk eşlemesiyle PGA'ya çevrildi;
yazı, il sınırı ve göl pikselleri dışlanıp komşu değerlerle dolduruldu.

Kullanım: python3 scripts/digitize-afad-pga.py /yol/tdth-tr.jpg
"""
import base64, json, re, sys
import numpy as np
from PIL import Image, ImageDraw

SRC = sys.argv[1]
ROOT = __file__.rsplit("/scripts/", 1)[0]
im = np.asarray(Image.open(SRC).convert("RGB")).astype(np.int32)
H, W, _ = im.shape

# --- Türkiye sınırı
src = open(f"{ROOT}/src/data/turkeyBorder.ts", encoding="utf8").read()
polys = json.loads(src[src.index("coordinates:") + 12 : src.rindex("}")].strip().rstrip(","))
lons = [p[0] for pl in polys for r in pl for p in r]
lats = [p[1] for pl in polys for r in pl for p in r]
LON0, LON1, LAT0, LAT1 = min(lons), max(lons), min(lats), max(lats)

# --- Lejant: gradyan x∈[1167,1563], tik: 0.0→x≈1176, 0.5→x≈1510  => pga = (x-1176)/668
LEG_Y = 1210
xs = np.arange(1168, 1556)
leg = im[LEG_Y, xs]
leg_pga = (xs - 1176) / 668.0

# --- Afin (görüntü px ↔ lon/lat); IoU ile uyumlandı (bkz. açıklama)
AX, BX, AY, BY = 96.78360664299144, -2400.0140484645917, -125.51900351325455, 5524.346414883424
def px(lon, lat): return AX * lon + BX, AY * lat + BY

# --- Piksel → PGA
valid_region = np.zeros((H, W), bool)
valid_region[215:1060, 90:1960] = True
d2 = ((im[:, :, None, :] - leg[None, None, ::4, :]) ** 2).sum(-1) if False else None
flat = im.reshape(-1, 3)
leg4 = leg[::2]
pga4 = leg_pga[::2]
best = np.empty(len(flat), np.int32)
dist = np.empty(len(flat), np.float32)
CH = 200000
for i in range(0, len(flat), CH):
    dd = ((flat[i : i + CH, None, :] - leg4[None, :, :]) ** 2).sum(-1)
    best[i : i + CH] = dd.argmin(1)
    dist[i : i + CH] = np.sqrt(dd.min(1))
pga_px = pga4[best].reshape(H, W)
ok = (dist.reshape(H, W) < 22) & valid_region

# --- Izgara (0.05° ve 0.02°) — hücre ortalaması, boş hücreler komşulardan dolar
def grid(step):
    nx = int(np.ceil((LON1 - LON0) / step)); ny = int(np.ceil((LAT1 - LAT0) / step))
    g = np.full((ny, nx), np.nan, np.float32)
    for j in range(ny):
        lat_hi = LAT1 - j * step
        y0, y1 = sorted((px(0, lat_hi)[1], px(0, lat_hi - step)[1]))
        for i in range(nx):
            lon = LON0 + i * step
            x0, x1 = px(lon, 0)[0], px(lon + step, 0)[0]
            a, b, c, d = int(np.floor(x0)), int(np.ceil(x1)), int(np.floor(y0)), int(np.ceil(y1))
            if a < 0 or c < 0 or b > W or d > H: continue
            m = ok[c:d, a:b]
            if m.sum() >= max(1, 0.15 * m.size):
                g[j, i] = np.median(pga_px[c:d, a:b][m])
    return g
def fill(g):
    g = g.copy()
    for _ in range(40):
        nan = np.isnan(g)
        if not nan.any(): break
        p = np.pad(g, 1, constant_values=np.nan)
        stack = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:], p[:-2, :-2], p[:-2, 2:], p[2:, :-2], p[2:, 2:]])
        cnt = (~np.isnan(stack)).sum(0)
        mean = np.nanmean(np.where(np.isnan(stack), np.nan, stack), 0) if False else np.nansum(stack, 0) / np.maximum(cnt, 1)
        upd = nan & (cnt > 0)
        g[upd] = mean[upd]
    return g

def inside_mask(step, nx, ny):
    m = Image.new("L", (nx, ny), 0); d = ImageDraw.Draw(m)
    f = lambda x, y: ((x - LON0) / step, (LAT1 - y) / step)
    for pl in polys:
        d.polygon([f(x, y) for x, y in pl[0]], fill=1)
        for h in pl[1:]: d.polygon([f(x, y) for x, y in h], fill=0)
    return np.asarray(m).astype(bool)

# 0.02° renkli PNG
g2 = fill(grid(0.02)); ny, nx = g2.shape
inside = inside_mask(0.02, nx, ny)
lut = np.clip(np.round((leg_pga.clip(0, 0.58)) * 1000).astype(int), 0, 580)
pal = np.zeros((581, 3), np.uint8)
for k in range(581):
    pal[k] = leg[np.abs(leg_pga - k / 1000).argmin()]
idx = np.clip(np.round(np.nan_to_num(g2) * 1000), 0, 580).astype(int)
rgba = np.zeros((ny, nx, 4), np.uint8)
rgba[..., :3] = pal[idx]; rgba[..., 3] = np.where(inside, 255, 0)
Image.fromarray(rgba, "RGBA").save(f"{ROOT}/public/data/afad-pga.png", optimize=True)

# 0.05° tooltip ızgarası
g5 = fill(grid(0.05)); ny5, nx5 = g5.shape
q = np.clip(np.round(g5 * 200), 0, 255).astype(np.uint8)
json.dump({"lon0": LON0, "lat1": LAT1, "step": 0.05, "nx": nx5, "ny": ny5, "scale": 200,
           "bounds": [LON0, LAT1 - ny * 0.02, LON0 + nx * 0.02, LAT1],
           "data": base64.b64encode(q.tobytes()).decode()}, open(f"{ROOT}/public/data/afad-pga-grid.json", "w"), separators=(",", ":"))
print("PNG", nx, ny, "grid", nx5, ny5, "PGA aralığı", float(np.nanmin(g5)), float(np.nanmax(g5)))
