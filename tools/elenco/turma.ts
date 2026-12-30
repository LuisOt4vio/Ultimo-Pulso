import * as T from "three";
import { headField, warp, type Face, type Mesh, empty } from "./face";
import { above, block, cloud, either, hit, mount, patch, push, ribbon, snap, type Field, type Frame } from "./gear";
import { base, solid, type Crew, type Cut, type Kit } from "./elenco";
import { arc, cap, dice, fall, lock, scalp, settle, sheet } from "./hair";
import type { Bead, Tone, V3 } from "./sculpt";

/**
 * A turma do multiplayer: seis pessoas que não têm nada a ver com a história.
 * Cada uma se reconhece de longe, pela silhueta e pela cor. Toda pessoa olha
 * para +Z: a ESQUERDA dela fica em +X e a DIREITA em -X.
 */
export type Member = "bento" | "duda" | "nino" | "cida" | "teo" | "jade";

const cloth = (color: number, rough = 0.82): Tone => ({ color, channel: -4, finish: [0, rough] }),
  rubber = (color: number, rough = 0.5): Tone => ({ color, channel: -5, finish: [0, rough] }),
  metal = (color: number, rough = 0.35): Tone => ({ color, channel: -1, finish: [0.8, rough] }),
  plastic = (color: number, rough = 0.42): Tone => ({ color, channel: -1, finish: [0.05, rough] });
const silver = cloth(0xc9d0cc, 0.4),
  black = rubber(0x17181a),
  steel = metal(0x9a9da2);
const tube = (pts: V3[], r: number, seg = 24, around = 8, closed = false) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), closed), seg, r, around, closed);
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------------------------------------------------------------- Roupa
const trunk = (field: Field): Frame => ({ field, at: [0, 0, -0.012], axis: [0, 1, 0], front: [0, 0, 1] });
/** Faixa em volta do tronco, na altura `y`. */
const hoop = (m: Mesh, f: Field, y: number, w: number, thick: number, tone: Tone, lift = 0.0006, steps = 52) =>
  ribbon(m, f, Array.from({ length: 16 }, (_, i) => hit(trunk(f), i * 22.5, y).p.toArray() as V3), w, thick, tone, 0, steps, true, lift);
/** Faixa em volta da manga: `seg` 0 no braço, 1 no antebraço; `t` ao longo dele. */
function band(k: Kit, arms: Field[], s: number, seg: 0 | 1, t: number, w: number, thick: number, tone: Tone, lift = 0.0006) {
  const [sh, el, wr] = k.shoulder(s), a = seg ? el : sh, b = seg ? wr : el, f = arms[s < 0 ? 0 : 1];
  const axis = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize().toArray() as V3;
  const fr: Frame = { field: f, at: lerp(a, b, t), axis, front: [0, 0, 1] };
  ribbon(k.wear, f, Array.from({ length: 12 }, (_, i) => hit(fr, i * 30, 0, 0.1).p.toArray() as V3), w, thick + 0.0014, tone, 0, 30, true, lift + 0.0016);
}
/** Faixa em volta da perna. */
const cuff = (m: Mesh, legs: Field, s: number, y: number, w: number, thick: number, tone: Tone, lift = 0.0006) =>
  ribbon(m, legs, Array.from({ length: 12 }, (_, i) => hit({ field: legs, at: [s * 0.095, y, -0.012], axis: [0, 1, 0], front: [0, 0, 1] }, i * 30, 0, 0.088).p.toArray() as V3), w, thick, tone, 0, 32, true, lift);
/** Capuz caído nas costas: um rolo de pano em volta do pescoço. */
function hood(k: Kit, tone: Tone) {
  const { c, W } = k, from = c.shapes.length;
  c.limb(0, [[-0.046 * W, 1.372, 0.062, 0.014], [-0.088 * W, 1.396, 0.02, 0.021], [-0.1 * W, 1.402, -0.04, 0.027], [-0.066 * W, 1.392, -0.1, 0.034], [0, 1.372, -0.126, 0.04], [0.066 * W, 1.392, -0.1, 0.034], [0.1 * W, 1.402, -0.04, 0.027], [0.088 * W, 1.396, 0.02, 0.021], [0.046 * W, 1.372, 0.062, 0.014]] as Bead[], tone, { k: 0.014, smooth: 4 });
  c.mass(0, [0, 1.325, -0.128], [0.082 * W, 0.062, 0.034], tone, { k: 0.03 });
  c.mass(0, [0, 1.462, -0.018], [0.064 * W, 0.082, 0.07], tone, { k: 0.008, cut: true });
  c.limb(0, [[-0.05, 1.36, -0.158, 0.004], [0, 1.33, -0.168, 0.006], [0.05, 1.36, -0.158, 0.004]] as Bead[], tone, { k: 0.02, cut: true, smooth: 3 });
  const all = c.shapes.slice(), own = c.shapes.slice(from);
  const f: Field = (x, y, z) => c.field(all, x, y, z);
  k.avoid((x, y, z) => c.field(own, x, y, z));
  return f;
}
/** Zíper no meio da frente. */
function zipper(m: Mesh, f: Field, from: number, to: number, tone: Tone, lift = 0.0008) {
  const pts: V3[] = []; for (let i = 0; i <= 8; i++) pts.push([0, from + ((to - from) * i) / 8, 0.14]);
  ribbon(m, f, pts, 0.017, 0.0022, tone, 0, 30, false, lift); ribbon(m, f, pts, 0.0055, 0.003, steel, 0, 30, false, lift + 0.0016);
  mount(m, f, [0, from - 0.006, 0.14], block(0.008, 0.02, 0.004, 0.2), steel, 0, lift + 0.0045);
}
const plus = (r: number, w: number, d: number) => { const s = new T.Shape(([[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]] as const).map(([x, y]) => new T.Vector2(x, y))); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
const bolt = (h: number, d: number) => { const s = new T.Shape(([[0.1, 0.5], [-0.3, -0.06], [-0.03, -0.06], [-0.12, -0.5], [0.3, 0.1], [0.02, 0.1], [0.26, 0.5]] as const).map(([x, y]) => new T.Vector2(x * h, y * h))); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); };
/** Cruz de socorro em cima de um remendo branco. */
function cross(m: Mesh, f: Field, at: V3, size: number) {
  patch(m, f, at, size, size, 0.0022, cloth(0xe6e4dc, 0.7), 0, 0.0008, 0.1);
  mount(m, f, at, plus(size * 0.36, size * 0.12, 0.0016), plastic(0xc0211f), 0, 0.0034);
}
/** Borda da abertura de um casaco: onde o pano de fora acaba, na altura `y`. */
function rims(f: Field, open: Field, ys: number[]): V3[] {
  return ys.map((y) => { for (let x = 0.01; x < 0.13; x += 0.001) { const p = snap(f, [x, y, 0.16]); const q = p.clone(); q.z -= 0.004; if (open(q.x, q.y, q.z) < 0) return [p.x + 0.004, y, p.z + 0.003] as V3; } return [0.05, y, 0.12] as V3; });
}

// ---------------------------------------------------------------- Cabeça
const O: V3 = [0, 0.03, -0.0125], R: V3 = [0.0775, 0.0915, 0.0955];
/** O crânio `lift` metros maior, como campo: para prender coisa em chapéu. */
const ball = (lift: number): Field => (x, y, z) => (Math.hypot((x - O[0]) / (R[0] + lift), (y - O[1]) / (R[1] + lift), (z - O[2]) / (R[2] + lift)) - 1) * (0.088 + lift);
/** Casca de chapéu: do alto até `edge` graus, `lift` metros acima da pele, com a beirada dobrada para dentro. */
function dome(m: Mesh, lift: (az: number, t: number) => number, edge: (az: number) => number, tone: Tone, thick = 0.004, wave?: (az: number, t: number) => number) {
  const N = 60, M = 20, grid: { p: T.Vector3; k: number }[][] = [];
  for (let j = 0; j <= M + 2; j++) { const row: { p: T.Vector3; k: number }[] = [];
    for (let i = 0; i <= N; i++) { const az = 180 - (i * 360) / N, t = Math.min(1, j / M), pol = Math.max(0.4, t * edge(az)) - (j > M + 1 ? 5 : 0), l = lift(az, t) + (wave?.(az, t) ?? 0) - (j > M ? thick : 0); row.push({ p: new T.Vector3(...scalp(az, pol, l)), k: j > M ? 0.5 : j === M ? 1.15 : 1 }); }
    grid.push(row); }
  push(m, grid, tone, 0, true);
}
/** Aba: sai da casca na direção `az0`, com `wide` graus para cada lado. */
function visor(m: Mesh, az0: number, wide: number, pol: number, lift: number, long: number, tone: Tone, drop: number, curl: number) {
  const N = 22, M = 7, th = 0.0035, a0 = (az0 * Math.PI) / 180, dir = new T.Vector3(Math.sin(a0), 0, Math.cos(a0)), grid: { p: T.Vector3; k: number }[][] = [];
  for (const under of [0, 1]) for (let n = 0; n <= M; n++) { const r = under ? 1 - n / M : n / M, row: { p: T.Vector3; k: number }[] = [];
    for (let i = 0; i <= N; i++) { const u = 1 - (2 * i) / N, p = new T.Vector3(...scalp(az0 + u * wide, pol, lift)); p.addScaledVector(dir, long * r * Math.sqrt(Math.max(0, 1 - u ** 4)) * (1 - 0.22 * u * u)); p.y -= drop * r + curl * u * u * (0.35 + 0.65 * r) - (under ? -th : 0); row.push({ p, k: under ? 0.55 : r > 0.95 ? 1.2 : 1 }); }
    grid.push(row); }
  push(m, grid, tone, 0);
}
/** Óculos: `cat` levanta a ponta de fora. */
function specs(m: Mesh, color: number, w: number, h: number, cat: number, soft = 0.85, y0 = -0.002) {
  const rim = plastic(color, 0.35);
  for (const s of [-1, 1]) { const pts: V3[] = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** soft; pts.push([s * (0.0335 + x * w), y0 + Math.sign(q) * Math.abs(q) ** soft * h + cat * Math.max(0, x) * Math.max(0, q + 0.4), 0.0965 - 0.005 * Math.max(0, x)]); }
    solid(m, tube(pts, 0.0017, 44, 6, true), rim); solid(m, tube([[s * (0.0335 + w), y0 + 0.004 + cat * 0.6, 0.091], [s * 0.069, 0.004, 0.062], [s * 0.0745, 0.003, 0.0], [s * 0.0765, -0.012, -0.016]], 0.0015, 20, 6), rim); }
  solid(m, tube([[-0.0115, y0 + 0.002, 0.0975], [0, y0 + 0.0055, 0.1], [0.0115, y0 + 0.002, 0.0975]], 0.0015, 10, 6), rim);
}
/** Cabelo curto dos lados e da nuca, para baixo de um chapéu. */
const sides = (m: Mesh, at: V3, color: number, o: { from?: number; p0?: number; end: number; nape: number; seed: number; lift?: number }) => {
  const r = dice(o.seed), a0 = o.from ?? 70, n = 84;
  sheet(m, at, 0, Array.from({ length: n }, (_, i) => { const az = a0 + ((360 - 2 * a0) * i) / (n - 1), k = Math.max(0, Math.cos(((az - 180) * Math.PI) / 180)) ** 0.7; return fall(az, az, o.p0 ?? 56, 86 + 22 * k, o.end + (o.nape - o.end) * k + (r() - 0.5) * 0.005, o.lift ?? 0.003, 0.002); }), color, { seed: o.seed, rows: 13, rip: 0.0018, rag: 0.12, clump: 5, thick: 0.002 });
};
/** Rosto da pessoa como superfície: o ponto da pele na direção `az`, na altura `y`. */
function skinAt(f: Face) { const hf = headField(f), w = warp(f), fr: Frame = { field: hf, at: [0, 0, -0.004], axis: [0, 1, 0], front: [0, 0, 1] };
  return (az: number, y: number, lift: number): V3 => { const { p, n } = hit(fr, az, y, 0.17), q = w(p.x, p.y, p.z); return [q[0] + n.x * lift, q[1], q[2] + n.z * lift]; }; }
/** Barba cheia, da costeleta ao queixo. `len` é quanto ela passa do osso. */
function beard(m: Mesh, at: V3, f: Face, color: number, len: number, seed: number, from = 86) {
  const on = skinAt(f), r = dice(seed), n = 92, curve = (a: number, k: readonly (readonly [number, number])[]) => { for (let i = 1; i < k.length; i++) if (a <= k[i][0]) { const t = (a - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * t; } return k[k.length - 1][1]; };
  const top = [[0, -0.0815], [9, -0.0805], [17, -0.0705], [24, -0.062], [38, -0.0545], [56, -0.043], [72, -0.018], [90, 0.004]] as const, bot = [[0, -0.102], [20, -0.099], [45, -0.086], [70, -0.068], [90, -0.052]] as const;
  sheet(m, at, 0, Array.from({ length: n }, (_, i) => { const az = -from + (2 * from * i) / (n - 1), a = Math.abs(az), y0 = curve(a, top) + (r() - 0.5) * 0.002, y1 = curve(a, bot), front = 1 - a / 90, path: V3[] = [];
    for (let j = 0; j <= 5; j++) { const t = j / 5; path.push(on(az, y0 + (y1 - y0) * t, 0.0004 + 0.0055 * Math.sin(Math.min(1, t * 1.3) * 1.5))); }
    const e = path[5], fade = from < 60 ? Math.sqrt(Math.max(0.04, 1 - (a / from) ** 4)) : 1; if (fade < 1) for (let j = 0; j <= 5; j++) path[j] = on(az * (0.86 + 0.14 * fade), y0 + (y1 - y0) * (0.5 + (j / 5 - 0.5) * fade), 0.0004 + 0.0055 * fade * Math.sin(Math.min(1, (j / 5) * 1.3) * 1.5)); path.push([e[0] * 0.95, e[1] - len * fade * (0.45 + 0.55 * front) * 0.6, e[2] * 0.97], [e[0] * 0.8, e[1] - len * fade * (0.4 + 0.6 * front), e[2] * 0.88]); return path; }), color, { seed, rows: 14, rip: 0.0018, rag: 0.18, clump: 3.4, thick: 0.002, gap: 0.0016 });
}
/** Bigode: dois leques que saem do meio. */
function stache(m: Mesh, at: V3, f: Face, color: number, wide: number, drop: number, seed: number) {
  const hf = headField(f), w = warp(f), on = (x: number, y: number, l: number): V3 => { const p = snap(hf, [x, y, 0.108], l); return w(p.x, p.y, p.z); };
  for (const s of [-1, 1]) sheet(m, at, 0, Array.from({ length: 22 }, (_, i) => { const t = i / 21; return [0, 0.33, 0.66, 1].map((u) => on(s * (wide * (0.6 * t + (0.03 + 0.37 * t) * u) - 0.0004), -0.0455 - 0.004 * t - (0.0135 + drop * t * t) * u, 0.0016 + 0.0044 * Math.sin(Math.PI * Math.min(1, 0.3 + u * 0.62)))); }), color, { seed: seed + s, rows: 8, rip: 0.001, rag: 0.12, clump: 3, thick: 0.0016, gap: 0.0008 });
}
/** Cachos: uma casca de gomos redondos em volta do crânio. */
function curls(m: Mesh, at: V3, color: number, lift: (az: number, t: number) => number, edge: (az: number) => number, count: number, size: number, seed: number) {
  const c = new T.Color(color), N = 128, M = 56, r = dice(seed), seeds: T.Vector3[] = [], s0 = m.pos.length / 3;
  for (let i = 0; i < count; i++) { const y = 1 - (1.72 * (i + 0.5)) / count, q = Math.sqrt(1 - y * y), a = i * 2.399963 + r() * 0.5; seeds.push(new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q).addScaledVector(new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), 0.16).normalize()); }
  const P: T.Vector3[] = [], K: number[] = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const az = ((i % N) / N) * 360 - 180, t = j / M, pol = t * edge(az), d = new T.Vector3(...scalp(az, pol)).sub(new T.Vector3(...O)); d.set(d.x / R[0], d.y / R[1], d.z / R[2]).normalize();
    let a = 9; for (const s of seeds) a = Math.min(a, d.distanceToSquared(s)); const b = Math.sqrt(Math.max(0, 1 - a / (size * size))), L = lift(az, t), h = L * (0.8 + 0.34 * b) - (t > 0.97 ? 0.002 : 0); P.push(new T.Vector3(...scalp(az, pol, h))); K.push(0.34 + 0.86 * b * b + 0.2 * (r() - 0.5)); }
  const nor = P.map(() => new T.Vector3()), W = N + 1, u = new T.Vector3(), v = new T.Vector3();
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; for (const [x, y, z] of [[a, d, e], [a, e, b]]) { u.subVectors(P[y], P[x]); v.subVectors(P[z], P[x]); u.cross(v); nor[x].add(u); nor[y].add(u); nor[z].add(u); m.idx.push(s0 + x, s0 + y, s0 + z); } }
  for (let j = 0; j <= M; j++) { nor[j * W].add(nor[j * W + N]); nor[j * W + N].copy(nor[j * W]); }
  P.forEach((p, i) => { const n = nor[i].normalize(); m.pos.push(p.x + at[0], p.y + at[1], p.z + at[2]); m.nor.push(n.x, n.y, n.z); m.col.push(c.r * K[i], c.g * K[i], c.b * K[i]); m.chan.push(-5); m.fin.push(0, 0.86); m.bone.push(0); });
}

// ---------------------------------------------------------------- Bento
/** Eletricista, 45 anos: grandão, rosto quadrado, nariz largo, barba cheia já grisalhando. */
const BENTO: Face = { ...base, skin: 0xb98463, lips: 0x8c5147, brow: 0x1c1512, eye: 0.88, open: 0.84, jaw: 1.14, cheek: 1.05, chin: 0.8, nose: 0.55, lip: 0.9, mouth: 1.08, frown: 0.25, gaunt: 0, age: 0.7, thick: 1.6, irisR: 0x3a2616, irisL: 0x3a2616, browY: -0.0008,
  id: { gap: 0.0012, tilt: -0.0006, peak: 0.94, almond: 0.9, long: 0.002, jawW: 0.08, cheekW: 0.0022, chinW: 0.3, noseW: 0.34, noseL: 0.0016, noseZ: 0.0008, hump: 0.0014, ridge: 0.8, arch: 0.7, browLen: 1.06, bags: 0.6, mouthW: 0.04 } };
const helmetShade = 0xd99a12;
const bento: Crew = {
  face: BENTO, man: true, wide: 1.2, skull: 1.07, lift: 0.022, cloth: cloth(0x46586e), pants: cloth(0x2b3038), baggy: 0.007, boots: { color: 0x3d2a1d, tall: true }, sleeve: 1.95, low: 0.95, glove: rubber(0x9a7441, 0.7),
  hair: (at) => { const m = empty(); cap(m, at, 0, 0x201a18, (az) => (Math.abs(az) < 60 ? 40 : 104)); sides(m, at, 0x2a2220, { from: 74, p0: 60, end: -0.004, nape: -0.05, seed: 11 }); beard(m, at, BENTO, 0x3a2f2a, 0.02, 12); stache(m, at, BENTO, 0x3a2f2a, 0.029, 0.008, 14); settle(m, at); return m; },
  hat: (m) => { // Capacete de obra: casco, três nervuras, aba em volta e raio na frente.
    const y = plastic(helmetShade, 0.34), L = 0.0215; dome(m, (_a, t) => L + 0.002 * t, () => 78, y, 0.005);
    const N = 48, grid: { p: T.Vector3; k: number }[][] = []; for (const [out, dy, k] of [[-0.004, 0.001, 0.7], [0, 0.0022, 1], [0.6, 0.0012, 1], [1, -0.0004, 1.2], [1, -0.0034, 0.7], [0.4, -0.0034, 0.5], [-0.004, -0.0028, 0.4]] as const) grid.push(Array.from({ length: N + 1 }, (_, i) => { const az = 180 - (i * 360) / N, a = (az * Math.PI) / 180, w = 0.011 + 0.036 * Math.max(0, Math.cos(a)) ** 1.6, p = new T.Vector3(...scalp(az, 78, L + 0.002)), o = Math.max(out, 0) * w; p.x += Math.sin(a) * (o + Math.min(0, out)); p.z += Math.cos(a) * (o + Math.min(0, out)); p.y += dy - 0.008 * Math.max(0, out) * Math.max(0, Math.cos(a)); return { p, k }; })); push(m, grid, y, 0, true);
    for (const x of [0, -0.031, 0.031]) { const q = Math.sqrt(1 - (x / (R[0] + L)) ** 2), pts: V3[] = [-60, -40, -20, 0, 20, 40, 60].map((d) => { const a = (d * Math.PI) / 180; return [x, O[1] + (R[1] + L) * Math.cos(a) * q, O[2] + (R[2] + L) * Math.sin(a) * q]; }); solid(m, tube(pts, x ? 0.0042 : 0.0058, 26, 7), y); }
    mount(m, ball(L), [0, 0.075, 0.11], block(0.036, 0.036, 0.003, 0.2), plastic(0x1b1b1c), 0, 0.0005); mount(m, ball(L), [0, 0.075, 0.11], bolt(0.028, 0.002), plastic(0xf4e3a0), 0, 0.0036); },
  dress: (k) => {
    k.c.mass(0, [0, 1.45, 0.02], [0.056, 0.07, 0.08], k.cloth, { k: 0.008, cut: true }); k.collar(k.cloth, { from: 28, drop: 0.005, low: 1.378, high: 1.438, tip: 16, lift: 0.01, flare: 0.026 });
    // Colete refletivo por cima da camisa.
    const hi = cloth(0xd9571a, 0.7), lime = cloth(0xc8cf3a, 0.6), v = k.clay(), L = k.layer(v, hi, 0.0145, { sleeve: 0, low: 0.985 }), shell = k.fieldOf(v);
    v.mass(0, [0, 1.47, 0.0], [0.1, 0.106, 0.086], hi, { k: 0.006, cut: true }); v.limb(0, [[0, 1.42, 0.06, 0.066], [0, 1.34, 0.095, 0.05], [0, 1.25, 0.125, 0.016]] as Bead[], hi, { k: 0.006, cut: true }); k.outer(v, shell, { torso: L.torso, arms: k.inner.arms });
    hoop(k.wear, L.torso, 1.075, 0.052, 0.002, lime); hoop(k.wear, L.torso, 1.075, 0.03, 0.0032, silver);
    for (const s of [-1, 1]) { const path: V3[] = [[s * 0.098, 1.115, 0.12], [s * 0.1, 1.2, 0.12], [s * 0.104, 1.3, 0.09], [s * 0.108, 1.385, 0.02], [s * 0.106, 1.385, -0.06], [s * 0.096, 1.3, -0.13], [s * 0.09, 1.2, -0.13], [s * 0.088, 1.115, -0.125]]; ribbon(k.wear, shell, path, 0.05, 0.002, lime, 0, 46, false, 0.003); ribbon(k.wear, shell, path, 0.028, 0.0032, silver, 0, 46, false, 0.003); band(k, k.inner.arms, s, 1, 0.42, 0.03, 0.002, silver); }
    // Viés na cava: dá acabamento onde o colete encontra a manga.
    for (const s of [-1, 1]) ribbon(k.wear, shell, ([[0.15, 1.4, -0.03], [0.156, 1.375, 0.02], [0.158, 1.32, 0.05], [0.155, 1.25, 0.055], [0.15, 1.19, 0.03], [0.15, 1.17, -0.015], [0.15, 1.19, -0.065], [0.156, 1.25, -0.095], [0.158, 1.32, -0.095], [0.156, 1.375, -0.07]] as V3[]).map(([x, y, z]) => [s * x, y, z] as V3), 0.02, 0.004, cloth(0xa8400f, 0.8), 0, 60, true, 0.004);
    zipper(k.wear, L.torso, 1.225, 0.992, cloth(0x7d2f0c));
    // Bolso do lado direito dele, com a chave de teste; rádio do lado esquerdo.
    patch(k.wear, shell, [-0.05, 1.19, 0.13], 0.04, 0.056, 0.004, cloth(0xb8480f), 0, 0.001); mount(k.wear, shell, [-0.05, 1.226, 0.13], new T.CylinderGeometry(0.0042, 0.0042, 0.04, 10), plastic(0xb62420), 0, 0.008);
    mount(k.wear, shell, [0.052, 1.19, 0.13], block(0.036, 0.066, 0.02, 0.14), plastic(0x1f2123), 0, 0.002); mount(k.wear, shell, [0.064, 1.243, 0.13], new T.CylinderGeometry(0.0032, 0.004, 0.056, 10), black, 0, 0.012); mount(k.wear, shell, [0.052, 1.178, 0.13], block(0.026, 0.024, 0.004, 0.2), rubber(0x3a3d40), 0, 0.022); },
  belt: (k) => { const hip = either(k.inner.torso, k.legs), hide = rubber(0x6b4526, 0.6);
    hoop(k.wear, hip, 0.955, 0.042, 0.006, hide, 0.002); mount(k.wear, hip, [0, 0.955, 0.14], block(0.048, 0.044, 0.008, 0.2, 0.008), steel, 0, 0.008);
    for (const [x, z, w, h] of [[-0.17, 0.035, 0.074, 0.105], [0.17, 0.035, 0.074, 0.105], [0.1, 0.1, 0.05, 0.064]] as const) { mount(k.wear, hip, [x, 0.91, z], block(w, h, 0.036, 0.16), hide, 0, 0.003); mount(k.wear, hip, [x, 0.91 + h * 0.36, z], block(w * 1.05, 0.016, 0.04, 0.2), rubber(0x4b2f19, 0.6), 0, 0.003); }
    for (const [x, z, c, r, h] of [[-0.18, 0.02, 0xc23a1c, 0.0075, 0.06], [-0.165, 0.055, 0xd9a413, 0.0065, 0.05], [0.18, 0.02, 0x2a62a8, 0.0085, 0.055], [0.165, 0.055, 0x9a9da2, 0.006, 0.06]] as const) mount(k.wear, hip, [x, 0.972, z], new T.CylinderGeometry(r, r * 0.86, h, 10), plastic(c), 0, 0.022);
    // Rolo de fio pendurado no lado direito, atrás.
    mount(k.wear, hip, [-0.13, 0.9, -0.09], new T.TorusGeometry(0.04, 0.0095, 8, 26), rubber(0xc4511b, 0.55), 0, 0.012); for (const s of [-1, 1]) patch(k.wear, k.legs, [s * 0.15, 0.7, 0.01], 0.075, 0.1, 0.005, cloth(0x24282f), 0, 0.001); },
};

// ---------------------------------------------------------------- Duda
/** Socorrista, 30 anos: pele negra clara, maçãs altas, boca cheia, olhar firme; coque no alto. */
const DUDA: Face = { ...base, skin: 0x8a5a40, lips: 0x7c3b38, brow: 0x120c0b, eye: 1.06, open: 0.94, jaw: 0.96, cheek: 1.05, chin: 0.45, nose: -0.35, lip: 1.16, mouth: 1.16, frown: 0.1, gaunt: 0, thick: 1.05, irisR: 0x2a180e, irisL: 0x2a180e, browY: 0.0014,
  id: { gap: 0.0008, tilt: 0.0016, peak: 0.98, almond: 0.78, jawW: -0.02, cheekW: 0.0024, chinW: 0.05, noseW: 0.22, noseL: -0.001, noseZ: -0.002, lipU: 1.2, lipL: 1.12, mouthW: 0.03, arch: 1.25, tail: 0.0004, browLen: 1.02, foreZ: 0.001 } };
const red = cloth(0xb1201f, 0.62);
const duda: Crew = {
  face: DUDA, cloth: red, pants: cloth(0x1d2637), baggy: 0.005, boots: { color: 0x18191b, tall: true }, e: 0.0125, sleeve: 1.95, low: 0.875, glove: rubber(0x2f78bd, 0.38), cuff: cloth(0x7e1514),
  hair: (at) => { const m = empty(), r = dice(21), color = 0x1b1312; let id = 900; const line = (az: number) => { const a = Math.abs(az); return a < 40 ? 57 + a * 0.06 : a < 72 ? 59.4 + (a - 40) * 0.8 : 85 + (a - 72) * 0.34; };
    cap(m, at, 0, color, (az) => line(az) - 1); const axis = new T.Vector3(0, 0.88, -0.47).normalize(), C = new T.Vector3(...O).add(new T.Vector3(0, 0.107, -0.058)), root = (q: number, y: number): V3 => [q * 0.016, C.y - 0.02 - y * 0.004, C.z + 0.011 + y * 0.011];
    // Tudo puxado para trás e para cima, até o coque.
    sheet(m, at, 0, Array.from({ length: 120 }, (_, i) => { const az = -112 + (224 * i) / 119, q = az / 112; return [...arc([az, line(az) + (r() - 0.5) * 1.8], [(az < 0 ? -1 : 1) * (180 - 128 * (1 - Math.abs(q))), 24], (t) => 0.0046 - 0.0078 * (1 - t) ** 6 + 0.0052 * Math.sin(Math.PI * t)), root(q, 1 - Math.abs(q) * 1.6)]; }), color, { seed: 22, rows: 18, rip: 0.0015, clump: 6, shine: 1.4, thick: 0.002 });
    sheet(m, at, 0, Array.from({ length: 50 }, (_, i) => { const az = 108 + (144 * i) / 49, q = (180 - az) / 72; return [...arc([az, 106], [180 - q * 34, 32], (t) => 0.0014 + 0.0042 * t, 8), root(q, -1)]; }), color, { seed: 23, rows: 12, rip: 0.0015, clump: 5, thick: 0.001 });
    // Coque: três voltas enroladas em cima de um miolo.
    const side = new T.Vector3(1, 0, 0), up = new T.Vector3().crossVectors(axis, side).normalize(); solid(m, new T.SphereGeometry(0.0285, 18, 14).translate(C.x + at[0], C.y + at[1], C.z + at[2]), { color: 0x120c0b, channel: -3, finish: [0, 0.6] });
    for (const [ring, h, rad, w, n] of [[0, -0.013, 0.0265, 0.021, 7], [1, 0.004, 0.0265, 0.022, 7], [2, 0.02, 0.016, 0.02, 5]] as const) for (let i = 0; i < n; i++) { const a0 = ((i + ring * 0.4) / n) * 6.283, path: V3[] = []; for (let j = 0; j <= 6; j++) { const a = a0 + (j / 6) * 1.9, q = C.clone().addScaledVector(axis, h + 0.004 * Math.sin(j + i)).addScaledVector(side, Math.cos(a) * rad).addScaledVector(up, Math.sin(a) * rad); path.push(q.toArray() as V3); } const mid = new T.Vector3(...path[3]).sub(C).normalize(); lock(m, at, 0, { path, w: w * (0.85 + 0.3 * r()), tip: 2.4, thick: 0.42, out: mid.toArray() as V3 }, color, 0.9, id++, 11); }
    { const t = new T.TorusGeometry(0.0215, 0.005, 8, 24); t.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis)); t.translate(C.x - axis.x * 0.026 + at[0], C.y - axis.y * 0.026 + at[1], C.z - axis.z * 0.026 + at[2]); solid(m, t, cloth(0xb1201f, 0.7)); }
    settle(m, at); return m; },
  dress: (k) => { const { c, wear } = k; c.mass(0, [0, 1.47, 0.03], [0.05, 0.07, 0.085], k.cloth, { k: 0.008, cut: true }); const f = k.fieldOf(c);
    k.collar(k.cloth, { from: 13, drop: 0.004, low: 1.378, high: 1.446, tip: 8, lift: 0.0105, flare: 0.016 }); zipper(wear, k.inner.torso, 1.372, 0.885, cloth(0x5e0f0f));
    hoop(wear, k.inner.torso, 1.09, 0.05, 0.0018, cloth(0xd9d34a, 0.6)); hoop(wear, k.inner.torso, 1.09, 0.03, 0.003, silver); for (const s of [-1, 1]) { band(k, k.inner.arms, s, 0, 0.6, 0.04, 0.0018, cloth(0xd9d34a, 0.6)); band(k, k.inner.arms, s, 0, 0.6, 0.024, 0.003, silver); band(k, k.inner.arms, s, 1, 0.5, 0.03, 0.0024, silver);
      ribbon(wear, f, [[s * 0.026, 1.325, 0.12], [s * 0.06, 1.322, 0.11], [s * 0.098, 1.326, 0.08]], 0.009, 0.002, cloth(0xe6e4dc), 0, 18, false, 0.0008); patch(wear, k.inner.torso, [s * 0.078, 0.955, 0.12], 0.07, 0.07, 0.004, cloth(0x991a19, 0.65), 0, 0.001); patch(wear, k.inner.torso, [s * 0.078, 0.984, 0.12], 0.074, 0.02, 0.0065, cloth(0x7e1514, 0.65), 0, 0.001); }
    cross(wear, f, [0.066, 1.255, 0.13], 0.042); cross(wear, f, [0, 1.215, -0.14], 0.12);
    // Microfone do rádio no ombro direito dela, com o fio enrolado.
    mount(wear, f, [-0.083, 1.325, 0.09], block(0.028, 0.04, 0.016, 0.22), plastic(0x1c1d1f), 0, 0.003); ribbon(wear, f, [[-0.084, 1.305, 0.095], [-0.096, 1.25, 0.1], [-0.104, 1.18, 0.09], [-0.114, 1.12, 0.06]], 0.007, 0.0065, black, 0, 26, false, 0.001); },
  belt: (k) => { const { wear } = k; for (const s of [-1, 1]) { cuff(wear, k.legs, s, 0.33, 0.032, 0.0024, silver); patch(wear, k.legs, [s * 0.155, 0.69, 0.0], 0.076, 0.1, 0.007, cloth(0x182030), 0, 0.001); patch(wear, k.legs, [s * 0.155, 0.732, 0.0], 0.08, 0.026, 0.009, cloth(0x141a27), 0, 0.001); }
    // Bolsa de socorro a tiracolo: a alça desce do ombro direito dela até o quadril esquerdo.
    const strap = black, t = k.coat.torso; ribbon(wear, either(k.body, k.legs), [[-0.088, 1.385, -0.02], [-0.076, 1.34, 0.07], [-0.03, 1.24, 0.12], [0.03, 1.12, 0.13], [0.085, 1.0, 0.11], [0.13, 0.93, 0.06]], 0.024, 0.004, strap, 0, 40, false, 0.0035); ribbon(wear, either(k.body, k.legs), [[-0.088, 1.385, -0.02], [-0.076, 1.34, -0.1], [-0.02, 1.22, -0.13], [0.05, 1.08, -0.12], [0.11, 0.96, -0.09], [0.135, 0.93, -0.05]], 0.024, 0.004, strap, 0, 40, false, 0.0035);
    mount(wear, t, [0.17, 0.915, 0.005], block(0.13, 0.1, 0.058, 0.12), cloth(0xdedbd0, 0.7), 0, 0.002); mount(wear, t, [0.17, 0.95, 0.005], block(0.134, 0.034, 0.062, 0.16), cloth(0xb1201f, 0.6), 0, 0.002); mount(wear, t, [0.17, 0.905, 0.005], plus(0.021, 0.0072, 0.002), plastic(0xc0211f), 0, 0.0605); },
};

// ---------------------------------------------------------------- Nino
/** Entregador, 20 anos: magro, orelhudo, sardento, nariz comprido, meio sorriso; boné para trás e a caixa nas costas. */
const NINO: Face = { ...base, skin: 0xd9a88a, lips: 0xb06a60, brow: 0x3a2213, eye: 1.03, open: 0.9, jaw: 0.95, cheek: 0.96, chin: 0.3, nose: 0.4, lip: 0.86, mouth: 1.12, frown: -0.1, gaunt: 0.15, thick: 0.95, freckles: 1, irisR: 0x4a5a3c, irisL: 0x4a5a3c, browY: 0.002,
  id: { gap: -0.0004, tilt: 0.0002, peak: 0.88, almond: 0.7, long: 0.0045, jawW: -0.03, cheekW: -0.0008, hollow: 0.0008, chinW: 0.02, noseW: -0.06, noseL: 0.0026, noseZ: 0.002, hump: 0.0006, up: 0.001, mouthW: 0.06, smirk: 0.0024, lipU: 0.84, arch: 1.1, browLen: 0.94 } };
const teal = cloth(0x178f7f, 0.6);
const nino: Crew = {
  face: NINO, man: true, wide: 1.05, skull: 1.02, lift: 0.004, cloth: teal, pants: cloth(0x3c4e6b), baggy: 0.002, boots: { color: 0xc9c6bb }, e: 0.0125, sleeve: 1.95, low: 0.885, cuff: cloth(0x1d2b38),
  hair: (at) => { const m = empty(), r = dice(31), color = 0x5a3520; let id = 1000; cap(m, at, 0, color, (az) => (Math.abs(az) < 58 ? 52 : 108)); sides(m, at, color, { from: 62, p0: 58, end: 0.0, nape: -0.052, seed: 32, lift: 0.0025 });
    // Franja que escapa por baixo do boné, jogada para a esquerda dele.
    for (let i = 0; i < 15; i++) { const u = i / 14, az = -26 + 52 * u, a = az * 0.6 + (r() - 0.5) * 16; lock(m, at, 0, { path: [scalp(az * 1.5, 52, 0.002), scalp(az * 1.5 + 3, 60, 0.006), scalp(az * 1.5 + 9, 67, 0.0115 + r() * 0.003), scalp(az * 1.5 + 18, 73, 0.0105 + r() * 0.003), scalp(az * 1.5 + 27, 77 + r() * 4, 0.0075)], w: 0.015 + r() * 0.006, tip: 1.2, thick: 0.34 }, color, 0.6, id++, 9); }
    settle(m, at); return m; },
  hat: (m) => { const top = cloth(0xd8d2c1, 0.8), dark = cloth(0x1d2b38, 0.8), L = 0.0145; dome(m, (az, t) => L + 0.005 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.7 + 0.3 * Math.cos((az * Math.PI) / 180)) - 0.0035 * t ** 6, (az) => 65 + 21 * (0.5 - 0.5 * Math.cos((az * Math.PI) / 180)), top, 0.003);
    visor(m, 180, 52, 84, L - 0.0045, 0.07, dark, 0.02, 0.022); solid(m, new T.SphereGeometry(0.0062, 12, 8).scale(1, 0.55, 1).translate(0, O[1] + R[1] + L + 0.002, O[2]), dark);
    ribbon(m, ball(L - 0.0005), Array.from({ length: 24 }, (_, i) => scalp(i * 15, 65 + 21 * (0.5 - 0.5 * Math.cos((i * 15 * Math.PI) / 180)) - 4, L)), 0.0105, 0.0022, cloth(0xb9b2a0), 0, 60, true, 0.0008);
    mount(m, ball(L + 0.003), [0.0, 0.085, 0.1], block(0.034, 0.024, 0.002, 0.16), teal, 0, 0.0008); },
  dress: (k) => { const { wear } = k; k.c.mass(0, [0, 1.465, 0.035], [0.048, 0.07, 0.085], k.cloth, { k: 0.008, cut: true }); const f = hood(k, k.cloth); zipper(wear, k.inner.torso, 1.352, 0.895, cloth(0x1d2b38), 0.0052);
    // Listras de agasalho antigo, no peito e nas mangas.
    for (const [y, w, t] of [[1.205, 0.03, cloth(0xe07b28, 0.65)], [1.171, 0.02, cloth(0xe6dfc8, 0.7)]] as const) hoop(wear, k.inner.torso, y, w, 0.0018, t); for (const s of [-1, 1]) { band(k, k.inner.arms, s, 0, 0.62, 0.03, 0.0018, cloth(0xe07b28, 0.65)); band(k, k.inner.arms, s, 0, 0.745, 0.02, 0.0018, cloth(0xe6dfc8, 0.7)); patch(wear, k.inner.torso, [s * 0.084, 0.985, 0.12], 0.016, 0.1, 0.003, cloth(0x0f5c53), 0, 0.001); }
    // A caixa de entregas: alças nos ombros, tampa e faixa refletiva.
    const box = cloth(0xe07b28, 0.55), g = block(0.3, 0.32, 0.17, 0.09).translate(0, 0, 0); g.rotateY(Math.PI).translate(0, 1.215, -0.152); solid(wear, g.index ? g.toNonIndexed() : g, box); const z0 = -0.152 - 0.17;
    const slab = (w: number, h: number, d: number, x: number, y: number, z: number, t: Tone, r = 0.12) => { const q = block(w, h, d, r).rotateY(Math.PI).translate(x, y, z); q.computeVertexNormals(); solid(wear, q, t); };
    slab(0.306, 0.028, 0.178, 0, 1.362, -0.149, cloth(0x1d2b38)); slab(0.302, 0.036, 0.174, 0, 1.105, -0.15, silver); slab(0.12, 0.06, 0.003, 0, 1.25, z0 + 0.0005, cloth(0xe6dfc8, 0.7)); slab(0.07, 0.012, 0.002, 0, 1.262, z0 - 0.0022, cloth(0x178f7f)); slab(0.045, 0.012, 0.002, -0.012, 1.24, z0 - 0.0022, cloth(0x1d2b38));
    for (const s of [-1, 1]) { ribbon(wear, f, [[s * 0.09, 1.33, -0.13], [s * 0.106, 1.395, -0.05], [s * 0.108, 1.37, 0.045], [s * 0.097, 1.28, 0.1], [s * 0.094, 1.17, 0.09], [s * 0.118, 1.09, 0.03], [s * 0.112, 1.075, -0.06], [s * 0.1, 1.08, -0.12]], 0.034, 0.006, cloth(0x1d2b38), 0, 48, false, 0.0075); mount(wear, f, [s * 0.09, 1.225, 0.11], block(0.042, 0.022, 0.006, 0.2, 0.006), black, 0, 0.0095); } },
  belt: (k) => { for (const s of [-1, 1]) patch(k.wear, k.legs, [s * 0.075, 0.8, 0.1], 0.05, 0.055, 0.0016, cloth(0x344460), 0, 0.0008); mount(k.wear, k.legs, [-0.15, 0.78, 0.03], block(0.05, 0.085, 0.009, 0.14), plastic(0x18191b), 0, 0.002); },
};

// ---------------------------------------------------------------- Cida
/** Zeladora, 62 anos: rosto redondo com marcas de riso, óculos de gatinho, cabelo branco, lenço de bolinhas e luva amarela. */
const CIDA: Face = { ...base, skin: 0xc4947a, lips: 0xa04f4c, brow: 0x8b8782, eye: 0.92, open: 0.84, jaw: 0.98, cheek: 1.08, chin: -0.3, nose: 0.0, lip: 0.88, mouth: 1.12, frown: -0.25, gaunt: 0, age: 0.9, thick: 0.8, irisR: 0x5a4632, irisL: 0x5a4632, browY: 0.0022,
  id: { gap: 0.001, tilt: -0.0012, peak: 0.95, almond: 0.92, fold: 0.0024, long: -0.007, jawW: 0.0, cheekW: 0.0036, chinW: 0.0, noseW: 0.24, noseL: 0.0012, noseZ: 0.0008, smirk: 0.0014, lipU: 0.8, lipL: 0.98, mouthW: 0.04, arch: 1.15, tail: -0.0014, browLen: 0.92, bags: 0.7, jowl: 0.6 } };
const smock = cloth(0x6f9db5, 0.75);
const cida: Crew = {
  face: CIDA, cloth: smock, pants: cloth(0x3b3f4c), baggy: 0.004, boots: { color: 0x24211f }, e: 0.0125, sleeve: 1.95, low: 0.66, glove: rubber(0xe0b51c, 0.36), cuff: cloth(0xdfe5e6),
  hair: (at) => { const m = empty(), r = dice(41), color = 0xb9b6b0; let id = 1100; const line = (az: number) => { const a = Math.abs(az); return a < 40 ? 57 : a < 74 ? 57 + (a - 40) * 0.88 : 87 + (a - 74) * 0.3; }; cap(m, at, 0, color, (az) => line(az) - 1); const knot = (q: number, y: number): V3 => [q * 0.013, -0.03 + y * 0.012, -0.103];
    sheet(m, at, 0, Array.from({ length: 116 }, (_, i) => { const az = -110 + (220 * i) / 115, q = az / 110; return [...arc([az, line(az) + (r() - 0.5) * 2], [(az < 0 ? -1 : 1) * (180 - 16 * Math.abs(q)), 98], (t) => 0.0045 - 0.007 * (1 - t) ** 5 + 0.004 * Math.sin(Math.PI * t)), knot(q, 1 - Math.abs(q))]; }), color, { seed: 42, rows: 16, rip: 0.0019, clump: 6, shine: 0.9, thick: 0.002 });
    // Ondas na testa, na frente do lenço.
    for (const [a0, a1, x, y, z] of [[4, 24, 0.034, 0.05, 0.088], [14, 40, 0.056, 0.036, 0.074], [24, 58, 0.07, 0.012, 0.058], [-4, -24, -0.034, 0.05, 0.088], [-14, -40, -0.056, 0.036, 0.074], [-24, -58, -0.07, 0.012, 0.058]] as const) lock(m, at, 0, { path: fall(a0, a1, 40, 55, [x, y, z], 0.011, 0.004), w: 0.021, tip: 1.6, thick: 0.42 }, color, 0.8, id++, 12);
    const C = new T.Vector3(0, -0.034, -0.118); solid(m, new T.SphereGeometry(0.023, 16, 12).translate(C.x + at[0], C.y + at[1], C.z + at[2]), { color: 0x8f8c87, channel: -3, finish: [0, 0.6] }); for (let i = 0; i < 9; i++) { const a0 = (i / 9) * 6.283, path: V3[] = []; for (let j = 0; j <= 6; j++) { const a = a0 + (j / 6) * 2.1, q = 0.0235 - 0.0022 * j * (i % 3); path.push([C.x + Math.cos(a) * q, C.y + Math.sin(a) * q, C.z - 0.004 - 0.0045 * (i % 3) * 1.6 - 0.002 * j]); } lock(m, at, 0, { path, w: 0.016, tip: 2.2, thick: 0.44, out: [Math.cos(a0 + 1) * 0.6, Math.sin(a0 + 1) * 0.6, -1] }, color, 0.7, id++, 10); }
    settle(m, at); return m; },
  head: (m) => specs(m, 0xa32035, 0.0225, 0.0165, 0.0065),
  hat: (m) => { // Lenço vermelho de bolinhas, com o nó no alto da testa.
    const red2 = cloth(0xb3242c, 0.75), L = 0.0118, edge = (az: number) => 45 + 47 * (0.5 - 0.5 * Math.cos((az * Math.PI) / 180)) ** 0.8, fold = (az: number, t: number) => 0.0012 * Math.sin(az * 0.32 + t * 5) * t; dome(m, () => L, edge, red2, 0.004, fold); const f = ball(L + 0.0005);
    ribbon(m, f, Array.from({ length: 24 }, (_, i) => { const az = i * 15; return scalp(az, edge(az) - 3.4, L); }), 0.013, 0.0034, cloth(0x961c24, 0.75), 0, 72, true, 0.0005);
    let n = 0; for (let j = 1; j < 6; j++) for (let i = 0, c = [0, 6, 10, 13, 15, 16][j]; i < c; i++) { const az = ((i + (j % 2) * 0.5) / c) * 360 - 180, pol = j * 15.5; if (pol > edge(az) - 7 || (Math.abs(az) < 24 && pol > 26)) continue; mount(m, f, scalp(az, pol, L), new T.CylinderGeometry(0.0052, 0.0052, 0.0012, 12).rotateX(Math.PI / 2), cloth(0xe9e3d2, 0.7), 0, 0.0016); n++; } void n;
    const K = scalp(0, 39, L + 0.006); solid(m, new T.SphereGeometry(0.0115, 14, 10).scale(1.15, 0.85, 0.9).translate(...K), cloth(0x961c24, 0.75));
    for (const s of [-1, 1]) { const ear: { p: T.Vector3; k: number }[][] = []; for (let j = 0; j <= 9; j++) { const t = j / 9, c = new T.Vector3(K[0] + s * (0.006 + 0.036 * t), K[1] + 0.012 * Math.sin(t * 1.9) + 0.006 * t, K[2] + 0.002 - 0.016 * t * t), w = 0.0045 + 0.0135 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08)), th = 0.0036 * (1 - 0.5 * t); ear.push(Array.from({ length: 11 }, (_, i) => { const a = (-i / 10) * 6.283 * s; return { p: c.clone().add(new T.Vector3(-s * Math.sin(a) * 0.002, Math.cos(a) * w * 0.94, Math.sin(a) * th + Math.cos(a) * w * -0.3)), k: 1 }; })); } push(m, ear, red2, 0, true); } },
  dress: (k) => { const { wear } = k, white = cloth(0xdfe5e6, 0.7); k.c.mass(0, [0, 1.46, 0.03], [0.05, 0.07, 0.085], k.cloth, { k: 0.008, cut: true }); k.collar(white, { from: 17, drop: 0.012, low: 1.376, high: 1.428, tip: 13, lift: 0.0175, flare: 0.04 });
    const f = k.fieldOf(k.c), t = k.inner.torso; for (const s of [-1, 1]) band(k, k.inner.arms, s, 1, 0.9, 0.06, 0.006, rubber(0xe0b51c, 0.36), 0.0012); ribbon(wear, t, [[0, 1.375, 0.12], [0, 1.3, 0.12], [0, 1.24, 0.12]], 0.024, 0.0018, cloth(0x5f8aa1), 0, 12, false, 0.0008); for (const y of [1.345, 1.29]) mount(wear, t, [0, y, 0.12], new T.CylinderGeometry(0.0062, 0.0062, 0.003, 14).rotateX(Math.PI / 2), plastic(0xefe9da), 0, 0.003);
    // Avental verde: peitilho, saia, tira em volta da cintura e alças que somem na gola.
    const green = cloth(0x2f5b43, 0.8), dark = cloth(0x23452f, 0.8), g0 = f; patch(wear, g0, [0, 1.15, 0.13], 0.17, 0.2, 0.0035, green, 0, 0.0016, 0.05, 13); patch(wear, t, [0, 0.845, 0.15], 0.27, 0.32, 0.0035, green, 0, 0.0016, 0.05, 15); hoop(wear, t, 1.012, 0.034, 0.0045, dark, 0.0022);
    for (const s of [-1, 1]) ribbon(wear, f, [[s * 0.076, 1.24, 0.12], [s * 0.081, 1.28, 0.11], [s * 0.081, 1.315, 0.09], [s * 0.079, 1.338, 0.075]], 0.019, 0.003, dark, 0, 22, false, 0.0016);
    patch(wear, t, [0.0, 0.86, 0.15], 0.19, 0.11, 0.004, dark, 0, 0.005, 0.06, 12); mount(wear, t, [0.05, 0.925, 0.15], block(0.05, 0.05, 0.008, 0.3), cloth(0xe6c33c, 0.8), 0, 0.008, [0, 1, 0], 0.3); mount(wear, t, [-0.052, 0.93, 0.15], new T.CylinderGeometry(0.0125, 0.0125, 0.05, 14), plastic(0x3a86b8), 0, 0.018); mount(wear, t, [-0.052, 0.962, 0.15], new T.CylinderGeometry(0.006, 0.0085, 0.022, 12), plastic(0xe8e6df), 0, 0.018); },
  belt: (k) => { // Molho de chaves no lado direito dela.
    const { wear } = k, t = k.inner.torso, brass = metal(0xb98b3c, 0.35), at: V3 = [-0.13, 0.968, 0.075]; mount(wear, t, at, block(0.02, 0.03, 0.006, 0.2), steel, 0, 0.004); mount(wear, t, [at[0], at[1] - 0.034, at[2]], new T.TorusGeometry(0.021, 0.0022, 8, 26), steel, 0, 0.008); for (const [i, a] of [-0.7, -0.3, 0.05, 0.4, 0.8].entries()) { const key = new T.Shape(); key.absarc(0, 0, 0.0095, 0, 6.283); const g = new T.ExtrudeGeometry(key, { depth: 0.0018, bevelEnabled: false, curveSegments: 10 }), b = new T.BoxGeometry(0.0055, 0.034, 0.0018).translate(0, -0.026, 0.0009), c = new T.BoxGeometry(0.0055, 0.004, 0.0018).translate(0.0045, -0.036, 0.0009); for (const q of [g, b, c]) { q.rotateZ(a); q.translate(Math.sin(a) * 0.026, -Math.cos(a) * 0.026, 0.002 * i); mount(wear, t, [at[0], at[1] - 0.034, at[2]], q.index ? q.toNonIndexed() : q, i % 2 ? steel : brass, 0, 0.008); } } },
};

// ---------------------------------------------------------------- Téo
/** Técnico de som, 35 anos: pele negra escura, rosto comprido, cabelo black power, bigode e cavanhaque, fone no pescoço. */
const TEO: Face = { ...base, skin: 0x5b3826, lips: 0x5f322d, brow: 0x0b0706, eye: 0.98, open: 0.86, jaw: 1.02, cheek: 1.02, chin: 0.7, nose: 0.2, lip: 1.22, mouth: 1.1, frown: 0.05, gaunt: 0.1, thick: 1.15, age: 0.2, irisR: 0x20120a, irisL: 0x20120a, browY: 0.0012,
  id: { gap: 0.0016, tilt: 0.0006, peak: 0.9, almond: 0.84, fold: 0.003, long: 0.005, jawW: 0.02, cheekW: 0.0006, chinW: 0.16, noseW: 0.42, noseL: 0.0008, noseZ: -0.0006, hump: -0.0006, lipU: 1.16, lipL: 1.14, mouthW: 0.04, arch: 0.85, browLen: 1.04, bags: 0.5 } };
const mustard = cloth(0xb97f1e, 0.85);
const teo: Crew = {
  face: TEO, man: true, wide: 1.1, skull: 1.04, lift: 0.012, cloth: cloth(0xcdc4ac, 0.8), pants: cloth(0x4b3527, 0.9), baggy: 0.004, boots: { color: 0x7a2a22 }, sleeve: 1.6, low: 0.92, cuff: cloth(0x99681a, 0.85),
  hair: (at) => { const m = empty(), color = 0x2b1d17; const line = (az: number) => { const a = Math.abs(az); return a < 44 ? 56 : a < 78 ? 56 + (a - 44) * 0.92 : a < 110 ? 87 + (a - 78) * 0.7 : 109; }; cap(m, at, 0, color, (az) => line(az) - 1);
    curls(m, at, color, (az, t) => { const back = 0.5 - 0.5 * Math.cos((az * Math.PI) / 180), e = Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2 * (t > 0.62 ? 1 : 0)); return 0.004 + (0.046 + 0.004 * back) * (t > 0.62 ? Math.sqrt(e) : 1); }, (az) => line(az) + 2, 360, 0.155, 51);
    beard(m, at, TEO, color, 0.016, 52, 21); stache(m, at, TEO, color, 0.0275, 0.006, 53); settle(m, at); return m; },
  dress: (k) => { const { wear } = k; k.c.mass(0, [0, 1.455, 0.02], [0.062, 0.075, 0.085], k.cloth, { k: 0.006, cut: true }); const tee = k.fieldOf(k.c);
    for (const [y, t] of [[1.215, cloth(0x9c3324, 0.8)], [1.185, cloth(0x2c5a63, 0.8)], [1.155, cloth(0xb97f1e, 0.8)]] as const) ribbon(wear, k.inner.torso, [[-0.085, y, 0.1], [-0.045, y, 0.12], [0, y, 0.12], [0.045, y, 0.12], [0.085, y, 0.1]], 0.024, 0.0012, t, 0, 24, false, 0.0006);
    { const nq = k.clay(); nq.mass(0, [0, 1.455, 0.02], [0.062, 0.075, 0.085], k.cloth); const nf = k.fieldOf(nq), rim: V3[] = Array.from({ length: 11 }, (_, i) => { const a = ((-80 + i * 16) * Math.PI) / 180, p = new T.Vector3(Math.sin(a) * 0.062, 1.39, 0.02 + Math.cos(a) * 0.08); for (let n = 0; n < 12; n++) { p.copy(snap(tee, p)); p.copy(snap(nf, p, 0.002)); } return p.toArray() as V3; }); ribbon(wear, tee, rim, 0.011, 0.003, cloth(0x9c3324, 0.8), 0, 34, false, 0.0008); }
    // Camisa de veludo aberta.
    const v = k.clay(), L = k.layer(v, mustard, 0.0155, { sleeve: 1.95, low: 0.865 }), shell = k.fieldOf(v); v.mass(0, [0, 1.47, 0.0], [0.074, 0.1, 0.076], mustard, { k: 0.006, cut: true }); v.limb(0, [[0, 1.42, 0.06, 0.062], [0, 1.34, 0.095, 0.054], [0, 1.24, 0.122, 0.047], [0, 1.12, 0.122, 0.047]] as Bead[], mustard, { k: 0.005, cut: true }); for (const back of [0, 0.045]) v.limb(0, [[0, 1.14, 0.12 - back, 0.047], [0, 1.05, 0.125 - back, 0.048], [0, 0.95, 0.132 - back, 0.05], [0, 0.82, 0.14 - back, 0.053]] as Bead[], mustard, { k: 0.004, cut: true, smooth: 3 });
    const open = k.fieldOf(v); k.outer(v, shell, L); const lip = rims(L.torso, open, [1.33, 1.27, 1.2, 1.12, 1.04, 0.96, 0.9, 0.868]); for (const s of [-1, 1]) ribbon(wear, L.torso, lip.map(([x, y, z]) => [s * x, y, z] as V3), 0.019, 0.0028, cloth(0x99681a, 0.85), 0, 40, false, 0.0008);
    k.collar(mustard, { from: 34, drop: 0.004, low: 1.384, high: 1.446, tip: 18, lift: 0.0125, flare: 0.032 }); for (const s of [-1, 1]) { patch(wear, shell, [s * 0.098, 1.2, 0.11], 0.062, 0.07, 0.003, cloth(0xa8731b, 0.85), 0, 0.001); patch(wear, shell, [s * 0.098, 1.231, 0.11], 0.066, 0.02, 0.0055, cloth(0x99681a, 0.85), 0, 0.001); mount(wear, shell, [s * 0.098, 1.226, 0.11], new T.CylinderGeometry(0.0048, 0.0048, 0.003, 12).rotateX(Math.PI / 2), plastic(0x3a2616), 0, 0.007); patch(wear, L.torso, [s * 0.105, 0.965, 0.1], 0.075, 0.085, 0.003, cloth(0xa8731b, 0.85), 0, 0.001); }
    // Fone grandão descansando no pescoço, conchas para a frente.
    const all = either(shell, k.body, cloud([wear], 0.003, (_x, y) => y > 1.3)), pts: V3[] = [[-0.077, 1.405, 0.066], [-0.104, 1.435, 0.018], [-0.1, 1.448, -0.05], [-0.056, 1.45, -0.105], [0, 1.45, -0.122], [0.056, 1.45, -0.105], [0.1, 1.448, -0.05], [0.104, 1.435, 0.018], [0.077, 1.405, 0.066]].map((p) => { const q = new T.Vector3(...(p as V3)); for (let n = 0; n < 8; n++) { const d = all(q.x, q.y, q.z); if (d > 0.008) break; q.y += 0.003; } return q.toArray() as V3; });
    solid(wear, tube(pts, 0.0075, 60, 9), rubber(0x1b1c1e, 0.45)); solid(wear, tube(pts.slice(2, 7), 0.0105, 34, 9), rubber(0x26282a, 0.6)); for (const s of [-1, 1]) { const e = pts[s < 0 ? 0 : 8], g = (geo: T.BufferGeometry, off: number, t: Tone) => solid(wear, geo.rotateX(Math.PI / 2).translate(0, 0, off).rotateY(s * 0.5).rotateX(-0.35).translate(e[0], e[1] - 0.012, e[2] + 0.004), t); g(new T.CylinderGeometry(0.034, 0.036, 0.018, 24), 0.004, rubber(0x1b1c1e, 0.6)); g(new T.CylinderGeometry(0.0275, 0.033, 0.014, 24), 0.019, plastic(0xc8451f, 0.35)); g(new T.CylinderGeometry(0.014, 0.014, 0.003, 18), 0.0265, steel); }
    k.avoid(cloud([wear], 0.004, (_x, y) => y > 1.36)); },
  belt: (k) => { const { wear } = k, hip = either(k.coat.torso, k.legs); // Gravador no quadril direito dele, e o cabo enrolado do outro lado.
    mount(wear, hip, [-0.165, 0.915, 0.03], block(0.07, 0.105, 0.034, 0.1), plastic(0x2a2c2f), 0, 0.003); mount(wear, hip, [-0.165, 0.938, 0.03], block(0.05, 0.034, 0.003, 0.12), plastic(0xc9c4b2, 0.3), 0, 0.037); for (const [d, c] of [[-0.016, 0xc8451f], [0.0, 0x8c9095], [0.016, 0x8c9095]] as const) mount(wear, hip, [-0.165, 0.895, 0.03 + d], new T.CylinderGeometry(0.0062, 0.0062, 0.006, 12).rotateX(Math.PI / 2), plastic(c), 0, 0.036);
    for (const [r, l] of [[0.044, 0.008], [0.04, 0.014], [0.046, 0.019]] as const) mount(wear, hip, [0.165, 0.89, 0.01], new T.TorusGeometry(r, 0.0044, 7, 28), black, 0, l); mount(wear, hip, [0.165, 0.935, 0.01], block(0.018, 0.034, 0.03, 0.2), cloth(0xc8451f, 0.7), 0, 0.002); },
};

// ---------------------------------------------------------------- Jade
/** Grafiteira, 24 anos: rosto fino, olhos puxados, cabelo verde de um lado e raspado do outro, moletom respingado de tinta. */
const JADE: Face = { ...base, skin: 0xe0b699, lips: 0x9a3f4c, brow: 0x1a1413, eye: 0.98, open: 0.72, jaw: 0.92, cheek: 1.03, chin: 0.35, nose: -0.55, lip: 0.98, mouth: 1.02, frown: 0.45, gaunt: 0, thick: 0.92, irisR: 0x1d120c, irisL: 0x1d120c, browY: 0.0008,
  id: { gap: 0.0018, tilt: 0.0034, peak: 1.08, almond: 0.96, ew: 0.0012, fold: 0.0016, long: -0.0025, jawW: -0.05, cheekW: 0.0022, chinW: -0.14, chinZ: 0.0008, noseW: 0.02, noseL: -0.0012, noseZ: -0.0026, hump: -0.0018, lipU: 1.06, lipL: 1.14, mouthW: -0.03, smirk: 0.001, arch: 0.55, tail: 0.0022, browLen: 0.96 } };
const ink = cloth(0x2b2c34, 0.88), LIME = 0x6fae2a, PAINT = [0x86c832, 0xd93a86, 0x2fb4c4, 0xe6c228, 0xe06a28];
const jade: Crew = {
  face: JADE, cloth: ink, pants: cloth(0x6b6448, 0.88), baggy: 0.009, boots: { color: 0xb78a22, tall: true }, e: 0.0165, sleeve: 1.95, low: 0.87, cuff: cloth(0x202127, 0.9),
  hair: (at) => { const m = empty(), r = dice(61); let id = 1300; const dark = 0x241c1a, line = (az: number) => { const a = Math.abs(az); return a < 44 ? 57 : a < 76 ? 57 + (a - 44) * 0.9 : 86 + (a - 76) * 0.34; };
    // Raspado no lado direito dela (-X) e na nuca: rente, quase só sombra.
    cap(m, at, 0, dark, (az) => line(az) - 1); sheet(m, at, 0, Array.from({ length: 70 }, (_, i) => { const az = -52 - (140 * i) / 69; const e = az < -150 ? 104 : line(az); return arc([az, 34], [az, e], (t) => 0.0016 - 0.0014 * t, 6); }), dark, { seed: 62, rows: 9, rip: 0.0005, clump: 3, thick: 0.001, gap: 0.001 });
    // Lado comprido: risca no lado direito, tudo jogado por cima para a esquerda, até a mandíbula.
    const swing = (u: number, lift: number, extra: number): V3[] => { const az = -14 + 200 * u, a = (az * Math.PI) / 180, from: [number, number] = [-52 - 96 * u, 26 + 4 * Math.sin(u * 3)], end = az < 38 ? 0.034 - 0.062 * (u / 0.26) ** 1.4 : -0.03 - 0.056 * Math.min(1, (u - 0.26) / 0.16) + 0.02 * Math.max(0, u - 0.6) / 0.4, leave = az < 38 ? 60 : 92, body = arc(from, [az, leave], (t) => lift + 0.007 * Math.sin(Math.PI * t) - 0.003 * (1 - t) ** 3, 7), q = body[body.length - 1], rx = az < 38 ? 0.088 : 0.0885, rz = az < 38 ? 0.1125 : 0.094; const e: V3 = [Math.sin(a) * rx, end - extra, O[2] + Math.cos(a) * rz]; return [...body, [(q[0] + e[0]) / 2 * 1.04, (q[1] + e[1]) / 2, (q[2] - O[2] + e[2] - O[2]) / 2 * 1.04 + O[2]], e]; };
    sheet(m, at, 0, Array.from({ length: 130 }, (_, i) => swing(i / 129, 0.006, r() * 0.003)), LIME, { seed: 63, rows: 18, rip: 0.002, rag: 0.06, clump: 6, shine: 1.2, thick: 0.004 });
    for (let i = 0; i < 26; i++) { const u = i / 25; lock(m, at, 0, { path: swing(Math.min(1, Math.max(0, u + (r() - 0.5) * 0.03)), 0.0105 + r() * 0.002, (r() - 0.3) * 0.016), w: 0.017 + r() * 0.008, tip: 1.25, thick: 0.24, ends: i % 4 === 1 ? 0xc5e36a : 0x4f8a20 }, i % 5 === 2 ? 0x8fcf3e : LIME, 0.9, id++, 14); }
    settle(m, at); return m; },
  head: (m) => { // Argolas na orelha do lado raspado.
    for (const [y, z] of [[-0.036, -0.002], [-0.0265, -0.011], [-0.016, -0.0165]] as const) solid(m, new T.TorusGeometry(y < -0.03 ? 0.0085 : 0.0045, 0.0011, 6, 18).rotateY(1.2).translate(-0.081, y - (y < -0.03 ? 0.0075 : 0.002), z), steel); },
  dress: (k) => { const { wear } = k; k.c.mass(0, [0, 1.465, 0.035], [0.05, 0.072, 0.085], k.cloth, { k: 0.008, cut: true }); const f = hood(k, k.cloth), t = k.inner.torso;
    patch(wear, t, [0, 0.985, 0.14], 0.21, 0.115, 0.005, cloth(0x25262d, 0.9), 0, 0.001, 0.1, 13); for (const s of [-1, 1]) { ribbon(wear, f, [[s * 0.03, 1.362, 0.1], [s * 0.031, 1.31, 0.115], [s * 0.028, 1.25, 0.12], [s * 0.031, 1.2 - (s > 0 ? 0.014 : 0), 0.12]], 0.0052, 0.0052, cloth(0xd4d0c2, 0.7), 0, 18, false, 0.001); mount(wear, f, [s * 0.031, 1.193 - (s > 0 ? 0.014 : 0), 0.12], new T.CylinderGeometry(0.0035, 0.0035, 0.016, 8), steel, 0, 0.004); }
    hoop(wear, t, 0.885, 0.034, 0.003, cloth(0x202127, 0.9));
    // Respingos de tinta: peito, barriga e mangas.
    const r = dice(66), blob = (g: Field, at: V3, s: number, c: number) => { const sh = new T.Shape(), n = 11, w = Array.from({ length: n }, () => 0.62 + 0.55 * r()); sh.setFromPoints(new T.CatmullRomCurve3(w.map((q, i) => new T.Vector3(Math.cos((i / n) * 6.283) * s * q, Math.sin((i / n) * 6.283) * s * q * 1.15, 0)), true).getPoints(26).map((p) => new T.Vector2(p.x, p.y))); mount(wear, g, at, new T.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }), plastic(c, 0.4), 0, 0.0012); };
    for (let i = 0; i < 20; i++) { const y = 0.93 + 0.4 * r(), az = (r() - 0.5) * 130, p = hit(trunk(t), az, y).p; if (Math.abs(p.x) < 0.02) continue; blob(t, p.toArray() as V3, 0.0055 + 0.0085 * r() ** 2, PAINT[i % 5]); } for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const [sh, el, wr] = k.shoulder(s), seg = i % 2, a = seg ? el : sh, b = seg ? wr : el, g = k.inner.arms[s < 0 ? 0 : 1], fr: Frame = { field: g, at: lerp(a, b, 0.25 + 0.55 * r()), axis: new T.Vector3(...b).sub(new T.Vector3(...a)).toArray() as V3, front: [0, 0, 1] }; blob(g, hit(fr, s * (20 + 110 * r()), 0, 0.1).p.toArray() as V3, 0.0055 + 0.006 * r() ** 2, PAINT[(i + 2) % 5]); }
    // Nas costas, a marca dela: coroa e gotas escorrendo.
    const back = (pts: [number, number][], w: number, c: number) => ribbon(wear, f, pts.map(([x, y]) => [x, y, -0.15] as V3), w, 0.0018, plastic(c, 0.45), 0, 28, false, 0.0012); back([[-0.07, 1.23], [-0.07, 1.15], [0.07, 1.15], [0.07, 1.23], [0.036, 1.19], [0, 1.245], [-0.036, 1.19], [-0.07, 1.23]], 0.014, 0x86c832); for (const [x, y, c] of [[-0.05, 1.07, 0x86c832], [-0.01, 1.03, 0x86c832], [0.045, 1.085, 0x86c832]] as const) back([[x, 1.145], [x + 0.002, (1.145 + y) / 2], [x, y]], 0.0065, c);
    // Máscara de pintura pendurada no peito.
    const strap = rubber(0x1a1b1d), M: V3 = [0, 1.325, 0.13]; ribbon(wear, f, [[-0.03, 1.33, 0.12], [-0.066, 1.372, 0.07], [-0.082, 1.41, 0.01]], 0.009, 0.0026, strap, 0, 18, false, 0.0022); ribbon(wear, f, [[0.03, 1.33, 0.12], [0.066, 1.372, 0.07], [0.082, 1.41, 0.01]], 0.009, 0.0026, strap, 0, 18, false, 0.0022); mount(wear, f, M, new T.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(Math.PI / 2).scale(0.034, 0.038, 0.04), rubber(0x3a3d42, 0.5), 0, 0.002); mount(wear, f, M, new T.CylinderGeometry(0.0125, 0.0145, 0.012, 18).rotateX(Math.PI / 2).translate(0, 0, 0.044), steel, 0, 0.002); for (const s of [-1, 1]) { mount(wear, f, M, new T.CylinderGeometry(0.0225, 0.0225, 0.018, 22).rotateX(Math.PI / 2).rotateY(s * 0.75).translate(s * 0.039, -0.006, 0.026), rubber(0x222427, 0.5), 0, 0.002); mount(wear, f, M, new T.CylinderGeometry(0.0195, 0.0195, 0.004, 22).rotateX(Math.PI / 2).translate(0, 0, 0.0105).rotateY(s * 0.75).translate(s * 0.039, -0.006, 0.026), plastic(0xd93a86, 0.5), 0, 0.002); } },
  belt: (k) => { const { wear } = k, hip = either(k.coat.torso, k.legs); for (const s of [-1, 1]) { patch(wear, k.legs, [s * 0.16, 0.66, 0.0], 0.085, 0.12, 0.008, cloth(0x5f593f, 0.88), 0, 0.001); patch(wear, k.legs, [s * 0.16, 0.71, 0.0], 0.09, 0.03, 0.0105, cloth(0x544e37, 0.88), 0, 0.001); }
    // Lata de spray no quadril direito dela.
    const at: V3 = [-0.165, 0.905, 0.02]; mount(wear, hip, at, new T.CylinderGeometry(0.0205, 0.0205, 0.1, 20), plastic(0xd93a86, 0.3), 0, 0.024); mount(wear, hip, [at[0], at[1] + 0.055, at[2]], new T.CylinderGeometry(0.0125, 0.0195, 0.012, 20), steel, 0, 0.024); mount(wear, hip, [at[0], at[1] + 0.07, at[2]], new T.CylinderGeometry(0.0105, 0.0115, 0.02, 16), plastic(0xe9e6dc), 0, 0.024); mount(wear, hip, [at[0], at[1] - 0.01, at[2]], block(0.05, 0.022, 0.008, 0.2), black, 0, 0.001); mount(wear, hip, [at[0], at[1] - 0.01, at[2]], new T.CylinderGeometry(0.0222, 0.0222, 0.02, 20), rubber(0x1a1b1d), 0, 0.024); },
};
export const TURMA: Record<Member, Crew> = { bento, duda, nino, cida, teo, jade };
export type { Cut };
