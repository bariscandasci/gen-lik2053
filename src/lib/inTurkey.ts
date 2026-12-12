import { TURKEY_PROVINCES } from "@/data/turkeyProvinces";
import { inRing } from "@/lib/pm25";
import { loadedTrGeometry } from "@/lib/trGeometry";

/**
 * Kıyıdaki ve sınırdaki tıklamalar için pay (derece): sınır çizgisine bu kadar yakın nokta içeride sayılır.
 * Yüksek çözünürlüklü sınır (geoBoundaries) yüklüyse ~4 km; yalnızca gömülü düşük çözünürlüklü sınır varsa
 * (ilk saniyeler ya da dosya yüklenemediğinde) kıyı kentlerinin merkezleri poligon dışında kalabildiğinden ~13 km.
 */
export const TURKEY_EDGE_TOLERANCE_DEG = 0.04;
export const TURKEY_EDGE_TOLERANCE_LOWRES_DEG = 0.12;

/** Türkiye'nin kaba sınır kutusu (pay dahil); dışındaki noktalar için poligon taraması yapılmaz. */
const BBOX = { minLat: 35.7, maxLat: 42.3, minLon: 25.5, maxLon: 45.0 };

type Polys = number[][][][];

/** Yüksek çözünürlüklü ülke sınırı yüklendiyse o, değilse gömülü il sınırları kullanılır. */
function polygons(): { polys: Polys; tol: number } {
  const hi = loadedTrGeometry();
  if (hi) return { polys: hi.border.coordinates as Polys, tol: TURKEY_EDGE_TOLERANCE_DEG };
  return { polys: TURKEY_PROVINCES.features.flatMap((f) => f.geometry.coordinates as Polys), tol: TURKEY_EDGE_TOLERANCE_LOWRES_DEG };
}

/**
 * Koordinat Türkiye sınırları içinde mi (kıyıda ve sınırda ~4 km paylı)? Harita tıklamaları ve paylaşılan bağlantılar
 * yalnızca Türkiye içindeki noktaları analiz eder.
 */
export function isInTurkey(lat: number, lon: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < BBOX.minLat || lat > BBOX.maxLat || lon < BBOX.minLon || lon > BBOX.maxLon) return false;
  const { polys, tol } = polygons();
  for (const poly of polys) {
    if (inRing(lon, lat, poly[0]) && !poly.slice(1).some((h) => inRing(lon, lat, h))) return true;
  }
  const k = Math.cos((lat * Math.PI) / 180);
  const lim = tol * tol;
  for (const poly of polys) {
    for (const [x, y] of poly[0]) {
      if (((x - lon) * k) ** 2 + (y - lat) ** 2 <= lim) return true;
    }
  }
  return false;
}
