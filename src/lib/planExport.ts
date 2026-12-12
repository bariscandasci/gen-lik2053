import { RISK_KEYS, RISK_WEIGHTS, scenarioMeta, scoreBand } from "@/lib/climateEngine";
import type { CityAnalysis, DataSource, RiskKey, ScenarioKey, SdgTag, TimeState } from "@/lib/types";

export const PLAN_SCHEMA = "surhatti.defense-plan/v1";

const ALIGNMENT_TITLES: Record<SdgTag, string> = {
  "SKH 11": "BM Sürdürülebilir Kalkınma Hedefi 11 · Sürdürülebilir Şehirler ve Topluluklar",
  "SKH 13": "BM Sürdürülebilir Kalkınma Hedefi 13 · İklim Eylemi",
  "Yeşil YZ": "Yeşil YZ · COP31 Antalya Yapay Zekâ Taahhüdü'nden esinlenildi",
};

export interface PlanExport {
  schema: typeof PLAN_SCHEMA;
  generatedAt: string;
  engine: "rule-based-hybrid";
  location: { id: string; name: string; country: string; lat: number; lon: number; isPreset: boolean };
  dataSource: { type: DataSource; note: string };
  scenario: { key: ScenarioKey; year: number; label: string };
  resilience: {
    score: number;
    band: string;
    risks: Record<RiskKey, { value: number; baseline: number; live: number; weight: number; contribution: number }>;
  };
  plan: {
    summary: string;
    topRisks: RiskKey[];
    netZeroGain: number;
    actions: {
      id: string;
      category: string;
      title: string;
      historicInspiration: string;
      description: string;
      targetRisks: RiskKey[];
      scoreGain: number;
    }[];
  };
  /** Etiket başına: hangi eylem hangi alt hedefe karşılık geliyor. */
  alignment: Record<SdgTag, { title: string; items: { actionId: string; detail: string }[] }>;
}

export function buildPlanExport(a: CityAnalysis, scenario: ScenarioKey, time: TimeState): PlanExport {
  const result = a.scenarios[scenario];
  const alignment = Object.fromEntries(
    (Object.keys(ALIGNMENT_TITLES) as SdgTag[]).map((tag) => [
      tag,
      {
        title: ALIGNMENT_TITLES[tag],
        items: a.plan.actions.flatMap((act) => act.tags.filter((t) => t.tag === tag).map((t) => ({ actionId: act.id, detail: t.detail }))),
      },
    ]),
  ) as PlanExport["alignment"];

  return {
    schema: PLAN_SCHEMA,
    generatedAt: new Date().toISOString(),
    engine: "rule-based-hybrid",
    location: { id: a.id, name: a.name, country: a.country, lat: a.lat, lon: a.lon, isPreset: a.isPreset },
    dataSource: { type: a.source, note: a.sourceNote },
    scenario: { key: scenario, year: scenarioMeta(scenario, time).year, label: scenarioMeta(scenario, time).sub },
    resilience: {
      score: result.score,
      band: scoreBand(result.score).label,
      risks: Object.fromEntries(
        RISK_KEYS.map((k) => [k, { ...result.risks[k], weight: RISK_WEIGHTS[k], contribution: result.contributions[k] }]),
      ) as PlanExport["resilience"]["risks"],
    },
    plan: {
      summary: a.plan.summary,
      topRisks: a.plan.topRisks,
      netZeroGain: a.plan.netZeroGain,
      actions: a.plan.actions.map(({ tags: _tags, ...rest }) => rest),
    },
    alignment,
  };
}

/** Tarayıcıda JSON dosyası olarak indirir. */
export function downloadPlanJson(a: CityAnalysis, scenario: ScenarioKey, time: TimeState) {
  const data = buildPlanExport(a, scenario, time);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `surhatti-${a.id}-${scenario === "year" ? time.year : scenario}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
