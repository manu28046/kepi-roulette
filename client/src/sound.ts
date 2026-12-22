import type { EmoteId, GameEvent, HauntId, ItemId } from '@kepi/shared';
import { get } from './store';

/** Tous les sons sont synthétisés : aucun fichier à télécharger, aucun droit à gérer. */
let ctx: AudioContext | null = null;
let master: GainNode, noiseBuf: AudioBuffer;

export function unlockAudio() {
  if (ctx) { void ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  setVolume(get().settings.volume);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ambience();
}
export function setVolume(v: number) { if (ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }

interface Tone { f: number; to?: number; at?: number; d?: number; g?: number; type?: OscillatorType }
function tone({ f, to, at = 0, d = 0.15, g = 0.2, type = 'sine' }: Tone) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), a = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + Math.min(0.01, d / 4)); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(a).connect(master); o.start(t); o.stop(t + d + 0.02);
}
interface Noise { at?: number; d?: number; g?: number; f?: number; to?: number; q?: number; type?: BiquadFilterType }
function noise({ at = 0, d = 0.2, g = 0.3, f = 1000, to, q = 1, type = 'lowpass' }: Noise) {
  if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain();
  s.buffer = noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(b).connect(a).connect(master); s.start(t, Math.random()); s.stop(t + d + 0.02);
}

function ambience() {
  if (!ctx) return;
  const a = ctx.createGain(); a.gain.value = 0.012; a.connect(master);
  for (const [f, type] of [[100, 'sawtooth'], [200.6, 'square']] as const) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(a); o.start(); }
  const low = ctx.createGain(); low.gain.value = 0.05; low.connect(master);
  for (const f of [41.2, 61.9]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(low); o.start(); }
  const far = () => {
    const r = Math.random();
    if (r < 0.3) siren(0.018, 5);
    else if (r < 0.6) noise({ d: 0.12, g: 0.08, f: 3000, type: 'highpass' });
    else if (r < 0.8) for (let i = 0; i < 3; i++) tone({ f: 60, at: i * 0.5, d: 0.3, g: 0.1 });
    setTimeout(far, 9000 + Math.random() * 16000);
  };
  setTimeout(far, 6000);
}
function siren(g = 0.08, n = 3) { for (let i = 0; i < n; i++) { tone({ f: 435, at: i * 1.1, d: 0.53, g, type: 'triangle' }); tone({ f: 580, at: i * 1.1 + 0.55, d: 0.53, g, type: 'triangle' }); } }
const stamp = (at = 0) => { noise({ at, d: 0.09, g: 0.5, f: 500 }); tone({ f: 120, to: 50, at, d: 0.12, g: 0.5 }); };
const click = (at = 0) => { noise({ at, d: 0.03, g: 0.35, f: 3500, type: 'bandpass', q: 3 }); noise({ at: at + 0.06, d: 0.04, g: 0.3, f: 1800, type: 'bandpass', q: 3 }); };

const ITEM_SOUND: Record<ItemId, () => void> = {
  sandwich: () => [0.7, 1, 1.3].forEach((at) => noise({ at, d: 0.12, g: 0.3, f: 1400, type: 'bandpass' })),
  cafe: () => { noise({ at: 0.6, d: 0.8, g: 0.12, f: 900, to: 2500, type: 'bandpass', q: 6 }); tone({ f: 300, to: 160, at: 1.5, d: 0.15, g: 0.2 }); },
  carton: () => { noise({ at: 0.9, d: 0.1, g: 0.4, f: 700 }); noise({ at: 1.5, d: 0.12, g: 0.5, f: 400 }); },
  lampe: () => click(1),
  ethylotest: () => { noise({ at: 0.5, d: 0.9, g: 0.15, f: 1600, type: 'bandpass' }); tone({ f: 1400, at: 1.5, d: 0.25, g: 0.12, type: 'square' }); },
  gyrophare: () => siren(0.12, 2),
  sachet: () => { noise({ at: 0.6, d: 0.35, g: 0.25, f: 5000, type: 'highpass' }); noise({ at: 1.4, d: 0.3, g: 0.25, f: 4000, to: 800 }); },
  gav: () => [0.8, 1.05, 1.5].forEach((at) => { tone({ f: 2100, at, d: 0.12, g: 0.1, type: 'square' }); click(at); }),
  carnet: () => { noise({ at: 0.6, d: 0.5, g: 0.15, f: 2600, type: 'bandpass', q: 4 }); stamp(1.5); },
  fouille: () => { for (let i = 0; i < 9; i++) tone({ f: 1500 + Math.random() * 1400, at: 0.6 + i * 0.1, d: 0.08, g: 0.08, type: 'triangle' }); },
};

export function playEvent(e: GameEvent, you: string) {
  if (!ctx) return;
  switch (e.type) {
    case 'round': stamp(0.1); [1.4, 1.7, 2.0, 2.3].forEach(click); noise({ at: 2.9, d: 0.08, g: 0.5, f: 1500 }); click(3.1); break;
    case 'turn': if (e.playerId === you) { tone({ f: 660, d: 0.15, g: 0.15, type: 'triangle' }); tone({ f: 880, at: 0.14, d: 0.25, g: 0.15, type: 'triangle' }); } break;
    case 'skip': tone({ f: 180, to: 110, d: 0.6, g: 0.25, type: 'sawtooth' }); click(0.1); break;
    case 'item':
      ITEM_SOUND[e.item]();
      if (e.item === 'cafe' || (e.item === 'sandwich' && e.outcome === 'ok')) [523, 659, 784].forEach((f, i) => tone({ f, at: 1.55 + i * 0.09, d: 0.2, g: 0.13, type: 'triangle' }));
      if (e.outcome === 'rotten') { tone({ f: 220, to: 70, at: 1.55, d: 0.7, g: 0.3, type: 'sawtooth' }); noise({ at: 1.6, d: 0.5, g: 0.2, f: 300 }); }
      break;
    case 'shot': {
      noise({ at: 0.45, d: 0.08, g: 0.2, f: 900 }); click(1.2);
      for (let i = 0; i < 4; i++) { tone({ f: 62, to: 40, at: 1.3 + i * 0.42, d: 0.14, g: 0.5 }); tone({ f: 55, to: 38, at: 1.45 + i * 0.42, d: 0.14, g: 0.35 }); }
      if (e.deflected) tone({ f: 180, to: 760, at: 1.9, d: 0.35, g: 0.25, type: 'triangle' });
      const at = 2.9;
      if (e.live) {
        noise({ at, d: 0.5, g: 1.3, f: 6000, to: 200 }); tone({ f: 170, to: 34, at, d: 0.5, g: 1 }); noise({ at: at + 0.08, d: 1.4, g: 0.25, f: 900, to: 120 });
        tone({ f: 900, to: 260, at: at + 0.35, d: 0.6, g: 0.08, type: 'triangle' });
      } else { click(at); noise({ at: at + 0.02, d: 0.16, g: 0.35, f: 900, to: 300 }); tone({ f: 500, to: 300, at: at + 0.3, d: 0.22, g: 0.12, type: 'triangle' }); }
      noise({ at: 4.6, d: 0.07, g: 0.25, f: 700 });
      break;
    }
    case 'out': tone({ f: 90, to: 40, at: 0.35, d: 0.4, g: 0.8 }); noise({ at: 0.35, d: 0.15, g: 0.4, f: 400 }); [392, 370, 349, 262].forEach((f, i) => tone({ f, at: 0.7 + i * 0.28, d: i === 3 ? 0.7 : 0.26, g: 0.14, type: 'sawtooth' })); break;
    case 'over': [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone({ f, at: i * 0.13, d: 0.3, g: 0.14, type: 'square' })); break;
  }
}
export function playEmote(id: EmoteId) {
  const whistle = id === 'halte' || id === 'circulez';
  if (whistle) { tone({ f: 2300, d: 0.3, g: 0.07, type: 'square' }); tone({ f: 2420, d: 0.3, g: 0.07, type: 'square' }); } else tone({ f: 420, to: 560, d: 0.09, g: 0.12, type: 'triangle' });
}
export function playHaunt(id: HauntId) {
  if (id === 'neon') { noise({ d: 0.4, g: 0.3, f: 4000, type: 'highpass' }); tone({ f: 100, d: 0.5, g: 0.2, type: 'sawtooth' }); }
  else if (id === 'minitel') [1300, 2100, 1300, 2100, 1700].forEach((f, i) => tone({ f, at: i * 0.14, d: 0.13, g: 0.07, type: 'square' }));
  else { noise({ d: 1.4, g: 0.2, f: 400, to: 2400, type: 'bandpass', q: 5 }); tone({ f: 80, to: 130, d: 1.2, g: 0.2, type: 'sawtooth' }); }
}
export const playUi = () => stamp();
export const playTick = () => tone({ f: 1000, d: 0.04, g: 0.12, type: 'square' });
