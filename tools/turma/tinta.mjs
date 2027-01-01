// Pintura das texturas da turma: lê em pontos, sabe onde cada ponto fica no corpo, soma poros e fios, e monta a rugosidade de cada material.
import { sharp } from "./comum.mjs"; import { limite, sorteio, suave } from "./malha.mjs";
/** Imagem como números: d[(y*w+x)*3+canal], 0–255. */
export async function abrirTinta(arq, lado = 2048, canais = 3) { const s = sharp(arq).resize(lado, lado, { kernel: "lanczos3", fit: "fill" }), { data } = await (canais === 3 ? s.removeAlpha() : s.ensureAlpha()).raw().toBuffer({ resolveWithObject: true }); return { w: lado, c: canais, d: Float32Array.from(data) }; }
/** Relevo das bases: o verde vem ao contrário do que o glTF espera (vinco viraria calombo). */
export const abrirRelevo = async (arq, lado = 2048) => { const t = await abrirTinta(arq, lado); for (let i = 1; i < t.d.length; i += 3) t.d[i] = 255 - t.d[i]; return t; };
export const tintaLisa = (lado, cor) => { const t = { w: lado, c: cor.length, d: new Float32Array(lado * lado * cor.length) }; for (let i = 0; i < t.d.length; i++) t.d[i] = cor[i % cor.length]; return t; };
export const paraSharp = (t) => sharp(Buffer.from(Uint8ClampedArray.from(t.d).buffer), { raw: { width: t.w, height: t.w, channels: t.c } });
export const clonar = (t) => ({ ...t, d: t.d.slice() });
export const luz = (t, i) => (t.d[i * t.c] * 0.3 + t.d[i * t.c + 1] * 0.59 + t.d[i * t.c + 2] * 0.11) / 255;
/** Borrão em caixa (3 voltas ~ gaussiana). m: Float32Array w*w */
export function borrar(m, w, r) { let a = m; if (r < 1) return m.slice(); for (let v = 0; v < 3; v++) for (const [p, q] of [[1, w], [w, 1]]) { const b = new Float32Array(w * w); for (let l = 0; l < w; l++) { let s = 0; for (let k = -r; k <= r; k++) s += a[l * q + limite(k, 0, w - 1) * p]; for (let i = 0; i < w; i++) { b[l * q + i * p] = s / (2 * r + 1); s += a[l * q + Math.min(w - 1, i + r + 1) * p] - a[l * q + Math.max(0, i - r) * p]; } } a = b; } return a; }
/** Para cada ponto da textura: posição no corpo (cm) e marca. marca(tri) devolve um número > 0 (ou 0 para pular). A borda é esticada `sobra` pontos. */
export function ondeFica(tris, w, { marca = () => 1, sobra = 6 } = {}) {
  const p = new Float32Array(w * w * 3), m = new Float32Array(w * w);
  for (const t of tris) { const k = marca(t); if (!k) continue; const [a, b, c] = t.v.map((v) => [v.u[0] * w - 0.5, v.u[1] * w - 0.5]), q = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(q) < 1e-9) continue; const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(w - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / q, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / q; if (u < -0.02 || v < -0.02 || u + v > 1.02) continue; const i = y * w + x; m[i] = k; for (let e = 0; e < 3; e++) p[i * 3 + e] = t.v[0].p[e] * (1 - u - v) + t.v[1].p[e] * u + t.v[2].p[e] * v; } }
  for (let s = 0; s < sobra; s++) { const add = []; for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (m[i]) continue; for (const j of [i - 1, i + 1, i - w, i + w]) if (m[j]) { add.push([i, j]); break; } } for (const [i, j] of add) { m[i] = m[j]; p.copyWithin(i * 3, j * 3, j * 3 + 3); } }
  return { p, m, w };
}
/** Muda cada ponto pintado. f([r,g,b] 0–255, posição, índice, marca) -> nova cor (ou nada). */
export function pintarPontos(t, onde, f) { const q = [0, 0, 0], n = t.w * t.w; for (let i = 0; i < n; i++) { if (onde && !onde.m[i]) continue; if (onde) for (let e = 0; e < 3; e++) q[e] = onde.p[i * 3 + e]; const o = i * t.c, r = f([t.d[o], t.d[o + 1], t.d[o + 2]], q, i, onde ? onde.m[i] : 1); if (r) for (let e = 0; e < 3; e++) t.d[o + e] = limite(r[e], 0, 255); } return t; }
/** Ruído liso no espaço (não mostra emenda da textura). */
const perm = (() => { const r = sorteio(77), a = Float32Array.from({ length: 4096 }, r); return (x, y, z) => a[((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095]; })();
export function ruido(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), L = (p, q, t) => p + (q - p) * t; return L(L(L(perm(X, Y, Z), perm(X + 1, Y, Z), a), L(perm(X, Y + 1, Z), perm(X + 1, Y + 1, Z), a), b), L(L(perm(X, Y, Z + 1), perm(X + 1, Y, Z + 1), a), L(perm(X, Y + 1, Z + 1), perm(X + 1, Y + 1, Z + 1), a), b), c) * 2 - 1; }
/** Poros: furinhos em células sorteadas, no espaço (cm). 0 = liso, 1 = fundo do poro. */
export function poro(x, y, z, passo = 0.085) { x /= passo; y /= passo; z /= passo; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const a = X + i, b = Y + j, c = Z + k, d = (a + perm(a, b, c) - x) ** 2 + (b + perm(b, c + 9, a) - y) ** 2 + (c + perm(c, a + 5, b) - z) ** 2; if (d < m) m = d; } return limite(1 - Math.sqrt(m) / 0.62); }
/** Soma um relevo fino (altura em pontos, só o detalhe) por cima do mapa de relevo. força(i) por ponto. */
export function somarRelevo(rel, altura, forca) { const w = rel.w; for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, f = typeof forca === "number" ? forca : forca[i]; if (!f) continue; let nx = rel.d[i * 3] / 127.5 - 1 - (altura[i + 1] - altura[i - 1]) * f, ny = rel.d[i * 3 + 1] / 127.5 - 1 + (altura[i + w] - altura[i - w]) * f, nz = Math.max(0.2, rel.d[i * 3 + 2] / 127.5 - 1); const l = Math.hypot(nx, ny, nz); rel.d[i * 3] = (nx / l + 1) * 127.5; rel.d[i * 3 + 1] = (ny / l + 1) * 127.5; rel.d[i * 3 + 2] = (nz / l + 1) * 127.5; } return rel; }
/** Só o detalhe fino da cor (fios, trama), como altura. */
export function detalhe(t, r = 3) { const n = t.w * t.w, l = new Float32Array(n); for (let i = 0; i < n; i++) l[i] = luz(t, i); const b = borrar(l, t.w, r); for (let i = 0; i < n; i++) l[i] -= b[i]; return l; }
/** Rosto: poros e fios no relevo + mapa de rugosidade (pele, lábio, olho molhado, pelo). cabelo[i] 0–1 diz onde é pelo. */
export function peleViva(cor, rel, tris, { cabelo, olhosY, forcaPoro = 1, oleo = 1, pano } = {}) {
  const w = rel.w, c = cor, onde = ondeFica(tris, w, { marca: (t) => t.v.some((v) => (v.w.Bip01_LEye ?? 0) + (v.w.Bip01_REye ?? 0) > 0.6) ? 2 : t.v.every((v) => v.u[0] < 0.198 && v.u[1] < 0.4) ? 3 : 1, sobra: 4 }), alt = new Float32Array(w * w), fios = detalhe(c, 2), brilho = tintaLisa(w, [0, 150, 0]);
  for (let i = 0; i < w * w; i++) {
    const k = onde.m[i]; if (!k) continue; const x = onde.p[i * 3], y = onde.p[i * 3 + 1], z = onde.p[i * 3 + 2], h = cabelo[i], pn = pano?.[i] ?? 0, s = (1 - h) * (1 - pn);
    if (k === 2) { brilho.d[i * 3 + 1] = 26; continue; }
    if (k === 3) { const l = luz(c, i), e = 0.42 + 0.35 * suave(0.35, 0.6, l); for (let q = 0; q < 3; q++) c.d[i * 3 + q] *= e; brilho.d[i * 3 + 1] = l > 0.4 ? 130 : 235; continue; } // dentro da boca: escuro, sem espelhar a luz de trás
    const po = poro(x, y, z) * 0.6 + poro(x + 7, y, z, 0.05) * 0.4; alt[i] = -po * 0.16 * s * forcaPoro + ruido(x * 9, y * 9, z * 9) * 0.03 * s + fios[i] * (h * 1.5 + pn * 0.7 + s * 0.5);
    const meio = suave(5.2, 1.2, Math.abs(x)) * suave(5, 9, z), zonaT = meio * suave(olhosY - 9, olhosY - 5, y) * oleo; brilho.d[i * 3 + 1] = 255 * limite(pn ? 0.9 : h * 0.72 + (1 - h) * (0.6 - zonaT * 0.13 + po * 0.1 + ruido(x * 1.3, y * 1.3, z * 1.3) * 0.05), 0.08, 1);
  }
  somarRelevo(rel, alt, 2.6); return { brilho, onde };
}
