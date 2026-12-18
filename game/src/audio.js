// audio.js — every sound is synthesised with WebAudio: no audio files.
// Card snaps, blade hits, shield clangs, coin chimes, and a slow ember-pad
// ambience underneath. M toggles mute; the choice is remembered.

let ctx = null;
let master = null;
let padNodes = null;
let muted = false;
try { muted = localStorage.getItem('emberfall-muted') === '1'; } catch (e) { /* private mode */ }

export function isMuted() { return muted; }

export function setMuted(value) {
  muted = value;
  try { localStorage.setItem('emberfall-muted', value ? '1' : '0'); } catch (e) { /* ignore */ }
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

function ensureCtx() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  return ctx;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, vol = 0.2, delay = 0 }) {
  if (!ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.12, vol = 0.18, delay = 0, low = 400, high = 4000 }) {
  if (!ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = (low + high) / 2;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone({ freq: 660, end: 520, type: 'triangle', dur: 0.06, vol: 0.08 }); },
  draw() { noise({ dur: 0.09, vol: 0.06, low: 1200, high: 5200 }); },
  playCard() { noise({ dur: 0.12, vol: 0.12, low: 800, high: 6000 }); tone({ freq: 320, end: 480, type: 'triangle', dur: 0.1, vol: 0.07 }); },
  hit(big) {
    noise({ dur: big ? 0.28 : 0.16, vol: big ? 0.3 : 0.2, low: 200, high: 2600 });
    tone({ freq: big ? 130 : 170, end: 55, type: 'sawtooth', dur: big ? 0.3 : 0.18, vol: 0.16 });
  },
  block() { tone({ freq: 880, end: 620, type: 'square', dur: 0.09, vol: 0.05 }); noise({ dur: 0.07, vol: 0.08, low: 2000, high: 7000 }); },
  burn() { noise({ dur: 0.35, vol: 0.1, low: 300, high: 1800 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.22, vol: 0.09, delay: i * 0.07 })); },
  coin() { tone({ freq: 1245, type: 'square', dur: 0.07, vol: 0.05 }); tone({ freq: 1865, type: 'square', dur: 0.12, vol: 0.05, delay: 0.06 }); },
  potion() { tone({ freq: 300, end: 720, type: 'sine', dur: 0.25, vol: 0.12 }); noise({ dur: 0.2, vol: 0.05, low: 900, high: 3000 }); },
  hurt() { tone({ freq: 220, end: 90, type: 'sawtooth', dur: 0.22, vol: 0.18 }); noise({ dur: 0.15, vol: 0.14, low: 150, high: 1200 }); },
  death() { tone({ freq: 392, end: 65, type: 'triangle', dur: 0.7, vol: 0.2 }); noise({ dur: 0.5, vol: 0.12, low: 100, high: 900 }); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.4, vol: 0.13, delay: i * 0.11 })); },
  defeat() { [330, 262, 196, 131].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.5, vol: 0.13, delay: i * 0.16 })); },
  turn() { tone({ freq: 440, end: 554, type: 'triangle', dur: 0.09, vol: 0.07 }); },
  reward() { [659, 880, 1109].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.25, vol: 0.1, delay: i * 0.08 })); },
};

// Slow two-oscillator pad in D minor; starts on first user gesture.
export function startAmbience() {
  if (!ensureCtx() || padNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 620;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 240;
  lfo.connect(lfoGain).connect(filter.frequency);
  const oscs = [146.83, 220, 293.66].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.detune.value = i * 4 - 4;
    o.connect(filter);
    o.start();
    return o;
  });
  filter.connect(gain).connect(master);
  lfo.start();
  padNodes = { oscs, lfo, gain };
}
