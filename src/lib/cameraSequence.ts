import type { Map as GLMap } from "maplibre-gl";

/* ------------------------------------------------------------------ */
/*  Sky-Zoom geçişi (GTA V tarzı): yüksel → kıtalararası geç → 3 kademe dal */
/*  Tüm süre, kademe ve irtifa ayarları bu tek objeden değiştirilir.       */
/* ------------------------------------------------------------------ */

export const SKY_ZOOM = {
  /** Aşama 1: bulunduğu yerden dikey yükseliş (pitch ve bearing sıfırlanır). */
  ascent: { durationMs: 1100, pitch: 0, bearing: 0, minDeltaZoom: 0.4 },
  /** Yüksek irtifa zoom'u mesafeye göre ayarlanır: yakın hedef daha alçak, uzak hedef daha yüksek uçar. */
  cruise: { nearKm: 300, farKm: 9000, nearZoom: 4.4, farZoom: 2.2 },
  /** Aşama 2: yay çizerek hedef koordinata geçiş. Süre mesafeyle uzar. */
  pan: { minMs: 1100, maxMs: 2300, msPerKm: 0.18, curve: 1.1 },
  /** Aşama 3: GTA'daki gibi belirgin 3 kademe; her kademe kısa bir kilitlenmeyle (hold) biter. */
  dive: [
    { zoom: 8, pitch: 0, bearing: 0, durationMs: 800, holdMs: 280 },
    { zoom: 11, pitch: 20, bearing: -10, durationMs: 650, holdMs: 250 },
    { zoom: 14, pitch: 45, bearing: -20, durationMs: 700, holdMs: 0 },
  ],
  /** Hedef yakınsa ve kamera zaten şehirdeyse tam sekans yerine tek yumuşak geçiş. */
  nearby: { thresholdKm: 200, minZoom: 10, durationMs: 1200, zoom: 14, pitch: 45, bearing: -20 },
  /** Kullanıcı hareketi azaltmayı seçtiyse sekans atlanır, doğrudan hedefe konulur. */
  respectReducedMotion: true,
  /**
   * Bir adım takılırsa (moveend gelmezse) en fazla bu kadar ek süre beklenir. Zayıf cihazlarda kareler
   * yavaşsa hareket süresinden geç bitebilir; bu yüzden pay cömert tutulur.
   */
  safetyMs: 1500,
};

export type CameraPhase = "idle" | "ascent" | "pan" | "dive-1" | "dive-2" | "dive-3";

export interface SequenceTarget {
  lat: number;
  lon: number;
}

export interface SequenceHooks {
  onPhase: (phase: CameraPhase) => void;
  /** Her adım arasında çağrılır; true dönerse sekans bırakılır (yeni bir hedef seçildi). */
  isCancelled: () => boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const easeInCubic = (t: number) => t * t * t;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Hızlı başlayıp keskin duran "tık" hissi. */
const snapOut = (t: number) => 1 - Math.pow(1 - t, 4);

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLon - aLon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Bir kamera hareketini başlatır ve bitişini (ya da güvenlik süresini) bekler. */
function move(map: GLMap, kind: "ease" | "fly", options: Parameters<GLMap["flyTo"]>[0], durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    // Havada kalmış bir hareket varsa önce onu durdur. stop(), eski hareketin "moveend" olayını HEMEN tetikler;
    // dinleyiciyi bundan sonra kaydedersek o bayat olay bu adımı anında bitmiş gösteremez
    // (aksi hâlde yavaş cihazda adımlar 0 ms'de zincirleme "bitmiş" sayılır).
    if (map.isMoving()) map.stop();

    let done = false;
    const started = Date.now();
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    map.once("moveend", finish);

    // Güvenlik: moveend hiç gelmezse takılma. Yavaş cihazda hareket hâlâ sürüyorsa beklemeye devam
    // edilir; yine de üst sınır vardır.
    const hardCapMs = durationMs * 4 + 3000;
    const guard = () => {
      if (done) return;
      if (map.isMoving() && Date.now() - started < hardCapMs) {
        setTimeout(guard, 250);
        return;
      }
      finish();
    };
    setTimeout(guard, durationMs + SKY_ZOOM.safetyMs);
    if (kind === "fly") map.flyTo({ ...options, duration: durationMs, essential: true });
    else map.easeTo({ ...options, duration: durationMs, essential: true });
  });
}

export function prefersReducedMotion() {
  return SKY_ZOOM.respectReducedMotion && typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Tam sekansı çalıştırır. Tamamlanırsa true, iptal edilirse false döner.
 * İptalde kamerayı durdurmak çağıranın işidir (map.stop()).
 */
export async function runSkyZoom(map: GLMap, target: SequenceTarget, hooks: SequenceHooks): Promise<boolean> {
  const { ascent, cruise, pan, dive, nearby } = SKY_ZOOM;
  const final = dive[dive.length - 1];
  const center = map.getCenter();
  const dist = distanceKm(center.lat, center.lng, target.lat, target.lon);
  const targetCenter: [number, number] = [target.lon, target.lat];

  if (prefersReducedMotion()) {
    map.jumpTo({ center: targetCenter, zoom: final.zoom, pitch: final.pitch, bearing: final.bearing });
    return true;
  }

  // Kamera zaten şehrin yakınında ve yakın çekimdeyse: tam sekans yerine tek yumuşak geçiş.
  if (dist < nearby.thresholdKm && map.getZoom() >= nearby.minZoom) {
    hooks.onPhase("dive-3");
    await move(map, "ease", { center: targetCenter, zoom: nearby.zoom, pitch: nearby.pitch, bearing: nearby.bearing, easing: easeInOutCubic }, nearby.durationMs);
    return !hooks.isCancelled();
  }

  // Aşama 1: Yükseliş
  const t = clamp01(Math.log(Math.max(dist, cruise.nearKm) / cruise.nearKm) / Math.log(cruise.farKm / cruise.nearKm));
  const cruiseZoom = Math.min(lerp(cruise.nearZoom, cruise.farZoom, t), map.getZoom());
  if (map.getZoom() - cruiseZoom >= ascent.minDeltaZoom) {
    hooks.onPhase("ascent");
    await move(map, "ease", { zoom: cruiseZoom, pitch: ascent.pitch, bearing: ascent.bearing, easing: easeInCubic }, ascent.durationMs);
    if (hooks.isCancelled()) return false;
  }

  // Aşama 2: Yüksek irtifada geçiş
  if (dist > 1) {
    hooks.onPhase("pan");
    const panMs = Math.min(pan.maxMs, Math.max(pan.minMs, pan.minMs + dist * pan.msPerKm));
    await move(map, "fly", { center: targetCenter, zoom: cruiseZoom, pitch: 0, bearing: 0, curve: pan.curve, easing: easeInOutCubic }, panMs);
    if (hooks.isCancelled()) return false;
  }

  // Aşama 3: Kademeli dalış
  for (let i = 0; i < dive.length; i++) {
    const step = dive[i];
    hooks.onPhase(`dive-${i + 1}` as CameraPhase);
    await move(map, "ease", { center: targetCenter, zoom: step.zoom, pitch: step.pitch, bearing: step.bearing, easing: snapOut }, step.durationMs);
    if (hooks.isCancelled()) return false;
    if (step.holdMs > 0) {
      await sleep(step.holdMs);
      if (hooks.isCancelled()) return false;
    }
  }
  return true;
}
