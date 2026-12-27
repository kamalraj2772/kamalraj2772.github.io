"""Draws the cover illustrations for work that has no photos. Run by build.py."""
import math, os, random, re
T, W, O, M = '#4fe0c0', '#e8f0fc', '#ff7a45', '#5f83b3'
HEAD = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#143259"/><stop offset="1" stop-color="#0b1e38"/></linearGradient></defs>
<style>text{font-family:Sora,"Segoe UI",sans-serif;font-weight:600}@media(prefers-reduced-motion:reduce){*{animation:none!important}}%s</style><rect width="1200" height="750" fill="url(#g)"/>'''
def grid(): return '<g fill="#5f83b3" opacity=".35">' + ''.join(f'<circle cx="{x}" cy="{y}" r="1.6"/>' for x in range(30, 1200, 50) for y in range(25, 750, 50)) + '</g>'

def sign():
    pts = [(430,640),(345,590),(270,520),(205,462),(140,412),(372,425),(360,320),(354,235),(350,158),(438,412),(450,330),(440,392),(428,452),(496,428),(510,352),(500,410),(486,462),(548,462),(564,398),(552,446),(536,488)]
    links = [(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(17,18),(18,19),(19,20),(0,17)]
    palm = 'M430 640L345 590L270 520L372 425L438 412L496 428L548 462Z'
    s = HEAD % '.p{animation:p 2.4s infinite}@keyframes p{50%{r:12}}.c{animation:c 1s steps(1) infinite}@keyframes c{50%{opacity:0}}' + grid()
    s += f'<path d="{palm}" fill="{T}" opacity=".12"/>' + ''.join(f'<line x1="{pts[a][0]}" y1="{pts[a][1]}" x2="{pts[b][0]}" y2="{pts[b][1]}" stroke="{W}" stroke-width="7" stroke-linecap="round" opacity=".85"/>' for a, b in links)
    s += ''.join(f'<circle class="p" style="animation-delay:{i*.09:.2f}s" cx="{x}" cy="{y}" r="9" fill="{T}"/>' for i, (x, y) in enumerate(pts))
    for x, y, a, b in [(92,112,1,1),(612,112,-1,1),(92,690,1,-1),(612,690,-1,-1)]: s += f'<path d="M{x+a*56} {y}H{x}V{y+b*56}" fill="none" stroke="{O}" stroke-width="6"/>'
    s += f'<text x="760" y="430" font-size="330" fill="{W}">L</text><text x="768" y="560" font-size="58" fill="{T}">HEL<tspan class="c">_</tspan></text>'
    return s + '</svg>'

def intruder():
    def face(cx, col, name):
        q = [(-34,-20),(34,-20),(0,14),(-26,48),(26,48),(-62,-6),(62,-6),(0,92)]
        r = f'<path d="M{cx-150} 640c0-120 60-168 150-168s150 48 150 168z" fill="{M}" opacity=".5"/><ellipse cx="{cx}" cy="330" rx="86" ry="112" fill="{M}" opacity=".85"/>'
        r += ''.join(f'<line x1="{cx+q[a][0]}" y1="{330+q[a][1]}" x2="{cx+q[b][0]}" y2="{330+q[b][1]}" stroke="{W}" stroke-width="2" opacity=".6"/>' for a, b in [(0,1),(0,2),(1,2),(2,3),(2,4),(3,4),(0,5),(1,6),(3,7),(4,7),(5,3),(6,4)])
        r += ''.join(f'<circle cx="{cx+x}" cy="{330+y}" r="6" fill="{W}"/>' for x, y in q)
        return r + f'<rect x="{cx-122}" y="190" width="244" height="276" fill="none" stroke="{col}" stroke-width="7"/><rect x="{cx-122}" y="134" width="{len(name)*21+36}" height="52" fill="{col}"/><text x="{cx-104}" y="171" font-size="30" fill="#08182b">{name}</text>'
    s = HEAD % '.b{animation:b 3s infinite}@keyframes b{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}' + grid() + face(230, T, 'Roommate') + face(570, O, 'Unknown')
    s += f'<g class="b"><rect x="800" y="150" width="310" height="450" rx="38" fill="#08182b" stroke="{M}" stroke-width="5"/><rect x="826" y="206" width="258" height="236" rx="16" fill="#143259"/><ellipse cx="955" cy="300" rx="42" ry="54" fill="{M}"/><path d="M885 442c0-60 30-82 70-82s70 22 70 82z" fill="{M}"/><rect x="826" y="462" width="258" height="96" rx="16" fill="{O}"/><text x="846" y="504" font-size="25" fill="#08182b">Unknown person</text><text x="846" y="538" font-size="25" fill="#08182b">detected!</text></g>'
    return s + '</svg>'

def voice():
    random.seed(4); s = HEAD % '.w{transform-origin:0 375px;animation:w 1.3s ease-in-out infinite alternate}@keyframes w{to{transform:scaleY(.35)}}.s{transform-origin:950px 470px;animation:s 4s ease-in-out infinite}@keyframes s{0%,15%{transform:rotate(45deg)}45%,85%{transform:rotate(0)}100%{transform:rotate(45deg)}}' + grid()
    for i in range(30):
        h = 30 + 240 * math.exp(-((i - 14) / 8) ** 2) * (.35 + .65 * random.random()); s += f'<rect class="w" style="animation-delay:{-random.random()*1.3:.2f}s" x="{70+i*17}" y="{375-h/2:.0f}" width="9" height="{h:.0f}" rx="4.5" fill="{T}"/>'
    s += f'<path d="M600 375h70m-16-14l16 14l-16 14" fill="none" stroke="{W}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
    for a in range(0, 181, 5):
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a)); r = 178 if a % 45 else 160; s += f'<line x1="{950+200*c:.1f}" y1="{470-200*n:.1f}" x2="{950+r*c:.1f}" y2="{470-r*n:.1f}" stroke="{W}" stroke-width="{4 if a % 45 else 7}" opacity="{.5 if a % 45 else 1}"/>'
    s += f'<g class="s"><path d="M935 484L{950+140*.7071:.0f} {470-140*.7071:.0f}L964 456z" fill="{O}" stroke="{O}" stroke-width="16" stroke-linejoin="round"/></g><circle cx="950" cy="470" r="30" fill="{W}"/><text x="950" y="600" font-size="62" fill="{W}" text-anchor="middle">45°</text>'
    return s + '</svg>'

def agv():
    s = HEAD % '.d{stroke-dasharray:14 12;animation:d 1.4s linear infinite}@keyframes d{to{stroke-dashoffset:-26}}.f{animation:f 2.2s infinite}@keyframes f{50%{opacity:.25}}' + grid()
    for x, y, w, h in [(420,80,170,190),(700,400,210,170),(330,520,150,150),(930,130,120,150)]:
        for g, a in [(58,.10),(36,.16),(16,.26)]: s += f'<rect x="{x-g}" y="{y-g}" width="{w+2*g}" height="{h+2*g}" rx="{g}" fill="{M}" opacity="{a}"/>'
        s += f'<path d="M{x} {y+h}h{w}l22 -22v-{h}h-{w}l-22 22z" fill="#274b7a"/><rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{M}"/>'
    s += f'<path class="d" d="M190 400C330 400 420 400 520 380S640 300 720 290S960 340 1010 400S1060 560 1080 620" fill="none" stroke="{T}" stroke-width="9" stroke-linecap="round"/>'
    for k in range(-4, 5): s += f'<path class="f" style="animation-delay:{abs(k)*.12:.2f}s" d="M245 400q90 0 180 {k*26}" fill="none" stroke="{T if k == 0 else W}" stroke-width="{6 if k == 0 else 3}" opacity="{1 if k == 0 else .55}"/>'
    s += f'<g transform="translate(190 400)"><rect x="-62" y="-44" width="124" height="88" rx="14" fill="{O}"/><rect x="-46" y="-58" width="34" height="16" rx="5" fill="{W}"/><rect x="-46" y="42" width="34" height="16" rx="5" fill="{W}"/><rect x="14" y="-58" width="34" height="16" rx="5" fill="{W}"/><rect x="14" y="42" width="34" height="16" rx="5" fill="{W}"/><circle cx="26" r="15" fill="#08182b"/></g><circle cx="1080" cy="640" r="22" fill="none" stroke="{W}" stroke-width="7"/><circle cx="1080" cy="640" r="7" fill="{W}"/>'
    return s + '</svg>'

def font(text):
    """A few-letter copy of the site font. Without fontTools the drawings fall back to a system font."""
    try:
        import base64, io
        from fontTools import subset
        from fontTools.ttLib import TTFont
        from fontTools.varLib import instancer
    except ImportError: return ''
    f = instancer.instantiateVariableFont(TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/fonts/sora.woff2')), {'wght': 600})
    s = subset.Subsetter(subset.Options(layout_features=['kern'], notdef_outline=False, name_IDs=[])); s.populate(text=text); s.subset(f); f.flavor = 'woff2'; b = io.BytesIO(); f.save(b)
    return '@font-face{font-family:Sora;font-weight:600;src:url(data:font/woff2;base64,' + base64.b64encode(b.getvalue()).decode() + ')}'
def write(out):
    for n, f in (('signsense', sign), ('homies', intruder), ('voice', voice), ('iqube', agv)):
        s = f(); t = ''.join(re.findall(r'>([^<>]+)<', s[s.index('</style>'):])); open(os.path.join(out, f'{n}.svg'), 'w').write(s.replace('<style>', '<style>' + (font(t) if t.strip() else ''), 1))
