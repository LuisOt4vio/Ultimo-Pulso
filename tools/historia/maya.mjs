// A doutora Maya: quarenta e poucos, pele morena, cabelo preto preso com os primeiros fios brancos, óculos, gola alta escura, jaleco e crachá.
import { O, gravar, retrato, fios, oculos, lisas, coluna, roupa, ehPele, ehOlho, pano, suave, soma, mix, vertices } from "./oficina.mjs";
import { arredondar, normais, escrever, raio } from "../turma/malha.mjs";
const NOME = "Medical_Female_02", { doc, tris, formas, ossos } = await O.pessoa(NOME, (m) => m !== "stetoskop"), oE = ossos.Bip01_LEye, morena = (c) => [c[0] * 0.79, c[1] * 0.7, c[2] * 0.63];
let cab = tris.filter((t) => t.mat === "head"); const mechas = tris.filter((t) => t.mat === "opacity"), corpo = normais(arredondar(tris.filter((t) => t.mat === "body"), { folga: 0.13, voltas: 1 }), 65);
O.fixar([...cab, ...mechas], formas, { apertaE: 0.15, apertaD: 0.15, testaSobe: 0.1 });
cab = normais(arredondar(cab, { folga: 0.035, voltas: 1, pode: (t) => !t.v.some(ehOlho) }), 75);
// Gola alta: o pescoço, até meia altura, é malha de lã.
const GOLA = (z) => 148.4 - 0.25 * z, gola = (x, y, z) => suave(GOLA(z), GOLA(z) - 0.35, y) * suave(-13, -11, z); for (const v of vertices(cab)) { const k = gola(...v.p); if (k && !v.m) v.p = soma(v.p, v.n, 0.4 * k); }
const LA = (L, y) => pano([46, 46, 52], L, 150, 0.8).map((q) => q * (0.9 + 0.12 * Math.sin(y * 9)));
const r = await retrato(NOME, cab, ossos, {
  fio: (c, x, y, z, L) => suave(95, 62, L) * Math.max(suave(oE[1] + 3.2, oE[1] + 4.4, y), suave(5.6, 6.4, Math.abs(x)) * suave(oE[1] - 7, oE[1] - 4, y), suave(-3, -5, z) * suave(146, 149, y)),
  cabelo: (L, x, y, z) => mix([L * 0.66, L * 0.6, L * 0.58], [L * 1.5 + 34, L * 1.48 + 33, L * 1.45 + 32], suave(0.25, 0.5, O.ruido(x * 3.2, y * 0.5, z * 3.2)) * suave(3.6, 5.4, Math.abs(x)) * 0.16),
  pele: (c, x, y, z, L) => { const a = Math.abs(x), olheira = Math.exp(-(((a - 3) / 1.6) ** 2) - ((y - oE[1] + 1.5) / 0.6) ** 2) * (z > 2 ? 1 : 0), sulco = z > 3 ? suave(0.16, 0.03, Math.abs(a - 2.1 - 0.42 * (oE[1] - 4.2 - y))) * suave(oE[1] - 7.4, oE[1] - 6.4, y) * suave(oE[1] - 3.6, oE[1] - 4.4, y) : 0; return mix(morena(c).map((q) => q * (1 - 0.16 * olheira - 0.14 * sulco)), LA(L, y), gola(x, y, z)); },
  iris: (c, L) => [L * 0.72, L * 0.5, L * 0.34],
});
await O.vestir(doc, "head", { ...r, lado: 2048, ladoRel: 1024, ladoBri: 512, q: 84 });
await O.vestirFios(doc, await fios(NOME, (L) => [L * 0.66, L * 0.6, L * 0.58].map((q) => Math.max(q, 9))), { aspereza: 0.62 });
await roupa(doc, NOME, corpo, (c, x, y, z, L) => {
  const pe = y < 9, azul = suave(8, 26, c[2] - c[0]), cracha = x > 7 && y > 128 && y < 135.5 && z > 4 && c[2] - c[0] < 40 && L < 200 && L > 40, skin = ehPele(c, L);
  if (skin > 0.5) return [morena(c), 0.56, 0, 0];
  if (cracha) return [c, 0.45, 0, 0];
  if (azul > 0.3) return [pano([44, 44, 50], L, 150, 0.9), 0.92];
  if (pe || L < 90) return [[L * 0.95 + 8, L * 0.96 + 9, L + 11], pe ? 0.5 : 0.86];
  return [O.encardir(pano([214, 213, 206], L, 214, 1.15), x, y, z, { amarelo: 0.1, sujo: 0.12, maré: 0.08, e: 0.06 }), 0.86];
});
const raioC = (o, d) => raio(cab, o, d).p; await lisas(doc, [[[44, 33, 27], 0.35]]); const aros = oculos(ossos, raioC, { uv: coluna(0, 1), r: 0.13, larg: 2.45, alto: 1.7 });
escrever(doc, [...cab, ...mechas, ...corpo, ...normais(aros, 80)], formas, { rosto: ["head", "opacity"] }); await gravar(doc, "maya");
