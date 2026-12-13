import { quakeBand, quakeFor, type QuakeStats } from "@/data/earthquake";
import type { SourceId } from "@/data/sources";
import { landslideCount } from "@/lib/landslide";
import { DENSE_PER_KM2, factsFor, factText, populationLabel, type PlanFacts } from "@/lib/planProfile";
import type { CityAnalysis } from "@/lib/types";

/**
 * AFET SAVUNMA PLANI (deprem ve heyelan). İklim savunma planıyla aynı mantıktadır: risk bandına (25–54 orta, 55+ yüksek) ve
 * ilin profiline bakıp en çok 3 eylem seçer, her eyleme "neden" cümlesi yazar, bütçe payı verir. Farklar:
 *  - Deprem tehlikesi iklim senaryosuyla değişmez (src/data/earthquake.ts); plan tehlikeyi değil, kaybı azaltır.
 *  - Bu yüzden "skora katkı puanı" ve TL/$ tutarı hesaplanmaz: il bazında kaynaklı birim maliyet ve kayıp verisi yoktur.
 *    Yalnızca öncelik sırası ve bütçe PAYI (%) verilir; pay, risk puanlarından orantılı hesaplanan ekip varsayımıdır.
 * Heyelan iklim planında da vardır (yağışla tetiklenen yamaç drenajı); burada yapısal/arazi tarafıyla birlikte ele alınır.
 */
export const RISK_QUIET = 25;
export const RISK_SEVERE = 55;
/** Mikrobölgeleme eylemi için baskın PGA eşiği (g): AFAD "yüksek tehlike" sınırı. Eşik ekip varsayımıdır. */
export const ZONING_PGA_G = 0.3;
/** Erken uyarı ve hazırlık kartına ayrılan sabit pay (%). */
export const WARNING_SHARE = 0.1;

export type DisasterRisk = "quake" | "landslide";
export type DisasterIntensity = "orta" | "yuksek";

export interface DisasterAction {
  id: "quake-retrofit" | "quake-lifelines" | "quake-zoning" | "slope-stability" | "disaster-readiness";
  title: string;
  category: string;
  description: string;
  /** Bu kartın neden seçildiği: ilin kendi verisi. */
  reason: string;
  targets: DisasterRisk[];
  intensity: DisasterIntensity;
  /** Bütçe payı (0–1); tüm kartların toplamı 1. */
  share: number;
  tags: { tag: "SKH 11" | "SKH 13" | "Sendai"; detail: string }[];
  /** Uygulama adımları (genel mühendislik/planlama yönü; rakamsız). */
  steps: string[];
  sources: SourceId[];
}

export interface DisasterPlan {
  quake: number;
  landslide: number;
  actions: DisasterAction[];
  summary: string;
}

export const DISASTER_SOURCES: SourceId[] = ["afad-deprem", "afad-tehlike", "afad-demir-2016", "cem-heyelan-2016", "dis-sendai", "dis-6306", "dis-tbdy-2018"];

const bandOf = (v: number): DisasterIntensity | null => (v < RISK_QUIET ? null : v >= RISK_SEVERE ? "yuksek" : "orta");
const n1 = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

function quakeFacts(q: QuakeStats | null) {
  if (!q) return "";
  const fay = `AFAD deprem tehlike bölgesi ${q.pgaBaskin.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} g (50 yılda %10 aşılma olasılığı)`;
  return `${fay}; AFAD kataloğunda M≥4 deprem ${q.m4.toLocaleString("tr-TR")}, en büyüğü M${n1(q.maxMagnitude)}${q.maxMagnitudeYili ? ` (${q.maxMagnitudeYili})` : ""}`;
}

interface Pick {
  id: DisasterAction["id"];
  intensity: DisasterIntensity;
  priority: number;
  /** Bütçe payı ağırlığı: ana kart tam, yardımcı kartlar daha az pay alır. */
  weight: number;
}

/** Risk değerlerinden ve ilin profilinden en çok 3 eylem seçer (erken uyarı/hazırlık ayrıca eklenir). */
export function chooseDisasterIdeas(quake: number, landslide: number, q: QuakeStats | null, facts: PlanFacts | null): Pick[] {
  const picks: Pick[] = [];
  const qb = bandOf(quake);
  const sb = bandOf(landslide);
  if (qb) {
    picks.push({ id: "quake-retrofit", intensity: qb, priority: quake, weight: quake });
    if (facts?.dense) picks.push({ id: "quake-lifelines", intensity: qb, priority: quake - 1, weight: quake * 0.7 });
    if (q && q.pgaBaskin >= ZONING_PGA_G) picks.push({ id: "quake-zoning", intensity: qb, priority: quake - 2, weight: quake * 0.5 });
  }
  if (sb) picks.push({ id: "slope-stability", intensity: sb, priority: landslide, weight: landslide });
  const sorted = picks.sort((a, b) => b.priority - a.priority);
  const top = sorted.slice(0, 3);
  // Eşikteki heyelan, üç deprem kartı yüzünden dışarıda kalmasın: en düşük öncelikli deprem kartının yerine girer.
  const slide = sorted.find((p) => p.id === "slope-stability");
  if (slide && !top.includes(slide)) top[top.length - 1] = slide;
  return top.sort((a, b) => b.priority - a.priority);
}

function describe(id: DisasterAction["id"], intensity: DisasterIntensity, name: string, q: QuakeStats | null, facts: PlanFacts | null, slideCount: number) {
  const high = intensity === "yuksek";
  switch (id) {
    case "quake-retrofit":
      return {
        title: high ? "Bina Güçlendirme ve Kentsel Dönüşüm" : "Bina Güçlendirme Taraması",
        category: "Yapı Güvenliği · Deprem",
        description: `${name}: ${high ? "Yüksek bantta riskli yapı stoku için taramadan güçlendirmeye ya da yıkıp yeniden yapmaya uzanan program: önce okul, hastane ve toplu konutlar." : "Orta bantta önce tarama: eski ve denetimsiz yapılar belirlenir, öncelik kamu binaları ve okullardadır; güçlendirme/dönüşüm yalnızca riskli çıkanlara gider."}${facts ? ` ${factText.people(facts)}.` : ""}`,
        steps: [
          "Kamu binaları (okul, hastane, yurt) ve eski konut stokunda hızlı tarama",
          "Riskli çıkanlarda güçlendirme veya yıkıp yeniden yapma (6306 sayılı Kanun kapsamı)",
          "Yeni yapıda güncel deprem yönetmeliğine (TBDY 2018) uyum ve yapı denetimi",
        ],
        tags: [
          { tag: "SKH 11" as const, detail: "11.5 Afet kayıplarını azaltma" },
          { tag: "Sendai" as const, detail: "Öncelik 3: dayanıklılık için yatırım" },
        ],
        sources: ["dis-tbdy-2018", "dis-6306", "afad-deprem"] as SourceId[],
        targets: ["quake"] as DisasterRisk[],
      };
    case "quake-lifelines":
      return {
        title: "Acil Toplanma Alanı ve Can Hattı Altyapısı",
        category: "Kentsel Dayanıklılık · Deprem",
        description: `${name}: Yoğun yerleşimde deprem sonrası ilk günler belirleyicidir. Mahalle ölçeğinde acil toplanma alanları, erişilebilir tahliye yolları, su-elektrik-doğal gaz-iletişim hatlarının ve hastane ile itfaiye gibi kritik tesislerin kesintiye dayanıklı hâle getirilmesi.${facts ? ` ${factText.people(facts)}.` : ""}`,
        steps: ["Mahalle bazında toplanma alanı ve tahliye yolu envanteri, işaretleme", "Su, enerji ve doğal gaz hatlarında otomatik kesme ve esnek bağlantılar", "Hastane ve itfaiyede alternatif su/enerji kaynağı"],
        tags: [
          { tag: "SKH 11" as const, detail: "11.b Afet risk azaltma planları" },
          { tag: "SKH 13" as const, detail: "13.1 Afetlere dirençlilik" },
          { tag: "Sendai" as const, detail: "Öncelik 4: hazırlık ve müdahale" },
        ],
        sources: ["dis-sendai", "afad-deprem"] as SourceId[],
        targets: ["quake"] as DisasterRisk[],
      };
    case "quake-zoning":
      return {
        title: "Yüksek Tehlike Bölgesinde Arazi Kullanımı ve Mikrobölgeleme",
        category: "Arazi Planlama · Deprem",
        description: `${name}: AFAD deprem tehlike bölgesi ${n1(q?.pgaBaskin ?? 0)} g (50 yılda %10 aşılma olasılığı). Yüksek ivmeli bölgede yeni yapılaşmayı sınırlama, zemin etüdü ve mikrobölgeleme ile imar planını riske göre güncelleme.`,
        steps: ["Yüksek PGA bölgesinde zemin etüdü zorunluluğu ve yapı yüksekliği/yoğunluğu sınırları", "Zemin sınıfına göre mikrobölgeleme haritası ve imar planı güncellemesi", "Yüksek tehlike bölgesindeki mevcut kritik tesislerin envanteri"],
        tags: [
          { tag: "SKH 11" as const, detail: "11.3 Katılımcı ve sürdürülebilir planlama" },
          { tag: "Sendai" as const, detail: "Öncelik 1: afet riskini anlama" },
        ],
        sources: ["afad-tehlike", "dis-6306"] as SourceId[],
        targets: ["quake"] as DisasterRisk[],
      };
    case "slope-stability":
      return {
        title: high ? "Yamaç Islahı ve Heyelan İzleme" : "Yamaç Drenajı ve Yapılaşma Denetimi",
        category: "Yamaç Güvenliği · Heyelan",
        description: `${name} için 1959–2013 AFAD kaydında ${slideCount} heyelan var. ${high ? "Yüksek bantta ıslah seki ve istinat yapıları, aktif kayma yüzeyinde izleme (eğimölçer) ve riskli yamaçtaki yapıların tahliyesi." : "Orta bantta yüzey ve yeraltı suyunu yamaçtan uzaklaştıran drenaj, bitki örtüsüyle yamaç koruma ve yamaçta yeni yapılaşmanın denetimi."}`,
        steps: ["Heyelan envanteri ve riskli yamaçların haritalanması", high ? "Islah seki, istinat yapısı ve eğimölçerle izleme" : "Çevirme hendeği, yüzey ve yeraltı drenajı", "Aktif kayma alanında yeni yapı izni verilmemesi"],
        tags: [
          { tag: "SKH 11" as const, detail: "11.5 Afet kayıplarını azaltma" },
          { tag: "SKH 13" as const, detail: "13.1 Afetlere dirençlilik" },
          { tag: "Sendai" as const, detail: "Öncelik 3: dayanıklılık için yatırım" },
        ],
        sources: ["afad-demir-2016", "cem-heyelan-2016", "dis-6306"] as SourceId[],
        targets: ["landslide"] as DisasterRisk[],
      };
    case "disaster-readiness":
      return {
        title: "Afet Hazırlık, Erken Uyarı ve Tatbikat",
        category: "Hazırlık · Müdahale",
        description: `${name}: Hangi afet olursa olsun ilk saatleri belirleyen ortak kart: halkın uyarılması, mahalle afet gönüllüleri, düzenli tatbikat ve AFAD ile belediye koordinasyonu. Deprem erken uyarısı saniyeler düzeyinde süre kazandırabilir; heyelan için yağış ve yamaç hareketi eşiğine bağlı uyarı kullanılır.`,
        steps: ["Cep telefonu ve siren üzerinden halk uyarı kanalı", "Mahalle afet gönüllüleri ve yılda en az bir kez okul/kurum tatbikatı", "AFAD, belediye, sağlık ve itfaiye ortak koordinasyon planı"],
        tags: [
          { tag: "SKH 11" as const, detail: "11.5 Afet kayıplarını azaltma" },
          { tag: "SKH 13" as const, detail: "13.3 Afet farkındalığı ve kapasite" },
          { tag: "Sendai" as const, detail: "Öncelik 4: hazırlık ve müdahale" },
        ],
        sources: ["dis-sendai", "afad-deprem"] as SourceId[],
        targets: ["quake", "landslide"] as DisasterRisk[],
      };
  }
}

export function buildDisasterPlan(a: CityAnalysis): DisasterPlan {
  const crisis = a.scenarios["2053-crisis"].risks;
  const quake = crisis.quake?.value ?? 0;
  const landslide = crisis.landslide?.value ?? 0;
  const province = a.reference.air?.province ?? null;
  const q = quakeFor(province);
  const facts = factsFor(province, 0);
  const slideCount = landslideCount(province);
  const picks = chooseDisasterIdeas(quake, landslide, q, facts);

  const warn = picks.length > 0;
  const weights = picks.map((p) => p.weight);
  const sum = weights.reduce((s, w) => s + w, 0) || 1;
  const rest = warn ? 1 - WARNING_SHARE : 1;

  const mk = (id: DisasterAction["id"], intensity: DisasterIntensity, share: number, reason: string): DisasterAction => {
    const d = describe(id, intensity, a.name, q, facts, slideCount);
    return { id, intensity, share, reason, ...d };
  };
  const actions: DisasterAction[] = picks.map((p, i) => {
    const share = (weights[i] / sum) * rest;
    const risk = p.id === "slope-stability" ? `Heyelan ${Math.round(landslide)}/100` : `Deprem ${Math.round(quake)}/100 (${quakeBand(quake).label.toLowerCase()})`;
    const band = p.intensity === "yuksek" ? "Yüksek bant (55 ve üzeri)" : "Orta bant (25–54)";
    const fact = p.id === "slope-stability" ? `${slideCount} kayıtlı heyelan` : quakeFacts(q);
    return mk(p.id, p.intensity, share, `${risk}. ${band}${fact ? `: ${fact}` : ""}. Bütçenin %${Math.round(share * 100)}'i bu eyleme ayrıldı.`);
  });
  if (warn) {
    const top = Math.max(quake, landslide);
    actions.push(mk("disaster-readiness", bandOf(top) ?? "orta", WARNING_SHARE, `Deprem ${Math.round(quake)} ve heyelan ${Math.round(landslide)} puanında en az biri eşikte; hazırlık kartı sabit %${Math.round(WARNING_SHARE * 100)} paydır.`));
  }

  const place = facts ? ` ${a.name}: ${populationLabel(facts.profile.population)} nüfus, yoğunluk ${Math.round(facts.profile.density)} kişi/km²${facts.profile.density >= DENSE_PER_KM2 ? " (yoğun yerleşim)" : ""}.` : "";
  const summary =
    picks.length === 0
      ? `${a.name} için deprem riski ${Math.round(quake)}, heyelan riski ${Math.round(landslide)}; ikisi de ${RISK_QUIET} eşiğinin altında olduğundan ayrı afet yatırımı açılmadı. Bu, afet olmayacağı anlamına gelmez; bilinen yönetmelik ve hazırlık yükümlülükleri geçerlidir.`
      : `${a.name} için plana giren afet riskleri: ${[quake >= RISK_QUIET ? `Deprem ${Math.round(quake)}` : "", landslide >= RISK_QUIET ? `Heyelan ${Math.round(landslide)}` : ""].filter(Boolean).join(", ")}.${place}`;
  return { quake, landslide, actions, summary };
}

