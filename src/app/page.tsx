"use client";

import DataUnavailable from "@/components/DataUnavailable";
import { useRemoteStatus } from "@/lib/remoteData";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ChevronDown, Cloud, Crosshair, Download, FileText, Globe2, Landmark, Check, Layers, Loader2, Maximize2, MousePointerClick, RefreshCw, Satellite, Share2, ShieldCheck, SlidersHorizontal, Target, Wallet, Wifi, WifiOff, type LucideIcon } from "lucide-react";
import Header, { SECTIONS, type Section } from "@/components/Header";
import BilgeDrawer from "@/components/BilgeDrawer";
import MapSummaryCard from "@/components/MapSummaryCard";
import ResilienceScorePanel from "@/components/ResilienceScorePanel";
import DefensePlanCard from "@/components/DefensePlanCard";
import { CarbonSection } from "@/components/CarbonCard";
import DisasterPlanCard from "@/components/DisasterPlanCard";
import ComparisonArena from "@/components/ComparisonArena";
import TimeMachine from "@/components/TimeMachine";
import BudgetOptimizer from "@/components/BudgetOptimizer";
import HotspotTargets from "@/components/HotspotTargets";
import ClimateTimeline from "@/components/ClimateTimeline";
import ProposalModal from "@/components/ProposalModal";
import { reportHref } from "@/lib/reportUrl";
import { isInTurkey } from "@/lib/inTurkey";
import MapSearch from "@/components/MapSearch";
import MapFocusHud, { type DrawerKey } from "@/components/MapFocusHud";
import ProvinceRanking from "@/components/ProvinceRanking";
import LayerPicker from "@/components/LayerPicker";
import HazardToggle from "@/components/HazardToggle";
import { useHazardLayerPref } from "@/lib/hazard";
import Pm25Controls from "@/components/Pm25Controls";
import Pm25Panel from "@/components/Pm25Panel";
import { PM25_LAST_YEAR, PM25_PROVINCES, isPm25Year, pm25PeriodLabel, pm25Scores, provinceAt } from "@/lib/pm25";
import { buildProvinceAnalyses, estimateAllProvinces, fetchProvinceInputs, isProvinceLayer, layerLegend, layerMetric, provinceScoresFor, type ProvinceInputs, type ProvinceLayer } from "@/lib/provinceScores";
import { BilgeAdvisor, BilgeBadge } from "@/components/BilgeUi";
import CostEstimate from "@/components/CostEstimate";
import Link from "next/link";
import { useTheme } from "@/lib/theme";
import type { MapFocus } from "@/components/DefenseMap";
import type { CameraPhase } from "@/lib/cameraSequence";
import { DEFAULT_CITY_ID, DEFAULT_COMPARE, PRESET_BY_ID, PRESET_CITIES } from "@/data/presetCities";
import { loadCachedAnalyses, saveCachedAnalyses } from "@/lib/cache";
import {
  BUDGET_MAX_M,
  BUDGET_MIN_M,
  DEFAULT_BUDGET_M,
  TODAY_YEAR,
  YEAR_MAX,
  YEAR_MIN,
  analyzeLocation,
  analyzePresetOffline,
  greenAISavings,
  scoreBand,
  scoreForYear,
  withBudget,
} from "@/lib/climateEngine";
import { buildTimeline, fetchObservedSeries, historyFor, modelObservedSeries } from "@/lib/timeline";
import type { CityAnalysis, ObservedSeries, PathKey, ScenarioKey, TimeState } from "@/lib/types";

const DefenseMap = dynamic(() => import("@/components/DefenseMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-slate-950 text-emerald-300/70">
      <div className="flex items-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" /> Türkiye iklim savunma haritası yükleniyor…
      </div>
    </div>
  ),
});

const CUSTOM_ID = "custom";

type PlanKey = "plan" | "carbon" | "disaster" | "budget" | "cost";
const PLAN_KEYS: PlanKey[] = ["plan", "carbon", "disaster", "budget", "cost"];

const MISSION_CARDS = [
  {
    tag: "SKH 11",
    title: "Sürdürülebilir Şehirler",
    text: "11.5 afet kayıplarını azaltma, 11.7 yeşil alan erişimi, 11.b entegre risk planlaması.",
    cls: "border-amber-400/30 text-amber-200",
  },
  {
    tag: "SKH 13",
    title: "İklim Eylemi",
    text: "13.1 iklim tehlikelerine dirençlilik, 13.3 erken uyarı ve farkındalık kapasitesi.",
    cls: "border-emerald-400/30 text-emerald-200",
  },
  {
    tag: "Yeşil YZ",
    title: "Düşük Ayak İzli Motor",
    text: "COP31 Antalya taahhüdünden esinlenildi. Seçilen yer değişince bu ad değişmez: her analizde aynı hafif motor çalışır.",
    cls: "border-sky-400/30 text-sky-200",
  },
];

function CommandCenter() {
  const [year, setYear] = useState(TODAY_YEAR);
  const [path, setPath] = useState<PathKey>("crisis");
  const [rawAnalyses, setAnalyses] = useState<Record<string, CityAnalysis>>(() =>
    Object.fromEntries(PRESET_CITIES.map((c) => [c.id, analyzePresetOffline(c)])),
  );
  const [selectedId, setSelectedId] = useState(DEFAULT_CITY_ID);
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [cmp, setCmp] = useState<string[]>(DEFAULT_COMPARE);
  const [section, setSection] = useState<Section>("map");
  const [bilgeOpen, setBilgeOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [analysisCount, setAnalysisCount] = useState(0);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pendingPoint, setPendingPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [budgetM, setBudgetM] = useState(DEFAULT_BUDGET_M);
  const [observed, setObserved] = useState<Record<string, ObservedSeries>>({});
  const [observedLoading, setObservedLoading] = useState<Record<string, boolean>>({});
  const [showProposal, setShowProposal] = useState(false);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  /** Kamera sekansı sürerken analiz paneli geçici gizlenir; kamera şehre kilitlenince geri gelir. */
  const [transitioning, setTransitioning] = useState(false);
  const handlePhase = useCallback((p: CameraPhase) => setTransitioning(p !== "idle"), []);
  const [demoMode, setDemoMode] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showProvinces, setShowProvinces] = useState(true);
  const [provinceLayer, setProvinceLayer] = useState<ProvinceLayer>("score");
  const [showHazard, setShowHazard] = useHazardLayerPref();
  const [pm25Year, setPm25Year] = useState(PM25_LAST_YEAR);
  const [pm25Month, setPm25Month] = useState(0);
  const [pm25Province, setPm25Province] = useState("İstanbul");
  const [copied, setCopied] = useState(false);
  const [urlReady, setUrlReady] = useState(false);
  const [provinceInputs, setProvinceInputs] = useState<ProvinceInputs | null>(null);
  /** Savunma Planları akordeonunda açık bölüm (null: hepsi kapalı). */
  const [tab, setTab] = useState<PlanKey | null>("plan");
  const { isDark } = useTheme();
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

  useEffect(() => {
    if (!focusMode) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [focusMode]);

  const closeProposal = useCallback(() => setShowProposal(false), []);

  const handleBudget = (v: number) => {
    budgetTouched.current = true;
    setBudgetM(v);
  };

  /** dive: true → Sky-Zoom sekansı (şehir geçişleri); false → düz uçuş (Türkiye görünümü, mikro bölge). */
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

  // İl koroplet verisi: önce anında tahmin, sonra (demo değilse) 81 il için toplu canlı veri.
  useEffect(() => {
    setProvinceInputs(estimateAllProvinces());
    if (new URLSearchParams(window.location.search).get("demo") === "1") return;
    let cancelled = false;
    fetchProvinceInputs()
      .then((data) => !cancelled && setProvinceInputs(data))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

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
    const a = analyses[id];
    const prov = a ? (a.reference.air?.province ?? provinceAt(a.lat, a.lon)) : null;
    if (prov) setPm25Province(prov);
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
      if (!isInTurkey(lat, lon)) {
        showNotice("Yalnızca Türkiye sınırları içinde analiz yapılabilir. Haritada bir il veya ilçe seçin.");
        return;
      }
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
          setAnalysisCount((n) => n + 1);
          // Haritadan seçilen noktaya Sky-Zoom ile in; kamera zaten yakındaysa harita tek yumuşak geçiş yapar.
          // İl/ilçe aramasında kapalı: bölgesel uçuş (handlePlacePick) yeterli.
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

  const handleMapClick = useCallback(
    (lat: number, lon: number) => {
      if (!isInTurkey(lat, lon)) {
        showNotice("Yalnızca Türkiye sınırları içinde analiz yapılabilir. Haritada bir il veya ilçe seçin.");
        return;
      }
      const prov = provinceAt(lat, lon);
      if (prov) setPm25Province(prov);
      void analyzePoint(lat, lon);
    },
    [analyzePoint, showNotice],
  );

  /** Arama çubuğundan il/ilçe seçimi: haritada oraya uç, merkez noktasını analiz et. */
  const handlePlacePick = useCallback(
    (place: { name: string; lat: number; lon: number; kind?: string }) => {
      const prov = provinceAt(place.lat, place.lon);
      if (prov) setPm25Province(prov);
      flyTo(place.lat, place.lon, place.kind === "district" ? 10 : 9);
      void analyzePoint(place.lat, place.lon, { label: place.name, dive: false });
    },
    [analyzePoint, flyTo],
  );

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

  const provinceAnalyses = useMemo(() => (provinceInputs ? buildProvinceAnalyses(provinceInputs) : null), [provinceInputs]);
  const provinceScores = useMemo(() => {
    // PM2.5 katmanı gerçek ölçümdür; iklim analizinden bağımsızdır (ağ çağrısı beklemez).
    if (provinceLayer === "pm25") return pm25Scores(pm25Year, pm25Month);
    if (!provinceAnalyses) return null;
    const overrides = Object.fromEntries(PRESET_CITIES.map((c) => [c.id, views[c.id].scenarios.year]));
    return provinceScoresFor(provinceAnalyses, year, path, overrides, provinceLayer);
  }, [provinceAnalyses, views, year, path, provinceLayer, pm25Year, pm25Month]);
  const pm25Period = pm25PeriodLabel(pm25Year, pm25Month);

  const selected = views[selectedId] ?? views[DEFAULT_CITY_ID];
  const liveCount = PRESET_CITIES.filter((c) => analyses[c.id].source === "live" || analyses[c.id].source === "partial").length;
  const anyLoading = Object.values(loading).some(Boolean);

  const preset = selected.isPreset ? PRESET_BY_ID[selected.id] : undefined;
  const history = useMemo(() => historyFor(selected.reference.air?.province, selected.lat, preset?.history), [preset, selected.lat, selected.reference.air?.province]);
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

  /* ---------- Paylaşılabilir URL ---------- */
  // Açılışta: ?section=climate|plans|compare · ?city= | ?pt=lat,lon&label= · cmp=id,id[,id] · year · path · budget · view=focus · sat=1 · prov=0 · layer=heat|flood|drought|wind|air|landslide|pm25 · py=2013–2026 · pm=1–12 · pp=il · tab=plan|carbon|disaster|budget|cost|none
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const y = Number(q.get("year"));
    if (q.get("year") && Number.isFinite(y) && y >= YEAR_MIN && y <= YEAR_MAX) setYear(Math.round(y));
    const pth = q.get("path");
    if (pth === "crisis" || pth === "resilient") setPath(pth);
    const b = Number(q.get("budget"));
    if (q.get("budget") && Number.isFinite(b) && b >= BUDGET_MIN_M && b <= BUDGET_MAX_M) setBudgetM(Math.round(b));
    if (q.get("sat") === "1") setSatellite(true);
    if (q.get("prov") === "0") setShowProvinces(false);
    const lyr = q.get("layer") === "coastal" ? "wind" : q.get("layer");
    if (isProvinceLayer(lyr)) setProvinceLayer(lyr);
    const py = Number(q.get("py"));
    if (q.get("py") && isPm25Year(py)) setPm25Year(py);
    const pmo = Number(q.get("pm"));
    if (q.get("pm") && Number.isInteger(pmo) && pmo >= 1 && pmo <= 12) setPm25Month(pmo);
    const pp = q.get("pp");
    if (pp && PM25_PROVINCES.includes(pp)) setPm25Province(pp);
    const tb = q.get("tab");
    if (tb === "none") setTab(null);
    else if (tb && (PLAN_KEYS as string[]).includes(tb)) setTab(tb as PlanKey);
    const sec = SECTIONS.find((x) => x.key === q.get("section"));
    if (sec) setSection(sec.key);
    const cm = Array.from(new Set((q.get("cmp") ?? "").split(",").filter((id) => PRESET_BY_ID[id])));
    if (cm.length >= 2 && cm.length <= 3) setCmp(cm);
    if (q.get("view") === "focus") {
      setFocusMode(true);
      setSection("map");
    }

    const city = q.get("city");
    const pt = q.get("pt")?.split(",").map(Number);
    if (city && PRESET_BY_ID[city]) {
      setSelectedId(city);
      const c = PRESET_BY_ID[city];
      flyTo(c.lat, c.lon, 7, { dive: false });
    } else if (pt && pt.length === 2 && pt.every(Number.isFinite) && isInTurkey(pt[0], pt[1])) {
      flyTo(pt[0], pt[1], 10, { dive: false });
      void analyzePoint(pt[0], pt[1], { label: q.get("label") ?? undefined, dive: false });
    }
    // Durum güncellemeleri uygulandıktan sonraki render'da yazmaya başlanır (aksi hâlde varsayılanlar adresi ezer).
    setUrlReady(true);
    // Yalnızca ilk açılışta çalışır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Durum değişince adres çubuğunu günceller (geçmişe yeni kayıt eklemez).
  useEffect(() => {
    if (!urlReady) return;
    const q = new URLSearchParams();
    if (new URLSearchParams(window.location.search).get("demo") === "1") q.set("demo", "1");
    if (selectedId === CUSTOM_ID && analyses[CUSTOM_ID]) {
      const c = analyses[CUSTOM_ID];
      q.set("pt", `${c.lat.toFixed(4)},${c.lon.toFixed(4)}`);
      if (c.label) q.set("label", c.label);
    } else if (selectedId !== DEFAULT_CITY_ID && PRESET_BY_ID[selectedId]) q.set("city", selectedId);
    if (year !== TODAY_YEAR) q.set("year", String(year));
    if (path !== "crisis") q.set("path", path);
    if (budgetM !== DEFAULT_BUDGET_M) q.set("budget", String(budgetM));
    if (focusMode) q.set("view", "focus");
    if (satellite) q.set("sat", "1");
    if (!showProvinces) q.set("prov", "0");
    if (provinceLayer !== "score") q.set("layer", provinceLayer);
    if (provinceLayer === "pm25") {
      if (pm25Year !== PM25_LAST_YEAR) q.set("py", String(pm25Year));
      if (pm25Month !== 0) q.set("pm", String(pm25Month));
      if (pm25Province !== "İstanbul") q.set("pp", pm25Province);
    }
    if (tab !== "plan") q.set("tab", tab ?? "none");
    if (section !== "map") q.set("section", section);
    if (cmp.join() !== DEFAULT_COMPARE.join()) q.set("cmp", cmp.join(","));
    const qs = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [urlReady, selectedId, analyses, year, path, budgetM, focusMode, satellite, showProvinces, provinceLayer, pm25Year, pm25Month, pm25Province, tab, section, cmp]);

  /** Seçili şehir, yıl, yol ve bütçeyle yazdırma düzenli rapor sayfasını yeni sekmede açar. */
  const openReport = useCallback(() => {
    const isCustom = selectedId === CUSTOM_ID;
    const c = analyses[selectedId];
    const href = reportHref({
      cityId: isCustom ? null : selectedId,
      lat: isCustom ? c?.lat : undefined,
      lon: isCustom ? c?.lon : undefined,
      label: isCustom ? c?.label : undefined,
      year,
      path,
      budgetM,
      demo: demoMode,
      print: true,
    });
    window.open(href, "_blank", "noopener");
  }, [selectedId, analyses, year, path, budgetM, demoMode]);

  const shareLink = useCallback(async () => {
    const url = window.location.href.replace(/([?&])demo=1&?/, "$1").replace(/[?&]$/, "");
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Bağlantıyı kopyalayın:", url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  const renderDrawer = (key: DrawerKey) => {
    switch (key) {
      case "provinces":
        return <ProvinceRanking scores={provinceScores} layer={provinceLayer} inputs={provinceInputs} periodLabel={pm25Period} onPick={handlePlacePick} />;
      case "pm25":
        return <Pm25Panel province={pm25Province} year={pm25Year} month={pm25Month} onProvince={setPm25Province} />;
      case "xai":
        return (
          <div className="flex flex-col gap-4">
            <ResilienceScorePanel analysis={selected} scenario={scenario} time={time} loading={Boolean(loading[selected.id])} />
            <BilgeAdvisor analysis={selected} history={history} offline={demoMode} />
          </div>
        );
      case "plan":
        return <DefensePlanCard analysis={selected} history={history} offline={demoMode} scenario={scenario} time={time} onActivatePlan={() => handleScenario("2053-resilient")} budgetM={budgetM} onBudgetChange={handleBudget} />;
      case "budget":
        return (
          <div className="flex flex-col gap-4">
            <BudgetOptimizer analysis={selected} budgetM={budgetM} />
            <CostEstimate analysis={selected} offline={demoMode} />
          </div>
        );
      case "hotspot":
        return <HotspotTargets analysis={selected} history={history} offline={demoMode} onFocus={(lat, lon) => flyTo(lat, lon, 12)} />;
      case "timeline":
        return <ClimateTimeline analysis={selected} history={history} timeline={timeline} loadingObserved={!observedSeries && !demoMode} selectedYear={year} />;
      case "compare":
        return <ComparisonArena options={cityList} ids={cmp} onIdsChange={setCmp} scenario={scenario} time={time} />;
    }
  };

  const goSection = useCallback((next: Section) => {
    setSection(next);
    setFocusMode(false);
    window.scrollTo({ top: 0 });
  }, []);

  const plans: { key: PlanKey; label: string; hint: string; Icon: LucideIcon; body: React.ReactNode }[] = [
    {
      key: "plan",
      label: "İklim Savunma Planı",
      hint: "Önceliklendirilmiş eylemler, SKH 11/13 uyumu, uygulama yol haritası",
      Icon: ShieldCheck,
      body: <DefensePlanCard analysis={selected} history={history} offline={demoMode} scenario={scenario} time={time} onActivatePlan={() => handleScenario("2053-resilient")} budgetM={budgetM} onBudgetChange={handleBudget} />,
    },
    {
      key: "carbon",
      label: "Karbon Ayak İzi",
      hint: "Türkiye sera gazı serisi, şehrin tahmini payı ve planın gömülü karbonu",
      Icon: Cloud,
      body: <CarbonSection analysis={selected} />,
    },
    {
      key: "disaster",
      label: "Afet Savunma Planı",
      hint: "Deprem ve heyelan: öncelikli eylemler, bütçe payı, SKH 11 ve Sendai uyumu",
      Icon: Activity,
      body: <DisasterPlanCard analysis={selected} offline={demoMode} />,
    },
    {
      key: "budget",
      label: "Bütçe Dağıtımı ve Mikro Bölgeler",
      hint: "YZ optimum dağıtım, ROI ve mikro bölge hedefleri (bütçe İklim Savunma Planı'ndan ayarlanır)",
      Icon: Landmark,
      body: (
        <div className="grid gap-6 lg:grid-cols-2">
          <BudgetOptimizer analysis={selected} budgetM={budgetM} />
          <HotspotTargets
            analysis={selected}
            history={history}
            offline={demoMode}
            onFocus={(lat, lon) => {
              goSection("map");
              flyTo(lat, lon, 12);
            }}
          />
        </div>
      ),
    },
    {
      key: "cost",
      label: "Maliyet ve Fayda",
      hint: "Eylem bazlı maliyet tahmini ve fayda-maliyet oranı",
      Icon: Wallet,
      body: <CostEstimate analysis={selected} offline={demoMode} />,
    },
  ];

  const panelCls = (key: Section) => (section === key ? "flex flex-col gap-4" : "hidden");

  return (
    <main className="mx-auto flex max-w-[1680px] flex-col gap-4 p-3 pb-24 sm:p-4 md:pb-4">
      <Header
        analysisCount={analysisCount}
        section={section}
        onSection={goSection}
        selected={selected}
        score={selected.scenarios[scenario].score}
        cities={cityList}
        searchBusy={Boolean(loading[CUSTOM_ID])}
        onPickCity={(id) => {
          handleSelect(id);
        }}
        onPickPlace={(place) => {
          setSection("map");
          handlePlacePick(place);
        }}
        bilgeOpen={bilgeOpen}
        onToggleBilge={() => setBilgeOpen((v) => !v)}
      />

      <TimeMachine analysis={selected} time={time} onYearChange={setYear} onYearCommit={countYearAnalysis} onPathChange={setPath} compact={section !== "climate"} />

      {/* Sekme 1 · Harita (her zaman bağlı kalır; gizlenince kamera, katman ve uydu durumu korunur) */}
      <div id="section-map" role="tabpanel" aria-labelledby="section-tab-map" className={panelCls("map")}>
        <section className="panel overflow-hidden">
          <div className="flex flex-col gap-3 p-4 pb-3 md:flex-row md:items-center md:justify-between">
            <h2 className="panel-title">
              <Target className="h-4 w-4" /> Türkiye İklim Savunma Haritası
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
              <BilgeBadge className="mr-1" />
              <span className="mr-1 flex items-center gap-1.5">
                {anyLoading ? <Loader2 className="h-3 w-3 animate-spin text-amber-300" /> : <span className="h-2 w-2 rounded-full bg-emerald-500" />}
                {liveCount}/{PRESET_CITIES.length} canlı
              </span>
              <button
                onClick={() => setFocusMode(true)}
                className="flex items-center gap-1 rounded-md border border-emerald-500/50 bg-emerald-500/10 px-2 py-1 font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                title="Haritaya odaklan: tam ekran harita, üstünde şeffaf kontrol paneli"
              >
                <Maximize2 className="h-3 w-3" /> Odak
              </button>
              <button
                onClick={shareLink}
                className="flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 transition hover:border-slate-600 hover:text-white"
                title="Seçili şehir, yıl, senaryo ve bütçeyi içeren bağlantıyı kopyala"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Share2 className="h-3 w-3" />} {copied ? "Kopyalandı" : "Paylaş"}
              </button>
              <button
                onClick={() => setShowProvinces((v) => !v)}
                aria-pressed={showProvinces}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 transition ${
                  showProvinces ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300" : "border-slate-800 hover:border-slate-600 hover:text-white"
                }`}
                title="İl bazlı dayanıklılık skoru renkleri (koroplet)"
              >
                <Layers className="h-3 w-3" /> İl renkleri
              </button>
              <details className="group relative">
                <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md border border-slate-800 px-2 py-1 transition hover:border-slate-600 hover:text-white [&::-webkit-details-marker]:hidden" title="Uydu görünümü, Demo modu, veri yenileme">
                  <SlidersHorizontal className="h-3 w-3" /> Ayarlar
                  {demoMode && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Demo modu açık" />}
                </summary>
                <div className="absolute right-0 top-full z-30 mt-1.5 flex w-max flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-950 p-2 shadow-xl">
              <button
                  onClick={() => setSatellite((v) => !v)}
                  aria-pressed={satellite}
                  className={`flex items-center gap-1 rounded-md border px-2 py-1 transition ${
                    satellite ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300" : "border-slate-800 hover:border-slate-600 hover:text-white"
                  }`}
                  title="Uydu görünümü: kapalıyken harita temaya göre açık/koyu temiz altlık kullanır"
              >
                  <Satellite className="h-3 w-3" /> Uydu
              </button>
                    <button
                  onClick={toggleDemoMode}
                  aria-pressed={demoMode}
                  className={`flex items-center gap-1 rounded-md border px-2 py-1 transition ${
                    demoMode ? "border-amber-500/60 bg-amber-500/10 text-amber-300" : "border-slate-800 hover:border-slate-600 hover:text-white"
                  }`}
                  title="Demo Modu: ağ çağrısı yapmaz; önbellek ve yedek veriyle çalışır (sunumda internet sorununa karşı)"
              >
                  {demoMode ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />} Demo {demoMode ? "açık" : "kapalı"}
              </button>
                    <button
                  onClick={() => PRESET_CITIES.forEach((c) => void refreshPreset(c.id))}
                  disabled={demoMode}
                  aria-label="Open-Meteo verisini yenile"
                  className="flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 transition hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  title="Open-Meteo verisini yenile"
              >
                  <RefreshCw className="h-3 w-3" /> Yenile
              </button>
                </div>
              </details>
              <button
                onClick={() => flyTo(38.9637, 35.2433, 6.6)}
                className="flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 transition hover:border-slate-600 hover:text-white"
              >
                <Globe2 className="h-3 w-3" /> Türkiye
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 px-4 pb-3 text-[11px] text-slate-400">
            <span className={showProvinces ? "contents" : "hidden"}>
              <span className="font-semibold">Katman</span>
              <LayerPicker value={provinceLayer} onChange={setProvinceLayer} />
              {provinceLayer === "pm25" && <Pm25Controls year={pm25Year} month={pm25Month} onYear={setPm25Year} onMonth={setPm25Month} />}
            </span>
            <HazardToggle checked={showHazard} onChange={setShowHazard} />
          </div>

          <div className="flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Şehir seçimi">
            {cityList.map((c) => {
              const s = c.scenarios[scenario].score;
              const band = scoreBand(s);
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelect(c.id)}
                  className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border py-1 pl-3 pr-1.5 text-xs font-semibold transition ${
                    active ? "border-emerald-500/70 bg-emerald-500/10 text-white" : "border-slate-800 bg-transparent text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <span>{c.flag}</span>
                  <span>{c.id === CUSTOM_ID ? c.shortName : c.name}</span>
                  <span className="rounded-full px-2 py-0.5 font-mono text-[10px] font-black text-[#020617]" style={{ background: band.color }}>
                    {loading[c.id] ? "…" : s}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className={
              focusMode
                ? "fixed inset-0 z-[1000] overflow-hidden bg-slate-950"
                : "relative isolate m-4 h-[calc(100vh-19rem)] min-h-[460px] overflow-hidden rounded-xl border border-slate-800"
            }
          >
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
              isDark={isDark}
              satellite={satellite}
              provinceScores={provinceScores}
              provinceLayer={provinceLayer}
              showProvinces={showProvinces}
              showHazard={showHazard}
            />
            {focusMode && (
              <>
                <MapSearch
                  cities={cityList}
                  busy={Boolean(loading[CUSTOM_ID])}
                  onPickCity={handleSelect}
                  onPickPlace={handlePlacePick}
                  className="right-[14.5rem] top-3"
                />
                <MapFocusHud
                  cities={cityList}
                  selectedId={selected.id}
                  scenario={scenario}
                  loading={loading}
                  customId={CUSTOM_ID}
                  year={year}
                  path={path}
                  onYearChange={setYear}
                  onYearCommit={countYearAnalysis}
                  onPathChange={setPath}
                  onSelect={handleSelect}
                  onProposal={() => setShowProposal(true)}
                  onExit={() => setFocusMode(false)}
                  onShare={shareLink}
                  shared={copied}
                  showProvinces={showProvinces}
                  showHazard={showHazard}
                  onHazardChange={setShowHazard}
                  provinceLayer={provinceLayer}
                  onLayerChange={setProvinceLayer}
                  onToggleProvinces={() => setShowProvinces((v) => !v)}
                  pm25Controls={<Pm25Controls year={pm25Year} month={pm25Month} onYear={setPm25Year} onMonth={setPm25Month} compact />}
                  renderDrawer={renderDrawer}
                />
              </>
            )}
            {!focusMode && (
              <div className={`pointer-events-none absolute inset-0 z-[600] transition-opacity duration-500 ${transitioning ? "invisible opacity-0" : "opacity-100"}`} aria-hidden={transitioning}>
                <MapSummaryCard
                  analysis={selected}
                  scenario={scenario}
                  time={time}
                  loading={Boolean(loading[selected.id])}
                  open={summaryOpen}
                  onToggle={() => setSummaryOpen((v) => !v)}
                  onDetail={() => goSection("climate")}
                />
              </div>
            )}
            <div className={`pointer-events-none absolute left-3 top-3 z-[500] items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-950/90 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-sm ${focusMode ? "hidden" : "flex"}`}>
              {loading[CUSTOM_ID] ? (
                <>
                  <Crosshair className="h-3.5 w-3.5 animate-spin text-amber-300" /> Koordinat analiz ediliyor…
                </>
              ) : (
                <>
                  <MousePointerClick className="h-3.5 w-3.5 text-emerald-300" /> Haritada bir noktaya tıkla → anlık analiz
                </>
              )}
            </div>
            <div className={`pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border border-slate-700/70 bg-slate-950/90 px-2.5 py-2 text-[10px] text-slate-300 shadow-sm ${focusMode ? "hidden" : ""}`}>
              <div className="mb-1 font-semibold uppercase tracking-wider text-slate-400">Sur Kalkanı · {provinceLayer === "score" ? "il skoru" : provinceLayer === "pm25" ? `PM2.5 · ${pm25Period}` : `${layerMetric(provinceLayer)} (yüksek = kötü)`}</div>
              {layerLegend(provinceLayer).map((x) => (
                <div key={x.l} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.c }} />
                  {x.l}
                </div>
              ))}
            </div>
            {mapNotice && (
              <div
                role="status"
                className="pointer-events-none absolute bottom-3 right-3 z-[500] max-w-[260px] rounded-lg border border-red-400/40 bg-slate-950/95 px-3 py-2 text-[11px] text-red-300"
              >
                {mapNotice}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Sekme 2 · İklim ve Afet Analizi */}
      {section === "climate" && (
        <div id="section-climate" role="tabpanel" aria-labelledby="section-tab-climate" className="flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <ResilienceScorePanel analysis={selected} scenario={scenario} time={time} loading={Boolean(loading[selected.id])} />
            </div>
            <section className="panel flex flex-col gap-3 p-4 sm:p-5 lg:col-span-3">
              <Pm25Controls year={pm25Year} month={pm25Month} onYear={setPm25Year} onMonth={setPm25Month} />
              <Pm25Panel province={pm25Province} year={pm25Year} month={pm25Month} onProvince={setPm25Province} />
            </section>
          </div>
          <ClimateTimeline analysis={selected} history={history} timeline={timeline} loadingObserved={!observedSeries && !demoMode} selectedYear={year} />
        </div>
      )}

      {/* Sekme 3 · SDG Savunma Planları */}
      {section === "plans" && (
        <div id="section-plans" role="tabpanel" aria-labelledby="section-tab-plans" className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {MISSION_CARDS.map((m) => (
              <div key={m.tag} className={`panel border px-4 py-3 ${m.cls}`}>
                <div className="font-mono text-xs font-black">{m.tag}</div>
                <div className="text-sm font-bold text-white">{m.title}</div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{m.text}</p>
              </div>
            ))}
          </div>
          <section className="panel divide-y divide-slate-800">
            {plans.map(({ key, label, hint, Icon, body }) => {
              const isOpen = tab === key;
              return (
                <div key={key}>
                  <h2>
                    <button
                      id={`plan-head-${key}`}
                      aria-expanded={isOpen}
                      aria-controls={`plan-body-${key}`}
                      onClick={() => setTab(isOpen ? null : key)}
                      className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-slate-800/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400/60 sm:px-5"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-white">{label}</span>
                        <span className="block truncate text-[11px] text-slate-400">{hint}</span>
                      </span>
                      <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  </h2>
                  {isOpen && (
                    <div id={`plan-body-${key}`} role="region" aria-labelledby={`plan-head-${key}`} className="tab-body p-4 sm:p-5">
                      {body}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowProposal(true)}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <FileText className="h-4 w-4" /> Proje Teklif Özeti Oluştur
            </button>
            <button
              onClick={openReport}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-600/60 bg-slate-800/40 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-800/70"
            >
              <Download className="h-4 w-4" /> PDF Rapor
            </button>
          </div>
        </div>
      )}

      {/* Sekme 4 · Şehir Karşılaştırma */}
      {section === "compare" && (
        <div id="section-compare" role="tabpanel" aria-labelledby="section-tab-compare" className="flex flex-col gap-4">
          <ComparisonArena options={cityList} ids={cmp} onIdsChange={setCmp} scenario={scenario} time={time} />
        </div>
      )}

      <footer className="pb-2 text-center text-[11px] text-slate-500">
        SurHattı 2053 · Hava ve rakım verisi:{" "}
        <a className="text-emerald-400 hover:underline" href="https://open-meteo.com" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>{" "}
        · Sıcaklık: ERA5 · Kuraklık: CHIRPS SPI-12 · Sel: il bazlı kayıtlar · Hava: PM2.5 il verisi · Deprem:{" "}
        <a className="text-emerald-400 hover:underline" href="https://deprem.afad.gov.tr/event-catalog" target="_blank" rel="noreferrer">
          AFAD Deprem Kataloğu
        </a>{" "}
        ve{" "}
        <a className="text-emerald-400 hover:underline" href="https://tdth.afad.gov.tr" target="_blank" rel="noreferrer">
          Deprem Tehlike Haritası (AFAD PGA)
        </a>{" "}
        · Harita: Esri · Arazi: AWS / Mapzen · BM SKH 11 & 13 · İlham: COP31 Antalya ·{" "}
        <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle">
          Geliştirici: {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/bcd-mark-light.png" alt="" aria-hidden="true" className="h-4 w-4 object-contain dark:hidden" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/bcd-mark-dark.png" alt="" aria-hidden="true" className="hidden h-4 w-4 object-contain dark:inline-block" />
          <b>BCD Technologies</b>
        </span>{" "}
        ·{" "}
        <Link href="/kaynaklar" className="font-semibold text-emerald-400 hover:underline">
          Tüm kaynaklar ve varsayımlar →
        </Link>
      </footer>

      <BilgeDrawer open={bilgeOpen} onClose={() => setBilgeOpen(false)} analysis={selected} history={history} offline={demoMode} context={section} year={year} path={path} />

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

export default function Page() {
  const status = useRemoteStatus();
  if (status === "unavailable") return <DataUnavailable />;
  if (status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400" role="status" aria-live="polite">
        SurHattı 2053 · veriler yükleniyor…
      </main>
    );
  }
  return <CommandCenter />;
}
