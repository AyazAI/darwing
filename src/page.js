(function () {
'use strict';
const P = window.Plane, D = window.Draw, E = window.Evolve, $ = id => document.getElementById(id);
const rad = Math.PI / 180, BIG = 2, STOP = 50;        // gliders in the hall are drawn twice life size

// ---------- names
const GENUS = ['Papyrodactyl', 'Foldopteryx', 'Creasaurus', 'Pteropaper', 'Origamma', 'Sheetah', 'Reamornis', 'Pulpatross', 'Stationaria', 'Quillgull', 'Memoraptor', 'Notapteron'];
const KIND = ['planus', 'crinklii', 'nosedivus', 'officinalis', 'letterheadi', 'jammedi', 'recyclus', 'margina', 'dogearii', 'swooshus', 'flappatus', 'corridorii', 'papercutti', 'homeworkii', 'velocirapper', 'staplerensis'];
function nameOf(g) {
  let h = 2166136261; for (const c of P.encode(g)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15; return GENUS[(h >>> 0) % GENUS.length] + ' ' + KIND[(h >>> 9) % KIND.length];
}

// ---------- state
let goal = 'far', flock, clock = 0, playing = false, speed = 2, show = null, champ = null, far = 5, seed;
let cache = new Map();
const facetsOf = g => { let c = cache.get(g); if (!c) { c = { f: D.facets(g), cg: P.build(g).cg.map(v => v * 1000) }; cache.set(g, c); } return c; };

function reset(s) {
  seed = s === undefined ? (Math.random() * 1e9) | 0 : s;
  flock = new E.Flock(seed, goal); cache.clear(); show = null; champ = null; clock = 0; far = 5;
  $('genNo').textContent = '0'; $('genNote').textContent = 'generation';
  $('name').textContent = 'Nobody yet'; $('facts').textContent = 'The best glider so far shows up here.';
  $('flat').innerHTML = ''; $('make').disabled = $('printA').disabled = true; label();
}

// Take the judged generation on stage, then start judging its children in the background.
function stage() {
  const order = flock.birds.map((b, i) => ({ g: b.g, path: b.flight.path, d: b.flight.distance, best: i === 0, t: b.flight.time }));
  const lanes = order.map((_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2));
  order.forEach((o, i) => { o.y = lanes[i] * 0.19; });
  order.sort((a, b) => b.y - a.y);
  cache.clear();
  show = { gen: flock.gen, birds: order, every: 0.02, end: Math.max(...order.map(o => o.t)), history: flock.history.slice() };
  champ = flock.best.g; clock = 0;
  const h = flock.history[flock.history.length - 1];
  $('genNo').textContent = show.gen;
  $('genNote').textContent = show.gen ? 'generation' : 'generation: random scraps';
  card(champ, h.clean);
  if (show.gen < STOP) flock.breed(); else { playing = 'last'; }
}
const say = (g, v) => goal === 'far' ? `Flies ${v.toFixed(1)} m in the simulator, weighs ${(P.build(g).mass * 1000).toFixed(1)} g`
  : `Stays up ${v.toFixed(1)} s in the simulator, weighs ${(P.build(g).mass * 1000).toFixed(1)} g`;
function card(g, v) {
  $('name').textContent = nameOf(g); $('facts').textContent = say(g, v);
  $('flat').innerHTML = patternSVG(g, false); $('make').disabled = $('printA').disabled = false;
}
function label() {
  const p = $('play'); p.textContent = playing ? 'Pause' : show && show.gen >= STOP ? 'Keep going' : show ? 'Carry on' : 'Throw them';
  $('fast').hidden = !show && !playing;
}

// ---------- the hall
const hall = $('hall'), hc = hall.getContext('2d');
let W = 0, H = 0, R = 1;
function size() {
  R = Math.min(2, window.devicePixelRatio || 1); W = hall.clientWidth; H = hall.clientHeight;
  hall.width = W * R; hall.height = H * R;
  if (flock) drawHall();
}
function view() {
  const L = far;
  // On a phone the hall runs up the screen, so look along it from behind the throwers.
  if (W < 700) return D.camera([-3.2 - L * 0.12, -0.4, L * 0.32 + 2.6], [L * 0.47, 0, 0], W * 0.98 + L * 9, W * 0.5, H * 0.6);
  return D.camera([L * 0.4, -L * 0.7 - 2.6, L * 0.46 + 2.2], [L * 0.52, 0.5, 0.25], Math.min(W * 0.98, H * 1.75), W * 0.37, H * 0.65);
}
const poly = (c, cam, pts) => { c.beginPath(); pts.forEach((p, i) => { const q = cam([p[0], p[1], 0]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); };
function strip(c, cam, x0, y0, x1, y1, w, fill) {
  const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2;
  poly(c, cam, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]); c.closePath(); c.fillStyle = fill; c.fill();
}
function paintText(c, cam, s, x, y, h, fill) {         // lettering painted on the floor
  const o = cam([x, y, 0]), a = cam([x + 0.1, y, 0]), b = cam([x, y + 0.1, 0]);
  const u = W < 700 ? [o[0] - b[0], o[1] - b[1]] : [a[0] - o[0], a[1] - o[1]], v = W < 700 ? [o[0] - a[0], o[1] - a[1]] : [o[0] - b[0], o[1] - b[1]];
  c.save(); c.transform(u[0] * 10, u[1] * 10, v[0] * 10, v[1] * 10, o[0], o[1]);
  c.scale(h / 100, h / 100); c.font = '900 100px "Sofia Sans Extra Condensed"'; c.textAlign = 'center'; c.fillStyle = fill; c.fillText(s, 0, 35); c.restore();
}
function floor(c, cam) {
  c.fillStyle = '#dd4027'; c.fillRect(0, 0, W, H);
  const Y = 4.1;
  poly(c, cam, [[-2.2, -Y], [0, -Y], [0, Y], [-2.2, Y]]); c.closePath(); c.fillStyle = '#c23319'; c.fill();
  const arc = []; for (let i = 0; i <= 60; i++) arc.push([6 + Math.cos(i / 30 * Math.PI) * 1.8, Math.sin(i / 30 * Math.PI) * 1.8]);
  poly(c, cam, arc); c.closePath(); c.fillStyle = '#e65539'; c.fill();
  for (const y of [-Y, Y]) strip(c, cam, -2.2, y, 24, y, 0.07, '#fff');
  strip(c, cam, 0, -Y, 0, Y, 0.09, '#ffd633');
  for (let m = 1; m <= 20; m++) {
    const big = m % 5 === 0;
    strip(c, cam, m, -Y, m, Y, big ? 0.055 : 0.022, big ? '#fff' : '#ffffff70');
    if (m % (far > 7.5 ? 2 : 1) === 0) paintText(c, cam, m + ' m', W < 700 ? m + 0.45 : m, W < 700 ? -2.9 : Y + 0.55, far > 7.5 ? 0.95 : 0.65, '#fff');
  }
}
function drawHall() {
  const cam = view(), c = hc; c.setTransform(R, 0, 0, R, 0, 0); floor(c, cam);
  if (!show) { idle(c, cam); return; }
  // One chalk mark per generation: where its best glider got to.
  if (goal === 'far') {
    const m = show.history, y = i => (W < 700 ? -1 : 1) * (-3.8 + 7.6 * i / STOP);
    c.lineJoin = 'round';
    if (m.length > 1) { poly(c, cam, m.map((h, i) => [h.clean, y(Math.min(i, STOP))])); c.strokeStyle = '#ffd633'; c.lineWidth = 3; c.stroke(); }
    const k = m.length - 1, q = cam([m[k].clean, y(Math.min(k, STOP)), 0]); c.fillStyle = '#ffd633'; c.beginPath(); c.ellipse(q[0], q[1], 7, 4.5, 0, 0, 7); c.fill();
  }
  const list = show.birds.map(b => {
    const i = Math.min(b.path.length - 1, clock / show.every), a = b.path[Math.floor(i)], z = b.path[Math.min(b.path.length - 1, Math.ceil(i))], t = i % 1, S = new Float32Array(7);
    let s = 0; for (let k = 3; k < 7; k++) s += a[k] * z[k];
    for (let k = 0; k < 7; k++) S[k] = a[k] + ((k > 2 && s < 0 ? -z[k] : z[k]) - a[k]) * t;
    const o = facetsOf(b.g), put = D.pose(S, BIG, b.y);
    let low = 9; const f = o.f.map(q => ({ kind: q.kind, p: q.p.map(p => { const v = put(p, o.cg); low = Math.min(low, v[2]); return v; }) }));
    if (low < 0.004) for (const q of f) for (const p of q.p) p[2] = low < -0.12 && i >= b.path.length - 1.01 ? Math.max(0.004, p[2] * 0.25 + 0.03) : Math.max(0.004, p[2]);
    return { f, b, y: b.y + S[1] };
  });
  c.fillStyle = '#8f1f0e'; for (const o of list) D.shadow(c, cam, o.f);
  list.sort((a, b) => b.y - a.y);
  for (const o of list) D.paint(c, cam, o.f, o.b.best ? 'yellow' : 'white');
}
function idle(c, cam) {                                // before the first throw: a tidy line of scraps
  const list = flock.birds.map((b, i) => {
    const o = facetsOf(b.g), S = new Float32Array([-0.7, 0, 0.02, 1, 0, 0, 0]), put = D.pose(S, BIG, (19.5 - i) * 0.19);
    return o.f.map(q => ({ kind: q.kind, p: q.p.map(p => { const v = put(p, o.cg); v[2] = Math.max(0.004, v[2] + 0.05); return v; }) }));
  });
  c.fillStyle = '#8f1f0e'; for (const f of list) D.shadow(c, cam, f);
  for (const f of list) D.paint(c, cam, f);
}

function tick(ms) {
  if (playing) {
    const t0 = performance.now();
    while (!flock.done && performance.now() - t0 < (show ? 9 : 14)) flock.judge();
    if (show) clock += ms / 1000 * speed;
    const over = !show || clock > show.end + 0.5 * Math.min(speed, 3);
    if (over && playing === 'last') { playing = false; label(); }
    else if (over && flock.done) stage();
    if (show) {
      let lead = 0; for (const b of show.birds) if (b.best) lead = b.d;
      const want = Math.max(5, Math.min(14, lead + 1.6));
      far += (want - far) * Math.min(1, ms / 1000 * 1.6 * Math.min(speed, 3));
    }
  }
  drawHall();
}

// ---------- the flat pattern, in real millimetres
function patternSVG(g, print) {
  const p = P.pattern(g), mid = (p.minY + p.maxY) / 2, n = v => v.toFixed(2);
  const path = (pts, s) => pts.map(([x, y], i) => (i ? 'L' : 'M') + n(x * s) + ' ' + n(y - mid)).join('');
  const whole = [...p.outline.slice(1), ...p.outline.slice(1).reverse().map(([x, y]) => [-x, y])].filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.01);
  const thin = print ? 0.3 : 0.7;
  let s = `<path d="${path(whole, 1)}Z" fill="${print ? 'none' : '#fff6d8'}" stroke="#331510" stroke-width="${print ? 0.45 : 1.3}" stroke-linejoin="round"/>`;
  const away = `stroke="#331510" stroke-width="${thin}" stroke-dasharray="${print ? '5 1.4 .6 1.4' : '6 2 1 2'}" fill="none"`, near = `stroke="#dd4027" stroke-width="${thin}" stroke-dasharray="${print ? '2.4 1.6' : '4 2.5'}" fill="none"`;
  s += `<path d="${path(p.centre, 1)}" ${near}/>`;
  for (const k of [1, -1]) {
    s += `<path d="${path(p.body, k)}" ${away}/>`;
    for (const r of p.rolls) s += `<path d="${path(r, k)}" ${near}/>`;
    if (p.tip) s += `<path d="${path(p.tip, k)}" ${near}/>`;
  }
  if (print) {
    // The scale check goes in whichever corner the glider leaves free.
    const inside = (x, y) => { let c = false; for (let i = 0, j = whole.length - 1; i < whole.length; j = i++) { const [a, b] = whole[i], [d, e] = whole[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
    const hits = (x, y, w, h) => { for (let i = 0; i <= 12; i++) for (let j = 0; j <= 4; j++) if (inside(x + w * i / 12, y + mid + h * j / 4)) return true; return false; };
    const spot = [[-132, 84], [68, 84], [-132, -98], [68, -98], [-32, 84], [-32, -98]].find(([x, y]) => !hits(x - 2, y - 2, 68, 18));
    if (spot) s += `<g transform="translate(${spot})" font-family="Sofia Sans" font-size="3.4" fill="#331510"><path d="M0 0v4M0 2H50M50 0v4" stroke="#331510" stroke-width=".35" fill="none"/><text y="8.4">This line is 50 mm when printed at 100%</text><text y="12.6">${nameOf(g)}</text></g>`;
  }
  return s;
}

// ---------- folding, step by step
const mm = v => Math.round(v);
function steps(g) {
  const p = P.pattern(g), out = [
    ['Cut it out', 'Fold the sheet in half on the middle line, then cut both halves at once along the solid line.', { roll: 0, body: 0, tip: 0 }]];
  if (p.n) out.push([`Roll the nose, ${p.n} time${p.n > 1 ? 's' : ''}`, `Fold each front strip over towards you on the red dashes, ${mm(g.strip)} mm at a time. Press it flat. This is the weight that makes it glide.`, { roll: p.n, body: 0, tip: 0 }]);
  out.push(['Fold the body', `Middle line down, the two dash-dot lines up, so there is a ${mm(g.keel)} mm keel to hold. Tape the top shut.`, { roll: 99, body: 1, tip: 0 }]);
  if (g.tip) out.push(['Turn up the tips', `Fold the outer ${mm(g.tip)} mm up to about ${Math.round(g.tipAngle / 5) * 5}°. They keep it straight.`, { roll: 99, body: 1, tip: 1 }]);
  out.push(['Throw it gently', 'Push, don’t hurl. If it dives, bend the back edge up a little. If it bobs up and stalls, bend it down.', { roll: 99, body: 1, tip: 1, go: 1 }]);
  return out;
}
let fold = null;
function openFold(g, v) {
  const s = steps(g);
  fold = { g, s, i: 0, t: 0, from: { roll: 0, body: 0, tip: 0 }, now: { roll: 0, body: 0, tip: 0 }, turn: -0.6, tilt: 0.75, hold: false };
  $('dname').textContent = nameOf(g); $('dfacts').textContent = say(g, v);
  $('steps').innerHTML = s.map((x, i) => `<li><button data-i="${i}"><b>${i + 1}. ${x[0]}</b>${x[1]}</button></li>`).join('');
  mark(); if (!$('dlg').open) $('dlg').showModal();
}
const mark = () => document.querySelectorAll('#steps button').forEach((b, i) => i === fold.i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
function go(i, stay) { fold.from = i ? fold.s[i - 1][2] : { roll: 0, body: 0, tip: 0 }; fold.i = i; fold.t = 0; fold.stay = stay; mark(); }
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
function stepState(f) {
  const a = f.from, b = f.s[f.i][2], n = P.pattern(f.g).n, long = f.i === 1 && n ? 0.55 * n + 0.5 : 1.4, t = f.t / long, e = ease(t);
  const ar = Math.min(n, a.roll), br = Math.min(n, b.roll);
  return { roll: ar + (br - ar) * Math.max(0, Math.min(1, t)), body: a.body + (b.body - a.body) * e, tip: a.tip + (b.tip - a.tip) * e, over: f.t > long + 1.6, go: b.go ? Math.min(1, f.t / 2.5) : 0 };
}
function drawModel(c, w, h, g, st, turn, tilt, ink) {
  const a = P.pattern(g), midX = -(a.minY + a.maxY) / 2;
  const d = 620, eye = [Math.sin(turn) * Math.cos(tilt) * -d, -Math.cos(turn) * Math.cos(tilt) * d, Math.sin(tilt) * d];
  const cam = D.camera(eye, [0, 0, st.body * 6], ink ? w * 1.6 : Math.min(w * 1.7, h * 2.3), w / 2, h / 2);
  const bob = st.go ? Math.sin(st.go * 6) * 12 + 26 * Math.min(1, st.go * 3) : 0;
  const f = D.facets(g, st).map(q => ({ kind: q.kind, p: q.p.map(p => [p[0] - midX, p[1], p[2] + bob + g.keel * st.body]) }));
  if (!ink) { c.fillStyle = '#8f1f0e'; D.shadow(c, cam, f, -2); }
  D.paint(c, cam, f, 'white', ink ? 1.6 : 1);
}
const model = $('model'), mc = model.getContext('2d');
function tickFold(ms) {
  const f = fold; f.t += ms / 1000; const st = stepState(f);
  if (st.over && !f.stay && f.i < f.s.length - 1) go(f.i + 1);
  if (!f.hold) f.turn += ms / 1000 * 0.12;
  const w = model.clientWidth, h = model.clientHeight;
  if (model.width !== Math.round(w * R) || model.height !== Math.round(h * R)) { model.width = Math.round(w * R); model.height = Math.round(h * R); }
  mc.setTransform(R, 0, 0, R, 0, 0); mc.clearRect(0, 0, w, h); drawModel(mc, w, h, f.g, stepState(f), f.turn, f.tilt);
}

// ---------- printing
function sheets(g) {
  const pics = steps(g).map(([t, d, st]) => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 520;
    drawModel(c.getContext('2d'), 900, 520, g, { ...st, roll: Math.min(st.roll, P.pattern(g).n), go: 0 }, -0.6, 0.72, true); return [t, d, c.toDataURL()];
  });
  $('print').innerHTML = `<section><svg class="pat" viewBox="-138 -103 276 206">${patternSVG(g, true)}</svg></section>
  <section><div class="guide"><h2>${nameOf(g)}</h2><p>Print at 100%, not “fit to page”, on ordinary 80 gsm A4 or US Letter. Keep the printed side facing up. Red dashes fold towards you, dash-dot lines fold away.</p>
  <div class="steps">${pics.map(([t, d, u], i) => `<div><img src="${u}" alt=""><b>${i + 1}. ${t}</b>${d}</div>`).join('')}</div>
  <p>This glider evolved in a simulation at ayazai.github.io/darwing. The simulation has never met your carpet.</p></div></section>`;
}
async function print(g) { sheets(g); await Promise.all([...document.querySelectorAll('#print img')].map(i => i.decode().catch(() => {}))); window.print(); }
window.addEventListener('beforeprint', () => { const g = fold && $('dlg').open ? fold.g : champ; if (g && !$('print').innerHTML) sheets(g); });
window.addEventListener('afterprint', () => { $('print').innerHTML = ''; });

// ---------- controls
$('play').onclick = () => { if (!playing && show && show.gen >= STOP && flock.gen === show.gen) { flock.breed(); } playing = !playing; label(); };
$('fast').onclick = e => { const on = speed === 2; speed = on ? 8 : 2; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Slower' : 'Faster'; };
$('again').onclick = () => { playing = false; reset(); };
document.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => {
  if (goal === b.dataset.goal) return;
  goal = b.dataset.goal; document.querySelectorAll('[data-goal]').forEach(x => x.setAttribute('aria-pressed', x === b)); playing = false; reset();
});
const value = g => E.score(E.fly(g, E.CLEAN), goal);
window.addEventListener('keydown', e => { if (e.key === ' ' && e.target === document.body && !fold) { e.preventDefault(); $('play').click(); } });
$('make').onclick = () => openFold(champ, value(champ));
$('printA').onclick = () => print(champ); $('printB').onclick = () => print(fold.g);
$('close').onclick = () => $('dlg').close();
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
$('dlg').addEventListener('close', () => { fold = null; if (location.hash) history.replaceState(null, '', location.pathname + location.search); });
$('steps').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i, true); };
$('link').onclick = async e => {
  const u = location.href.split('#')[0] + '#' + P.encode(fold.g), b = e.currentTarget;
  try { await navigator.clipboard.writeText(u); b.textContent = 'Link copied'; } catch (_) { location.hash = P.encode(fold.g); b.textContent = 'Link is in the address bar'; }
  setTimeout(() => { b.textContent = 'Copy link'; }, 1800);
};
model.onpointerdown = e => { fold.hold = [e.clientX, e.clientY, fold.turn, fold.tilt]; model.setPointerCapture(e.pointerId); };
model.onpointermove = e => { const h = fold && fold.hold; if (h && h.length) { fold.turn = h[2] - (e.clientX - h[0]) * 0.01; fold.tilt = Math.max(0.1, Math.min(1.45, h[3] + (e.clientY - h[1]) * 0.008)); } };
model.onpointerup = model.onpointercancel = () => { if (fold) fold.hold = true; };
window.addEventListener('resize', size);

// ---------- run
let last = 0;
function loop(t) { const ms = Math.min(50, t - last); last = t; if (fold) tickFold(ms); else tick(ms); requestAnimationFrame(loop); }
size(); reset();
const visitor = P.decode(location.hash.slice(1));
if (visitor) openFold(visitor, value(visitor));
window.darwing = { tick, tickFold, reset, openFold, go, sheets, stage, drawModel, get flock() { return flock; }, get show() { return show; }, get champ() { return champ; }, get fold() { return fold; }, set playing(v) { playing = v; label(); }, set speed(v) { speed = v; }, get playing() { return playing; } };
if (!/film/.test(location.search)) requestAnimationFrame(loop);
if (document.fonts) document.fonts.load('900 40px "Sofia Sans Extra Condensed"').then(() => { if (!fold) drawHall(); });
})();
