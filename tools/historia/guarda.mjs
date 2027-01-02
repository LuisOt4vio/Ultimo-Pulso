// Os seguranças da Aether: armadura de choque preta, sem letreiro nem arma, e um visor fechado com uma fresta acesa. Ninguém tem rosto.
import { O, gravar, roupa, limite, suave, mix, vertices } from "./oficina.mjs";
import { arredondar, normais, escrever } from "../turma/malha.mjs";
const NOME = "Police_Female_01", { doc, tris, formas } = await O.pessoa(NOME, (m) => !/gun|pistol/.test(m)), por = (m) => tris.filter((t) => t.mat === m), troca = (ts, mat) => ts.map((t) => ({ ...t, mat })), grade = vertices(por("opacity")), y0 = Math.min(...grade.map((v) => v.p[1])), y1 = Math.max(...grade.map((v) => v.p[1]));
// O coldre vazio fica; a arma que estava nele, não. O rosto some atrás do visor e sobra o pescoço.
const corpo = normais(arredondar(por("body"), { folga: 0.16, voltas: 1 }), 60), casco = normais(arredondar(por("helmet"), { folga: 0.1, voltas: 1 }), 50), gola = por("head").filter((t) => t.v.every((v) => v.p[1] < 168 || v.p[2] < 4) && !t.v.some((v) => (v.w.Bip01_LEye ?? 0) + (v.w.Bip01_REye ?? 0) > 0.3)), visor = normais(arredondar(por("opacity"), { folga: 0.06, voltas: 2 }), 70);
for (const v of vertices([...gola, ...casco, ...visor])) v.m = null;
// A viseira é uma folha; por dentro ela ganha um fundo para não se ver o vazio.
for (const v of vertices(visor)) v.u = [limite(v.p[0] / 26 + 0.5), limite(1 - (v.p[1] - y0) / (y1 - y0))];
const letra = (c, L, corte) => L > corte && Math.max(...c) - Math.min(...c) < 40, escuro = (L, c, k = 1) => { const q = letra(c, L, 92) ? 34 : Math.min(L, 105); return [q * 1.02 * k + 3, q * 1.05 * k + 4, q * 1.1 * k + 5]; };
// Os letreiros da foto: [u0, u1, v0, v1]. Ali o pano é liso, sem nem o contorno das letras.
const LETREIRO = [[0.433, 0.524, 0.534, 0.573], [0.115, 0.184, 0.45, 0.48], [0.82, 0.892, 0.45, 0.48], [0.505, 0.575, 0.025, 0.17]], coberto = (i) => { const u = (i % 2048) / 2048, v = Math.floor(i / 2048) / 2048; return LETREIRO.some(([a, b, d, e]) => u > a && u < b && v > d && v < e); };
await roupa(doc, NOME, corpo, (c, x, y, z, L, i) => { if (coberto(i)) { L = 40 + 6 * O.nuvens(x, y, z, 0.6); c = [L, L, L]; } const placa = suave(30, 62, L); return [O.encardir(escuro(L, c, 1.15), x, y, z, { amarelo: 0, sujo: 0.3, maré: 0.1, e: 0.08 }), 0.8 - 0.22 * placa, 0, 0.1]; });
await roupa(doc, NOME, casco, (c, x, y, z, L) => [escuro(L, c, 1.3), 0.5 + 0.1 * O.nuvens(x, y, z, 0.5), 0, 0], { mat: "helmet" });
await roupa(doc, NOME, por("equipment"), (c, x, y, z, L) => [escuro(L, c, 1.2), 0.62, 0, 0], { mat: "equipment", lado: 512 });
{ const w = 1024, cor = O.tintaLisa(w, [13, 14, 16]), br = O.bri(w); for (let i = 0; i < w * w; i++) { const u = (i % w) / w, v = Math.floor(i / w) / w, dy = Math.abs(v - 0.34), f = suave(0.021, 0.013, dy) * suave(0.5, 0.46, Math.abs(u - 0.5)), brilho = suave(0.085, 0.02, dy) * suave(0.5, 0.4, Math.abs(u - 0.5)), ris = suave(0.03, 0.006, Math.abs(O.ruido(u * 9 + v * 5, v * 7 - u * 22, 3))) * suave(0, 0.4, O.nuvens(u * 8, v * 8, 2)); let p = mix([13, 14, 16], [52, 50, 47], ris * 0.6); p = mix(p, [70, 58, 40], brilho * 0.35 * (1 - f)); p = mix(p, [246, 226, 184], f); for (let e = 0; e < 3; e++) cor.d[i * 3 + e] = p[e]; br.d[i * 3 + 1] = 255 * (f ? 0.5 : 0.3 + 0.3 * ris); } await O.vestir(doc, "visor", { cor, brilho: br, lado: 1024, q: 88 }); }
await O.vestir(doc, "gola", { cor: O.tintaLisa(64, [22, 23, 25]), lado: 64 });
escrever(doc, [...corpo, ...casco, ...por("equipment"), ...troca(gola, "gola"), ...troca(visor, "visor")], formas, { rosto: [] }); O.material(doc, "visor").setDoubleSided(true);
await gravar(doc, "guard");
