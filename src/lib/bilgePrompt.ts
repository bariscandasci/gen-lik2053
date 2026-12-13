import { RISK_META, scoreBand } from "@/lib/climateEngine";
import { CATALOG_CAVEAT_SHORT, quakeFor } from "@/data/earthquake";
import { PRESET_BY_ID } from "@/data/presetCities";
import type { CostEstimate } from "@/lib/costModel";
import type { CityAnalysis, CityHistory, TimelineSummary } from "@/lib/types";

const n = (v: number, d = 0) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${n(Math.abs(v), d)}`;

/** Seçili ilin deprem verisi (AFAD tehlike haritası PGA + AFAD kataloğu); il bilinmiyorsa null. Rakamlar src/data/earthquakeStats.json'dan gelir. */
export function quakeFact(a: CityAnalysis): string | null {
  const q = quakeFor(a.reference.air?.province ?? null);
  if (!q) return null;
  return (
    `Deprem riski (0–100 bağıl indeks, AFAD Deprem Tehlike Haritası PGA): ${n(q.depremRiski)}/100; ` +
    `AFAD Deprem Tehlike Bölgesi: ${n(q.pgaNufus, 2)}g (yerleşim ağırlıklı), il içi en yüksek ${n(q.pgaMax, 2)}g (50 yılda %10 aşılma olasılığı); AFAD kataloğu (bilgi):  M≥4 deprem sayısı ${n(q.m4)}; M≥5 deprem sayısı ${n(q.m5)}; en büyük deprem M${n(q.maxMagnitude, 1)} (${CATALOG_CAVEAT_SHORT}; kesin değer gibi sunma)`
  );
}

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
    ...(quakeFact(a) ? [quakeFact(a) as string] : []),
    `Önlem alınmazsa 2053 skoru (SSP5-8.5): ${sc}/100`,
    `Talep edilen uyum bütçesi: ${f.budgetM} milyon dolar`,
    `Fonun ana kalemleri: ${allocations.map((x) => `${x.title} ${n(x.amountM, 1)} milyon dolar`).join("; ")}`,
    `Öncelikli mikro bölgeler: ${a.hotspots.slice(0, 3).map((h) => h.name).join(", ")}`,
    `Yatırım ve Net Sıfır ile 2053 skoru: ${sr}/100`,
    `2026–2053 önlenen afet hasarı: ${n(f.avoidedDamageM)} milyon dolar (her 1 dolar ${n(f.roi, 1)} dolar koruma sağlar)`,
    `Yıllık tutulan su: ${n(f.waterM3PerYear)} m³; yıllık karbon etkisi: ${n(f.co2TPerYear)} ton CO₂`,
    `1453'ten bugüne yaklaşık ısınma: ${signed(s.warmingSince1453)}°C (tarihsel yeniden yapılandırma, kesin ölçüm değil); 2053 projeksiyonu SSP5-8.5 ile ${signed(s.crisis2053)}°C, Net Sıfır ile ${signed(s.plan2053)}°C`,
    `Tarihsel iklim profili: ${history.profile}`,
  ];

  const system =
    "Sen TÜBİTAK BİLGEM'in geliştirdiği Bilge adlı Türkçe yapay zekâ asistanısın. Belediyeler için iklim uyum finansmanı başvuruları yazan deneyimli bir uzmansın. " +
    "Resmî, açık ve ikna edici bir Türkçe kullanırsın. Yalnızca sana verilen rakamları kullanırsın; yeni rakam, kurum adı ya da kaynak uydurmazsın.";

  const user =
    `Aşağıdaki verilerle ${a.name} için İklim Uyum Projesi teklifinin "Yönetici Özeti" bölümünü yaz.\n` +
    "Kurallar: tek paragraf, 3–4 cümle, en fazla 55 kelime; madde işareti ve başlık kullanma; riski ve önlem alınmazsa 2053 tablosunu, " +
    "talep edilen fonu ve beklenen getiriyi kısaca anlat.\n\n" +
    `Veriler:\n${facts.map((x) => `- ${x}`).join("\n")}`;

  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];
}

/** Model çıktısındaki boşluk ve rol etiketi kalıntılarını temizler. */
export function tidyModelText(text: string) {
  return text
    .replace(/^\s*(###\s*)?(Asistan|Bilge|Yönetici Özeti|Cevap)\s*:\s*/i, "")
    .replace(/\s*(\[SON\]|SORU:)[\s\S]*$/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ───────────────────────── Canlı strateji (base model için tamamlanacak şablonlar) ─────────────────────────

export type StrategySection = "history" | "plan" | "hotspots";
export type StrategyParts = Partial<Record<StrategySection, string>>;

const HEADERS: Record<StrategySection, string> = {
  history: "TARİHSEL İLHAM",
  plan: "YZ SAVUNMA PLANI",
  hotspots: "MİKRO-BÖLGE GEREKÇESİ",
};

export const BILGE_STOP = ["[SON]", "\n###", "\n=== "];

const BILGE_SYSTEM =
  "Sen TÜBİTAK BİLGEM'in geliştirdiği Bilge adlı Türkçe yapay zekâ asistanısın; belediyeler için iklim uyum stratejisi yazan deneyimli bir uzmansın. " +
  "Resmî, kısa ve somut yazarsın. Yalnızca verilen rakamları ve yer adlarını kullanırsın; yeni rakam, kurum ya da kaynak uydurmazsın.";

function cityFacts(a: CityAnalysis, history: CityHistory) {
  const f = a.finance;
  const now = a.scenarios["2026"];
  const risks = (Object.keys(RISK_META) as (keyof typeof RISK_META)[])
    .map((k) => ({ label: RISK_META[k].label, value: now.risks[k].value }))
    .sort((x, y) => y.value - x.value);
  const alloc = [...f.allocations].sort((x, y) => y.amountM - x.amountM).slice(0, 3);
  const defense = PRESET_BY_ID[a.id]?.historicDefense;
  return [
    `Şehir: ${a.name} (${a.country})`,
    `2026 dayanıklılık skoru: ${now.score}/100 (${scoreBand(now.score).label})`,
    `Riskler: ${risks.map((r) => `${r.label} ${n(r.value)}/100`).join(", ")}`,
    ...(quakeFact(a) ? [quakeFact(a) as string] : []),
    `Önlem alınmazsa 2053 skoru: ${a.scenarios["2053-crisis"].score}/100; plan ve Net Sıfır ile: ${a.scenarios["2053-resilient"].score}/100`,
    `Seçilen proje bütçesi: ${f.budgetM} milyon dolar (önlenen hasar ${n(f.avoidedDamageM)} milyon dolar, getiri ${n(f.roi, 1)} kat)`,
    `Bütçe kalemleri: ${alloc.map((x) => `${x.title} ${n(x.amountM, 1)} M$`).join("; ")}`,
    `Mikro bölgeler (öncelik sırasıyla): ${a.hotspots.map((h) => `${h.rank}. ${h.name} [${RISK_META[h.risk].label}, öncelik ${h.priority}, ${n(h.budgetM, 1)} M$, ${h.exposed}]`).join("; ")}`,
    `Tarihsel iklim profili: ${history.profile}`,
    ...(defense ? [`Tarihsel savunma örneği: ${defense.title} — ${defense.story}`] : []),
  ];
}

/** Tarihsel İlham + YZ Savunma Planı + mikro-bölge gerekçesi: tek çağrıda, başlıklı metin olarak. */
export function buildStrategyPrompt(a: CityAnalysis, history: CityHistory) {
  const user =
    "Aşağıdaki iklim savunma dosyası yarım kalmıştır. Dosyayı, verilere dayanarak ve yazım kurallarına uyarak kaldığı yerden tamamla.\n\n" +
    "=== YAZIM KURALLARI ===\n" +
    "- Üç bölüm yazılır: [TARİHSEL İLHAM] 2–3 cümle (şehrin tarihsel savunma örneğinin bugünkü plana ilham verişi), " +
    "[YZ SAVUNMA PLANI] 3–4 cümle (seçilen bütçeyle ne yapılacak, 2053 skoru nasıl değişir), " +
    "[MİKRO-BÖLGE GEREKÇESİ] 2–3 cümle (neden bu mikro bölgeler öncelikli).\n" +
    "- Madde işareti kullanma; her bölüm düz paragraftır. Son bölümden sonra [SON] yaz.\n\n" +
    `=== VERİLER ===\n${cityFacts(a, history).map((x) => `- ${x}`).join("\n")}\n\n` +
    `=== İKLİM SAVUNMA DOSYASI: ${a.name.toLocaleUpperCase("tr-TR")} · ${a.finance.budgetM} M$ ===\n` +
    `[${HEADERS.history}]\n`;
  return [
    { role: "system" as const, content: BILGE_SYSTEM },
    { role: "user" as const, content: user },
  ];
}

/** Base modelin ürettiği `[BAŞLIK] metin` bloklarını ayrıştırır (başlık ilk bölüm için istemde açılmıştır). */
export function parseStrategy(raw: string): StrategyParts {
  const text = `[${HEADERS.history}]\n${raw}`;
  const out: StrategyParts = {};
  (Object.keys(HEADERS) as StrategySection[]).forEach((key) => {
    const m = text.match(new RegExp(`\\[${HEADERS[key]}\\]\\s*([\\s\\S]*?)(?=\\n?\\s*\\[(?:${Object.values(HEADERS).join("|")}|SON)\\]|$)`, "i"));
    const body = m ? tidyModelText(m[1]).replace(/\[SON\][\s\S]*$/i, "").trim() : "";
    if (body.length >= 20 && !(key in out)) out[key] = body;
  });
  return out;
}

/** Hazır 3 strateji sorusu. */
export const QUICK_QUESTIONS = [
  "Bu bütçeyle ilk 12 ayda hangi üç eylemi başlatmalıyız?",
  "Önlem alınmazsa 2053'te bu şehri en çok hangi risk tehdit eder?",
  "Karar vericileri ikna edecek en güçlü üç argüman nedir?",
];

/** Base model üretimi bu dizilerden birini görünce durur (kendi kendine yeni soru üretmesin). */
// "\n\n": few-shot örnekleri boş satırla ayrıldığı için model cevabı bitirince boş satır koyar; orada durmak gereksiz belirteç üretimini keser.
export const QA_STOP = ["\n\n", "\nSoru:", "\nSORU:", "\nKullanıcı", "###"];
export const QA_REPETITION_PENALTY = 1.18;

// Prompt kısa tutulur: RTX 3050 + CPU hibrit modda istem işleme süresi istem uzunluğuyla doğru orantılıdır.
const QA_FEWSHOT =
  "Bilge, Türkçe konuşan yapay zekâ asistanıdır. Her soruya doğrudan, net ve kısa (1–3 cümle) yanıt verir; soruyu tekrar etmez.\n\n" +
  "Soru: Fotosentez nedir?\n" +
  "Cevap: Bitkilerin güneş ışığı, su ve karbondioksitten besin ve oksijen üretmesidir.\n\n" +
  "Soru: Kıyı kenti sel riskine karşı ilk adım olarak ne yapmalı?\n" +
  "Cevap: Önce en riskli mahalleleri gösteren bir taşkın haritası çıkarmalı, ardından geçirgen yüzeyler gibi düşük maliyetli önlemlere öncelik vermelidir.\n\n";

const CITY_TOPIC = /deprem|fay\b|iklim|risk|bütçe|butce|plan|sel\b|taşkın|sıcak|kuraklık|kıyı|maliyet|cop|skor|2053|eylem|jüri|argüman|tehdit|ısı|yağış|deniz|fon\b|yatırım|dayanıklılık|şehir|kent|belediye/i;

/** Yalnızca soru şehir/iklimle ilgiliyse eklenen, iki satırlık kompakt bağlam. */
function qaContext(a: CityAnalysis) {
  const f = a.finance;
  const now = a.scenarios["2026"];
  const risks = (Object.keys(RISK_META) as (keyof typeof RISK_META)[])
    .map((k) => ({ label: RISK_META[k].label, value: now.risks[k].value }))
    .sort((x, y) => y.value - x.value)
    .slice(0, 2)
    .map((r) => `${r.label} ${n(r.value)}/100`)
    .join(", ");
  const items = [...f.allocations].sort((x, y) => y.amountM - x.amountM).slice(0, 3).map((x) => `${x.title} ${n(x.amountM, 1)} M$`).join("; ");
  return (
    `[Bağlam: ${a.name} · 2026 skoru ${now.score}/100 · en yüksek riskler: ${risks} · 2053 skoru önlemsiz ${a.scenarios["2053-crisis"].score}, planla ${a.scenarios["2053-resilient"].score}]\n` +
    (quakeFact(a) ? `[${quakeFact(a)}]\n` : "") +
    `[Seçilen bütçe ${f.budgetM} M$: ${items}]\n\n`
  );
}

/** Sohbet tipi (instruct) modeller için: Gemini gibi motorlara gidecek system + user mesajları. */
export function buildChatMessages(a: CityAnalysis, question: string) {
  const q = question.trim().replace(/\s+/g, " ");
  const onTopic = CITY_TOPIC.test(q) || q.toLowerCase().includes(a.shortName.toLowerCase()) || q.toLowerCase().includes(a.name.toLowerCase());
  const system =
    "Sen SurHattı 2053 iklim dayanıklılık platformunun Türkçe strateji danışmanısın. Çok kısa yanıt verirsin: en fazla 2 cümle, toplam 40 kelimeyi geçmez; giriş/özet cümlesi, liste ve madde işareti kullanmazsın; soruyu tekrar etmezsin; " +
    "genel sorulara da normal bir asistan gibi yanıt verirsin. Şehir verisi verilirse yalnızca soru o şehirle ya da iklim stratejisiyle ilgiliyse kullanırsın ve veride olmayan rakam uydurmazsın.";
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: (onTopic ? qaContext(a) : "") + q },
  ];
}

/**
 * Serbest soru-cevap: base model için kısa few-shot tamamlama şablonu (`Soru: …\nCevap:` ile biter).
 * Şehir verisi yalnızca soru şehir/iklimle ilgiliyse eklenir. Tek mesajdır; sunucuya `raw` ile gider.
 */
export function buildQaPrompt(a: CityAnalysis, _history: CityHistory, question: string) {
  const q = question.trim().replace(/\s+/g, " ");
  const onTopic = CITY_TOPIC.test(q) || q.toLowerCase().includes(a.shortName.toLowerCase()) || q.toLowerCase().includes(a.name.toLowerCase());
  const content = QA_FEWSHOT + (onTopic ? qaContext(a) : "") + `Soru: ${q}\nCevap:`;
  return [{ role: "user" as const, content }];
}

/** Base model çıktısını sohbet cevabına çevirir: yeni soru/rol etiketinde keser, soru yankısını ve tekrar eden cümleleri atar. */
export function cleanAnswer(raw: string, question = "") {
  let text = raw.replace(/^\s+/, "").split(/\n\s*\n|\n\s*(?:Soru|SORU|Kullanıcı|Asistan)\b|###|\[SON\]/)[0];
  text = tidyModelText(text);
  const q = question.trim().replace(/\s+/g, " ");
  if (q && text.toLowerCase().startsWith(q.toLowerCase())) text = text.slice(q.length).replace(/^[\s?:.\-–]+/, "");
  const seen = new Set<string>();
  const sentences = text.match(/[^.!?\n]+[.!?]*\s*/g) ?? [text];
  text = sentences.filter((s) => {
    const k = s.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).join("").trim();
  return text;
}


// ───────────────────────── Eylem kartı soru-cevap ─────────────────────────

export const ACTION_QUICK_QUESTIONS = [
  "Bu eylem neden bu şehirde öncelikli?",
  "Uygulamada en büyük engeller ve riskler neler?",
  "İlk 12 ayda nasıl başlanır?",
  "Bütçe yetmezse neyi kısmalıyız?",
] as const;

export interface ActionAskContext {
  title: string;
  category: string;
  reason: string;
  description: string;
  amountM: number;
  scoreGain: number;
  /** Tahmini maliyet (M$): beklenen ve aralık; yoksa undefined. */
  baseM?: number;
  lowM?: number;
  highM?: number;
  /** Keşif dökümü satırları: "Ad: tutar M$ (dayanak)". */
  lines: string[];
  targetRisks: string[];
  /** Verilirse bütçe/skor satırının yerine geçer (ör. afet planında tutar ve skor puanı hesaplanmaz). */
  note?: string;
}

function actionContextText(a: CityAnalysis, c: ActionAskContext) {
  const cost = c.baseM !== undefined ? `Tahmini maliyet ${n(c.baseM, 1)} M$ (aralık ${n(c.lowM ?? 0, 1)}–${n(c.highM ?? 0, 1)}); ` : "";
  return (
    `[Şehir: ${a.name} · 2026 skoru ${a.scenarios["2026"].score}/100 · 2053 önlemsiz ${a.scenarios["2053-crisis"].score}, planla ${a.scenarios["2053-resilient"].score}]\n` +
    `[Eylem: ${c.title} (${c.category}). Hedef riskler: ${c.targetRisks.join(", ") || "yok"}. ${c.description}]\n` +
    `[Neden seçildi: ${c.reason}]\n` +
    (c.note ? `[${c.note}]\n` : `[${cost}ayrılan bütçe ${n(c.amountM, 1)} M$; 2053 skoruna katkı +${c.scoreGain} puan]\n`) +
    (c.lines.length ? `[Keşif dökümü: ${c.lines.join("; ")}]\n` : "")
  );
}

/** Eylem kartındaki soru için Gemini mesajları: yalnızca verilen eylem verisiyle, uydurmadan, kısa. */
export function buildActionChatMessages(a: CityAnalysis, c: ActionAskContext, question: string) {
  const q = question.trim().replace(/\s+/g, " ");
  const system =
    "Sen SurHattı 2053 platformunda belirli bir iklim veya afet (deprem, heyelan) uyum eyleminin analistisin. Türkçe, en fazla 4 cümle ve 80 kelimeyle yanıt verirsin; liste ve madde işareti kullanmazsın; soruyu tekrar etmezsin. " +
    "Önce verilen eylem verisine dayanırsın; veride olmayan rakam, tarih veya kurum adı uydurmazsın. Veri yetmiyorsa bunu söyleyip genel mühendislik/planlama bilgisiyle sınırlı ve temkinli yanıt verirsin.";
  return [
    { role: "system" as const, content: system },
    { role: "user" as const, content: actionContextText(a, c) + "\nSoru: " + q },
  ];
}

/** Aynı soru için yerel Bilge-9B (base model) few-shot istemi. */
export function buildActionQaPrompt(a: CityAnalysis, c: ActionAskContext, question: string) {
  const q = question.trim().replace(/\s+/g, " ");
  return [{ role: "user" as const, content: QA_FEWSHOT + actionContextText(a, c) + `Soru: ${q}\nCevap:` }];
}

// ───────────────────────── Maliyet gerekçesi ─────────────────────────

const fmtM = (v: number) => n(v, v < 10 ? 1 : 0);

/** Maliyet motorunun hesapladığı satırlar: Bilge rakam üretmez, yalnızca gerekçelendirir. */
export function buildCostPrompt(a: CityAnalysis, est: CostEstimate) {
  const facts = est.lines.map(
    (l) =>
      `${l.title}: ${l.scopeNote}. Hesap: ${l.calcLabel}. Beklenen ${fmtM(l.baseM)} M$ (aralık ${fmtM(l.lowM)}–${fmtM(l.highM)} M$). Bütçe payı ${fmtM(l.allocatedM)} M$. Birim fiyat dayanağı: ${
        l.item.basis === "kaynak" ? "doğrudan kaynak" : l.item.basis === "turetme" ? "kaynak rakamlarından türetme" : "ekip varsayımı"
      }`,
  );
  const user =
    "Aşağıdaki maliyet tahmin tablosu için kısa bir 'Maliyet Gerekçesi' yaz. 3–4 cümle; hangi kalemin en belirsiz olduğunu, aralığın neden geniş olduğunu ve " +
    "bunun ön fizibilite tahmini olduğunu söyle. Tabloda olmayan hiçbir rakam yazma; rakamları aynen kullan.\n\n" +
    `=== MALİYET TABLOSU (${a.name}, toplam ${fmtM(est.totalBaseM)} M$, aralık ${fmtM(est.totalLowM)}–${fmtM(est.totalHighM)} M$) ===\n${facts.map((x) => `- ${x}`).join("\n")}\n\n` +
    "=== DOSYA ===\n[MALİYET GEREKÇESİ]\n";
  return [
    { role: "system" as const, content: BILGE_SYSTEM },
    { role: "user" as const, content: user },
  ];
}

const NUM = /\d[\d.,]*/g;
const normNum = (t: string) => t.replace(/[.,]+$/, "");

/** Yanıttaki 10 ve üzeri her sayı, istemdeki tablodan gelmiyorsa metin reddedilir (boş döner). */
export function validateCostText(raw: string, prompt: { content: string }[]): string {
  const text = tidyModelText(raw.replace(/^\s*\[MALİYET GEREKÇESİ\]\s*/i, ""));
  if (text.length < 40) return "";
  const allowed = new Set((prompt.map((m) => m.content).join("\n").match(NUM) ?? []).map(normNum));
  for (const tok of text.match(NUM) ?? []) {
    const t = normNum(tok);
    const value = parseFloat(t.replace(/\./g, "").replace(",", "."));
    if (value >= 10 && !allowed.has(t)) return "";
  }
  return text;
}
