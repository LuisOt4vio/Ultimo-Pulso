// Téo, técnico de som. Male_Adult_04 (Rocketbox) com o cabelo afro refeito em tufos de cachos e um fone grande em volta do pescoço.
// TURMA_BASE=<pasta das pessoas> node tools/turma/teo.mjs [saida.glb]
import { abrir, pintar, material, gravar, recorte, sharp, BASE, SAIDA } from "./comum.mjs";
import { ler, arredondar, escrever, vertices, raio, unit, soma, menos, vezes, cruz, dot, tam, suave, limite, mistura, superficie, curva, copiarPesos, normais, sorteio } from "./malha.mjs";
import { abrirRelevo, abrirTinta, paraSharp, ondeFica, pintarPontos, peleViva, borrar, tintaLisa, detalhe, somarRelevo, ruido, luz } from "./tinta.mjs";
const doc = await abrir("Male_Adult_04"), A = ler(doc), N = A.formas, pasta = `${BASE}Male_Adult_04/`, L = 2048, T = L * L, r01 = sorteio(4), entre = (a, b) => a + (b - a) * r01();
let corpo = A.tris.filter((t) => t.mat === "body"), cabeca = A.tris.filter((t) => t.mat === "head");
const rosto = await abrirTinta(pasta + "head_color.png", L), rel = await abrirRelevo(pasta + "head_normal.png", L);
const PE = N.indexOf("piscaE"), PD = N.indexOf("piscaD"), baixa = 0.12; for (const v of vertices(cabeca)) if (v.m) for (const q of [PE, PD]) for (let e = 0; e < 3; e++) { v.p[e] += v.m[q * 3 + e] * baixa; v.m[q * 3 + e] *= 1 - baixa; }

// ------------------------------------------------------------------ cabelo
// quanto cada ponto da cabeça é cabelo (pela cor borrada), fora barba e sobrancelha
const claro = (() => { const a = new Float32Array(T); for (let i = 0; i < T; i++) a[i] = luz(rosto, i); return borrar(a, L, 7); })(), lugar = (x, y, z) => Math.max(suave(172.4, 174, y), suave(6.5, 4.5, z) * suave(167.5, 169.5, y), suave(1.6, 0.2, z) * suave(158.5, 161, y));
const ehCabelo = (p, u) => lugar(...p) * suave(0.34, 0.2, claro[limite(Math.round(u[1] * L), 0, L - 1) * L + limite(Math.round(u[0] * L), 0, L - 1)]), meio = [0, 171.5, -1.5];
cabeca = arredondar(cabeca, { folga: 0.075, voltas: 2, minimo: 0.6, pode: (t) => t.v[0].u[0] > 0.2 || t.v[0].u[1] > 0.4 });
const naBoca = (t) => t.v[0].u[0] < 0.36 && t.v[0].u[1] < 0.4 && t.v.every((v) => v.u[1] < 0.4) && t.v.some((v) => v.u[0] < 0.2 || v.u[1] < 0.13), pele = cabeca.filter((t) => !naBoca(t));
for (const v of vertices(pele)) v.cab = ehCabelo(v.p, v.u);
{ // o miolo encolhe um pouco e perde o "capacete" da testa; quem faz o contorno são os tufos. Média com os vizinhos para não abrir fresta
  const C = new Map(), k = (p) => p.map((x) => Math.round(x * 200)).join(); for (const v of vertices(pele)) { const q = C.get(k(v.p)) ?? { s: 0, n: 0 }; q.s += v.cab; q.n++; C.set(k(v.p), q); }
  for (const v of vertices(pele)) { const q = C.get(k(v.p)), c = q.s / q.n; if (c < 0.02) continue; const d = menos(v.p, meio), frente = suave(6, 11, v.p[2]) * suave(174, 178, v.p[1]); v.p = soma(v.p, unit(d), -c * (0.95 + frente * 1.3 + 0.35 * suave(9, 12, Math.abs(v.p[0])))); }
}
const tufos = []; {
  const alvo = pele.filter((t) => t.v.every((v) => v.cab > (v.p[1] < 166 ? 0.5 : 0.12))), area = alvo.map((t) => tam(cruz(menos(t.v[1].p, t.v[0].p), menos(t.v[2].p, t.v[0].p))) / 2), total = area.reduce((a, b) => a + b, 0), TUFOS = 1180; let acc = 0, prox = 0; const passo = total / TUFOS;
  const ordem = alvo.map((t, i) => [t, area[i]]); for (const [t, a] of ordem) { acc += a; while (prox < acc) { prox += passo * entre(0.7, 1.3);
    let u = r01(), v = r01(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, mix = (f) => f(t.v[0]).map((x, i) => x * w + f(t.v[1])[i] * u + f(t.v[2])[i] * v), p = mix((q) => q.p), cab = t.v[0].cab * w + t.v[1].cab * u + t.v[2].cab * v, fora = unit(mistura(unit(mix((q) => q.n)), unit(menos(p, meio)), 0.5));
    const qq = unit([entre(-1, 1), entre(-1, 1), entre(-1, 1)]), tg = unit(soma(qq, fora, -dot(qq, fora))), lean = entre(0.35, 1.25), eixo = unit(soma(vezes(fora, Math.cos(lean)), tg, Math.sin(lean))), lado = unit(cruz(eixo, soma(fora, tg, 0.01))), e = entre(0.75, 1.2) * (0.42 + 0.58 * suave(0.2, 0.9, cab)) * (0.62 + 0.38 * suave(163, 172, p[1])), c = 2.9 * e, l = 1.55 * e, base = soma(p, eixo, -0.5 * e), cel = Math.floor(r01() * 16), cx = (cel % 4) / 4, cy = Math.floor(cel / 4) / 4, esp = r01() < 0.5;
    const V = (s, h) => { const P = soma(soma(base, lado, s * l), eixo, h * c); return { p: P, n: unit(mistura(unit(menos(P, meio)), fora, 0.35)), u: [cx + 0.004 + (esp ? 0.242 : 0) + (esp ? -1 : 1) * ((s + 1) / 2) * 0.242, cy + 0.246 - h * 0.242], w: t.v[0].w, m: null }; }, a0 = V(-1, 0), b0 = V(1, 0), c0 = V(1, 1), d0 = V(-1, 1);
    tufos.push({ v: [a0, b0, c0], mat: "opacity" }, { v: [a0, c0, d0], mat: "opacity" }); } }
}
// 16 tufos desenhados fio a fio: espirais apertadas que se abrem na ponta
const cacho = (() => { const S = 1024, c = S / 4; let s = ""; for (let q = 0; q < 16; q++) { const X = (q % 4) * c, Y = Math.floor(q / 4) * c; let g = ""; for (let f = 0; f < 60; f++) { const fundo = f < 22, x0 = c / 2 + entre(-1, 1) * c * 0.2, ang = entre(-0.75, 0.75), alt = c * entre(0.5, fundo ? 0.72 : 0.93), raioC = entre(3.2, 8), voltas = entre(5, 10), fase = entre(0, 6.28), N2 = Math.round(voltas * 9); let d = ""; for (let i = 0; i <= N2; i++) { const t = i / N2, a = fase + t * voltas * 6.283, rr = raioC * (0.5 + t * 0.7), y = c - 3 - t * alt + Math.sin(a) * rr * 0.75, x = x0 + Math.sin(ang) * t * alt * 0.62 + Math.cos(a) * rr; d += (i ? "L" : "M") + limite(x, 4, c - 4).toFixed(1) + " " + limite(y, 4, c - 1).toFixed(1); } const k = fundo ? entre(6, 13) : entre(12, 40) * (r01() < 0.14 ? 1.7 : 1); g += `<path d="${d}" fill="none" stroke="rgb(${k * 1.12 | 0},${k * 0.86 | 0},${k * 0.7 | 0})" stroke-width="${entre(1.5, 2.5).toFixed(1)}" stroke-linejoin="round"/>`; } s += `<svg x="${X}" y="${Y}" width="${c}" height="${c}">${g}</svg>`; } return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${s}</svg>`)).ensureAlpha().raw().toBuffer(); });
const fios = { w: 1024, c: 4, d: Float32Array.from(await cacho()) }; for (let i = 0; i < 1024 * 1024; i++) { const al = fios.d[i * 4 + 3], k = suave(150, 40, al); for (let e = 0; e < 3; e++) fios.d[i * 4 + e] = Math.min(fios.d[i * 4 + e], 90) * (1 - k) + [26, 20, 16][e] * k; fios.d[i * 4 + 3] = Math.max(3, al); /* a borda do fio nunca clareia */ }

// ------------------------------------------------------------------ fone no pescoço
corpo = arredondar(corpo, { folga: 0.38, voltas: 1, minimo: 1.7 });
const gola = corpo.filter((t) => t.v.every((v) => v.p[1] > 128 && Math.abs(v.p[0]) < 20)), rigido = { Bip01_Spine2: 1 }, polar = (g, R) => [Math.sin(g) * R, -Math.cos(g) * -1 * R - 1], chao = (x, z) => raio(gola, [x, 175, z], [0, -1, 0])?.p[1] ?? 148, GR = Math.PI / 180;
const Q = { couro: [0, 0], plastico: [0.5, 0], metal: [0, 0.5], anel: [0.5, 0.5] }, uvQ = (q, a, b) => [Q[q][0] + 0.02 + limite(a) * 0.46, Q[q][1] + 0.02 + limite(b) * 0.46];
// arco: de um lado ao outro passando pela nuca, deitado sobre o capuz
const arcoR = (g) => 10.4 + 2.3 * Math.sin(g) ** 2 + 1.7 * suave(-0.1, 0.5, Math.cos(g)), base = []; for (let k = 0; k <= 28; k++) { const g = (60 + (k / 28) * 240) * GR, [x, z] = polar(g, arcoR(g)); base.push({ g, x, z, y: Math.max(chao(x, z), chao(x * 1.07, z * 1.07), chao(x * 0.93, z * 0.93)) }); }
{ // arco é peça dura: um plano inclinado apoiado nos pontos mais altos do capuz
  const m = (f) => base.reduce((s, b) => s + f(b), 0) / base.length, mz = m((b) => b.z), my = m((b) => b.y), k = m((b) => (b.z - mz) * (b.y - my)) / m((b) => (b.z - mz) ** 2), falta = Math.max(...base.map((b) => b.y - my - k * (b.z - mz))); for (const b of base) b.y = my + k * (b.z - mz) + falta * 0.4;
}
const trilho = curva(base.map((b) => [b.x, b.y + 1.05, b.z])), faixa = (q, sec, n, t0, t1, vr = 1) => superficie("acessorio", n, sec.length - 1, (t, b, i, j) => { const k = t0 + (t1 - t0) * t, p = trilho(k), g = unit(menos(trilho(Math.min(1, k + 0.01)), trilho(Math.max(0, k - 0.01)))), fora = unit(cruz(g, [0, 1, 0])), F = dot(fora, [p[0], 0, p[2] + 1]) > 0 ? fora : vezes(fora, -1), fim = q === "metal" ? 1 : Math.sqrt(limite(Math.min(t, 1 - t) / 0.035, 0.12)); return { p: soma(soma(p, F, sec[j][0] * fim), [0, 1, 0], sec[j][1] * fim), u: uvQ(q, (t * vr) % 1.0001, b), w: rigido }; });
const oval = (a, b, cx, n = 10, e = 0.6) => Array.from({ length: n + 1 }, (_, i) => { const w = (i / n) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); return [cx + Math.sign(c) * Math.abs(c) ** e * a, Math.sign(s) * Math.abs(s) ** e * b]; });
const fone = [...faixa("plastico", oval(0.42, 1.45, 0.3, 8), 24, 0.1, 0.9), ...faixa("couro", oval(0.66, 1.2, -0.42, 8, 0.85), 22, 0.17, 0.83), ...faixa("metal", oval(0.16, 0.75, 0.2, 6), 9, 0, 0.16), ...faixa("metal", oval(0.16, 0.75, 0.2, 6), 9, 0.84, 1)];
for (const s of [-1, 1]) {
  // conchas deitadas no peito, sobre a lapela: baixas o bastante para o queixo nunca encostar quando a cabeça tomba
  const cx = s * 11.4, cy = 144.6, peito = (x, y) => raio(gola, [x, y, 0], [0, 0, 1], { fundo: true })?.p ?? [x, y, 11], dx = menos(peito(cx + 2.6, cy), peito(cx - 2.6, cy)), dy = menos(peito(cx, cy + 2.6), peito(cx, cy - 2.6)), nr = unit(mistura(unit(cruz(dx, dy)), [s * 0.12, 0.42, 0.9], 0.45)), ax = unit(cruz([0, 1, 0], nr)), az = unit(cruz(ax, nr)), meioC = peito(cx, cy); let sobe = -99;
  const noDisco = (r, a) => soma(vezes(ax, Math.cos(a) * r), az, Math.sin(a) * r); for (let a = 0; a < 6.28; a += 0.4) for (const r of [0, 1.5, 3.5]) { const h = raio(gola, soma(soma(meioC, noDisco(r, a)), nr, 9), vezes(nr, -1)); if (h) sobe = Math.max(sobe, 9 - h.t); }
  const centro = soma(meioC, nr, sobe - 0.45), giro = (q, perfil, n = 20) => superficie("acessorio", perfil.length - 1, n, (i, b, a, j) => { const [r, h] = perfil[a]; return { p: soma(soma(centro, noDisco(r, b * Math.PI * 2)), nr, h), u: uvQ(q, b, i), w: rigido }; });
  fone.push(...giro("couro", [[2.1, 0.5], [2.7, 0.02], [3.3, 0], [3.8, 0.35], [3.92, 0.85], [3.7, 1.3], [3.3, 1.35]]), ...giro("plastico", [[3.2, 1.2], [3.62, 1.32], [3.68, 1.7], [3.5, 2.1], [3.05, 2.35], [2.75, 2.4]]), ...giro("anel", [[2.78, 2.3], [2.72, 2.53], [2.5, 2.53], [2.45, 2.32]]), ...giro("plastico", [[2.48, 2.34], [1.9, 2.44], [1, 2.48], [0.02, 2.48]]));
  // garfo que segura a concha e sobe até o arco
  const fim = trilho(s > 0 ? 0 : 1), lig = [], perto = unit(menos(fim, centro)), a0 = Math.atan2(dot(perto, az), dot(perto, ax)); for (const d of [-1, 1]) { const pts = [0, 0.5, 1].map((k) => soma(soma(centro, noDisco(4.02, a0 + d * 1.5 * (1 - k))), nr, 1.9 + k * 0.5)); const sobreCapuz = [0.3, 0.6].map((k) => { const p = mistura(pts[2], fim, k); p[1] = Math.max(p[1], chao(p[0], p[2]) + 0.55); return p; }); lig.push([...pts, ...sobreCapuz, fim]); }
  for (const l of lig) { const c = curva(l); fone.push(...superficie("acessorio", 7, 5, (t, b) => { const p = c(t), g = unit(menos(c(Math.min(1, t + 0.02)), c(Math.max(0, t - 0.02)))), e1 = unit(cruz(g, nr)), e2 = cruz(e1, g), w = b * 6.2832; return { p: soma(soma(p, e1, Math.cos(w) * 0.26), e2, Math.sin(w) * 0.42), u: uvQ("metal", t, b), w: rigido }; })); }
}
{ // fio: sai da concha esquerda e entra no casaco
  const cam = []; for (const [x, y] of [[9.6, 138.4], [8.3, 134.6], [6.6, 131], [4.6, 128], [2.2, 126], [0.4, 125]]) { const h = raio(gola, [x, y, 0], [0, 0, 1], { fundo: true }); if (h) cam.push(soma(h.p, h.n, 0.25)); } if (cam.length > 3) { cam[cam.length - 1][2] -= 1.5; const c = curva(cam), cabo = superficie("acessorio", 18, 4, (t, b) => { const p = c(t), g = unit(menos(c(Math.min(1, t + 0.02)), c(Math.max(0, t - 0.02)))), e1 = unit(cruz(g, [0, 0, 1])), e2 = cruz(e1, g), w = b * 6.2832, h = raio(gola, [p[0], p[1], 0], [0, 0, 1], { fundo: true }), z = t < 0.9 && h ? Math.max(p[2], h.p[2] + 0.2) : p[2]; return { p: soma(soma([p[0], p[1], z], e1, Math.cos(w) * 0.2), e2, Math.sin(w) * 0.2), u: uvQ("plastico", t, b), w: rigido }; }); copiarPesos(cabo, gola, { k: 4 }); fone.push(...cabo); } }
{ // o conjunto é duro: um só peso para todos, tirado de onde ele se apoia
  const toca = copiarPesos(superficie("x", 1, 12, (a, b) => { const g = (90 + b * 180) * GR, [x, z] = polar(g, 10.4); return { p: [x, chao(x, z) - a, z], u: [0, 0], w: {} }; }), gola), s = {}; const vs = vertices(toca); for (const v of vs) for (const o in v.w) s[o.replace(/_[LR]_Clavicle|_[LR]_UpperArm/, "_Spine2")] = (s[o.replace(/_[LR]_Clavicle|_[LR]_UpperArm/, "_Spine2")] ?? 0) + v.w[o] / vs.length; console.log("  peso do fone", JSON.stringify(s)); for (const v of vertices(fone)) if (v.w === rigido) v.w = s; }
// lados para fora: confere pelo centro de cada pedaço
const pecas = normais(fone, 50);
escrever(doc, [...corpo, ...cabeca, ...tufos, ...pecas], N);

// ------------------------------------------------------------------ rosto: pele, barba e cachos miúdos no miolo do cabelo
const onde = ondeFica(cabeca, L, { marca: (t) => t.v.some((v) => (v.w.Bip01_LEye ?? 0) + (v.w.Bip01_REye ?? 0) > 0.6) ? 2 : 1 }), cabelo = new Float32Array(T), barba = new Float32Array(T), fora = new Float32Array(T);
for (const t of cabeca) for (const v of t.v) v.cab ??= 0; { const q = ondeFica(cabeca.map((t) => ({ ...t, v: t.v.map((v) => ({ ...v, p: [v.cab, 0, 0] })) })), L, { sobra: 8 }); for (let i = 0; i < T; i++) fora[i] = q.p[i * 3]; }
for (let i = 0; i < T; i++) { if (onde.m[i] !== 1 || (i % L < 0.2 * L && i < 0.4 * T)) continue; const y = onde.p[i * 3 + 1], z = onde.p[i * 3 + 2], l = luz(rosto, i); cabelo[i] = suave(0.15, 0.75, fora[i]); barba[i] = (1 - cabelo[i]) * suave(0.42, 0.22, l) * Math.max(suave(165.6, 164.4, y) * suave(148, 152, y) * suave(-1, 1.5, z), suave(169.4, 170, y) * suave(173, 172, y) * suave(6, 8, z)); }
const rolo = await (async () => { // pano de cachinhos que se repete, para o miolo
  const S = 512; let g = ""; for (let f = 0; f < 1500; f++) { const x0 = entre(0, S), y0 = entre(0, S), a0 = entre(0, 6.28), R = entre(4, 9), vo = entre(1.2, 2.6), an = entre(0, 6.28); let d = ""; for (let i = 0; i <= 22; i++) { const t = i / 22, a = a0 + t * vo * 6.283, rr = R * (1 - t * 0.55); d += (i ? "L" : "M") + (x0 + Math.cos(an) * t * 9 + Math.cos(a) * rr).toFixed(1) + " " + (y0 + Math.sin(an) * t * 9 + Math.sin(a) * rr).toFixed(1); } const k = Math.round(26 + 190 * (f / 1500) * entre(0.5, 1)); for (const [ox, oy] of [[0, 0], [S, 0], [0, S], [-S, 0], [0, -S]]) if (x0 + ox > -24 && x0 + ox < S + 24 && y0 + oy > -24 && y0 + oy < S + 24) g += `<path transform="translate(${ox} ${oy})" d="${d}" fill="none" stroke="rgb(${k},${k},${k})" stroke-width="1.7"/>`; } return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="100%" height="100%" fill="#101010"/>${g}</svg>`)).greyscale().raw().toBuffer(); })();
const alturaC = new Float32Array(T), cachinho = (i) => rolo[((Math.floor(i / L) & 511) * 512 + ((i % L) & 511)) * (rolo.length / 262144)] / 255;
pintarPontos(rosto, onde, (c, [x, y, z], i, m) => {
  if (m === 2) return c.map((v, e) => v * [0.84, 0.82, 0.79][e]); if (i % L < 0.2 * L && i < 0.4 * T) return; const h = cabelo[i], b = barba[i], n = ruido(x * 0.9, y * 0.9, z * 0.9) * 0.5 + ruido(x * 3.1, y * 3.1, z * 3.1) * 0.3; let o = c;
  const s = (1 - h) * (1 - b), rosado = (0.7 * suave(2.8, 0.4, Math.hypot(x, y - 166)) + 0.5 * suave(2.8, 0.3, Math.hypot(Math.abs(x) - 4.4, y - 165.4))) * suave(7, 9, z); o = [o[0] * (1 - 0.22 * s + n * 0.05 * s), o[1] * (1 - s * (0.275 - n * 0.06 + rosado * 0.05)), o[2] * (1 - s * (0.3 - n * 0.06 + rosado * 0.03))];
  // em volta da boca a base é acinzentada: volta a ser pele
  { const cinza = suave(0.42, 0.25, (c[0] - c[2]) / (c[0] + 1)) * suave(168, 166, y) * suave(150, 154, y) * suave(2, 5, z) * (1 - h) * suave(0.14, 0.26, luz(rosto, i)), l = luz(rosto, i) * 255; o = mistura(o, [l * 0.98, l * 0.66, l * 0.47], cinza * 0.95); }
  // barba mais cheia e escura, falha suavizada na bochecha
  const cheia = Math.max(b, (1 - h) * 0.5 * suave(163.5, 160, y + Math.max(0, 4 - Math.abs(x)) * 0.2) * suave(151, 154, y) * suave(1, 4, z) * suave(0.5, 0.3, luz(rosto, i))); if (cheia) { const l = luz(rosto, i) * 255; o = mistura(o, [l * 0.5 + 5, l * 0.35 + 3, l * 0.26 + 2], cheia * 0.85); }
  if (h) { const k = cachinho(i), g = 0.75 + 0.5 * ruido(x * 0.8, y * 0.8, z * 0.8); alturaC[i] = k * 1.1 * h; o = mistura(o, [9 + 40 * k * k * g, 7 + 31 * k * k * g, 6 + 25 * k * k * g], h); }
  return o;
});
for (let i = 0; i < T; i++) if (cabelo[i]) for (let e = 0; e < 3; e++) rel.d[i * 3 + e] += ([128, 128, 255][e] - rel.d[i * 3 + e]) * cabelo[i] * 0.7;
somarRelevo(rel, alturaC, 1.1); const pv = peleViva(rosto, rel, cabeca, { cabelo: cabelo.map((h, i) => Math.max(h, barba[i])), olhosY: 168.6 }); for (let i = 0; i < T; i++) if (cabelo[i]) pv.brilho.d[i * 3 + 1] += (225 - pv.brilho.d[i * 3 + 1]) * cabelo[i];
const mH = material(doc, "head"); await pintar(doc, mH, "cor", paraSharp(rosto), { lado: 2048, q: 80 }); await pintar(doc, mH, "relevo", paraSharp(rel), { lado: 1024, q: 80 }); await pintar(doc, mH, "brilho", paraSharp(pv.brilho), { lado: 512, q: 80 });
const mO = material(doc, "opacity"); await pintar(doc, mO, "cor", paraSharp(fios), { lado: 1024, q: 74 }); mO.setRoughnessFactor(0.86).setMetallicFactor(0); recorte(mO, 0.4);

// ------------------------------------------------------------------ roupa
const roupa = await abrirTinta(pasta + "body_color.png", L), relR = await abrirRelevo(pasta + "body_normal.png", L), parte = (t) => t.v.some((v) => Object.entries(v.w).some(([o, k]) => /Hand|Finger/.test(o) && k > 0.3)) ? 2 : t.v.every((v) => v.p[1] < 13) ? 3 : 1, ondeR = ondeFica(corpo, L, { marca: parte }), brR = tintaLisa(L, [0, 215, 0]);
pintarPontos(roupa, ondeR, (c, [x, y, z], i, m) => {
  const n = ruido(x * 0.25, y * 0.25, z * 0.25) * 0.6 + ruido(x * 1.1, y * 1.1, z * 1.1) * 0.4, g = i * 3 + 1, l = luz(roupa, i) * 255, sat = Math.max(...c) - Math.min(...c);
  if (m === 2 && c[0] > c[2] * 1.15) { brR.d[g] = 150; const palma = suave(150, 190, l) * 0.1; return [c[0] * (0.74 + palma), c[1] * (0.68 + palma), c[2] * (0.64 + palma)]; }
  if (m === 3) { brR.d[g] = 145; const o = sat > 50 ? [l * 1.05, l * 0.62, l * 0.3] : c; return mistura(o, [70, 62, 52], limite(0.16 + suave(0, 0.7, n) * 0.25)).map((q) => q * 0.84); }
  if (sat > 45 && (c[2] > c[0] * 1.15 || c[2] > c[1] * 1.15) && y > 80) { const estampa = c[0] > c[1]; brR.d[g] = 222; const k = l / 125; return estampa ? [150 * k, 128 * k, 92 * k] : [104 * k, 50 * k, 30 * k]; } // camiseta ferrugem, estampa gasta
  if (y < 92) { brR.d[g] = 218; return c.map((q) => q * (0.92 - n * 0.1)); }
  if (l > 88) { brR.d[g] = 230; return c.map((q, e) => q * [0.74, 0.72, 0.69][e] * (1 + n * 0.06)); } // moletom do capuz
  brR.d[g] = 158 + n * 40 + (luz(roupa, i) < 0.12 ? 25 : 0); return mistura(c, [58, 46, 36], 0.3 + suave(0, 0.8, n) * 0.15); // couro gasto
});
somarRelevo(relR, detalhe(roupa, 2), 1.8); const mB = material(doc, "body");
await pintar(doc, mB, "cor", paraSharp(roupa), { lado: 1024, q: 84 }); await pintar(doc, mB, "relevo", paraSharp(relR), { lado: 1024, q: 78 }); await pintar(doc, mB, "brilho", paraSharp(brR), { lado: 512, q: 78 });

// ------------------------------------------------------------------ materiais do fone: couro, plástico fosco, metal escovado, anel
const W = 512, cF = tintaLisa(W, [0, 0, 0]), rF = tintaLisa(W, [128, 128, 255]), bF = tintaLisa(W, [0, 0, 0]), aF = new Float32Array(W * W);
for (let i = 0; i < W * W; i++) { const x = i % W, y = Math.floor(i / W), q = (x < W / 2 ? 0 : 1) + (y < W / 2 ? 0 : 2), n = ruido(x * 0.05, y * 0.05, q) * 0.5 + ruido(x * 0.2, y * 0.2, q + 9) * 0.5, esc = ruido(x * 0.03, y * 0.9, 3); const [c, r, mt, h] = q === 0 ? [[34 + n * 8, 29 + n * 7, 26 + n * 6], 135 + n * 30, 0, ruido(x * 0.12, y * 0.05, 1) * 1.1 + n * 0.5] : q === 1 ? [[27 + n * 4, 28 + n * 4, 30 + n * 4], 120 + n * 22, 0, n * 0.1] : q === 2 ? [[128 + esc * 22, 126 + esc * 22, 122 + esc * 22], 90 + esc * 30, 255, esc * 0.12] : [[150 + esc * 14, 92 + esc * 10, 48 + esc * 6], 85 + esc * 20, 255, esc * 0.1]; cF.d.set(c, i * 3); bF.d.set([0, r, mt], i * 3); aF[i] = h; }
somarRelevo(rF, aF, 1.3); const mA = material(doc, "acessorio"); await pintar(doc, mA, "cor", paraSharp(cF), { lado: 512, q: 82 }); await pintar(doc, mA, "relevo", paraSharp(rF), { lado: 512, q: 76 }); await pintar(doc, mA, "brilho", paraSharp(bF), { lado: 256, q: 82 });
await gravar(doc, process.argv[2] ?? SAIDA + "teo.glb");
