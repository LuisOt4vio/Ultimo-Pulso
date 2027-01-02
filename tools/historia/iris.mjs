// A Íris: trinta e poucos, ruiva de cabelo preso, sardas, fone com microfone na orelha esquerda e roupa de técnica.
import { O, gravar, cabecaDe, retrato, fios, lisas, coluna, roupa, cilindro, ehPele, ehOlho, pano, limite, suave, soma, mix } from "./oficina.mjs";
import { arredondar, normais, escrever, raio, ilhas } from "../turma/malha.mjs";
const ROSTO = "Female_Adult_09", CORPO = "Female_Adult_04", { doc, tris, formas, ossos } = await O.pessoa(CORPO, (m) => m === "body"), F = await cabecaDe(ROSTO, formas), oE = ossos.Bip01_LEye, TOM = [208, 154, 126], clara = (c) => [c[0] * 1.03, c[1] * 0.99, c[2] * 0.98];
const cab = normais(arredondar(F.tris.filter((t) => t.mat === "head"), { folga: 0.035, voltas: 1, pode: (t) => !t.v.some(ehOlho) }), 75), mechas = ilhas(F.tris.filter((t) => t.mat === "opacity")).filter((i) => !i.every((t) => t.v.every((v) => Math.abs(v.p[0]) > 5.6 && v.p[1] < 157.5 && v.p[1] > 144 && v.p[2] > -5)) && !(i.length < 13 && i.every((t) => t.v.every((v) => Math.abs(v.p[0]) > 4.8 && v.p[1] < 161)))).flat(), corpo = normais(arredondar(ilhas(tris, true).filter((i) => !i.every((t) => t.v.every((v) => v.p[1] > 146 && Math.abs(v.p[0]) > 4))).flat(), { folga: 0.13, voltas: 1 }), 65);
const ruivo = (L) => [1.5, 0.78, 0.46].map((q) => q * Math.pow(limite(L, 12, 190), 0.97) * 0.98);
const r = await retrato(ROSTO, cab, ossos, {
  fio: (c, x, y, z, L, u, v) => (v < 0.3 && u > 0.5 && y > 151.6 ? 1 : suave(128, 92, L) * Math.max(suave(oE[1] + 4, oE[1] + 5.4, y), suave(5.9, 6.6, Math.abs(x)) * suave(oE[1] - 1, oE[1] + 1.5, y), suave(-3, -5, z) * suave(148, 151, y))), cabelo: ruivo,
  pele: (c, x, y, z, L) => {
    // O colar da foto some; no lugar entram sardas no nariz e nas maçãs.
    let p = clara(c); if (y < 152) { p = mix(p, TOM.map((q) => q * limite(L / 172, 0.72, 1.12)), suave(152, 147, y)); }
    const zona = (z > 2 ? 1 : 0) * Math.exp(-((x / 4.6) ** 4) - ((y - oE[1] + 2.6) / 2.1) ** 2), s = suave(0.5, 0.85, O.poro(x, y, z, 0.42)) * 0.8 + suave(0.45, 0.8, O.poro(x + 9, y, z, 0.27)) * 0.5; return mix(p, [p[0] * 0.74, p[1] * 0.58, p[2] * 0.5], limite(s * zona) * 0.75);
  },
  iris: (c, L) => [L * 0.72, L * 0.95, L * 0.74],
});
await O.vestir(doc, "head", { ...r, lado: 2048, ladoRel: 1024, ladoBri: 512, q: 84 });
await O.vestirFios(doc, await fios(ROSTO, (L) => (L < 8 ? [20, 12, 9] : ruivo(L))), { aspereza: 0.62 });
await roupa(doc, CORPO, corpo, (c, x, y, z, L) => {
  const mao = Math.abs(x) > 52, peito = y > 128 && Math.abs(x) < 12; if ((mao || peito) && (ehPele(c, L) > 0.5 || (peito && c[0] - c[2] > 45 && L > 90))) return [TOM.map((q) => q * limite(L / 172, 0.5, 1.12)), 0.56, 0, 0];
  const casaco = y > 92 && c[0] > c[2] * 1.25 && L < 120, metal = L > 135 && !mao;
  if (metal) return [[L * 0.8, L * 0.8, L * 0.78], 0.4, 0.7, 0];
  if (casaco) { let p = pano([78, 84, 86], L, 48, 0.72); if (Math.abs(Math.abs(x) - 31) < 1.6) p = mix(p, [168, 150, 96], 0.75); return [O.encardir(p, x, y, z, { amarelo: 0.05, sujo: 0.25, maré: 0.1, e: 0.09 }), 0.88, 0, 0.12]; }
  if (y > 36 && y < 96) return [O.encardir(pano([74, 70, 60], L, 105, 0.85), x, y, z, { amarelo: 0.05, sujo: 0.3, maré: 0.1, e: 0.09 }), 0.9, 0, 0.1];
  return [[L * 0.9 + 6, L * 0.86 + 6, L * 0.82 + 5], y < 36 ? 0.55 : 0.88];
});
// Fone: arco por cima do cabelo, concha nas duas orelhas e a haste do microfone do lado esquerdo dela.
await lisas(doc, [[[38, 39, 41], 0.55], [[20, 20, 21], 0.9], [[120, 122, 124], 0.35, 0.8]]); const w = { Bip01_Head: 1 }, tudo = [...cab], pega = (o, d) => raio(tudo, o, d, { fundo: false })?.p, pecas = [], zo = -3.6, yo = oE[1] - 2.3, lado = (s) => pega([s * 30, yo, zo], [-s, 0, 0])[0];
const xs = [lado(1), lado(-1)], alto = pega([0, 200, zo - 1.5], [0, -1, 0])[1] + 0.7, cy = yo + 2, arco = Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (i / 24), s = Math.cos(a) > 0 ? 1 : -1, X = s > 0 ? xs[0] + 1.3 : -xs[1] + 1.3, p = [Math.cos(a) * X, cy + Math.sin(a) * (alto - cy), zo - 1.5 * Math.sin(a)], q = pega(soma([0, cy, zo], [Math.cos(a), Math.sin(a), 0], 30), [-Math.cos(a), -Math.sin(a), 0]); const m = Math.hypot(p[0], p[1] - cy), h = q ? Math.hypot(q[0], q[1] - cy) + 0.55 : m; return h > m ? soma(p, [Math.cos(a), Math.sin(a), 0], h - m) : p; });
pecas.push(...O.faixa(arco.map((p) => ({ p, n: O.unit([p[0], p[1] - cy, 0]), w })), { largura: 1.5, grossura: 0.35, uv: () => coluna(0, 3) }));
for (const s of [1, -1]) { const x = s > 0 ? xs[0] : xs[1]; pecas.push(...cilindro([x - s * 0.5, yo, zo], [s, 0, 0], 2.9, 1.3, coluna(1, 3), w), ...cilindro([x + s * 0.7, yo, zo], [s, 0.05, 0], 2.5, 1.1, coluna(0, 3), w)); }
{ const q = O.curva([[xs[0] + 1.3, yo - 1.4, zo + 1.6], [xs[0] + 0.9, yo - 4, 2.8], [5, yo - 6.1, 7.2], [2.9, yo - 6.3, 8.6]]); pecas.push(...O.tubo(Array.from({ length: 14 }, (_, i) => q(i / 13)), 0.16, { lados: 5, uv: () => coluna(0, 3), peso: w }), ...cilindro(q(1), [-1, 0, 0.35], 0.5, 1.3, coluna(1, 3), w, "extra", 10)); }
escrever(doc, [...cab, ...mechas, ...corpo, ...normais(pecas, 60)], formas, { rosto: ["head", "opacity"] }); await gravar(doc, "iris");
