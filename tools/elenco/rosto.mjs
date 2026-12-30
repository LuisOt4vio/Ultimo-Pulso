// Prepara o rosto realista de alguém da turma, a partir de um GLB do Mojulo.
//   node tools/elenco/rosto.mjs bento caminho/modelo.glb
// Grava tools/elenco/rostos/<nome>.bin (malha enxuta) e, em public/cast, a pintura
// (<nome>.webp) e o relevo (<nome>-relevo.webp) do rosto e da roupa.
// Depois rode: node tools/elenco/assar.mjs <nome>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync, inflateSync } from "node:zlib";
import { MeshoptSimplifier } from "meshoptimizer";
// O Playwright não é dependência do jogo: aponte PLAYWRIGHT para a pasta dele, como nos testes de navegador.
import { createRequire } from "node:module";
import { ISLES, SPAN, STEEP, TALL } from "./ilhas.mjs";
import { dressmaker } from "./pano.mjs";
import { AJUSTES } from "./rostos/ajustes.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");

const [who, file] = process.argv.slice(2),
  root = path.join(import.meta.dirname, "../.."),
  A = AJUSTES[who];
if (!A || !file) throw Error("uso: node tools/elenco/rosto.mjs <nome> <modelo.glb>");

// ---------------------------------------------------------------- Leitura
const raw = readFileSync(file),
  jl = raw.readUInt32LE(12),
  J = JSON.parse(raw.subarray(20, 20 + jl).toString()),
  bin = raw.subarray(28 + jl),
  KIND = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array },
  WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function read(i) {
  const a = J.accessors[i],
    v = J.bufferViews[a.bufferView],
    C = KIND[a.componentType],
    from = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  if (v.byteStride && v.byteStride !== WIDE[a.type] * C.BYTES_PER_ELEMENT) throw Error("GLB entrelaçado");
  return new C(bin.buffer.slice(from, from + a.count * WIDE[a.type] * C.BYTES_PER_ELEMENT));
}
/** PNG de 8 bits, sem entrelaçar: é o que o Mojulo grava. */
function png(i) {
  const v = J.bufferViews[J.images[J.textures[i].source].bufferView],
    b = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength),
    parts = [];
  let w = 0, h = 0, ch = 0;
  for (let p = 8; p < b.length; ) {
    const n = b.readUInt32BE(p), t = b.toString("latin1", p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n);
    if (t === "IHDR") {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[d[9]];
      if (d[8] !== 8 || d[12] || !ch) throw Error("PNG fora do esperado");
    } else if (t === "IDAT") parts.push(d);
    p += 12 + n;
  }
  const z = inflateSync(Buffer.concat(parts)), row = w * ch, out = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    const f = z[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= ch ? out[o + x - ch] : 0, u = y ? out[o + x - row] : 0, c = x >= ch && y ? out[o + x - row - ch] : 0;
      let q = 0;
      if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1;
      else if (f === 4) { const e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      out[o + x] = z[s + x] + q;
    }
  }
  return { w, h, ch, out };
}
const bones = J.skins[0].joints.map((j) => J.nodes[j].name),
  prims = J.meshes.flatMap((m) => m.primitives).filter((p) => p.attributes.JOINTS_0 !== undefined),
  skinPrim = prims.reduce((a, b) => (J.accessors[a.indices].count > J.accessors[b.indices].count ? a : b)),
  mat = J.materials[skinPrim.material],
  paint = png(mat.pbrMetallicRoughness.baseColorTexture.index),
  shade = png(mat.occlusionTexture.index),
  P0 = read(skinPrim.attributes.POSITION), N0 = read(skinPrim.attributes.NORMAL), T0 = read(skinPrim.attributes.TEXCOORD_0),
  C0 = read(skinPrim.attributes.COLOR_0), J0 = read(skinPrim.attributes.JOINTS_0), W0 = read(skinPrim.attributes.WEIGHTS_0), I0 = read(skinPrim.indices),
  count = P0.length / 3, cw = C0.length / count;

// ---------------------------------------------------------------- Peças
const up = Int32Array.from({ length: count }, (_, i) => i),
  find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; },
  spots = new Map();
for (let i = 0; i < count; i++) {
  const k = [0, 1, 2].map((a) => Math.round(P0[i * 3 + a] * 2e5)).join(), j = spots.get(k);
  if (j === undefined) spots.set(k, i); else up[find(i)] = find(j);
}
for (let t = 0; t < I0.length; t += 3) { up[find(I0[t])] = find(I0[t + 1]); up[find(I0[t + 1])] = find(I0[t + 2]); }
const lots = new Map();
for (let t = 0; t < I0.length; t += 3) {
  const r = find(I0[t]), o = lots.get(r) ?? lots.set(r, { tris: [], lo: [9, 9, 9], hi: [-9, -9, -9] }).get(r);
  for (let q = 0; q < 3; q++) { const v = I0[t + q]; o.tris.push(v); for (let a = 0; a < 3; a++) { o.lo[a] = Math.min(o.lo[a], P0[v * 3 + a]); o.hi[a] = Math.max(o.hi[a], P0[v * 3 + a]); } }
}
const all = [...lots.values()], n3 = (o) => o.tris.length / 3, mid = (o, a) => (o.lo[a] + o.hi[a]) / 2, size = (o, a) => o.hi[a] - o.lo[a],
  /** Olhos: duas bolas de uns 25 mm, uma de cada lado. */
  eyes = all.filter((o) => [0, 1, 2].every((a) => Math.abs(size(o, a) - 0.026) < 0.004) && mid(o, 2) > 0.04 && n3(o) > 500).sort((a, b) => mid(a, 0) - mid(b, 0)),
  eyeY = mid(eyes[0], 1),
  near = all.filter((o) => o.hi[1] > eyeY - 0.1 && !eyes.includes(o)),
  head = near.reduce((a, b) => (n3(a) > n3(b) ? a : b)),
  ears = near.filter((o) => o !== head && n3(o) > 800 && Math.abs(mid(o, 0)) > 0.05 && size(o, 0) < 0.05).sort((a, b) => mid(a, 0) - mid(b, 0)),
  scalp = near.find((o) => o !== head && n3(o) > 800 && o.hi[1] > eyeY + 0.1 && size(o, 0) > 0.12),
  beard = near.find((o) => o !== head && n3(o) > 800 && o.hi[1] < eyeY && size(o, 0) > 0.05);
if (eyes.length !== 2 || ears.length !== 2) throw Error(`olhos ${eyes.length}, orelhas ${ears.length}`);
console.log(who, "cabeça", n3(head), "couro", scalp && n3(scalp), "barba", beard && n3(beard), "olho", n3(eyes[0]), "orelha", n3(ears[0]));

// ---------------------------------------------------------------- Encaixe
/** Do corpo do Mojulo para o molde do jogo, com os olhos no mesmo lugar. */
const EYES = 1.567, move = [-(mid(eyes[0], 0) + mid(eyes[1], 0)) / 2, EYES - eyeY, A.z ?? -0.007],
  bare = (v) => [P0[v * 3] + move[0], P0[v * 3 + 1] + move[1], P0[v * 3 + 2] + move[2]],
  place = (v) => { const p = bare(v); return A.molda ? A.molda(...p) : p; },
  headish = bones.map((n) => /head|jaw/i.test(n)),
  /** Quanto o ponto é da cabeça; o resto é pescoço. */
  held = (v) => { let s = 0; for (let k = 0; k < 4; k++) if (headish[J0[v * 4 + k]]) s += W0[v * 4 + k]; return Math.min(1, W0 instanceof Float32Array ? s : s / 255); };

// As pálpebras do Mojulo passam do canto do olho, como duas abas. Ali a pele assenta
// na superfície em volta, com a normal junto.
{
  const own = [...new Set(head.tris)], R = 0.0062;
  for (const e of eyes) for (const side of [-1, 1]) {
    const cx = mid(e, 0) + move[0] + side * 0.0172, cy = EYES + 0.0005, ring = [];
    for (const v of own) { const [x, y, z] = bare(v), d = Math.hypot(x - cx, (y - cy) * 0.8); if (z > 0.03 && d > R && d < R * 1.7 && side * (x - cx) > -0.003) ring.push([x, y, z, N0[v * 3], N0[v * 3 + 1], N0[v * 3 + 2]]); }
    if (ring.length < 6) continue;
    for (const v of own) {
      const [x, y, z] = bare(v), d = Math.hypot(x - cx, (y - cy) * 0.8); if (z < 0.03 || d > R) continue;
      const k = Math.min(1, (1 - d / R) * 3); let sum = 0; const m = [0, 0, 0, 0];
      for (const q of ring) { const w = 1 / (1e-7 + (q[0] - x) ** 2 + (q[1] - y) ** 2); sum += w; for (let a = 0; a < 4; a++) m[a] += w * q[a + 2]; }
      const l = Math.hypot(m[1], m[2], m[3]); P0[v * 3 + 2] += (Math.min(z, m[0] / sum - 0.0004) - z) * k; for (let a = 0; a < 3; a++) N0[v * 3 + a] = N0[v * 3 + a] * (1 - k) + (m[a + 1] / l) * k;
    }
  }
}

// ---------------------------------------------------------------- Pintura
const SIDE = 1024, MAIN = 804, EDGE = 0.03, ZC = -0.012, YC = 1.58, TOP = 0.15, LOW = 1.37,
  /** Volta da cabeça, com mais pontos no rosto do que na nuca. */
  turn = (az) => { const s = az / Math.PI; return EDGE + (0.5 + 0.5 * (1.3 * s - 0.3 * s ** 3)) * (1 - 2 * EDGE); },
  around = (x, y, z) => { const r = Math.hypot(x, z - ZC), h = y > YC ? Math.atan2(y - YC, r) * 0.095 : y - YC; return [turn(Math.atan2(x, z - ZC)) * SIDE, 4 + ((TOP - h) / (TOP + YC - LOW)) * (MAIN - 8)]; },
  /** Faixa de baixo: orelha direita, esquerda, olho direito e esquerdo. O canto é branco. */
  box = (n) => [[12, MAIN + 8, 200], [224, MAIN + 8, 200], [440, MAIN + 8, 200], [652, MAIN + 8, 200]][n],
  flat = (n, o) => { const eye = n > 1, a = eye ? 0 : 2, c0 = mid(o, a) + move[a], c1 = mid(o, 1) + move[1], w = Math.max(size(o, a), size(o, 1)) * (eye ? 1 : 1.04), [x0, y0, s] = box(n); return (x, y, z) => [x0 + s * (0.5 + ((eye ? x : z) - c0) / w), y0 + s * (0.5 - (y - c1) / w)]; },
  lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }),
  canvas = new Float32Array(SIDE * SIDE * 4), height = new Float32Array(SIDE * TALL), depth = new Float32Array(SIDE * SIDE).fill(-1e9);
/** Cor em um ponto do atlas de origem, em luz linear, já com a sombra dos vãos. */
function pick(u, v, out) {
  const at = (M, c) => { const x = Math.min(M.w - 1.001, Math.max(0, u * M.w - 0.5)), y = Math.min(M.h - 1.001, Math.max(0, v * M.h - 0.5)), i = x | 0, j = y | 0, f = x - i, g = y - j, q = (a, b) => { const s = M.out[(b * M.w + a) * M.ch + c]; return M === paint ? lin[s] : s / 255; }; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; };
  const ao = 0.45 + 0.55 * at(shade, 0);
  for (let c = 0; c < 3; c++) out[c] = at(paint, c) * ao;
}
function bake(o, map, far, tone) {
  const c = [0, 0, 0];
  for (let t = 0; t < o.tris.length; t += 3) {
    const V = [o.tris[t], o.tris[t + 1], o.tris[t + 2]], W = V.map(place), Q = W.map((p) => map(...p)), D = W.map((p) => far(...p));
    // Quem cruza a nuca é pintado dos dois lados.
    const span = SIDE * (1 - 2 * EDGE), wrap = map === around && Math.max(...Q.map((q) => q[0])) - Math.min(...Q.map((q) => q[0])) > SIDE / 2;
    if (wrap) for (const q of Q) if (q[0] < SIDE / 2) q[0] += span;
    for (const off of map === around ? [-span, 0, span] : [0]) {
      const [[ax, ay], [bx, by], [cx, cy]] = Q.map(([x, y]) => [x + off, y]), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(SIDE - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(map === around ? MAIN : SIDE - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, w2 = 1 - w0 - w1;
        if (w0 < -0.002 || w1 < -0.002 || w2 < -0.002) continue;
        const d = w0 * D[0] + w1 * D[1] + w2 * D[2], i = y * SIDE + x;
        if (d <= depth[i]) continue;
        depth[i] = d;
        pick(w0 * T0[V[0] * 2] + w1 * T0[V[1] * 2] + w2 * T0[V[2] * 2], w0 * T0[V[0] * 2 + 1] + w1 * T0[V[1] * 2 + 1] + w2 * T0[V[2] * 2 + 1], c);
        for (let k = 0; k < 3; k++) c[k] *= w0 * C0[V[0] * cw + k] + w1 * C0[V[1] * cw + k] + w2 * C0[V[2] * cw + k];
        tone?.(c, w0 * W[0][0] + w1 * W[1][0] + w2 * W[2][0], w0 * W[0][1] + w1 * W[1][1] + w2 * W[2][1], w0 * W[0][2] + w1 * W[1][2] + w2 * W[2][2]);
        canvas.set([c[0], c[1], c[2], 1], i * 4);
      }
    }
  }
}
const reach = (x, y, z) => Math.hypot(x, y > YC ? y - YC : 0, z - ZC),
  globes = eyes.map((o) => ({ at: [0, 1, 2].map((a) => mid(o, a) + move[a]), r: size(o, 1) / 2 })),
  ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); },
  /** Tom da pele e o risco dos cílios na beira da pálpebra. */
  skinTone = (c, x, y, z) => {
    for (let k = 0; k < 3; k++) c[k] *= A.pele?.[k] ?? 1;
    for (const { at, r } of globes) { const d = Math.hypot(x - at[0], y - at[1], z - at[2]) - r; if (z > at[2] && d < 0.004) { const k = (1 - ss(0.0006, 0.0024, d)) * (y > at[1] ? 0.9 : 0.45); for (let q = 0; q < 3; q++) c[q] *= 1 - k * [0.86, 0.9, 0.92][q]; } }
  },
  hairTone = (c) => { for (let k = 0; k < 3; k++) c[k] *= A.pelo?.[k] ?? 1; };
bake(head, around, reach, skinTone);
if (scalp && A.couro !== false) bake(scalp, around, reach, hairTone);
if (beard) bake(beard, around, reach, hairTone);
const maps = [flat(0, ears[0]), flat(1, ears[1]), flat(2, eyes[0]), flat(3, eyes[1])];
bake(ears[0], maps[0], (x) => -x, skinTone); bake(ears[1], maps[1], (x) => x, skinTone);
/** O olho do Mojulo é chapado: aqui ele ganha fibras na íris, anel escuro, pupila e branco de gente. */
const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); },
  wavy = (a, k) => { const i = Math.floor(a), f = a - i, t = f * f * (3 - 2 * f); return noise(((i % k) + k) % k, k) * (1 - t) + noise((((i + 1) % k) + k) % k, k) * t; };
for (const n of [0, 1]) {
  const [x0, y0, s] = box(n + 2), iris = A.iris ?? [0.13, 0.06, 0.028];
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const X = (x + 0.5) / s - 0.5, Y = (y + 0.5) / s - 0.5, d = Math.hypot(X, Y) / 0.245, a = (Math.atan2(Y, X) / Math.PI + 1) / 2,
      fibre = 0.5 * wavy(a * 90, 90) + 0.5 * wavy(a * 41, 41), i = (y0 + y) * SIDE + x0 + x, vein = Math.max(0, wavy(a * 23 + d * 1.3, 23) - 0.55) * ss(1.25, 2, d),
      white = [0.62 - 0.1 * vein, 0.55 - 0.42 * vein, 0.49 - 0.4 * vein].map((v) => v * (1 - 0.5 * ss(1.15, 2.05, d))), lit = (0.55 + 0.9 * fibre) * (1 + 0.7 * (1 - ss(0.38, 0.72, d))) * (1 - 0.75 * ss(0.74, 1, d)),
      hole = 1 - ss(0.33, 0.38, d), edge = ss(0.93, 1.06, d);
    for (let k = 0; k < 3; k++) canvas[i * 4 + k] = (iris[k] * lit * (1 - hole) + 0.002 * hole) * (1 - edge) + white[k] * edge;
    canvas[i * 4 + 3] = 1;
  }
}
// Orelha é só pele: o Mojulo pinta cabelo na base dela.
for (const n of [0, 1]) { const [x0, y0, s] = box(n), at = (y0 + s * 0.45 | 0) * SIDE + x0 + (s * 0.35 | 0), skin = [0, 1, 2].map((k) => canvas[at * 4 + k]); for (let y = y0; y < y0 + s; y++) for (let x = x0; x < x0 + s; x++) { const i = (y * SIDE + x) * 4, k = 1 - ss(0.3, 0.75, canvas[i] / skin[0]); for (let c = 0; c < 3; c++) canvas[i + c] = canvas[i + c] * (1 - k) + skin[c] * 0.8 * k; } }
// Nuca e pescoço de um tom só.
for (const [x0, y0, w, h] of A.nuca ?? []) { const old = canvas.slice(), R = 26; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const c = [0, 0, 0]; let s = 0; for (let b = -R; b <= R; b += 6) for (let a = -R; a <= R; a += 6) { const j = (Math.min(MAIN - 4, y + b) * SIDE + Math.min(SIDE - 1, Math.max(0, x + a))) * 4; if (old[j] < 0.16) continue; s++; for (let k = 0; k < 3; k++) c[k] += old[j + k]; } const i = (y * SIDE + x) * 4; if (s && old[i] > 0.16) for (let k = 0; k < 3; k++) canvas[i + k] = c[k] / s; } }
// Remendos: copia um pedaço bom por cima de um ruim.
for (const [x0, y0, w, h, dx, dy] of A.remendo ?? []) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const e = Math.min(1, Math.min(x - x0, x0 + w - 1 - x, y - y0, y0 + h - 1 - y) / 6 + noise(x, y) * 0.5), i = (y * SIDE + x) * 4, j = ((y + dy) * SIDE + x + dx) * 4; for (let k = 0; k < 3; k++) canvas[i + k] = canvas[i + k] * (1 - e) + canvas[j + k] * e; height[i / 4] = height[j / 4]; }
// Retoques: a emenda da barba some e a borda reta no pescoço vira penugem rala.
for (const [x, y0, y1, w = 7] of A.costura ?? []) for (let y = y0; y < y1; y++) for (let q = -w; q <= w; q++) { const t = (q + w) / (2 * w), jit = Math.round(3 * noise(y, q)), a = (y * SIDE + x - w - 2 - jit) * 4, b = (y * SIDE + x + w + 2 + jit) * 4, i = (y * SIDE + x + q) * 4; for (let k = 0; k < 3; k++) canvas[i + k] = canvas[a + k] * (1 - t) + canvas[b + k] * t; }
for (const [x0, x1, y0, y1] of A.desbota ?? []) for (let y = y0; y < y1; y++) { const dir = Math.sign(x1 - x0), wide = Math.abs(x1 - x0), a = (y * SIDE + x0 - 8 * dir) * 4; for (let q = -2; q < wide; q++) { const i = (y * SIDE + x0 + q * dir) * 4, k1 = Math.min(1, Math.max(0, q / wide) ** 0.8), g = Math.min(1, k1 * k1 * (0.72 + 0.5 * noise(x0 + q, Math.floor(y / 5)))); for (let k = 0; k < 3; k++) canvas[i + k] = canvas[a + k] * (1 - g) + canvas[i + k] * g; } }
// Sangra a cor para fora das ilhas: de longe a textura encolhe e o fundo não pode aparecer.
for (let pass = 0; pass < 24; pass++) {
  const next = [];
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const i = y * SIDE + x; if (canvas[i * 4 + 3]) continue;
    let s = 0; const c = [0, 0, 0];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= SIDE || Y >= SIDE) continue; const j = Y * SIDE + X; if (canvas[j * 4 + 3]) { s++; for (let k = 0; k < 3; k++) c[k] += canvas[j * 4 + k]; } }
    if (s) next.push(i, c[0] / s, c[1] / s, c[2] / s);
  }
  for (let k = 0; k < next.length; k += 4) canvas.set([next[k + 1], next[k + 2], next[k + 3], 1], next[k] * 4);
}
// Relevo do rosto: fio, ruga e beira de lábio são mais escuros que a volta; vira altura.
{
  const lum = new Float32Array(SIDE * SIDE), blur = (a, n) => { const o = new Float32Array(a.length), t = new Float32Array(a.length); for (const [from, to, sx, sy] of [[a, t, 1, 0], [t, o, 0, 1]]) for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { let s = 0; for (let q = -n; q <= n; q++) s += from[Math.min(SIDE - 1, Math.max(0, y + sy * q)) * SIDE + Math.min(SIDE - 1, Math.max(0, x + sx * q))]; to[y * SIDE + x] = s / (2 * n + 1); } return o; };
  for (let i = 0; i < lum.length; i++) lum[i] = Math.log(0.02 + 0.3 * canvas[i * 4] + 0.6 * canvas[i * 4 + 1] + 0.1 * canvas[i * 4 + 2]);
  const fine = blur(lum, 1), wide = blur(lum, 5);
  for (let y = 0; y < MAIN; y++) for (let x = 0; x < SIDE; x++) { const i = y * SIDE + x; height[i] = Math.max(-0.0009, Math.min(0.0009, (fine[i] - wide[i]) * 0.0016)); }
}
const tone = new Float32Array(SIDE * TALL).fill(1), WHITE = SIDE - 24, SIZE = SIDE * TALL;
dressmaker(height, tone, SIDE, A.roupa ?? {});
const page = Buffer.alloc(SIZE * 4, 255), relief = Buffer.alloc(SIZE * 4, 255), code = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
/** Quantos metros vale um ponto da pintura, em cada direção: a inclinação é altura por distância. */
const metres = (x, y) => { if (y < MAIN) return [0.55 / SIDE / 1.3, (TOP + YC - LOW) / MAIN]; if (y < SIDE) return [0.07 / 200, 0.07 / 200]; for (const I of Object.values(ISLES)) if (x >= I.x && x < I.x + I.w && y >= I.y && y < I.y + I.h) return [I.round / (I.w * 0.88), Math.abs(I.to - I.from) / I.h]; return [1, 1]; };
for (let y = 0; y < TALL; y++) for (let x = 0; x < SIDE; x++) {
  const i = y * SIDE + x, white = x >= WHITE && y >= WHITE && y < SIDE;
  for (let k = 0; k < 3; k++) page[i * 4 + k] = code(white ? 1 : y >= SIDE ? tone[i] : canvas[i * 4 + 3] ? Math.min(1, canvas[i * 4 + k]) : 0.2);
  const eye = y >= MAIN && y < SIDE && x > 430, [mx, my] = metres(x, y), h = (X, Y) => height[Math.min(TALL - 1, Math.max(0, Y)) * SIDE + Math.min(SIDE - 1, Math.max(0, X))],
    // Beirada de ilha dá um degrau que não existe: limita.
    lean = (d, m) => (white || eye ? 0 : Math.max(-STEEP, Math.min(STEEP, d / (2 * m)))), S = y < SIDE ? SPAN.face : SPAN.cloth, g = [lean(h(x + 1, y) - h(x - 1, y), mx) * ((mx * SIDE) / S[0]), lean(h(x, y + 1) - h(x, y - 1), my) * ((my * TALL) / S[1])];
  for (let k = 0; k < 2; k++) relief[i * 4 + k] = 128 + Math.round(Math.max(-1, Math.min(1, g[k] / STEEP)) * 127); relief[i * 4 + 2] = 128;
}
const browser = await chromium.launch({ channel: "msedge" }).catch(() => chromium.launch()), tab = await browser.newPage(), weights = [];
for (const [name, data, q] of [["", page, 0.86], ["-relevo", relief, 0.9]]) {
  const url = await tab.evaluate(async ([b64, w, h, q]) => {
    const d = new Uint8ClampedArray(await (await fetch("data:application/octet-stream;base64," + b64)).arrayBuffer());
    const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").putImageData(new ImageData(d, w, h), 0, 0); return c.toDataURL("image/webp", q);
  }, [data.toString("base64"), SIDE, TALL, q]), picture = Buffer.from(url.split(",")[1], "base64");
  writeFileSync(path.join(root, `public/cast/${who}${name}.webp`), picture); weights.push((picture.length / 1024).toFixed(0) + " KB");
}
await browser.close();

// ---------------------------------------------------------------- Malha
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;
const out = { pos: [], nor: [], uv: [], kind: [], held: [], near: [], far: [] };
/** `kind` como em flesh.ts: 0 pele, 1 cabelo, 6 olho. */
function add(o, map, kind, goal, farGoal, keep) {
  const ids = new Map(), pos = [], nor = [], uv = [], h = [], idx = [];
  for (let t = 0; t < o.tris.length; t += 3) {
    const V = [o.tris[t], o.tris[t + 1], o.tris[t + 2]], W = V.map(place); if (keep && !W.every((p, i) => keep(p, V[i]))) continue;
    const Q = W.map((p) => map(...p)), wrap = map === around && Math.max(...Q.map((q) => q[0])) - Math.min(...Q.map((q) => q[0])) > SIDE / 2;
    if (wrap) for (const q of Q) if (q[0] < SIDE / 2) q[0] += SIDE * (1 - 2 * EDGE);
    for (let q = 0; q < 3; q++) {
      const v = V[q], n = [0, 1, 2].map((a) => N0[v * 3 + a]), k = [...W[q].map((x) => Math.round(x * 1e5)), ...n.map((x) => Math.round(x * 6)), Math.round(Q[q][0] * 4)].join(); let i = ids.get(k);
      if (i === undefined) { ids.set(k, (i = h.length)); pos.push(...W[q]); nor.push(...n); uv.push(Math.min(1, Q[q][0] / SIDE), Math.min(1, Q[q][1] / TALL)); h.push(kind === 0 ? held(v) : 1); }
      idx.push(i);
    }
  }
  const P = Float32Array.from(pos), extra = new Float32Array(h.length * 5);
  for (let i = 0; i < h.length; i++) extra.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2] * 4, uv[i * 2 + 1] * 4], i * 5);
  const slim = (from, n) => MeshoptSimplifier.simplifyWithAttributes(from, P, 3, extra, 5, [0.35, 0.35, 0.35, 0.6, 0.6], null, n * 3, 1)[0],
    A1 = slim(Uint32Array.from(idx), goal), B1 = slim(A1, farGoal), used = new Map(), base = out.held.length, take = (list, into) => { for (const v of list) { let i = used.get(v); if (i === undefined) { used.set(v, (i = base + used.size)); out.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); out.nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); out.uv.push(uv[v * 2], uv[v * 2 + 1]); out.kind.push(kind); out.held.push(h[v]); } into.push(i); } };
  take(A1, out.near); take(B1, out.far); console.log("  ", kind, idx.length / 3, "->", A1.length / 3, "/", B1.length / 3);
}
const LIP = A.gola ?? 1.372;
add(head, around, 0, 9000, 1500, ([x, y, z]) => y > LIP && Math.hypot(x, z + 0.012) < (y < 1.44 ? 0.082 + 0.25 * (1.44 - y) : 1) && Math.hypot(x, z - 0.045, y - 1.49) > 0.026);
if (scalp && A.couro !== false) add(scalp, around, 1, 900, 200);
if (beard) add(beard, around, 1, 1700, 250);
add(ears[0], maps[0], 0, 750, 90); add(ears[1], maps[1], 0, 750, 90);
for (const n of [0, 1]) add(eyes[n], maps[n + 2], 6, 300, 40, ([, , z]) => z > globes[n].at[2] + 0.002);
const verts = out.held.length, note = Buffer.from(JSON.stringify({ verts, near: out.near.length, far: out.far.length })), size4 = Buffer.alloc(4);
size4.writeUInt32LE(note.length);
const body = Buffer.concat([size4, note, ...[Float32Array.from(out.pos), Float32Array.from(out.nor), Float32Array.from(out.uv), Float32Array.from(out.kind), Float32Array.from(out.held), Uint32Array.from(out.near), Uint32Array.from(out.far)].map((a) => Buffer.from(a.buffer))]);
mkdirSync(path.join(root, "tools/elenco/rostos"), { recursive: true });
writeFileSync(path.join(root, `tools/elenco/rostos/${who}.bin`), gzipSync(body, { level: 9 }));
console.log(who, "rosto:", verts, "vértices,", out.near.length / 3, "/", out.far.length / 3, "triângulos, pintura e relevo", weights.join(" e "));
