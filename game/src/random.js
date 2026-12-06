// STARFALL PROSPECTOR — random.js
// Seeded randomness and smooth value noise. One clear job: every random
// number the game uses comes from a seeded generator, so the same seed
// always builds the same star map and the cover renders identically.

export class SeededRandom {
  // Mulberry32 — small, fast, deterministic.
  constructor(seed = 1) { this.seed = seed >>> 0; }
  next() {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  float(a = 1, b = 0) { return b + (a - b) * this.next(); }
  int(a, b = 0) { return Math.floor(this.float(a, b)); }
  pick(items) { return items[this.int(items.length)]; }
  bool(chance = 0.5) { return this.next() < chance; }
  angle() { return this.float(Math.PI * 2) - Math.PI; }
}

// Smooth 2D value noise on a fixed lattice, seeded. Used for nebula
// density and asteroid-field placement so screenshots stay identical.
export function makeNoise2D(seed = 1) {
  const rng = new SeededRandom(seed);
  const perm = new Uint8Array(512);
  const base = new Uint8Array(256);
  for (let i = 0; i < 256; i++) base[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = rng.int(i + 1);
    const t = base[i]; base[i] = base[j]; base[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const fade = (t) => t * t * (3 - 2 * t);
  const hash = (x, y) => perm[(perm[x & 255] + y) & 255] / 255;
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = hash(xi, yi), b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    const u = fade(xf), v = fade(yf);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
  };
}
