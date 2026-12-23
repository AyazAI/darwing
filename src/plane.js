// A glider is one sheet of paper. This file turns a genome into a flat cutting
// pattern, and the pattern into a folded 3D shape with a weight and a balance point.
//
// Flat pattern, in millimetres: X runs outward from the centre fold, Y runs aft.
// Only the right half is described. The left half is its mirror image.
(function (root) {
'use strict';

const PAPER = 0.08;         // kg per square metre: ordinary 80 gsm copy paper
const PAPER_MM = 0.1;       // thickness of one layer
const HALF_WIDTH = 132;     // fits both A4 and US Letter, held sideways
const LENGTH = 195.5;
const NODES = 7;            // points that define the trailing edge

// name: [min, max, how far one mutation usually moves it]
const RANGE = {
  span:     [60, HALF_WIDTH, 9],   // half span, from the centre fold
  sweep:    [-8, 42, 4],           // leading edge, degrees
  keel:     [12, 26, 2],           // depth of the body you hold
  strip:    [7, 18, 1.2],          // width of one roll of the nose strip
  rolls:    [0, 8, 1.6],           // how many times it is rolled over
  reach:    [0.3, 1, 0.1],         // how far out along the wing the strip goes
  tip:      [0, 38, 4],            // width of the turned-up wing tip
  tipAngle: [25, 90, 9],
  dihedral: [0, 24, 3],
};
for (let i = 0; i < NODES; i++) RANGE['c' + i] = [i > NODES - 3 ? 16 : 34, 150, 11];   // any thinner and paper flops
const KEYS = Object.keys(RANGE);

const rad = Math.PI / 180;
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;

// Bring any genome back to something that can be cut from one sheet.
function repair(g, slack = 0) {
  const o = {};
  for (const k of KEYS) o[k] = clamp(g[k], RANGE[k][0], RANGE[k][1]);
  o.tip = Math.min(o.tip, (o.span - o.keel) * 0.45);
  if (o.tip < 9) o.tip = 0;                   // too narrow to fold by hand
  o.rolls = Math.round(o.rolls * 100) / 100;
  // Too long for the page? Shorten the wing first, then give up a roll of the nose.
  for (let tries = 0; tries < 40; tries++) {
    const over = height(o) - LENGTH - slack;
    if (over <= 0) break;
    let moved = false;
    for (let i = 0; i < NODES; i++) {
      const c = Math.max(RANGE['c' + i][0], o['c' + i] * 0.93);
      if (c < o['c' + i] - 0.01) { o['c' + i] = c; moved = true; }
    }
    if (!moved) { if (o.rolls >= 1) o.rolls -= 1; else o.sweep *= 0.8; }
  }
  return o;
}

function height(g) {
  const n = Math.round(g.rolls), f = flapSpan(g, n), sw = g.sweep * rad;
  let top = 0, low = 0;
  if (n) for (const s of [f.s0, f.s1]) top = Math.max(top, n * g.strip * Math.cos(sw) - s * Math.sin(sw));
  for (let i = 0; i <= 60; i++) {
    const x = g.keel + (g.span - g.keel) * i / 60, y = leading(g, x);
    top = Math.max(top, -y); low = Math.max(low, y + chord(g, x));
  }
  return top + low;
}

const leading = (g, x) => Math.max(0, x - g.keel) * Math.tan(g.sweep * rad);

// Smooth curve through the chord nodes (Catmull-Rom).
function chord(g, x) {
  const t = clamp((x - g.keel) / (g.span - g.keel), 0, 1) * (NODES - 1);
  const i = Math.min(NODES - 2, Math.floor(t)), u = t - i;
  const p = j => g['c' + clamp(j, 0, NODES - 1)];
  const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return Math.max(12, 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u));
}

// Where the nose strip starts and ends along the leading edge, in mm from the
// wing root. It stops short so that no layer crosses the body or the tip fold.
function flapSpan(g, n) {
  const s = Math.sin(g.sweep * rad), c = Math.cos(g.sweep * rad), t = s / c;
  const inner = g.span - g.keel - g.tip;
  const s0 = Math.max(g.strip * t, -n * g.strip * t, 0);
  let s1 = (inner * g.reach) / c;
  // On the flat sheet a swept strip leans outward; keep it on the page.
  if (s > 0) s1 = Math.min(s1, (HALF_WIDTH - g.keel - n * g.strip * s) / c);
  if (s < 0) s1 = Math.min(s1, (inner + g.strip * s) / c);
  return { s0, s1: Math.max(s1, s0) };
}

// The flat pattern: outline and fold lines of the right half.
function pattern(g) {
  const sw = g.sweep * rad, d = [Math.cos(sw), Math.sin(sw)], up = [Math.sin(sw), -Math.cos(sw)];
  const n = Math.round(g.rolls), f = flapSpan(g, n), has = n > 0 && f.s1 - f.s0 > 12;
  const at = (s, h) => [g.keel + d[0] * s + up[0] * h, d[1] * s + up[1] * h];
  const out = [[0, 0], [g.keel, 0]];
  if (has) out.push(at(f.s0, 0), at(f.s0, n * g.strip), at(f.s1, n * g.strip), at(f.s1, 0));
  out.push([g.span, leading(g, g.span)]);
  const te = [];
  for (let i = 60; i >= 0; i--) {
    const x = g.keel + (g.span - g.keel) * i / 60;
    te.push([x, leading(g, x) + chord(g, x)]);
  }
  out.push(...te, [0, leading(g, g.keel) + chord(g, g.keel)]);
  const rolls = [];
  if (has) for (let k = n - 1; k >= 0; k--) rolls.push([at(f.s0, k * g.strip), at(f.s1, k * g.strip)]);
  const root = chord(g, g.keel), bx = g.span - g.tip;
  return {
    outline: out, rolls, n: has ? n : 0, flap: f, at,
    centre: [[0, 0], [0, root]],
    body: [[g.keel, 0], [g.keel, root]],
    tip: g.tip ? [[bx, leading(g, bx)], [bx, leading(g, bx) + chord(g, bx)]] : null,
    minY: Math.min(...out.map(p => p[1])), maxY: Math.max(...out.map(p => p[1])),
  };
}

// Folded position of a point on the sheet. Body frame, mm: x forward, y right, z up.
// `open` 0 is flat on the table and 1 is ready to throw.
function place(g, X, Y, side, open) {
  const e = open || { body: 1, tip: 1 };
  const keelA = 90 * rad * e.body, wingA = g.dihedral * rad * e.body;
  const tipA = wingA + (g.tipAngle - g.dihedral) * rad * e.tip;
  let y, z;
  if (X <= g.keel) { y = X * Math.cos(keelA); z = (X - g.keel) * Math.sin(keelA); }
  else {
    y = g.keel * Math.cos(keelA); z = 0;
    const w = Math.min(X, g.span - g.tip) - g.keel;
    y += w * Math.cos(wingA); z += w * Math.sin(wingA);
    if (X > g.span - g.tip) { const v = X - (g.span - g.tip); y += v * Math.cos(tipA); z += v * Math.sin(tipA); }
  }
  return [-Y, side * y, z];
}

// Everything the flight simulator needs: thin strips of wing, mass, balance, inertia.
function build(g, wing = 7) {
  const pts = [], strips = [];
  const n = Math.round(g.rolls), f = flapSpan(g, n), has = n > 0 && f.s1 - f.s0 > 12;
  const sw = g.sweep * rad;
  const addMass = (X, Y, m) => { for (const s of [1, -1]) { const p = place(g, X, Y, s); pts.push([p[0] / 1e3, p[1] / 1e3, p[2] / 1e3, m]); } };

  const sections = [];
  const inner = g.span - g.tip - g.keel;
  for (let i = 0; i < wing; i++) sections.push([g.keel + inner * i / wing, g.keel + inner * (i + 1) / wing]);
  if (g.tip) for (let i = 0; i < 2; i++) sections.push([g.span - g.tip + g.tip * i / 2, g.span - g.tip + g.tip * (i + 1) / 2]);

  let area = 0, flat = 0;
  for (const [a, b] of sections) {
    const m = (a + b) / 2, c = chord(g, m), le = leading(g, m), w = b - a;
    flat += c * w;
    const pa = place(g, a, le, 1), pb = place(g, b, le, 1);
    area += c * Math.abs(pb[1] - pa[1]);
    for (let j = 0; j < 6; j++) addMass(m, le + c * (j + 0.5) / 6, PAPER * c * w / 6 * 1e-6);
  }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) addMass(g.keel * (i + 0.5) / 2, chord(g, g.keel) * (j + 0.5) / 6, PAPER * g.keel / 2 * chord(g, g.keel) / 6 * 1e-6);
  if (has) for (let i = 0; i < 10; i++) {
    // Rolled strip: n layers lying within one strip width behind the leading edge.
    const s = f.s0 + (f.s1 - f.s0) * (i + 0.5) / 10;
    const X = g.keel + s * Math.cos(sw) - g.strip / 2 * Math.sin(sw), Y = s * Math.sin(sw) + g.strip / 2 * Math.cos(sw);
    addMass(X, Y, PAPER * n * g.strip * (f.s1 - f.s0) / 10 * 1e-6);
  }

  let mass = 0; const cg = [0, 0, 0];
  for (const p of pts) { mass += p[3]; for (let k = 0; k < 3; k++) cg[k] += p[3] * p[k]; }
  for (let k = 0; k < 3; k++) cg[k] /= mass;
  const I = [0, 0, 0, 0]; // xx yy zz xz
  for (const p of pts) {
    const x = p[0] - cg[0], y = p[1], z = p[2] - cg[2];
    I[0] += p[3] * (y * y + z * z); I[1] += p[3] * (x * x + z * z); I[2] += p[3] * (x * x + y * y); I[3] += p[3] * x * z;
  }

  const tipP = place(g, g.span, 0, 1), semi = tipP[1] / 1e3;
  const AR = (2 * tipP[1]) ** 2 / (2 * area), meanC = area / tipP[1];
  for (const [a, b] of sections) {
    const m = (a + b) / 2, c = chord(g, m), le = leading(g, m);
    const pa = place(g, a, le, 1), pb = place(g, b, le, 1), pm = place(g, m, le, 1);
    const dy = pb[1] - pa[1], dz = pb[2] - pa[2], L = Math.hypot(dy, dz);
    // Schrenk's rule: lift is shared half by chord, half by an ellipse.
    const eta = clamp(pm[1] / tipP[1], 0, 1);
    const share = clamp(0.5 * (1 + 4 / Math.PI * Math.sqrt(1 - eta * eta) * meanC / c), 0.3, 1.5);
    const s = f.s0 * Math.cos(sw) + g.keel < m && m < f.s1 * Math.cos(sw) + g.keel && has;
    for (const q of [1, -1]) strips.push({
      le: [pm[0] / 1e3 - cg[0], q * pm[1] / 1e3, pm[2] / 1e3 - cg[2]],
      n: [0, -q * dz / L, dy / L], c: c / 1e3, w: L / 1e3,
      k: 1.25 * AR / (AR + 2) * share, thick: ((s ? n : 0) + 1) * PAPER_MM / c, side: q,
    });
  }
  const kc = chord(g, g.keel), kAR = 2 * g.keel / kc;
  strips.push({
    le: [-cg[0], 0, -g.keel / 2e3 - cg[2]], n: [0, 1, 0], c: kc / 1e3, w: g.keel / 1e3,
    k: 1.25 * kAR / (kAR + 2), thick: 2 * PAPER_MM / kc, side: 0,
  });
  return { g, mass, cg, I, strips, AR, area: 2 * area / 1e6, semi, meanC: meanC / 1e3 };
}

function random(rng, rolls = 1.4) {
  const g = {};
  for (const k of KEYS) g[k] = RANGE[k][0] + rng() * (RANGE[k][1] - RANGE[k][0]);
  g.rolls = rng() * rolls;           // the first generation has barely heard of noses
  return repair(g);
}

// Genomes travel in links as two base-36 digits per gene.
const encode = g => KEYS.map(k => {
  const v = k === 'rolls' ? Math.round(g[k]) : g[k], t = (v - RANGE[k][0]) / (RANGE[k][1] - RANGE[k][0]) * 1295;
  return k === 'tip' ? Math.ceil(t) : Math.round(t);      // a tip rounded down could vanish
})
  .map(v => clamp(v, 0, 1295).toString(36).padStart(2, '0')).join('');
function decode(s) {
  if (typeof s !== 'string' || s.length !== KEYS.length * 2 || /[^0-9a-z]/.test(s)) return null;
  const g = {};
  KEYS.forEach((k, i) => { g[k] = RANGE[k][0] + parseInt(s.substr(i * 2, 2), 36) / 1295 * (RANGE[k][1] - RANGE[k][0]); });
  return repair(g, 0.4);         // rounding must not trigger another trim
}

const api = { RANGE, KEYS, NODES, PAPER, LENGTH, HALF_WIDTH, repair, chord, leading, flapSpan, pattern, place, build, random, encode, decode };
if (typeof module !== 'undefined') module.exports = api; else root.Plane = api;
})(this);
