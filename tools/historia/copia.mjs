// As cópias da Kai: o mesmo rosto e o mesmo cabelo, sem o olho de vidro nem a trinca, de camisola de hospital e descalças.
//   node tools/historia/copia.mjs            em pé (copy) e deitada de olhos abertos (waker)
//   node tools/historia/copia.mjs dormindo   de olhos fechados (sleeper)
import { O, gravar, esconder, vertices, suave } from "./oficina.mjs";
import { cabeca, pintar } from "./kai.mjs"; import { camisola } from "./camisola.mjs"; import { escrever } from "../turma/malha.mjs";
const dorme = process.argv.includes("dormindo"); if (dorme) process.argv.splice(process.argv.indexOf("dormindo"), 1);
const { doc, formas, ossos, corpo, vestir } = await camisola("woman"), C = await cabeca(formas, 0.62);
if (dorme) O.fixar([...C.pele, ...C.cilios], formas, { piscaE: 1, piscaD: 1 });
else O.fixar([...C.pele, ...C.cilios], formas, { piscaE: 0.12, piscaD: 0.12 });
// Deitada, o cabelo não atravessa o travesseiro: atrás da nuca ele achata.
for (const v of vertices([...C.fio, ...C.mechas])) { const p = v.p; if (p[2] < -9) v.p = [p[0] * (1 + 0.1 * suave(-9, -14, p[2])), p[1], -9 + (p[2] + 9) * 0.45]; }
esconder(C.pele);
const cab = await pintar(doc, C, ossos, { vidro: false, viva: 0, dorme }), roupa = await vestir([196, 164, 146]);
escrever(doc, [...cab, ...corpo, ...roupa], formas, { rosto: ["head", "opacity"] });
await gravar(doc, dorme ? "sleeper" : "copy");
