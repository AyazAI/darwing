// Drawing paper: a small perspective camera, flat facets, sorted back to front.
(function (root) {
'use strict';
const P = root.Plane, rad = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const LIGHT = unit([-0.45, -0.5, 1]);

function camera(eye, target, focal, cx, cy) {
  const f = unit(sub(target, eye)), r = unit(cross(f, [0, 0, 1])), u = cross(r, f);
  const cam = p => { const d = sub(p, eye), z = Math.max(0.05, dot(d, f)); return [cx + focal * dot(d, r) / z, cy - focal * dot(d, u) / z, z]; };
  cam.eye = eye;
  return cam;
}

// Facets of a glider in millimetres. `s` is how folded it is: rolls done, body, tips.
function facets(g, s) {
  s = s || { roll: 99, body: 1, tip: 1 };
  const pat = P.pattern(g), out = [], n = pat.n, w = g.strip;
  const wingA = g.dihedral * rad * s.body, sw = g.sweep * rad;
  const flat = (a, b, m) => {
    const lead = [], trail = [];
    for (let i = 0; i <= m; i++) { const x = a + (b - a) * i / m; lead.push([x, P.leading(g, x)]); trail.push([x, P.leading(g, x) + P.chord(g, x)]); }
    return [lead[0], lead[m], ...trail.reverse()];
  };
  const bx = g.span - g.tip, root = P.chord(g, g.keel), e = 1e-3;
  for (const side of [1, -1]) {
    const add = (pts, kind, lift = 0) => out.push({ kind, side, p: pts.map(([x, y, h]) => {
      const q = P.place(g, x, y, side, s), z = (h || 0) + lift;
      return [q[0], q[1] - side * Math.sin(wingA) * z, q[2] + Math.cos(wingA) * z];
    }) });
    out.push({ kind: 'keel', side, p: [[0, 0], [g.keel, 0], [g.keel, root], [0, root]].map(([x, y]) => P.place(g, x, y, side, s)) });
    add(flat(g.keel + e, bx, 28), 'wing');
    if (g.tip) out.push({ kind: 'tip', side, p: flat(bx + e, g.span, 10).map(([x, y]) => P.place(g, x, y, side, s)) });
    if (!n) continue;
    const done = Math.min(n, s.roll), whole = Math.floor(done), part = done - whole, rest = n - whole;
    // `h` is distance forward of the leading edge; the packet turns over one width at a time.
    const at = (u, h, z) => { const q = pat.at(u, h); return [q[0], q[1], z]; };
    const { s0, s1 } = pat.flap;
    const last = rest - 1;                       // sheet still lying flat
    if (last > 0) add([at(s0, 0, 0), at(s1, 0, 0), at(s1, last * w, 0), at(s0, last * w, 0)], 'strip');
    const thick = Math.max(0.6, whole * 0.35);
    if (rest === 0) add([at(s0, 0, thick), at(s1, 0, thick), at(s1, -w, thick), at(s0, -w, thick)], 'roll');
    else {
      const h0 = (rest - 1) * w, a = part * Math.PI, z = whole ? thick : 0;
      const tip = h0 + Math.cos(a) * w, up = Math.sin(a) * w + thick;
      add([at(s0, h0, z), at(s1, h0, z), at(s1, tip, up), at(s0, tip, up)], 'roll');
    }
  }
  return out;
}

// Turn body-frame millimetres into world metres.
function pose(S, scale, dy) {
  const w = S[3], x = S[4], y = S[5], z = S[6], k = scale / 1000;
  return (p, c) => {
    const a = (p[0] - c[0]) * k, b = (p[1] - c[1]) * k, d = (p[2] - c[2]) * k;
    return [S[0] + (1 - 2 * (y * y + z * z)) * a + 2 * (x * y - w * z) * b + 2 * (x * z + w * y) * d,
      dy + S[1] + 2 * (x * y + w * z) * a + (1 - 2 * (x * x + z * z)) * b + 2 * (y * z - w * x) * d,
      S[2] + 2 * (x * z - w * y) * a + 2 * (y * z + w * x) * b + (1 - 2 * (x * x + y * y)) * d];
  };
}

const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
const TONES = { white: [[182, 170, 178], [255, 255, 255]], yellow: [[205, 140, 20], [255, 214, 51]] };

function paint(ctx, cam, faces, tone = 'white', line = 0) {
  const [lo, hi] = TONES[tone];
  const list = faces.map(f => {
    const q = f.p.map(cam), a = f.p[0], b = f.p[1], c = f.p[f.p.length > 4 ? Math.floor(f.p.length / 2) : 2];
    const n = unit(cross(sub(b, a), sub(c, a)));
    let z = 0; for (const p of q) z += p[2];
    const lit = Math.abs(dot(n, LIGHT));
    return { q, z: z / q.length - (f.kind === 'roll' ? 0.02 * z / q.length : 0), lit: f.kind === 'roll' ? lit * 0.86 : lit, kind: f.kind };
  }).sort((a, b) => b.z - a.z);
  ctx.lineJoin = 'round';
  for (const f of list) {
    ctx.beginPath(); f.q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = mix(lo, hi, Math.min(1, 0.1 + f.lit * 0.95)); ctx.fill();
    ctx.lineWidth = line || 0.5; ctx.strokeStyle = line ? '#3b1610' : ctx.fillStyle; ctx.stroke();
  }
}

function shadow(ctx, cam, faces, floor = 0) {
  ctx.beginPath();
  for (const f of faces) {
    f.p.forEach((p, i) => {
      const h = Math.max(0, p[2] - floor), q = cam([p[0] - LIGHT[0] / LIGHT[2] * h * 0.5, p[1] - LIGHT[1] / LIGHT[2] * h * 0.5, floor]);
      i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
    });
    ctx.closePath();
  }
  ctx.fill('nonzero');
}
root.Draw = { camera, facets, pose, paint, shadow };
})(window);
