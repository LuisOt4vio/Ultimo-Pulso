// Bento, eletricista, ~45 anos. Cabeça e cinto de Construction_Male_01, corpo e capacete de Construction_Male_07 (Rocketbox, mesmo esqueleto).
// TURMA_BASE=<pasta das pessoas> node tools/turma/bento.mjs [saida.glb]
import { abrir, pintar, material, gravar, BASE, SAIDA } from "./comum.mjs";
import { ler, ilhas, alargarOmbros, arredondar, escrever, vertices, raio, unit, soma, suave, limite, mistura } from "./malha.mjs";
import { abrirRelevo, abrirTinta, paraSharp, ondeFica, pintarPontos, peleViva, borrar, tintaLisa, detalhe, somarRelevo, ruido, luz } from "./tinta.mjs";
const corpo = await abrir("Construction_Male_07"), A = ler(corpo, (m) => m === "body" || m === "helmet"), B = ler(await abrir("Construction_Male_01"), (m) => m === "head" || m === "tools"), pega = (L, m) => L.tris.filter((t) => t.mat === m);
let corpoT = pega(A, "body"), capacete = pega(A, "helmet"), cabeca = pega(B, "head"), cinto = pega(B, "tools");

// Cinto por cima do colete: cada ponto que ficou dentro do pano sai para fora, na direção do eixo do corpo.
const tronco = corpoT.filter((t) => t.v.every((v) => v.p[1] > 76 && v.p[1] < 118 && Math.abs(v.p[0]) < 26));
const empurra = (p) => { const d = unit([p[0], 0, p[2]]), r = raio(tronco, [0, p[1], 0], d, { fundo: true }); return r ? r.t - Math.hypot(p[0], p[2]) : -9; };
cinto = arredondar(cinto, { folga: -1, voltas: 1, minimo: 4, forca: 0.6, pode: (t) => t.v.every((v) => v.u[0] > 0.5) && t.v.some((v) => Math.abs(v.p[0]) < 15) });
for (const v of vertices(cinto)) v.fora = empurra(v.p);
for (const v of vertices(cinto)) if (v.fora > -0.9) v.p = soma(v.p, unit([v.p[0], 0, v.p[2]]), v.fora + 0.9);

// Os braços caem rente ao quadril: sai a chave azul, as ferramentas ficam mais chatas e ele ganha ombros um pouco mais largos.
cinto = ilhas(cinto).filter((g) => { const v = vertices(g), x = v.reduce((s, q) => s + q.p[0], 0) / v.length, z = v.reduce((s, q) => s + q.p[2], 0) / v.length; return !(x > 15 && Math.abs(z + 1.7) < 2.5 && v.every((q) => q.u[0] < 0.5)); }).flat();
for (const v of vertices(cinto)) { const x = Math.abs(v.p[0]), lim = 18.6; if (x > lim) v.p = [Math.sign(v.p[0]) * (lim + (x - lim) * 0.45), v.p[1], v.p[2]]; }
for (const v of vertices(cinto)) { const e = empurra(v.p); if (e > -0.6 && v.p[1] > 86) v.p = soma(v.p, unit([v.p[0], 0, v.p[2]]), e + 0.6); } // e nada volta para dentro do colete
alargarOmbros(corpo, corpoT, 1.7);

cabeca = arredondar(cabeca, { folga: 0.045, voltas: 2, minimo: 0.5, pode: (t) => t.v.some((v) => v.p[1] < 172) && !t.v.every((v) => v.w.Bip01_MTongue) && t.v.every((v) => v.u[1] > 0.2 || v.u[0] > 0.2) });
capacete = arredondar(capacete, { folga: 0.035, voltas: 2, minimo: 1.5 });
corpoT = arredondar(corpoT, { folga: 0.26, voltas: 1, minimo: 1.5 });
escrever(corpo, [...corpoT, ...cabeca, ...capacete, ...cinto], B.formas);

// --- rosto
const C1 = `${BASE}Construction_Male_01/`, C7 = `${BASE}Construction_Male_07/`, L = 2048, rosto = await abrirTinta(C1 + "head_color.png", L), rel = await abrirRelevo(C1 + "head_normal.png", L), onde = ondeFica(cabeca, L);
let pelo = new Float32Array(L * L);
for (let i = 0; i < L * L; i++) { if (!onde.m[i]) continue; const r = rosto.d[i * 3], b = rosto.d[i * 3 + 2], y = onde.p[i * 3 + 1], z = onde.p[i * 3 + 2], sat = (r - b) / (r + 1), barba = suave(168, 166, y) * suave(151, 154.5, y) * suave(0, 3, z), cab = Math.max(suave(168, 172, y) * suave(9, 4, z), suave(160, 163, y) * suave(-1, -3, z)), sob = suave(169.4, 170, y) * suave(173, 172, y) * suave(7, 8, z); pelo[i] = Math.max(barba * suave(0.44, 0.27, sat), Math.max(cab, sob) * suave(0.48, 0.3, sat)); }
{ const d = borrar(pelo, L, 16); for (let i = 0; i < L * L; i++) { const y = onde.p[i * 3 + 1], z = onde.p[i * 3 + 2]; pelo[i] = Math.max(pelo[i], 0.8 * suave(0.5, 0.78, d[i]) * suave(165, 163, y) * suave(1, 3, z)); } } // falhas da barba na mandíbula
pelo = borrar(pelo, L, 2);
pintarPontos(rosto, onde, (c, [x, y, z], i, m) => {
  const h = pelo[i], l = luz(rosto, i), barba = suave(168, 165.5, y) * suave(0, 3, z); let o = c;
  // barba grisalha: escura no geral, prata no queixo e fio a fio
  if (barba && h > 0.02) { const prata = limite(0.2 + 0.4 * suave(3.2, 0.6, Math.abs(Math.abs(x) - 2.3)) * suave(159.5, 157, y) + ruido(x * 3, y * 1.2, z * 3) * 0.2), k = limite((l - 0.3) / 0.5), esc = [26 + 84 * k, 20 + 67 * k, 15 + 53 * k], cla = [66 + 146 * k, 60 + 137 * k, 54 + 127 * k]; o = mistura(o, mistura(esc, cla, prata), limite(h * 1.25) * barba); }
  else if (h > 0.02 && y > 166) { const tem = suave(173.5, 168, y) * 0.3; o = mistura(o, [Math.max(o[0], l * 255 * 1.5), Math.max(o[1], l * 255 * 1.46), Math.max(o[2], l * 255 * 1.42)], tem * h); }
  // pele: manchas leves, sol no nariz e nas maçãs, mais escura sob a barba
  const s = 1 - h, n = ruido(x * 0.9, y * 0.9, z * 0.9) * 0.5 + ruido(x * 3.1, y * 3.1, z * 3.1) * 0.3, rosado = (suave(3, 0.4, Math.hypot(x, y - 166)) + 0.6 * suave(2.6, 0.3, Math.hypot(Math.abs(x) - 4.4, y - 165.6))) * suave(7, 9, z);
  return [o[0] * (1 + s * (n * 0.045 - 0.05)), o[1] * (1 + s * (n * 0.06 - 0.075 - rosado * 0.06)), o[2] * (1 + s * (n * 0.06 - 0.1 - rosado * 0.05))];
});
const pv = peleViva(rosto, rel, cabeca, { cabelo: pelo, olhosY: 168.6 }), mHead = material(corpo, "head");
await pintar(corpo, mHead, "cor", paraSharp(rosto), { lado: 2048, q: 80 }); await pintar(corpo, mHead, "relevo", paraSharp(rel), { lado: 1024, q: 82 }); await pintar(corpo, mHead, "brilho", paraSharp(pv.brilho), { lado: 512, q: 80 });

// --- roupa e mãos
const M = 2048, roupa = await abrirTinta(C7 + "body_color.png", M), relR = await abrirRelevo(C7 + "body_normal.png", M), ehMao = (t) => t.v.some((v) => Object.entries(v.w).some(([o, k]) => /Hand|Finger/.test(o) && k > 0.3)), ehPe = (t) => t.v.every((v) => v.p[1] < 14), ondeR = ondeFica(corpoT, M, { marca: (t) => ehMao(t) ? 2 : ehPe(t) ? 3 : 1 }), brR = tintaLisa(M, [0, 220, 0]);
const media = (t, o, ok) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < t.w * t.w; i += 3) if (o.m[i] && ok(i)) { for (let e = 0; e < 3; e++) s[e] += t.d[i * 3 + e]; n++; } return s.map((x) => x / n); };
const pele = (i) => roupa.d[i * 3] > roupa.d[i * 3 + 2] * 1.15 && ondeR.m[i] === 2, corMao = media(roupa, ondeR, pele), corCara = media(rosto, onde, (i) => pelo[i] < 0.05 && onde.p[i * 3 + 1] > 150 && onde.p[i * 3 + 1] < 156 && onde.p[i * 3 + 2] > 2), ganho = corCara.map((x, e) => (x / corMao[e]) * 0.96);
pintarPontos(roupa, ondeR, (c, [x, y, z], i, m) => {
  const n = ruido(x * 0.25, y * 0.25, z * 0.25) * 0.6 + ruido(x * 1.1, y * 1.1, z * 1.1) * 0.4, g = i * 3 + 1;
  if (m === 2 && pele(i)) { brR.d[g] = 150; return c.map((v, e) => v * ganho[e] * (1 + n * 0.05)); }
  if (m === 3 && !(c[2] > c[0] * 1.3)) { brR.d[g] = 150 + n * 30; return c.map((v) => v * 1.1); }
  const azul = c[2] > c[0] * 1.3, faixa = Math.abs(c[0] - c[2]) < 38 && c[0] > 105, l = luz(roupa, i) * 255;
  if (faixa) { brR.d[g] = 92; return c; }
  const sujo = suave(0.05, 0.7, n) * (azul ? suave(70, 20, y) * 0.5 + 0.18 : 0.16);
  if (azul) { brR.d[g] = 215; return mistura(mistura(c, [l, l, l], 0.34).map((v) => v * 0.72), [52, 45, 38], sujo); }
  brR.d[g] = 190; return mistura(mistura(c, [l, l, l], 0.1).map((v, e) => v * [0.93, 0.86, 0.8][e]), [70, 48, 34], sujo);
});
{ const d = detalhe(roupa, 2); somarRelevo(relR, d, 1.6); }
const mBody = material(corpo, "body"); await pintar(corpo, mBody, "cor", paraSharp(roupa), { lado: 1024, q: 84 }); await pintar(corpo, mBody, "relevo", paraSharp(relR), { lado: 1024, q: 78 }); await pintar(corpo, mBody, "brilho", paraSharp(brR), { lado: 512, q: 78 });

// --- capacete usado: plástico com riscos e poeira
const cap = await abrirTinta(C7 + "helmet_color.png", 1024), ondeC = ondeFica(capacete, 1024), brC = tintaLisa(1024, [0, 95, 0]);
pintarPontos(cap, ondeC, (c, [x, y, z], i) => { const n = ruido(x * 0.5, y * 0.5, z * 0.5) * 0.5 + ruido(x * 2.2, y * 2.2, z * 2.2) * 0.3, risco = suave(0.8, 0.9, ruido(x * 0.7 + y * 0.3, y * 6, z * 7)), pre = c[0] < 60; brC.d[i * 3 + 1] = pre ? 170 : 92 + 45 * n + risco * 70; if (pre) return c; const l = luz(cap, i) * 255; return mistura(mistura(c, [l, l, l], 0.08).map((v, e) => v * [0.94, 0.88, 0.82][e] * (1 + n * 0.07)), [96, 74, 58], limite(suave(0.1, 0.6, n) * 0.25 + risco * 0.35)); });
const mCap = material(corpo, "helmet"); await pintar(corpo, mCap, "cor", paraSharp(cap), { lado: 1024, q: 84 }); await pintar(corpo, mCap, "relevo", paraSharp(await abrirRelevo(C7 + "helmet_normal.png", 512)), { lado: 512, q: 80 }); await pintar(corpo, mCap, "brilho", paraSharp(brC), { lado: 256, q: 80 });

// --- cinto de couro
const fer = await abrirTinta(C1 + "tools_color.png", 1024), brF = tintaLisa(1024, [0, 165, 0]);
for (let i = 0; i < 1024 * 1024; i++) { const c = [0, 1, 2].map((e) => fer.d[i * 3 + e]), cinza = Math.max(...c) - Math.min(...c) < 22 && c[0] > 95, couro = c[0] > c[2] * 1.5 && (i % 1024) > 500; if (cinza) { brF.d[i * 3 + 1] = 90; brF.d[i * 3 + 2] = 210; } else if (couro) for (let e = 0; e < 3; e++) fer.d[i * 3 + e] *= [0.66, 0.58, 0.5][e]; }
const mF = material(corpo, "tools") ?? corpo.createMaterial("tools"); await pintar(corpo, mF, "cor", paraSharp(fer), { lado: 512, q: 82 }); await pintar(corpo, mF, "relevo", paraSharp(await abrirRelevo(C1 + "tools_normal.png", 512)), { lado: 512, q: 78 }); await pintar(corpo, mF, "brilho", paraSharp(brF), { lado: 256, q: 78 });
await gravar(corpo, process.argv[2] ?? SAIDA + "bento.glb");
