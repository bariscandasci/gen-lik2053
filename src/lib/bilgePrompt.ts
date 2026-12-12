import { RISK_META, scoreBand } from "@/lib/climateEngine";
import type { CityAnalysis, CityHistory, TimelineSummary } from "@/lib/types";

const n = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${n(Math.abs(v), d)}`;

/**
 * Bilge-9B'ye gidecek yönetici özeti istemi. Tüm rakamlar SurHattı motorundan gelir;
 * model yalnızca bunları kurumsal Türkçe bir metne dönüştürür.
 */
export function buildExecutiveSummaryPrompt(a: CityAnalysis, history: CityHistory, s: TimelineSummary) {
  const f = a.finance;
  const now = a.scenarios["2026"];
  const s0 = now.score;
  const sc = a.scenarios["2053-crisis"].score;
  const sr = a.scenarios["2053-resilient"].score;
  const topRisks = (Object.keys(RISK_META) as (keyof typeof RISK_META)[])
    .map((k) => ({ label: RISK_META[k].label, value: now.risks[k].value }))
    .sort((x, y) => y.value - x.value)
    .slice(0, 2);
  const allocations = [...f.allocations].sort((x, y) => y.amountM - x.amountM).slice(0, 3);

  const facts = [
    `Şehir: ${a.name} (${a.country})`,
    `2026 dayanıklılık skoru: ${s0}/100 (${scoreBand(s0).label})`,
    `En yüksek riskler: ${topRisks.map((r) => `${r.label} ${n(r.value)}/100`).join(", ")}`,
    `Önlem alınmazsa 2053 skoru (SSP5-8.5): ${sc}/100`,
    `Talep edilen COP31 uyum fonu: ${f.budgetM} milyon dolar`,
    `Fonun ana kalemleri: ${allocations.map((x) => `${x.title} ${n(x.amountM, 1)} milyon dolar`).join("; ")}`,
    `Öncelikli mikro bölgeler: ${a.hotspots.slice(0, 3).map((h) => h.name).join(", ")}`,
    `Yatırım ve Net Sıfır ile 2053 skoru: ${sr}/100`,
    `2026–2053 önlenen afet hasarı: ${n(f.avoidedDamageM)} milyon dolar (her 1 dolar ${n(f.roi, 1)} dolar koruma sağlar)`,
    `Yıllık tutulan su: ${n(f.waterM3PerYear)} m³; yıllık karbon etkisi: ${n(f.co2TPerYear)} ton CO₂`,
    `1453'ten bugüne ısınma: ${signed(s.warmingSince1453)}°C; 2053 projeksiyonu SSP5-8.5 ile ${signed(s.crisis2053)}°C, Net Sıfır ile ${signed(s.plan2053)}°C`,
    `Tarihsel iklim profili: ${history.profile}`,
  ];

  const system =
    "Sen TÜBİTAK BİLGEM'in geliştirdiği Bilge adlı Türkçe yapay zekâ asistanısın. Belediyeler için iklim uyum finansmanı başvuruları yazan deneyimli bir uzmansın. " +
    "Resmî, açık ve ikna edici bir Türkçe kullanırsın. Yalnızca sana verilen rakamları kullanırsın; yeni rakam, kurum adı ya da kaynak uydurmazsın.";

  const user =
    `Aşağıdaki verilerle ${a.name} için COP31 İklim Uyum Fonu başvurusunun "Yönetici Özeti" bölümünü yaz.\n` +
    "Kurallar: 2 paragraf, toplam 110–160 kelime; madde işareti ve başlık kullanma; ilk paragrafta riski ve önlem alınmazsa 2053 tablosunu, " +
    "ikinci paragrafta talep edilen fonu, nereye harcanacağını ve beklenen getiriyi anlat.\n\n" +
    `Veriler:\n${facts.map((x) => `- ${x}`).join("\n")}`;

  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];
}

/** Model çıktısındaki boşluk ve rol etiketi kalıntılarını temizler. */
export function tidyModelText(text: string) {
  return text
    .replace(/^\s*(###\s*)?(Asistan|Bilge|Yönetici Özeti)\s*:\s*/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
