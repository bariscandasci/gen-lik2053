import type { CityAnalysis } from "@/lib/types";

const KEY = "surhatti:analyses:v1";

type Store = Record<string, CityAnalysis>;

function read(): Store {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

const timeLabel = (ts: number) => new Date(ts).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Son başarılı canlı analizler, `cached` olarak işaretlenmiş şekilde döner. */
export function loadCachedAnalyses(): Store {
  const stored = read();
  const out: Store = {};
  for (const [id, a] of Object.entries(stored)) {
    if (!a?.scenarios || !a.indicators || !a.plan) continue;
    out[id] = { ...a, source: "cached", sourceNote: `Önbellek · son canlı veri ${timeLabel(a.analyzedAt)}` };
  }
  return out;
}

/** Yalnızca canlı/kısmi hazır-şehir analizlerini yazar; mevcut önbelleği silmez, üstüne ekler. */
export function saveCachedAnalyses(analyses: Store) {
  const fresh = Object.values(analyses).filter((a) => a.isPreset && (a.source === "live" || a.source === "partial"));
  if (!fresh.length) return;
  try {
    const next = read();
    for (const a of fresh) next[a.id] = a;
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* gizli pencere / kota dolu: önbellek olmadan devam et */
  }
}
