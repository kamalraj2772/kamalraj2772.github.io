'use strict';
/* A small live navigation demo: A* plans the route, a controller compares short candidate paths at every step, and a separate check stops for people.
   If the way stays blocked, the vehicle backs up and plans again around whoever is there.
   Written for this website. It is not the iQube software. Distances are in metres. */
function Planner(cv, opt = {}) {
  const W = 26, H = 10, C = .2, NX = W / C, NY = H / C, RAD = .62, VMAX = 1.3;
  const racks = [[4.4, .9, 1.5, 3.3], [4.4, 6, 1.5, 3.1], [8.6, 3.2, 3.6, 1.4], [9, 6.8, 2.8, 1.5], [15.4, .9, 1.5, 3.2], [15, 5.9, 3.3, 1.5], [20.2, 2.8, 1.5, 4.2]];
  const docks = { A: [2, 2], B: [12.9, 1.5], C: [23.9, 8.1], D: [7.4, 8.5] };
  const people = [{ x: 13.6, y: 3.6, a: [13.6, 3.6], b: [13.6, 8.4], s: 1, wait: 0, step: 0 }, { x: 18.7, y: 8.6, a: [18.7, 8.6], b: [18.7, 1.4], s: 1, wait: 0, step: 0 }];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));

  /* distance to the nearest rack or wall, and the cost that keeps routes away from both */
  const clear = (x, y) => { let d = Math.min(x, y, W - x, H - y); for (const [a, b, w, h] of racks) { const dx = Math.max(a - x, x - a - w), dy = Math.max(b - y, y - b - h); d = Math.min(d, dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy)); } return d; };
  const cost = d => d < RAD ? 1 : Math.exp(-(d - RAD) * 2.3), near = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) near[j * NX + i] = clear((i + .5) * C, (j + .5) * C);
  const gap = (x, y) => x <= 0 || y <= 0 || x >= W || y >= H ? -1 : near[(y / C | 0) * NX + (x / C | 0)];

  const plan = (from, to, avoid = []) => {
    const room = m => { let d = near[m]; for (const p of avoid) d = Math.min(d, Math.max(RAD, Math.hypot((m % NX + .5) * C - p.x, ((m / NX | 0) + .5) * C - p.y) - .45)); return d; };
    const id = (x, y) => clamp(y / C | 0, 0, NY - 1) * NX + clamp(x / C | 0, 0, NX - 1), s = id(...from), t = id(...to), tx = t % NX, ty = t / NX | 0;
    const g = new Float32Array(NX * NY).fill(1e9), par = new Int32Array(NX * NY).fill(-1), done = new Uint8Array(NX * NY), heap = [[0, s]]; g[s] = 0;
    const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return top; };
    const push = x => { let i = heap.length; heap.push(x); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= x[0]) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
    while (heap.length) {
      const [, n] = pop(); if (n === t) break; if (done[n]) continue; done[n] = 1; const x = n % NX, y = n / NX | 0;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const i = x + a, j = y + b, m = j * NX + i; if ((!a && !b) || i < 0 || j < 0 || i >= NX || j >= NY || near[m] < RAD && m !== t) continue; const v = g[n] + Math.hypot(a, b) * (1 + 4 * cost(room(m))); if (v < g[m]) { g[m] = v; par[m] = n; push([v + Math.hypot(i - tx, j - ty), m]); } }
    }
    if (par[t] < 0 && s !== t) return null;
    let p = []; for (let n = t; n >= 0; n = par[n]) p.unshift([(n % NX + .5) * C, ((n / NX | 0) + .5) * C]); p[0] = [...from]; p[p.length - 1] = [...to]; if (p.length < 2) p.push([...to]);
    for (let k = 0; k < 60; k++) for (let i = 1; i < p.length - 1; i++) { const x = p[i][0] + .4 * ((p[i - 1][0] + p[i + 1][0]) / 2 - p[i][0]), y = p[i][1] + .4 * ((p[i - 1][1] + p[i + 1][1]) / 2 - p[i][1]); if (clear(x, y) > RAD + .1) p[i] = [x, y]; }
    return p;
  };

  const bot = { x: 2, y: 2, h: .3, v: 0, w: 0 }, api = { state: 'Ready', speed: 0, left: 0, auto: true, goal: 'A', bot, people, racks, clear, arrivals: 0, onframe: opt.onframe || (() => {}) };
  let path = [], k = 0, hold = 1.2, fan = [], best = null, blocked = false, want = [0, 0], tick = 0, dash = 0, jam = 0, back = 0, goal = null; const order = ['C', 'D', 'B', 'A']; let next = 0;
  api.go = to => {
    let p = typeof to === 'string' ? docks[to] : to; if (!p) return false;
    if (clear(...p) < RAD + .05) { let b = null, bd = 1e9; for (let i = 0; i < NX * NY; i++) if (near[i] > RAD + .12) { const x = (i % NX + .5) * C, y = ((i / NX | 0) + .5) * C, d = Math.hypot(x - p[0], y - p[1]); if (d < bd) { bd = d; b = [x, y]; } } p = b; }
    const r = plan([bot.x, bot.y], p); if (!r) return false; path = r; goal = p; k = 0; jam = back = 0; hold = -1; api.goal = typeof to === 'string' ? to : null; api.state = 'Planning'; return true;
  };
  const inZone = p => { const dx = p.x - bot.x, dy = p.y - bot.y, c = Math.cos(bot.h), s = Math.sin(bot.h), f = c * dx + s * dy, l = -s * dx + c * dy; return f > .1 && f < 1.75 && Math.abs(l) < .8; };
  const control = () => {
    fan = []; best = null; if (hold >= 0 || !path.length) { want = [0, 0]; return; }
    if (back > 0) {
      const x = bot.x - Math.cos(bot.h) * .9, y = bot.y - Math.sin(bot.h) * .9, free = gap(x, y) > RAD && !people.some(p => Math.hypot(p.x - x, p.y - y) < 1); back -= 1 / 30; blocked = false; want = [free ? -.55 : 0, 0]; api.state = 'Backing up';
      if (back <= 0) { path = plan([bot.x, bot.y], goal, people) || path; k = 0; jam = 0; } return;
    }
    let bd = 1e9; for (let i = k; i < Math.min(path.length, k + 14); i++) { const d = Math.hypot(path[i][0] - bot.x, path[i][1] - bot.y); if (d < bd) { bd = d; k = i; } }
    let left = 0, a = path.length - 1, seen = false, run = 0; for (let i = k + 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); left += d; run += d; if (!seen && run > 1.5) { a = i; seen = true; } }
    const end = path[path.length - 1], off = Math.hypot(end[0] - bot.x, end[1] - bot.y); api.left = Math.max(left, off);
    if (off < .16) { hold = 1.6; api.arrivals++; api.state = 'Arrived'; want = [0, 0]; api.left = 0; return; }
    const T = path[a], q = path[Math.max(0, a - 2)], face = turn(Math.atan2(T[1] - bot.y, T[0] - bot.x) - bot.h), dir = Math.atan2(T[1] - q[1], T[0] - q[0]);
    blocked = people.some(inZone);
    if (Math.abs(face) > 1 && bot.v < .25) { want = [0, clamp(face * 2.6, -1.7, 1.7)]; api.state = 'Turning to the route'; return; }
    const cap = Math.min(VMAX, .22 + off * .85); let bs = 1e9;
    for (const m of [.35, .7, 1]) for (let j = -8; j <= 8; j++) {
      const v = cap * m, w = j * .19, pts = []; let x = bot.x, y = bot.y, h = bot.h, worst = 0, ok = true;
      for (let s = 1; s <= 14 && ok; s++) { h += w * .11; x += Math.cos(h) * v * .11; y += Math.sin(h) * v * .11; const d = gap(x, y); if (d < RAD - .06) ok = false; worst = Math.max(worst, cost(d)); for (const p of people) if (Math.hypot(p.x + p.vx * s * .11 - x, p.y + p.vy * s * .11 - y) < .85) ok = false; pts.push([x, y]); }
      const f = { pts, ok }; fan.push(f); if (!ok) continue;
      let pd = 1e9; for (let i = k; i < Math.min(path.length, k + 24); i++) pd = Math.min(pd, Math.hypot(path[i][0] - x, path[i][1] - y));
      const score = pd * 1.4 + Math.hypot(T[0] - x, T[1] - y) * 1.5 + Math.abs(turn(dir - h)) * .25 + worst * .5 + Math.abs(w - bot.w) * .08; if (score < bs) { bs = score; best = f; want = [v, w]; }
    }
    if (blocked || !best) { jam += 1 / 30; if (jam > 2.6) back = 1.4; } else jam = Math.max(0, jam - 1 / 60);
    if (!best) want = [0, clamp(face * 1.5, -.9, .9)];
    api.state = best ? 'Following the route' : 'Looking for a way round';
    if (blocked) { want = [0, 0]; api.state = 'Stopped for a person'; }
  };
  const step = dt => {
    dash += dt;
    for (const p of people) {
      const t = p.s > 0 ? p.b : p.a, dx = t[0] - p.x, dy = t[1] - p.y, d = Math.hypot(dx, dy); p.vx = p.vy = 0; if (d < .1) { p.s *= -1; p.wait = 1.4; continue; }
      if (p.wait > 0) { p.wait -= dt; continue; }
      const vx = dx / d * .85, vy = dy / d * .85, now = Math.hypot(p.x - bot.x, p.y - bot.y), then = Math.hypot(p.x + vx * .5 - bot.x, p.y + vy * .5 - bot.y);
      if (then < 1.25 && then < now) { p.held = (p.held || 0) + dt; if (p.held > 1.2) { p.s *= -1; p.held = 0; } continue; }
      p.held = 0; p.vx = vx; p.vy = vy; p.face = Math.atan2(vy, vx); p.step += dt; p.x += vx * dt; p.y += vy * dt;
    }
    if (hold >= 0) { hold -= dt; if (hold < 0) { hold = 0; if (api.auto) { api.go(order[next++ % order.length]); } } }
    if (tick++ % 2 === 0) control();
    bot.v += clamp(want[0] - bot.v, -3.6 * dt, 1.3 * dt); bot.w += clamp(want[1] - bot.w, -5 * dt, 5 * dt);
    bot.h = turn(bot.h + bot.w * dt); bot.x += Math.cos(bot.h) * bot.v * dt; bot.y += Math.sin(bot.h) * bot.v * dt; api.speed = bot.v;
  };
  api.step = step;

  /* drawing */
  const g = cv.getContext('2d'), T = '#4fe0c0', INK = '#e8f0fc', HOT = '#ff7a45'; let S = 40, ox = 0, oy = 0, floor = null, key = '';
  const heat = document.createElement('canvas'); heat.width = NX; heat.height = NY; { const c = heat.getContext('2d'), im = c.createImageData(NX, NY); for (let i = 0; i < NX * NY; i++) { const v = near[i] < 0 ? 1 : cost(near[i]); im.data.set([70, 140, 205, v * 120], i * 4); } c.putImageData(im, 0, 0); }
  const still = () => {
    floor = document.createElement('canvas'); floor.width = Math.ceil(W * S); floor.height = Math.ceil(H * S); const c = floor.getContext('2d'); c.scale(S, S);
    c.fillStyle = 'rgba(20,50,89,.55)'; c.fillRect(0, 0, W, H); c.imageSmoothingEnabled = true; c.drawImage(heat, 0, 0, W, H);
    c.strokeStyle = 'rgba(150,185,230,.09)'; c.lineWidth = 1 / S; c.beginPath(); for (let x = 1; x < W; x++) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = 1; y < H; y++) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
    for (const [x, y, w, h] of racks) { const e = .26; c.fillStyle = '#1d3d68'; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + w, y + h); c.lineTo(x + w, y); c.lineTo(x + w + e, y - e); c.lineTo(x + w + e, y + h - e); c.lineTo(x + w, y + h); c.closePath(); c.fill(); c.fillStyle = '#7da0cf'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + e, y - e); c.lineTo(x + w + e, y - e); c.lineTo(x + w, y); c.closePath(); c.fill(); c.fillStyle = '#557bb0'; c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(8,24,43,.35)'; c.lineWidth = .04; for (let i = 1; i < Math.max(w, h) / .7; i++) { c.beginPath(); if (w > h) { c.moveTo(x + i * .7, y); c.lineTo(x + i * .7, y + h); } else { c.moveTo(x, y + i * .7); c.lineTo(x + w, y + i * .7); } c.stroke(); } }
  };
  const line = (pts, from = 0) => { g.beginPath(); for (let i = from; i < pts.length; i++) i === from ? g.moveTo(...pts[i]) : g.lineTo(...pts[i]); g.stroke(); };
  const draw = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (!w || !h) return;
    const under = (opt.under ? opt.under() : 0) * dpr, room = h - under, fit = Math.min(w / W, room / H), s = Math.max(fit, Math.min(34 * dpr, room / H)), id = [w, h, s].join();
    if (id !== key) { key = id; cv.width = w; cv.height = h; S = s; still(); }
    const goal = W * S <= w ? (w - W * S) / 2 : clamp(w / 2 - bot.x * S, w - W * S, 0); ox = W * S <= w || !dash ? goal : ox + (goal - ox) * .08; oy = Math.max(0, (room - H * S) / 2);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(floor, ox, oy); g.setTransform(S, 0, 0, S, ox, oy); g.lineCap = g.lineJoin = 'round';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 .62px Sora, sans-serif';
    for (const [n, [x, y]] of Object.entries(docks)) { const on = api.goal === n; g.strokeStyle = on ? T : 'rgba(155,176,204,.55)'; g.lineWidth = .05; g.setLineDash([.18, .14]); g.strokeRect(x - .85, y - .7, 1.7, 1.4); g.setLineDash([]); g.fillStyle = on ? T : '#9bb0cc'; g.fillText(n, x, y + .03); }
    if (hold < 0 && path.length) {
      g.strokeStyle = T; g.globalAlpha = .9; g.lineWidth = .1; g.setLineDash([.32, .26]); g.lineDashOffset = -dash * .9; line(path, k); g.setLineDash([]); g.globalAlpha = 1;
      const e = path[path.length - 1], q = .34 + .06 * Math.sin(dash * 4); g.lineWidth = .08; g.beginPath(); g.arc(e[0], e[1], q, 0, 7); g.stroke(); g.fillStyle = T; g.beginPath(); g.arc(e[0], e[1], .1, 0, 7); g.fill();
      for (const f of fan) { g.strokeStyle = f.ok ? 'rgba(232,240,252,.26)' : 'rgba(255,122,69,.20)'; g.lineWidth = .035; line([[bot.x, bot.y], ...f.pts]); }
      if (best) { g.strokeStyle = INK; g.lineWidth = .1; line([[bot.x, bot.y], ...best.pts]); }
    }
    g.save(); g.translate(bot.x, bot.y); g.rotate(bot.h);
    if (hold < 0) { g.fillStyle = blocked ? 'rgba(255,122,69,.30)' : 'rgba(79,224,192,.09)'; g.strokeStyle = blocked ? HOT : 'rgba(79,224,192,.45)'; g.lineWidth = .04; g.beginPath(); g.rect(.56, -.72, 1.19, 1.44); g.fill(); g.stroke(); }
    g.fillStyle = '#c9d7ea'; for (const x of [-.29, .29]) for (const y of [-.38, .38]) { g.beginPath(); g.roundRect(x - .16, y - .08, .32, .16, .05); g.fill(); }
    g.fillStyle = HOT; g.beginPath(); g.roundRect(-.52, -.34, 1.04, .68, .13); g.fill(); g.fillStyle = 'rgba(8,24,43,.28)'; g.beginPath(); g.roundRect(-.4, -.23, .54, .46, .07); g.fill(); g.fillStyle = '#08182b'; g.beginPath(); g.arc(.3, 0, .14, 0, 7); g.fill(); g.fillStyle = T; g.beginPath(); g.arc(.3 + .07 * Math.cos(dash * 9), .07 * Math.sin(dash * 9), .045, 0, 7); g.fill(); g.restore();
    for (const p of people) { const f = p.face || 0, st = Math.sin(p.step * 7) * .16 * (p.vx || p.vy ? 1 : 0); g.save(); g.translate(p.x, p.y); g.rotate(f); g.fillStyle = '#8aa3c6'; g.beginPath(); g.ellipse(st, -.12, .15, .07, 0, 0, 7); g.ellipse(-st, .12, .15, .07, 0, 0, 7); g.fill(); g.fillStyle = '#ffc56e'; g.beginPath(); g.roundRect(-.15, -.33, .3, .66, .14); g.fill(); g.fillStyle = '#e39a35'; for (const y of [-.33, .23]) { g.beginPath(); g.roundRect(-.1 + (y < 0 ? st : -st), y, .24, .1, .05); g.fill(); } g.fillStyle = '#4a2f1f'; g.beginPath(); g.arc(.03, 0, .15, 0, 7); g.fill(); g.restore(); }
    api.onframe(api);
  };
  api.draw = draw;
  cv.addEventListener('click', e => { const b = cv.getBoundingClientRect(), q = cv.width / b.width, x = ((e.clientX - b.left) * q - ox) / S, y = ((e.clientY - b.top) * q - oy) / S; if (x > 0 && y > 0 && x < W && y < H) { api.auto = false; api.go([x, y]); start(); } });
  let on = false, id = 0, last = 0, bank = 0, asleep = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const loop = t => { id = 0; if (!on || document.hidden || asleep) return; bank += Math.min(.1, (t - last) / 1000); last = t; while (bank > 1 / 60) { step(1 / 60); bank -= 1 / 60; } draw(); id = requestAnimationFrame(loop); };
  const start = api.start = () => { asleep = false; if (!id && on && !document.hidden) { last = performance.now(); id = requestAnimationFrame(loop); } };
  for (const p of people) { p.vx = p.vy = 0; p.face = Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]); }
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !asleep) start(); }).observe(cv); document.addEventListener('visibilitychange', () => { if (!asleep) start(); }); addEventListener('resize', draw);
  document.fonts?.ready.then(draw); api.go('C'); next = 1; if (asleep) for (let i = 0; i < 420; i++) step(1 / 60); /* a telling still picture for visitors who prefer no motion */
  draw(); cv.classList.add('ready');
  return api;
}
