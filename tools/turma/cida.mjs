// Cida, zeladora, ~60 anos: rosto da Business_Female_02 envelhecido e grisalho; jaleco, calça e tênis da Medical_Female_01 tingidos de uniforme.
import { pintar, recorte, gravar, SAIDA } from "./comum.mjs";
import * as O from "./oficina.mjs";
const { lim, suave, mistura, luz, nuvem } = O, saida = process.argv[2] ?? SAIDA + "cida.glb", rascunho = process.env.RASCUNHO, L = 2048;

const roupa = await O.pessoa("Medical_Female_01"), dela = await O.pessoa("Business_Female_02"), ossos = roupa.ossos;
let corpo = roupa.partes.body, colo = roupa.partes.head, cabeca = O.reossar(dela.partes.head, ossos), fios = O.reossar(dela.partes.opacity, ossos);

const PELE = [[0, 560], [1932, 560], [1932, 935], [1590, 935], [1562, 1100], [1535, 1200], [1508, 1295], [1440, 1302], [1408, 1210], [1350, 1290], [1300, 1400], [1258, 1480], [1212, 1612], [1000, 1668], [800, 1632], [718, 1605], [640, 1440], [560, 1322], [500, 1330], [440, 1345], [405, 1200], [372, 1100], [332, 930], [0, 935]].map((p) => p.map((v) => v / 1932)); // onde a textura de cabeça é pele

// --- rosto: meio sorriso cansado, bochecha e papada mais caídas
const idade = (p) => { const [x, y, z] = p, a = Math.abs(x), s = Math.sign(x), g = (cx, cy, rx, ry) => Math.exp(-(((a - cx) / rx) ** 2) - ((y - cy) / ry) ** 2) * suave(-2, 2.5, z), q = [x, y, z], papada = g(4.1, 152.4, 1.3, 1.1), oca = g(5.2, 156.4, 1.1, 1.5), bolsa = g(3.1, 159.6, 1.2, 0.45), queixo = Math.exp(-((a / 2.4) ** 2) - ((y - 149.6) / 1.1) ** 2) * suave(-1, 3, z); q[0] += s * (papada * 0.34 - oca * 0.3); q[1] -= papada * 0.3 + queixo * 0.35 + g(4.2, 157.5, 1.4, 1.2) * 0.14; q[2] += papada * 0.12 + bolsa * 0.1 - oca * 0.1; return q; };
O.posar(cabeca, { sorriE: 0.36, sorriD: 0.3, apertaE: 0.18, apertaD: 0.18, testaSobe: 0.12 }); O.posar(fios, { apertaE: 0.18, apertaD: 0.18, testaSobe: 0.12 });
{ const [c, olhos] = O.separarOlhos(cabeca); cabeca = O.juntar(O.arredondar(O.mover(c, idade), { folga: 0.06, voltas: 2 }), olhos); }
fios = O.inflar(O.arredondar(fios, { folga: 0.06, voltas: 1 }), (p) => (p[2] > 3 && p[1] < 163.5 && Math.abs(p[0]) < 5.2 ? 0 : 0.1));
O.luzDaCabeca(fios, cabeca, 0.55);
corpo = O.arredondar(corpo, { folga: 0.2, voltas: 1, onde: (p) => Math.abs(p[0]) < 49 });

const noCabelo = (p) => (p[2] < -7.5 && p[1] > 150) || (p[1] > 146.5 && p[1] < 151.5 && p[2] < 0.5 && Math.abs(p[0]) > 5.4) || (p[1] < 155 && Math.hypot(p[0], p[2] + 4.5) > (p[1] > 146.5 && p[1] < 153.6 ? 6.35 : 7.4) && p[2] < -1.2);
{ const P = O.poligono(PELE, 512, 0); cabeca = O.recabelar(cabeca, noCabelo, (u, v) => O.noOlho(u, v) || O.naBoca(u, v) || P[Math.floor(v * 512) * 512 + Math.floor(u * 512)] > 0.5, [0.06, 0.62]); }
const mc = O.mapa(cabeca, L, { folga: 18 }), cor = await O.daBase("Business_Female_02", "head_color"), rel = O.verde(await O.daBase("Business_Female_02", "head_normal"));
const pele2 = O.poligono(PELE, L, 7);
const cl = O.classes(cor, mc, (i, u, v, c, x, y, z) => (noCabelo([x, y, z]) ? 1 : 1 - pele2[i]));

// rugas
const dos = (l) => [l, l.map(([x, y]) => [-x * 0.98, y + 0.06])], linhas = [];
const R = (l, fundo, larg, n) => dos(l).forEach((q) => linhas.push({ p: O.naPele(cabeca, q, n), fundo, larg }));
R([[1.95, 158.3], [2.75, 157], [3.3, 155.7], [3.5, 154.3]], 0.075, 0.17); R([[2.75, 154.1], [3.05, 153.1], [3, 152]], 0.06, 0.15); R([[1.75, 160.05], [2.6, 159.35], [3.6, 159.2], [4.7, 159.9]], 0.045, 0.13); R([[2, 159.3], [3.2, 158.5], [4.6, 158.9]], 0.025, 0.14);
R([[4.95, 161.4], [5.6, 162], [6.2, 162.9]], 0.042, 0.08); R([[5, 161], [5.8, 161.3], [6.5, 161.7]], 0.045, 0.08); R([[4.95, 160.6], [5.7, 160.4], [6.4, 160.3]], 0.042, 0.08); R([[4.8, 160.2], [5.5, 159.6], [6, 159.1]], 0.032, 0.08); R([[0.55, 163.4], [0.75, 164.4], [0.62, 165.4]], 0.045, 0.1);
for (const [x, d] of [[0.35, 0], [0.85, 0.05], [1.35, 0.02], [1.8, -0.15]]) R([[x, 155.75 + d], [x * 1.08, 156.5 + d]], 0.022, 0.06, 4); for (const x of [0.6, 1.2]) R([[x, 154.1], [x * 1.05, 153.6]], 0.015, 0.06, 4);
for (const [y, w, f] of [[165.9, 3.4, 0.04], [167.1, 4, 0.045], [168.3, 3.6, 0.035]]) linhas.push({ p: O.naPele(cabeca, [[-w, y - 0.25], [-w * 0.5, y + 0.15], [0, y - 0.05], [w * 0.5, y + 0.2], [w, y - 0.2]], 20), fundo: f, larg: 0.11 });
for (const [y, f] of [[150.3, 0.05], [148.4, 0.07], [146.6, 0.05]]) linhas.push({ p: O.naPele(cabeca, [[-5, y + 1.2], [-2.5, y + 0.2], [0, y - 0.1], [2.5, y + 0.25], [5, y + 1.1]], 20), fundo: f, larg: 0.16 });
for (const r of linhas) { r.fundo *= 0.5; r.larg *= 1.15; r.a = [0, 1, 2].map((k) => Math.min(...r.p.map((q) => q[k])) - 0.6); r.b = [0, 1, 2].map((k) => Math.max(...r.p.map((q) => q[k])) + 0.6); }
const alt = new Float32Array(L * L), vin = new Float32Array(L * L);
for (let i = 0; i < L * L; i++) { if (!mc.tem[i] || cl.tipo[i] || cl.cab[i] > 0.9) continue; const p = [mc.P[i * 3], mc.P[i * 3 + 1], mc.P[i * 3 + 2]]; let h = 0, s = 0; for (const r of linhas) { if (p[0] < r.a[0] || p[1] < r.a[1] || p[2] < r.a[2] || p[0] > r.b[0] || p[1] > r.b[1] || p[2] > r.b[2]) continue; const w = [0, 1, 2].map((k) => p[k] + (O.ruido(p[0] * 2.5 + k * 9, p[1] * 2.5, p[2] * 2.5) - 0.5) * 0.16), [d, t] = O.ateLinha(w, r.p), f = Math.sin(Math.PI * lim(t * 0.94 + 0.03)) ** 0.6, e = Math.exp(-((d / r.larg) ** 2)) * f; h -= r.fundo * e - r.fundo * 0.35 * Math.exp(-(((d - r.larg * 1.9) / r.larg) ** 2)) * f; s += (r.fundo / 0.06) * Math.exp(-((d / (r.larg * 0.9)) ** 2)) * f; }
  const fina = 1 - Math.abs(O.ruido(p[0] * 5.5, p[1] * 9, p[2] * 5.5) * 2 - 1), fina2 = 1 - Math.abs(O.ruido(p[0] * 11 + 5, p[1] * 7, p[2] * 9) * 2 - 1); h -= (fina ** 6 * 0.006 + fina2 ** 6 * 0.004) * (1 - cl.cab[i]); alt[i] = h; vin[i] = Math.min(1, s); }
// cor: pele morena clara castigada, manchas de sol, vasinhos, olheira; batom fora
let soma = [0, 0, 0], ns = 0;
for (let i = 0; i < L * L; i++) { if (!mc.tem[i] || cl.tipo[i]) continue; const q = i * 3, [r, g, b] = [cor.d[q], cor.d[q + 1], cor.d[q + 2]], x = mc.P[q], y = mc.P[q + 1], z = mc.P[q + 2], a = Math.abs(x), l = luz(r, g, b), cab = cl.cab[i];
  const labio = z > 4.5 && a < 3 && y > 153.4 && y < 156.6 ? suave(1.55, 1.95, r / (g + 1)) : 0, R0 = mistura(r, l * 1.42, labio * 0.85), G0 = mistura(g, l * 0.86, labio * 0.85), B0 = mistura(b, l * 0.78, labio * 0.85);
  const m = (nuvem(x * 0.8, y * 0.8, z * 0.8, 5) - 0.5) * 2, [dg, sg] = O.graos(x * 1.5 + 3, y * 1.5, z * 1.5), mancha = sg > 0.76 ? suave(0.3, 0.14 + sg * 0.06, dg + (O.ruido(x * 7, y * 7, z * 7) - 0.5) * 0.2) * (sg - 0.5) * (y > 156 || y < 149 ? 1 : 0.5) : 0, rubor = Math.exp(-(((a - 3.9) / 1.6) ** 2) - ((y - 157.9) / 1.5) ** 2) * 0.5 + Math.exp(-((x / 0.9) ** 2) - ((y - 157.9) / 0.9) ** 2) * 0.45, olheira = Math.exp(-(((a - 3) / 1.6) ** 2) - ((y - 159.8) / 0.6) ** 2), veia = (1 - Math.abs(O.ruido(x * 4, y * 4, z * 4) * 2 - 1)) ** 12 * rubor;
  const k = (0.9 + m * 0.06) * (1 - vin[i] * 0.24) * (1 - mancha * 0.34) * (1 - olheira * 0.15), p = [R0 * 0.93 * k + rubor * 4, G0 * 0.865 * k * (1 - rubor * 0.07 - veia * 0.12), B0 * 0.8 * k * (1 - rubor * 0.07 - veia * 0.1) + olheira * 4];
  const t = lim((l - 40) / 150), cinza = mistura(58, 226, t ** 0.9) * (0.9 + 0.22 * nuvem(x * 0.5 + 8, y * 0.35, z * 0.5, 3)), raiz = suave(0.35, 0.05, t), c = [cinza * mistura(1, 0.93, raiz), cinza * mistura(0.985, 0.9, raiz), cinza * mistura(0.96, 0.86, raiz)];
  for (let n = 0; n < 3; n++) cor.d[q + n] = mistura(p[n], c[n], cab); if (cab < 0.05 && z > 2 && y > 155.5 && y < 160 && a > 2.5) { soma = soma.map((s, n) => s + cor.d[q + n]); ns++; } }
const alvo = soma.map((s) => s / ns);
O.palpebras(cor, rel, cabeca, { borda: [70, 48, 40], sombra: 0.97 }); O.avivarBoca(cor, { dente: 0.86 }); O.avivarOlho(cor, { iris: [74, 44, 24], claro: 0.99, rosado: 1.2 });
O.gravarRelevo(rel, alt, 54, 1.15); O.relevoFios(rel, cor, cl.cab, 0.012);
const bri = O.brilhoCabeca(cor, mc, cl, { pele: 0.6, fio: 0.66, velha: 1 });

// --- mechas grisalhas
const fi = O.limiarFios(O.cilios(O.sangrar(await O.daBase("Business_Female_02", "opacity_color"), 150, 0.05), fios), 45, 165);
for (let i = 0; i < fi.d.length; i += 4) { const l = luz(fi.d[i], fi.d[i + 1], fi.d[i + 2]); if (l < 22) continue; const t = lim((l - 40) / 150), c = mistura(58, 226, t ** 0.9) * 0.98, r = suave(0.35, 0.05, t); fi.d[i] = c * mistura(1, 0.93, r); fi.d[i + 1] = c * mistura(0.985, 0.9, r); fi.d[i + 2] = c * mistura(0.96, 0.86, r); }

// --- uniforme
const fc = await O.daBase("Medical_Female_01", "body_color"), fr = O.verde(await O.daBase("Medical_Female_01", "body_normal")), fb = O.lisa(L, 3, [255, 215, 0]), mb = O.mapa(corpo, L), rb = new Float32Array(L * L); let mh = [0, 0, 0], nh = 0;
const ehPele = (i) => { const q = i * 3; return suave(26, 44, fc.d[q] - fc.d[q + 2]); }; for (let i = 0; i < L * L; i++) if (mb.tem[i] && ehPele(i) > 0.9) { for (let k = 0; k < 3; k++) mh[k] += fc.d[i * 3 + k]; nh++; } mh = mh.map((x) => x / nh);
for (let i = 0; i < L * L; i++) { const q = i * 3, [r, g, b] = [fc.d[q], fc.d[q + 1], fc.d[q + 2]], x = mb.P[q], y = mb.P[q + 1], z = mb.P[q + 2], a = Math.abs(x), l = luz(r, g, b), s = mb.tem[i] ? nuvem(x * 0.15, y * 0.15, z * 0.15, 5) : 0.5, pl = a > 20 ? ehPele(i) : 0; let c, as = 0.84;
  if (y < 9.2 && !pl) { const sola = y < 1.9; c = sola ? [l * 0.72, l * 0.7, l * 0.66] : [l * 0.2 + 6, l * 0.21 + 7, l * 0.25 + 9]; as = sola ? 0.8 : 0.55; } // tênis preto de trabalho
  else if (l < 135 || b - r > 22 || (a < 12 && ehPele(i) > 0.4) || (a < 6.5 && y > 126 && y < 141 && z > 0 && l < 178)) c = [l * 0.3 + 118, l * 0.3 + 117, l * 0.3 + 113]; // camiseta cinza por baixo
  else { const calca = y < 78 || (y < 90 && Math.hypot(x, z) < 0), k = (l / 225) ** 1.25 * (0.95 + (s - 0.5) * 0.12), fio = 1 + (O.ruido(x * 22, y * 22, z * 22) - 0.5) * 0.07, w = calca ? [66, 80, 102] : [139, 172, 201], ds = suave(0.52, 0.74, nuvem(x * 0.22 + 4, y * 0.22, z * 0.22, 5)); c = w.map((v, n) => v * k * fio * mistura(1, [0.95, 0.95, 0.94][n], ds)); }
  if (y < 30 && !pl) { const p = suave(30, 3, y) * suave(0.45, 0.72, nuvem(x * 0.35, y * 0.25, z * 0.35, 5)) * 0.4; c = c.map((v, n) => mistura(v, [104, 97, 86][n], p)); }
  if (pl) { const mao = suave(48, 54, a), m = (nuvem(x * 0.7, y * 0.7, z * 0.7, 4) - 0.5) * 2, [dg, sg] = O.graos(x * 0.95, y * 0.95, z * 0.95 + 4), ma = sg > 0.55 ? suave(0.34, 0.14, dg + (O.ruido(x * 6, y * 6, z * 6) - 0.5) * 0.2) * (sg - 0.4) * suave(0.1, 0.6, mb.N[q + 1] + mb.N[q + 2] * 0.4) : 0, ve = (1 - Math.abs(O.ruido(x * 1.1 + 3, y * 1.1, z * 1.1) * 2 - 1)) ** 10 * suave(0, 0.5, mb.N[q + 1]); rb[i] = ve * 0.05 * (0.4 + mao * 0.6) - (1 - Math.abs(O.ruido(x * 7, y * 7, z * 7) * 2 - 1)) ** 6 * 0.012; c = c.map((v, n) => mistura(v, alvo[n] * ([r, g, b][n] / mh[n]) ** 1.25 * 0.95 * (1 + m * 0.07) * (1 - ma * 0.5) * (1 - ve * [0.13, 0.05, 0][n]), pl)); as = mistura(as, 0.62, pl); }
  for (let n = 0; n < 3; n++) fc.d[q + n] = c[n]; fb.d[q + 1] = lim(as + (s - 0.5) * 0.1) * 255; }
O.gravarRelevo(fr, rb, 30, 1);

// --- camiseta por baixo, óculos, crachá e molho de chaves
const gola = (z) => 146.2 - 0.32 * (z + 2) - 0.2 * Math.max(0, z + 1), decote = (p) => gola(p[2]) - p[1]; // linha da gola: mais baixa na frente
let camiseta = O.cortar(O.filtrar(colo, (a, b, c, m) => m[1] < 152), decote); camiseta = O.inflar(camiseta, (p) => mistura(-0.35, 0.2, suave(137, 140.5, p[1]))) // embaixo mergulha atrás do resto da camiseta, que é do corpo
 ; for (let i = 0; i < camiseta.n; i++) { camiseta.uv[i * 2] = mistura(0.02, 0.48, lim(camiseta.pos[i * 3] / 24 + 0.5)); camiseta.uv[i * 2 + 1] = mistura(0.02, 0.48, lim((150 - camiseta.pos[i * 3 + 1] + Math.max(0, -camiseta.pos[i * 3 + 2]) * 0.3) / 18)); } for (const f of camiseta.alvos) f.fill(0);
const pecas = [camiseta]; { const n = 40, anel = []; for (let k = 0; k < n; k++) { const g = (k / n) * Math.PI * 2, d = [Math.sin(g), 0, Math.cos(g)]; let y = 146, h; for (let t = 0; t < 5; t++) { h = O.raio(colo, O.soma([0, y, -5.5], d, 30), O.soma([0, 0, 0], d, -1)) ?? h; y = mistura(y, gola(h.p[2]), 0.7); } anel.push(O.soma([h.p[0], y, h.p[2]], d, 0.4)); } pecas.push(O.tubo(ossos, anel, [0.18, 0.72], [0.02, 0.545, 0.48, 0.56], colo, { lados: 6, fecha: true })); }
const cab = { juntas: [["Bip01_Head", 1]] }, lentes = [];
for (const s of [-1, 1]) { const aro = []; for (let k = 0; k < 28; k++) { const g = (k / 28) * Math.PI * 2, c = Math.cos(g), n = Math.sin(g), sx = Math.sign(c) * Math.abs(c) ** 0.72 * 2.55, sy = Math.sign(n) * Math.abs(n) ** 0.78 * (n > 0 ? 1.6 : 1.85); aro.push([s * (3.3 + sx), 160.55 + sy, 6.25 - 0.045 * (3.3 + sx) ** 1.9 - 0.08 * sy * -1]); }
  pecas.push(O.tubo(ossos, aro, 0.12, [0.52, 0.02, 0.72, 0.2], cab, { lados: 6, fecha: true }));
  const c = [s * 3.3, 160.5, 6.02], pts = [{ p: c, t: [0.5, 0.5] }, ...aro.map((p) => ({ p, t: [0.5, 0.5] }))], f = aro.flatMap((_, k) => (s > 0 ? [0, k + 1, ((k + 1) % 28) + 1] : [0, ((k + 1) % 28) + 1, k + 1])); lentes.push(O.peca(ossos, pts, f, cab, 80));
  const lado = (y, z, f2) => { const h = O.raio(cabeca, [s * 30, y, z], [-s, 0, 0]); return [h.p[0] + s * f2, y, z]; }; pecas.push(O.tubo(ossos, O.curva([[s * 5.82, 161.5, 4.95], [s * 6.5, 161.6, 4.2], lado(161.6, 2, 0.2), lado(161.5, 0.4, -0.15), lado(161.4, -1, -0.5)], 9), [0.07, 0.16], [0.52, 0.02, 0.72, 0.2], cab, { lados: 6, cima: () => [0, 1, 0] }));
  pecas.push(O.tubo(ossos, O.curva([[s * 1.0, 160.1, 6.05], [s * 1.05, 159.8, 5.6], [s * 1.2, 159.5, 5.35]], 5), 0.06, [0.52, 0.02, 0.72, 0.2], cab, { lados: 5 })); }
pecas.push(O.tubo(ossos, O.curva([[-0.95, 161.35, 6.1], [-0.4, 161.75, 6.5], [0.4, 161.75, 6.5], [0.95, 161.35, 6.1]], 8), 0.11, [0.52, 0.02, 0.72, 0.2], cab, { lados: 6 }));
const frente = (x, y, f = 0) => { const h = O.raio(corpo, [x, y, 60], [0, 0, -1]); return { p: O.soma(h.p, h.n, f), n: h.n }; }, eixos = (n) => { const ez = O.unit(n), ey = O.unit(O.soma([0, 1, 0], ez, -O.ponto([0, 1, 0], ez))); return [O.cruz(ey, ez), ey, ez]; };
{ const a = O.apoio(corpo, 8.4, 124.5, 5.4, 8.2, 0.25), e = a.e, pr = O.presoEm(corpo, a.p); pecas.push(O.caixa(ossos, a.p, e, [5.4, 8.2, 0.22], 0.45, [0.02, 0.63, 0.25, 0.98], pr)); pecas.push(O.caixa(ossos, O.soma(O.soma(a.p, e[1], 4.3), e[2], 0.06), e, [1.1, 1.9, 0.4], 0.25, [0.75, 0.02, 0.97, 0.2], pr, { pontas: 2 })); }
{ const a = frente(-11.5, 98.2, 0.3), pr = { juntas: [["Bip01_Pelvis", 0.75], ["Bip01_R_Thigh", 0.25]] }, e = eixos([a.n[0], 0, a.n[2]]), P = (x, y, z) => O.soma(O.soma(O.soma(a.p, e[0], x), e[1], y), e[2], z); const roda = (c, r, n) => Array.from({ length: n }, (_, k) => P(c[0] + Math.sin((k / n) * 6.2832) * r, c[1] + Math.cos((k / n) * 6.2832) * r, c[2]));
  pecas.push(O.tubo(ossos, roda([0, 1.2, 0.1], 0.75, 12), 0.13, [0.75, 0.24, 0.97, 0.42], pr, { lados: 5, fecha: true })); pecas.push(O.tubo(ossos, roda([0, -0.9, 0.16], 1.45, 18), 0.09, [0.75, 0.24, 0.97, 0.42], pr, { lados: 5, fecha: true }));
  [[-24, 0.02, 4.9, 0], [-10, 0.24, 5.6, 1], [3, 0.46, 5.2, 0], [14, 0.14, 5.9, 1], [29, 0.36, 4.6, 0]].forEach(([g, z, c, t]) => { const r = (g * Math.PI) / 180, dx = [Math.cos(r), Math.sin(r)], dy = [Math.sin(r), -Math.cos(r)], E = (v) => O.soma(O.soma([0, 0, 0], e[0], v[0]), e[1], v[1]), K = (k) => P(dy[0] * 1.45 + dy[0] * k, -0.9 + dy[1] * 1.45 + dy[1] * k, z + 0.1), ex = E(dx), ey = E([-dy[0], -dy[1]]), uv = t ? [0.75, 0.46, 0.97, 0.66] : [0.52, 0.24, 0.72, 0.42]; pecas.push(O.caixa(ossos, K(0.75), [ex, ey, e[2]], [1.9, 1.7, 0.2], 0.72, uv, pr, { pontas: 2 })); pecas.push(O.caixa(ossos, K(0.75 + c / 2), [ex, ey, e[2]], [0.62, c - 1, 0.16], 0.15, uv, pr, { pontas: 2 })); pecas.push(O.caixa(ossos, O.soma(K(c - 0.1), ex, 0.38), [ex, ey, e[2]], [0.55, 1.1, 0.13], 0.1, uv, pr, { pontas: 1 })); }); }
const acessorio = O.juntar(...pecas), TX = 1024;
const ac = await O.svg(`<rect width="1024" height="1024" fill="#333"/><rect width="512" height="620" fill="#a9a8a4"/><g stroke="#aaa79d" stroke-width="3">${Array.from({ length: 50 }, (_, i) => `<path d="M0 ${530 + i * 2}h512" opacity=".18"/>`).join("")}</g>
 <rect x="522" y="10" width="226" height="210" fill="#3b2a20"/><rect x="522" y="236" width="226" height="210" fill="#b08d4c"/><rect x="758" y="10" width="246" height="206" fill="#8f9395"/><rect x="758" y="236" width="246" height="206" fill="#a3a6a8"/><rect x="758" y="462" width="246" height="226" fill="#9c9fa0"/>
 <rect x="10" y="636" width="256" height="376" fill="#e7e5df"/><rect x="18" y="676" width="238" height="52" fill="#2a2522"/><g fill="#8b8982">${[0, 1, 2, 3, 4].map((i) => `<rect x="44" y="${760 + i * 24}" width="${180 - (i % 3) * 34}" height="7"/>`).join("")}</g><g fill="#3c3b38">${Array.from({ length: 34 }, (_, i) => `<rect x="${60 + i * 5}" y="910" width="${1 + ((i * 7) % 3)}" height="52"/>`).join("")}</g><rect x="118" y="646" width="40" height="12" rx="6" fill="#55534e"/>`, TX);
const ab = O.lisa(TX, 3, [255, 200, 0]); for (let y = 0; y < TX; y++) for (let x = 0; x < TX; x++) { const i = (y * TX + x) * 3, n = nuvem(x / 40, y / 40, 1, 4) - 0.5, metal = x > 752 || (x > 516 && y > 230 && y < 452), aro = x > 516 && x < 752 && y < 228, cr = x < 270 && y > 626; ab.d[i + 1] = metal ? 85 + n * 110 : aro ? 70 + n * 30 : cr ? 90 + n * 50 : 222; ab.d[i + 2] = metal ? 235 : 0; const t = (1 + n * (metal ? 0.5 : 0.14)) * (x < 512 && y < 620 ? 1 + (O.ruido(x / 2, y / 2, 4) - 0.5) * 0.1 : 1); for (let k = 0; k < 3; k++) ac.d[(y * TX + x) * 4 + k] *= t; }

// --- monta
const mat = O.montar(roupa, { body: corpo, acessorio, glasses: O.juntar(...lentes) }, { head: cabeca, opacity: fios }), d = roupa.doc;
if (rascunho) { await O.espiar(cor, rascunho + "/cida_rosto.jpg", 1400); await O.espiar(fc, rascunho + "/cida_roupa.jpg"); }
await pintar(d, mat("head"), "cor", await O.png(cor), { lado: 2048, q: 76 }); await pintar(d, mat("head"), "relevo", await O.png(rel), { lado: 1024, q: 80 }); await pintar(d, mat("head"), "brilho", await O.png(bri), { lado: 512, q: 80 });
await pintar(d, mat("body"), "cor", await O.png(fc), { lado: 1536, q: 76 }); await pintar(d, mat("body"), "relevo", await O.png(fr), { lado: 1024, q: 82 }); await pintar(d, mat("body"), "brilho", await O.png(fb), { lado: 512, q: 78 });
await pintar(d, mat("opacity"), "cor", await O.png(fi), { lado: 1024, q: 84 }); recorte(mat("opacity"), 0.4).setRoughnessFactor(0.68);
await pintar(d, mat("acessorio"), "cor", await O.png(ac), { lado: 512, q: 88 }); await pintar(d, mat("acessorio"), "brilho", await O.png(ab), { lado: 256, q: 85 });
mat("glasses").setAlphaMode("BLEND").setBaseColorFactor([0.86, 0.92, 0.95, 0.09]).setRoughnessFactor(0.05).setMetallicFactor(0);
await gravar(d, saida);
