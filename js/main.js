'use strict';

/* ---------- Things you will edit ---------- */

const GITHUB_USER = 'kamalraj2772';

// Repositories to leave out of the "On GitHub" list.
const HIDE = ['Antropi', 'kamalraj2772.github.io', 'kamalraj2772'];

// Put the file in assets/photos/, then set ready to true.
// Until then the slot shows only when you preview the site on your own computer.
const PHOTOS = [
  { place: 'rover',    file: 'rover-irc2026.jpg', ready: false, caption: 'The rover at IRC 2026', alt: 'QBOTIX six-wheel rover at the International Rover Challenge 2026' },
  { place: 'rover',    file: 'rover-team.jpg',    ready: false, caption: 'Team QBOTIX',           alt: 'The QBOTIX rover team' },
  { place: 'robocon',  file: 'robocon-robot.jpg', ready: false, caption: 'The Robocon basketball robot', alt: 'Autonomous basketball shooting robot' },
  { place: 'portrait', file: 'portrait.jpg',      ready: false, caption: '', alt: 'Kamal Raj M' },
];

// Used where a repository has no description on GitHub.
const ABOUT = {
  'SIH-26126': 'GPS-denied rover navigation in Isaac Sim, with Nav2, an EKF and a GeoTIFF terrain map.',
  'QBOTIX-Rover': 'ROS 2 stack for a six-wheel skid-steer rover: perception, navigation and motor control.',
  'QBOTIX-Rover-Cone-Autonomoy': 'Cone detection and autonomous approach for the QBOTIX rover.',
};

// Shown if GitHub can't be reached. The live list replaces it.
const SAVED = [
  ['SIH-26126', null, 'Python', 0, '2026-10-06T07:15:24Z'],
  ['Omni-AGV', 'Three-wheeled holonomic AGV for point-to-point payload handling in paper mills.', 'Python', 0, '2026-09-18T13:56:57Z'],
  ['QBOTIX-Rover-Cone-Autonomoy', null, 'Python', 0, '2026-01-01T22:26:54Z'],
  ['QBOTIX-Rover', null, 'Python', 0, '2026-01-01T20:55:20Z'],
  ['SignSense', 'Real-time American Sign Language recognition that turns hand gestures into text and speech.', 'Python', 1, '2025-05-21T11:55:22Z'],
  ['micro-ROS', 'ROS 2 and micro-ROS linking a Jetson Orin Nano, a ZED2i camera and ESP32 controllers.', null, 2, '2025-05-01T21:58:29Z'],
  ['Voice-Runner', 'Offline voice recognition that controls lights and fans in several languages.', null, 3, '2025-03-28T09:08:20Z'],
  ['Homies-Intruder', 'Face recognition security system that sends Telegram alerts.', null, 2, '2025-03-27T17:38:49Z'],
].map(([name, description, language, stargazers_count, pushed_at]) => ({ name, description, language, stargazers_count, pushed_at }));

/* ---------- Mission replay ---------- */
{
  const $ = id => document.getElementById(id);
  const svg = $('map'), seek = $('seek'), play = $('play');
  const GOAL = [56, 34], END = MISSION.length - 1, SECONDS = 26;
  const line = (rows, a, b) => rows.map(r => r[a] + ',' + (-r[b])).join(' ');
  const driven = [0];
  for (let i = 1; i <= END; i++) driven[i] = driven[i - 1] + Math.hypot(MISSION[i][1] - MISSION[i - 1][1], MISSION[i][2] - MISSION[i - 1][2]);
  const scale = 187.46 / driven[END]; // full-rate log total; thinning the samples cuts corners

  // Map units are metres. North is up, so y is negated.
  svg.innerHTML = `
    <image href="assets/img/costmap.png" x="-75.29" y="-75.29" width="150.59" height="150.59" style="image-rendering:pixelated"/>
    <polyline points="${line(MISSION, 1, 2)}" fill="none" stroke="#a878ac" stroke-width=".45"/>
    <polyline id="true" fill="none" stroke="#6fe3ea" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline id="est" fill="none" stroke="#ff7d55" stroke-width=".5" stroke-dasharray="1.5 1.1"/>
    <circle cx="${MISSION[0][1]}" cy="${-MISSION[0][2]}" r="1.1" fill="#fff"/>
    <text x="${MISSION[0][1] - 1}" y="${-MISSION[0][2] + 6}">Start</text>
    <circle cx="56" cy="-34" r="2.6" fill="none" stroke="#fff" stroke-width=".5"/><circle cx="56" cy="-34" r=".9" fill="#fff"/>
    <text x="56" y="-39" text-anchor="middle">Goal</text>
    <text x="16" y="-26.6">Tunnel</text>
    <text x="35" y="-38.6" text-anchor="middle">Mound</text>
    <g id="rover">
      <circle r="6" fill="#6fe3ea" fill-opacity=".16"/>
      <g fill="#fff"><rect x="-2.6" y="-2.3" width="1.9" height=".95" rx=".3"/><rect x=".7" y="-2.3" width="1.9" height=".95" rx=".3"/><rect x="-2.6" y="1.35" width="1.9" height=".95" rx=".3"/><rect x=".7" y="1.35" width="1.9" height=".95" rx=".3"/></g>
      <rect x="-2.3" y="-1.45" width="4.6" height="2.9" rx=".4" fill="#ff7d55"/>
      <rect x="1.2" y="-.9" width=".7" height="1.8" rx=".2" fill="#35103a"/>
    </g>`;
  const trueLine = $('true'), estLine = $('est'), rover = $('rover');

  const wide = matchMedia('(min-width:1180px)');
  const frame = () => {
    svg.setAttribute('viewBox', wide.matches ? '-75 -72 150 80' : '-69 -45 138 42');
    svg.setAttribute('preserveAspectRatio', wide.matches ? 'xMidYMax slice' : 'xMidYMid meet');
  };
  wide.addEventListener('change', frame); frame();

  let pos = 0, running = false, last = 0;
  const show = () => {
    const i = Math.round(pos * END), [t, x, y, yaw, ex, ey] = MISSION[i];
    const past = MISSION.slice(0, i + 1);
    trueLine.setAttribute('points', line(past, 1, 2));
    estLine.setAttribute('points', line(past, 4, 5));
    rover.setAttribute('transform', `translate(${x} ${-y}) rotate(${-yaw * 180 / Math.PI})`);
    $('r-goal').textContent = (d => d < 10 ? d.toFixed(2) : d.toFixed(1))(Math.hypot(x - GOAL[0], y - GOAL[1])) + ' m';
    $('r-err').textContent = Math.hypot(x - ex, y - ey).toFixed(2) + ' m';
    $('r-dist').textContent = Math.round(driven[i] * scale) + ' m';
    $('r-time').textContent = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    seek.value = pos * 1000;
    seek.setAttribute('aria-valuetext', Math.round(pos * 100) + ' percent of the mission');
  };
  const label = () => { play.textContent = running ? 'Pause' : pos >= 1 ? 'Replay' : 'Play'; };
  const tick = now => {
    if (!running) return;
    pos = Math.min(1, pos + Math.min(now - last, 100) / 1000 / SECONDS); last = now;
    if (pos >= 1) running = false;
    show(); label();
    if (running) requestAnimationFrame(tick);
  };
  const start = () => { if (pos >= 1) pos = 0; running = true; last = performance.now(); label(); requestAnimationFrame(tick); };
  play.addEventListener('click', () => { if (running) { running = false; label(); } else start(); });
  seek.addEventListener('input', () => { running = false; pos = seek.value / 1000; show(); label(); });

  // ?at=0.6 opens the replay at a fixed point (used for the share image).
  const at = parseFloat(new URLSearchParams(location.search).get('at'));
  if (at >= 0 && at <= 1) pos = at;
  else if (matchMedia('(prefers-reduced-motion:reduce)').matches) pos = 1;
  show(); label();
  if (!(at >= 0) && pos < 1) start();
}

/* ---------- Photos ---------- */
{
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname) && !new URLSearchParams(location.search).has('public');
  for (const p of PHOTOS) {
    const box = document.querySelector(`[data-photos="${p.place}"]`);
    if (!box || (!p.ready && !local)) continue;
    const fig = document.createElement('figure');
    if (p.ready) {
      const img = new Image(); img.src = 'assets/photos/' + p.file; img.alt = p.alt; img.loading = 'lazy'; fig.append(img);
      if (p.caption) { const c = document.createElement('figcaption'); c.textContent = p.caption; fig.append(c); }
    } else {
      fig.className = 'slot';
      const b = document.createElement('b'), s = document.createElement('span');
      b.textContent = 'Photo: ' + p.alt; s.textContent = p.file + ' (only you see this slot)'; fig.append(b, s);
    }
    let shots = box.querySelector('.shots');
    if (!shots) { shots = document.createElement('div'); shots.className = 'shots'; box.prepend(shots); }
    shots.append(fig);
  }
}

/* ---------- Play the AGV clip only while it is on screen ---------- */
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  const clip = document.querySelector('video');
  const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) clip.play().catch(() => {}); else clip.pause(); }, { threshold: .4 });
  watch.observe(clip);
}

/* ---------- Live GitHub list ---------- */
{
  const list = document.getElementById('repos'), state = document.getElementById('gh-state');
  const month = iso => new Date(iso).toLocaleDateString('en', { month: 'short', year: 'numeric' });
  const draw = repos => {
    list.replaceChildren(...repos
      .filter(r => !r.fork && !r.archived && !HIDE.includes(r.name))
      .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at))
      .map(r => {
        const li = document.createElement('li'), a = document.createElement('a'), p = document.createElement('p'), i = document.createElement('span');
        a.href = `https://github.com/${GITHUB_USER}/${encodeURIComponent(r.name)}`; a.textContent = r.name;
        p.textContent = r.description || ABOUT[r.name] || '';
        i.className = 'i';
        i.textContent = [r.language, r.stargazers_count ? r.stargazers_count + (r.stargazers_count === 1 ? ' star' : ' stars') : '', 'updated ' + month(r.pushed_at)].filter(Boolean).join(', ');
        li.append(a, p, i); return li;
      }));
  };
  draw(SAVED);
  fetch(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=pushed`)
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(repos => { draw(repos); state.textContent = 'Live from GitHub, newest activity first.'; })
    .catch(() => { state.textContent = 'Saved list from December 2026. GitHub could not be reached for a live one.'; });
}
