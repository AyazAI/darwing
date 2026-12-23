// Flight of a thin folded sheet, in six degrees of freedom.
//
// The air forces come from measurements on real plates: Li, Goodwill, Wang and
// Ristroph, "Centre of mass location, flight modes, stability and dynamic modelling
// of gliders", J. Fluid Mech. (2022). Their fitted lift, drag and pressure-centre
// curves are applied to each strip of wing. What is added here: a correction for
// short wings, skin drag for paper instead of thick plastic, and the third dimension.
(function (root) {
'use strict';
const RHO = 1.2, G = 9.81, NU = 1.5e-5;
const STALL = 14 * Math.PI / 180, WIDTH = 6 * Math.PI / 180;

// Solve the 6x6 mass matrix once per glider.
function invert(A) {
  const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i]; for (let j = 0; j < 2 * n; j++) M[i][j] /= d;
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; if (f) for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[i][j]; }
  }
  return M.map(r => r.slice(n));
}

function prepare(b) {
  const m = b.mass, [ix, iy, iz, ixz] = b.I;
  const M = [[m, 0, 0, 0, 0, 0], [0, m, 0, 0, 0, 0], [0, 0, m, 0, 0, 0], [0, 0, 0, ix, 0, -ixz], [0, 0, 0, 0, iy, 0], [0, 0, 0, -ixz, 0, iz]];
  for (const s of b.strips) {
    // Air that has to move with the paper. For something this light it matters.
    const a = Math.PI / 4 * RHO * s.c * s.c * s.w * Math.min(1, s.k), x = s.le[0] - s.c / 2, y = s.le[1], z = s.le[2], n = s.n;
    const J = [n[0], n[1], n[2], y * n[2] - z * n[1], z * n[0] - x * n[2], x * n[1] - y * n[0]];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) M[i][j] += a * J[i] * J[j];
    M[4][4] += Math.PI / 128 * RHO * s.c ** 4 * s.w * n[2] * n[2];
    s.a = a;
  }
  b.inv = new Float64Array(invert(M).flat());
  // Friction plus bluntness: gives the measured 0.1 for the plates in the paper.
  for (const s of b.strips) { s.form = 0.87 * s.thick; s.twist = s.twist || 0; }
  return b;
}

// Stall blend and centre of pressure depend only on the angle to the wind, so look them
// up by its sine instead of calling atan2 and tanh for every strip.
const N = 2048, BLEND = new Float64Array(N + 2), PRESS = new Float64Array(N + 2);
for (let i = 0; i <= N + 1; i++) {
  const a = Math.asin(Math.min(1, i / N)), f = 0.5 * (1 - Math.tanh((a - STALL) / WIDTH));
  BLEND[i] = f; PRESS[i] = f * (0.3 - 3.5 * a * a) + (1 - f) * 0.2 * (1 - a / (Math.PI / 2));
}

const F = new Float64Array(6);
function forces(b, S) {
  F.fill(0);
  const vx = S[7], vy = S[8], vz = S[9], p = S[10], q = S[11], r = S[12];
  let ax = 0, ay = 0, az = 0;
  for (const s of b.strips) {
    const c = s.c, n1 = s.n[1], n2 = s.n[2], y = s.le[1], z = s.le[2], xm = s.le[0] - c / 2;
    // Speed of the strip's middle, then of the point that sets its angle of attack.
    const uy = vy + r * xm - p * z, uz = vz + p * y - q * xm;
    const ux = vx + q * z - r * y;
    let un = uy * n1 + uz * n2;
    const mn = un;
    const spin = q * n2 - r * n1;           // turning about the strip's own span
    const V0 = Math.sqrt(ux * ux + un * un) + 1e-6;
    un += spin * (c / 4) * (ux / V0) + s.twist * ux;
    const V2 = ux * ux + un * un, V = Math.sqrt(V2) + 1e-6;
    const sa = -un / V, ca = ux / V;
    const abs = Math.abs(sa), aca = Math.abs(ca);
    const j = abs * N | 0, h = abs * N - j, f = BLEND[j] + (BLEND[j + 1] - BLEND[j]) * h;
    let CL = f * 5.2 * s.k * abs + (1 - f) * 0.95 * 2 * abs * aca;
    if (sa * ca < 0) CL = -CL;
    const CD0 = 2.656 / Math.sqrt(V * c / NU + 50) + s.form;
    const CD = f * (CD0 + 5 * s.k * sa * sa) + (1 - f) * 1.9 * sa * sa;
    let cp = PRESS[j] + (PRESS[j + 1] - PRESS[j]) * h;
    if (ca < 0) cp = -cp;
    const Q = 0.5 * RHO * V * c * s.w;      // one factor of V folded into the directions
    const fc = Q * (-un * CL - ux * CD), fn = Q * (ux * CL - un * CD);
    const x = xm + cp * c, fy = fn * n1, fz = fn * n2;
    F[0] += fc; F[1] += fy; F[2] += fz;
    F[3] += y * fz - z * fy; F[4] += z * fc - x * fz; F[5] += x * fy - y * fc;
    // Resistance to pitching about the strip's own middle.
    const t = -(Math.PI / 16 * RHO * V * c * c * c * s.k * f * spin + 0.5 * RHO * 1.9 * spin * Math.abs(spin) * c ** 4 / 32) * s.w;
    F[4] += t * n2; F[5] -= t * n1;
    ay += s.a * mn * n1; az += s.a * mn * n2;
  }
  // Moving air turns with the glider.
  F[0] -= q * az - r * ay; F[1] -= -p * az; F[2] -= p * ay;
  return F;
}

// State: position 0-2, quaternion 3-6 (w x y z), body velocity 7-9, spin 10-12.
function deriv(b, S, D) {
  const w = S[3], x = S[4], y = S[5], z = S[6], u = S[7], v = S[8], o = S[9], p = S[10], q = S[11], r = S[12];
  const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - w * z), r02 = 2 * (x * z + w * y);
  const r10 = 2 * (x * y + w * z), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - w * x);
  const r20 = 2 * (x * z - w * y), r21 = 2 * (y * z + w * x), r22 = 1 - 2 * (x * x + y * y);
  D[0] = r00 * u + r01 * v + r02 * o; D[1] = r10 * u + r11 * v + r12 * o; D[2] = r20 * u + r21 * v + r22 * o;
  D[3] = 0.5 * (-x * p - y * q - z * r); D[4] = 0.5 * (w * p + y * r - z * q);
  D[5] = 0.5 * (w * q - x * r + z * p); D[6] = 0.5 * (w * r + x * q - y * p);
  forces(b, S);
  const m = b.mass, [ix, iy, iz, ixz] = b.I;
  F[0] -= m * G * r20 + m * (q * o - r * v);
  F[1] -= m * G * r21 + m * (r * u - p * o);
  F[2] -= m * G * r22 + m * (p * v - q * u);
  const hx = ix * p - ixz * r, hy = iy * q, hz = iz * r - ixz * p;
  F[3] -= q * hz - r * hy; F[4] -= r * hx - p * hz; F[5] -= p * hy - q * hx;
  const A = b.inv;
  for (let i = 0; i < 6; i++) {
    let s = 0; for (let j = 0; j < 6; j++) s += A[i * 6 + j] * F[j];
    D[7 + i] = s;
  }
}

const K = new Float64Array(13), H = new Float64Array(13);
function step(b, S, dt) {
  deriv(b, S, K); for (let i = 0; i < 13; i++) H[i] = S[i] + K[i] * dt / 2;
  deriv(b, H, K); for (let i = 0; i < 13; i++) S[i] += K[i] * dt;
  const l = Math.hypot(S[3], S[4], S[5], S[6]); for (let i = 3; i < 7; i++) S[i] /= l;
}

// A throw: how fast, how steep, how crooked.
function start(t) {
  const P = t.pitch / 2, R = t.roll / 2, cp = Math.cos(-P), sp = Math.sin(-P), cr = Math.cos(R), sr = Math.sin(R);
  const S = new Float64Array(13);
  S[2] = t.height; S[3] = cp * cr; S[4] = cp * sr; S[5] = sp * cr; S[6] = -sp * sr;
  S[7] = t.speed; S[12] = t.yaw || 0; S[11] = t.spin || 0;
  return S;
}

function fly(b, t, opt = {}) {
  const dt = opt.dt || 0.004, S = start(t), path = opt.record ? [] : null, max = opt.max || 14;
  let time = 0, n = 0, dist = 0;
  while (S[2] > 0 && time < max) {
    if (path && n % 5 === 0) path.push(Float32Array.from(S.subarray(0, 7)));
    step(b, S, dt); time += dt; n++;
    if (!(S[7] * S[7] + S[9] * S[9] < 900)) return { distance: 0, time: 0, path, S };
  }
  dist = S[0];
  return { distance: dist, time, side: S[1], path, S, every: 5 * dt };
}

const api = { prepare, fly, step, start, forces };
if (typeof module !== 'undefined') module.exports = api; else root.Flight = api;
})(this);
