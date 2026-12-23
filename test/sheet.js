// Can it really be cut from one sheet, and does the simulator weigh the same paper you cut?
const P = require('../src/plane.js'), { rng } = require('../src/evolve.js');
const r = rng(7); let bad = 0, worst = 0;
const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
for (let i = 0; i < 2000; i++) {
  const g = P.random(r, 8), p = P.pattern(g), b = P.build(g), say = m => { if (bad++ < 5) console.log('FAIL', i, m, P.encode(g)); };
  if (p.maxY - p.minY > 196) say('too long ' + (p.maxY - p.minY).toFixed(1));
  if (Math.max(...p.outline.map(q => q[0])) > P.HALF_WIDTH + 0.01) say('too wide');
  if (Math.min(...p.outline.map(q => q[0])) < -0.01) say('crosses the middle');
  const cut = 2 * area(p.outline) * P.PAPER * 1e-6, err = Math.abs(cut - b.mass) / cut; worst = Math.max(worst, err);
  if (err > 0.05) say(`weighs ${(b.mass * 1e3).toFixed(2)} g in flight, ${(cut * 1e3).toFixed(2)} g on the table`);
  if (p.n) for (const s of [p.flap.s0, p.flap.s1]) {      // folded strip must miss the body and the tip fold
    const x = p.at(s, -g.strip)[0]; if (x < g.keel - 0.01 || x > g.span - g.tip + 0.01) say('strip lands on a fold');
  }
  const e = P.encode(g), h = P.decode(e); if (Math.abs(P.build(h).mass - b.mass) > 0.01 * b.mass) say('link changes the glider');
}
console.log(bad ? bad + ' problems' : 'ok   2000 random gliders fit one sheet; paper weight agrees within ' + (worst * 100).toFixed(1) + '%');
process.exit(bad ? 1 : 0);
