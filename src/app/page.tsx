"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Castle, FileText, Gauge, History, Hourglass, Loader2, Swords, Target, Wallet } from "lucide-react";
import ResilienceScorePanel from "@/components/ResilienceScorePanel";
import DefensePlanCard from "@/components/DefensePlanCard";
import ComparisonArena from "@/components/ComparisonArena";
import TimeMachine from "@/components/TimeMachine";
import BudgetOptimizer from "@/components/BudgetOptimizer";
import HotspotTargets from "@/components/HotspotTargets";
import ClimateTimeline from "@/components/ClimateTimeline";
import ProposalModal from "@/components/ProposalModal";
import TopBar from "@/components/TopBar";
import CityDrawer from "@/components/CityDrawer";
import TimeBar from "@/components/TimeBar";
import Dock from "@/components/Dock";
import type { MapFocus } from "@/components/DefenseMap";
import type { CameraPhase } from "@/lib/cameraSequence";
import { DEFAULT_CITY_ID, DEFAULT_COMPARE, PRESET_BY_ID, PRESET_CITIES } from "@/data/presetCities";
import { loadCachedAnalyses, saveCachedAnalyses } from "@/lib/cache";
import {
  DEFAULT_BUDGET_M,
  TODAY_YEAR,
  YEAR_MAX,
  analyzeLocation,
  analyzePresetOffline,
  greenAISavings,
  scoreForYear,
  withBudget,
} from "@/lib/climateEngine";
import { buildTimeline, fetchObservedSeries, genericHistory, modelObservedSeries } from "@/lib/timeline";
import type { CityAnalysis, ObservedSeries, PathKey, ScenarioKey, TimeState } from "@/lib/types";

const DefenseMap = dynamic(() => import("@/components/DefenseMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-zinc-950 text-zinc-400">
      <div className="flex items-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" /> Harita yükleniyor…
      </div>
    </div>
  ),
});

const CUSTOM_ID = "custom";

export default function CommandCenter() {
  const [year, setYear] = useState(TODAY_YEAR);
  const [path, setPath] = useState<PathKey>("crisis");
  const [rawAnalyses, setAnalyses] = useState<Record<string, CityAnalysis>>(() =>
    Object.fromEntries(PRESET_CITIES.map((c) => [c.id, analyzePresetOffline(c)])),
  );
  const [selectedId, setSelectedId] = useState(DEFAULT_CITY_ID);
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [pair, setPair] = useState<[string, string]>(DEFAULT_COMPARE);
  const [analysisCount, setAnalysisCount] = useState(0);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pendingPoint, setPendingPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [budgetM, setBudgetM] = useState(DEFAULT_BUDGET_M);
  const [observed, setObserved] = useState<Record<string, ObservedSeries>>({});
  const [observedLoading, setObservedLoading] = useState<Record<string, boolean>>({});
  const [showProposal, setShowProposal] = useState(false);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  /** Kullanıcı bir şehir seçince çekmece açılır; kapatırsa bir sonraki seçime kadar kapalı kalır. */
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** Kamera sekansı sürerken çekmece geçici gizlenir; kamera şehre kilitlenince geri gelir. */
  const [transitioning, setTransitioning] = useState(false);
  const handlePhase = useCallback((p: CameraPhase) => setTransitioning(p !== "idle"), []);
  const [demoMode, setDemoMode] = useState(false);
  const demoRef = useRef(false);
  const bootstrapped = useRef(false);
  const focusKey = useRef(0);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>();
  /** Her kimlik için son istek numarası: geç dönen eski yanıtlar yenisinin üstüne yazamaz. */
  const requestSeq = useRef<Record<string, number>>({});
  const beginRequest = (id: string) => (requestSeq.current[id] = (requestSeq.current[id] ?? 0) + 1);
  const isLatest = (id: string, seq: number) => requestSeq.current[id] === seq;

  const analyses = useMemo(
    () => Object.fromEntries(Object.entries(rawAnalyses).map(([id, a]) => [id, withBudget(a, budgetM)])) as Record<string, CityAnalysis>,
    [rawAnalyses, budgetM],
  );

  const budgetTouched = useRef(false);
  useEffect(() => {
    if (!budgetTouched.current) return;
    const t = setTimeout(() => setAnalysisCount((n) => n + 1), 500);
    return () => clearTimeout(t);
  }, [budgetM]);

  const closeProposal = useCallback(() => setShowProposal(false), []);

  const handleBudget = (v: number) => {
    budgetTouched.current = true;
    setBudgetM(v);
  };

  /** dive: true → Sky-Zoom sekansı (şehir geçişleri); false → düz uçuş (küresel görünüm, mikro bölge). */
  const flyTo = useCallback((lat: number, lon: number, zoom: number, opts?: { dive?: boolean; label?: string }) => {
    focusKey.current += 1;
    setFocus({ lat, lon, zoom, key: focusKey.current, dive: opts?.dive, label: opts?.label });
  }, []);

  const showNotice = useCallback((text: string) => {
    setMapNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setMapNotice(null), 4500);
  }, []);

  const refreshPreset = useCallback(async (id: string) => {
    const preset = PRESET_BY_ID[id];
    if (!preset || demoRef.current) return;
    const seq = beginRequest(id);
    setLoading((l) => ({ ...l, [id]: true }));
    try {
      const result = await analyzeLocation({ lat: preset.lat, lon: preset.lon, preset });
      if (!isLatest(id, seq)) return;
      setAnalyses((prev) => {
        const old = prev[id];
        // Ağ başarısızsa elimizdeki son iyi canlı veriyi "önbellek" olarak koru; sabit yedeğe düşme.
        if (result.source === "fallback" && old && old.source !== "fallback") {
          return old.source === "cached" ? prev : { ...prev, [id]: { ...old, source: "cached", sourceNote: "Önbellek · API erişilemedi, son canlı veri" } };
        }
        return { ...prev, [id]: result };
      });
    } finally {
      if (isLatest(id, seq)) setLoading((l) => ({ ...l, [id]: false }));
    }
  }, []);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    const cached = loadCachedAnalyses();
    if (Object.keys(cached).length) setAnalyses((prev) => ({ ...prev, ...cached }));
    // ?demo=1 ile açılırsa hiç ağ çağrısı yapmadan önbellek/yedek veriyle başlar.
    if (new URLSearchParams(window.location.search).get("demo") === "1") {
      demoRef.current = true;
      setDemoMode(true);
      return;
    }
    PRESET_CITIES.forEach((c) => void refreshPreset(c.id));
  }, [refreshPreset]);

  useEffect(() => {
    saveCachedAnalyses(analyses);
  }, [analyses]);

  const toggleDemoMode = () => {
    const next = !demoRef.current;
    demoRef.current = next;
    setDemoMode(next);
    if (!next) PRESET_CITIES.forEach((c) => void refreshPreset(c.id));
  };

  const time: TimeState = useMemo(() => ({ year, path }), [year, path]);
  // Hazır senaryo kısayolları yalnızca belirli (yıl, yol) çiftleridir; diğer yıllar serbest "year" senaryosudur.
  const scenario: ScenarioKey =
    year === TODAY_YEAR ? "2026" : year === YEAR_MAX ? (path === "crisis" ? "2053-crisis" : "2053-resilient") : "year";

  const handleScenario = (s: ScenarioKey) => {
    if (s === scenario || s === "year") return;
    if (s === "2026") setYear(TODAY_YEAR);
    else {
      setYear(YEAR_MAX);
      setPath(s === "2053-crisis" ? "crisis" : "resilient");
    }
    setAnalysisCount((n) => n + 1);
  };
  const countYearAnalysis = useCallback(() => setAnalysisCount((n) => n + 1), []);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setDrawerOpen(true);
    const a = analyses[id];
    if (a) flyTo(a.lat, a.lon, 7, { dive: true, label: a.name });
    if (a && a.isPreset && (a.source === "fallback" || a.source === "cached") && !loading[id]) void refreshPreset(id);
  };

  /**
   * Koordinat analizi. `retryOnWater` ile (ülke merkezleri için) nokta açık
   * denize düşerse yakın çevrede kara temsil noktası aranır.
   */
  const analyzePoint = useCallback(
    async (lat: number, lon: number, options?: { label?: string; retryOnWater?: boolean; dive?: boolean }) => {
      const label = options?.label;
      const attempts: readonly (readonly [number, number])[] = options?.retryOnWater
        ? [[0, 0], [1.5, 0], [0, 1.5], [-1.5, 0], [0, -1.5]]
        : [[0, 0]];
      const seq = beginRequest(CUSTOM_ID);
      setLoading((l) => ({ ...l, [CUSTOM_ID]: true }));
      try {
        for (const [dLat, dLon] of attempts) {
          const aLat = Math.max(-84, Math.min(84, lat + dLat));
          const aLon = ((((lon + dLon + 180) % 360) + 360) % 360) - 180;
          setPendingPoint({ lat: aLat, lon: aLon });
          const result = await analyzeLocation({ lat: aLat, lon: aLon, offline: demoRef.current, label });
          if (!isLatest(CUSTOM_ID, seq)) return;
          if (result.openWater) continue;
          setAnalyses((prev) => ({ ...prev, [CUSTOM_ID]: result }));
          setSelectedId(CUSTOM_ID);
          setDrawerOpen(true);
          setAnalysisCount((n) => n + 1);
          // Haritadan seçilen noktaya Sky-Zoom ile in; kamera zaten yakındaysa harita tek yumuşak geçiş yapar.
          // Ülke aramasında kapalı: ülke merkezi için bölgesel uçuş (handleCountryPick) yeterli.
          if (options?.dive !== false) flyTo(aLat, aLon, 14, { dive: true, label: label ?? `${aLat.toFixed(2)}°, ${aLon.toFixed(2)}°` });
          return;
        }
        showNotice(
          label
            ? `${label} için açık denize düşmeyen bir temsil noktası bulunamadı. Haritadan kara üzerinde bir nokta seçin.`
            : "Bu nokta açık deniz görünüyor. Kara üzerinde bir nokta seçin.",
        );
      } finally {
        if (isLatest(CUSTOM_ID, seq)) {
          setPendingPoint(null);
          setLoading((l) => ({ ...l, [CUSTOM_ID]: false }));
        }
      }
    },
    [showNotice, flyTo],
  );

  const handleMapClick = useCallback((lat: number, lon: number) => void analyzePoint(lat, lon), [analyzePoint]);

  /** Arama çubuğundan ülke seçimi: haritada ülkeye uç, merkez noktasını analiz et. */
  const handleCountryPick = useCallback(
    (place: { name: string; lat: number; lon: number }) => {
      flyTo(place.lat, place.lon, 4);
      void analyzePoint(place.lat, place.lon, { label: place.name, retryOnWater: true, dive: false });
    },
    [analyzePoint, flyTo],
  );

  const handleGlobal = () => {
    setDrawerOpen(false);
    flyTo(22, 30, 2);
  };

  /** Her şehir için seçilen yılın sonucu `scenarios.year` içine konur; bileşenler bunu `scenario === "year"` ile okur. */
  const views = useMemo(
    () => Object.fromEntries(Object.entries(analyses).map(([id, a]) => [id, { ...a, scenarios: { ...a.scenarios, year: scoreForYear(a, year, path) } }])) as Record<string, CityAnalysis>,
    [analyses, year, path],
  );

  const cityList = useMemo(() => {
    const list = PRESET_CITIES.map((c) => views[c.id]);
    if (views[CUSTOM_ID]) list.push(views[CUSTOM_ID]);
    return list;
  }, [views]);

  const selected = views[selectedId] ?? views[DEFAULT_CITY_ID];
  const anyLoading = Object.values(loading).some(Boolean);

  const preset = selected.isPreset ? PRESET_BY_ID[selected.id] : undefined;
  const history = useMemo(() => preset?.history ?? genericHistory(selected.lat), [preset, selected.lat]);
  const observedKey = preset ? preset.id : `custom@${selected.lat.toFixed(3)},${selected.lon.toFixed(3)}`;
  const observedSeries = observed[observedKey];

  useEffect(() => {
    if (observed[observedKey] || observedLoading[observedKey]) return;
    if (demoMode || demoRef.current) {
      // Demo Modu ağa çıkmaz: yalnızca önbellekteki ERA5 serisi; yoksa grafik trend modeline düşer.
      fetchObservedSeries(selected.lat, selected.lon, { offline: true })
        .then((series) => setObserved((o) => ({ ...o, [observedKey]: series })))
        .catch(() => undefined);
      return;
    }
    setObservedLoading((l) => ({ ...l, [observedKey]: true }));
    fetchObservedSeries(selected.lat, selected.lon)
      .catch(() => modelObservedSeries(history))
      .then((series) => setObserved((o) => ({ ...o, [observedKey]: series })))
      .finally(() => setObservedLoading((l) => ({ ...l, [observedKey]: false })));
  }, [observedKey, observed, observedLoading, selected.lat, selected.lon, history, demoMode]);

  const timeline = useMemo(
    () => buildTimeline(selected, history, observedSeries ?? modelObservedSeries(history)),
    [selected, history, observedSeries],
  );

  return (
    <main className="fixed inset-0 overflow-hidden bg-zinc-950">
      <div className="absolute inset-0">
        <DefenseMap
          cities={cityList}
          selectedId={selected.id}
          scenario={scenario}
          focus={focus}
          pendingPoint={pendingPoint}
          hotspots={selected.hotspots}
          onSelect={handleSelect}
          onMapClick={handleMapClick}
          onPhase={handlePhase}
        />
      </div>

      <TopBar
        cities={cityList}
        selectedId={selected.id}
        scenario={scenario}
        loading={loading}
        analysisCount={analysisCount}
        demoMode={demoMode}
        anyLoading={anyLoading}
        onSelect={handleSelect}
        onPickCountry={handleCountryPick}
        onToggleDemo={toggleDemoMode}
        onGlobal={handleGlobal}
      />

      {mapNotice && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-[4.75rem] z-30 max-w-[340px] -translate-x-1/2 rounded-lg border border-red-400/40 bg-zinc-950/90 px-3 py-2 text-[11px] text-red-200"
        >
          {mapNotice}
        </div>
      )}

      <CityDrawer
        analysis={selected}
        scenario={scenario}
        time={time}
        loading={Boolean(loading[selected.id])}
        open={drawerOpen}
        hidden={transitioning}
        onToggle={() => setDrawerOpen((v) => !v)}
        onActivatePlan={() => handleScenario("2053-resilient")}
        onProposal={() => setShowProposal(true)}
      />

      <TimeBar time={time} onYearChange={setYear} onYearCommit={countYearAnalysis} onPathChange={setPath} />

      <Dock
        tabs={[
          { key: "time", label: "Zaman", icon: History, content: <TimeMachine analysis={selected} time={time} onYearChange={setYear} onYearCommit={countYearAnalysis} onPathChange={setPath} /> },
          {
            key: "history",
            label: "600 Yıl",
            icon: Hourglass,
            content: <ClimateTimeline analysis={selected} history={history} timeline={timeline} loadingObserved={!observedSeries && !demoMode} selectedYear={year} />,
          },
          { key: "vs", label: "Karşılaştır", icon: Swords, content: <ComparisonArena options={cityList} pair={pair} onPairChange={setPair} scenario={scenario} time={time} /> },
          { key: "budget", label: "Bütçe", icon: Wallet, content: <BudgetOptimizer analysis={selected} budgetM={budgetM} onBudgetChange={handleBudget} /> },
          { key: "hotspots", label: "Mikro bölge", icon: Target, content: <HotspotTargets analysis={selected} onFocus={(lat, lon) => flyTo(lat, lon, 12)} /> },
          { key: "xai", label: "XAI skor", icon: Gauge, content: <ResilienceScorePanel analysis={selected} scenario={scenario} time={time} loading={Boolean(loading[selected.id])} /> },
          { key: "plan", label: "Plan", icon: Castle, content: <DefensePlanCard analysis={selected} scenario={scenario} time={time} onActivatePlan={() => handleScenario("2053-resilient")} /> },
        ]}
        actions={[{ key: "proposal", label: "Teklif", icon: FileText, onClick: () => setShowProposal(true) }]}
      />

      {showProposal && (
        <ProposalModal
          analysis={selected}
          history={history}
          summary={timeline.summary}
          green={greenAISavings(analysisCount)}
          perAnalysis={greenAISavings(1)}
          onClose={closeProposal}
        />
      )}
    </main>
  );
}
