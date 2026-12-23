// Does the simulator fly like real paper? Li et al. (2022) threw flat 15 x 5 cm paper
// wings and moved the weight forward step by step: tumble, flutter, bound, glide, dive.
// The same five appear here in the same order. One known gap: they saw bounding at 0.14,
// and this simulator already glides there, so it forgives a tail-heavy glider too easily.
const { prepare, fly } = require('../src/flight.js');
function wing(l) {              // l: balance point, as a share of chord ahead of centre
  const c = 0.05, w = 0.15, paper = 0.00059, extra = paper * l / (0.5 - l), N = 10, m = paper + extra, x = l * c;
  const I = [m * w * w / 12, paper * (c * c / 12 + x * x) + extra * (c / 2 - x) ** 2, 0, 0]; I[2] = I[0] + I[1];
  const strips = Array.from({ length: N }, (_, i) => ({ le: [c / 2 - x, (i + .5) / N * w - w / 2, 0], n: [0, 0, 1], c, w: w / N, k: 1.25 * 3 / 5, thick: 0.002, side: 0 }));
  return prepare({ mass: m, I, strips });
}
let bad = 0;
for (const [l, name, check] of [
  [0, 'tumble', r => Math.abs(r.turns) > 1],
  [0.08, 'flutter', r => Math.abs(r.turns) < 3 && r.swing > 180],
  [0.11, 'bound', r => Math.abs(r.turns) < 1 && r.swing > 20 && r.swing < 180],
  [0.24, 'glide', r => Math.abs(r.turns) < 1 && r.ratio > 2 && r.swing < 10],
  [0.31, 'dive', r => r.ratio < 1.2]]) {
  const b = wing(l), f = fly(b, { speed: 1, pitch: -0.2, roll: 0, height: 8 }, { record: true, max: 30, dt: 0.002 });
  let turn = 0, prev, hist = [];
  for (const p of f.path) { const a = Math.atan2(2 * (p[3] * p[5] - p[6] * p[4]), 1 - 2 * (p[4] ** 2 + p[5] ** 2)); if (prev !== undefined) { let d = a - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; } prev = a; hist.push(turn); }
  const late = hist.slice(-Math.floor(hist.length / 3)), P = f.path, h = Math.floor(P.length / 2);
  const r = { turns: turn / 2 / Math.PI, swing: (Math.max(...late) - Math.min(...late)) * 57.3, ratio: Math.abs(P[P.length - 1][0] - P[h][0]) / (P[h][2] - P[P.length - 1][2]) };
  const ok = check(r); bad += !ok;
  console.log(ok ? 'ok  ' : 'FAIL', `weight ${l.toFixed(2)} forward: expect ${name.padEnd(16)} got ${r.turns.toFixed(1)} turns, ${r.swing.toFixed(0)}° swing, glide ratio ${r.ratio.toFixed(2)}`);
}
process.exit(bad ? 1 : 0);
