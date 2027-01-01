// Oficina de pessoas: mexe na malha (enxerto, subdivisão, peças novas) e nas texturas (pintura guiada pela posição no corpo).
// Aqui tudo está em cm, com Y para cima e a pessoa olhando para +Z (a direita dela em −X). Só na hora de montar volta ao eixo do arquivo.
import { abrir, BASE, sharp, fs } from "./comum.mjs";

export const FORMAS = ["falaA", "falaE", "falaO", "testaBaixaE", "testaBaixaD", "testaSobe", "sobrancelhaE", "sobrancelhaD", "piscaE", "piscaD", "apertaE", "apertaD", "boca", "tristeE", "tristeD", "bico", "sorriE", "sorriD"];
const NF = FORMAS.length;
export const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mistura = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- malha
// Peça: { n, pos, nor, uv, jun (4), pes (4), alvos[18], idx, ossos (nomes) }
const nova = (v, idx) => {
  const n = v.length, o = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), jun: new Uint16Array(n * 4), pes: new Float32Array(n * 4), alvos: Array.from({ length: NF }, () => new Float32Array(n * 3)), idx: Uint32Array.from(idx) };
  v.forEach((a, i) => { o.pos.set(a.p, i * 3); o.nor.set(a.n, i * 3); o.uv.set(a.t, i * 2); o.jun.set(a.j, i * 4); o.pes.set(a.w, i * 4); if (a.m) for (let f = 0; f < NF; f++) o.alvos[f].set([a.m[f * 3], a.m[f * 3 + 1], a.m[f * 3 + 2]], i * 3); });
  return o;
};
const solta = (o) => Array.from({ length: o.n }, (_, i) => ({ p: [...o.pos.subarray(i * 3, i * 3 + 3)], n: [...o.nor.subarray(i * 3, i * 3 + 3)], t: [...o.uv.subarray(i * 2, i * 2 + 2)], j: [...o.jun.subarray(i * 4, i * 4 + 4)], w: [...o.pes.subarray(i * 4, i * 4 + 4)], m: Float32Array.from({ length: NF * 3 }, (_, k) => o.alvos[(k / 3) | 0][i * 3 + (k % 3)]) }));
const lugar = (p) => `${Math.round(p[0] * 200)},${Math.round(p[1] * 200)},${Math.round(p[2] * 200)}`;

/** Lê uma pessoa da base. Devolve o documento e uma peça por material. */
export async function pessoa(nome) {
  const doc = await abrir(nome), no = doc.getRoot().listNodes().find((x) => x.getMesh()), ossos = no.getSkin().listJoints().map((x) => x.getName()), partes = {}, ordem = no.getMesh().getExtras().targetNames;
  for (const pr of no.getMesh().listPrimitives()) {
    const k = pr.getMaterial().getName(), g = (partes[k] ??= { v: [], idx: [], ja: new Map() }), A = (s) => pr.getAttribute(s), P = A("POSITION"), N = A("NORMAL"), T = A("TEXCOORD_0"), J = A("JOINTS_0"), W = A("WEIGHTS_0"), I = pr.getIndices(), alvos = FORMAS.map((f) => pr.listTargets()[ordem.indexOf(f)]?.getAttribute("POSITION"));
    for (let q = 0, c = I ? I.getCount() : P.getCount(); q < c; q++) {
      const i = I ? I.getScalar(q) : q, p = P.getElement(i, []), n = N.getElement(i, []), t = T.getElement(i, []), chave = lugar(p) + "|" + n.map((x) => Math.round(x * 50)) + "|" + t.map((x) => Math.round(x * 8192));
      let z = g.ja.get(chave);
      if (z === undefined) {
        z = g.v.length; g.ja.set(chave, z); const m = new Float32Array(NF * 3);
        alvos.forEach((a, f) => { if (!a) return; const d = a.getElement(i, []); m[f * 3] = d[0]; m[f * 3 + 1] = d[2]; m[f * 3 + 2] = -d[1]; });
        g.v.push({ p: [p[0], p[2], -p[1]], n: [n[0], n[2], -n[1]], t, j: J.getElement(i, []), w: W.getElement(i, []), m });
      }
      g.idx.push(z);
    }
  }
  const out = {}; for (const [k, g] of Object.entries(partes)) out[k] = Object.assign(nova(g.v, g.idx), { ossos });
  return { doc, ossos, partes: out, nome };
}

/** Passa a peça para a ordem de ossos de outra pessoa (mesmo esqueleto, lista em outra ordem). */
export function reossar(o, ossos) { const de = o.ossos.map((n) => ossos.indexOf(n)); if (de.includes(-1)) console.log("osso sem par", o.ossos.filter((n) => !ossos.includes(n))); const jun = o.jun.map((j, i) => (o.pes[i] > 0 ? de[j] : 0)); return { ...o, jun, ossos }; }

/** Fica só com os triângulos em que fica(a, b, c, centro) é verdadeiro (a, b, c são índices de vértice). */
export function filtrar(o, fica) {
  const idx = [], usa = new Map(), v = [], tudo = solta(o);
  for (let i = 0; i < o.idx.length; i += 3) { const t = [o.idx[i], o.idx[i + 1], o.idx[i + 2]], c = [0, 1, 2].map((k) => (o.pos[t[0] * 3 + k] + o.pos[t[1] * 3 + k] + o.pos[t[2] * 3 + k]) / 3); if (!fica(t[0], t[1], t[2], c)) continue; for (const x of t) { let z = usa.get(x); if (z === undefined) { z = v.length; usa.set(x, z); v.push(tudo[x]); } idx.push(z); } }
  return Object.assign(nova(v, idx), { ossos: o.ossos });
}
export function juntar(...l) { l = l.filter(Boolean); const v = [], idx = []; for (const o of l) { const b = v.length; v.push(...solta(o)); for (const i of o.idx) idx.push(b + i); } return Object.assign(nova(v, idx), { ossos: l[0].ossos }); }
/** Separa em pedaços ligados pela posição. Devolve, por triângulo, o número do pedaço, e a caixa de cada um. */
export function pedacos(o) {
  const pai = new Map(), acha = (k) => { while (pai.get(k) !== k) { pai.set(k, pai.get(pai.get(k))); k = pai.get(k); } return k; }, ch = Array.from({ length: o.n }, (_, i) => lugar(o.pos.subarray(i * 3, i * 3 + 3)));
  for (const k of ch) pai.set(k, k); for (let i = 0; i < o.idx.length; i += 3) { const a = acha(ch[o.idx[i]]); for (const x of [1, 2]) { const b = acha(ch[o.idx[i + x]]); if (a !== b) pai.set(b, a); } }
  const num = new Map(), de = [], cx = []; for (let i = 0; i < o.idx.length; i += 3) { const r = acha(ch[o.idx[i]]); if (!num.has(r)) { num.set(r, cx.length); cx.push({ tri: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], uv: [1e9, 1e9, -1e9, -1e9] }); } const q = num.get(r), c = cx[q]; de.push(q); c.tri++; for (const x of [0, 1, 2]) { const v = o.idx[i + x]; for (let k = 0; k < 3; k++) { c.min[k] = Math.min(c.min[k], o.pos[v * 3 + k]); c.max[k] = Math.max(c.max[k], o.pos[v * 3 + k]); } const u = o.uv[v * 2], w = o.uv[v * 2 + 1]; c.uv = [Math.min(c.uv[0], u), Math.min(c.uv[1], w), Math.max(c.uv[2], u), Math.max(c.uv[3], w)]; } }
  return { de, cx };
}
/** Move cada vértice: fn(p, n, i) devolve a posição nova. As formas do rosto continuam valendo (são somas). */
export function mover(o, fn) { for (let i = 0; i < o.n; i++) { const r = fn([...o.pos.subarray(i * 3, i * 3 + 3)], o.nor.subarray(i * 3, i * 3 + 3), i); if (r) o.pos.set(r, i * 3); } return o; }
/** Recalcula as normais sem perder as quinas de propósito (acima de `quina` graus). */
export function normais(o, quina = 62) {
  const fac = [], por = new Map(), cs = Math.cos((quina * Math.PI) / 180);
  for (let i = 0; i < o.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => o.pos.subarray(o.idx[i + k] * 3, o.idx[i + k] * 3 + 3)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; fac.push(n); for (const k of [0, 1, 2]) { const l = lugar(o.pos.subarray(o.idx[i + k] * 3, o.idx[i + k] * 3 + 3)); (por.get(l) ?? por.set(l, []).get(l)).push(i / 3); } }
  const un = (n) => { const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }, fu = fac.map(un), vs = new Map(), v = solta(o), nv = [], idx = [];
  for (let i = 0; i < o.idx.length; i++) { const x = o.idx[i], f = (i / 3) | 0, s = [0, 0, 0]; for (const g of por.get(lugar(v[x].p))) if (fu[g][0] * fu[f][0] + fu[g][1] * fu[f][1] + fu[g][2] * fu[f][2] > cs) for (let k = 0; k < 3; k++) s[k] += fac[g][k]; const n = un(s), ch = x + "|" + n.map((q) => Math.round(q * 40)); let z = vs.get(ch); if (z === undefined) { z = nv.length; vs.set(ch, z); nv.push({ ...v[x], n }); } idx.push(z); }
  return Object.assign(nova(nv, idx), { ossos: o.ossos });
}
const pesos = (a, b) => { const m = new Map(); for (const s of [a, b]) s.w.forEach((w, k) => w > 0 && m.set(s.j[k], (m.get(s.j[k]) ?? 0) + w)); const l = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4), t = l.reduce((s, x) => s + x[1], 0) || 1; while (l.length < 4) l.push([0, 0]); return { j: l.map((x) => x[0]), w: l.map((x) => x[1] / t) }; };
/** Arredonda a malha onde o contorno aparece quebrado: divide só as arestas que se afastam da curva mais que `folga` cm. Sem abrir frestas. */
export function arredondar(o, { folga = 0.05, voltas = 2, onde, forca = 1 } = {}) {
  let v = solta(o), idx = [...o.idx];
  for (let q = 0; q < voltas; q++) {
    const ar = new Map(), ch = v.map((a) => lugar(a.p)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nome = (a, b) => (ch[a] < ch[b] ? ch[a] + ";" + ch[b] : ch[b] + ";" + ch[a]);
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = v[idx[i + k]], b = v[idx[i + ((k + 1) % 3)]], n = nome(idx[i + k], idx[i + ((k + 1) % 3)]), d = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], wa = dot(d, a.n), wb = -dot(d, b.n); const e = ar.get(n) ?? ar.set(n, { o: [0, 0, 0], c: 0, m: 0 }).get(n); for (let x = 0; x < 3; x++) e.o[x] += -(wa * a.n[x] + wb * b.n[x]) / 8; e.c++; e.m = Math.max(e.m, Math.hypot(...d)); e.ok = !onde || onde(a.p) || onde(b.p); }
    for (const e of ar.values()) { for (let x = 0; x < 3; x++) e.o[x] *= forca / e.c; const l = Math.hypot(...e.o), mx = e.m * 0.16; if (l > mx) for (let x = 0; x < 3; x++) e.o[x] *= mx / l; e.corta = e.ok && e.c >= 1 && Math.min(l, mx) > folga; }
    const meio = new Map(), novo = [], M = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; let z = meio.get(k); if (z !== undefined) return z; const A = v[a], B = v[b], e = ar.get(nome(a, b)), n = [0, 1, 2].map((x) => A.n[x] + B.n[x]), l = Math.hypot(...n) || 1; z = v.length; v.push({ p: [0, 1, 2].map((x) => (A.p[x] + B.p[x]) / 2 + e.o[x]), n: n.map((x) => x / l), t: [(A.t[0] + B.t[0]) / 2, (A.t[1] + B.t[1]) / 2], ...pesos(A, B), m: A.m.map((x, i) => (x + B.m[i]) / 2) }); meio.set(k, z); return z; };
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]], c = [0, 1, 2].map((k) => ar.get(nome(t[k], t[(k + 1) % 3])).corta), nc = c[0] + c[1] + c[2];
      if (!nc) { novo.push(...t); continue; }
      if (nc === 3) { const [a, b, d] = [M(t[0], t[1]), M(t[1], t[2]), M(t[2], t[0])]; novo.push(t[0], a, d, a, t[1], b, d, b, t[2], a, b, d); continue; }
      if (nc === 1) { const k = c.indexOf(true), [A, B, C] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], m = M(A, B); novo.push(A, m, C, m, B, C); continue; }
      const k = c.indexOf(false), [A, B, C] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], m1 = M(B, C), m2 = M(C, A); novo.push(m2, m1, C, A, B, m1, A, m1, m2); // aresta AB inteira
    }
    idx = novo;
  }
  return Object.assign(nova(v, idx), { ossos: o.ossos });
}

// ---------------------------------------------------------------- peças novas (rádio, crachá, máscara…)
/** Junta vértices soltos {p, t} e faces numa peça. osso: nome, ou uma peça do corpo de onde copiar os pesos do ponto mais perto. */
export function peca(ossos, pts, faces, osso, quina = 40) {
  const v = pts.map((a) => ({ p: a.p, n: [0, 1, 0], t: a.t, j: [0, 0, 0, 0], w: [1, 0, 0, 0] }));
  if (typeof osso === "string") v.forEach((a) => (a.j = [ossos.indexOf(osso), 0, 0, 0]));
  else if (osso.juntas) v.forEach((a) => { a.j = osso.juntas.map((x) => ossos.indexOf(x[0])).concat([0, 0, 0]).slice(0, 4); a.w = osso.juntas.map((x) => x[1]).concat([0, 0, 0]).slice(0, 4); });
  else v.forEach((a) => { const z = perto(osso, a.p).i; a.j = [...osso.jun.subarray(z * 4, z * 4 + 4)]; a.w = [...osso.pes.subarray(z * 4, z * 4 + 4)]; });
  return normais(Object.assign(nova(v, faces), { ossos }), quina);
}
export function perto(o, p, aceita) { let m = 1e9, i = -1; for (let k = 0; k < o.n; k++) { const d = (o.pos[k * 3] - p[0]) ** 2 + (o.pos[k * 3 + 1] - p[1]) ** 2 + (o.pos[k * 3 + 2] - p[2]) ** 2; if (d < m && (!aceita || aceita(k))) { m = d; i = k; } } return { i, d: Math.sqrt(m) }; }
/** Ponto da superfície que um raio acerta primeiro. */
export function raio(o, de, dir) {
  let melhor = null;
  for (let i = 0; i < o.idx.length; i += 3) { const a = o.pos.subarray(o.idx[i] * 3, o.idx[i] * 3 + 3), b = o.pos.subarray(o.idx[i + 1] * 3, o.idx[i + 1] * 3 + 3), c = o.pos.subarray(o.idx[i + 2] * 3, o.idx[i + 2] * 3 + 3), e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], h = cruz(dir, e2), det = ponto(e1, h); if (Math.abs(det) < 1e-9) continue; const s = [de[0] - a[0], de[1] - a[1], de[2] - a[2]], u = ponto(s, h) / det; if (u < 0 || u > 1) continue; const q = cruz(s, e1), w = ponto(dir, q) / det; if (w < 0 || u + w > 1) continue; const t = ponto(e2, q) / det; if (t > 0 && (!melhor || t < melhor.t)) { const n = unit(cruz(e1, e2)); melhor = { t, n, p: [de[0] + dir[0] * t, de[1] + dir[1] * t, de[2] + dir[2] * t] }; } }
  return melhor;
}
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Curva suave (Catmull-Rom) passando pelos pontos. */
export function curva(ps, n, fecha = false) { const P = (i) => (fecha ? ps[(i + ps.length) % ps.length] : ps[lim(i, 0, ps.length - 1)]), seg = fecha ? ps.length : ps.length - 1, out = []; for (let i = 0; i < n; i++) { const s = (i / (fecha ? n : n - 1)) * seg, k = Math.min(Math.floor(s), seg - 1), t = s - k, [a, b, c, d] = [P(k - 1), P(k), P(k + 1), P(k + 2)]; out.push(a.map((_, x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t ** 3))); } return out; }
/** Tubo (ou fita, com raio [largo, alto]) ao longo de um caminho. uv: [u0, v0, u1, v1]. cima: direção do lado "alto" em cada ponto. */
export function tubo(ossos, cam, r, uv, osso, { lados = 8, fecha = false, cima, quina = 60 } = {}) {
  const pts = [], faces = [], n = cam.length, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(...soma(cam[i], cam[i - 1], -1))); let up = cima ? null : [0, 1, 0];
  const voltas = fecha ? n + 1 : n; const comp = L[n - 1] + (fecha ? Math.hypot(...soma(cam[0], cam[n - 1], -1)) : 0);
  for (let q = 0; q < voltas; q++) { const i = q % n, t = unit(soma(cam[fecha ? (i + 1) % n : Math.min(n - 1, i + 1)], cam[fecha ? (i - 1 + n) % n : Math.max(0, i - 1)], -1)); let u = cima ? cima(i, cam[i]) : up; if (!cima && Math.abs(ponto(u, t)) > 0.95) u = [0, 0, 1]; u = unit(soma(u, t, -ponto(u, t))); up = u; const b = cruz(t, u), R = typeof r === "function" ? r(i / (n - 1)) : r, [ra, rb] = Array.isArray(R) ? R : [R, R];
    for (let k = 0; k <= lados; k++) { const a = ((k % lados) / lados) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pts.push({ p: q === n ? pts[k].p : soma(soma(cam[i], b, c * ra), u, s * rb), t: [mistura(uv[0], uv[2], k / lados), mistura(uv[1], uv[3], (q < n ? L[i] : comp) / comp)] }); } }
  for (let q = 0; q < voltas - 1; q++) for (let k = 0; k < lados; k++) { const a = q * (lados + 1) + k, b = a + lados + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
  if (!fecha) for (const [q, s] of [[0, 1], [n - 1, 0]]) { const c = pts.length; pts.push({ p: cam[q], t: [(uv[0] + uv[2]) / 2, (uv[1] + uv[3]) / 2] }); for (let k = 0; k < lados; k++) { const a = q * (lados + 1) + k; s ? faces.push(c, a, a + 1) : faces.push(c, a + 1, a); } }
  return peca(ossos, pts, faces, osso, quina);
}
/** Caixa de cantos arredondados. meio, eixos (x = largura, y = altura, z = para fora), medidas. A frente usa uv inteiro; os lados, a beirada dele. */
export function caixa(ossos, meio, [ex, ey, ez], [l, a, f], raioC, uv, osso, { curvar, pontas = 4 } = {}) {
  const pts = [], faces = [], borda = []; raioC = Math.min(raioC, l / 2, a / 2); for (let c = 0; c < 4; c++) for (let k = 0; k <= pontas; k++) { const g = ((c + k / pontas) * Math.PI) / 2, cx = (c === 0 || c === 3 ? 1 : -1) * (l / 2 - raioC), cy = (c < 2 ? 1 : -1) * (a / 2 - raioC); borda.push([cx + Math.cos(g) * raioC, cy + Math.sin(g) * raioC]); }
  const B = borda.length, ch = Math.min(f * 0.3, raioC * 0.6, 0.35), aneis = [[1, 0, 0], [1, f - ch, 0], [1, f - ch * 0.3, ch * 0.3], [1, f, ch]], por = (x, y, z) => { const q = curvar ? curvar(x, y) : 0; return soma(soma(soma(meio, ex, x), ey, y), ez, z + q); }, T = (x, y) => [mistura(uv[0], uv[2], lim(x / l + 0.5, 0.01, 0.99)), mistura(uv[3], uv[1], lim(y / a + 0.5, 0.01, 0.99))];
  for (const [, z, dentro] of aneis) for (const [x, y] of borda) { const e = 1 - dentro / (l / 2), g = 1 - dentro / (a / 2); pts.push({ p: por(x * e, y * g, z), t: T(x * e * (z < f - ch / 2 ? 0.985 : 1), y * g) }); }
  for (let q = 0; q < aneis.length - 1; q++) for (let k = 0; k < B; k++) { const i = q * B + k, j = q * B + ((k + 1) % B); faces.push(i, j, i + B, j, j + B, i + B); }
  const topo = (aneis.length - 1) * B, c = pts.length; pts.push({ p: por(0, 0, f), t: T(0, 0) }); for (let k = 0; k < B; k++) faces.push(c, topo + k, topo + ((k + 1) % B)); const d = pts.length; pts.push({ p: por(0, 0, 0), t: T(0, 0) }); for (let k = 0; k < B; k++) faces.push(d, (k + 1) % B, k);
  return peca(ossos, pts, faces, osso, 50);
}
/** Peça torneada: perfil [[raio, altura]…] girado em volta de ez, com achatamento opcional. */
export function torno(ossos, meio, [ex, ey, ez], perfil, uv, osso, { lados = 20, esc = [1, 1], quina = 45 } = {}) {
  const pts = [], faces = []; perfil.forEach(([r, h], q) => { for (let k = 0; k <= lados; k++) { const a = (k / lados) * Math.PI * 2; pts.push({ p: soma(soma(soma(meio, ex, Math.cos(a) * r * esc[0]), ey, Math.sin(a) * r * esc[1]), ez, h), t: [mistura(uv[0], uv[2], 0.5 + Math.cos(a) * 0.5 * (r / Math.max(...perfil.map((x) => x[0])))), mistura(uv[1], uv[3], 0.5 - Math.sin(a) * 0.5 * (r / Math.max(...perfil.map((x) => x[0]))))] }); } if (q) for (let k = 0; k < lados; k++) { const i = (q - 1) * (lados + 1) + k, j = i + lados + 1; faces.push(i, i + 1, j, i + 1, j + 1, j); } });
  return peca(ossos, pts, faces, osso, quina);
}

// ---------------------------------------------------------------- texturas
/** Imagem em memória: { l, a, c, d: Float32Array 0..255 } */
export async function imagem(arq, lado) { let s = sharp(arq); if (lado) s = s.resize(lado, lado, { kernel: "lanczos3" }); const { data, info } = await s.raw().toBuffer({ resolveWithObject: true }); return { l: info.width, a: info.height, c: info.channels, d: Float32Array.from(data) }; }
export const daBase = (nome, arq, lado) => imagem(`${BASE}${nome}/${arq}.png`, lado);
export const lisa = (l, c, cor = [0, 0, 0, 255]) => { const d = new Float32Array(l * l * c); for (let i = 0; i < l * l; i++) for (let k = 0; k < c; k++) d[i * c + k] = cor[k]; return { l, a: l, c, d }; };
export const png = (m) => sharp(Buffer.from(Uint8ClampedArray.from(m.d).buffer), { raw: { width: m.l, height: m.a, channels: m.c } }).png({ compressionLevel: 2 }).toBuffer();
export const copia = (m) => ({ ...m, d: m.d.slice() });
export async function svg(txt, l, a = l) { const { data, info } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${a}" viewBox="0 0 ${l} ${a}">${txt}</svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { l: info.width, a: info.height, c: 4, d: Float32Array.from(data) }; }
/** Desfoque em caixa (3 passadas ≈ gauss) num mapa de um canal. */
export function borrar(src, l, a, r, voltas = 3) { let s = src; r = Math.max(1, Math.round(r)); for (let q = 0; q < voltas; q++) { const t = new Float32Array(l * a), u = new Float32Array(l * a), k = 1 / (2 * r + 1); for (let y = 0; y < a; y++) { let m = 0; for (let x = -r; x <= r; x++) m += s[y * l + lim(x, 0, l - 1)]; for (let x = 0; x < l; x++) { t[y * l + x] = m * k; m += s[y * l + Math.min(l - 1, x + r + 1)] - s[y * l + Math.max(0, x - r)]; } } for (let x = 0; x < l; x++) { let m = 0; for (let y = -r; y <= r; y++) m += t[lim(y, 0, a - 1) * l + x]; for (let y = 0; y < a; y++) { u[y * l + x] = m * k; m += t[Math.min(a - 1, y + r + 1) * l + x] - t[Math.max(0, y - r) * l + x]; } } s = u; } return s; }
/** Mapa do corpo: para cada ponto da textura, onde ele fica (P) e para onde olha (N). `marca(i)` guarda um valor por vértice em M. */
export function mapa(o, l, { marca, folga = 6, a = l } = {}) {
  const P = new Float32Array(l * a * 3), N = new Float32Array(l * a * 3), M = new Float32Array(l * a), tem = new Uint8Array(l * a), mk = marca ? Float32Array.from({ length: o.n }, (_, i) => marca(i)) : null;
  for (let i = 0; i < o.idx.length; i += 3) { const v = [o.idx[i], o.idx[i + 1], o.idx[i + 2]], q = v.map((k) => [o.uv[k * 2] * l - 0.5, o.uv[k * 2 + 1] * a - 0.5]), D = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); if (Math.abs(D) < 1e-6) continue; const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(l - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0]))), y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(a - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const b = ((x - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (y - q[0][1])) / D, c = ((q[1][0] - q[0][0]) * (y - q[0][1]) - (x - q[0][0]) * (q[1][1] - q[0][1])) / D, e = 1 - b - c; if (b < -0.02 || c < -0.02 || e < -0.02) continue; const z = y * l + x; tem[z] = 1; for (let k = 0; k < 3; k++) { P[z * 3 + k] = e * o.pos[v[0] * 3 + k] + b * o.pos[v[1] * 3 + k] + c * o.pos[v[2] * 3 + k]; N[z * 3 + k] = e * o.nor[v[0] * 3 + k] + b * o.nor[v[1] * 3 + k] + c * o.nor[v[2] * 3 + k]; } if (mk) M[z] = e * mk[v[0]] + b * mk[v[1]] + c * mk[v[2]]; } }
  let beira = []; for (let z = 0; z < l * a; z++) if (!tem[z]) beira.push(z); for (let q = 2; q < folga + 2; q++) { const resto = []; for (const z of beira) { const x = z % l; let f = -1; for (const k of [x ? z - 1 : -1, x < l - 1 ? z + 1 : -1, z - l, z + l < l * a ? z + l : -1]) if (k >= 0 && tem[k] && tem[k] < q) { f = k; break; } if (f < 0) { resto.push(z); continue; } tem[z] = q; M[z] = M[f]; for (let k = 0; k < 3; k++) { P[z * 3 + k] = P[f * 3 + k]; N[z * 3 + k] = N[f * 3 + k]; } } beira = resto; }
  return { l, a, P, N, M, tem };
}
/** Leva a cor dos fios para dentro da transparência (push-pull), para a borda não ganhar contorno claro. */
export function sangrar(m, corte = 110, abaixo = 0) {
  const niveis = []; let l = m.l, a = m.a, c = new Float32Array(l * a * 4); for (let i = 0; i < l * a; i++) { const w = m.d[i * 4 + 3] >= corte ? 1 : 0; for (let k = 0; k < 3; k++) c[i * 4 + k] = m.d[i * 4 + k] * w; c[i * 4 + 3] = w; } niveis.push({ l, a, c });
  while (l > 1 && a > 1) { const L = l >> 1, A = a >> 1, n = new Float32Array(L * A * 4); for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) for (let k = 0; k < 4; k++) n[(y * L + x) * 4 + k] = c[(y * 2 * l + x * 2) * 4 + k] + c[(y * 2 * l + x * 2 + 1) * 4 + k] + c[((y * 2 + 1) * l + x * 2) * 4 + k] + c[((y * 2 + 1) * l + x * 2 + 1) * 4 + k]; l = L; a = A; c = n; niveis.push({ l, a, c }); }
  for (let y = 0; y < m.a; y++) for (let x = 0; x < m.l; x++) { const i = y * m.l + x; if (m.d[i * 4 + 3] >= corte) continue; for (let q = 1; q < niveis.length; q++) { const g = niveis[q], z = (Math.min(g.a - 1, y >> q) * g.l + Math.min(g.l - 1, x >> q)) * 4; if (g.c[z + 3] > 0) { for (let k = 0; k < 3; k++) m.d[i * 4 + k] = (g.c[z + k] / g.c[z + 3]) * (1 - abaixo); break; } } }
  return m;
}
// Ruído no espaço (não nas coordenadas da textura): passa liso pelas emendas.
const acaso = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function ruido(x, y, z) { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = x - a, v = y - b, w = z - c, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), r = w * w * (3 - 2 * w), m = (p, q, k) => p + (q - p) * k; return m(m(m(acaso(a, b, c), acaso(a + 1, b, c), s), m(acaso(a, b + 1, c), acaso(a + 1, b + 1, c), s), t), m(m(acaso(a, b, c + 1), acaso(a + 1, b, c + 1), s), m(acaso(a, b + 1, c + 1), acaso(a + 1, b + 1, c + 1), s), t), r); }
export const nuvem = (x, y, z, o = 4) => { let s = 0, k = 0.5, t = 0; for (let i = 0; i < o; i++) { s += ruido(x, y, z) * k; t += k; k /= 2; x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; z = z * 2.03 + 7.9; } return s / t; };
/** Distância ao grão mais perto (poros, respingos). Devolve [distância, sorte do grão]. */
export function graos(x, y, z) { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let m = 9, s = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const p = a + i, q = b + j, r = c + k, d = (p + acaso(p, q, r) - x) ** 2 + (q + acaso(q + 31, r, p) - y) ** 2 + (r + acaso(r, p + 17, q) - z) ** 2; if (d < m) { m = d; s = acaso(p + 7, q + 3, r + 5); } } return [Math.sqrt(m), s]; }
/** Soma um relevo h (cm) ao mapa de normais. escala = pontos da textura por cm. */
export function gravarRelevo(nm, h, escala, forca = 1) { const { l, a, d, c } = nm; for (let y = 1; y < a - 1; y++) for (let x = 1; x < l - 1; x++) { const i = y * l + x, gx = (h[i + 1] - h[i - 1]) * 0.5 * escala * forca, gy = (h[i + l] - h[i - l]) * 0.5 * escala * forca; if (!gx && !gy) continue; let X = d[i * c] / 127.5 - 1, Y = d[i * c + 1] / 127.5 - 1, Z = d[i * c + 2] / 127.5 - 1; X -= gx * Z; Y += gy * Z; const n = Math.hypot(X, Y, Z) || 1; d[i * c] = (X / n + 1) * 127.5; d[i * c + 1] = (Y / n + 1) * 127.5; d[i * c + 2] = (Z / n + 1) * 127.5; } return nm; }
export const luz = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
export const canal = (m, k) => Float32Array.from({ length: m.l * m.a }, (_, i) => m.d[i * m.c + k]);
/** Distância de um ponto a uma linha quebrada 3D, e a fração percorrida. */
export function ateLinha(p, ln) { let m = 1e9, t = 0; for (let i = 0; i < ln.length - 1; i++) { const a = ln[i], b = ln[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], k = lim(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1)), q = Math.hypot(p[0] - a[0] - d[0] * k, p[1] - a[1] - d[1] * k, p[2] - a[2] - d[2] * k); if (q < m) { m = q; t = (i + k) / (ln.length - 1); } } return [m, t]; }

// ---------------------------------------------------------------- montagem
/** Troca a malha do documento pelas peças. rosto = peças com formas (head, opacity); corpo = sem formas. Tudo no mesmo esqueleto. */
export function montar({ doc, ossos }, corpo, rosto) {
  const raiz = doc.getRoot(), no = raiz.listNodes().find((x) => x.getMesh()), pele = no.getSkin(), velha = no.getMesh(), buf = raiz.listBuffers()[0], mats = new Map(raiz.listMaterials().map((m) => [m.getName(), m])), mat = (n) => mats.get(n) ?? mats.set(n, doc.createMaterial(n).setRoughnessFactor(0.7).setMetallicFactor(0)).get(n);
  const faz = (nome, partes, formas) => {
    const me = doc.createMesh(nome); if (formas) me.setExtras({ targetNames: FORMAS }).setWeights(FORMAS.map(() => 0));
    for (const [k, o] of Object.entries(partes)) {
      const q = o.ossos === ossos ? o : reossar(o, ossos), A = (t, arr) => doc.createAccessor().setType(t).setArray(arr).setBuffer(buf), eixo = (s) => { const r = new Float32Array(s.length); for (let i = 0; i < s.length; i += 3) { r[i] = s[i]; r[i + 1] = -s[i + 2]; r[i + 2] = s[i + 1]; } return r; };
      const pr = doc.createPrimitive().setMaterial(mat(k)).setIndices(A("SCALAR", q.n < 65535 ? Uint16Array.from(q.idx) : q.idx)).setAttribute("POSITION", A("VEC3", eixo(q.pos))).setAttribute("NORMAL", A("VEC3", eixo(q.nor))).setAttribute("TEXCOORD_0", A("VEC2", q.uv)).setAttribute("JOINTS_0", A("VEC4", q.jun)).setAttribute("WEIGHTS_0", A("VEC4", q.pes));
      if (formas) FORMAS.forEach((f, i) => pr.addTarget(doc.createPrimitiveTarget(f).setAttribute("POSITION", A("VEC3", eixo(q.alvos[i])))));
      me.addPrimitive(pr); console.log(" ", k.padEnd(10), q.idx.length / 3, "triângulos");
    }
    return me;
  };
  no.setMesh(faz("corpo", corpo, false)).setName("corpo"); velha.dispose();
  const r = doc.createNode("rosto").setMesh(faz("rosto", rosto, true)).setSkin(pele).setTranslation(no.getTranslation()).setRotation(no.getRotation()).setScale(no.getScale()); no.getParentNode().addChild(r);
  return mat;
}
/** Testemunha: salva uma imagem para olhar. */
export const espiar = async (m, arq, lado = 1000) => fs.writeFileSync(arq, await sharp(await png(m)).resize(lado, lado, { fit: "inside" }).flatten({ background: "#f0f" }).jpeg({ quality: 90 }).toBuffer());

// ---------------------------------------------------------------- cabeça
/** Os mapas de relevo da base têm o verde ao contrário do que o glTF espera: sem isto, poro vira espinha e vinco vira calombo. */
export const verde = (nm) => { for (let i = 1; i < nm.d.length; i += nm.c) nm.d[i] = 255 - nm.d[i]; return nm; };
// Onde ficam olho e boca na textura de cabeça (igual em todas as pessoas).
export const noOlho = (u, v) => u > 0.198 && u < 0.33 && v < 0.145, naBoca = (u, v) => (u < 0.2 && v < 0.41) || (u < 0.14 && v < 0.43);
/** Classes da textura de cabeça: 0 pele, 1 cabelo, 2 olho, 3 boca por dentro. cabelo(i, u, v, [r,g,b], x, y, z) devolve 0..1. */
export function classes(cor, mp, cabelo) {
  const { l, d, c } = cor, cab = new Float32Array(l * l), tipo = new Uint8Array(l * l);
  for (let i = 0; i < l * l; i++) { if (!mp.tem[i]) continue; const u = (i % l) / l, v = ((i / l) | 0) / l; if (noOlho(u, v)) tipo[i] = 2; else if (naBoca(u, v)) tipo[i] = 3; else cab[i] = lim(cabelo(i, u, v, [d[i * c], d[i * c + 1], d[i * c + 2]], mp.P[i * 3], mp.P[i * 3 + 1], mp.P[i * 3 + 2])); }
  return { cab, tipo };
}
/** Aspereza da cabeça: testa e nariz mais oleosos, lábios úmidos, olho molhado, cabelo com brilho quebrado em fios. */
export function brilhoCabeca(cor, mp, { cab, tipo }, { pele = 0.56, fio = 0.52, velha = 0 } = {}) {
  const l = cor.l, m = lisa(l, 3, [255, 200, 0]), L = Float32Array.from({ length: l * l }, (_, i) => luz(cor.d[i * cor.c], cor.d[i * cor.c + 1], cor.d[i * cor.c + 2])), B = borrar(L, l, l, l / 200, 2);
  for (let i = 0; i < l * l; i++) { if (!mp.tem[i]) continue; const x = mp.P[i * 3], y = mp.P[i * 3 + 1], z = mp.P[i * 3 + 2]; let r;
    if (tipo[i] === 2) r = 0.07; else if (tipo[i] === 3) r = L[i] > 90 ? 0.28 : 0.62;
    else { const t = Math.max(Math.exp(-((x / 1.4) ** 2) - ((y - 158.5) / 2.6) ** 2), 0.7 * Math.exp(-((x / 3.6) ** 2) - ((y - 166.5) / 1.9) ** 2), 0.5 * Math.exp(-((x / 1.6) ** 2) - ((y - 152.4) / 1) ** 2)) * (z > 3 ? 1 : 0), labio = Math.exp(-((x / 2.5) ** 4) - ((y - 154.9) / 0.75) ** 2) * (z > 4 ? 1 : 0); r = pele + velha * 0.05 - t * 0.13 - labio * 0.17 + (nuvem(x * 1.6, y * 1.6, z * 1.6, 3) - 0.5) * 0.14 - lim((B[i] - L[i]) / 60, -0.1, 0.1); r = mistura(r, fio - lim((L[i] - B[i]) / 90, -0.14, 0.14), cab[i]); }
    m.d[i * 3 + 1] = lim(r, 0.05, 1) * 255; }
  return m;
}
/** Olho vivo: íris com mais contraste e cor, branco do olho menos cinza, sem os reflexos de estúdio pintados. */
export function avivarOlho(cor, { iris, claro = 1.06, rosado = 0 } = {}) {
  const l = cor.l, cx = 0.2635 * l, cy = 0.0672 * l, R = 0.0172 * l, d = cor.d, c = cor.c;
  for (let y = 0; y < 0.145 * l; y++) for (let x = Math.round(0.2 * l); x < 0.33 * l; x++) { const i = (y * l + x) * c, r = Math.hypot(x - cx, y - cy) / R; let [a, b, e] = [d[i], d[i + 1], d[i + 2]];
    if (r < 1.02) { const L = luz(a, b, e), g = r < 0.34; if (g) { a = b = e = 5; } else { const f = Math.atan2(y - cy, x - cx), fib = 0.75 + 0.5 * ruido(f * 14 + 50, r * 2.2, 3) * ruido(f * 5 + 20, 1, r * 3), base = iris ?? [a, b, e], q = lim(L, 18, 120) / 62, k = fib * mistura(1, 0.42, suave(0.74, 1, r)) * mistura(1.25, 1, suave(0.34, 0.6, r)) * (iris ? mistura(1, q, 0.45) : 1); a = base[0] * k; b = base[1] * k; e = base[2] * k; const p = 1 - suave(0.34, 0.42, r); a = mistura(a, 5, p); b = mistura(b, 5, p); e = mistura(e, 5, p); } }
    else if (r < 3.4) { const k = mistura(0.55, claro, suave(1.0, 1.16, r)), t = 1 - suave(2.4, 3.4, r); a = mistura(a, a * k + rosado * 5, t); b = mistura(b, b * k, t); e = mistura(e, e * k * 0.985, t); }
    d[i] = a; d[i + 1] = b; d[i + 2] = e; }
  return cor;
}
/** Só os triângulos de olho (para não achatar nem afinar o globo). */
export const limiarFios = (m, a = 60, b = 190) => { for (let i = 3; i < m.d.length; i += 4) m.d[i] = suave(a, b, m.d[i]) * 255; return m; };
/** Clareia de leve um sombreado pintado na foto: puxa a luz de baixa frequência para o alvo onde a máscara mandar. */
export function aplainar(cor, mask, raioB, forca) { const { l, d, c } = cor, L = new Float32Array(l * l), W = new Float32Array(l * l); let s = 0, n = 0; for (let i = 0; i < l * l; i++) { const w = mask(i) > 0 ? 1 : 0; W[i] = w; L[i] = w * luz(d[i * c], d[i * c + 1], d[i * c + 2]); s += L[i]; n += w; } const A = borrar(L, l, l, raioB, 2), B = borrar(W, l, l, raioB, 2), al = s / n; for (let i = 0; i < l * l; i++) { const w = mask(i); if (w <= 0) continue; const k = mistura(1, lim(al / (A[i] / Math.max(B[i], 1e-3) || al), 0.6, 1.9), forca * w); for (let q = 0; q < 3; q++) d[i * c + q] *= k; } return al; }
/** Relevo dos fios tirado da própria foto: fio claro fica alto, sombra fica funda. */
export function relevoFios(nm, cor, cab, forca = 0.02) { const l = nm.l, k = cor.l / l, L = new Float32Array(l * l), C = new Float32Array(l * l); for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) { const j = Math.floor(y * k) * cor.l + Math.floor(x * k); L[y * l + x] = luz(cor.d[j * cor.c], cor.d[j * cor.c + 1], cor.d[j * cor.c + 2]); C[y * l + x] = cab[j]; } const B = borrar(L, l, l, l / 170, 2), A = borrar(Float32Array.from(L, (v, i) => Math.abs(v - B[i])), l, l, l / 100, 2), h = Float32Array.from(L, (v, i) => lim((v - B[i]) / (A[i] + 1.5), -2, 2) * C[i] * forca); return gravarRelevo(nm, h, 50 * (l / 2048)); }
/** Empurra a peça para fora (cm), para as camadas de cabelo não brigarem com a cabeça por baixo. fn(p) pode variar. */
export const inflar = (o, f) => mover(o, (p, n) => { const k = typeof f === "function" ? f(p) : f; return k ? soma(p, n, k) : null; });
/** Desenho de uma mecha rala (fios finos, pontas soltas) para os fiapos. */
export const desenhoFiapos = (w, h, cor, semente = 1, qtd = 16, grosso = 1) => { let s = semente * 7919; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return svg(Array.from({ length: qtd }, () => { const x = w * (0.2 + 0.6 * r()), a = (r() - 0.5) * w * 0.5, b = (r() - 0.5) * w * 0.75, t = h * (0.35 + 0.63 * r()), g = (1.1 + r() * 1.5) * grosso, c = cor.map((v) => Math.round(v * (0.75 + 0.5 * r()))); return `<path d="M${x} 0 C ${x + a * 0.3} ${t * 0.35}, ${x + a} ${t * 0.6}, ${x + b} ${t}" fill="none" stroke="rgb(${c})" stroke-width="${g}" stroke-linecap="round"/>`; }).join(""), w, h); };
/** Cola uma imagem rgba num canto livre de outra. */
export const colar = (m, n, x0, y0) => { for (let y = 0; y < n.a; y++) for (let x = 0; x < n.l; x++) { const i = ((y + y0) * m.l + x + x0) * m.c, j = (y * n.l + x) * 4; if (m.c === 4) { for (let k = 0; k < 4; k++) m.d[i + k] = n.d[j + k]; } else { const t = n.d[j + 3] / 255; for (let k = 0; k < 3; k++) m.d[i + k] = mistura(m.d[i + k], n.d[j + k], t); } } return m; };
/** Fios soltos por cima do penteado: quebram o contorno liso de capacete. vale(p, n) diz onde nascem; rumo(p, n) para onde caem. */
export function fiapos(cabeca, { qtd = 70, vale, rumo, uv, comp = [4, 7], larg = [1.6, 2.8], sobe = [0.25, 0.8], semente = 3, passos = 4 }) {
  let s = semente * 48271; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), T = []; let tot = 0;
  for (let i = 0; i < cabeca.idx.length; i += 3) { const v = [0, 1, 2].map((k) => cabeca.idx[i + k]), p = v.map((k) => cabeca.pos.subarray(k * 3, k * 3 + 3)), c = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3), n = unit([0, 1, 2].map((k) => cabeca.nor[v[0] * 3 + k] + cabeca.nor[v[1] * 3 + k] + cabeca.nor[v[2] * 3 + k])); if (!vale(c, n)) continue; tot += Math.hypot(...cruz(soma(p[1], p[0], -1), soma(p[2], p[0], -1))); T.push([tot, v]); }
  const ps = [], fs2 = []; for (let q = 0; q < qtd; q++) { const a = ((q + r()) / qtd) * tot, [, v] = T.find((t) => t[0] >= a) ?? T[T.length - 1]; let b = r(), c = r(); if (b + c > 1) { b = 1 - b; c = 1 - c; } const w = [1 - b - c, b, c], P = [0, 1, 2].map((k) => v.reduce((t, x, j) => t + cabeca.pos[x * 3 + k] * w[j], 0)), N = unit([0, 1, 2].map((k) => v.reduce((t, x, j) => t + cabeca.nor[x * 3 + k] * w[j], 0)));
    let d = rumo(P, N); d = unit(soma(d, N, -ponto(d, N))); d = unit(soma(d, cruz(N, d), (r() - 0.5) * 0.5)); const L = mistura(...comp, r()), l = mistura(...larg, r()), up = mistura(...sobe, r()), b0 = ps.length; let p = soma(P, N, -0.05), dir = d, nn = N; const vira = r() < 0.5;
    for (let k = 0; k <= passos; k++) { const t = k / passos, lado = unit(cruz(nn, dir)), z = perto(cabeca, p).i, sup = [...cabeca.nor.subarray(z * 3, z * 3 + 3)], chao = ponto(soma(p, [...cabeca.pos.subarray(z * 3, z * 3 + 3)], -1), sup), alvo = 0.06 + up * t * t, e = soma(p, sup, alvo - chao), gira = soma(lado, sup, 0.25); for (const x of [-1, 1]) ps.push({ p: soma(e, unit(gira), (x * l) / 2), n: sup, t: [vira === (x < 0) ? uv[0] : uv[2], mistura(uv[1], uv[3], t)] }); if (k) { const i = b0 + k * 2; fs2.push(i - 2, i - 1, i, i - 1, i + 1, i); } nn = sup; dir = unit(soma(dir, sup, -ponto(dir, sup))); p = soma(e, dir, L / passos); } }
  const o = peca(cabeca.ossos, ps, fs2, "Bip01_Head", 180); ps.length === o.n && ps.forEach((a, i) => o.nor.set(a.n, i * 3)); return o;
}
/** Pálpebra: fechada, ela estica poucos pontos da textura (os cílios pintados viram listras). Repinta com a pele de perto e deixa só a linha dos cílios na borda. */
export function palpebras(cor, rel, cabeca, { borda = [38, 22, 18], sombra = 0.9 } = {}) {
  const l = cor.l, a = FORMAS.indexOf("piscaE"), b = FORMAS.indexOf("piscaD"), anda = (i) => Math.max(0, -cabeca.alvos[a][i * 3 + 1], -cabeca.alvos[b][i * 3 + 1]); let mx = 0; for (let i = 0; i < cabeca.n; i++) mx = Math.max(mx, anda(i));
  const mp = mapa(cabeca, l, { marca: (i) => anda(i) / mx, folga: 3 }), W = new Float32Array(l * l), C = [0, 1, 2].map(() => new Float32Array(l * l)), y0 = Math.floor(l * 0.66), y1 = Math.ceil(l * 0.79), w = Math.floor(l * 0.34), h = y1 - y0, x0 = Math.floor(l * 0.33), cw = new Float32Array(w * h), cc = C.map(() => new Float32Array(w * h));
  const M = new Float32Array(w * h), S = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y + y0) * l + x + x0, j = y * w + x, m = mp.tem[i] ? mp.M[i] : 0, L = luz(cor.d[i * 3], cor.d[i * 3 + 1], cor.d[i * 3 + 2]); M[j] = m; const bom = m > 0.02 && m < 0.5 && L > 55 ? 1 : 0; cw[j] = bom; for (let k = 0; k < 3; k++) cc[k][j] = bom * cor.d[i * 3 + k]; }
  const r = l / 110, B = borrar(cw, w, h, r, 3), K = cc.map((q) => borrar(q, w, h, r, 3));
  for (let j = 0; j < w * h; j++) { const t = suave(0.5, 0.72, M[j]); if (!t || B[j] < 1e-5) continue; const i = (((j / w) | 0) + y0) * l + (j % w) + x0, e = suave(0.965, 0.995, M[j]); for (let k = 0; k < 3; k++) { const p = (K[k][j] / B[j]) * sombra; cor.d[i * 3 + k] = mistura(cor.d[i * 3 + k], mistura(p, borda[k], e), t); } }
  const q = l / rel.l; for (let y = 0; y < rel.l; y++) for (let x = 0; x < rel.l; x++) { const X = Math.floor(x * q) - x0, Y = Math.floor(y * q) - y0; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const t = suave(0.45, 0.7, M[Y * w + X]) * 0.85; if (t) { const i = (y * rel.l + x) * 3; rel.d[i] = mistura(rel.d[i], 128, t); rel.d[i + 1] = mistura(rel.d[i + 1], 128, t); rel.d[i + 2] = mistura(rel.d[i + 2], 255, t); } }
}
/** Boca por dentro com cor de carne (a base é quase preta) e dentes um pouco gastos. */
export function avivarBoca(cor, { dente = 0.94 } = {}) { const l = cor.l; for (let y = 0; y < l * 0.43; y++) for (let x = 0; x < l * 0.2; x++) { if (!naBoca(x / l, y / l)) continue; const i = (y * l + x) * 3, [r, g, b] = [cor.d[i], cor.d[i + 1], cor.d[i + 2]], claro = suave(70, 130, g); cor.d[i] = mistura(r * 1.5 + 14, r * dente, claro); cor.d[i + 1] = mistura(g * 1.35 + 4, g * dente * 0.98, claro); cor.d[i + 2] = mistura(b * 1.3 + 5, b * dente * 0.94, claro); } }
/** Globo do olho fica de fora do arredondamento, senão passa da pálpebra fechada. */
export const separarOlhos = (c) => { const { de, cx } = pedacos(c); let a = 0, b = 0; const olho = (q) => cx[q].tri === 126; return [filtrar(c, () => !olho(de[a++])), filtrar(c, () => olho(de[b++]))]; };
/** Cílios: o redimensionamento come fio fino; engrossa o recorte só nos pedaços de cílio. */
export function cilios(m, fios) { const { cx } = pedacos(fios); for (const c of cx) if ((c.tri === 56 || c.tri === 48) && c.max[2] > 3 && c.min[1] > 158) { const [a, b, e, f] = [c.uv[0] * m.l, c.uv[1] * m.a, c.uv[2] * m.l, c.uv[3] * m.a].map(Math.round), w = e - a + 1, h = f - b + 1, A = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) A[y * w + x] = m.d[((y + b) * m.l + x + a) * 4 + 3]; const B = borrar(A, w, h, 1, 1); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y + b) * m.l + x + a) * 4; m.d[i + 3] = lim((B[y * w + x] - 18) * 2.7, 0, 255); m.d[i] = 16; m.d[i + 1] = 12; m.d[i + 2] = 11; } } return m; }
/** Corta a peça na linha em que f(p) = 0 e fica com o lado positivo (borda lisa, sem dentes de triângulo). */
export function cortar(o, f) {
  const v = solta(o), F = v.map((a) => f(a.p)), idx = [], meio = new Map(), M = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; let z = meio.get(k); if (z === undefined) { const A = v[a], B = v[b], t = F[a] / (F[a] - F[b]), g = (x, y) => x.map((q, i) => mistura(q, y[i], t)); z = v.length; v.push({ p: g(A.p, B.p), n: unit(g(A.n, B.n)), t: g(A.t, B.t), ...pesos({ j: A.j, w: A.w.map((x) => x * (1 - t)) }, { j: B.j, w: B.w.map((x) => x * t) }), m: A.m.map((x, i) => mistura(x, B.m[i], t)) }); meio.set(k, z); } return z; };
  for (let i = 0; i < o.idx.length; i += 3) { const t = [0, 1, 2].map((k) => o.idx[i + k]), s = t.map((x) => F[x] > 0), n = s[0] + s[1] + s[2]; if (n === 3) idx.push(...t); else if (n === 1) { const k = s.indexOf(true), [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]]; idx.push(a, M(a, b), M(a, c)); } else if (n === 2) { const k = s.indexOf(false), [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], x = M(a, b), y = M(a, c); idx.push(x, b, c, x, c, y); } }
  const nv = Object.assign(nova(v, idx), { ossos: o.ossos }); return filtrar(nv, () => true);
}
/** Firma de vez uma parte de uma forma do rosto na cara parada (meio sorriso, olho mais cansado…). */
export const posar = (o, formas) => { for (const [f, k] of Object.entries(formas)) { const a = o.alvos[FORMAS.indexOf(f)]; for (let i = 0; i < o.pos.length; i++) o.pos[i] += a[i] * k; } return o; };
/** Dentro de um polígono (0..1), com borda macia. Devolve mapa l×l. */
export function poligono(pts, l, macio = 8) { const f = new Float32Array(l * l); for (let y = 0; y < l; y++) { const c = []; for (let i = 0; i < pts.length; i++) { const [a, b] = [pts[i], pts[(i + 1) % pts.length]], Y = (y + 0.5) / l; if (a[1] > Y !== b[1] > Y) c.push((a[0] + ((Y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) * l); } c.sort((a, b) => a - b); for (let i = 0; i + 1 < c.length; i += 2) for (let x = Math.max(0, Math.ceil(c[i])); x < Math.min(l, c[i + 1]); x++) f[y * l + x] = 1; } return macio ? borrar(f, l, l, macio, 2) : f; }
/** Rugas: linhas desenhadas de frente ([x, y] em cm), grudadas na pele. Devolve as linhas em 3D. */
export const naPele = (cabeca, ln, n = 14) => curva(ln, n).map(([x, y]) => { const h = raio(cabeca, [x, y, 30], [0, 0, -1]); return h ? h.p : [x, y, 5]; });
/** Plano encostado na roupa para pendurar algo chato (crachá, rádio): olha os cantos e fica à frente do mais saliente. */
export function apoio(corpo, x, y, l, a, folga = 0.1) { const H = []; for (const i of [-0.5, 0, 0.5]) for (const j of [-0.5, 0, 0.5]) { const h = raio(corpo, [x + i * l, y + j * a, 60], [0, 0, -1]); if (h) H.push([i * l, j * a, h.p[2]]); } const m = (k) => H.reduce((s, h) => s + h[k], 0) / H.length, cov = (k) => H.reduce((s, h) => s + h[k] * (h[2] - m(2)), 0) / H.reduce((s, h) => s + h[k] * h[k], 0), gx = cov(0), gy = cov(1), z = Math.max(...H.map((h) => h[2] - gx * h[0] - gy * h[1])), ez = unit([-gx, -gy, 1]), ey = unit(soma([0, 1, 0], ez, -ez[1])); return { p: soma([x, y, z], ez, folga), n: ez, e: [cruz(ey, ez), ey, ez] }; }
/** Cabelo de dentro que aproveita um pedaço de pele da textura: passa esses triângulos para um trecho de cabelo limpo [u, v] (canto), na mesma escala. */
export function recabelar(o, ehCabelo, ehPele, [u0, v0], porCm = 54 / 2048) { const t = (sim) => filtrar(o, (a, b, c, m) => (ehCabelo(m) && (ehPele((o.uv[a * 2] + o.uv[b * 2] + o.uv[c * 2]) / 3, (o.uv[a * 2 + 1] + o.uv[b * 2 + 1] + o.uv[c * 2 + 1]) / 3) || [a, b, c].some((i) => ehPele(o.uv[i * 2], o.uv[i * 2 + 1])))) === sim), A = t(false), B = t(true); if (!B.n) return A; for (let i = 0; i < B.n; i++) { const [x, y, z] = B.pos.subarray(i * 3, i * 3 + 3); B.uv[i * 2] = u0 + lim((Math.abs(x) - z) * 0.7 - 2, 0, 9) * porCm * 0.42; B.uv[i * 2 + 1] = v0 + lim(170 - y, 0, 25) * porCm * 0.35; } console.log("  cabelo que usava pele:", B.idx.length / 3); return juntar(A, B); }
/** Pesos de uma peça dura presa à roupa: os do ponto do corpo mais perto, iguais para a peça toda (não entorta e não afunda). */
export const presoEm = (corpo, p) => { const { i } = perto(corpo, p), j = [...corpo.jun.subarray(i * 4, i * 4 + 4)], w = [...corpo.pes.subarray(i * 4, i * 4 + 4)]; return { juntas: j.map((x, k) => [corpo.ossos[x], w[k]]).filter((x) => x[1] > 0) }; };
/** As mechas recebem a luz como a cabeça por baixo delas: some a cara de tira colada. Cílios ficam como estão. */
export function luzDaCabeca(fios, cabeca, quanto = 0.8) { for (let i = 0; i < fios.n; i++) { const p = fios.pos.subarray(i * 3, i * 3 + 3); if (p[2] > 3 && p[1] < 163) continue; const { i: z, d } = perto(cabeca, p), a = [...fios.nor.subarray(i * 3, i * 3 + 3)], b = [...cabeca.nor.subarray(z * 3, z * 3 + 3)]; if (ponto(a, b) < -0.2) continue; const k = quanto * (1 - suave(1, 3, d)); fios.nor.set(unit([0, 1, 2].map((q) => mistura(a[q], b[q], k))), i * 3); } return fios; }
