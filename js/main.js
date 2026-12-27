'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, base = $('link[rel=stylesheet]').getAttribute('href').replace(/css\/style\.css.*/, ''), at = parseFloat(new URLSearchParams(location.search).get('at'));

/* menu: mark the section on screen */
addEventListener('click', e => { if (e.target.closest?.('a[href^="#"]')) document.documentElement.classList.add('glide'); }, true);
{
  const links = new Map($$('.top nav a').filter(a => a.getAttribute('href').startsWith('#')).map(a => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { for (const a of links.values()) a.classList.remove('now'); links.get(e.target.id)?.classList.add('now'); } }, { rootMargin: '-40% 0px -55%' });
  for (const s of $$('section[id],footer[id]')) spy.observe(s);
}

/* no 3D on this device: show a picture instead */
const still = (cv, src) => { const i = new Image(); i.src = base + src; i.alt = cv.getAttribute('aria-label'); i.className = 'still'; $('.hud', cv.parentElement)?.remove(); cv.replaceWith(i); };

/* first screen */
if ($('#scan')) Terrain($('#scan'), { loop: true, seconds: 85, dist: 34, pitch: .27, yaw: -2.75, lift: 2, shift: [.34, 0], tall: [0, .66], at: at >= 0 ? at : undefined }).then(t => { if (!t) throw 0; if (!(at >= 0)) t.pos = .3; }).catch(() => still($('#scan'), 'assets/img/scan.webp'));

/* experience: picture follows the row */
{
  const shots = $$('.shot'), show = i => shots.forEach((s, k) => s.classList.toggle('on', k === +i));
  for (const r of $$('.role')) for (const ev of ['pointerenter', 'focus']) r.addEventListener(ev, () => show(r.dataset.i));
}

/* skills: trace each one to the work behind it, like the wiring on a circuit board */
{
  const area = $('.sk-g'), tiles = $('.tiles'), say = $('#proof-say'), all = $$('.grp button'), wires = $('.wires'), docked = matchMedia('(max-width:1000px)'); let now = null;
  const line = p => { // corners cut at 45 degrees
    let d = 'M' + p[0];
    for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, q = Math.min(9, m / 2, n / 2); d += `L${b[0] - (b[0] - a[0]) / m * q},${b[1] - (b[1] - a[1]) / m * q}L${b[0] + (c[0] - b[0]) / n * q},${b[1] + (c[1] - b[1]) / n * q}`; }
    return d + 'L' + p[p.length - 1];
  };
  const trace = () => {
    if (!now || getComputedStyle(wires).display === 'none') return;
    const o = area.getBoundingClientRect(), b = now.getBoundingClientRect(), left = tiles.getBoundingClientRect().left - o.left, bus = left - (left - $('.groups').getBoundingClientRect().right + o.left) / 2, x0 = b.left - o.left + b.width / 2, y0 = b.bottom - o.top;
    wires.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
    wires.innerHTML = $$('a.on img', tiles).map(t => { const r = t.getBoundingClientRect(), x = r.left - o.left + r.width / 2, y = r.top - o.top - 3; return `<path pathLength="1" d="${line([[x0, y0], [x0, y0 + 6], [bus, y0 + 6], [bus, y - 10], [x, y - 10], [x, y]])}"/><circle cx="${x}" cy="${y}" r="4.5"/>`; }).join('') + `<circle cx="${x0}" cy="${y0}" r="4.5"/>`;
  };
  const pick = b => { now = b; for (const x of all) x.setAttribute('aria-pressed', x === b); const use = b.dataset.use.split(' '); tiles.classList.add('pick'); for (const t of $$('a', tiles)) t.classList.toggle('on', use.includes(t.dataset.slug)); say.textContent = `${docked.matches ? 'Used' : b.textContent + ': used'} in ${use.length} ${use.length === 1 ? 'piece' : 'pieces'} of work`; trace(); };
  for (const b of all) b.addEventListener('click', () => pick(b));
  if (all.length) { pick(all[0]); new ResizeObserver(trace).observe(area); new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { trace(); o.disconnect(); } }, { threshold: .3 }).observe(area); }
}

/* clips play only while visible */
if (!calm) { const eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }, { threshold: .35 }); for (const v of $$('video[data-auto]')) eye.observe(v); }

/* live details from GitHub */
{
  const el = $('[data-repo]');
  if (el) fetch('https://api.github.com/repos/kamalraj2772/' + el.dataset.repo).then(r => r.ok ? r.json() : Promise.reject()).then(r => { const s = r.stargazers_count; el.textContent = 'Live from GitHub: ' + [r.language, s ? s + (s === 1 ? ' star' : ' stars') : '', 'last updated ' + new Date(r.pushed_at).toLocaleDateString('en', { month: 'long', year: 'numeric' })].filter(Boolean).join(', '); }).catch(() => {});
}

/* QSLAM mission replay */
if ($('#mission')) {
  const play = $('#play'), seek = $('#seek'), top = $('#top'), pins = $$('[data-pin]'), far = [0];
  for (let i = 1; i < MISSION.length; i++) far[i] = far[i - 1] + Math.hypot(MISSION[i][1] - MISSION[i - 1][1], MISSION[i][2] - MISSION[i - 1][2]);
  const k = 187.46 / far.at(-1); // full-rate log total; the thinned samples cut corners
  const label = t => { const s = t.playing ? 'Pause' : t.pos >= 1 ? 'Replay' : 'Play'; if (play.textContent !== s) play.textContent = s; };
  const frame = t => {
    const [s, x, y, , ex, ey] = t.row, d = Math.hypot(x - 56, y - 34);
    $('#r-goal').textContent = d.toFixed(d < 10 ? 2 : 1) + ' m'; $('#r-err').textContent = Math.hypot(x - ex, y - ey).toFixed(2) + ' m';
    $('#r-dist').textContent = Math.round(far[Math.round(t.pos * (far.length - 1))] * k) + ' m'; $('#r-time').textContent = Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    seek.value = t.pos * 1000; label(t);
    for (const p of pins) { const q = t.screen(...t.places[p.dataset.pin], p.dataset.pin === 'goal' ? 5 : p.dataset.pin === 'tunnel' ? 1.7 : 0), w = p.parentElement; const ok = q && q[0] > 40 && q[0] < w.clientWidth - 40 && q[1] > 34 && q[1] < w.clientHeight - (innerWidth > 720 ? 190 : 210); p.style.opacity = ok ? 1 : 0; if (ok) p.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,calc(-100% - 13px))`; }
  };
  Terrain($('#mission'), { base: '../', estimate: true, seconds: 60, dist: 34, pitch: .42, yaw: -2.6, shift: [0, .16], tall: [0, 0], onframe: frame, at: at >= 0 ? at : calm ? 1 : undefined }).then(t => {
    if (!t) throw 0;
    play.addEventListener('click', () => { if (t.pos >= 1) t.pos = 0; t.playing = !t.playing; t.draw(); });
    seek.addEventListener('input', () => { t.playing = false; t.pos = seek.value / 1000; t.draw(); });
    top.addEventListener('click', () => { t.top = !t.top; top.setAttribute('aria-pressed', t.top); t.draw(); });
  }).catch(() => still($('#mission'), 'assets/img/qslam-map.webp'));
}

/* Omni-AGV model */
if ($('#agv')) {
  const out = $$('#wheels dd');
  AgvModel($('#agv'), { base: '../', onframe: m => m.speeds.forEach((s, i) => { out[i].textContent = (Math.abs(s) < .05 ? 0 : s).toFixed(1) + ' rad/s'; }) }).then(m => {
    if (!m) throw 0;
    const bs = $$('#cad [data-v]'); for (const b of bs) b.addEventListener('click', () => { m.v = b.dataset.v.split(',').map(Number); for (const x of bs) x.setAttribute('aria-pressed', x === b); });
    $('#apart').addEventListener('input', e => { m.apart = e.target.value / 100; });
    const q = new URLSearchParams(location.search).get('drive'); if (q) bs[+q].click();
  }).catch(() => still($('#agv'), 'assets/img/agv.webp'));
}

/* iQube: drive the planning demo */
if ($('#floor')) {
  const bs = $$('#plan [data-dock]'), hud = $('#plan .hud'), st = $('#p-state'), sp = $('#p-speed'), lf = $('#p-left');
  const p = Planner($('#floor'), { under: () => getComputedStyle(hud).position === 'absolute' ? 150 : 0, onframe: a => { if (st.textContent !== a.state) st.textContent = a.state; sp.textContent = a.speed.toFixed(1) + ' m/s'; lf.textContent = a.left.toFixed(1) + ' m'; for (const b of bs) b.setAttribute('aria-pressed', b.dataset.dock === a.goal); } });
  for (const b of bs) b.addEventListener('click', () => { p.auto = false; p.go(b.dataset.dock); p.start(); });
  window.planner = p;
}

/* copy the email address */
for (const b of $$('[data-copy]')) b.addEventListener('click', () => navigator.clipboard.writeText(b.dataset.copy).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy email'; }, 2200); }).catch(() => { b.textContent = b.dataset.copy; }));

/* photo viewer */
{
  const z = $$('.zoom');
  if (z.length) {
    const ar = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>', d = document.createElement('dialog'); d.className = 'box'; let i = 0;
    d.innerHTML = `<img alt=""><p></p><button class="x" aria-label="Close"><svg class="ar" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><button class="pv" aria-label="Previous photo">${ar}</button><button class="nx" aria-label="Next photo">${ar}</button>`; document.body.append(d);
    const show = n => { i = (n + z.length) % z.length; const m = $('img', z[i]); $('img', d).src = m.currentSrc || m.src; $('img', d).alt = m.alt; $('p', d).textContent = m.alt; };
    z.forEach((b, n) => b.addEventListener('click', () => { show(n); d.showModal(); }));
    $('.x', d).onclick = () => d.close(); $('.pv', d).onclick = () => show(i - 1); $('.nx', d).onclick = () => show(i + 1);
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
  }
}
