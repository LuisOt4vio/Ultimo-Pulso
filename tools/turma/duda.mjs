// Duda, socorrista: farda da Medical_Female_03 (azul vira vermelho escuro de resgate) com a cabeça da Business_Female_01.
import { pintar, recorte, gravar, SAIDA } from "./comum.mjs";
import * as O from "./oficina.mjs";
const { lim, suave, mistura, luz, nuvem } = O, saida = process.argv[2] ?? SAIDA + "duda.glb", rascunho = process.env.RASCUNHO;

const farda = await O.pessoa("Medical_Female_03"), moca = await O.pessoa("Business_Female_01"), ossos = farda.ossos;

// --- malha
let corpo = farda.partes.body, cabeca = O.reossar(moca.partes.head, ossos), fios = O.reossar(moca.partes.opacity, ossos);
{ const { de, cx } = O.pedacos(cabeca); let t = 0; cabeca = O.filtrar(cabeca, (a, b, c, m) => { const p = cx[de[t++]]; return p.tri !== 20 && m[1] > 143.5; }); } // tira a fita colorida do cabelo e o colo, que a gola cobre
{ const [c, olhos] = O.separarOlhos(cabeca); cabeca = O.juntar(O.arredondar(c, { folga: 0.06, voltas: 2 }), olhos); } fios = O.arredondar(O.filtrar(fios, (a, b, c, m) => !(m[1] < 153.4 && m[2] < -8)), { folga: 0.06, voltas: 1 }); corpo = O.arredondar(corpo, { folga: 0.13, voltas: 1, onde: (p) => Math.abs(p[0]) < 48 });
O.luzDaCabeca(fios, cabeca, 0.9); O.inflar(fios, (p) => (p[2] > 3 && p[1] < 163 ? 0 : 0.14)); // as mechas ficam por cima da cabeça, sem piscar uma na outra
const cabelo = (p) => (p[2] < 1.5 && p[1] > 157 + Math.max(0, p[2]) * 2) || (p[1] > 171 && p[2] < 3.5);
fios = O.juntar(fios, O.fiapos(cabeca, { qtd: 64, vale: (p, n) => cabelo(p) && n[1] > -0.25, rumo: (p) => [p[0] * 0.03, -0.35, -1], uv: [0.03, 0.02, 0.15, 0.17], comp: [3.5, 7], larg: [1.8, 3], sobe: [0.15, 0.6] }));

// cabelo preso para trás: fio a fio, do rosto para a nuca
const fioDe = (x, y, z) => { const g = Math.atan2(y - 158, x) * (z < -12 ? 0.6 : 1), t = z * 0.35 + (z < -10 ? y * 0.3 : 0); return 0.5 * O.ruido(g * 62 + 300, t, 2) + 0.3 * O.ruido(g * 130 + 500, t * 1.4, 5) + 0.35 * O.ruido(g * 15 + 90, t * 0.7, 9) - 0.07; };

// --- cabeça: cor
const L = 2048, cor = await O.daBase("Business_Female_01", "head_color"), rel = O.verde(await O.daBase("Business_Female_01", "head_normal")), mc = O.mapa(cabeca, L, { folga: 18 });
{ // some com o prendedor pintado: copia cabelo limpo do lado
  for (let y = 330; y < 600; y++) for (let x = 1750; x < 1920; x++) { const k = Math.min(1, Math.min(x - 1750, 1919 - x, y - 330, 599 - y) / 14), i = (y * L + x) * 3, j = ((y - 180) * L + x - 20) * 3; for (let q = 0; q < 3; q++) cor.d[i + q] = mistura(cor.d[i + q], cor.d[j + q], k); } }
const cl = O.classes(cor, mc, (i, u, v, c, x, y, z) => { const l = luz(...c), fora = y > 166 || z < -0.5 || Math.abs(x) > 6.2; return v < 0.36 && (u > 0.54 || u < 0.39) && l < 75 ? 1 : fora ? 1 - suave(38, 78, l) : 0; });
O.aplainar(cor, (i) => (mc.tem[i] && !cl.tipo[i] && cl.cab[i] < 0.2 && mc.P[i * 3 + 1] < 153.8 && i / L / L > 0.2 ? 1 - suave(151.5, 153.8, mc.P[i * 3 + 1]) : 0), 60, 0.75);
// pele negra de verdade: mais funda e menos amarela, mantendo sardas, poros e o vermelho do sangue
const tom = ([r, g, b]) => { const l = luz(r, g, b) / 255, k = l ** 0.28 * 0.93; return [r * k * 0.93, g * k * 0.86, b * k * 0.93]; };
let soma = [0, 0, 0], ns = 0;
for (let i = 0; i < L * L; i++) { if (!mc.tem[i] || cl.tipo[i]) continue; const q = i * 3, c = [cor.d[q], cor.d[q + 1], cor.d[q + 2]], x = mc.P[q], y = mc.P[q + 1], z = mc.P[q + 2], t = tom(c), cab = cl.cab[i], man = 1 + (nuvem(x * 0.9, y * 0.9, z * 0.9, 4) - 0.5) * 0.2, labio = Math.exp(-((x / 2.5) ** 4) - ((y - 154.9) / 0.8) ** 2) * (z > 4 ? 1 : 0);
  const pele = [t[0] * man + labio * 6, t[1] * man - labio * 3, t[2] * man + labio * 2], f = 0.86 + 0.25 * nuvem(x * 0.7, y * 0.7, z * 0.7, 3), h = mistura(0.35, 2.3, fioDe(x, y, z) ** 1.6), fio = [(c[0] * 0.5 + 13) * f * h, (c[1] * 0.5 + 10) * f * h, (c[2] * 0.5 + 8.5) * f * h];
  for (let k = 0; k < 3; k++) cor.d[q + k] = mistura(pele[k], fio[k], cab); if (cab < 0.05 && z > 2 && y > 155.5 && y < 160 && Math.abs(x) > 2.5) { soma = soma.map((s, k) => s + cor.d[q + k]); ns++; } }
O.relevoFios(rel, cor, cl.cab, 0.016);
const alvo = soma.map((s) => s / ns); O.palpebras(cor, rel, cabeca); O.avivarBoca(cor); O.avivarOlho(cor, { iris: [58, 30, 15], rosado: 0.4 });
const bri = O.brilhoCabeca(cor, mc, cl, { pele: 0.52, fio: 0.6 });

// --- farda
const fc = await O.daBase("Medical_Female_03", "body_color_blue"), fr = O.verde(await O.daBase("Medical_Female_03", "body_normal")), maos = new Set(ossos.map((n, i) => (/Hand|Finger/.test(n) ? i : -1))), mb = O.mapa(corpo, L, { marca: (i) => { let s = 0; for (let k = 0; k < 4; k++) if (maos.has(corpo.jun[i * 4 + k])) s += corpo.pes[i * 4 + k]; return s; } });
const espelha = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = suave(0, 1, 1.35 * (1 - Math.hypot(((x - x0) / (x1 - x0)) * 2 - 1, ((y - y0) / (y1 - y0)) * 2 - 1)) * 3), i = (y * L + x) * 3, j = (y * L + (2048 - x)) * 3; for (let q = 0; q < 3; q++) fc.d[i + q] = mistura(fc.d[i + q], fc.d[j + q], k); } };
espelha(1100, 1256, 905, 1085); espelha(1670, 1830, 850, 1030); // tira os emblemas
{ // painel das costas: apaga o letreiro antigo e borda outro
  const l = L, w = 440, h = 130, x0 = 800, y0 = 1352, lum = new Float32Array(w * h), pes = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = ((y + y0) * l + x + x0) * 3, c = luz(fc.d[q], fc.d[q + 1], fc.d[q + 2]), cinza = Math.abs(fc.d[q] - fc.d[q + 2]) < 24; if (c > 165 && cinza) { lum[y * w + x] = c; pes[y * w + x] = 1; } }
  const A = O.borrar(lum, w, h, 12, 2), B = O.borrar(pes, w, h, 12, 2), txt = await O.svg(`<g transform="translate(${w} 0) scale(-1 1)"><text x="${w / 2 + 2}" y="84" font-family="Arial Black, Arial" font-weight="900" font-size="56" letter-spacing="4" text-anchor="middle" fill="#000" transform="rotate(-0.5 220 70)">RESGATE</text></g>`, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = ((y + y0) * l + x + x0) * 3, z = y * w + x, c = luz(fc.d[q], fc.d[q + 1], fc.d[q + 2]), cinza = Math.abs(fc.d[q] - fc.d[q + 2]) < 30; if (B[z] < 0.25 || !cinza) continue; const base = pes[z] ? c : A[z] / B[z], gasto = 0.84 + 0.16 * O.ruido(x / 3, y / 3, 1), t = (txt.d[z * 4 + 3] / 255) * gasto; for (let k = 0; k < 3; k++) fc.d[q + k] = mistura(base, 26, t); } }
const fb = O.lisa(L, 3, [255, 210, 0]); let mh = [0, 0, 0], nh = 0;
for (let i = 0; i < L * L; i++) if (mb.tem[i] && mb.M[i] > 0.6 && fc.d[i * 3] > 90) { for (let k = 0; k < 3; k++) mh[k] += fc.d[i * 3 + k]; nh++; } mh = mh.map((x) => x / nh);
const hum = new Float32Array(L * L);
for (let i = 0; i < L * L; i++) {
  const q = i * 3, [r, g, b] = [fc.d[q], fc.d[q + 1], fc.d[q + 2]], x = mb.P[q], y = mb.P[q + 1], z = mb.P[q + 2], l = luz(r, g, b), azul = suave(18, 60, b - r), suja = mb.tem[i] ? nuvem(x * 0.16, y * 0.16, z * 0.16, 5) : 0.5; let c, as, me = 0;
  const pele = r - b > 14 && l > 70 && mb.M[i] > 0.15 ? suave(14, 26, r - b) : 0;
  if (pele) { const palma = suave(0, 0.5, -Math.sign(x) * mb.N[q] * 0.8 - mb.N[q + 1] * 0.6), k = [0, 1, 2].map((n) => (fc.d[q + n] / mh[n]) ** 1.25); c = alvo.map((a, n) => k[n] * mistura(a * 0.97, a * [1.25, 1.25, 1.2][n], palma * 0.75) * 0.86); as = 0.6; c = c.map((n, j) => mistura([r, g, b][j], n, pele)); }
  else if (azul > 0.02) { const k = b / 205, s = 0.9 + (suja - 0.5) * 0.35; c = [104 * k ** 1.2 * s + 3, 17 * k ** 1.3 * s + 3, 17 * k ** 1.35 * s + 4]; c = c.map((n, j) => mistura(l * [0.9, 0.9, 0.9][j], n, azul)); as = 0.82; }
  else if (l > 95) { const s = 0.94 - 0.2 * suave(0.5, 0.75, suja), mi = 1 + 0.05 * Math.sin(x * 26 + y * 26) * Math.sin(x * 26 - y * 26); c = [l * 0.9 * s * mi, l * 0.915 * s * mi, l * 0.9 * s * mi]; as = 0.34 + 0.2 * suja; me = 0.35; }
  else { const s = 0.9 + (suja - 0.5) * 0.4, bota = y < 11 && mb.tem[i]; c = [l * s + (bota ? 3 : 0), l * s + 1, l * s + 1]; as = bota ? 0.55 : 0.78; }
  if (mb.tem[i] && y < 40 && !pele) { const p = suave(38, 4, y) * suave(0.42, 0.72, nuvem(x * 0.3, y * 0.22, z * 0.3, 5)) * 0.5; c = c.map((n, j) => mistura(n, [92, 84, 74][j], p)); as = mistura(as, 0.95, p); }
  fc.d[q] = c[0]; fc.d[q + 1] = c[1]; fc.d[q + 2] = c[2]; fb.d[q + 1] = as * 255; fb.d[q + 2] = me * 255;
}

// --- fios soltos
const fi = O.limiarFios(O.cilios(O.sangrar(await O.daBase("Business_Female_01", "opacity_color"), 150, 0.05), fios), 50, 170); { // mesma cor da cabeça por baixo, para as mechas não parecerem tiras coladas
  const m = (im, ok) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < im.l * im.a; i++) if (ok(i)) { for (let k = 0; k < 3; k++) s[k] += im.d[i * im.c + k]; n++; } return s.map((x) => x / n); }, a = m(cor, (i) => mc.tem[i] && cl.cab[i] > 0.95 && mc.P[i * 3 + 2] < -2), b = m(fi, (i) => fi.d[i * 4 + 3] > 200);
  const mf = O.mapa(fios, fi.l, { folga: 24 }); for (let i = 0; i < fi.l * fi.l; i++) { const h = mf.tem[i] ? mistura(0.35, 2.3, fioDe(mf.P[i * 3], mf.P[i * 3 + 1], mf.P[i * 3 + 2]) ** 1.6) * 0.8 : 0.8; for (let k = 0; k < 3; k++) fi.d[i * 4 + k] = mistura(a[k], fi.d[i * 4 + k] * (a[k] / b[k]), 0.5) * h; } O.cilios(fi, fios); }
O.colar(fi, await O.desenhoFiapos(245, 310, [34, 27, 23], 5, 20), 61, 40);

// --- peças de trabalho
const pecas = []; const tx = 512, ac = [];
const frente = (x, y, f = 0) => { const h = O.raio(corpo, [x, y, 60], [0, 0, -1]); return { p: O.soma(h.p, h.n, f), n: h.n }; };
{ // rádio preso no peito direito dela
  const a = frente(-8.6, 131.5), ez = O.unit([a.n[0] * 0.6, a.n[1] * 0.3, a.n[2]]), ey = O.unit(O.soma([0.05, 1, 0], ez, -O.ponto([0.05, 1, 0], ez))), ex = O.cruz(ey, ez), em = (x, y, z) => O.soma(O.soma(O.soma(a.p, ex, x), ey, y), ez, z), preso = { juntas: [["Bip01_Spine2", 1]] };
  pecas.push(O.caixa(ossos, em(0, 0, 0.0), [ex, ey, ez], [5.2, 9.2, 2.6], 0.7, [0, 0, 0.5, 0.75], preso)); // corpo
  pecas.push(O.caixa(ossos, em(0, 4.5, 0.5), [ex, ey, ez], [4.6, 1.2, 1.7], 0.35, [0.52, 0.02, 0.72, 0.1], preso));
  pecas.push(O.tubo(ossos, O.curva([em(-1.5, 4.6, 1.3), em(-1.5, 8, 1.3), em(-1.55, 13.2, 1.15)], 8), (t) => (t < 0.3 ? 0.5 : mistura(0.42, 0.3, t)), [0.52, 0.02, 0.72, 0.1], preso, { lados: 9 }));
  pecas.push(O.torno(ossos, em(0.9, 5, 1.3), [ex, O.soma([0, 0, 0], ez, -1), ey], [[0.55, 0], [0.55, 0.9], [0.48, 1.05], [0, 1.05]], [0.76, 0.02, 0.96, 0.22], preso, { lados: 14 }));
  pecas.push(O.caixa(ossos, em(0, -4.2, -0.05), [ex, ey, ez], [3.2, 2.4, 3.0], 0.3, [0.52, 0.12, 0.72, 0.3], preso)); // alça de nylon
}
{ // estetoscópio no pescoço: acompanha a gola por fora e cai dos dois lados
  const gola = (g, y, f) => { const d = [Math.sin(g), 0, Math.cos(g)], h = O.raio(corpo, O.soma([0, y, -5.5], d, 30), O.soma([0, 0, 0], d, -1)); return O.soma(h.p, h.n, f); }, r = 0.38, cai = (x, y) => frente(x, y, r + 0.05).p;
  const cam = O.curva([cai(6.2, 126.5), cai(6.6, 131), cai(7.0, 136), cai(6.9, 140.5), gola(1.25, 146.2, r + 0.15), gola(2.1, 149, r + 0.1), gola(3.14, 150, r + 0.1), gola(4.18, 149, r + 0.1), gola(5.03, 146.2, r + 0.15), cai(-6.3, 141), cai(-4.6, 137.5), cai(-3.9, 134)], 34);
  pecas.push(O.tubo(ossos, cam, r, [0.52, 0.32, 0.72, 0.5], corpo, { lados: 6 }));
  const f = frente(6.2, 124.6, 0.1), ez = f.n, ey = O.unit(O.soma([0, 1, 0], ez, -O.ponto([0, 1, 0], ez))), ex = O.cruz(ey, ez);
  pecas.push(O.torno(ossos, f.p, [ex, ey, ez], [[0, 0], [2.0, 0], [2.2, 0.15], [2.2, 0.5], [1.9, 0.75], [1.25, 0.85], [1.05, 1.15], [0.75, 1.25], [0, 1.25]], [0.76, 0.26, 0.96, 0.46], { juntas: [["Bip01_Spine1", 0.5], ["Bip01_Spine2", 0.5]] }, { lados: 18 }));
  const j = cam[cam.length - 1]; for (const s of [-1, 1]) { const e = O.curva([j, cai(-3.9 + s * 0.5, 132.6), cai(-3.9 + s * 1.9, 129), cai(-3.9 + s * 1.7, 125.4), O.soma(cai(-3.9 + s * 0.9, 123.6), [0, 0, 1], 0.3)], 11); pecas.push(O.tubo(ossos, e, 0.2, [0.76, 0.5, 0.96, 0.7], corpo, { lados: 5 })); const z = e[e.length - 1]; pecas.push(O.torno(ossos, z, [[1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, -0.1], [0.3, 0], [0.42, 0.3], [0.3, 0.65], [0, 0.75]], [0.52, 0.02, 0.72, 0.1], corpo, { lados: 10 })); }
}
const acessorio = O.juntar(...pecas);
const acCor = await O.svg(`<rect width="512" height="512" fill="#1b1c1d"/>
 <rect x="0" y="0" width="256" height="384" fill="#202122"/><rect x="26" y="20" width="204" height="120" rx="14" fill="#17181a"/><g fill="#0b0b0c">${Array.from({ length: 9 }, (_, i) => `<rect x="48" y="${32 + i * 11}" width="160" height="5" rx="2.5"/>`).join("")}</g>
 <rect x="44" y="158" width="168" height="78" rx="8" fill="#0d0e0f"/><rect x="54" y="168" width="148" height="58" rx="3" fill="#5d6a4e"/><text x="62" y="207" font-family="Consolas" font-size="30" fill="#1c2216">CH 04</text><rect x="172" y="178" width="22" height="9" fill="#1c2216"/>
 <g fill="#2f3133" stroke="#0e0e0f" stroke-width="2">${[0, 1, 2].map((i) => `<rect x="${48 + i * 56}" y="252" width="46" height="26" rx="6"/>`).join("")}${[0, 1, 2].map((i) => `<rect x="${48 + i * 56}" y="288" width="46" height="26" rx="6"/>`).join("")}</g><rect x="88" y="334" width="80" height="20" rx="3" fill="#8d8a80"/><text x="128" y="350" font-family="Arial" font-weight="700" font-size="15" text-anchor="middle" fill="#222">DUDA</text>
 <rect x="266" y="10" width="110" height="44" fill="#161718"/><rect x="266" y="61" width="110" height="93" fill="#19191a"/><g stroke="#242425" stroke-width="2">${Array.from({ length: 16 }, (_, i) => `<path d="M266 ${63 + i * 6}h110"/>`).join("")}</g>
 <rect x="266" y="163" width="110" height="94" fill="#2a2d33"/><rect x="389" y="10" width="103" height="103" fill="#232425"/><path d="M440 14v40" stroke="#c9c6bd" stroke-width="5"/>
 <rect x="389" y="133" width="103" height="103" fill="#b9bcbe"/><circle cx="440" cy="184" r="44" fill="#a9acae"/><circle cx="440" cy="184" r="26" fill="#c6c8ca"/><rect x="389" y="256" width="103" height="103" fill="#b4b7b9"/>`, tx);
const acBri = O.lisa(tx, 3, [255, 130, 0]); for (let y = 0; y < tx; y++) for (let x = 0; x < tx; x++) { const i = (y * tx + x) * 3, metal = x > 384 && y > 128 && y < 364, tela = x > 54 && x < 202 && y > 168 && y < 226, g = (O.nuvem(x / 30, y / 30, 2, 4) - 0.5) * 60; acBri.d[i + 1] = (metal ? 75 : tela ? 35 : x > 262 && y > 160 ? 105 : 150) + g; acBri.d[i + 2] = metal ? 240 : 0; }

// --- monta
const mat = O.montar(farda, { body: corpo, acessorio }, { head: cabeca, opacity: fios }), d = farda.doc;
if (rascunho) { await O.espiar(cor, rascunho + "/duda_rosto.jpg"); await O.espiar(fc, rascunho + "/duda_farda.jpg"); await O.espiar(fb, rascunho + "/duda_brilho.jpg", 600); }
await pintar(d, mat("head"), "cor", await O.png(cor), { lado: 2048, q: 84 }); await pintar(d, mat("head"), "relevo", await O.png(rel), { lado: 1024, q: 84 }); await pintar(d, mat("head"), "brilho", await O.png(bri), { lado: 512, q: 80 });
await pintar(d, mat("body"), "cor", await O.png(fc), { lado: 1536, q: 82 }); await pintar(d, mat("body"), "relevo", await O.png(fr), { lado: 1024, q: 82 }); await pintar(d, mat("body"), "brilho", await O.png(fb), { lado: 512, q: 80 });
await pintar(d, mat("opacity"), "cor", await O.png(fi), { lado: 1024, q: 84 }); recorte(mat("opacity"), 0.4).setRoughnessFactor(0.62);
await pintar(d, mat("acessorio"), "cor", await O.png(acCor), { lado: 512, q: 88 }); await pintar(d, mat("acessorio"), "brilho", await O.png(acBri), { lado: 256, q: 85 });
await gravar(d, saida);
