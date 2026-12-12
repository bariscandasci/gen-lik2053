import { SUSTAINABILITY } from "@/data/sustainability";
import { RISK_KEYS, RISK_META } from "@/lib/climateEngine";
import type { CostEstimate } from "@/lib/costModel";
import type { CityAnalysis } from "@/lib/types";

export type CheckLevel = "uyari" | "bilgi" | "iyi";
export interface PlanCheck {
  level: CheckLevel;
  title: string;
  text: string;
}

const RISK_SEVERE = 55;

/** Plan içi tutarlılık kontrolü: kural tabanlı, uydurma rakam içermez. */
export function planChecks(a: CityAnalysis, costs: CostEstimate | null): PlanCheck[] {
  const out: PlanCheck[] = [];
  const acts = a.plan.actions;
  const crisis = a.scenarios["2053-crisis"].risks;
  const funded = acts.filter((x) => x.amountM > 0);
  const total = acts.reduce((s, x) => s + x.amountM, 0);

  // 1) Su isteyen eylem + yüksek kuraklık
  const droughtHigh = crisis.drought.value >= RISK_SEVERE;
  const thirsty = funded.filter((x) => SUSTAINABILITY[x.id]?.thirsty);
  const savers = funded.filter((x) => SUSTAINABILITY[x.id]?.waterSaver);
  if (droughtHigh && thirsty.length > 0) {
    if (savers.length === 0) {
      out.push({
        level: "uyari",
        title: "Sulama suyu çelişkisi",
        text: `Kuraklık 2053'te yüksek (${Math.round(crisis.drought.value)}/100) ama ${thirsty.map((x) => x.title).join(", ")} sulama suyu ister ve planda su depolayan/tasarruf eden bir eylem yok. Ağaç ve yeşil kuşak kuraklıkta ölebilir veya şebeke suyunu çeker; kuraklığa dayanıklı tür seçin ve yağmur suyu deposu ekleyin.`,
      });
    } else {
      out.push({
        level: "iyi",
        title: "Sulama suyu dengelendi",
        text: `${thirsty.map((x) => x.title).join(", ")} sulama ister; planda ${savers.map((x) => x.title).join(", ")} su depolama/tasarruf sağladığı için bu çelişki karşılanabilir. Depolanan suyun sulamaya ayrılması gerekir.`,
      });
    }
  }

  // 2) Yüksek risk, bütçesiz
  for (const k of RISK_KEYS) {
    const v = crisis[k].value;
    if (v < RISK_SEVERE) continue;
    const covered = funded.some((x) => x.targetRisks.includes(k));
    if (!covered) {
      out.push({
        level: "uyari",
        title: `${RISK_META[k].label}: bütçe yok`,
        text: `${RISK_META[k].label} 2053'te yüksek bantta (${Math.round(v)}/100) ama bu riske yönelik bütçeli bir eylem yok. Bütçeyi artırın veya başka bir eylemin payını bu riske kaydırın.`,
      });
    }
  }

  // 3) Tek eylemde yoğunlaşma
  if (total > 0) {
    const top = [...funded].sort((x, y) => y.amountM - x.amountM)[0];
    const share = top ? top.amountM / total : 0;
    if (top && share > 0.6 && funded.length > 1) {
      out.push({
        level: "bilgi",
        title: "Bütçe tek eylemde yoğunlaşıyor",
        text: `${top.title} bütçenin %${Math.round(share * 100)}'ini alıyor. Marjinal fayda azaldıkça diğer risklere pay ayırmak dayanıklılığı artırabilir.`,
      });
    }
  }

  // 4) İşletme yükü
  if (costs && costs.totalOpexM > 0 && costs.fundM > 0) {
    const ratio = costs.totalOpexM / costs.fundM;
    if (ratio > 0.25) {
      out.push({
        level: "uyari",
        title: "Yıllık bakım yükü yüksek",
        text: `Tam kapsamlı uygulamada yıllık işletme-bakım yaklaşık ${costs.totalOpexM.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} M$ ve ayrılan bütçenin %${Math.round(ratio * 100)}'i. Bakım fonu planlanmazsa yatırım zamanla çürür (oran ekip varsayımıdır).`,
      });
    }
  }

  // 5) Bütçesiz eylem
  const unfunded = acts.filter((x) => x.amountM === 0);
  if (unfunded.length > 0) {
    out.push({
      level: "bilgi",
      title: "Bütçe ayrılmayan eylem",
      text: `${unfunded.map((x) => x.title).join(", ")} bu bütçede öncelik dışı kaldı; bütçe artarsa bu eylem açılabilir.`,
    });
  }

  // 6) Karbon yönü
  const carbonUp = funded.filter((x) => SUSTAINABILITY[x.id]?.carbon.label === "artırabilir");
  if (carbonUp.length > 0) {
    out.push({
      level: "bilgi",
      title: "Gömülü karbon",
      text: `${carbonUp.map((x) => x.title).join(", ")} beton ve çelik yapımı nedeniyle karbon salımını artırabilir; mümkünse doğa temelli (kıyı kuşağı gibi) seçenekle birlikte değerlendirin.`,
    });
  }

  if (out.every((c) => c.level !== "uyari")) {
    out.unshift({ level: "iyi", title: "Belirgin çelişki bulunmadı", text: "Kontrol edilen kurallara göre planda birbirine zarar veren eylem veya bütçesiz yüksek risk yok." });
  }
  const order: Record<CheckLevel, number> = { uyari: 0, bilgi: 1, iyi: 2 };
  return out.sort((x, y) => order[x.level] - order[y.level]);
}
