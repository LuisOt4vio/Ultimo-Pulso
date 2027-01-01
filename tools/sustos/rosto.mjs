// Pele morta: o que os cinco rostos (e mãos) têm em comum. Poro, veia, olheira, lábio roxo, sujeira, molhado e dente encardido.
import { abrirTinta, abrirRelevo, pincel, ondeFica, bri, somarRelevo, detalhe, ruido, nuvens, veia, poro, mix, vez, cinza, suave, limite, BASE } from "./oficina.mjs";
/** Marca dos pontos do rosto: 2 olho, 3 dentro da boca, 1 pele. */
export const marcaRosto = (t) => { const u = t.v.reduce((a, v) => a + v.u[0], 0) / 3, v = t.v.reduce((a, q) => a + q.u[1], 0) / 3; return u > 0.2 && u < 0.36 && v < 0.16 ? 2 : u < 0.2 && v < 0.4 ? 3 : 1; };
export const elipse = (x, y, z, c, r) => Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]);
/** Lábio de cima sobe e o de baixo desce: mostra dente e gengiva. */
export const arreganha = (ossos, v, k = 1) => { const u = ossos.Bip01_MUpperLip, b = ossos.Bip01_MBottomLip, p = v.p, cima = suave(2.6, 0.3, Math.hypot(p[0] * 0.55, (p[1] - u[1]) * 1.1, (p[2] - u[2]) * 0.8)), baixo = suave(2.6, 0.3, Math.hypot(p[0] * 0.55, (p[1] - b[1]) * 1.1, (p[2] - b[2]) * 0.8)); return p[1] > (u[1] + b[1]) / 2 ? [0, 0.75 * cima * k, 0.3 * cima * k] : [0, -0.55 * baixo * k, 0.15 * baixo * k]; };
/**
 * op: { tom:[r,g,b] cor da pele clara, vivo: 0–1 quanto sobra da cor original, veias, olheira, labio:[r,g,b], sujo, molhado, cabelo(x,y,z,i)->0–1, cabeloCor:[r,g,b],
 *       olho(c,d,i)->cor (d = distância ao centro da íris na textura, 0–1), dente:[r,g,b], extra(c,x,y,z,i,alt,br)->cor }
 */
export async function pintarRosto(base, tris, ossos, op) {
  const w = 2048, cor = await abrirTinta(`${BASE}${base}/head_color.png`, w), rel = await abrirRelevo(`${BASE}${base}/head_normal.png`, w), onde = ondeFica(tris, w, { marca: marcaRosto, sobra: 5 }), br = bri(w), alt = new Float32Array(w * w), fios = detalhe(cor, 2), largo = detalhe(cor, 24);
  const oE = ossos.Bip01_LEye, oD = ossos.Bip01_REye, sup = op.boca ?? ossos.Bip01_MUpperLip, escala = (oE[0] - oD[0]) / 6, b = [0, (ossos.Bip01_MUpperLip[1] + ossos.Bip01_MBottomLip[1]) / 2, ossos.Bip01_MUpperLip[2]];
  const ctx = { w, onde, alt, br, oE, oD, boca: b, escala, fios, largo };
  pincel(cor, onde, (c, x, y, z, i, k) => {
    const L = cinza(c);
    if (k === 2) { const d = Math.hypot((i % w) / w - 0.2635, Math.floor(i / w) / w - 0.0672); br.d[i * 3 + 1] = 255 * (op.olhoSeco ?? 0.07); return op.olho ? op.olho(c, d, L, i) : c; }
    if (k === 3) { const u = (i % w) / w, v = Math.floor(i / w) / w, arco = v > 0.1 && v < 0.28, d = arco ? suave(70, 150, L) * suave(1.9, 1.35, c[0] / (c[2] + 1)) : 0, n = nuvens(u * 160, v * 160, 1); br.d[i * 3 + 1] = 255 * (d ? 0.28 : 0.5); const gengiva = vez(c, op.gengiva ?? [0.75, 0.42, 0.44]); return mix(gengiva, vez(op.dente ?? [188, 168, 120], [0.35 + L / 200, 0.3 + L / 190, 0.25 + L / 190]).map((q) => q * (0.86 + 0.25 * n)), d); }
    const cab = op.cabelo ? op.cabelo(c, x, y, z, i) : 0, e = escala, det = fios[i] * 255 * 1.15, lg = largo[i] * 255;
    // Pele: a luz original em volta de uma cor morta.
    const olho = Math.min(elipse(x, y, z, [oE[0], oE[1] - 0.25 * e, oE[2] + 1.5], [3.3 * e, 2.5 * e, 4]), elipse(x, y, z, [oD[0], oD[1] - 0.25 * e, oD[2] + 1.5], [3.3 * e, 2.5 * e, 4]));
    const forma = Math.pow(limite(L / (op.media ?? 165), 0.15, 1.3), op.contraste ?? 1.15); if (op.careca) { const k = op.careca(c, x, y, z, i); if (k > 0) { const o = i * 3; for (let e = 0; e < 3; e++) rel.d[o + e] += ([128, 128, 255][e] - rel.d[o + e]) * k * 0.85; } } let p = mix(op.tom.map((q) => q * forma), c, op.vivo ?? 0.15); if (op.careca) { const k = op.careca(c, x, y, z, i); p = mix(p, op.tom.map((q) => q * (0.8 + 0.12 * nuvens(x, y, z, 0.8))), k * 0.93); }
    const n1 = nuvens(x, y, z, 0.28 / e), n2 = nuvens(x + 40, y, z, 0.6 / e); p = mix(p, vez(p, op.roxo ?? [0.74, 0.7, 0.86]), suave(0.02, 0.4, n1) * (op.manchado ?? 0.8)); p = mix(p, vez(p, [1.02, 0.98, 0.72]), suave(0.05, 0.45, -n1) * (op.amarelo ?? 0.5));
    const ve = Math.max(veia(x, y, z, 0.34 / e, 0.045), veia(x + 17, y, z + 5, 0.62 / e, 0.05) * 0.7) * (op.veias ?? 0.5) * suave(1.5, 0.9, Math.abs(z - b[2]) < 2 ? 0 : 0); p = mix(p, vez(p, op.veiaCor ?? [0.5, 0.55, 0.78]), ve);
    const ol = suave(1.15, 0.25, olho); p = mix(p, vez(p, op.olheiraCor ?? [0.3, 0.22, 0.27]), ol * (op.olheira ?? 0.8));
    // Lábio: onde a foto é mais vermelha que a pele, perto da boca.
    const dl = elipse(x, y, z, b, [3.1 * e, 1.5 * e, 4]), ver = suave(0.06, 0.16, (c[0] - c[1]) / (c[0] + 1) - (op.corte ?? 0.2)) * suave(1.25, 0.8, dl); p = mix(p, (op.labio ?? [92, 70, 84]).map((q) => q * (0.55 + 0.5 * forma)), ver * 0.85);
    let R = (op.seco ?? 0.62) + poro(x, y, z, 0.09 * e) * 0.08 - ve * 0.05; alt[i] = -poro(x, y, z, 0.085 * e) * 0.15 * (1 - cab) + ve * 0.05 + fios[i] * (cab ? 1.4 : 0.9);
    // Sujeira entranhada e pele molhada em manchas.
    const su = suave(op.sujoCorte ?? 0.12, 0.5, n2 + (op.sujoOnde?.(x, y, z) ?? 0)) * (op.sujo ?? 0.5); p = mix(p, vez(p, op.sujoCor ?? [0.38, 0.32, 0.25]), su * (0.7 + 0.3 * ruido(x * 5, y * 5, z * 5))); R += su * 0.2;
    const mo = (op.molhado ?? 0) * suave(-0.1, 0.25, nuvens(x + 7, y * 0.5, z, 0.5 / e)); R = R * (1 - mo) + 0.2 * mo; p = vez(p, [1 - 0.12 * mo, 1 - 0.12 * mo, 1 - 0.1 * mo]);
    p = p.map((q) => q + det * 0.5 * (1 - cab) + lg * 0);
    if (cab) { const h = op.cabeloCor ?? [20, 17, 15]; p = mix(p, h.map((q) => q * (0.35 + 1.1 * Math.pow(L / 120, 1.3))), cab); R = R + ((op.cabeloSeco ?? 0.38) - R) * cab; }
    br.d[i * 3 + 1] = 255 * limite(R, 0.06, 1); return op.extra ? op.extra(p, x, y, z, i, ctx, { cab, ver, ol, olho, L }) : p;
  });
  for (let i = 0; i < w * w; i++) if (!onde.m[i]) br.d[i * 3 + 1] = 160;
  somarRelevo(rel, alt, op.forcaRelevo ?? 2.4); return { cor, rel, brilho: br, ctx };
}
