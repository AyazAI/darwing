// node tools/film.js: films the page frame by frame into demo.mp4. Needs playwright and ffmpeg.
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const W = 1280, H = 720, FPS = 30, SEED = +(process.argv[2] || 4), out = process.argv[3] || path.join(__dirname, '../demo.mp4');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  await p.goto('file://' + path.join(__dirname, '../index.html') + '?film'); await p.waitForTimeout(400);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-r', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const shot = async () => { const f = await p.screenshot({ type: 'jpeg', quality: 92 }); if (!ff.stdin.write(f)) await new Promise(r => ff.stdin.once('drain', r)); };
  const run = async (sec, speed) => { for (let i = 0; i < sec * FPS; i++) { await p.evaluate(([ms, s]) => { const d = window.darwing; d.speed = s; d.tick(ms); }, [1000 / FPS, speed]); await shot(); } };
  const to = n => p.evaluate(n => { const d = window.darwing; d.playing = true; while (!d.show || d.show.gen < n) { while (!d.flock.done) d.flock.judge(); d.stage(); } d.playing = true; }, n);
  await p.evaluate(s => { window.darwing.reset(s); window.darwing.tick(0); }, SEED);
  await run(0.8, 1);
  await to(0); await run(2.3, 1);
  for (const [n, sec, speed] of [[1, .9, 2], [2, .9, 2], [3, .9, 2], [5, 1.1, 2.4], [7, 1.3, 3], [9, 1.2, 3.4], [12, 1.1, 4], [16, 1, 4.5], [20, .9, 5], [25, .9, 5], [30, .9, 5], [40, 4.8, 1.05]]) { await to(n); await run(sec, speed); }
  await p.evaluate(() => { const d = window.darwing; d.playing = false; d.openFold(d.champ, d.show.history[d.show.history.length - 1].clean); document.activeElement.blur(); d.fold.turn = -0.75; d.tickFold(0); });
  const n = await p.evaluate(() => window.darwing.fold.s.length);
  for (let i = 0; i < n; i++) {
    await p.evaluate(i => window.darwing.go(i, true), i);
    const sec = [1.2, 3.6, 1.7, 1.5, 2.2][i];
    for (let k = 0; k < sec * FPS; k++) { await p.evaluate(ms => window.darwing.tickFold(ms), 1000 / FPS); await shot(); }
  }
  // The printed page itself.
  await p.evaluate(() => { const d = window.darwing; d.sheets(d.fold.g); document.getElementById('dlg').close(); const s = document.createElement('div'); s.id = 'end';
    s.style.cssText = 'position:fixed;inset:0;background:#dd4027;display:grid;place-items:center;z-index:9'; const v = document.querySelector('#print svg').cloneNode(true);
    v.style.cssText = 'height:92vh;aspect-ratio:297/210;background:#fff;padding:1.5vh'; s.append(v); document.body.append(s); });
  for (let k = 0; k < 3 * FPS; k++) await shot();
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close();
})();
