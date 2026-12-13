import { DISASTER_RECIPES } from "@/data/disasterCosts";
import { CATALOG_CAVEAT_SHORT, quakeBand, quakeFor, type QuakeStats } from "@/data/earthquake";
import { PROVINCE_HISTORY } from "@/data/provinceHistory";
import type { SourceId } from "@/data/sources";
import { RISK_WEIGHTS } from "@/lib/climateEngine";
import { landslideCount } from "@/lib/landslide";
import { DENSE_PER_KM2, factsFor, factText, populationLabel, type PlanFacts } from "@/lib/planProfile";
import type { CityAnalysis } from "@/lib/types";

/**
 * AFET SAVUNMA PLANI (deprem ve heyelan). İklim savunma planıyla aynı mantıktadır: risk bandına (25–54 orta, 55+ yüksek) ve
 * ilin profiline (yoğunluk, sanayi, liman, kıyı, PGA, heyelan kaydı) bakıp en çok 3 eylem seçer; her eyleme "neden" cümlesi,
 * bütçe tutarı, keşif dökümü ve "afet dayanıklılık puanı" katkısı yazar. Farklar ve sınırlar:
 *  - Deprem tehlikesi iklim senaryosuyla değişmez (src/data/earthquake.ts); eylemler tehlikeyi değil KAYBI azaltır.
 *  - Puan: 100 − (deprem ve heyelan risklerinin ağırlıklı toplamı). Eylemlerin kayıp azaltma üst sınırları ve doyma
 *    ölçekleri (src/data/disasterCosts.ts) EKİP VARSAYIMIDIR; ölçülmüş veya kaynaklı değildir.
 *  - Birim fiyatların çoğu ekip varsayımıdır (kaynaklı Türkiye fiyatı bulunamadı); dayanak etiketi her satırda görünür.
 * Heyelan iklim planında da vardır (yağışla tetiklenen yamaç drenajı); burada yapısal/arazi tarafıyla birlikte ele alınır.
 */
export const RISK_QUIET = 25;
export const RISK_SEVERE = 55;
/** Mikrobölgeleme eylemi için baskın PGA eşiği (g): AFAD "yüksek tehlike" sınırı. Eşik ekip varsayımıdır. */
export const ZONING_PGA_G = 0.3;
/** Erken uyarı ve hazırlık kartına ayrılan sabit pay. */
export const WARNING_SHARE = 0.1;
/** Afet bütçesi kaydırıcısı (M$) ve varsayılanı. */
export const DISASTER_BUDGET = { min: 5, max: 150, step: 5, default: 30 };

export type DisasterRisk = "quake" | "landslide";
export type DisasterIntensity = "orta" | "yuksek";
export type DisasterActionId = "quake-retrofit" | "quake-lifelines" | "quake-zoning" | "quake-industry" | "quake-rural" | "quake-tsunami" | "slope-stability" | "disaster-readiness";

export interface HistoricQuake {
  when: string;
  title: string;
  url?: string;
  refLabel?: string;
}

export interface DisasterAction {
  id: DisasterActionId;
  title: string;
  category: string;
  description: string;
  /** Bu kartın neden seçildiği: ilin kendi verisi. */
  reason: string;
  targets: DisasterRisk[];
  intensity: DisasterIntensity;
  /** Bütçe payı (0–1); tüm kartların toplamı 1. */
  share: number;
  /** Ayrılan bütçe (M$). */
  amountM: number;
  /** Bu eylemin afet dayanıklılık puanına katkısı (planda sıralı uygulanır; ekip varsayımı). */
  scoreGain: number;
  tags: { tag: "SKH 11" | "SKH 13" | "Sendai"; detail: string }[];
  steps: string[];
  sources: SourceId[];
}

export interface DisasterPlan {
  quake: number;
  landslide: number;
  budgetM: number;
  /** Plansız ve planlı afet dayanıklılık puanı (0–100; ekip varsayımı). */
  scoreBefore: number;
  scoreAfter: number;
  actions: DisasterAction[];
  summary: string;
  /** İlin kayıtlı tarihsel depremleri (yerel olay kayıtlarından). */
  history: HistoricQuake[];
}

export const DISASTER_SOURCES: SourceId[] = ["afad-deprem", "afad-tehlike", "afad-demir-2016", "cem-heyelan-2016", "dis-sendai", "dis-6306", "dis-tbdy-2018", "dis-guclendirme-haber", "dis-usgs-shakealert"];

const bandOf = (v: number): DisasterIntensity | null => (v < RISK_QUIET ? null : v >= RISK_SEVERE ? "yuksek" : "orta");
const n1 = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

/** Deprem ve heyelanın puana ağırlığı: ana skordaki ağırlıkların (0,15 · 0,14) normalleştirilmiş hâli. */
const W_Q = RISK_WEIGHTS.quake / (RISK_WEIGHTS.quake + RISK_WEIGHTS.landslide);
const W_L = 1 - W_Q;
export const disasterScore = (quake: number, landslide: number) => Math.max(0, Math.min(100, 100 - (W_Q * quake + W_L * landslide)));

function quakeFacts(q: QuakeStats | null) {
  if (!q) return "";
  const fay = `AFAD deprem tehlike bölgesi ${q.pgaNufus.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} g (50 yılda %10 aşılma olasılığı)`;
  return `${fay}; AFAD kataloğunda M≥4 deprem ${q.m4.toLocaleString("tr-TR")}, en büyüğü M${n1(q.maxMagnitude)}${q.maxMagnitudeYili ? ` (${q.maxMagnitudeYili})` : ""} (${CATALOG_CAVEAT_SHORT})`;
}

/** İlin yerel olay kayıtlarında geçen depremler (başlığında "deprem" olanlar). */
export function historicQuakes(province: string | null | undefined): HistoricQuake[] {
  const list = (province && PROVINCE_HISTORY[province]?.events) || [];
  return list
    .filter((e) => e.scope === "yerel" && /deprem/i.test(e.title))
    .map((e) => ({ when: e.when ?? String(e.year), title: e.title, url: e.refs?.[0]?.u, refLabel: e.refs?.[0]?.l }));
}

interface Pick {
  id: DisasterActionId;
  intensity: DisasterIntensity;
  priority: number;
  /** Bütçe payı ağırlığı: ana kart tam, yardımcı kartlar daha az pay alır. */
  weight: number;
}

/** Risk değerlerinden ve ilin profilinden en çok 3 eylem seçer (hazırlık kartı ayrıca eklenir). */
export function chooseDisasterIdeas(quake: number, landslide: number, q: QuakeStats | null, facts: PlanFacts | null): Pick[] {
  const picks: Pick[] = [];
  const qb = bandOf(quake);
  const sb = bandOf(landslide);
  if (qb) {
    picks.push({ id: "quake-retrofit", intensity: qb, priority: quake, weight: quake });
    if (facts?.dense) picks.push({ id: "quake-lifelines", intensity: qb, priority: quake - 1, weight: quake * 0.7 });
    if (facts && !facts.dense) picks.push({ id: "quake-rural", intensity: qb, priority: quake - 1, weight: quake * 0.6 });
    if (facts && (facts.industrial || facts.port)) picks.push({ id: "quake-industry", intensity: qb, priority: quake - 1.5, weight: quake * 0.5 });
    if (q && q.pgaNufus >= ZONING_PGA_G) picks.push({ id: "quake-zoning", intensity: qb, priority: quake - 2, weight: quake * 0.5 });
    if (facts?.coastal && qb === "yuksek" && facts.seas.some((s) => s !== "Karadeniz")) picks.push({ id: "quake-tsunami", intensity: qb, priority: quake - 3, weight: quake * 0.3 });
  }
  if (sb) picks.push({ id: "slope-stability", intensity: sb, priority: landslide, weight: landslide });
  const sorted = picks.sort((a, b) => b.priority - a.priority);
  const top = sorted.slice(0, 3);
  // Eşikteki heyelan, deprem kartları yüzünden dışarıda kalmasın: en düşük öncelikli deprem kartının yerine girer.
  const slide = sorted.find((p) => p.id === "slope-stability");
  if (slide && !top.includes(slide)) top[top.length - 1] = slide;
  return top.sort((a, b) => b.priority - a.priority);
}

type Described = Omit<DisasterAction, "reason" | "share" | "amountM" | "scoreGain" | "intensity" | "id">;
const T11_5 = { tag: "SKH 11" as const, detail: "11.5 Afet kayıplarını azaltma" };
const T11_B = { tag: "SKH 11" as const, detail: "11.b Afet risk azaltma planları" };
const T13_1 = { tag: "SKH 13" as const, detail: "13.1 Afetlere dirençlilik" };
const S_P1 = { tag: "Sendai" as const, detail: "Öncelik 1: afet riskini anlama" };
const S_P3 = { tag: "Sendai" as const, detail: "Öncelik 3: dayanıklılık için yatırım" };
const S_P4 = { tag: "Sendai" as const, detail: "Öncelik 4: hazırlık ve müdahale" };

function describe(id: DisasterActionId, intensity: DisasterIntensity, name: string, q: QuakeStats | null, facts: PlanFacts | null, slideCount: number): Described {
  const high = intensity === "yuksek";
  const people = facts ? ` ${factText.people(facts)}.` : "";
  switch (id) {
    case "quake-retrofit":
      return {
        title: high ? "Bina Güçlendirme ve Kentsel Dönüşüm" : "Bina Güçlendirme Taraması",
        category: "Yapı Güvenliği · Deprem",
        description: `${name}: ${high ? "Yüksek bantta riskli yapı stoku için taramadan güçlendirmeye ya da yıkıp yeniden yapmaya uzanan program: önce okul, hastane ve toplu konutlar." : "Orta bantta önce tarama: eski ve denetimsiz yapılar belirlenir, öncelik kamu binaları ve okullardadır; konut dönüşümü yalnızca riskli çıkanlara gider."}${people}`,
        steps: ["Kamu binaları (okul, hastane, yurt) ve eski konut stokunda hızlı tarama", high ? "Riskli çıkanlarda güçlendirme veya yıkıp yeniden yapma (6306 sayılı Kanun kapsamı)" : "Riskli çıkan kamu binalarında güçlendirme; konut için sonraki aşama bütçesi", "Yeni yapıda güncel deprem yönetmeliğine (TBDY 2018) uyum ve yapı denetimi"],
        tags: [T11_5, S_P3],
        sources: ["dis-tbdy-2018", "dis-6306", "dis-guclendirme-haber", "afad-deprem"],
        targets: ["quake"],
      };
    case "quake-lifelines":
      return {
        title: "Acil Toplanma Alanı ve Can Hattı Altyapısı",
        category: "Kentsel Dayanıklılık · Deprem",
        description: `${name}: Yoğun yerleşimde deprem sonrası ilk günler belirleyicidir. Mahalle ölçeğinde acil toplanma alanları, erişilebilir tahliye yolları, su-doğal gaz hatlarında otomatik kesme ve hastane ile itfaiye gibi kritik tesislerin kesintiye dayanıklı hâle getirilmesi.${people}`,
        steps: ["Mahalle bazında toplanma alanı ve tahliye yolu envanteri, işaretleme", "Su ve doğal gaz hatlarında otomatik kesme ve esnek bağlantılar", "Hastane ve itfaiyede alternatif su/enerji kaynağı"],
        tags: [T11_B, T13_1, S_P4],
        sources: ["dis-sendai", "afad-deprem"],
        targets: ["quake"],
      };
    case "quake-rural":
      return {
        title: "Köy ve Yığma Yapıların Güçlendirilmesi",
        category: "Yapı Güvenliği · Seyrek Yerleşim",
        description: `${name}: Yerleşim seyrek olduğundan kent altyapısı yerine ev ölçeğinde çözüm öne çıkar. Yığma ve köy yapılarında basit güçlendirme ve yapı ustası eğitimi; kırsalda yardım ve müdahalenin geç ulaşabileceği varsayılır.${people}`,
        steps: ["Yığma ve eski köy yapılarının envanteri", "Basit güçlendirme paketi (çelik hasır, bağ kirişi, perde)", "Yapı ustası ve mahalle eğitimi, köy afet planı"],
        tags: [T11_5, S_P3],
        sources: ["dis-tbdy-2018", "dis-6306", "afad-deprem"],
        targets: ["quake"],
      };
    case "quake-industry":
      return {
        title: "Sanayi ve Liman Tesislerinde Deprem Dayanıklılığı",
        category: "Kritik Tesis · Zincirleme Risk",
        description: `${name}: ${facts?.industrial ? `Sanayi payı yüksek (${factText.industry(facts)})` : "Liman ekseni var"}${facts?.port ? `; ${factText.port(facts)}` : ""}. Deprem sonrası tank yangını, kimyasal sızıntı ve rıhtım hasarı gibi zincirleme risklere karşı tesis değerlendirmesi ve deprem sensörlü otomatik kapatma.`,
        steps: ["Depolama tankı ve proses hatlarının deprem dayanımı incelemesi", "Gaz ve kimyasal hatlarda deprem eşiğinde otomatik kapanma", "Rıhtım ve dolgu zeminde sıvılaşma taraması"],
        tags: [T11_5, T13_1, S_P3],
        sources: ["dis-sendai", "afad-tehlike"],
        targets: ["quake"],
      };
    case "quake-zoning":
      return {
        title: "Yüksek Tehlike Bölgesinde Arazi Kullanımı ve Mikrobölgeleme",
        category: "Arazi Planlama · Deprem",
        description: `${name}: AFAD deprem tehlike bölgesi ${n1(q?.pgaNufus ?? 0)} g (50 yılda %10 aşılma olasılığı). Yüksek ivmeli bölgede yeni yapılaşmayı sınırlama, zemin etüdü ve mikrobölgeleme ile imar planını riske göre güncelleme.`,
        steps: ["Yüksek PGA bölgesinde zemin etüdü zorunluluğu ve yapı yüksekliği/yoğunluğu sınırları", "Zemin sınıfına göre mikrobölgeleme haritası ve imar planı güncellemesi", "Yüksek tehlike bölgesindeki mevcut kritik tesislerin envanteri"],
        tags: [{ tag: "SKH 11", detail: "11.3 Katılımcı ve sürdürülebilir planlama" }, S_P1],
        sources: ["afad-tehlike", "dis-6306"],
        targets: ["quake"],
      };
    case "quake-tsunami":
      return {
        title: "Kıyı Tsunami Tahliye ve Uyarı Hazırlığı",
        category: "Kıyı Güvenliği · Deprem",
        description: `${name}: ${facts?.seas.join(" ve ")} kıyısı var ve deprem riski yüksek bantta. Büyük bir denizaltı depreminden sonra kıyıdan yüksek zemine hızlı tahliye için yol, işaret, siren ve tatbikat gerekir. Tsunami tehlikesi bu platformda ayrı bir risk olarak puanlanmaz; kart yalnızca kıyı + yüksek deprem koşulunda önerilir.`,
        steps: ["Kıyıdan yüksek zemine tahliye yolları ve tabelalar", "Kıyı şeridinde uyarı sireni", "Mahalle, otel ve plaj işletmeleriyle tatbikat"],
        tags: [T11_B, T13_1, S_P4],
        sources: ["dis-sendai", "afad-deprem"],
        targets: ["quake"],
      };
    case "slope-stability":
      return {
        title: high ? "Yamaç Islahı ve Heyelan İzleme" : "Yamaç Drenajı ve Yapılaşma Denetimi",
        category: "Yamaç Güvenliği · Heyelan",
        description: `${name} için 1959–2013 AFAD kaydında ${slideCount} heyelan var. ${high ? "Yüksek bantta ıslah seki ve istinat yapıları, aktif kayma yüzeyinde izleme (eğimölçer) ve riskli yamaçtaki yapıların tahliyesi." : "Orta bantta yüzey ve yeraltı suyunu yamaçtan uzaklaştıran drenaj, bitki örtüsüyle yamaç koruma ve yamaçta yeni yapılaşmanın denetimi."}`,
        steps: ["Heyelan envanteri ve riskli yamaçların haritalanması", high ? "Islah seki, istinat yapısı ve eğimölçerle izleme" : "Çevirme hendeği, yüzey ve yeraltı drenajı", "Aktif kayma alanında yeni yapı izni verilmemesi"],
        tags: [T11_5, T13_1, S_P3],
        sources: ["afad-demir-2016", "cem-heyelan-2016", "dis-6306"],
        targets: ["landslide"],
      };
    case "disaster-readiness":
      return {
        title: "Afet Hazırlık, Erken Uyarı ve Tatbikat",
        category: "Hazırlık · Müdahale",
        description: `${name}: Hangi afet olursa olsun ilk saatleri belirleyen ortak kart: halkın uyarılması, mahalle afet gönüllüleri, düzenli tatbikat ve AFAD ile belediye koordinasyonu. Deprem erken uyarısı saniyeler düzeyinde süre kazandırabilir; heyelan için yağış ve yamaç hareketi eşiğine bağlı uyarı kullanılır.`,
        steps: ["Cep telefonu ve siren üzerinden halk uyarı kanalı", "Mahalle afet gönüllüleri ve yılda en az bir kez okul/kurum tatbikatı", "AFAD, belediye, sağlık ve itfaiye ortak koordinasyon planı"],
        tags: [T11_5, { tag: "SKH 13", detail: "13.3 Afet farkındalığı ve kapasite" }, S_P4],
        sources: ["dis-sendai", "afad-deprem", "dis-usgs-shakealert"],
        targets: ["quake", "landslide"],
      };
  }
}

export function buildDisasterPlan(a: CityAnalysis, budgetM: number = DISASTER_BUDGET.default): DisasterPlan {
  const crisis = a.scenarios["2053-crisis"].risks;
  const quake = crisis.quake?.value ?? 0;
  const landslide = crisis.landslide?.value ?? 0;
  const province = a.reference.air?.province ?? null;
  const q = quakeFor(province);
  const facts = factsFor(province, 0);
  const slideCount = landslideCount(province);
  const picks = chooseDisasterIdeas(quake, landslide, q, facts);
  const history = historicQuakes(province);

  const warn = picks.length > 0;
  const weights = picks.map((p) => p.weight);
  const sum = weights.reduce((s, w) => s + w, 0) || 1;
  const rest = warn ? 1 - WARNING_SHARE : 1;

  type Draft = { id: DisasterActionId; intensity: DisasterIntensity; share: number; reason: string };
  const drafts: Draft[] = picks.map((p, i) => {
    const share = (weights[i] / sum) * rest;
    const risk = p.id === "slope-stability" ? `Heyelan ${Math.round(landslide)}/100` : `Deprem ${Math.round(quake)}/100 (${quakeBand(quake).label.toLowerCase()})`;
    const band = p.intensity === "yuksek" ? "Yüksek bant (55 ve üzeri)" : "Orta bant (25–54)";
    const fact = p.id === "slope-stability" ? `${slideCount} kayıtlı heyelan` : quakeFacts(q);
    return { id: p.id, intensity: p.intensity, share, reason: `${risk}. ${band}${fact ? `: ${fact}` : ""}. Bütçenin %${Math.round(share * 100)}'i bu eyleme ayrıldı.` };
  });
  if (warn) {
    const top = Math.max(quake, landslide);
    drafts.push({ id: "disaster-readiness", intensity: bandOf(top) ?? "orta", share: WARNING_SHARE, reason: `Deprem ${Math.round(quake)} ve heyelan ${Math.round(landslide)} puanında en az biri eşikte; hazırlık kartı sabit %${Math.round(WARNING_SHARE * 100)} paydır.` });
  }

  // Puan katkısı: kartlar sırayla uygulanır; her eylem hedef riski üst sınır × doyma kadar azaltır (ekip varsayımı).
  let cq = quake;
  let cl = landslide;
  let prev = Math.round(disasterScore(cq, cl));
  const scoreBefore = prev;
  const actions: DisasterAction[] = drafts.map((d) => {
    const recipe = DISASTER_RECIPES[d.id];
    const amountM = Math.round(d.share * budgetM * 100) / 100;
    const sat = 1 - Math.exp(-amountM / (recipe.scaleM * a.costIndex));
    if (recipe.maxReductions.quake) cq *= 1 - recipe.maxReductions.quake * sat;
    if (recipe.maxReductions.landslide) cl *= 1 - recipe.maxReductions.landslide * sat;
    const s = Math.round(disasterScore(cq, cl));
    const gain = s - prev;
    prev = s;
    return { ...describe(d.id, d.intensity, a.name, q, facts, slideCount), ...d, amountM, scoreGain: gain };
  });

  const place = facts ? ` ${a.name}: ${populationLabel(facts.profile.population)} nüfus, yoğunluk ${Math.round(facts.profile.density)} kişi/km²${facts.profile.density >= DENSE_PER_KM2 ? " (yoğun yerleşim)" : ""}.` : "";
  const summary =
    picks.length === 0
      ? `${a.name} için deprem riski ${Math.round(quake)}, heyelan riski ${Math.round(landslide)}; ikisi de ${RISK_QUIET} eşiğinin altında olduğundan ayrı afet yatırımı açılmadı. Bu, afet olmayacağı anlamına gelmez; bilinen yönetmelik ve hazırlık yükümlülükleri geçerlidir.`
      : `${a.name} için plana giren afet riskleri: ${[quake >= RISK_QUIET ? `Deprem ${Math.round(quake)}` : "", landslide >= RISK_QUIET ? `Heyelan ${Math.round(landslide)}` : ""].filter(Boolean).join(", ")}.${place} Afet dayanıklılık puanı planla ${scoreBefore} → ${prev} (${budgetM} M$; ekip varsayımı).`;
  return { quake, landslide, budgetM, scoreBefore, scoreAfter: prev, actions, summary, history };
}
