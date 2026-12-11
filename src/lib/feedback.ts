/**
 * Rückmeldungen während des Trainings: sanfter Ton (WebAudio), Sprachansage
 * (Text-to-Speech) und Screen Wake Lock – jeweils mit stillem Fallback.
 */
import type { Lang } from './types';

let ctx: AudioContext | null = null;

/** iOS erlaubt Audio erst nach einer Nutzeraktion – beim ersten Tipp aufrufen. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    ctx = null;
  }
}

/** Zwei weiche Sinus-Töne (Glocken-Charakter). */
export function playChime(kind: 'end' | 'tick' = 'end') {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = kind === 'end' ? [880, 1318.5] : [660];
    notes.forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = now + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(kind === 'end' ? 0.22 : 0.12, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (kind === 'end' ? 0.9 : 0.25));
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t0);
      osc.stop(t0 + 1);
    });
  } catch {
    /* ignorieren */
  }
}

export function speak(text: string, lang: Lang) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'de' ? 'de-DE' : 'en-GB';
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
    if (voice) u.voice = voice;
    u.rate = 0.95;
    synth.speak(u);
  } catch {
    /* ignorieren */
  }
}

type Sentinel = { release: () => Promise<void> };

/** Hält den Bildschirm an, solange `active` true ist. */
export function createWakeLock() {
  let sentinel: Sentinel | null = null;
  let wanted = false;
  const request = async () => {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
      if (wl && wanted && document.visibilityState === 'visible') sentinel = await wl.request('screen');
    } catch {
      sentinel = null;
    }
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') request();
  };
  return {
    acquire() {
      wanted = true;
      request();
      document.addEventListener('visibilitychange', onVisible);
    },
    release() {
      wanted = false;
      document.removeEventListener('visibilitychange', onVisible);
      sentinel?.release().catch(() => undefined);
      sentinel = null;
    },
  };
}
