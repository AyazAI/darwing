// Survival of the flattest. Forty gliders, four clumsy throws each, the best have children.
(function (root) {
'use strict';
const P = root.Plane || require('./plane.js'), F = root.Flight || require('./flight.js');
const SIZE = 40, ELITE = 4, HEIGHT = 1.8;

function rng(seed) {
  let a = seed >>> 0;
  const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
  return r;
}

// Nobody folds or throws perfectly, so no glider is judged on a perfect throw.
// `slip` moves the balance point and `warp` twists one wing against the other.
function conditions(r) {
  return [[-1, 1], [1, -1], [0, 1], [0, -1]].map(([slip, warp], i) => ({
    speed: 2.6 + 0.35 * clip(r.gauss()), pitch: 0.05 + 0.1 * clip(r.gauss()), roll: 0.12 * clip(r.gauss()),
    yaw: 0.25 * clip(r.gauss()), height: HEIGHT, slip: slip * (0.02 + 0.01 * r()), warp: warp * (0.006 + 0.008 * r()), i,
  }));
}
const clip = v => Math.max(-1.6, Math.min(1.6, v));
const CLEAN = { speed: 2.6, pitch: 0.05, roll: 0, yaw: 0, height: HEIGHT, slip: 0, warp: 0 };

function fly(g, t, opt) {
  const b = P.build(g), dx = (t.slip || 0) * b.meanC;
  for (const s of b.strips) { s.le[0] += dx; s.twist = s.side * (t.warp || 0) / 2; }
  return F.fly(F.prepare(b), t, opt);
}

const score = (f, goal) => goal === 'air' ? f.time : Math.max(0, f.distance - 0.5 * Math.abs(f.side || 0));

class Flock {
  constructor(seed, goal) {
    this.r = rng(seed); this.goal = goal || 'far'; this.gen = 0; this.history = [];
    this.birds = Array.from({ length: SIZE }, () => ({ g: P.random(this.r), born: 0 }));
    this.begin();
  }
  begin() { this.throws = conditions(this.r); this.at = 0; this.done = false; }
  // Judge one glider. Called until it returns true, so the page never freezes.
  judge() {
    if (this.at < this.birds.length) {
      const b = this.birds[this.at++];
      const s = this.throws.map((t, i) => {
        const f = fly(b.g, t, { record: i === 2 });
        if (i === 2) b.flight = f;
        return score(f, this.goal);
      });
      const now = 0.5 * (s[0] + s[1] + s[2] + s[3]) / 4 + 0.5 * Math.min(...s);
      // Survivors keep their record, so one lucky day is not enough.
      b.n = (b.n || 0) + 1; b.fit = ((b.fit || 0) * (b.n - 1) + now) / b.n;
      return false;
    }
    if (!this.done) {
      this.birds.sort((a, b) => b.fit - a.fit);
      this.best = this.birds[0];
      this.best.clean = score(fly(this.best.g, CLEAN), this.goal);
      this.history.push({ gen: this.gen, fit: this.best.fit, clean: this.best.clean, g: this.best.g });
      this.done = true;
    }
    return true;
  }
  breed() {
    const r = this.r, old = this.birds, next = old.slice(0, ELITE);
    const pick = () => { let b = null; for (let i = 0; i < 3; i++) { const c = old[r() * old.length | 0]; if (!b || c.fit > b.fit) b = c; } return b; };
    const heat = Math.max(0.35, 1 - this.gen / 60);
    // One stranger a generation, so the flock cannot get stuck being good at falling.
    next.push({ g: P.random(r, 4), born: this.gen + 1 });
    while (next.length < SIZE) {
      const a = pick().g, b = pick().g, g = {}, mix = r() < 0.6;
      for (const k of P.KEYS) {
        g[k] = mix ? a[k] + (b[k] - a[k]) * (r() * 1.4 - 0.2) : a[k];
        if (r() < 0.25) g[k] += r.gauss() * P.RANGE[k][2] * heat;
      }
      next.push({ g: P.repair(g), born: this.gen + 1 });
    }
    this.birds = next; this.gen++; this.begin();
  }
}
const api = { Flock, fly, score, CLEAN, conditions, rng, SIZE, HEIGHT };
if (typeof module !== 'undefined') module.exports = api; else root.Evolve = api;
})(typeof window === 'undefined' ? {} : window);
