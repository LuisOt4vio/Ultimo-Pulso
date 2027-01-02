// A Sessão 01: vinte anos, cabelo escuro comprido e ainda molhado do tanque, olhos cinza-azulados, pijama de hospital.
import { O, gravar, cabecaDe, retrato, fios, esconder, ehOlho, limite, suave, mix, vertices } from "./oficina.mjs";
import { camisola } from "./camisola.mjs"; import { arredondar, normais, escrever, ilhas } from "../turma/malha.mjs"; import { assentar } from "./kai.mjs";
const ROSTO = "Female_Adult_03", { doc, formas, ossos, corpo, vestir } = await camisola("woman"), F = await cabecaDe(ROSTO, formas), oE = ossos.Bip01_LEye, TOM = [214, 180, 164];
let cab = F.tris.filter((t) => t.mat === "head"); const mechas = F.tris.filter((t) => t.mat === "opacity"), cauda = new Set(ilhas(cab, true).filter((i) => i.length > 30 && i.every((t) => t.v.every((v) => v.u[1] < 0.35 && v.u[0] > 0.12)) && i.some((t) => t.v.some((v) => v.p[2] < -7))).flat());
cab = [...normais(arredondar(cab.filter((t) => !cauda.has(t)), { folga: 0.035, voltas: 1, pode: (t) => !t.v.some(ehOlho) }), 75), ...cauda];
esconder(cab);
// Comprido: o que já passa da nuca desce até a omoplata.
const longo = new Set([...vertices([...cauda]), ...vertices(mechas).filter((v) => v.p[2] < -3)]); for (const v of longo) if (v.p[1] < 152) v.p = [v.p[0], 153.4 - (152 - v.p[1]) * 1.4, v.p[2]];
assentar([...cauda, ...mechas.filter((t) => t.v.every((v) => v.p[2] < 0))], [...corpo, ...cab.filter((t) => t.v.every((v) => v.p[1] < 150))], 0.35);
const preto = (L) => [34, 27, 24].map((q) => q * Math.pow(limite(L, 14, 110) / 34, 0.95)), r = await retrato(ROSTO, cab, ossos, {
  oleo: 1.3, fio: (c, x, y, z, L) => suave(92, 58, L) * Math.max(suave(oE[1] + 2.6, oE[1] + 3.4, y), suave(4.9, 5.7, Math.abs(x)), suave(0, -2, z)), cabelo: preto,
  pele: (c, x, y, z, L) => mix(TOM.map((q) => q * Math.pow(limite(L / 172, 0.1, 1.25), 1)), c, 0.3), iris: (c, L) => [L * 0.78, L * 0.95, L * 1.08],
});
await O.vestir(doc, "head", { ...r, lado: 2048, ladoRel: 1024, ladoBri: 512, q: 84 });
await O.vestirFios(doc, await fios(ROSTO, (L) => (L < 6 ? [18, 14, 13] : preto(L))), { aspereza: 0.4 });
const pes = await vestir(TOM, { sujo: 0.2 });
escrever(doc, [...cab, ...mechas, ...corpo, ...pes], formas, { rosto: ["head", "opacity"] }); await gravar(doc, "first");
