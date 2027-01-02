// Quem boia nos tanques: pijama de hospital, pele sem cor, olhos fechados e um respirador preso ao rosto.
//   node tools/historia/tanque.mjs homem | mulher
import { O, gravar, cabecaDe, retrato, lisas, coluna, cilindro, esconder, ehOlho, limite, suave, soma, menos, mix, vertices } from "./oficina.mjs";
import { camisola } from "./camisola.mjs"; import { arredondar, normais, escrever, raio, superficie } from "../turma/malha.mjs";
const homem = process.argv.includes("homem"); process.argv.splice(2, 1);
const ROSTO = homem ? "Male_Adult_10" : "Medical_Female_01", { doc, formas, ossos, corpo, vestir } = await camisola(homem ? "man" : "woman"), F = await cabecaDe(ROSTO, formas, (m) => m === "head"), B = (n) => ossos["Bip01_" + n], oE = B("LEye"), bo = [0, (B("MUpperLip")[1] + B("MBottomLip")[1]) / 2, B("MUpperLip")[2]], TOM = homem ? [176, 162, 150] : [182, 168, 158];
let cab = F.tris; O.fixar(cab, formas, { piscaE: 1, piscaD: 1 }); cab = normais(arredondar(cab, { folga: 0.04, voltas: 1, pode: (t) => !t.v.some(ehOlho) }), 75); if (homem) for (const v of vertices(cab)) v.p = soma(v.p, [0, -6 * suave(152, 147, v.p[1]), 0]); // o colarinho dele é mais baixo
else esconder(cab);
// De olhos fechados, o globo recua para não furar a pálpebra.
for (const v of vertices(cab)) if (ehOlho(v) && v.p[2] > 2) v.p = soma(v.p, [0, 0, -0.45]);
// Máscara: uma concha que copia o rosto do nariz ao queixo, com filtro, mangueira e correia.
const c0 = [0, bo[1] + 1, bo[2] - 7], pele = cab.filter((t) => t.v.every((v) => v.u[1] > 0.3)), w = { Bip01_Head: 1 }, N = 4, uv = (i) => coluna(i, N);
const casca = superficie("extra", 9, 14, (s, t, i, j) => { const Y = s * 2 - 1, X = t * 2 - 1, larg = (0.62 - 0.2 * Math.max(0, Y)) * Math.sqrt(1 - 0.35 * Y * Y), a = X * larg, y = bo[1] + 1.4 + Y * 4.6, d = [Math.sin(a), 0, Math.cos(a)], q = raio(pele, [0, y, c0[2]], d, { fundo: true }), b = i === 0 || i === 9 || j === 0 || j === 14, l = q ? q.t : 9; return { p: soma([0, y, c0[2]], d, l + (b ? 0.05 : 0.5 + 1.7 * (1 - X * X) * (1 - Y * Y))), u: uv(0), w }; });
for (const t of casca) { const [a, b, c] = t.v; if (O.dot(O.cruz(menos(b.p, a.p), menos(c.p, a.p)), menos(a.p, c0)) < 0) t.v = [a, c, b]; }
const boca = casca.flatMap((t) => t.v).reduce((m, v) => (v.p[2] - Math.abs(v.p[1] - bo[1]) > m[2] - Math.abs(m[1] - bo[1]) ? v.p : m), [0, 0, -99]), pecas = [...normais(casca, 60), ...cilindro([0, boca[1], boca[2] - 0.9], [0, -0.12, 1], 1.9, 2.3, uv(1), w), ...cilindro([0, boca[1] - 0.25, boca[2] + 1.3], [0, -0.12, 1], 1.45, 0.5, uv(2), w)];
const nuca = O.nuvem([...cab, ...casca], 0.8), cx = [0, bo[1] + 1.6, -2]; for (const dy of [1.6, -1.4]) pecas.push(...O.faixa(O.enrolar(nuca, soma(cx, [0, dy, 0]), soma(cx, [0, dy - 0.1, 0]), { voltas: 1.01, raio: 11, n: 34, folga: 0.15, treme: 0 }).map((q) => ({ ...q, w })), { largura: 1.3, grossura: 0.22, simples: true, uv: () => uv(3) }));
{ const q = O.curva([[0, boca[1] - 1.5, boca[2]], [0, boca[1] - 5, boca[2] + 1.6], [1.5, boca[1] - 11, boca[2] + 1], [3, boca[1] - 19, boca[2] + 1.5]]), L = 44; pecas.push(...O.tubo(Array.from({ length: L + 1 }, (_, i) => q(i / L)), (k) => 0.85 + 0.12 * Math.sin(k * L * Math.PI), { lados: 8, uv: () => uv(3), peso: (p) => { const k = suave(bo[1] - 6, bo[1] - 15, p[1]); return { Bip01_Head: 1 - k, Bip01_Spine2: k }; } })); }

await O.vestir(doc, "head", { ...(await retrato(ROSTO, cab, ossos, {
  fio: (c, x, y, z, L) => suave(95, 60, L) * Math.max(suave(oE[1] + 3, oE[1] + 4.2, y), suave(5.8, 6.6, Math.abs(x)), suave(-3, -5, z) * suave(146, 149, y)), cabelo: (L) => [L * 0.8, L * 0.78, L * 0.76],
  pele: (c, x, y, z, L) => { const olho = suave(1.3, 0.6, Math.hypot((Math.abs(x) - 3) / 1.7, (y - oE[1]) / 1.15)) * (z > 1 ? 1 : 0); return mix(mix(TOM.map((q) => q * Math.min(1.2, L / 158)), c, 0.18), TOM.map((q) => q * limite(0.9 * (L / 130), 0.8, 0.96)), olho); },
})), lado: 1024, ladoRel: 1024, ladoBri: 512, q: 84 });
const pes = await vestir(TOM, { sujo: 0.3 }); for (const t of pes) t.mat = "pes"; if (pes.length) O.material(doc, "extra").setName("pes");
await lisas(doc, [[[58, 62, 62], 0.45], [[34, 36, 37], 0.5], [[96, 100, 100], 0.4, 0.7], [[40, 42, 43], 0.7]]);
escrever(doc, [...cab, ...corpo, ...pes, ...normais(pecas, 60)], formas, { rosto: ["head"] }); await gravar(doc, homem ? "tankman" : "tankwoman");
