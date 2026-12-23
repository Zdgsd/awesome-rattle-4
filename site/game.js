const C = {
  bg: '#0b0e13', grid: '#141a22', line: '#1f2631', mint: '#3df59a', head: '#54fc99', hi: '#7dffb6',
  body: ['#3df59a', '#32e285', '#2fd47c', '#30b876', '#2a9c6c', '#267c66'], gold: '#f5b93e', dgold: '#c98a2e',
  red: '#ff4d6a', dim: '#7d8896', text: '#d7dde6', eye: '#0d1015'
};
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function open(entries, opener) {
  const total = entries.length;
  const pool = entries.map(e => e).sort(() => Math.random() - 0.5);
  let best = +(localStorage.getItem('rattle-best') || 0);

  const root = document.createElement('div');
  root.className = 'arcade';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Snake: eat the entries');
  root.innerHTML = `
<div class="frame">
<div class="hd"><span class="cmd"><i>$</i> rattle play ./awesome-rattle</span><span class="score" aria-live="polite"></span><button type="button" class="x" aria-label="Close the game"><span>esc </span>✕</button></div>
<div class="board"><canvas></canvas><div class="msg"></div></div>
<div class="feed"><p class="hint">Arrows or WASD to steer, swipe on a phone. Every gold gem is a real entry from the list.</p><ol></ol></div>
<div class="pad" aria-hidden="true"><b data-d="ArrowUp">▲</b><b data-d="ArrowLeft">◀</b><b data-d="ArrowDown">▼</b><b data-d="ArrowRight">▶</b></div>
</div>`;
  document.body.append(root);
  document.body.classList.add('playing');
  const cv = root.querySelector('canvas');
  const cx = cv.getContext('2d');
  const msg = root.querySelector('.msg');
  const score = root.querySelector('.score');
  const feed = root.querySelector('.feed ol');
  const hint = root.querySelector('.hint');
  const closeBtn = root.querySelector('.x');

  let S, cols, rows, dpr;
  const fit = () => {
    const coarse = matchMedia('(pointer:coarse)').matches;
    const w = Math.min(innerWidth - 24, 1000);
    const h = innerHeight - (coarse ? 330 : 230);
    S = innerWidth < 600 ? 18 : 22;
    cols = Math.max(12, Math.min(40, Math.floor(w / S)));
    rows = Math.max(10, Math.min(24, Math.floor(h / S)));
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = cols * S * dpr;
    cv.height = rows * S * dpr;
    cv.style.width = cols * S + 'px';
    cv.style.height = rows * S + 'px';
    root.style.setProperty('--bw', cols * S + 4 + 'px');
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();

  let snake, prev, dir, queue, food, eaten, alive, started, step, last, acc, parts, flash, pops;
  const reset = () => {
    const y = Math.floor(rows / 2);
    snake = Array.from({ length: 6 }, (_, i) => ({ x: Math.floor(cols / 3) - i, y }));
    prev = snake.map(p => ({ ...p }));
    dir = [1, 0];
    queue = [];
    eaten = 0;
    alive = true;
    started = false;
    step = 125;
    acc = 0;
    parts = [];
    pops = [];
    flash = 0;
    feed.innerHTML = '';
    hint.hidden = false;
    place();
    say('Press an arrow key or swipe to start', 'ready');
    paintScore();
  };
  const paintScore = () => { score.innerHTML = `ate <b>${eaten}</b> / ${total} entries · best ${best}`; };
  const say = (html, cls) => { msg.innerHTML = html ? `<span class="${cls || ''}">${html}</span>` : ''; };
  const free = (x, y) => !snake.some(p => p.x === x && p.y === y);
  const place = () => {
    const entry = pool.length ? pool[(eaten) % pool.length] : null;
    let x, y, n = 0;
    do { x = 1 + Math.floor(Math.random() * (cols - 2)); y = 1 + Math.floor(Math.random() * (rows - 2)); n++; }
    while ((!free(x, y) || (Math.abs(x - snake[0].x) + Math.abs(y - snake[0].y) < 4)) && n < 500);
    food = { x, y, entry, born: performance.now() };
  };

  const turn = d => {
    const lastDir = queue.length ? queue[queue.length - 1] : dir;
    if (d[0] === -lastDir[0] && d[1] === -lastDir[1]) return;
    if (d[0] === lastDir[0] && d[1] === lastDir[1]) return;
    if (queue.length < 3) queue.push(d);
  };
  const go = d => {
    if (!alive) { reset(); }
    if (!started) { started = true; say(''); acc = 0; }
    turn(d);
  };

  const tick = () => {
    if (queue.length) dir = queue.shift();
    const h = snake[0];
    const n = { x: h.x + dir[0], y: h.y + dir[1] };
    const grow = n.x === food.x && n.y === food.y;
    const body = grow ? snake : snake.slice(0, -1);
    if (n.x < 0 || n.y < 0 || n.x >= cols || n.y >= rows || body.some(p => p.x === n.x && p.y === n.y)) {
      alive = false;
      flash = 1;
      const why = n.x < 0 || n.y < 0 || n.x >= cols || n.y >= rows ? 'hit the wall' : 'bit its own rattle';
      if (eaten > best) { best = eaten; try { localStorage.setItem('rattle-best', best); } catch (e) {} }
      paintScore();
      say(`<em>result: FAILED</em> ${why} after ${eaten} ${eaten === 1 ? 'entry' : 'entries'}<small>press any arrow or tap to play again</small>`, 'over');
      return;
    }
    prev = snake.map(p => ({ ...p }));
    snake.unshift(n);
    if (grow) {
      prev.push({ ...prev[prev.length - 1] });
      eat();
    } else {
      snake.pop();
    }
  };

  const eat = () => {
    eaten++;
    const e = food.entry;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 120;
      parts.push({ x: (food.x + 0.5) * S, y: (food.y + 0.5) * S, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
    }
    pops.push({ x: (food.x + 0.5) * S, y: food.y * S, t: 0, text: '+1' });
    if (e) {
      hint.hidden = true;
      const li = document.createElement('li');
      li.innerHTML = `<a href="${esc(e.url)}" target="_blank" rel="noopener"><b>${esc(e.name)}</b><span>${esc(e.desc)}</span></a><i>${esc(e.section)}</i>`;
      feed.prepend(li);
      while (feed.children.length > 4) feed.lastChild.remove();
    }
    step = Math.max(70, step - 2.5);
    paintScore();
    if (eaten >= total) {
      alive = false;
      say('<em class="ok">result: PROVED</em> you ate the whole list<small>press any arrow to play again</small>', 'over');
      return;
    }
    place();
  };

  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const draw = (now, dt) => {
    const W = cols * S, H = rows * S;
    cx.fillStyle = C.bg;
    cx.fillRect(0, 0, W, H);
    cx.fillStyle = C.grid;
    for (let x = 1; x < cols; x++) for (let y = 1; y < rows; y++) cx.fillRect(x * S - 1, y * S - 1, 2, 2);

    const a = alive && started ? Math.min(acc / step, 1) : 1;
    const pts = snake.map((p, i) => {
      const q = prev[i] || p;
      return { x: lerp(q.x, p.x, a) * S, y: lerp(q.y, p.y, a) * S };
    });

    const f = food;
    const age = Math.min((now - f.born) / 350, 1);
    const bob = Math.sin(now / 260) * 2;
    const sc = age < 1 ? 1.35 * ease(age) - 0.35 * age * age : 1;
    cx.save();
    cx.translate((f.x + 0.5) * S, (f.y + 0.5) * S + bob);
    cx.rotate(Math.PI / 4);
    cx.scale(sc, sc);
    const g = S * 0.36;
    cx.fillStyle = C.gold;
    cx.fillRect(-g, -g, g * 2, g * 2);
    cx.fillStyle = '#ffe3a3';
    cx.fillRect(-g * 0.6, -g * 0.8, g * 0.5, g * 0.5);
    cx.restore();
    if (f.entry) {
      cx.font = `600 ${S < 20 ? 11 : 12}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
      const label = f.entry.name.length > 28 ? f.entry.name.slice(0, 27) + '…' : f.entry.name;
      const tw = cx.measureText(label).width;
      let lx = (f.x + 0.5) * S - tw / 2, ly = f.y * S - 8 + bob;
      lx = Math.max(4, Math.min(W - tw - 4, lx));
      if (ly < 14) ly = (f.y + 1) * S + 16 + bob;
      cx.globalAlpha = age;
      cx.fillStyle = 'rgba(11,14,19,.85)';
      cx.fillRect(lx - 4, ly - 12, tw + 8, 17);
      cx.fillStyle = C.gold;
      cx.fillText(label, lx, ly);
      cx.globalAlpha = 1;
    }

    const n = pts.length;
    const pad = 2;
    for (let i = n - 1; i >= 1; i--) {
      const p = pts[i], q = pts[i - 1];
      const rattle = i >= n - 2;
      const shake = rattle ? Math.sin(now / 28 + i) * (alive ? 1.6 : 0) : 0;
      const t = (i - 1) / Math.max(n - 2, 1);
      cx.fillStyle = rattle ? (i % 2 ? C.gold : C.dgold) : C.body[Math.min(C.body.length - 1, Math.floor(t * C.body.length))];
      const c = { x: snake[i].x * S, y: snake[i].y * S };
      for (const [u, v] of [[p, c], [c, q]]) {
        const x0 = Math.min(u.x, v.x) + pad, y0 = Math.min(u.y, v.y) + pad;
        const vert = Math.abs(u.x - v.x) < Math.abs(u.y - v.y);
        cx.fillRect(x0 + (vert ? shake : 0), y0 + (vert ? 0 : shake), Math.max(u.x, v.x) + S - pad - x0, Math.max(u.y, v.y) + S - pad - y0);
      }
      if (!rattle && i % 3 === 1) {
        cx.fillStyle = C.gold;
        cx.globalAlpha = 0.85 - t * 0.4;
        const m = S * 0.16;
        cx.fillRect(p.x + S / 2 - m, p.y + S / 2 - m, m * 2, m * 2);
        cx.globalAlpha = 1;
      }
    }
    const h = pts[0];
    const red = flash > 0 && Math.floor(flash * 10) % 2 === 0;
    cx.fillStyle = red ? C.red : C.head;
    cx.fillRect(h.x + 1, h.y + 1, S - 2, S - 2);
    cx.fillStyle = red ? '#ff8095' : C.hi;
    cx.fillRect(h.x + 1, h.y + 1, S - 2, 3);
    const [dx, dy] = dir;
    const ex = h.x + S / 2 + dx * S * 0.18, ey = h.y + S / 2 + dy * S * 0.18;
    const ox = dy !== 0 ? S * 0.22 : 0, oy = dx !== 0 ? S * 0.22 : 0;
    const es = Math.max(3, S * 0.16);
    cx.fillStyle = C.eye;
    cx.fillRect(ex - ox - es / 2, ey - oy - es / 2, es, es);
    cx.fillRect(ex + ox - es / 2, ey + oy - es / 2, es, es);
    if (alive && (now % 1400) < 220) {
      cx.fillStyle = C.red;
      const tx = h.x + S / 2 + dx * (S / 2 + 3), ty = h.y + S / 2 + dy * (S / 2 + 3);
      cx.fillRect(tx - 2 + (dx ? dx * 2 : 0), ty - 2 + (dy ? dy * 2 : 0), dx ? 6 : 3, dy ? 6 : 3);
    }

    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt * 1.8;
      if (p.life > 0) { cx.globalAlpha = p.life; cx.fillStyle = C.gold; cx.fillRect(p.x - 2, p.y - 2, 4, 4); }
    }
    cx.globalAlpha = 1;
    parts = parts.filter(p => p.life > 0);
    cx.font = '800 14px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
    for (const p of pops) {
      p.t += dt;
      cx.globalAlpha = Math.max(0, 1 - p.t / 0.8);
      cx.fillStyle = C.gold;
      cx.fillText(p.text, p.x - 9, p.y - 6 - ease(Math.min(p.t / 0.8, 1)) * 22);
    }
    cx.globalAlpha = 1;
    pops = pops.filter(p => p.t < 0.8);
    if (flash > 0) flash = Math.max(0, flash - dt * 1.2);
  };

  let raf, then = performance.now();
  const loop = now => {
    const dt = Math.min((now - then) / 1000, 0.05);
    then = now;
    if (alive && started) {
      acc += dt * 1000;
      while (acc >= step && alive) { acc -= step; tick(); }
    }
    draw(now, dt);
    raf = requestAnimationFrame(loop);
  };

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    const d = DIRS[e.key];
    if (d) { e.preventDefault(); go(d); return; }
    if (e.key === ' ' || e.key === 'Enter') { if (!alive || !started) { e.preventDefault(); go(dir); } }
  };
  let sx = 0, sy = 0, st = false;
  const board = root.querySelector('.board');
  board.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; st = true; });
  board.addEventListener('pointerup', e => {
    if (!st) return;
    st = false;
    const ddx = e.clientX - sx, ddy = e.clientY - sy;
    if (Math.max(Math.abs(ddx), Math.abs(ddy)) < 18) { if (!alive || !started) go(dir); return; }
    go(Math.abs(ddx) > Math.abs(ddy) ? [Math.sign(ddx), 0] : [0, Math.sign(ddy)]);
  });
  root.querySelector('.pad').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-d]');
    if (b) { e.preventDefault(); go(DIRS[b.dataset.d]); }
  });
  const onVis = () => { if (document.hidden && alive && started) { started = false; say('Paused. Press an arrow to go on', 'ready'); } };
  const onResize = () => { if (!started || !alive) { fit(); reset(); } };
  const close = () => {
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVis);
    root.classList.add('out');
    document.body.classList.remove('playing');
    setTimeout(() => root.remove(), 180);
    if (opener) opener.focus();
  };
  closeBtn.addEventListener('click', close);
  root.addEventListener('click', e => { if (e.target === root) close(); });
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVis);
  reset();
  closeBtn.focus({ preventScroll: true });
  raf = requestAnimationFrame(loop);
}
