// node tools/turma/palco.mjs  ->  public/turma/palco-*.webp : parede, piso e porta do saguão do lobby.
// Cor em RGB; "-m" guarda o relevo (x em R, y em G) e a aspereza (B). Precisa do sharp: aponte TURMA_BASE como em comum.mjs.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
if (!process.env.TURMA_BASE) throw new Error("Defina TURMA_BASE (veja o topo de tools/turma/comum.mjs)");
const sharp = createRequire(`${process.env.TURMA_LIBS ?? process.env.TURMA_BASE + "/tool"}/x.cjs`)("sharp");
const saida = (n) => fileURLToPath(new URL(`../../public/turma/palco-${n}.webp`, import.meta.url));

let semente = 7;
const sorte = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296);
const grade = Float32Array.from({ length: 65536 }, sorte);
const s = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const degrau = (a, b, v) => s(lim((v - a) / (b - a)));
/** Ruído de valor que se repete a cada `w` x `h` células. */
function ruido(x, y, w, h, n = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j);
  const g = (a, b) => grade[((((a % w) + w) % w) + (((b % h) + h) % h) * 251 + n * 7919) & 65535];
  return mix(mix(g(i, j), g(i + 1, j), u), mix(g(i, j + 1), g(i + 1, j + 1), u), v);
}
function nuvem(x, y, w, h, oitavas, n = 0) {
  let t = 0, f = 0.5, soma = 0;
  for (let o = 0; o < oitavas; o++, f *= 0.55) { t += f * ruido(x, y, w, h, n + o); soma += f; x *= 2; y *= 2; w *= 2; h *= 2; }
  return t / soma;
}
/** Rachadura: 1 no fio, 0 longe. */
const racha = (x, y, w, h, n, fino) => {
  const a = Math.abs(nuvem(x, y, w, h, 5, n) - 0.5), onde = degrau(0.56, 0.7, nuvem(x * 0.5, y * 0.5, Math.max(1, w / 2), Math.max(1, h / 2), 2, n + 9));
  return (1 - lim(a / fino)) * onde;
};
async function assar(nome, L, A, ponto, forca, repete) {
  const cor = Buffer.alloc(L * A * 3), mapa = Buffer.alloc(L * A * 3), alto = new Float32Array(L * A), aspero = new Float32Array(L * A);
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const p = ponto(x / L, y / A), i = y * L + x;
    for (let k = 0; k < 3; k++) cor[i * 3 + k] = lim(p.cor[k], 0, 255);
    alto[i] = p.alto; aspero[i] = p.aspero;
  }
  const pega = (x, y) => alto[(repete ? (y + A) % A : lim(y, 0, A - 1)) * L + (repete ? (x + L) % L : lim(x, 0, L - 1))];
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, dx = (pega(x - 1, y) - pega(x + 1, y)) * forca, dy = (pega(x, y + 1) - pega(x, y - 1)) * forca, l = Math.hypot(dx, dy, 1);
    mapa[i * 3] = 127.5 + (127.5 * dx) / l; mapa[i * 3 + 1] = 127.5 - (127.5 * dy) / l; mapa[i * 3 + 2] = lim(aspero[i]) * 255;
  }
  const tinta = nome === "parede" ? await letras(L, A) : [];
  const um = sharp(cor, { raw: { width: L, height: A, channels: 3 } });
  const a = await um.composite(tinta).webp({ quality: 84, effort: 5 }).toFile(saida(nome));
  const b = await sharp(mapa, { raw: { width: L, height: A, channels: 3 } }).webp({ quality: 88, effort: 5 }).toFile(saida(nome + "-m"));
  console.log(nome, L + "x" + A, ((a.size + b.size) / 1024).toFixed(0) + " KB");
}
/** As letras de estêncil, gastas pelo mesmo ruído da parede. */
async function letras(L, A) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" fill="#1d211e">
    <text x="${L * 0.655}" y="${A * 0.4}" font-size="${A * 0.105}" letter-spacing="6">S3</text>
    <text x="${L * 0.657}" y="${A * 0.44}" font-size="${A * 0.03}" letter-spacing="2">SUBSOLO</text>
    <text x="${L * 0.272}" y="${A * 0.4}" font-size="${A * 0.034}" letter-spacing="2">ELEVADOR</text>
    <text x="${L * 0.272}" y="${A * 0.437}" font-size="${A * 0.034}" letter-spacing="2">DE SERVIÇO</text>
    <text x="${L * 0.272}" y="${A * 0.47}" font-size="${A * 0.021}" letter-spacing="1">CARGA MÁXIMA 1200 KG</text></svg>`;
  const { data } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = (y * L + x) * 4 + 3;
    if (data[i]) data[i] *= 0.82 * degrau(0.27, 0.42, nuvem((x / L) * 60, (y / A) * 24, 60, 24, 4, 31));
  }
  return [{ input: data, raw: { width: L, height: A, channels: 4 } }];
}

// Parede: 10 x 3,8 m, pintada em dois tons, com infiltração, tinta descascada e sujeira no pé.
await assar("parede", 2048, 778, (u, v) => {
  const x = u * 10, y = (1 - v) * 3.8;
  const fino = nuvem(x * 22, y * 22, 220, 220, 4, 3), larga = nuvem(x * 0.9, y * 0.9, 9, 9, 5, 11), media = nuvem(x * 3.5, y * 3.5, 35, 35, 5, 17);
  const borda = 1.32 + (nuvem(x * 5, 3, 50, 9, 3, 23) - 0.5) * 0.03, faixa = Math.abs(y - borda) < 0.028;
  let c = y > borda ? [124, 119, 101] : [58, 70, 62];
  if (faixa) c = [36, 40, 36];
  const pinta = 0.8 + 0.3 * larga + 0.18 * (fino - 0.5); c = c.map((k) => k * pinta);
  // Descascado: o reboco aparece, com a beirada da tinta levantada.
  const umido = degrau(2.1, 3.8, y) * 0.1 + degrau(0.9, 0, y) * 0.13, casca = media + umido + (larga - 0.5) * 0.28;
  const nu = degrau(0.655, 0.675, casca), beira = degrau(0.63, 0.655, casca) * (1 - nu);
  const reboco = [92, 86, 77].map((k) => k * (0.66 + 0.6 * nuvem(x * 9, y * 9, 90, 90, 4, 41)));
  c = c.map((k, i) => mix(k * (1 + beira * 0.22), reboco[i], nu));
  // Água que escorreu do teto e mofo.
  const cano = nuvem(x * 4.2, 0.4, 42, 5, 3, 51), desce = nuvem(x * 13, y * 0.5, 130, 5, 3, 57);
  const mancha = degrau(0.56, 0.74, cano) * degrau(0.25, 0.75, desce) * degrau(0.5 + cano * 1.4, 3.8, y);
  c = [mix(c[0], 46, mancha * 0.72), mix(c[1], 36, mancha * 0.72), mix(c[2], 24, mancha * 0.72)];
  const pe = degrau(0.75, 0, y + (larga - 0.5) * 0.9), mofo = degrau(0.58, 0.72, nuvem(x * 2.2, y * 2.2, 22, 22, 6, 63)) * 0.5, topo = degrau(3, 3.8, y + (media - 0.5) * 0.8);
  const suja = 1 - lim(pe * 0.66 + mofo * 0.55 + topo * 0.5);
  const fenda = racha(x * 0.8, y * 0.8, 8, 8, 71, 0.012);
  c = c.map((k) => k * suja * (1 - fenda * 0.75));
  const rodape = y < 0.14;
  if (rodape) c = [32, 31, 28].map((k) => k * (0.7 + 0.6 * fino));
  return { cor: c, alto: (rodape ? 1.4 : 0) + (1 - nu) * 0.55 + beira * 0.35 + fino * 0.14 + media * 0.2 - fenda * 0.9 + (faixa ? 0.1 : 0), aspero: 0.62 + nu * 0.3 + (fino - 0.5) * 0.2 - mancha * 0.3 - (1 - nu) * 0.06 };
}, 5, false);

// Piso: 4 x 4 m que se repete. Aspereza baixa = poça.
await assar("piso", 1024, 1024, (u, v) => {
  const x = u * 4, y = v * 4;
  const fino = nuvem(x * 30, y * 30, 120, 120, 4, 103), grao = nuvem(x * 90, y * 90, 360, 360, 2, 107), larga = nuvem(x, y, 4, 4, 6, 111), media = nuvem(x * 4, y * 4, 16, 16, 5, 113);
  const jx = Math.min(x % 2, 2 - (x % 2)), jy = Math.min(y % 2, 2 - (y % 2)), junta = 1 - lim((Math.min(jx, jy) - 0.004) / 0.009), sujo = 1 - lim(Math.min(jx, jy) / 0.16);
  const fenda = racha(x * 1, y * 1, 4, 4, 121, 0.008);
  const poca = degrau(0.5, 0.57, larga + (media - 0.5) * 0.1), umido = degrau(0.4, 0.54, larga + (media - 0.5) * 0.22);
  const risco = degrau(0.7, 0.82, nuvem(x * 1.5, y * 40, 6, 160, 3, 131)) * 0.1;
  const base = 84 * (0.62 + 0.42 * media + 0.34 * (fino - 0.5) + 0.2 * (grao - 0.5) + risco);
  const molha = 1 - umido * 0.34 - poca * 0.2;
  const k = base * molha * (1 - junta * 0.7) * (1 - sujo * 0.16) * (1 - fenda * 0.7);
  const seco = 1 - poca;
  return { cor: [k, k * 0.965, k * 0.9], alto: seco * (fino * 0.5 + grao * 0.22 + media * 0.3) - junta * 1.1 * (1 - poca * 0.7) - fenda * 0.7 * seco, aspero: mix(0.86 + (fino - 0.5) * 0.24 - umido * 0.34, 0.05, poca) };
}, 3, true);

// Porta do elevador: as duas folhas (2 x 2,25 m), aço gasto.
await assar("porta", 1024, 1152, (u, v) => {
  const x = u * 2, y = (1 - v) * 2.25, f = x % 1;
  const escova = nuvem(x * 260, y * 3, 520, 9, 3, 203), larga = nuvem(x * 1.6, y * 1.6, 4, 4, 5, 207), fino = nuvem(x * 40, y * 40, 80, 90, 4, 211);
  const friso = [0.5, 0.52, 0.54, 1.5, 1.52, 1.54].some((h) => Math.abs(y - h) < 0.0045), aba = Math.min(f, 1 - f) < 0.03;
  const risco = degrau(0.74, 0.8, nuvem(x * 4 + y * 2, y * 60 + x * 11, 64, 512, 3, 217)) * degrau(1.5, 0.5, y);
  const ferrugem = degrau(0.56, 0.72, nuvem(x * 5, y * 5, 10, 12, 5, 223) + degrau(0.55, 0, y) * 0.26 + (aba ? 0.08 : 0) - 0.05);
  const mao = degrau(0.6, 0, Math.hypot((f - (x < 1 ? 0.88 : 0.12)) * 2.2, (y - 1.15) * 1.1)) * nuvem(x * 6, y * 6, 12, 14, 4, 229);
  let k = 118 * (0.72 + 0.34 * larga + 0.16 * (escova - 0.5) + 0.14 * (fino - 0.5) + risco * 0.3) * (friso ? 0.5 : 1) * (1 - mao * 0.4) * (0.72 + 0.28 * degrau(0, 0.5, y));
  const c = [k, k * 0.99, k * 0.95], r = [88, 52, 30].map((t) => t * (0.55 + 0.8 * fino));
  const gota = degrau(0.62, 0.8, nuvem(x * 16, y * 0.9, 32, 4, 3, 233)) * 0.32;
  return { cor: c.map((t, i) => mix(t * (1 - gota), r[i], ferrugem * 0.85)), alto: larga * 2.2 + escova * 0.05 + (friso ? -0.9 : 0) + (aba ? 0.5 : 0) + ferrugem * fino * 0.6 - risco * 0.15, aspero: 0.34 + escova * 0.16 + ferrugem * 0.42 + mao * 0.16 + gota * 0.2 };
}, 4, false);
