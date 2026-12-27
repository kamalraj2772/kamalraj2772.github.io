'use strict';
/* The QSLAM mission as a LiDAR-style scan.
   terrain.bin is the simulator's own elevation file; MISSION is the rover's logged run. Heights are drawn at twice real scale. */
async function Terrain(cv, opt = {}) {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return null;
  const base = opt.base || '';
  const [bin, S] = await Promise.all([fetch(base + 'assets/data/terrain.bin').then(r => r.arrayBuffer()), fetch(base + 'assets/data/scene.json').then(r => r.json())]);
  const H = new Uint16Array(bin), N = S.n, half = S.size / 2, ZX = 2;
  const height = (x, y) => { // bilinear, first row is north
    const u = Math.max(0, Math.min(N - 1.001, (x + half) / S.size * (N - 1))), v = Math.max(0, Math.min(N - 1.001, (half - y) / S.size * (N - 1)));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
    return S.lo + (S.hi - S.lo) * ((H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b) / 65535;
  };
  /* points: x, y, z, kind (0 ground, 1 object, 2 goal) */
  const P = [], put = (x, y, z, k) => P.push(x, y, z * ZX, k), rnd = Math.random;
  const G = matchMedia('(max-width:700px)').matches ? 250 : 400;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = ((i + rnd()) / G - .5) * S.size * .998, y = ((j + rnd()) / G - .5) * S.size * .998; put(x, y, height(x, y), 0); }
  for (const [x, y, z, h, r] of S.trees) {
    for (let i = 0; i < 26; i++) put(x + (rnd() - .5) * .3, y + (rnd() - .5) * .3, z + rnd() * h, 1);
    for (let i = 0; i < 170; i++) { const a = rnd() * 6.283, c = rnd() * 2 - 1, q = Math.sqrt(1 - c * c); put(x + r * q * Math.cos(a), y + r * q * Math.sin(a), z + h + r * .5 * c, 1); }
  }
  for (const [, x, y, z, r] of S.obs) for (let i = 0; i < 80; i++) { const a = rnd() * 6.283; put(x + Math.cos(a) * Math.max(r, .4), y + Math.sin(a) * Math.max(r, .4), z - .4 + rnd() * .9, 1); }
  for (const [x, y, z] of S.people) for (let i = 0; i < 90; i++) { const a = rnd() * 6.283; put(x + Math.cos(a) * .25, y + Math.sin(a) * .25, z + rnd() * 1.75, 1); }
  for (const [x, y, z, r] of S.rocks) for (let i = 0; i < 22; i++) { const a = rnd() * 6.283; put(x + Math.cos(a) * r, y + Math.sin(a) * r, z + rnd() * r, 1); }
  for (let i = 0; i < 2600; i++) put(S.berm.x0 + rnd() * (S.berm.x1 - S.berm.x0), S.tunnel.y + (rnd() * 2 - 1) * (S.tunnel.half_width + S.tunnel.edge), S.tunnel.roof_z0 + (rnd() < .5 ? 0 : S.tunnel.roof_z1 - S.tunnel.roof_z0), 1);
  const goal = [56, 34]; for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, t = i < 200; put(goal[0] + Math.cos(a) * (t ? 1.8 : .12), goal[1] + Math.sin(a) * (t ? 1.8 : .12), height(...goal) + (t ? .1 : rnd() * 5), 2); }

  /* route ribbons: true path and the rover's own estimate, smoothed over about a metre so reversing doesn't tie knots */
  const M = MISSION, L = M.length - 1, keep = [0];
  for (let i = 1; i < L; i++) { const a = M[keep[keep.length - 1]]; if (Math.hypot(M[i][1] - a[1], M[i][2] - a[2]) > .45) keep.push(i); } keep.push(L);
  const ribbon = (ix, iy, w, up) => {
    const c = keep.map((_, j) => { let x = 0, y = 0, s = 0; for (let d = -8; d <= 8; d++) { const q = M[keep[Math.max(0, Math.min(keep.length - 1, j + d))]], g = Math.exp(-d * d / 16); x += q[ix] * g; y += q[iy] * g; s += g; } return [x / s, y / s]; }), o = []; let px = 0, py = 0;
    c.forEach(([x, y], j) => { const a = c[Math.max(0, j - 1)], b = c[Math.min(c.length - 1, j + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1, z = height(x, y) * ZX + up, t = keep[j] / L; dx *= w / l; dy *= w / l; if (dx * px + dy * py < 0) { dx = -dx; dy = -dy; } px = dx; py = dy; o.push(x - dy, y + dx, z, t, x + dy, y - dx, z, t); });
    return new Float32Array(o);
  };
  const buf = (data, n) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, n * 4, 0); if (n > 4) { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, n * 4, 16); } return { v, n: data.length / n }; };
  const pts = buf(new Float32Array(P), 4), truth = buf(ribbon(1, 2, .95, .25), 4), est = buf(ribbon(4, 5, .42, .42), 4);

  /* rover, in metres: 0.70 m body, wheels of 0.15 m radius on a 0.80 x 0.70 m footprint, sensor mast */
  const B = GL.solid(), up = [0, 0, 1], across = [0, 1, 0], disc = (h, r) => [[-h, 0], [-h, r], [h, r], [h, 0]];
  for (const x of [-.4, .4]) for (const y of [-.35, .35]) { B.spin([x, y, .15], across, [[-.05, 0], [-.05, .135], [-.035, .15], [.035, .15], [.05, .135], [.05, 0]], 22, 3); B.spin([x, y, .15], across, disc(.056, .075), 16, 1); }
  for (const y of [-.265, .265]) B.box(0, y, .17, .42, .018, .024, 1);
  B.box(0, 0, .29, .35, .22, .095, 0); B.box(0, 0, .392, .33, .2, .01, 4); B.box(.352, 0, .3, .006, .15, .035, 4);
  B.spin([-.04, 0, .58], up, disc(.19, .02), 12, 1); B.spin([-.04, 0, .8], up, [[-.045, 0], [-.045, .066], [.03, .066], [.045, .05], [.045, 0]], 22, 2);
  B.box(.27, 0, .43, .014, .014, .03, 1); B.box(.28, 0, .475, .024, .1, .02, 1);
  const rover = buf(new Float32Array(B.d), 8);
  /* tilt the rover to the real slope under it */
  const pose = (x, y, yaw, s) => {
    const c = Math.cos(yaw), n = Math.sin(yaw), g = (a, b) => (height(x + a, y + b) - height(x - a, y - b)) / 2, F = [c, n, g(c, n)], Q = [-n, c, g(-n, c)];
    let U = [F[1] * Q[2] - F[2] * Q[1], F[2] * Q[0] - F[0] * Q[2], F[0] * Q[1] - F[1] * Q[0]]; const lf = Math.hypot(...F), lu = Math.hypot(...U), f = F.map(v => v / lf); U = U.map(v => v / lu);
    const l = [U[1] * f[2] - U[2] * f[1], U[2] * f[0] - U[0] * f[2], U[0] * f[1] - U[1] * f[0]];
    return new Float32Array([...f.map(v => v * s), 0, ...l.map(v => v * s), 0, ...U.map(v => v * s), 0, x, y, height(x, y) * ZX, 1]);
  };

  const pp = GL.program(gl, `layout(location=0) in vec4 a; uniform mat4 V; uniform vec2 R,Z; uniform float T,S,D,U; out vec4 c;
    void main(){ gl_Position=V*vec4(a.xyz,1.); float w=gl_Position.w,d=distance(a.xy,R),h=clamp((a.z-Z.x)/(Z.y-Z.x),0.,1.);
      float ring=fract(T*.2)*78., g=exp(-pow((d-ring)/1.6,2.))*(1.-ring/78.), near=exp(-d/30.);
      vec3 low=vec3(.17,.36,.60), top=vec3(.33,.92,.78); vec3 k=mix(low,top,smoothstep(.18,.85,h));
      float lv=abs(fract(a.z)-.5), line=a.w<.5?smoothstep(.40,.47,lv)*mix(.25,1.,U):0.; /* contour every half metre of real height */
      if(a.w>.5) k=vec3(.55,.86,.92); if(a.w>1.5) k=vec3(1.);
      float al=(mix(.30+.55*near,.42,U)+g*.9*(1.-U)+line*mix(.35,.75,U))*(1.-smoothstep(D*1.15,D*4.4,w)); if(a.w>1.5) al=.95;
      c=vec4(mix(k,vec3(.75,1.,.95),max(g*.7*(1.-U),line*.35)),al); gl_PointSize=clamp(S*pow(D/34.,.75)/w*(a.w>1.5?1.5:1.)*(1.+g*.8),1.,9.); }`,
    `in vec4 c; out vec4 o; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; o=vec4(c.rgb,c.a*smoothstep(.5,.25,r)); }`);
  const pl = GL.program(gl, `layout(location=0) in vec4 a; uniform mat4 V; out float t,e; void main(){ gl_Position=V*vec4(a.xyz,1.); t=a.w; e=(gl_VertexID&1)==0?-1.:1.; }`,
    `in float t,e; uniform float Q; uniform vec4 A,D; uniform float K; out vec4 o; void main(){ vec4 c=t<=Q?A:D; if(K>0.&&fract(t*K)>.55) discard; float q=abs(e); c.a*=max(smoothstep(.34,.24,q),(1.-q)*(1.-q)*.42); if(c.a<.01) discard; o=c; }`);
  const pm = GL.program(gl, `layout(location=0) in vec4 a; layout(location=1) in vec4 n; uniform mat4 V,W; out vec3 q; out float t; void main(){ gl_Position=V*W*vec4(a.xyz,1.); q=mat3(W)*n.xyz; t=a.w; }`,
    `in vec3 q; in float t; out vec4 o; void main(){ vec3 n=normalize(q); float l=.34+.6*max(0.,dot(n,normalize(vec3(-.4,-.5,.8))))+.3*max(0.,dot(n,normalize(vec3(.7,.3,.4)))); vec3 c=t<.5?vec3(1.,.48,.27):t<1.5?vec3(.80,.87,.96):t<2.5?vec3(.31,.88,.75):t<3.5?vec3(.30,.38,.50):vec3(.13,.2,.32); o=vec4(c*l,1.); }`);

  const view = { yaw: opt.yaw ?? -2.5, pitch: opt.pitch ?? .34, min: .1, max: 1.5, held: 0 };
  const api = { pos: opt.at ?? 0, playing: opt.at == null, seconds: opt.seconds || 70, loop: !!opt.loop, top: false, onframe: opt.onframe || (() => {}), row: null };
  let time = 6, cam = null, blend = 0, seen = null;
  const lerp = (a, b, t) => a + (b - a) * t;
  gl.enable(gl.BLEND);
  const draw = dt => {
    time += dt; if (api.playing && dt) { api.pos += dt / api.seconds; if (api.pos >= 1) { api.pos = api.loop ? 0 : 1; api.playing = api.loop; cam = api.loop ? null : cam; } }
    const f = api.pos * L, i = Math.min(L - 1, f | 0), k = f - i, a = M[i], b = M[i + 1];
    let dy = b[3] - a[3]; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k), yaw = a[3] + dy * k, z = height(x, y) * ZX;
    api.row = [lerp(a[0], b[0], k), x, y, yaw, lerp(a[4], b[4], k), lerp(a[5], b[5], k)];
    const e = dt ? Math.min(1, dt * 1.6) : 1; cam = opt.fix ? [...opt.fix, 0] : cam ? [lerp(cam[0], x, e), lerp(cam[1], y, e), lerp(cam[2], z, e)] : [x, y, z];
    if (view.held > 0) view.held -= dt; else if (!api.top) view.yaw += dt * .035;
    blend = dt ? lerp(blend, api.top ? 1 : 0, Math.min(1, dt * 2.6)) : api.top ? 1 : 0;
    const asp = cv.width / cv.height, tall = asp < 1 ? 1.25 : 1, pitch = lerp(view.pitch, 1.52, blend), yw = lerp(view.yaw, -Math.PI / 2, blend), dist = lerp((opt.dist || 40) * tall, 118 / Math.min(1, asp / 1.75), blend);
    const c = [lerp(cam[0], 0, blend), lerp(cam[1], 18, blend), lerp(cam[2] + (opt.lift ?? 3), 0, blend)];
    const eye = [c[0] + Math.cos(yw) * Math.cos(pitch) * dist, c[1] + Math.sin(yw) * Math.cos(pitch) * dist, c[2] + Math.sin(pitch) * dist];
    const off = (asp > 1.1 ? opt.shift : opt.tall) || [0, 0];
    const V = seen = GL.mul(GL.persp(.8, asp, .5, 400, off[0] * (1 - blend), off[1] * (1 - blend)), GL.look(eye, c));
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pm.p); gl.uniformMatrix4fv(pm.u.V, false, V); gl.uniformMatrix4fv(pm.u.W, false, pose(x, y, yaw, lerp(4.6, 9, blend))); gl.bindVertexArray(rover.v); gl.drawArrays(gl.TRIANGLES, 0, rover.n);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
    gl.useProgram(pp.p); gl.uniformMatrix4fv(pp.u.V, false, V); gl.uniform2f(pp.u.R, x, y); gl.uniform2f(pp.u.Z, S.lo * ZX, S.hi * ZX); gl.uniform1f(pp.u.T, time); gl.uniform1f(pp.u.D, dist); gl.uniform1f(pp.u.U, opt.fix ? 1 : blend); gl.uniform1f(pp.u.S, cv.height * .115 * (400 / G) ** .5); gl.bindVertexArray(pts.v); gl.drawArrays(gl.POINTS, 0, pts.n);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pl.p); gl.uniformMatrix4fv(pl.u.V, false, V); gl.uniform1f(pl.u.Q, api.pos);
    gl.uniform4f(pl.u.A, .31, .95, .8, .95); gl.uniform4f(pl.u.D, .7, .85, 1, .2); gl.uniform1f(pl.u.K, 0); gl.bindVertexArray(truth.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, truth.n);
    if (opt.estimate) { gl.uniform4f(pl.u.A, 1, .48, .27, 1); gl.uniform4f(pl.u.D, 0, 0, 0, 0); gl.uniform1f(pl.u.K, 110); gl.bindVertexArray(est.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, est.n); }
    gl.depthMask(true); api.onframe(api);
  };
  api.draw = () => draw(0);
  /* where a ground point lands on the canvas, in CSS pixels, or null when it is behind the viewer */
  api.screen = (x, y, h = 0) => { const V = seen, z = (height(x, y) + h) * ZX, w = V[3] * x + V[7] * y + V[11] * z + V[15]; return w > .5 ? [((V[0] * x + V[4] * y + V[8] * z + V[12]) / w + 1) / 2 * cv.clientWidth, (1 - (V[1] * x + V[5] * y + V[9] * z + V[13]) / w) / 2 * cv.clientHeight] : null; };
  api.places = { start: [MISSION[0][1], MISSION[0][2]], tunnel: [(S.berm.x0 + S.berm.x1) / 2, S.tunnel.y], goal };
  GL.stage(cv, draw, view); draw(0); cv.classList.add('ready');
  return api;
}
