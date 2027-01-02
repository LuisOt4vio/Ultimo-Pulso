// A Kai: rosto jovem da Female_Adult_08, cabelo roxo no ombro com poucas mechas rosa, trinca fina sob o olho de vidro e a farda de placas.
// A cópia dela (copia.mjs) usa o mesmo rosto e o mesmo cabelo.
import { pathToFileURL } from "node:url";
import { O, gravar, cabecaDe, retrato, fios, ehOlho, limite, suave, soma, mix, vertices } from "./oficina.mjs";
import { CORPO, afinar, armadura, tingir } from "../sustos/farda.mjs"; import { arredondar, normais, escrever, ilhas } from "../turma/malha.mjs";
const ROSTO = "Female_Adult_08", CORTE = 159, ROXO = [62, 46, 76], ROSA = [122, 60, 88];
export const TOM = [222, 178, 150];

/** Cabeça e cabelo dela, já encurtado até o ombro. */
export async function cabeca(formas, curto = 0.56) {
  const F = await cabecaDe(ROSTO, formas), cab = F.tris.filter((t) => t.mat === "head"), mechas = F.tris.filter((t) => t.mat === "opacity" && !t.v.every((v) => v.u[0] > 0.64 && v.u[0] < 0.85 && v.u[1] < 0.42)), cilios = F.tris.filter((t) => t.mat === "opacity" && !mechas.includes(t)), fio = ilhas(cab, true).filter((i, n) => n && i.length > 30 && i.some((t) => t.v.some((v) => v.p[2] < -5 && Math.abs(v.p[0]) + Math.abs(v.p[2]) > 8))).flat();
  for (const v of vertices([...fio, ...mechas])) { const p = v.p; if (p[1] < CORTE) { const k = suave(CORTE, 136, p[1]); v.p = [p[0] * (1 - 0.06 * k), CORTE - (CORTE - p[1]) * curto, p[2] < -5 ? -5 + (p[2] + 5) * (1 - 0.3 * k) : p[2]]; }; }
  const S = new Set(fio);
  // Uma aba solta da foto, lá embaixo nas costas, furaria a roupa.
  const pele = ilhas(cab.filter((t) => !S.has(t)), true).filter((i) => i.some((t) => t.v.some((v) => v.p[1] > 137))).flat();
  return { pele, fio, mechas, cilios };
}
/** O cabelo assenta por fora da gola e das alças. */
export function assentar(tris, roupa, folga = 0.5) { const perto = O.nuvem(roupa, 0.8); for (const v of vertices(tris)) if (v.p[1] < 156) { const q = perto(v.p, 1); if (q && q.longe < 4 && q.d < folga) v.p = soma(v.p, q.n, folga - q.d); } }
const mecha = (x, z) => { const a = Math.atan2(x, z + 5); return Math.max(...[-0.95, 0.5, 1.5, -2.2].map((q) => suave(0.075, 0.03, Math.abs(a - q)))); };
const roxo = (L, k = 0) => mix(ROXO, ROSA, k).map((q) => q * Math.pow(limite(L, 24, 120) / 48, 0.95));
/** viva: pele corada; senão, a de quem nunca saiu da camisola. */
export async function pintar(doc, { pele, fio, cilios, mechas }, ossos, { vidro = true, viva = 1, dorme = false } = {}) {
  const oE = ossos.Bip01_LEye, S = new Set(fio), todos = [...pele, ...fio];
  const onde = O.ondeFica(todos, 2048, { marca: (t) => (S.has(t) ? 2 : 1), sobra: 4 });
  const r = await retrato(ROSTO, todos, ossos, {
    oleo: 0.7,
    fio: (c, x, y, z, L, u, v) => { const i = Math.round(v * 2048) * 2048 + Math.round(u * 2048); return onde.m[i] === 2 ? 1 : suave(112, 78, L) * Math.max(suave(oE[1] + 3.4, oE[1] + 4.4, y), suave(5.9, 6.7, Math.abs(x)) * suave(oE[1] - 7, oE[1] - 4, y)); },
    cabelo: (L, x, y, z) => roxo(L, mecha(x, z) * 0.85),
    pele: (c, x, y, z, L) => {
      let p = mix([L * 1.27, L * 0.99, L * 0.84], c, 0.55 + 0.3 * viva).map((q) => q * (viva ? 1.03 : 1.0));
      if (dorme && z > 1) { const k = suave(1.25, 0.7, Math.hypot((Math.abs(x) - 3.1) / 1.9, (y - oE[1]) / 1.25)); p = mix(p, [168, 128, 112].map((q) => q * limite(L / 105, 0.82, 1.15)), k * 0.85); }
      if (vidro && x > 0 && z > 2) { const risco = (x0, y0, y1, t) => suave(0.06, 0.02, Math.abs(x - x0 - 0.2 * Math.sin(y * 1.9 + t) - 0.05 * Math.sin(y * 6 + t))) * suave(y1, y1 + 0.5, y) * suave(y0, y0 - 0.3, y), m = Math.max(risco(3.35, oE[1] - 1.5, oE[1] - 4.6, 1), risco(4.35, oE[1] - 1.3, oE[1] - 3.1, 4)); p = mix(p, [92, 66, 64], m * 0.75); }
      return p;
    },
    iris: (c, L) => [L * 0.95, L * 0.78, L * 0.6],
  });
  await O.vestir(doc, "head", { ...r, lado: 2048, ladoRel: 1024, ladoBri: 512, q: 84 });
  // Na folha dos fios não há posição: a mecha rosa é uma tira inteira.
  await O.vestirFios(doc, await fios(ROSTO, (L, u, v) => (u > 0.66 && u < 0.84 && v < 0.42 ? [14, 11, 13] : roxo(Math.max(L, 20), u > 0.34 && u < 0.42 && v > 0.1 && v < 0.75 ? 0.85 : 0)), 1024), { aspereza: 0.6 });
  return [...pele, ...fio, ...mechas, ...cilios];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { doc, tris: tc, formas, ossos } = await O.pessoa(CORPO, (m) => m === "body"), C = await cabeca(formas), corpo = afinar(doc, tc), pecas = armadura(corpo, ossos);
  C.pele = normais(arredondar(C.pele.filter((t) => !t.v.every((v) => v.p[1] < 141)), { folga: 0.035, voltas: 1, pode: (t) => !t.v.some(ehOlho) }), 75);
  assentar([...C.fio, ...C.mechas], [...corpo, ...pecas]);
  const cab = await pintar(doc, C, ossos);
  await tingir(doc, corpo, ossos, TOM);
  escrever(doc, [...cab, ...corpo, ...pecas], formas, { rosto: ["head", "opacity"] });
  await gravar(doc, "kai");
}
