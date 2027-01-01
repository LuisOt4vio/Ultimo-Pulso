// Nino, entregador, ~20 anos. Male_Adult_17 (Rocketbox) sem o cavanhaque, jaqueta verde-azulada sem marca e mochila térmica modelada aqui.
// TURMA_BASE=<pasta das pessoas> node tools/turma/nino.mjs [saida.glb]
import { abrir, pintar, material, gravar, sharp, BASE, SAIDA } from "./comum.mjs";
import { ler, arredondar, escrever, vertices, raio, unit, soma, menos, vezes, cruz, dot, tam, suave, limite, mistura, superficie, curva, copiarPesos, normais } from "./malha.mjs";
import { abrirRelevo, abrirTinta, paraSharp, ondeFica, pintarPontos, peleViva, borrar, tintaLisa, detalhe, somarRelevo, ruido, luz } from "./tinta.mjs";
const doc = await abrir("Male_Adult_17"), A = ler(doc), N = A.formas, pasta = `${BASE}Male_Adult_17/`, jovem = `${BASE}Construction_Male_07/`;
let corpo = A.tris.filter((t) => t.mat === "body"), cabeca = A.tris.filter((t) => t.mat === "head");
const olho = (t) => t.v.some((v) => (v.w.Bip01_LEye ?? 0) + (v.w.Bip01_REye ?? 0) > 0.6), ehBone = (t) => { const u = (t.v[0].u[0] + t.v[1].u[0] + t.v[2].u[0]) / 3, v = (t.v[0].u[1] + t.v[1].u[1] + t.v[2].u[1]) / 3; return !olho(t) && ((v < 0.3 && u > 0.2) || (v > 0.745 && (u < 0.31 || u > 0.67))); };

// pálpebra um tiquinho mais baixa: o olhar arregalado da base fica natural (piscar continua fechando certinho)
const PE = N.indexOf("piscaE"), PD = N.indexOf("piscaD"), baixa = 0.13;
for (const v of vertices(cabeca)) if (v.m) for (const q of [PE, PD]) for (let e = 0; e < 3; e++) { v.p[e] += v.m[q * 3 + e] * baixa; v.m[q * 3 + e] *= 1 - baixa; }

// ------------------------------------------------------------------ mochila
corpo = arredondar(corpo, { folga: 0.2, voltas: 1, minimo: 1.4 }); // antes da mochila: as alças assentam na roupa já arredondada
const tronco = corpo.filter((t) => t.v.every((v) => (v.w.Bip01_L_UpperArm ?? 0) + (v.w.Bip01_R_UpperArm ?? 0) + (v.w.Bip01_L_Forearm ?? 0) + (v.w.Bip01_R_Forearm ?? 0) < 0.75 && v.p[1] > 88 && Math.abs(v.p[0]) < 24));
const preso = { Bip01_Spine2: 1 }, meiaL = 17, meiaF = 11.5, raioQ = 3.4, zc = -25.4, y0 = 102, alto = 42;
// contorno de cantos redondos; começa no meio da face encostada nas costas (a emenda fica escondida)
const contorno = (() => { const pts = [], L = meiaL - raioQ, F = meiaF - raioQ, arco = (cx, cz, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + (k / 4) * (Math.PI / 2); pts.push([cx + Math.cos(a) * raioQ, cz + Math.sin(a) * raioQ, Math.cos(a), Math.sin(a)]); } }, reta = (a, b, n) => { for (let k = 1; k < n; k++) pts.push([...mistura(a.slice(0, 2), b, k / n), a[2], a[3]]); };
  pts.push([0, meiaF, 0, 1]); reta([0, meiaF, 0, 1], [-L, meiaF], 2); arco(-L, F, Math.PI / 2); reta([-meiaL, F, -1, 0], [-meiaL, -F], 3); arco(-L, -F, Math.PI); reta([-L, -meiaF, 0, -1], [L, -meiaF], 5); arco(L, -F, 1.5 * Math.PI); reta([meiaL, -F, 1, 0], [meiaL, F], 3); arco(L, F, 0); reta([L, meiaF, 0, 1], [0, meiaF], 2); pts.push([0, meiaF, 0, 1]);
  let s = 0; pts.forEach((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p[4] = s; }); pts.forEach((p) => (p[4] /= s)); pts.volta = s; return pts; })(), C = contorno.length - 1;
const fofo = (x, y, z) => ruido(x * 0.09, y * 0.09, z * 0.09) * 0.5; // pano grosso nunca é chapa reta
const anel = (j, inset, y, u) => { const [x, z, nx, nz] = contorno[j], costas = nz > 0.9 ? 0.4 : 1, f = -inset + fofo(x, y, z) * costas; return { p: [x + nx * f, y, zc + z + nz * f], u, w: preso }; };
const perfil = [[alto, 1.5], [alto - 0.5, 0.45], [alto - 1.5, 0], [alto - 4, -0.45], [alto - 6.6, -0.5], [alto - 7.1, -0.35], [alto - 7.25, 0.15], [alto - 9, 0], [alto * 0.62, -0.55], [alto * 0.38, -0.6], [alto * 0.15, -0.2], [1.5, 0], [0.5, 0.5], [0, 1.6]], VP = 0.42;
const saco = superficie("acessorio", perfil.length - 1, C, (_, __, i, j) => anel(j, perfil[i][1], y0 + perfil[i][0], [1 - contorno[j][4], 0.002 + (1 - perfil[i][0] / alto) * (VP - 0.004)]), { vira: true });
const tampo = (y, inset, sobe, u0, vira) => superficie("acessorio", 3, C, (k, _, i, j) => { const e = 1 - k, [x, z, nx, nz] = contorno[j], X = (x - nx * inset) * e, Z = (z - nz * inset) * e; return { p: [X + (i ? 0 : nx * fofo(x, y, z)), y + sobe * (1 - e * e) + (i ? fofo(X, y, Z) * 0.5 : 0), zc + Z + (i ? 0 : nz * fofo(x, y, z) * (nz > 0.9 ? 0.4 : 1))], u: [u0 + ((X + meiaL) / (2 * meiaL)) * 0.34, 0.45 + ((Z + meiaF) / (2 * meiaF)) * 0.23], w: preso }; }, { vira });
// vivo (cordão costurado) nas bordas
const vivo = (h, inset) => superficie("acessorio", C, 5, (_, b, i) => { const [x, z, nx, nz] = contorno[i], a = b * Math.PI * 2, f = -inset + fofo(x, y0 + h, z) * (nz > 0.9 ? 0.4 : 1), r = 0.42; return { p: [x + nx * (f + Math.cos(a) * r), y0 + h + Math.sin(a) * r, zc + z + nz * (f + Math.cos(a) * r)], u: [contorno[i][4], 0.9 + b * 0.02], w: preso }; }, { vira: true });
/** Fita acolchoada que assenta na roupa. caminho: pontos já na superfície; larg(t), alt(t) em cm. */
function fita(caminho, larg, alt, n, v0, { solta = false } = {}) {
  const c = curva(caminho.map((x) => x.p)), nn = curva(caminho.map((x) => x.n)), sec = [[-0.5, -0.15], [-0.5, 0.55], [-0.4, 0.95], [0, 1.08], [0.4, 0.95], [0.5, 0.55], [0.5, -0.15]];
  return superficie("acessorio", n, sec.length - 1, (t, b, i, j) => { const p = c(t), g = unit(menos(c(Math.min(1, t + 0.01)), c(Math.max(0, t - 0.01)))), nr = unit(nn(t)), lado = unit(cruz(g, nr)), cima = unit(cruz(lado, g)), L = larg(t), q = soma(p, lado, sec[j][0] * L), h = solta ? null : raio(tronco, soma(q, cima, 5), vezes(cima, -1)), base = h && Math.abs(h.t - 5) < 2.2 ? h.p : q; return { p: soma(base, cima, 0.3 + sec[j][1] * alt(t)), u: [t * 0.95, v0 + b * 0.07], w: preso }; }, { vira: true });
}
const caixinha = (centro, ex, ey, ez, [a, b, c], r = 0.25) => { const f = (s, t) => [Math.sign(Math.cos(s)) * Math.abs(Math.cos(s)) ** t, Math.sign(Math.sin(s)) * Math.abs(Math.sin(s)) ** t]; return superficie("acessorio", 6, 12, (i, j) => { const [cp, sp] = f(-Math.PI / 2 + i * Math.PI, 0.35), [cl, sl] = f(j * Math.PI * 2, 0.35); return { p: soma(soma(soma(centro, ex, (a / 2) * cp * cl), ey, (b / 2) * cp * sl), ez, (c / 2) * sp), u: [0.8 + j * 0.1, 0.72 + i * 0.1], w: preso }; }, { vira: false }); };
const extras = [], alcas = [];
for (const s of [-1, 1]) {
  const cam = [], poe = (o, d) => { const h = raio(tronco, o, unit(d), { fundo: true }); if (h) cam.push({ p: h.p, n: h.n }); };
  for (const [g, x] of [[14, 11.5], [34, 12], [58, 12.8], [82, 13.4], [106, 13.5], [130, 13.2], [150, 13], [168, 13.4]]) poe([s * x, 132, -1], [0, Math.sin((g * Math.PI) / 180), -Math.cos((g * Math.PI) / 180)]);
  for (const [y, a] of [[123, 46], [116.5, 62], [112, 82], [109.5, 104], [108, 126]]) poe([0, y, -1], [s * Math.sin((a * Math.PI) / 180), 0, Math.cos((a * Math.PI) / 180)]);
  cam.push({ p: [s * 13.4, 106.8, -13], n: unit([s * 0.7, 0, -0.5]) }, { p: [s * 12, 106, -17], n: unit([s, 0, -0.2]) }); // some na costura da mochila
  const n = cam.length, corta = 8.6 / n, larg = (t) => 2.5 + 3.3 * suave(corta + 0.05, corta - 0.02, t) * suave(-0.1, 0.1, t), alt = (t) => 0.38 + 0.75 * suave(corta + 0.04, corta - 0.02, t);
  const al = fita(cam, larg, alt, 34, 0.7); alcas.push(...al);
  const c = curva(cam.map((x) => x.p)), nn = curva(cam.map((x) => x.n)), k = corta + 0.02, g = unit(menos(c(k + 0.01), c(k - 0.01))), no = unit(nn(k)), la = unit(cruz(g, no)); alcas.push(...caixinha(soma(c(k), no, 0.95), la, g, unit(cruz(la, g)), [4, 2.6, 1]));
}
{ // tira do peito, com fecho
  const cam = []; for (const a of [-46, -32, -16, 0, 16, 32, 46]) { const h = raio(tronco, [0, 129.5 - Math.cos((a * Math.PI) / 90) * 0.5, 0], [Math.sin((a * Math.PI) / 180), 0, Math.cos((a * Math.PI) / 180)], { fundo: true }); if (h) cam.push({ p: h.p, n: h.n }); }
  alcas.push(...fita(cam, () => 2, () => 0.3, 16, 0.7)); const m = curva(cam.map((x) => x.p))(0.5); alcas.push(...caixinha(soma(m, [0, 0, 1], 0.95), [1, 0, 0], [0, 1, 0], [0, 0, 1], [4.6, 2.8, 1]));
}
copiarPesos(alcas, tronco, { k: 5 });
for (const v of vertices(alcas)) { const k = suave(-9, -13, v.p[2]); if (k) { for (const o in v.w) v.w[o] *= 1 - k; v.w.Bip01_Spine2 = (v.w.Bip01_Spine2 ?? 0) + k; } }
{ // pegador em cima e fivelas do lado
  const y = y0 + alto, pg = [[-7, y - 0.4, zc + 5], [-6, y + 2.2, zc + 5], [-2.5, y + 3.6, zc + 5], [2.5, y + 3.6, zc + 5], [6, y + 2.2, zc + 5], [7, y - 0.4, zc + 5]].map((p) => ({ p, n: unit([p[0], 6, 0]) })); extras.push(...fita(pg, () => 2.6, () => 0.7, 14, 0.7, { solta: true }), ...fita(pg.map((q) => ({ ...q, n: vezes(q.n, -1) })), () => 2.6, () => 0.05, 14, 0.7, { solta: true }));
  for (const s of [-1, 1]) { const b = (yy, d) => ({ p: [s * (meiaL + d), y0 + yy, zc - 2], n: [s, 0, 0] }); extras.push(...fita([b(alto - 2.5, 0.35), b(alto - 7, 0.55), b(alto - 9, 0.15), b(22, 0.45), b(12, 0.45)], () => 2.6, () => 0.28, 10, 0.7, { solta: true }), ...caixinha([s * (meiaL + 0.95), y0 + alto - 11.5, zc - 2], [0, 0, 1], [0, 1, 0], [s, 0, 0], [3.8, 4.4, 1.1])); }
}
const bag = normais([...saco, ...tampo(y0 + alto, 1.5, 0.9, 0, false), ...tampo(y0, 1.6, -0.3, 0.36, true), ...vivo(alto - 0.35, 0.55), ...vivo(0.35, 0.65), ...extras, ...alcas], 48);

// ------------------------------------------------------------------ malha
cabeca = [...arredondar(cabeca.filter(ehBone), { folga: 0.045, voltas: 2, minimo: 0.8 }), ...cabeca.filter((t) => !ehBone(t))];
cabeca = arredondar(cabeca, { folga: 0.045, voltas: 2, minimo: 0.5, pode: (t) => !ehBone(t) && (t.v[0].u[0] > 0.2 || t.v[0].u[1] > 0.4) });
escrever(doc, [...corpo, ...cabeca, ...bag], N);

// ------------------------------------------------------------------ rosto
const L = 2048, rosto = await abrirTinta(pasta + "head_color.png", L), rel = await abrirRelevo(pasta + "head_normal.png", L), liso = await abrirTinta(jovem + "head_color.png", L), relLiso = await abrirRelevo(jovem + "head_normal.png", L), onde = ondeFica(cabeca, L, { marca: (t) => olho(t) ? 2 : ehBone(t) ? 3 : 1 }), T = L * L;
const pano = new Float32Array(T), cav = new Float32Array(T), pelo = new Float32Array(T);
for (let i = 0; i < T; i++) { const m = onde.m[i]; if (!m) continue; if (m === 3) { pano[i] = 1; continue; } const x = Math.abs(onde.p[i * 3]), y = onde.p[i * 3 + 1], z = onde.p[i * 3 + 2], v = Math.floor(i / L) / L; if (v < 0.3 || m === 2) continue;
  cav[i] = suave(10.5, 5.2, x + Math.max(0, 9 - z) * 0.5) * suave(164.9, 164.2, y + Math.max(0, x - 1.6) * 0.1) * suave(147, 153, y) * suave(0, 5, z); pelo[i] = suave(0.3, 0.17, luz(rosto, i)) * Math.max(suave(160, 162, y) * suave(7.5, 5.5, z), suave(169.3, 169.9, y) * suave(173, 172, y)) * (1 - cav[i]); }
// pele por baixo do cavanhaque: cor espalhada das bochechas, detalhe (poros, lábios) do rosto liso, que usa o mesmo recorte
const grande = (t, ok, r) => { const p = new Float32Array(T); for (let i = 0; i < T; i++) p[i] = ok(i) ? 1 : 0; const d = borrar(p, L, r); const m = [0, 1, 2].map((e) => { const a = new Float32Array(T); for (let i = 0; i < T; i++) a[i] = p[i] * t.d[i * 3 + e]; const b = borrar(a, L, r); for (let i = 0; i < T; i++) b[i] = d[i] > 1e-5 ? b[i] / d[i] : 0; return b; }); m.d = d; return m; };
const peleOk = (i) => onde.m[i] === 1 && Math.floor(i / L) / L > 0.3 && luz(rosto, i) > 0.36 && cav[i] < 0.98 && pelo[i] < 0.1 && onde.p[i * 3 + 1] > 149 && onde.p[i * 3 + 2] > 1, perto = grande(rosto, peleOk, 58), longe = grande(rosto, peleOk, 190), espalha = perto.map((a, e) => a.map((v, i) => longe[e][i] + (v - longe[e][i]) * suave(0.02, 0.6, perto.d[i]))), base = grande(liso, (i) => onde.m[i] === 1 && Math.floor(i / L) / L > 0.3, 58);
pintarPontos(rosto, onde, (c, [x, y, z], i, m) => {
  if (m === 2) return c.map((v, e) => v * [0.86, 0.85, 0.84][e]);
  if (m === 3) { const l = Math.min(luz(rosto, i) * 255, 34), n = ruido(x * 0.8, y * 0.8, z * 0.8); return [l * 0.72 + 5 + n * 2, l * 1.02 + 9 + n * 2, l * 1.04 + 10 + n * 2]; }
  let o = c; const k = cav[i]; if (k) { const n = [0, 1, 2].map((e) => espalha[e][i] * limite(liso.d[i * 3 + e] / (base[e][i] + 1), 0.25, 1.5) * [0.97, 0.95, 0.95][e]), labio = suave(1.1, 1.3, (liso.d[i * 3] / (liso.d[i * 3 + 1] + 1)) / (base[0][i] / (base[1][i] + 1))) * suave(4.2, 3, Math.abs(x)) * suave(157, 159, y), sombra = suave(162, 158, y) * 0.07; o = mistura(c, n.map((v, e) => v * (1 - sombra * [1, 0.95, 0.8][e]) * (1 - labio * [0.13, 0.26, 0.24][e])), k); }
  const s = 1 - pelo[i], n = ruido(x * 0.9, y * 0.9, z * 0.9) * 0.5 + ruido(x * 3.1, y * 3.1, z * 3.1) * 0.3, rosado = (0.8 * suave(2.6, 0.4, Math.hypot(x, y - 166)) + 0.7 * suave(2.8, 0.3, Math.hypot(Math.abs(x) - 4.4, y - 165.4))) * suave(7, 9, z);
  return [o[0] * (1 + s * n * 0.04), o[1] * (1 + s * (n * 0.06 - rosado * 0.05)), o[2] * (1 + s * (n * 0.06 + 0.1 - rosado * 0.02))];
});
for (let i = 0; i < T; i++) if (cav[i]) for (let e = 0; e < 3; e++) rel.d[i * 3 + e] += (relLiso.d[i * 3 + e] - rel.d[i * 3 + e]) * cav[i];
const pv = peleViva(rosto, rel, cabeca, { cabelo: borrar(pelo, L, 2), pano, olhosY: 168.6, forcaPoro: 0.85 }), mH = material(doc, "head");
await pintar(doc, mH, "cor", paraSharp(rosto), { lado: 2048, q: 80 }); await pintar(doc, mH, "relevo", paraSharp(rel), { lado: 1024, q: 82 }); await pintar(doc, mH, "brilho", paraSharp(pv.brilho), { lado: 512, q: 80 });

// ------------------------------------------------------------------ roupa
const roupa = await abrirTinta(pasta + "body_color.png", L), relR = await abrirRelevo(pasta + "body_normal.png", L), parte = (t) => t.v.some((v) => Object.entries(v.w).some(([o, k]) => /Hand|Finger/.test(o) && k > 0.3)) ? 2 : t.v.every((v) => v.p[1] < 13) ? 3 : 1, ondeR = ondeFica(corpo, L, { marca: parte }), brR = tintaLisa(L, [0, 215, 0]);
for (let y = Math.floor(0.478 * L); y < 0.506 * L; y++) for (let x = Math.floor(0.512 * L); x < 0.57 * L; x++) { const i = (y * L + x) * 3; if (roupa.d[i] > 34 && Math.abs(roupa.d[i] - roupa.d[i + 2]) < 60) for (let e = 0; e < 3; e++) roupa.d[i + e] = 23 + ((x * 7 + y * 13) % 5); } // marca da jaqueta
pintarPontos(roupa, ondeR, (c, [x, y, z], i, m) => {
  const n = ruido(x * 0.25, y * 0.25, z * 0.25) * 0.6 + ruido(x * 1.1, y * 1.1, z * 1.1) * 0.4, g = i * 3 + 1, l = luz(roupa, i) * 255, u = (i % L) / L, v = Math.floor(i / L) / L;
  if (m === 2 && c[0] > c[2] * 1.15) { brR.d[g] = 148; return [c[0] * 0.93, c[1] * 0.93, c[2] * 0.9]; }
  if (m === 3) { brR.d[g] = 140; return mistura(c, [70, 62, 52], limite(0.14 + suave(0, 0.7, n) * 0.25)).map((q) => q * 0.86); }
  const capuz = m === 1 && v < 0.19 && u > 0.3 && u < 0.7 && !(Math.abs(u - 0.5) < 0.022); if (capuz || (c[2] > c[0] * 1.6 && c[2] > c[1] * 1.15)) { brR.d[g] = 168 + n * 22; const k = Math.min(l, 62 + (l - 62) * 0.25) / 62; return [9 + 11 * k, 20 + 62 * k, 24 + 58 * k].map((q) => q * (1 - suave(0.1, 0.7, n) * 0.12)); } // náilon verde-azulado
  const painel = l > 110 && u > 0.33 && u < 0.67 && v > 0.19; if (painel) { const ziper = Math.abs(u - 0.4965) < 0.006 && v < 0.6; brR.d[g] = ziper ? 110 : 225; if (ziper) return c.map((q) => q * 0.8); const k = l / 185; return mistura([62 * k, 72 * k, 74 * k], [60, 52, 44], suave(0.1, 0.7, n) * 0.25); }
  brR.d[g] = y < 92 ? 225 : 200; return y < 92 ? c.map((q) => q * (1 - n * 0.1)) : c;
});
somarRelevo(relR, detalhe(roupa, 2), 2); const mB = material(doc, "body");
await pintar(doc, mB, "cor", paraSharp(roupa), { lado: 1024, q: 84 }); await pintar(doc, mB, "relevo", paraSharp(relR), { lado: 1024, q: 78 }); await pintar(doc, mB, "brilho", paraSharp(brR), { lado: 512, q: 78 });

// ------------------------------------------------------------------ pano da mochila (desenhado em cm)
const W = 1024, kx = W / contorno.volta, ky = (VP * W) / alto, meioX = W / 2, caixa = (x, y, w, h, extra) => `<rect x="${meioX + x * kx}" y="${y * ky}" width="${w * kx}" height="${h * ky}" ${extra}/>`, svg = (s, f) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="100%" height="100%" fill="${f}"/>${s}</svg>`)).removeAlpha().raw().toBuffer(), faixaY = 28.6;
const ponto = (w = 2.2, c = "#7d8684") => `fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="5 3"`, letra = (c) => `<text x="${meioX}" y="${20.6 * ky}" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="${3.4 * ky}" letter-spacing="1" text-anchor="middle" fill="${c}">ENTREGAS</text>`;
const corS = await svg(`<rect width="${W}" height="${7.2 * ky}" fill="#1d4f4c"/><rect y="${7.2 * ky}" width="${W}" height="5" fill="#0c0f10"/><rect y="${faixaY * ky}" width="${W}" height="${2.8 * ky}" fill="#a9adaa"/>${letra("#aeb4b0")}${caixa(-12, 11.5, 24, 14, ponto(1.6))}${caixa(-12, 33, 24, 6.5, ponto(1.6))}<rect y="${6.1 * ky}" width="${W}" height="0.1" ${ponto(1.6, "#4f8a84")}/><rect y="${0.69 * W}" width="${W}" height="${0.1 * W}" fill="#232829"/><path d="M0 ${0.707 * W}H${W}M0 ${0.763 * W}H${W}" ${ponto(1.6)}/><rect x="${0.78 * W}" y="${0.7 * W}" width="${0.2 * W}" height="${0.15 * W}" fill="#141617"/><rect y="${0.44 * W}" width="${0.35 * W}" height="${0.25 * W}" fill="#1d4f4c"/><rect y="${0.89 * W}" width="${W}" height="40" fill="#121516"/>`, "#2c3233");
const altS = await svg(`<rect y="${7.1 * ky}" width="${W}" height="7" fill="#303030"/><rect y="${faixaY * ky}" width="${W}" height="${2.8 * ky}" fill="#9a9a9a"/>${caixa(-12.6, 10.9, 25.2, 15.2, 'rx="8" fill="#a8a8a8" stroke="#404040" stroke-width="3"')}${caixa(-12.6, 32.4, 25.2, 7.7, 'rx="8" fill="#a8a8a8" stroke="#404040" stroke-width="3"')}${letra("#c0c0c0")}${caixa(-12, 11.5, 24, 14, ponto(2, "#d8d8d8"))}${caixa(-12, 33, 24, 6.5, ponto(2, "#d8d8d8"))}<path d="M0 ${0.707 * W}H${W}M0 ${0.763 * W}H${W}" ${ponto(2, "#d8d8d8")}/>`, "#808080");
const corB = tintaLisa(W, [0, 0, 0]), relB = tintaLisa(W, [128, 128, 255]), brB = tintaLisa(W, [0, 205, 0]), altB = new Float32Array(W * W);
for (let i = 0; i < W * W; i++) { const x = i % W, y = Math.floor(i / W), r = corS[i * 3], n = ruido(x * 0.02, y * 0.02, 5) * 0.6 + ruido(x * 0.09, y * 0.09, 9) * 0.4, trama = ((x >> 1) + (y >> 1)) % 2 ? 0.5 : -0.5, claro = r > 130, plast = x > 0.78 * W && y > 0.7 * W && y < 0.86 * W, suja = suave(0.05, 0.7, n) * (0.15 + 0.3 * suave(0.28 * W, VP * W, y) * (y < VP * W)); const c = mistura([corS[i * 3], corS[i * 3 + 1], corS[i * 3 + 2]].map((v) => v * (1 + n * 0.14 + (plast ? 0 : trama * 0.1))), [74, 66, 56], suja); corB.d.set(c, i * 3); brB.d[i * 3 + 1] = plast ? 100 : claro ? 88 : 205 + n * 20; altB[i] = (altS[i * 3] / 255) * 1.3 + (plast ? 0 : trama * 0.05) + (ruido(x * 0.035, y * 0.02, 2) + ruido(x * 0.08, y * 0.05, 4) * 0.5) * (plast ? 0 : 1.1); }
somarRelevo(relB, borrar(altB, W, 1), 1.5); const mA = material(doc, "acessorio");
await pintar(doc, mA, "cor", paraSharp(corB), { lado: 1024, q: 82 }); await pintar(doc, mA, "relevo", paraSharp(relB), { lado: 1024, q: 74 }); await pintar(doc, mA, "brilho", paraSharp(brB), { lado: 512, q: 78 });
await gravar(doc, process.argv[2] ?? SAIDA + "nino.glb");
