"use client";

import { Volume2, VolumeX } from "lucide-react";
import type { CameraPhase } from "@/lib/cameraSequence";

interface Props {
  phase: CameraPhase;
  label: string;
  lat: number;
  lon: number;
  soundOn: boolean;
  onToggleSound: () => void;
}

const PHASE_TEXT: Record<Exclude<CameraPhase, "idle">, { title: string; alt: string }> = {
  ascent: { title: "YÜKSELİŞ", alt: "ALT ↑ STRATOSFER" },
  pan: { title: "KITALARARASI GEÇİŞ", alt: "ALT 400 KM" },
  "dive-1": { title: "BÖLGE KİLİDİ", alt: "ALT 8" },
  "dive-2": { title: "ŞEHİR KİLİDİ", alt: "ALT 11" },
  "dive-3": { title: "SUR HATTI KİLİDİ", alt: "ALT 14 · 45°" },
};

/** Lock-on çerçevesinin kademeye göre boyutu: dalış ilerledikçe daralır. */
const LOCK_SIZE: Partial<Record<CameraPhase, number>> = { "dive-1": 260, "dive-2": 170, "dive-3": 96 };

const fmtCoord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}°${v >= 0 ? pos : neg}`;

/**
 * Haritanın üstündeki geçiş katmanı. Tamamen pointer-events: none (SES düğmesi hariç);
 * harita etkileşimini engellemez. Boşta (idle) yalnızca SES düğmesi görünür.
 */
export default function TransitionHud({ phase, label, lat, lon, soundOn, onToggleSound }: Props) {
  const active = phase !== "idle";
  const lock = LOCK_SIZE[phase];
  const text = active ? PHASE_TEXT[phase] : null;

  return (
    <>
      {/* Yükseliş/geçişte kenarları karartan sinematik vinyet */}
      <div
        aria-hidden
        className="hud-vignette pointer-events-none absolute inset-0 z-[400] transition-opacity duration-500"
        style={{ opacity: phase === "ascent" || phase === "pan" ? 1 : active ? 0.35 : 0 }}
      />
      {/* Yükselişte çok hafif atmosfer/bulut parlaması */}
      {phase === "ascent" && <div aria-hidden className="hud-atmo pointer-events-none absolute inset-0 z-[401]" />}

      {lock !== undefined && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-[402] grid place-items-center">
          <div className="hud-lock relative" style={{ width: lock, height: lock, transition: "width 0.45s cubic-bezier(.2,.9,.1,1), height 0.45s cubic-bezier(.2,.9,.1,1)" }}>
            <span className="absolute left-0 top-0 h-3 w-3 border-l-2 border-t-2 border-amber-300" />
            <span className="absolute right-0 top-0 h-3 w-3 border-r-2 border-t-2 border-amber-300" />
            <span className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2 border-amber-300" />
            <span className="absolute bottom-0 right-0 h-3 w-3 border-b-2 border-r-2 border-amber-300" />
            <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300" />
          </div>
        </div>
      )}

      {/* Yükselişte koordinat kilitlenme çizgileri */}
      {phase === "ascent" && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-[402]">
          <span className="hud-line absolute left-1/2 top-0 h-full w-px bg-amber-300/40" />
          <span className="hud-line absolute left-0 top-1/2 h-px w-full bg-amber-300/40" />
        </div>
      )}

      {text && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-1/2 top-[4.75rem] z-[403] -translate-x-1/2 rounded-md border border-white/[0.12] bg-zinc-950/75 px-3 py-1.5 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200 backdrop-blur-md"
        >
          <div className="font-bold">{text.title}</div>
          <div className="text-zinc-400">
            {label} · {fmtCoord(lat, "N", "S")} {fmtCoord(lon, "E", "W")} · {text.alt}
          </div>
        </div>
      )}

      <button
        onClick={onToggleSound}
        aria-pressed={soundOn}
        title="Telemetri sesleri (varsayılan kapalı)"
        className="absolute left-3 top-[4.75rem] z-[403] flex items-center gap-1 rounded-md border border-white/[0.12] bg-zinc-950/75 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-300 backdrop-blur-md hover:text-white"
      >
        {soundOn ? <Volume2 className="h-3 w-3 text-amber-300" /> : <VolumeX className="h-3 w-3" />} Ses {soundOn ? "açık" : "kapalı"}
      </button>
    </>
  );
}
