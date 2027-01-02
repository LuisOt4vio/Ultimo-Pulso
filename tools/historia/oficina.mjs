// Oficina da história: gente viva a partir das pessoas Rocketbox. Mesmas bibliotecas e bases da turma (veja tools/turma/comum.mjs).
// Os bonecos prontos ficam fora do projeto, em TURMA_BASE/historia; quem entra no jogo é o que tools/turma/jogo.mjs faz com eles.
import * as O from "../sustos/oficina.mjs";
import { peleViva } from "../turma/tinta.mjs";
import { fs } from "../turma/comum.mjs";
const { limite, suave, soma, unit, menos, vezes, tam, mix, vez, cinza, vertices } = O;
export const SAIDA = `${process.env.TURMA_BASE.replace(/\\/g, "/").replace(/\/$/, "")}/historia/`;
fs.mkdirSync(SAIDA, { recursive: true });
export const gravar = (doc, id) => O.gravar(doc, process.argv[2] ?? `${SAIDA}${id}.glb`);

/** Cabeça de uma pessoa no esqueleto de outra: os ossos são os mesmos; a ordem das expressões, nem sempre. */
export async function cabecaDe(nome, formas, filtro = (m) => m !== "body") {
  const F = await O.pessoa(nome, filtro), troca = F.formas.map((f) => formas.indexOf(f));
  for (const v of vertices(F.tris)) if (v.m) { const m = new Float32Array(formas.length * 3); troca.forEach((d, o) => d >= 0 && m.set(v.m.subarray(o * 3, o * 3 + 3), d * 3)); v.m = m; }
  return F;
}
export const ehOlho = (v) => (v.w.Bip01_LEye ?? 0) + (v.w.Bip01_REye ?? 0) > 0.6;
/** Na folha do rosto, o centro da íris e o raio dela. */
export const IRIS = [0.2635, 0.0672, 0.0235];

/**
 * Rosto vivo. op: fio(c, x, y, z, L) -> 0–1 quanto é cabelo; cabelo(L, x, y, z) -> cor do fio;
 * pele(c, x, y, z, L) -> cor da pele; iris(c, L) -> cor; oleo, poro.
 */
export async function retrato(nome, tris, ossos, op) {
  const w = 2048, cor = await O.abrirTinta(`${O.BASE}${nome}/head_color.png`, w), rel = await O.abrirRelevo(`${O.BASE}${nome}/head_normal.png`, w), onde = O.ondeFica(tris, w, { marca: (t) => (t.v.some(ehOlho) ? 2 : t.v.every((v) => v.u[0] < 0.198 && v.u[1] < 0.4) ? 3 : 1), sobra: 4 }), cab = new Float32Array(w * w);
  O.pincel(cor, onde, (c, x, y, z, i, k) => {
    const L = cinza(c);
    if (k === 2) { const d = Math.hypot((i % w) / w - IRIS[0], Math.floor(i / w) / w - IRIS[1]), iris = suave(IRIS[2], IRIS[2] - 0.004, d) * (1 - suave(0.0095, 0.0075, d)); return op.iris ? mix(c, op.iris(c, L), iris) : c; }
    if (k === 3) return c;
    const h = (cab[i] = op.fio ? op.fio(c, x, y, z, L, (i % w) / w, Math.floor(i / w) / w) : 0), p = op.pele ? op.pele(c, x, y, z, L) : c;
    return h ? mix(p, op.cabelo ? op.cabelo(L, x, y, z, c) : c, h) : p;
  });
  const { brilho } = peleViva(cor, rel, tris, { cabelo: cab, olhosY: ossos.Bip01_LEye[1], oleo: op.oleo ?? 1, forcaPoro: op.poro ?? 1 });
  return { cor, rel, brilho };
}
/** Folha de fios da base com outra cor; cílio (quase preto) fica como está. */
export async function fios(nome, cor, lado = 1024) {
  const t = await O.abrirTinta(`${O.BASE}${nome}/opacity_color.png`, lado, 4);
  for (let i = 0; i < t.d.length; i += 4) { const c = [t.d[i], t.d[i + 1], t.d[i + 2]], p = cor(cinza(c), (i / 4) % lado / lado, Math.floor(i / 4 / lado) / lado, c); for (let e = 0; e < 3; e++) t.d[i + e] = limite(p[e], 0, 255); }
  return O.paraSharp(t);
}
/** Cor de tecido a partir da foto: guarda as dobras e troca o pano. `meio` é a luz média da foto. */
export const pano = (cor, L, meio, k = 1) => { const g = Math.pow(limite(L / meio, 0.15, 1.6), k); return cor.map((q) => q * g); };
/** Quanto do vértice segue ossos com esse nome. */
export const parte = (v, re) => Object.entries(v.w).reduce((s, [o, q]) => s + (re.test(o) ? q : 0), 0);
/** Ponto da roupa bem à frente (ou atrás): onde prender crachá, bolso e botão. */
export const eixos = (n) => { const u = unit(soma([0, 1, 0], n, -n[1])), x = unit(O.cruz(u, n)); return { x, u, n }; };
/** Caixa de quinas chanfradas presa na roupa. uv: [u0,v0,u1,v1]. */
export function caixa(p, n, w, [a, b, e], uv, mat = "extra") {
  const { x, u } = eixos(n), f = [-1, -0.94, 0.94, 1], g = f.map((Y) => f.map((X) => { const m = Math.max(Math.abs(X), Math.abs(Y)) >= 1; return { p: soma(soma(soma(p, x, (X * a) / 2), u, (Y * b) / 2), n, m ? -0.1 : e), n, u: [uv[0] + ((uv[2] - uv[0]) * (X + 1)) / 2, uv[1] + ((uv[3] - uv[1]) * (1 - Y)) / 2], w, m: null }; })), t = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const q = [g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]]; for (const v of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { if (O.dot(O.cruz(menos(v[1].p, v[0].p), menos(v[2].p, v[0].p)), n) < 0) v.reverse(); t.push({ v, mat }); } }
  return t;
}
/** Óculos no rosto: dois aros, ponte e hastes até a orelha. */
export function oculos(ossos, raioNaCabeca, { larg = 2.5, alto = 1.65, r = 0.1, uv = [0.5, 0.5], m } = {}) {
  const oE = ossos.Bip01_LEye, w = { Bip01_Head: 1 }, t = [], op = { mat: "extra", lados: 6, uv: () => uv, peso: w, m }, cx = oE[0] + 0.1, cy = oE[1] - 0.25, frente = raioNaCabeca([0, oE[1] + 0.3, 40], [0, 0, -1])[2] + 0.35, prof = (x) => frente - 0.045 * Math.abs(x) ** 1.9 - 0.1;
  for (const s of [-1, 1]) {
    const aro = Array.from({ length: 29 }, (_, k) => { const g = (k / 28) * Math.PI * 2, c = Math.cos(g), n = Math.sin(g), x = cx + Math.sign(c) * Math.abs(c) ** 0.75 * larg, y = cy + Math.sign(n) * Math.abs(n) ** 0.8 * alto; return [s * x, y, prof(x) + 0.08 * (y - cy)]; });
    t.push(...O.tubo(aro, r, op));
    const lado = (y, z, f) => { const h = raioNaCabeca([s * 30, y, z], [-s, 0, 0]); return [h[0] + s * f, y, z]; }, q = cx + larg;
    t.push(...O.tubo(Array.from({ length: 10 }, (_, i) => O.curva([[s * q, cy + 0.9, prof(q)], [s * (q + 0.6), cy + 1, prof(q) - 1], lado(cy + 1, 2, 0.15), lado(cy + 0.9, 0.3, 0), lado(cy + 0.7, -1, -0.3)])(i / 9)), r, op));
  }
  const d = cx - larg; t.push(...O.tubo(Array.from({ length: 9 }, (_, i) => O.curva([[-d, cy + 0.7, prof(d)], [-d * 0.4, cy + 1.05, prof(0) + 0.15], [d * 0.4, cy + 1.05, prof(0) + 0.15], [d, cy + 0.7, prof(d)]])(i / 8)), r, op));
  return t;
}
export { O, limite, suave, soma, unit, menos, vezes, tam, mix, vez, cinza, vertices };
/** Material de peças pequenas: uma coluna por acabamento. lista: [[r,g,b], aspereza, metal]. Devolve uv(i). */
export async function lisas(doc, lista, nome = "extra") {
  const w = 256, n = lista.length, cor = O.tintaLisa(w, [0, 0, 0]), br = O.bri(w);
  for (let i = 0; i < w * w; i++) { const [c, r, m] = lista[Math.floor(((i % w) / w) * n)], k = 0.92 + 0.14 * O.nuvens((i % w) / 9, Math.floor(i / w) / 9, 2); for (let e = 0; e < 3; e++) cor.d[i * 3 + e] = c[e] * k; br.d[i * 3 + 1] = 255 * r; br.d[i * 3 + 2] = 255 * (m ?? 0); }
  await O.vestir(doc, nome, { cor, brilho: br, lado: w, ladoBri: w, q: 90 });
}
export const coluna = (i, n) => [(i + 0.5) / n, 0.5];
/** Pinta a roupa ponto a ponto: f(cor, x, y, z, L, i) -> [cor, aspereza, metal]. */
export async function roupa(doc, nome, tris, f, { lado = 1024, mat = "body", sombra = 2, trama = 0.06 } = {}) {
  const w = 2048, cor = await O.abrirTinta(`${O.BASE}${nome}/${mat}_color.png`, w), rel = await O.abrirRelevo(`${O.BASE}${nome}/${mat}_normal.png`, w), onde = O.ondeFica(tris, w, { sobra: 4 }), br = O.bri(w), alt = new Float32Array(w * w);
  O.pincel(cor, onde, (c, x, y, z, i) => { const [p, r, m = 0, t = trama] = f(c, x, y, z, cinza(c), i); br.d[i * 3 + 1] = 255 * limite(r, 0.1, 1); br.d[i * 3 + 2] = 255 * m; alt[i] = (((i >> 1) + ((i / w) >> 1)) % 2) * t; return p; });
  O.somarRelevo(rel, alt, sombra); await O.vestir(doc, mat, { cor, rel, brilho: br, lado, q: 84 });
}
export const ehPele = (c, L) => suave(22, 40, c[0] - c[2]) * suave(70, 105, L) * (c[0] > c[1] * 1.1 ? 1 : 0);
/** Disco ou cilindro curto: peça de fone, filtro de máscara. */
export function cilindro(c, eixo, r, alto, uv, w, mat = "extra", lados = 18) {
  const e = unit(eixo), x = unit(O.cruz(e, Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), y = O.cruz(e, x), perfil = [[0.01, 0], [r * 0.85, 0], [r, alto * 0.2], [r, alto * 0.8], [r * 0.85, alto], [0.01, alto]], t = [], P = (i, j) => { const a = (j / lados) * Math.PI * 2; return { p: soma(soma(soma(c, x, Math.cos(a) * perfil[i][0]), y, Math.sin(a) * perfil[i][0]), e, perfil[i][1]), n: [0, 1, 0], u: uv, w, m: null }; }, meio = soma(c, e, alto / 2);
  for (let i = 0; i < 5; i++) for (let j = 0; j < lados; j++) for (const v of [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]]) { const n = O.cruz(menos(v[1].p, v[0].p), menos(v[2].p, v[0].p)); if (tam(n) < 1e-4) continue; if (O.dot(n, menos(v[0].p, meio)) < 0) v.reverse(); t.push({ v, mat }); }
  return t;
}
/** O colo que a roupa cobre recua para dentro dela, e a nuca sem pintura some. */
export function esconder(cab) { for (const v of vertices(cab)) { const k = Math.max(suave(5.8, 7.6, Math.abs(v.p[0])), suave(-3, -6, v.p[2])) * suave(149, 146, v.p[1]); if (k && !v.cabelo) v.p = soma(v.p, v.n, -1.5 * k); } }
