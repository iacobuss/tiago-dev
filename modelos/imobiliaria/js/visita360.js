/* Visita ao Apartamento 181 em fotos 360°.
   Cada ponto é uma foto equirretangular renderizada no Blender (Cycles), com luz calculada.
   Andar = ir de um ponto a outro: a câmera avança em linha reta enquanto uma foto se funde na outra.
   Coordenadas em metros, no mesmo sistema da cena do Blender (x para a direita, y para o fundo, z para cima). */

const $ = s => document.querySelector(s);
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OLHO = 1.55;

const PONTOS = {
  hall:    { n: 'Hall de entrada',  p: [0.5, 5.3], olha: -0.55 },
  living:  { n: 'Living',           p: [4.9, 3.7], olha: -0.95, t: 0 },
  vista:   { n: 'Vista do 18º',     p: [7.0, 1.6], olha: -1.2 },
  cozinha: { n: 'Cozinha e jantar', p: [4.6, 6.0], olha: 2.6, t: 1 },
  varanda: { n: 'Varanda',          p: [6.0, -1.3], olha: -0.5, t: 4 }
};
const ORDEM = ['hall', 'living', 'cozinha', 'vista', 'varanda'];
/* nomes usados pela lista de ambientes do painel */
const APELIDO = { living: 'living', cozinha: 'cozinha', varanda: 'varanda', hall: 'hall', vista: 'vista' };

const palco = $('#palco');
const cv = document.createElement('canvas');
cv.setAttribute('aria-hidden', 'true');
palco.prepend(cv);
const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });

/* ---------- sombreador: um quadro que cobre a tela; cada pixel vira um raio ---------- */
const VS = `attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;
const FS = `precision highp float;varying vec2 v;
uniform sampler2D uA,uB;uniform vec3 uPA,uPB,uC,uF,uR,uU;uniform float uTan,uAsp,uMix,uRaio;
const float PI=3.14159265;
vec4 amostra(sampler2D t,vec3 centro,vec3 d){
  /* o raio sai da câmera e bate numa esfera de "raio de sala" em volta do ponto da foto: dá a sensação de profundidade ao andar */
  vec3 o=uC-centro;float b=dot(o,d);float c=dot(o,o)-uRaio*uRaio;float h=max(b*b-c,0.);
  vec3 q=normalize(o+(-b+sqrt(h))*d);
  vec2 uv=vec2(.5-atan(q.y,q.x)/(2.*PI),.5+asin(clamp(q.z,-1.,1.))/PI);
  return texture2D(t,uv);}
void main(){vec3 d=normalize(uF+v.x*uTan*uAsp*uR+v.y*uTan*uU);
  vec4 a=amostra(uA,uPA,d);vec4 b=uMix>0.001?amostra(uB,uPB,d):a;gl_FragColor=mix(a,b,uMix);}`;

function prog() {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(p); gl.useProgram(p);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = {}; ['uA', 'uB', 'uPA', 'uPB', 'uC', 'uF', 'uR', 'uU', 'uTan', 'uAsp', 'uMix', 'uRaio'].forEach(k => u[k] = gl.getUniformLocation(p, k));
  gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1f(u.uRaio, 3.2);
  return u;
}
const U = gl ? prog() : null;

/* ---------- fotos: carrega sob demanda, sem mipmap (evita a costura do 360°) ---------- */
const MAXT = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
const tex = {}, carregando = {};
function foto(k) {
  if (tex[k]) return Promise.resolve(tex[k]);
  if (carregando[k]) return carregando[k];
  return carregando[k] = new Promise(ok => {
    const im = new Image(); im.decoding = 'async';
    im.src = `360/${k}.jpg`;
    im.onload = async () => {
      try { await im.decode(); } catch (e) {}
      let src = im;
      if (im.naturalWidth > MAXT) { const c = document.createElement('canvas'); c.width = MAXT; c.height = MAXT / 2; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c; }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tex[k] = t; ok(t); sujo = true;
    };
  });
}

/* ---------- estado ---------- */
const est = {
  ponto: 'living', de: null, pos: [...PONTOS.living.p, OLHO],
  yaw: PONTOS.living.olha, pitch: -0.16, alvoYaw: PONTOS.living.olha, alvoPitch: -0.16,
  fov: 70, alvoFov: 70, mix: 0, anim: null, imersivo: false
};
let sujo = true;

/* campo de visão vertical: na tela em pé, o horizontal manda, mas com teto de 96° para não esticar o teto e o chão */
function fovV(asp) { const v = asp < 1 ? 2 * Math.atan(Math.tan(est.fov * Math.PI / 360) / asp) : est.fov * Math.PI / 180; return Math.min(v, 96 * Math.PI / 180); }
function base() {
  const cy = Math.cos(est.yaw), sy = Math.sin(est.yaw), cp = Math.cos(est.pitch), sp = Math.sin(est.pitch);
  const f = [cp * cy, cp * sy, sp], r = [sy, -cy, 0];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { f, r, u };
}
function tamanho() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = palco.clientWidth, h = palco.clientHeight;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  gl.viewport(0, 0, cv.width, cv.height); sujo = true;
}
function desenha() {
  const P = PONTOS[est.ponto], D = est.de ? PONTOS[est.de] : null;
  const ta = tex[D ? est.de : est.ponto]; if (!ta) return;
  const tb = D ? tex[est.ponto] : ta;
  const { f, r, u } = base();
  const asp = cv.width / cv.height;
  const fv = fovV(asp);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb || ta);
  const pa = D ? D.p : P.p;
  gl.uniform3f(U.uPA, pa[0], pa[1], OLHO); gl.uniform3f(U.uPB, P.p[0], P.p[1], OLHO);
  gl.uniform3f(U.uC, ...est.pos); gl.uniform3f(U.uF, ...f); gl.uniform3f(U.uR, ...r); gl.uniform3f(U.uU, ...u);
  gl.uniform1f(U.uTan, Math.tan(fv / 2)); gl.uniform1f(U.uAsp, asp); gl.uniform1f(U.uMix, D ? est.mix : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  marcadores(f, r, u, Math.tan(fv / 2), asp);
}

/* ---------- marcadores no chão (só na visita em tela cheia) ---------- */
const camada = document.createElement('div');
camada.className = 'v3-marcas';
palco.querySelector('.t3-ui').prepend(camada);
const marca = {};
ORDEM.forEach(k => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'v3-marca';
  b.innerHTML = `<i aria-hidden="true"></i><span>${PONTOS[k].n}</span>`;
  b.setAttribute('aria-label', 'Ir para ' + PONTOS[k].n);
  b.onclick = e => { e.stopPropagation(); andar(k); };
  camada.appendChild(b); marca[k] = b;
});
function marcadores(f, r, u, tan, asp) {
  const w = palco.clientWidth, h = palco.clientHeight;
  ORDEM.forEach(k => {
    const b = marca[k];
    if (!est.imersivo || est.anim || k === est.ponto) { b.style.visibility = 'hidden'; return; }
    const p = PONTOS[k].p, v = [p[0] - est.pos[0], p[1] - est.pos[1], 0.02 - est.pos[2]];
    const z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
    if (z < 0.3) { b.style.visibility = 'hidden'; return; }
    const x = (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (z * tan * asp), y = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * tan);
    if (Math.abs(x) > 1.1 || Math.abs(y) > 1.1) { b.style.visibility = 'hidden'; return; }
    const dist = Math.hypot(v[0], v[1]), esc = Math.max(0.45, Math.min(1.1, 3 / dist));
    b.style.visibility = 'visible';
    b.style.transform = `translate(${((x + 1) / 2 * w).toFixed(1)}px,${((1 - y) / 2 * h).toFixed(1)}px) translate(-50%,-50%)`;
    b.style.setProperty('--e', esc.toFixed(3));
  });
}

/* ---------- andar de um ponto a outro ---------- */
const suave = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function difAng(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
async function andar(k, rapido) {
  if (k === est.ponto || est.anim || !PONTOS[k]) return;
  await foto(k);
  const de = est.ponto, A = PONTOS[de].p, B = PONTOS[k].p;
  const rumo = Math.atan2(B[1] - A[1], B[0] - A[0]);
  const y0 = est.yaw, giro = difAng(y0, rumo), dur = reduz || rapido ? 380 : 1150 + Math.hypot(B[0] - A[0], B[1] - A[1]) * 60;
  est.de = de; est.ponto = k; est.mix = 0;
  est.anim = {
    t0: performance.now(), dur,
    f(t) {
      const m = reduz || rapido ? 0 : suave(Math.min(1, t / .45));
      est.yaw = est.alvoYaw = y0 + giro * m * .85;
      const s = reduz || rapido ? 1 : suave(t);
      est.pos = [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, OLHO];
      est.mix = reduz || rapido ? t : Math.min(1, Math.max(0, (t - .2) / .6));
      est.pitch += (-0.16 - est.pitch) * .08;
    },
    fim() { est.de = null; est.mix = 0; est.pos = [...B, OLHO]; est.alvoPitch = est.pitch; ui(); vizinhos(k); }
  };
  ui();
}
function vizinhos(k) { ORDEM.forEach(o => { if (o !== k) foto(o); }); }

/* ---------- interface: nome do ambiente, botões, mini planta ---------- */
const elSala = $('#t3-sala'), elSalas = $('#t3-salas'), elFoto = $('#t3-foto'), elMapa = $('#t3-mapa'), elDica = $('#t3-dica');
elSalas.innerHTML = '';
ORDEM.forEach(k => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = PONTOS[k].n; b.dataset.k = k;
  b.onclick = () => andar(k); elSalas.appendChild(b);
});
/* pílula que desliza até o ambiente atual */
const pil = document.createElement('span'); pil.className = 't3-pil'; pil.setAttribute('aria-hidden', 'true'); elSalas.prepend(pil);
function pilula() {
  const b = elSalas.querySelector('button.on'); if (!b) return;
  pil.style.width = b.offsetWidth + 'px'; pil.style.setProperty('--px', b.offsetLeft + 'px');
  const alvo = b.offsetLeft - (elSalas.clientWidth - b.offsetWidth) / 2;
  elSalas.scrollTo({ left: Math.max(0, alvo), behavior: reduz ? 'auto' : 'smooth' });
}
addEventListener('resize', () => requestAnimationFrame(pilula));
/* planta simples do apartamento (metros; y do Blender cresce para o fundo, no SVG para baixo) */
const X0 = -0.8, Y1 = 8.1, Y0 = -2.7, X1 = 9.6;
const sx = x => (x - X0).toFixed(2), sy = y => (Y1 - y).toFixed(2);
elMapa.setAttribute('viewBox', `0 0 ${(X1 - X0).toFixed(2)} ${(Y1 - Y0).toFixed(2)}`);
elMapa.style.aspectRatio = `${X1 - X0}/${Y1 - Y0}`;
const linha = (a, b, c, d, cls = '') => `<line class="${cls}" x1="${sx(a)}" y1="${sy(b)}" x2="${sx(c)}" y2="${sy(d)}"/>`;
elMapa.innerHTML =
  `<rect x="${sx(-0.5)}" y="${sy(7.8)}" width="9.8" height="7.86" class="piso"/>` +
  `<rect x="${sx(-0.5)}" y="${sy(-0.06)}" width="12.1" height="2.36" class="deck"/>` +
  linha(-0.5, 7.8, 9.3, 7.8) + linha(-0.5, -0.06, -0.5, 7.8) +
  linha(-0.5, -0.06, 9.3, -0.06, 'vidro') + linha(9.3, -0.06, 9.3, 7.8, 'vidro') +
  `<rect x="${sx(1)}" y="${sy(6.85)}" width="2.6" height="0.9" class="mov"/><rect x="${sx(0)}" y="${sy(7.8)}" width="4.6" height="0.65" class="mov"/>` +
  `<rect x="${sx(5.6)}" y="${sy(6.9)}" width="2.4" height="1" class="mov"/><rect x="${sx(3.15)}" y="${sy(3.15)}" width="1.3" height="0.8" class="mov"/>` +
  ORDEM.map(k => `<circle data-k="${k}" cx="${sx(PONTOS[k].p[0])}" cy="${sy(PONTOS[k].p[1])}" r="0.32"/>`).join('') +
  `<g id="v3-eu"><path class="cone" d="M0 0 L2.4 -1.3 A2.7 2.7 0 0 1 2.4 1.3 Z"/><circle class="eu" r="0.38"/></g>`;
elMapa.querySelectorAll('circle[data-k]').forEach(c => c.addEventListener('click', () => andar(c.dataset.k)));
const eu = elMapa.querySelector('#v3-eu');
function mapa() {
  eu.setAttribute('transform', `translate(${sx(est.pos[0])} ${sy(est.pos[1])}) rotate(${(-est.yaw * 180 / Math.PI).toFixed(1)})`);
}
function ui() {
  const P = PONTOS[est.ponto];
  if (elSala.textContent !== P.n) { elSala.textContent = P.n; elSala.classList.remove('troca'); void elSala.offsetWidth; elSala.classList.add('troca'); }
  elSalas.querySelectorAll('button').forEach(b => { const on = b.dataset.k === est.ponto; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  elMapa.querySelectorAll('circle[data-k]').forEach(c => c.classList.toggle('on', c.dataset.k === est.ponto));
  elFoto.hidden = P.t == null;
  requestAnimationFrame(pilula);
  sujo = true;
}
elFoto.onclick = () => { const t = PONTOS[est.ponto].t; sair(); if (t != null && window.vaiAmb) setTimeout(() => window.vaiAmb(t), 60); };

/* ---------- arrastar para olhar, roda/pinça para aproximar, tocar no chão para andar ---------- */
let arr = null, inercia = 0, toques = new Map(), pinca = 0;
palco.addEventListener('pointerdown', e => {
  if (e.target.closest('button,svg')) return;
  toques.set(e.pointerId, [e.clientX, e.clientY]);
  if (toques.size === 2) { const [a, b] = [...toques.values()]; pinca = Math.hypot(a[0] - b[0], a[1] - b[1]); arr = null; return; }
  arr = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), mov: 0, tipo: e.pointerType };
  if (est.imersivo || e.pointerType === 'mouse') palco.setPointerCapture(e.pointerId);
});
palco.addEventListener('pointermove', e => {
  if (toques.has(e.pointerId)) toques.set(e.pointerId, [e.clientX, e.clientY]);
  if (toques.size === 2 && pinca) {
    const [a, b] = [...toques.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    est.alvoFov = Math.max(38, Math.min(90, est.alvoFov * pinca / d)); pinca = d; return;
  }
  if (!arr) return;
  const dx = e.clientX - arr.x, dy = e.clientY - arr.y;
  /* fora da visita, no celular, rolagem vertical continua sendo da página */
  if (!est.imersivo && arr.tipo !== 'mouse' && Math.abs(e.clientY - arr.y0) > Math.abs(e.clientX - arr.x0) + 6) { arr = null; return; }
  arr.x = e.clientX; arr.y = e.clientY; arr.mov += Math.abs(dx) + Math.abs(dy);
  const k = (est.fov * Math.PI / 180) / palco.clientWidth * 1.15;
  est.alvoYaw += dx * k; inercia = dx * k;
  if (est.imersivo) est.alvoPitch = Math.max(-1.2, Math.min(1.0, est.alvoPitch + dy * k));
  sujo = true;
});
function solta(e) {
  toques.delete(e.pointerId); if (toques.size < 2) pinca = 0;
  if (!arr) return;
  const toque = arr.mov < 8 && performance.now() - arr.t < 450; arr = null;
  if (toque && est.imersivo) tocouChao(e.clientX, e.clientY);
}
palco.addEventListener('pointerup', solta); palco.addEventListener('pointercancel', solta);
palco.addEventListener('wheel', e => { if (!est.imersivo) return; e.preventDefault(); est.alvoFov = Math.max(38, Math.min(90, est.alvoFov + e.deltaY * .04)); }, { passive: false });
function tocouChao(cx, cy) {
  const rc = palco.getBoundingClientRect(), x = (cx - rc.left) / rc.width * 2 - 1, y = 1 - (cy - rc.top) / rc.height * 2;
  const { f, r, u } = base(), asp = cv.width / cv.height;
  const tan = Math.tan(fovV(asp) / 2);
  const d = [0, 1, 2].map(i => f[i] + x * tan * asp * r[i] + y * tan * u[i]);
  if (d[2] > -0.05) return;
  const t = -est.pos[2] / d[2], q = [est.pos[0] + d[0] * t, est.pos[1] + d[1] * t];
  let melhor = null, md = 3.2;
  ORDEM.forEach(k => { if (k === est.ponto) return; const p = PONTOS[k].p, dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < md) { md = dd; melhor = k; } });
  if (melhor) andar(melhor);
}
palco.addEventListener('keydown', e => {
  if (!est.imersivo) return;
  if (e.key === 'ArrowLeft') { est.alvoYaw += .25; e.preventDefault(); }
  else if (e.key === 'ArrowRight') { est.alvoYaw -= .25; e.preventDefault(); }
  else if (e.key === 'ArrowUp') { est.alvoPitch = Math.min(1, est.alvoPitch + .15); e.preventDefault(); }
  else if (e.key === 'ArrowDown') { est.alvoPitch = Math.max(-1.2, est.alvoPitch - .15); e.preventDefault(); }
  else if (e.key === 'Escape') sair();
  sujo = true;
});

/* ---------- abrir e sair da tela cheia ---------- */
let rolagem = 0, dicaT = 0;
function dica(on) { clearTimeout(dicaT); elDica.classList.toggle('on', on); if (on) dicaT = setTimeout(() => elDica.classList.remove('on'), 2600); }
async function abrir(k = 'hall') {
  k = APELIDO[k] || k; if (!PONTOS[k]) k = 'hall';
  if (!est.imersivo) {
    est.imersivo = true; rolagem = scrollY; palco.classList.add('imersivo'); document.documentElement.classList.add('t3-trava');
    tamanho();
  }
  await foto(k);
  est.anim = null; est.de = null; est.ponto = k; est.pos = [...PONTOS[k].p, OLHO];
  est.yaw = est.alvoYaw = PONTOS[k].olha; est.pitch = est.alvoPitch = -0.16; est.fov = est.alvoFov = 72;
  ui(); vizinhos(k); dica(true); ativa();
  setTimeout(() => $('#t3-sair').focus({ preventScroll: true }), 50);
}
function sair() {
  if (!est.imersivo) return;
  est.imersivo = false; est.anim = null; est.de = null;
  palco.classList.remove('imersivo'); document.documentElement.classList.remove('t3-trava');
  est.alvoFov = 70; est.alvoPitch = -0.16; tamanho();
  palco.scrollIntoView({ behavior: 'instant', block: 'center' }); dica(false); ui();
}
$('#t3-sair').onclick = () => sair();
$('#t3-entrar').onclick = () => abrir('hall');
window.tour = { abrir, sair, entrar: k => abrir(k), tem: k => !!PONTOS[APELIDO[k] || k] };

/* ---------- laço: só desenha quando algo mudou ---------- */
let vivo = false, rodando = false, ult = performance.now();
function passo(t) {
  if (!(vivo || est.imersivo)) { rodando = false; return; }
  const dt = Math.min(.05, (t - ult) / 1000); ult = t;
  if (est.anim) { const a = est.anim, s = Math.min(1, (t - a.t0) / a.dur); a.f(s); sujo = true; if (s >= 1) { est.anim = null; a.fim(); } }
  else {
    if (!arr && Math.abs(inercia) > 1e-5) { est.alvoYaw += inercia; inercia *= Math.pow(.02, dt); sujo = true; }
    /* na página, a sala gira devagar sozinha */
    if (!est.imersivo && !arr && !reduz) { est.alvoYaw += dt * .035; sujo = true; }
    const k = 1 - Math.pow(.0005, dt);
    const dy = est.alvoYaw - est.yaw, dp = est.alvoPitch - est.pitch, df = est.alvoFov - est.fov;
    if (Math.abs(dy) + Math.abs(dp) + Math.abs(df) > 1e-4) { est.yaw += dy * k; est.pitch += dp * k; est.fov += df * k; sujo = true; }
  }
  if (sujo) { desenha(); if (est.imersivo) mapa(); sujo = false; }
  requestAnimationFrame(passo);
}
function ativa() { if (!rodando) { rodando = true; ult = performance.now(); requestAnimationFrame(passo); } }

if (gl) {
  new IntersectionObserver(es => { vivo = es[0].isIntersecting; if (vivo) { foto('living').then(() => { sujo = true; ativa(); }); } }, { rootMargin: '400px' }).observe(palco);
  addEventListener('resize', () => { tamanho(); ativa(); });
  tamanho(); ui();
} else {
  /* sem WebGL: mostra a foto da sala parada */
  palco.style.background = 'url(360/living-plano.jpg) center/cover';
}
