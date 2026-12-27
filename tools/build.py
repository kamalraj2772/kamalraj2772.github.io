#!/usr/bin/env python3
"""Builds every page of the site from tools/content.py. Run from anywhere: python3 tools/build.py"""
import hashlib, json, os, sys
from datetime import datetime
from html import escape as esc
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE); os.chdir(ROOT)
from PIL import Image
import illustrations
from content import *
SITE = 'https://kamalraj2772.github.io/'
def fresh(f):  # the stamp changes with the file, so browsers never mix an old file with a new page
    return f + '?v=' + hashlib.sha256(open(f, 'rb').read()).hexdigest()[:8]
REPOS = json.load(open('tools/repos.json'))  # last known details, shown when GitHub can't be reached
def known(r):
    d = REPOS[r]; s = d['stargazers_count']
    return 'On GitHub: ' + ', '.join(x for x in (d['language'], f"{s} star{'' if s == 1 else 's'}" if s else '', 'last updated ' + datetime.strptime(d['pushed_at'], '%Y-%m-%dT%H:%M:%SZ').strftime('%B %Y')) if x)
ARROW = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>'
OUT = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>'

def dims(f): return (1200, 750) if f.endswith('.svg') else Image.open(f).size
def img(f, alt, base='', lazy=True, extra=''):
    w, h = dims(f); return f'<img src="{base}{f}" width="{w}" height="{h}" alt="{esc(alt)}"{" loading=lazy" if lazy else ""}{extra}>'
def brief(t, n=158):
    """whole sentences up to n letters, for search results"""
    o = ''
    for s in t.split('. '):
        s = s.rstrip('.') + '.'
        if o and len(o) + len(s) + 1 > n: break
        o = (o + ' ' + s).strip()
    return o
def nums(l): return '<dl class="nums">' + ''.join(f'<div><dt>{esc(b)}</dt><dd>{esc(a)}</dd></div>' for a, b in l) + '</dl>'

# Browsers send every click to the page background while a page-change animation runs.
# This ends the animation on press and hands the click to whatever is underneath.
KEEP_CLICKS = "<script>(()=>{let v,p;addEventListener('pagereveal',e=>{v=e.viewTransition;p=v&&v.finished.then(()=>{v=null})});addEventListener('pointerdown',()=>{if(v)v.skipTransition();else p=null},true);addEventListener('click',e=>{if(p&&e.target===document.documentElement)p.then(()=>document.elementFromPoint(e.clientX,e.clientY)?.closest('a,button')?.click())},true)})()</script>"

# Browsers jump to a #section only after all scripts have run, so the top of the page would flash first.
# This jumps as soon as the page is read. Going back or reloading keeps the browser's own remembered position.
ARRIVE = "<script>if(location.hash&&performance.getEntriesByType('navigation')[0]?.type==='navigate')document.getElementById(location.hash.slice(1))?.scrollIntoView()</script>"

def page(path, title, desc, body, base='', scripts=(), share='assets/img/share.jpg', ld='', noscript='scan.webp'):
    home = base + 'index.html' if base else ''
    html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="author" content="Kamal Raj M">
<meta name="theme-color" content="#08182b">
<link rel="canonical" href="{SITE}{'' if path == 'index.html' else path}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{SITE}{'' if path == 'index.html' else path}">
<meta property="og:image" content="{SITE}{share}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{base}assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="{base}assets/fonts/sora.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{base}{fresh("css/style.css")}">
{KEEP_CLICKS}
<link rel="expect" href="#contact" blocking="render">
{ld}<noscript><style>.hud,.tip{{display:none}}.live canvas,.hero canvas{{opacity:1;background:url({base}assets/img/{noscript}) center/cover}}</style></noscript>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="name" href="{home or '#home'}">Kamal Raj M</a>
  <nav aria-label="Main"><a href="{home}#experience">Experience</a><a href="{home}#education">Education</a><a href="{home}#projects">Projects</a><a href="{home}#skills">Skills</a><a href="{home}#contact">Contact</a></nav>
  <a class="cv" href="{base}assets/Kamal-Raj-M-Resume.pdf" download>Resume</a>
</header>
<main id="main">
{body}
</main>
<footer class="foot" id="contact">
  <div class="wrap">
    <h2>Let's build something that moves</h2>
    <p class="mail"><a href="mailto:kamalraj.kct@gmail.com">kamalraj.kct@gmail.com</a></p>
    <ul><li><button type="button" data-copy="kamalraj.kct@gmail.com">Copy email</button></li><li><a href="tel:+919566739360">+91 95667 39360</a></li><li><a href="https://www.linkedin.com/in/kamal-raj-m">LinkedIn {OUT}</a></li><li><a href="https://github.com/kamalraj2772">GitHub {OUT}</a></li><li><a href="{base}assets/Kamal-Raj-M-Resume.pdf" download>Resume (PDF)</a></li></ul>
    <p class="end">Kamal Raj M, Coimbatore, India. B.E. Electrical and Electronics Engineering, graduating May 2027.</p>
  </div>
{ARRIVE}</footer>
{''.join(f'<script src="{base}{fresh(f"js/{s}.js")}"></script>' for s in scripts)}
<script src="{base}{fresh("js/main.js")}"></script>
</body>
</html>
'''
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True); open(path, 'w').write(html)

def card(p):
    media = f'<video src="{p["video"]}" poster="{p["cover"]}" width="1120" height="630" muted loop playsinline preload="none" data-auto aria-label="{esc(p["alt"])}"></video>' if p.get('video') else img(p['cover'], p['alt'])
    return f'''<a class="card {p['size']} c-{p['slug']}" href="projects/{p['slug']}.html">
  <div class="media" style="view-transition-name:m-{p['slug']}">{media}</div>
  <div class="say"><div><h3>{esc(p['name'])}</h3><p>{esc(p['line'])}</p></div><p class="stat"><b>{esc(p['stat'][0])}</b> {esc(p['stat'][1])}</p>{ARROW}</div>
</a>'''

def home():
    rows = ''.join(f'''<li><a class="role" href="experience/{e['slug']}.html" data-i="{i}"><span class="thumb">{img(e['cover'], '')}</span><span class="when">{e['when']}</span><span class="what"><strong>{esc(e['role'])}</strong><em>{esc(e['org'])}</em><span>{esc(e['line'])}</span></span>{ARROW}</a></li>''' for i, e in enumerate(EXPERIENCE))
    stage = ''.join(f'<div class="shot{" on" if i == 0 else ""}">{img(e.get("stage", e["cover"]), e["alt"])}</div>' for i, e in enumerate(EXPERIENCE))
    groups = ''.join(f'<div class="grp"><h3>{esc(g)}</h3><div>' + ''.join(f'<button type="button" data-use="{u}" aria-pressed="false">{esc(n)}</button>' for n, u in l) + '</div></div>' for g, l in SKILLS)
    works = PROJECTS + [EXPERIENCE[0]]
    proof = ''.join(f'<a href="{"experience" if w["slug"] == "iqube" else "projects"}/{w["slug"]}.html" data-slug="{w["slug"]}">{img(w["cover"], "")}<span>{esc(w.get("name") or "iQube robots")}</span></a>' for w in works)
    ld = '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@type': 'Person', 'name': 'Kamal Raj M', 'jobTitle': 'Robotics Software Engineer', 'url': SITE, 'image': SITE + 'assets/photos/portrait.webp', 'alumniOf': 'Kumaraguru College of Technology', 'sameAs': ['https://github.com/kamalraj2772', 'https://www.linkedin.com/in/kamal-raj-m'], 'knowsAbout': ['ROS 2', 'Nav2', 'Robotics', 'Embedded systems', 'Computer vision']}) + '</script>\n'
    body = f'''<section class="hero" id="home">
  <canvas id="scan" role="img" aria-label="Live 3D scan of a rover driving across hilly ground toward a tunnel"></canvas>
  <div class="hero-in">
    <div class="who">{img('assets/photos/portrait.webp', 'Kamal Raj M', lazy=False)}<p>Robotics software engineer<br>Coimbatore, India</p></div>
    <h1>Kamal Raj M</h1>
    <p class="lead">I build rovers and guided vehicles that find their own way, from the route planner down to the motor firmware.</p>
    <p class="acts"><a class="btn" href="#projects">See my projects</a><a class="btn line" href="assets/Kamal-Raj-M-Resume.pdf" download>Download resume</a></p>
  </div>
  <dl class="facts4"><div><dt>International Rover Challenge 2026, our first year</dt><dd>13th of 45</dd></div><div><dt>people led as Team Lead</dt><dd>35+</dd></div><div><dt>driven in simulation with no GPS</dt><dd>187 m</dd></div><div><dt>from camera to motor on our Robocon robot</dt><dd>&lt;100 ms</dd></div></dl>
  <p class="tip">Behind this text: my team's QSLAM rover replaying a logged mission. Drag to look around.</p>
</section>

<section class="band" id="experience"><div class="wrap">
  <h2>Experience</h2>
  <div class="exp"><ol>{rows}</ol><div class="stage" aria-hidden="true">{stage}</div></div>
</div></section>

<section class="band edu" id="education"><div class="wrap">
  <h2>Education</h2>
  <div class="edu-g">
    <div class="uni"><p class="when">2023 to May 2027</p><h3>B.E. Electrical and Electronics Engineering</h3><p>Kumaraguru College of Technology, Coimbatore</p><p class="mark">8.11 <span>CGPA</span></p></div>
    <div class="sch"><p class="when">2023</p><h3>Higher Secondary (HSE)</h3><p>Oxford Matriculation Higher Secondary School, Sivaganga</p><p class="mark">88.85%</p></div>
    <div class="sch"><p class="when">2021</p><h3>Secondary (SSLC)</h3><p>Oxford Matriculation Higher Secondary School, Sivaganga</p><p class="mark">100%</p></div>
  </div>
</div></section>

<section class="band" id="projects"><div class="wrap">
  <h2>Projects</h2>
  <div class="work">{''.join(card(p) for p in PROJECTS)}</div>
</div></section>

<section class="band sk" id="skills"><div class="wrap">
  <h2>Skills, and where I used them</h2>
  <div class="sk-g"><svg class="wires" aria-hidden="true"></svg><div class="groups">{groups}<p class="also">{ALSO}</p></div>
  <div class="proof"><p id="proof-say" aria-live="polite">Pick a skill to see the work behind it.</p><div class="tiles">{proof}</div></div></div>
</div></section>

<section class="band" id="awards"><div class="wrap">
  <h2>Awards and recognition</h2>
  <div class="aw">
    <figure class="big">{img('assets/photos/award.webp', 'Kamal Raj M receiving a framed award on stage, with S N Bose Award on the screen')}<figcaption><b>S N Bose Award</b> for Leadership and Technical Excellence, KCT Achievers Award</figcaption></figure>
    <figure>{img('assets/photos/certificate.webp', 'Kamal Raj M holding a Certificate of Recognition')}<figcaption><b>Certificate of Recognition</b> for winning prizes in national and international competitions, 2025-26</figcaption></figure>
    <figure>{img('assets/photos/roscon.webp', 'Four people behind large ROSCon IN letters')}<figcaption><b>ROSCon India 2026</b>, Bengaluru, with the robotics community</figcaption></figure>
  </div>
  <ul class="aw-l"><li><b>All India Rank 13</b> of 45, International Rover Challenge 2026</li><li><b>National Qualifier</b>, DD Robocon 2025</li><li><b>Languages:</b> Tamil, English, basic French and Hindi</li></ul>
</div></section>'''
    page('index.html', 'Kamal Raj M | Robotics software engineer', 'Kamal Raj M builds autonomous rovers and guided vehicles with ROS 2, Nav2, computer vision and embedded firmware. See his experience, projects and results.', body, scripts=('mission-data', 'gl', 'terrain'), ld=ld)

def replay(): return '''<div class="live" id="replay"><canvas id="mission" role="img" aria-label="3D replay of the rover's logged mission"></canvas><span class="pin" data-pin="start">Start</span><span class="pin" data-pin="tunnel">Tunnel</span><span class="pin" data-pin="goal">Goal</span>
  <div class="hud"><dl><div><dt>To goal</dt><dd id="r-goal">119.4 m</dd></div><div><dt>Position error</dt><dd id="r-err">0.00 m</dd></div><div><dt>Driven</dt><dd id="r-dist">0 m</dd></div><div><dt>Mission time</dt><dd id="r-time">0:00</dd></div></dl>
  <div class="ctl"><button id="play" type="button">Pause</button><input id="seek" type="range" min="0" max="1000" value="0" aria-label="Mission position"><button id="top" type="button" aria-pressed="false">From above</button></div></div></div>
  <p class="cap">A real logged run, replayed on the simulator's own terrain. The teal line is where the rover was, and the orange dashes are where it believed it was. The rover and the heights are drawn larger than scale. Drag to look around.</p>'''
def model(): return '''<div class="live" id="cad"><canvas id="agv" role="img" aria-label="Interactive 3D model of the three-wheel vehicle chassis"></canvas>
  <div class="hud"><dl id="wheels"><div><dt>Rear wheel</dt><dd>0.0 rad/s</dd></div><div><dt>Front right</dt><dd>0.0 rad/s</dd></div><div><dt>Front left</dt><dd>0.0 rad/s</dd></div></dl>
  <div class="ctl"><div class="seg" role="group" aria-label="Drive the vehicle"><button type="button" data-v="0.6,0,0">Forward</button><button type="button" data-v="0,0.45,0">Sideways</button><button type="button" data-v="0,0,1">Spin</button><button type="button" data-v="0,0,0" aria-pressed="true">Stop</button></div><label>Take apart <input id="apart" type="range" min="0" max="100" value="0"></label></div></div></div>
  <p class="cap">The frame is the vehicle's own CAD. The wheels and motors are redrawn at the sizes measured from it. Wheel speeds are calculated from the real wheel layout, at the vehicle's configured speed limits. Drag to turn it.</p>'''
def planner(): return '''<div class="live" id="plan"><canvas id="floor" role="img" aria-label="Live demo of a guided vehicle planning routes around racks and people, seen from above"></canvas>
  <div class="hud"><dl><div class="wide-d"><dt>Vehicle</dt><dd id="p-state">Ready</dd></div><div><dt>Speed</dt><dd id="p-speed">0.0 m/s</dd></div><div><dt>Distance left</dt><dd id="p-left">0.0 m</dd></div></dl>
  <div class="ctl"><div class="seg" role="group" aria-label="Send the vehicle to a dock"><button type="button" data-dock="A">Dock A</button><button type="button" data-dock="B">Dock B</button><button type="button" data-dock="C">Dock C</button><button type="button" data-dock="D">Dock D</button></div></div></div></div>
  <p class="cap">Send the vehicle to a dock, or click anywhere on the floor. A planner draws the route, a controller compares the short white paths many times a second, and a separate check in front of the vehicle stops it for people. I use the same three layers in my work here. This demo was written for this website and is not the iQube software.</p>'''

def figs(g, base, lazy=True):
    f = ''
    for src, cap in g:
        w, h = dims(src); f += f'<figure style="--r:{w/h:.3f}"><button type="button" class="zoom" aria-label="Enlarge: {esc(cap)}">{img(src, cap, base, lazy)}</button><figcaption>{esc(cap)}</figcaption></figure>'
    return f
def gallery(g, base, even=False): return f'<section class="sec wide"><h2>{"Simulation pictures" if even else "Photos"}</h2><div class="gal{" even" if even else ""}">{figs(g, base)}</div></section>' if g else ''

def detail(x, kind, nxt):
    b, proj = '../', kind == 'projects'
    facts = [('Role', x['role']), ('When', x['when'])] + ([('For', x['context'])] if proj else [('Where', x['org'])])
    head = f'''<div class="wrap case"><p class="crumb"><a href="../index.html#{'projects' if proj else 'experience'}">{ARROW}All {'projects' if proj else 'experience'}</a></p>
<h1>{esc(x['title'] if proj else x['role'] + ', ' + x['org'])}</h1>
<div class="open"><p class="intro">{x['intro']}</p><dl class="facts">{''.join(f'<div><dt>{a}</dt><dd>{esc(c)}</dd></div>' for a, c in facts)}</dl></div>'''
    if proj:
        head += f'<p class="acts"><a class="btn" href="{GH}{x["repo"]}">View code on GitHub {OUT}</a>' + (f'<a class="btn line" href="{GH}{x["repo2"][0]}">{x["repo2"][1]} {OUT}</a>' if x.get('repo2') else '') + ''.join(f'<a class="btn line" href="{u}">{t} {OUT}</a>' for t, u in x.get('docs', [])) + f'</p><p class="gh" data-repo="{x["repo"]}">{known(x["repo"])}</p>'
    lead = {'replay': replay, 'model': model, 'planner': planner}.get(x.get('lead'))
    head += '</div>'
    media = lead() if lead else f'<div class="gal pair">{figs(x["pair"], b, False)}</div>' if x.get('pair') else f'<div class="gal">{figs([(x["cover"], x["caption"])], b, False)}</div>' if x.get('caption') else f'<div class="shotlead{" ill" if x["cover"].endswith("svg") else ""}">{img(x["cover"], x["alt"], b, lazy=False)}</div>'
    name = f' style="view-transition-name:m-{x["slug"]}"' if proj else ''
    body = head + f'<div class="wrap leadw"{name}>{media}</div><div class="wrap case">'
    if x.get('nums'): body += nums(x['nums'])
    body += ''.join(f'<section class="sec"><h2>{esc(t)}</h2><div>{h}</div></section>' for t, h in x['parts'])
    if x.get('flow'): body += '<section class="sec wide"><h2>How it works</h2><ol class="flow" style="--n:' + str(len(x['flow'])) + '">' + ''.join(f'<li><b>{esc(a)}</b><span>{esc(c)}</span></li>' for a, c in x['flow']) + '</ol></section>'
    if x.get('runs'):
        mx = max(r[2] for r in x['runs']); body += '<section class="sec wide"><h2>Four measured missions</h2><p class="under">Position error when the rover arrived, after driving with no GPS</p><ul class="runs">' + ''.join(f'<li><span>{n}<small>{d}, stopped {g:.2f} m from the goal, {k} recover{"y" if k == 1 else "ies"}</small></span><span class="bar"><i style="--w:{e/mx:.3f}"></i><b>{e:.2f} m</b></span></li>' for n, d, e, g, k in x['runs']) + f'</ul></section><section class="sec"><h2>What these results don\'t show</h2><div><p>{x["limits"]}</p></div></section>'
    if x.get('stack'): body += '<section class="sec"><h2>Built with</h2><ul class="tags">' + ''.join(f'<li>{esc(s)}</li>' for s in x['stack']) + '</ul></section>'
    if x.get('videos'): body += '<section class="sec wide"><h2>Simulation videos</h2><div class="vids">' + ''.join(f'<figure><video src="{b}{v}" poster="{b}{p}" muted loop playsinline controls preload="none" data-auto aria-label="{esc(c)}"></video><figcaption>{esc(c)}</figcaption></figure>' for v, p, c in x['videos']) + '</div></section>'
    body += gallery(x['gallery'], b, x.get('even'))
    body += f'<a class="next" href="{nxt["slug"]}.html"><span>Next {"project" if proj else "role"}</span><strong>{esc(nxt["name"] if proj else nxt["role"] + ", " + nxt["org"])}</strong>{ARROW}</a></div>'
    sc = {'replay': ('mission-data', 'gl', 'terrain'), 'model': ('gl', 'model'), 'planner': ('planner',)}.get(x.get('lead'), ())
    page(f'{kind}/{x["slug"]}.html', (x['name'] if proj else x['role'] + ', ' + x['org']) + ' | Kamal Raj M', brief(x['line'] + ' ' + x['intro']), body, b, sc, x['cover'] if x['cover'].endswith('webp') else 'assets/img/share.jpg', noscript={'replay': 'qslam-map.webp', 'model': 'agv.webp', 'planner': 'iqube.svg'}.get(x.get('lead'), 'scan.webp'))

illustrations.write('assets/img'); home()
for kind, items in (('projects', PROJECTS), ('experience', EXPERIENCE)):
    for i, x in enumerate(items): detail(x, kind, items[(i + 1) % len(items)])
page('404.html', 'Page not found | Kamal Raj M', 'This page does not exist.', '<div class="wrap case lost"><h1>Off the map</h1><p class="intro">There is no page at this address.</p><p class="acts"><a class="btn" href="/index.html">Back to the portfolio</a></p></div>', '/')
urls = [''] + [f'projects/{p["slug"]}.html' for p in PROJECTS] + [f'experience/{e["slug"]}.html' for e in EXPERIENCE]
open('sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{SITE}{u}</loc></url>\n' for u in urls) + '</urlset>\n')
open('robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n')
print('built', len(urls) + 1, 'pages')
