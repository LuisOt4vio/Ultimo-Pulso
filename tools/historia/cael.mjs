// O Cael só aparece pelo braço direito: manga de terno escuro, punho de camisa e a mão dourada.
import { O, gravar, roupa, pano } from "./oficina.mjs";
import { arredondar, normais, escrever } from "../turma/malha.mjs";
const NOME = "Business_Male_01", { doc, tris, formas } = await O.pessoa(NOME), corpo = normais(arredondar(tris.filter((t) => t.mat === "body"), { folga: 0.13, voltas: 1 }), 65), cab = tris.filter((t) => t.mat === "head");
await roupa(doc, NOME, corpo, (c, x, y, z, L) => {
  const pele = Math.abs(x) > 54 && c[0] > c[2] * 1.18 && L > 70;
  // Ouro gasto: mais vivo nas juntas, mais escuro nos vincos.
  if (pele) { const g = Math.pow(O.limite(L / 168, 0.25, 1.25), 1.5), n = O.nuvens(x, y, z, 0.7); return [[206, 158, 78].map((q) => q * g * (0.95 + 0.12 * n)), 0.36 + 0.14 * O.suave(0, 0.5, -n), 0.9, 0]; }
  if (L > 130 && Math.abs(x) > 45) return [pano([198, 196, 190], L, 200), 0.85];
  return [pano([46, 47, 54], L, 52, 0.8), 0.84, 0, 0.1];
});
await O.vestir(doc, "head", { cor: O.tintaLisa(64, [150, 120, 100]), lado: 64 });
escrever(doc, [...corpo, ...cab], formas, { rosto: ["head"] }); await gravar(doc, "cael");
