// O pijama do hospital: a roupa de quem foi copiado, guardado ou esquecido. Mulher vai descalça; homem, de sapatilha de pano.
import { O, limite, suave, mix, vez, cinza, vertices, parte } from "./oficina.mjs";
import { arredondar, normais } from "../turma/malha.mjs";
const { nuvens } = O;
/** quem: "woman" ou "man". Devolve o corpo já vestido e `vestir(tom)`, que pinta tudo com essa pele e dá os pés descalços. */
export async function camisola(quem) {
  const dela = quem === "woman", NOME = dela ? "Medical_Female_01" : "Medical_Male_04", { doc, tris, formas, ossos } = await O.pessoa(NOME, (m) => m === "body"), lado = (v) => Math.min(v.u[0], 1 - v.u[0]);
  const sapato = (t) => t.v.every((v) => v.p[1] < 20 && lado(v) > 0.1 && lado(v) < 0.36 && v.u[1] > 0.69 && parte(v, /Hand|Finger|Forearm/) < 0.1);
  const corpo = normais(arredondar(dela ? tris.filter((t) => !sapato(t)) : tris, { folga: 0.12, voltas: 1, pode: (t) => t.v.every((v) => Math.abs(v.p[0]) < 46) }), 65);
  let pes = [];
  if (dela) {
    const P = await O.pessoa("Sports_Female_01", (m) => m === "body");
    pes = P.tris.filter((t) => t.v.every((v) => v.p[1] < 15)).map((t) => ({ ...t, mat: "extra" }));
    for (const v of vertices(pes)) { const d = v.u[0] > 0.5; v.u = [d ? 0.5 + 0.5 * limite((v.u[0] - 0.63) / 0.22) : 0.5 * limite((v.u[0] - 0.15) / 0.22), limite((v.u[1] - 0.69) / 0.31)]; if (v.p[1] > 9) { const s = v.p[0] > 0 ? "L" : "R", f = ossos[`Bip01_${s}_Foot`], k = 1 - 0.14 * suave(9, 12, v.p[1]); v.p = [f[0] + (v.p[0] - f[0]) * k, v.p[1], f[2] + (v.p[2] - f[2]) * k]; } }
    pes = normais(arredondar(pes, { folga: 0.03, voltas: 1 }), 80);
  }
  const vestir = async (tom, { sujo = 0.12 } = {}) => {
    const w = 2048, cor = await O.abrirTinta(`${O.BASE}${NOME}/body_color.png`, w), rel = await O.abrirRelevo(`${O.BASE}${NOME}/body_normal.png`, w), onde = O.ondeFica(corpo, w, { sobra: 4, marca: (t) => (t.v.every((v) => v.p[1] < 9) ? 3 : 1) }), br = O.bri(w), alt = new Float32Array(w * w);
    const cinzaPele = dela ? 158 : 165;
    O.pincel(cor, onde, (c, x, y, z, i, k) => {
      const L = cinza(c), skin = k === 1 && y > 60 && c[0] > c[1] * 1.13 && c[0] > c[2] * 1.3; let p, R;
      if (skin) { p = tom.map((q) => q * Math.pow(limite(L / cinzaPele, 0.35, 1.25), 1.05)); p = mix(p, vez(p, [0.93, 0.86, 0.9]), suave(0.05, 0.5, nuvens(x, y, z, 0.4)) * 0.5); R = 0.56 + 0.06 * nuvens(x, y, z, 2); }
      else if (k === 3) { p = [150, 152, 146].map((q) => q * limite(L / 215, 0.3, 1.1)); R = 0.85; }
      else {
        const meio = dela ? 222 : 88, avesso = dela && c[2] > c[0] + 3, g = avesso ? 0.84 : Math.pow(limite(L / meio, 0.35, 1.12), dela ? 1.5 : 0.9), tr = ((i >> 1) + ((i / w) >> 1)) % 2, ge = Math.hypot(((((x + z * 0.4) * 0.42 + (Math.floor(y * 0.42) % 2) * 0.5) % 1) + 1) % 1 - 0.5, ((((y * 0.42) % 1) + 1) % 1) - 0.5);
        p = [146, 164, 158].map((q) => q * g * (0.95 + 0.05 * tr)); p = mix(p, vez(p, [0.56, 0.68, 0.74]), suave(0.17, 0.11, ge) * 0.6); p = O.encardir(p, x, y, z, { amarelo: 0.12, sujo, maré: sujo * 0.7, e: 0.08 }); alt[i] = tr * 0.06; R = 0.9;
      }
      br.d[i * 3 + 1] = R * 255; return p;
    });
    O.somarRelevo(rel, alt, 2); await O.vestir(doc, "body", { cor, rel, brilho: br, lado: 1024, q: 84 });
    if (pes.length) {
      const B = `${O.BASE}Sports_Female_01/`, corta = async (arq) => { const s = O.sharp(B + arq), { width: W, height: H } = await s.metadata(), t = (x) => s.clone().removeAlpha().extract({ left: Math.round(x * W), top: Math.round(0.69 * H), width: Math.round(0.22 * W), height: Math.round(0.31 * H) - 1 }).resize(512, 1024, { fit: "fill" }).png().toBuffer(); return O.sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#808080" } }).composite([{ input: await t(0.15), left: 0, top: 0 }, { input: await t(0.63), left: 512, top: 0 }]).png().toBuffer(); };
      const c = await O.abrirTinta(await corta("body_color.png"), 1024), n = await O.abrirRelevo(await corta("body_normal.png"), 1024), b = O.bri(1024);
      for (let i = 0; i < 1024 * 1024; i++) { const q = [c.d[i * 3], c.d[i * 3 + 1], c.d[i * 3 + 2]], L = cinza(q), g = Math.pow(limite(L / 158, 0.2, 1.3), 1.1), p = mix(tom.map((x) => x * g), q, 0.25); for (let e = 0; e < 3; e++) c.d[i * 3 + e] = limite(p[e], 0, 255); b.d[i * 3 + 1] = 145; }
      await O.vestir(doc, "extra", { cor: c, rel: n, brilho: b, lado: 1024, q: 84 });
    }
    return pes;
  };
  return { doc, formas, ossos, corpo, vestir };
}
