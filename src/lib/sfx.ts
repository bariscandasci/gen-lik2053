/**
 * Telemetri sesleri: dosya yok, WebAudio ile sentezlenir. Varsayılan KAPALI; kullanıcı haritadaki
 * "SES" düğmesiyle açar. Tarayıcılar sesi ancak kullanıcı etkileşiminden sonra başlatır; geçişi
 * başlatan tıklama bu şartı sağlar.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Kilitlenme "tık" sesi. */
export function sfxTick(freq = 880, durationS = 0.06, volume = 0.05) {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, a.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + durationS);
  osc.connect(gain).connect(a.destination);
  osc.start();
  osc.stop(a.currentTime + durationS);
}

/** Yükseliş/geçiş "vınlama" sesi: filtrelenmiş gürültü. */
export function sfxWhoosh(durationS = 1.0, volume = 0.06) {
  const a = audio();
  if (!a) return;
  const length = Math.floor(a.sampleRate * durationS);
  const buffer = a.createBuffer(1, length, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(300, a.currentTime);
  filter.frequency.exponentialRampToValueAtTime(2400, a.currentTime + durationS);
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, a.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, a.currentTime + durationS * 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + durationS);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start();
}
