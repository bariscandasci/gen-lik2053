import type { PathKey } from "@/lib/types";

export interface ReportParams {
  /** Hazır şehir kimliği; özel nokta için null. */
  cityId: string | null;
  lat?: number;
  lon?: number;
  label?: string;
  year: number;
  path: PathKey;
  budgetM: number;
  /** Sayfa açılınca yazdırma penceresini kendiliğinden aç. */
  print?: boolean;
  demo?: boolean;
}

/** Rapor sayfasının adresi: uygulamanın paylaşılabilir URL parametreleriyle aynı adlar. */
export function reportHref(p: ReportParams): string {
  const q = new URLSearchParams();
  if (p.cityId) q.set("city", p.cityId);
  else if (p.lat !== undefined && p.lon !== undefined) {
    q.set("pt", `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`);
    if (p.label) q.set("label", p.label);
  }
  q.set("year", String(p.year));
  q.set("path", p.path);
  q.set("budget", String(p.budgetM));
  if (p.demo) q.set("demo", "1");
  if (p.print) q.set("print", "1");
  return `/rapor?${q.toString()}`;
}
