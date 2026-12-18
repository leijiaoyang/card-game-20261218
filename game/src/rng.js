// rng.js — deterministic seeded randomness (mulberry32) plus small helpers.
// Every run is seeded, so a seed typed on the title screen replays the same
// tower: same map, same rewards, same enemy intents.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class Rng {
  constructor(seed) {
    this.state = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min, max) { // inclusive both ends
    return min + Math.floor(this.next() * (max - min + 1));
  }
  chance(p) {
    return this.next() < p;
  }
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  weighted(entries) { // entries: [{w, ...}] -> one entry
    let total = 0;
    for (const e of entries) total += e.w;
    let roll = this.next() * total;
    for (const e of entries) {
      roll -= e.w;
      if (roll <= 0) return e;
    }
    return entries[entries.length - 1];
  }
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
