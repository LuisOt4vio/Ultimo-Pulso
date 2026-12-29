import * as T from "three";
import { empty, type Mesh } from "./face";
import type { V3 } from "./sculpt";
const D = Math.PI / 180;
/** O que o cabelo não pode atravessar, no espaço da cabeça (negativo = dentro). */
export type Stop = (x: number, y: number, z: number) => number;
let stop: Stop | undefined;
export const against = (f?: Stop) => void (stop = f);
/** Rosto e orelhas como obstáculo: só abaixo da raiz, para a linha do cabelo continuar nascendo da pele. */
export const skull = (head: Stop): Stop => (x, y, z) => { if (y > 0.034) return 1; const q = Math.hypot((Math.abs(x) - 0.0765) / 0.0095, (y + 0.012) / 0.0275, (z + 0.008) / 0.0185); return Math.min(head(x, y, z), (q - 1) * 0.0095); };
const away = (p: T.Vector3, gap: number) => { if (!stop) return; for (let i = 0; i < 6; i++) { const d = stop(p.x, p.y, p.z); if (d >= gap) return; const e = 0.0015, gx = stop(p.x + e, p.y, p.z) - d, gy = stop(p.x, p.y + e, p.z) - d, gz = stop(p.x, p.y, p.z + e) - d, l = Math.hypot(gx, gy, gz) || 1; const m = gap - d + 0.0002; p.x += (gx / l) * m; p.y += (gy / l) * m; p.z += (gz / l) * m; } };
/** Confere também o meio de cada triângulo e afasta a mecha inteira: nenhum fio cruza gola ou tira entre dois pontos. */
export function settle(m: Mesh, at: V3, low = -0.07, gap = 0.0022) {
  if (!stop) return; const p = m.pos, I = m.idx, e = 0.0015, tris: number[] = []; for (let t = 0; t < I.length; t += 3) if (Math.min(p[I[t] * 3 + 1], p[I[t + 1] * 3 + 1], p[I[t + 2] * 3 + 1]) - at[1] < low) tris.push(t);
  const W = [[0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33], [0.25, 0.75, 0], [0.75, 0.25, 0], [0, 0.25, 0.75], [0, 0.75, 0.25], [1, 0, 0]]; let live = tris;
  for (let n = 0; n < 9 && live.length; n++) { const next: number[] = []; for (const t of live) { const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; let bad = false; for (const w of W) { const [x, y, z] = [0, 1, 2].map((a) => p[v[0] + a] * w[0] + p[v[1] + a] * w[1] + p[v[2] + a] * w[2] - at[a]), d = stop(x, y, z); if (d >= gap) continue; bad = true; const g = [stop(x + e, y, z) - d, stop(x, y + e, z) - d, stop(x, y, z + e) - d], l = Math.hypot(g[0], g[1], g[2]) || 1, k = Math.min(0.004, gap - d + 0.0003) / l; for (const q of v) for (let a = 0; a < 3; a++) p[q + a] += g[a] * k; } if (bad) next.push(t); } live = n % 3 === 2 && next.length ? tris : next; }
}
export const dice = (seed: number) => { let s = seed * 7919 + 13; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
/** Casca do crânio um pouco acima da pele. `polar`: 0 no alto, 90 na altura da testa. */
const O: V3 = [0, 0.030, -0.0125], R: V3 = [0.0775, 0.0915, 0.0955];
export const scalp = (az: number, polar: number, lift = 0): V3 => {
  const s = Math.sin(polar * D), c = Math.cos(polar * D);
  return [O[0] + (R[0] + lift) * s * Math.sin(az * D), O[1] + (R[1] + lift) * c, O[2] + (R[2] + lift) * s * Math.cos(az * D)];
};
export type Lock = { path: V3[]; w: number; thick?: number; tip?: number; out?: V3; ends?: number };
/** Mecha: fita grossa que afina na ponta, com a face larga virada para fora do crânio. */
export function lock(m: Mesh, at: V3, bone: number, l: Lock, color: number, shine: number, seed: number, rows = 9) {
  const way = l.path.map((p) => new T.Vector3(...p)); if (stop) for (const p of way) away(p, 0.0045);
  const curve = new T.CatmullRomCurve3(way, false, "centripetal"), c = new T.Color(color), e2 = new T.Color(l.ends ?? color), start = m.pos.length / 3;
  const around = 7, th = l.thick ?? 0.34, r = dice(seed), hue = 0.78 + 0.44 * r();
  const p = new T.Vector3(), g = new T.Vector3(), o = new T.Vector3(), side = new T.Vector3(), v = new T.Vector3(), n = new T.Vector3();
  for (let j = 0; j <= rows; j++) {
    const t = j / rows; curve.getPoint(t, p); curve.getTangent(t, g); away(p, 0.0035);
    o.set(p.x - O[0], (p.y - O[1]) * 0.55, p.z - O[2]).normalize(); if (l.out) o.set(...l.out).normalize();
    side.crossVectors(g, o).normalize(); o.crossVectors(side, g).normalize();
    const w = l.w * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.25) * 0.62)) * (t < 0.62 ? 1 : Math.max(0.02, 1 - ((t - 0.62) / 0.38) ** (l.tip ?? 1.5)));
    for (let i = 0; i < around; i++) {
      const a = (i / (around - 1)) * Math.PI, x = -Math.cos(a), y = Math.sin(a) ** 0.8; // só a metade de fora, arredondada
      v.copy(p).addScaledVector(side, x * w * 0.5).addScaledVector(o, (y - 0.35) * w * th); away(v, (v.y < -0.085 ? 0.0042 : 0.0012) + 0.0024 * y + 0.0016 * ((seed * 0.618) % 1));
      n.copy(side).multiplyScalar(x * 0.9).addScaledVector(o, y + 0.25).normalize();
      const strand = 0.8 + 0.4 * Math.abs((Math.sin((i + 1) * 78.233 + seed * 3.1) * 43758.5453) % 1), band = Math.exp(-(((v.y - 0.083) / 0.011) ** 2)) * shine;
      const k = hue * strand * (0.7 + 0.45 * t) * (0.62 + 0.38 * y);
      m.pos.push(v.x + at[0], v.y + at[1], v.z + at[2]); m.nor.push(n.x, n.y, n.z);
      const z = Math.max(0, Math.min(1, (t - 0.42) / 0.4)); m.col.push((c.r + (e2.r - c.r) * z) * k + band * (0.02 + c.r * 0.35), (c.g + (e2.g - c.g) * z) * k + band * (0.018 + c.g * 0.35), (c.b + (e2.b - c.b) * z) * k + band * (0.018 + c.b * 0.35)); m.chan.push(-3); m.fin.push(0, 0.42); m.bone.push(bone);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < around - 1; i++) { const a = start + j * around + i, b = a + 1, d = a + around, e = d + 1; m.idx.push(a, d, e, a, e, b); }
}
/** Lençol de fios: cada item é um fio; vizinhos se emendam, então não sobra vão nem bloco. */
export function sheet(m: Mesh, at: V3, bone: number, strands: V3[][], color: number, o: { seed: number; rows?: number; shine?: number; rip?: number; rag?: number; clump?: number; thick?: number; chan?: number; gap?: number; dark?: number }) {
  const r = dice(o.seed), rows = o.rows ?? 14, N = strands.length, c = new T.Color(color), s0 = m.pos.length / 3, cl = o.clump ?? 5, noise = Array.from({ length: N + 9 }, () => r()), fine = Array.from({ length: N }, () => r());
  const soft = (i: number, w: number) => { const x = i / w, a = Math.floor(x), f = x - a, k = f * f * (3 - 2 * f); return noise[a % noise.length] * (1 - k) + noise[(a + 1) % noise.length] * k; };
  const wave = (i: number) => { const x = i / cl + 0.9 * soft(i, cl * 2.3), f = x - Math.floor(x); return Math.sin(Math.PI * f) ** 0.6; };
  const P = strands.map((path, i) => { const way = path.map((p) => new T.Vector3(...p)); if (stop) for (const p of way) away(p, 0.005); const q = new T.CatmullRomCurve3(way, false, "centripetal"), end = 1 - (o.rag ?? 0) * (0.65 * soft(i + 3, cl * 0.7) + 0.35 * fine[i]); return Array.from({ length: rows + 1 }, (_, j) => q.getPoint((j / rows) * end)); });
  const nor = (i: number, j: number) => { const a = P[Math.min(N - 1, i + 1)][j].clone().sub(P[Math.max(0, i - 1)][j]), b = P[i][Math.min(rows, j + 1)].clone().sub(P[i][Math.max(0, j - 1)]), n = a.cross(b).normalize(), p = P[i][j]; if (n.x * (p.x - O[0]) + n.y * (p.y - O[1]) * 0.5 + n.z * (p.z - O[2]) < 0) n.negate(); return n; };
  const n0 = P.map((_, i) => Array.from({ length: rows + 1 }, (_, j) => nor(i, j)));
  P.forEach((col, i) => col.forEach((p, j) => { p.addScaledVector(n0[i][j], (o.rip ?? 0.0014) * wave(i) * Math.min(1, 0.25 + j / 3)); away(p, o.gap ?? 0.004); }));
  const put = (p: T.Vector3, n: T.Vector3, k: number, band: number) => { m.pos.push(p.x + at[0], p.y + at[1], p.z + at[2]); m.nor.push(n.x, n.y, n.z); m.col.push(c.r * k + band, c.g * k + band * 0.85, c.b * k + band * 0.85); m.chan.push(o.chan ?? -3); m.fin.push(0, (o.shine ?? 0) > 1.2 ? 0.46 : 0.66); m.bone.push(bone); };
  for (let i = -1; i <= N; i++) for (let j = 0; j <= rows + 1; j++) { const a = Math.max(0, Math.min(N - 1, i)), b = Math.min(rows, j), edge = i < 0 || i === N || j > rows, n = nor(a, b), p = P[a][b].clone(); if (edge) { p.addScaledVector(n, -(o.thick ?? 0.004)); away(p, 0.0012); }
    const t = b / rows, k = (o.dark ?? 1) * (0.74 + 0.5 * fine[a]) * (0.6 + 0.42 * wave(a)) * (0.78 + 0.34 * t) * (edge ? 0.4 : 1), band = Math.exp(-(((p.y - 0.083) / 0.012) ** 2)) * (o.shine ?? 0.6) * 0.05 * (0.5 + 0.7 * wave(a)) * (edge ? 0 : 1); put(p, n, k, band); }
  const W = rows + 2, q = Math.floor(N / 2), J = Math.floor(rows / 2), e1 = P[q + 1][J].clone().sub(P[q][J]), e2 = P[q][J + 1].clone().sub(P[q][J]), flip = e1.cross(e2).dot(nor(q, J)) < 0;
  for (let i = 0; i <= N; i++) for (let j = 0; j < W - 1; j++) { const a = s0 + i * W + j, b = a + W, d = a + 1, e = b + 1; if (flip) m.idx.push(a, d, e, a, e, b); else m.idx.push(a, e, d, a, b, e); }
}
/** Arco sobre o crânio de (azimute, polar) a (azimute, polar); `lift(t)` é a altura acima da pele. */
export function arc(a: [number, number], b: [number, number], lift: (t: number) => number, n = 8): V3[] {
  const w = (p: [number, number]) => { const q = scalp(p[0], p[1]); return new T.Vector3((q[0] - O[0]) / R[0], (q[1] - O[1]) / R[1], (q[2] - O[2]) / R[2]).normalize(); }, u = w(a), v = w(b), th = Math.acos(Math.max(-1, Math.min(1, u.dot(v)))) || 1e-4, out: V3[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, d = u.clone().multiplyScalar(Math.sin((1 - t) * th) / Math.sin(th)).addScaledVector(v, Math.sin(t * th) / Math.sin(th)), L = lift(t); out.push([O[0] + d.x * (R[0] + L), O[1] + d.y * (R[1] + L), O[2] + d.z * (R[2] + L)]); }
  return out;
}
/** Touca escura que tapa os vãos entre as mechas. */
export function cap(m: Mesh, at: V3, bone: number, color: number, edge: (az: number) => number) {
  const c = new T.Color(color), start = m.pos.length / 3, N = 40, M = 12;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const az = (i / N) * 360 - 180, pol = (j / M) * edge(az), p = scalp(az, pol, -0.0005), n = new T.Vector3(p[0] - O[0], p[1] - O[1], p[2] - O[2]).normalize();
    m.pos.push(p[0] + at[0], p[1] + at[1], p[2] + at[2]); m.nor.push(n.x, n.y, n.z); m.col.push(c.r * 0.55, c.g * 0.55, c.b * 0.55); m.chan.push(-3); m.fin.push(0, 0.8); m.bone.push(bone);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = start + j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1; m.idx.push(a, d, e, a, e, b); }
}
/** Caminho de uma mecha: sai do redemoinho, escorre pelo crânio até `leave` e cai até `end`. */
export function fall(az0: number, az1: number, p0: number, leave: number, end: V3 | number, lift: number, puff = 0): V3[] {
  const path: V3[] = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4, az = az0 + (az1 - az0) * t ** 0.8; path.push(scalp(az, p0 + (leave - p0) * t, lift + puff * Math.sin(t * Math.PI))); }
  const q = path[4];
  if (typeof end === "number") { const d = q[1] - end; if (d > 0.004) path.push([q[0] * 1.03, q[1] - d * 0.55, q[2] * 1.0 + 0.001], [q[0] * 0.97, end, q[2] * 0.985]); }
  else path.push([(q[0] * 0.45 + end[0] * 0.55) * 1.05, q[1] * 0.45 + end[1] * 0.55, (q[2] * 0.45 + end[2] * 0.55) + 0.003], end);
  return path;
}
/** Kai: até o ombro, camadas repicadas, roxo com mechas rosa e pontas que clareiam. */
export function kaiHair(at: V3, bone: number, color: number, pink = 0xf0388f): Mesh {
  const m = empty(), r = dice(11); let id = 1;
  cap(m, at, bone, color, (az) => (Math.abs(az) < 52 ? 60 : Math.abs(az) < 100 ? 90 : 118));
  const violet = new T.Color(color).lerp(new T.Color(0xb068e0), 0.35).getHex();
  // p: 0 roxa, 1 roxa com a ponta rosa, 2 rosa inteira.
  const put = (path: V3[], w: number, p: 0 | 1 | 2, rows = 12, tip = 1.3) => lock(m, at, bone, { path, w, tip, thick: 0.26, ends: p ? pink : violet }, p > 1 ? pink : color, 0.8, id++, rows);
  sheet(m, at, bone, Array.from({ length: 84 }, (_, i) => { const az = 52 + (256 * i) / 83, p = fall(az, az, 20, 98, -0.135, 0.0005, 0.003), k = p.length - 1; p[k] = [p[k][0] * 0.93, p[k][1], (p[k][2] + 0.0125) * 0.93 - 0.0125]; return p; }), color, { seed: 40, rows: 18, rip: 0.002, rag: 0.16, clump: 4, dark: 0.72, thick: 0.003 });
  // Quatro camadas em volta: a de baixo encosta no ombro, a de cima arma o topo.
  for (const [n, p0, leave, end, lift, w, every] of [[17, 60, 108, -0.168, 0.006, 0.024, 4], [18, 40, 102, -0.128, 0.0075, 0.026, 6], [18, 22, 92, -0.082, 0.0105, 0.028, 9], [15, 4, 78, -0.03, 0.013, 0.029, 99]] as const)
    for (let i = 0; i < n; i++) {
      const az = 66 + ((i + r() * 0.6) / (n - 1)) * 230, turn = (r() - 0.5) * 22, path = fall(az - turn, az, p0, leave + (r() - 0.5) * 10, end + (r() - 0.5) * 0.036, lift + r() * 0.002, 0.003 + 0.005 * r()), k = path.length - 1, q = path[k], u = path[k - 1], out = 0.012 + 0.014 * r();
      const ax = Math.sin((az * Math.PI) / 180), cz = Math.cos((az * Math.PI) / 180);
      // Entra um pouco no pescoço e vira para fora na ponta.
      path[k - 1] = [u[0] * 0.98, u[1], u[2]]; path[k] = [q[0] * 0.9 + ax * out, q[1], (q[2] + 0.0125) * 0.9 - 0.0125 + cz * out];
      put(path, w * (0.75 + 0.5 * r()), i % every === 1 ? 2 : r() < 0.16 ? 1 : 0, 13);
    }
  // Mechas compridas na frente da orelha, até a clavícula; uma rosa de cada lado.
  for (const s of [-1, 1]) for (const [a, x, y, z, w, p] of [[56, 0.064, -0.115, 0.05, 0.02, 0], [63, 0.0695, -0.142, 0.04, 0.0215, 2], [71, 0.0745, -0.128, 0.027, 0.024, 1], [80, 0.078, -0.15, 0.012, 0.025, 0]] as const)
    { const path = fall(s * (a - 34), s * a, 18, 82, [s * (x + r() * 0.004), y - r() * 0.014, z], 0.006, 0.004); put(path, w, p, 15, 1.15); }
  // Franja jogada para a direita dela: um lençol repicado e, por cima, mechas soltas (duas rosa).
  sheet(m, at, bone, Array.from({ length: 60 }, (_, i) => { const t = i / 59, a1 = -60 + 120 * t, a = (a1 * Math.PI) / 180, u = Math.abs(a1) / 60; return fall(-22 + 66 * t, a1, 8, 60, [Math.sin(a) * 0.083, 0.0125 - 0.05 * u ** 3.2 - 0.006 * Math.sin(t * 9), -0.0125 + 0.1115 * Math.cos(a)], 0.0085, 0.003); }), color, { seed: 41, rows: 14, rip: 0.0018, rag: 0.13, clump: 3.4, shine: 0.8, thick: 0.003 });
  for (const [a0, a1, x, y, z, w, l, p] of [[-8, -52, -0.069, -0.044, 0.056, 0.02, 0.0125, 0], [16, -40, -0.0585, -0.014, 0.074, 0.018, 0.0135, 2], [26, -22, -0.034, 0.0045, 0.0925, 0.015, 0.014, 0], [32, 4, 0.004, 0.006, 0.1025, 0.014, 0.014, 1], [40, 28, 0.043, 0.003, 0.0885, 0.016, 0.0135, 0], [46, 47, 0.063, -0.02, 0.0685, 0.019, 0.013, 2]] as const)
    put(fall(a0, a1, 10, 58, [x, y, z], l, 0.003), w, p, 13, 1.15);
  for (let i = 0; i < 9; i++) { const az = r() * 360; put(fall(az, az + 24, 4, 34 + r() * 26, scalp(az + 34, 62 + r() * 20, 0.014 + r() * 0.006), 0.0115, 0.003), 0.016 + r() * 0.008, 0, 9, 1.2); }
  settle(m, at);
  return m;
}
/** Mecha penteada: vai de um ponto a outro do crânio colada nele, com um pouco de volume. */
export function comb(a: [number, number], b: [number, number], lift: number, puff = 0.004, n = 5): V3[] {
  const u = new T.Vector3(...scalp(a[0], a[1])).sub(new T.Vector3(...O)).normalize(), v = new T.Vector3(...scalp(b[0], b[1])).sub(new T.Vector3(...O)).normalize(), out: V3[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, d = u.clone().lerp(v, t).normalize(), L = lift + puff * Math.sin(Math.PI * t) - 0.006 * (1 - t) ** 7; const k = 1 / Math.hypot(d.x / (R[0] + L), d.y / (R[1] + L), d.z / (R[2] + L)); out.push([O[0] + d.x * k, O[1] + d.y * k, O[2] + d.z * k]); }
  return out;
}
/** Maya: chanel reto na mandíbula, franja reta. */
export function mayaHair(at: V3, bone: number, color: number): Mesh {
  const m = empty(), r = dice(5), bob = (from: number, n: number, lift: number, end: number, w: number) => Array.from({ length: n }, (_, i) => { const az = from + (i / (n - 1)) * (360 - 2 * from), p = fall(az, az, 3, 94, end + (r() - 0.5) * 0.0025, lift, 0.003), k = p.length - 1; p[k - 1] = [p[k - 1][0] * w, p[k - 1][1], (p[k - 1][2] + 0.0125) * w - 0.0125]; p[k] = [p[k][0] * 0.97, p[k][1], (p[k][2] + 0.0125) * 0.97 - 0.0125]; return p; });
  cap(m, at, bone, color, (az) => (Math.abs(az) < 50 ? 62 : 118));
  sheet(m, at, bone, bob(60, 60, 0.0055, -0.074, 1.03), color, { seed: 5, rip: 0.0012, dark: 0.6, thick: 0.003 }); sheet(m, at, bone, bob(50, 110, 0.0115, -0.081, 1.05), color, { seed: 6, rows: 16, rip: 0.0013, clump: 7, shine: 1.5, thick: 0.006 });
  sheet(m, at, bone, Array.from({ length: 56 }, (_, i) => { const az = -55 + (110 * i) / 55, a = (az * Math.PI) / 180; return fall(az * 0.5, az, 3, 60, [Math.sin(a) * 0.0835, 0.0165 + (r() - 0.5) * 0.0012, -0.0125 + 0.1125 * Math.cos(a)], 0.0115, 0.002); }), color, { seed: 7, rows: 12, rip: 0.0012, clump: 6, shine: 1.5, thick: 0.004 });
  settle(m, at);
  return m;
}
/** Íris: cabelo ruivo preso atrás, com fios soltos na testa e rabo ondulado. */
export function irisHair(at: V3, bone: number, color: number): Mesh {
  const m = empty(), r = dice(9); let id = 200; const put = (path: V3[], w: number, rows = 12, tip = 1.6, thick = 0.2) => lock(m, at, bone, { path, w, tip, thick }, color, 0.7, id++, rows);
  const line = (az: number) => { const a = Math.abs(az); return a < 38 ? 59 + a * 0.05 : a < 70 ? 61 + (a - 38) * 0.75 : 85 + (a - 70) * 0.35; };
  cap(m, at, bone, color, (az) => line(az) - 1);
  const knot = (x: number, y: number): V3 => [x * 0.012, -0.002 + y * 0.011, -0.119];
  sheet(m, at, bone, Array.from({ length: 116 }, (_, i) => { const az = -108 + (216 * i) / 115, q = az / 108; return [...arc([az, line(az) + (r() - 0.5) * 2.4], [(az < 0 ? -1 : 1) * (180 - 15 * Math.abs(q)), 96], (t) => 0.0045 - 0.0075 * (1 - t) ** 5 + (0.0075 * (1 - Math.abs(q) ** 1.5) + 0.001) * Math.sin(Math.PI * t ** 0.8)), knot(q, 1 - Math.abs(q))]; }), color, { seed: 12, rows: 18, rip: 0.0017, clump: 6, shine: 1, thick: 0.001, chan: -3.3 });
  sheet(m, at, bone, Array.from({ length: 46 }, (_, i) => { const az = 106 + (148 * i) / 45, q = (180 - az) / 74; return [...arc([az, 109], [180 - q * 14, 103], (t) => 0.001 + 0.003 * t, 4), knot(q, -1 + Math.abs(q) * 0.6)]; }), color, { seed: 13, rows: 9, rip: 0.0014, clump: 5, thick: 0.001, chan: -3.3 });
  for (let i = 0; i < 22; i++) { const a = r() * 6.28, q = 0.006 + r() * 0.02, x = Math.cos(a) * q, z = Math.sin(a) * q * 1.25, l = 0.12 + r() * 0.12, w = i % 2 ? 1 : -1; put([[x * 0.3, -0.004, -0.113], [x * 0.9, 0.006, -0.139 + z * 0.4], [x * 1.5 + 0.007 * w, -0.03, -0.152 + z], [x * 1.2 - 0.009 * w, -0.03 - l * 0.45, -0.16 + z], [x * 1.8 + 0.009 * w, -0.03 - l * 0.8, -0.171 + z], [x * 1.3, -0.03 - l, -0.163 + z]], 0.02 + r() * 0.01, 16, 1.3, 0.4); }
  { const t = new T.TorusGeometry(0.0125, 0.0045, 8, 20).rotateX(0.25).translate(0, -0.001, -0.122).toNonIndexed(), p = t.attributes.position, n = t.attributes.normal, b = m.pos.length / 3; for (let i = 0; i < p.count; i++) { m.pos.push(p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]); m.nor.push(n.getX(i), n.getY(i), n.getZ(i)); m.col.push(0.02, 0.022, 0.026); m.chan.push(-5); m.fin.push(0, 0.7); m.bone.push(bone); m.idx.push(b + i); } }
  // Fios que escaparam do elástico: finos, saindo da têmpora.
  for (const [a0, a1, p0, x, y, z, w] of [[16, 30, 56, 0.046, 0.012, 0.085, 0.0045], [22, 48, 58, 0.068, -0.03, 0.064, 0.006], [34, 60, 60, 0.0725, -0.075, 0.05, 0.008], [-14, -26, 56, -0.041, 0.016, 0.088, 0.0042], [-26, -50, 58, -0.069, -0.045, 0.062, 0.006], [-38, -62, 62, -0.0735, -0.088, 0.047, 0.0075]] as const) put(fall(a0, a1, p0 - 22, p0 + 8, [x, y, z], 0.006, 0.004), w, 14, 1.05, 0.4);
  settle(m, at);
  return m;
}
/** Sessão 01: comprido, molhado, repartido e grudado no rosto. */
export function firstHair(at: V3, bone: number, color: number): Mesh {
  const m = empty(), r = dice(23); let id = 300;
  cap(m, at, bone, color, (az) => (Math.abs(az) < 60 ? 53 + Math.abs(az) * 0.25 : 118));
  const strand = (s: number, u: number, lift: number, end: number, from = 40): V3[] => { const p0 = 51 - 112 * u, az = s * (from + (180 - from) * u ** 0.92), a = (az * Math.PI) / 180, ear = Math.exp(-(((Math.abs(az) - 92) / 30) ** 2)) * 0.007, P = (y: number, rx: number, rz: number): V3 => [Math.sin(a) * rx, y, -0.0125 + Math.cos(a) * rz], top = arc([p0 >= 0 ? s * 0.25 : s * 179.75, Math.abs(p0)], [az, 78], (t) => lift - 0.002 * (1 - t) ** 4 + 0.003 * Math.sin(Math.PI * t), 6); return [...top, P(-0.03, 0.08 + ear + lift, 0.098 + lift), P(-0.08, 0.075 + ear * 0.6 + lift, 0.09 + lift), P(end, 0.069 + lift, 0.082 + lift)]; };
  for (const s of [-1, 1]) { sheet(m, at, bone, Array.from({ length: 60 }, (_, i) => strand(s, i / 59, 0.002, -0.15)), color, { seed: 23 + s, rows: 20, rip: 0.002, rag: 0.12, clump: 4, shine: 1.3, thick: 0.003 });
    for (let i = 0; i < 13; i++) { const u = i / 12; lock(m, at, bone, { path: strand(s, u, 0.006 + r() * 0.0015, -0.15 - r() * 0.035, 36), w: 0.011 + r() * 0.009, tip: 1.15, thick: 0.22 }, color, 1.3, id++, 18); } }
  lock(m, at, bone, { path: [scalp(0, 12, 0.002), scalp(0, 30, 0.0035), scalp(0, 45, 0.003), scalp(0, 53, 0.0005)], w: 0.012, tip: 2.2, thick: 0.1 }, new T.Color(color).multiplyScalar(0.55).getHex(), 0.1, 990, 8); // fecha o vão da risca
  settle(m, at);
  return m;
}
/** Cael: grisalho, penteado para trás, costeleta curta. */
export function caelHair(at: V3, bone: number, color: number): Mesh {
  const m = empty(), r = dice(31); let id = 400; const put = (path: V3[], w: number, rows = 12, tip = 2.4, thick = 0.22) => lock(m, at, bone, { path, w, tip, thick }, color, 0.4, id++, rows);
  const line = (az: number) => { const a = Math.abs(az); return a < 20 ? 57 : a < 42 ? 57 - (a - 20) * 0.22 : a < 74 ? 52.2 + (a - 42) * 1.12 : 88 + (a - 74) * 0.3; };
  cap(m, at, bone, color, (az) => (Math.abs(az) > 104 ? 110 : line(az) - 1));
  sheet(m, at, bone, Array.from({ length: 60 }, (_, i) => { const az = 92 + (176 * i) / 59; return fall(az, az, 58, 106, -0.066 - r() * 0.004, 0.001, 0.001); }), color, { seed: 33, rows: 10, rip: 0.0014, clump: 5, rag: 0.12, dark: 0.8, thick: 0.002 });
  sheet(m, at, bone, Array.from({ length: 112 }, (_, i) => { const az = -102 + (204 * i) / 111, q = Math.abs(az) / 102; return arc([az, line(az) + (r() - 0.5) * 2.2], [(az < 0 ? -1 : 1) * (180 - 64 * q), 100 + 6 * q], (t) => 0.004 - 0.0068 * (1 - t) ** 6 + 0.0115 * (1 - q ** 1.6) * Math.sin(Math.PI * t ** 0.62) + 0.0015 * Math.sin(Math.PI * t), 9); }), color, { seed: 34, rows: 20, rip: 0.0021, clump: 6, rag: 0.05, shine: 0.6, thick: 0.002, chan: -3.3 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(fall(s * (76 + i * 6), s * (77 + i * 5), 80, 92, [s * 0.0735, -0.012 - 0.003 * i, 0.012 - 0.006 * i], 0.0, 0.0), 0.013, 7, 3);
  for (const [a0, a1, x, y, z, w] of [[10, 25, 0.0365, 0.054, 0.0825, 0.0045], [18, 40, 0.056, 0.038, 0.0725, 0.005], [-14, -32, -0.05, 0.046, 0.077, 0.0045]] as const) put(fall(a0, a1, 34, 54, [x, y, z], 0.008, 0.004), w, 11, 1.05, 0.4);
  settle(m, at);
  return m;
}
/** Homem do tanque: cabelo curto, com as pontas levantadas pela água. */
export function cropHair(at: V3, bone: number, color: number): Mesh {
  const m = empty(), r = dice(51); let id = 700; cap(m, at, bone, color, (az) => (Math.abs(az) < 56 ? 54 : Math.abs(az) < 100 ? 84 : 106));
  sheet(m, at, bone, Array.from({ length: 90 }, (_, i) => { const az = 56 + (248 * i) / 89, k = Math.max(0, Math.cos(((az - 180) * Math.PI) / 180)); return fall(az, az, 6, 84 + 22 * k, 0.012 - 0.066 * k + (r() - 0.5) * 0.006, 0.004, 0.004); }), color, { seed: 52, rows: 14, rip: 0.0022, rag: 0.12, clump: 4, thick: 0.002 });
  sheet(m, at, bone, Array.from({ length: 56 }, (_, i) => { const t = i / 55, az = -58 + 116 * t, a = (az * Math.PI) / 180; return fall(-34 + 70 * t, az, 6, 50, [Math.sin(a) * 0.0815, 0.05 - 0.014 * Math.abs(Math.sin(a)) + 0.006 * t, -0.0125 + 0.107 * Math.cos(a)], 0.0065, 0.004); }), color, { seed: 53, rows: 12, rip: 0.0024, rag: 0.2, clump: 4, thick: 0.002 });
  for (let i = 0; i < 46; i++) { const az = r() * 360, p0 = 8 + r() * 58, turn = (r() - 0.5) * 30, up = 0.012 + r() * 0.016; lock(m, at, bone, { path: [scalp(az, p0, 0.004), scalp(az + turn * 0.4, p0 + 9, 0.0075), scalp(az + turn, p0 + 17, 0.008 + up * 0.5), scalp(az + turn * 1.5, p0 + 22, 0.008 + up)], w: 0.012 + r() * 0.006, tip: 1.1, thick: 0.25 }, color, 0.3, id++, 7); }
  return m;
}
/** Mulher do tanque: cabelo comprido solto na água, que abre em volta da cabeça e sobe. */
export function adriftHair(at: V3, bone: number, color: number): Mesh {
  const m = empty(), r = dice(77); let id = 800; cap(m, at, bone, color, (az) => (Math.abs(az) < 60 ? 53 + Math.abs(az) * 0.25 : 118));
  for (let ring = 0; ring < 4; ring++) for (let i = 0, n = [15, 24, 30, 30][ring]; i < n; i++) {
    // Cada mecha corre pelo crânio, larga dele e vai para fora e para cima, serpenteando.
    const az = ((i + r() * 0.7) / n) * 360, d = Math.abs(((az + 180) % 360) - 180), start = [6, 24, 48, 78][ring] * (d < 60 ? 0.66 : 1), leave = Math.min(start + 34, d < 62 ? 50 : 112), long = 0.12 + 0.08 * r() + ring * 0.022, lift = 0.3 + 0.4 * r() - ring * 0.05, sway = (r() - 0.5) * 0.07, ph = r() * 6.28, face = d < 70 ? 1 - d / 70 : 0;
    const from = new T.Vector3(...scalp(az, leave, 0.012)), a = az * D, out = new T.Vector3(Math.sin(a), 0, Math.cos(a) * (1 - face * 0.6) - face * 0.9 - (ring < 2 ? 0.5 : 0)).normalize(), side = new T.Vector3(Math.cos(a), 0, -Math.sin(a)), path: V3[] = [scalp(az, start, 0.001), scalp(az, (start + leave) / 2, 0.008), from.toArray() as V3];
    for (const t of [0.28, 0.52, 0.76, 1]) { const s = t * long, q = from.clone().addScaledVector(out, s * (0.86 - 0.42 * t * lift)).addScaledVector(side, sway * t + 0.021 * Math.sin(ph + t * 6.5) * t); q.y += s * (lift * 1.25 * t - 0.42 * (1 - t) + face * 0.45); path.push(q.toArray() as V3); }
    lock(m, at, bone, { path, w: 0.03 + r() * 0.014, tip: 1.7, thick: 0.16 }, color, 0.5, id++, 13);
  }
  return m;
}
/**
 * Cabelo da Kai fora do prumo: deitado ou de cabeça para baixo. Cada mecha corre
 * pelo crânio na direção `g` (para onde a gravidade puxa, no espaço da cabeça),
 * solta-se dele e cai.
 */
export function looseHair(at: V3, bone: number, color: number, g0: V3, long: number, pink = 0xf0388f): Mesh {
  const m = empty(), r = dice(61), g = new T.Vector3(...g0).normalize(); let id = 1;
  const rim = (az: number) => (Math.abs(az) < 50 ? 58 + Math.abs(az) * 0.16 : Math.abs(az) < 100 ? 66 + (Math.abs(az) - 50) * 0.42 : 100 + (Math.abs(az) - 100) * 0.1), violet = new T.Color(color).lerp(new T.Color(0xb068e0), 0.35).getHex();
  cap(m, at, bone, color, (az) => rim(az));
  const c = new T.Vector3(...O), unit = (az: number, pol: number) => { const q = scalp(az, pol); return new T.Vector3((q[0] - O[0]) / R[0], (q[1] - O[1]) / R[1], (q[2] - O[2]) / R[2]).normalize(); };
  const path = (u0: T.Vector3, lift: number, len: number, wild: number): V3[] => {
    const th = Math.acos(Math.max(-1, Math.min(1, u0.dot(g)))), leave = Math.min(th, 0.62), out: V3[] = [], side = g.clone().multiplyScalar(-u0.dot(g)).add(u0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    const on = (a: number, L: number) => { const d = g.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); return new T.Vector3(O[0] + d.x * (R[0] + L), O[1] + d.y * (R[1] + L), O[2] + d.z * (R[2] + L)); };
    const n = 5; for (let i = 0; i <= n; i++) { const t = i / n; out.push(on(th + (leave - th) * t, -0.0015 + lift * Math.min(1, t * 3)).toArray() as V3); }
    const p = new T.Vector3(...out[n]), k = 4;
    for (let i = 1; i <= k; i++) { const t = i / k, q = p.clone();
      q.addScaledVector(g, len * t).addScaledVector(side, 0.02 * Math.sin(t * 2.2) - 0.032 * t * t + wild * t);
      out.push(q.toArray() as V3); }
    return out; };
  // Onde nasce: de toda a volta da linha do cabelo e de três coroas mais altas.
  for (const [n, k, lift, w, every] of [[46, 1, 0.003, 0.02, 5], [34, 0.78, 0.0065, 0.023, 6], [24, 0.5, 0.0095, 0.025, 4], [14, 0.22, 0.012, 0.026, 7]] as const)
    for (let i = 0; i < n; i++) { const az = -180 + ((i + r() * 0.7) / n) * 360, L = long * (0.78 + 0.36 * r()), p = i % every === 2 ? 2 : r() < 0.18 ? 1 : 0;
      lock(m, at, bone, { path: path(unit(az, rim(az) * k), lift + r() * 0.003, L, (r() - 0.5) * 0.03), w: w * (0.8 + 0.45 * r()), tip: 1.25, thick: 0.26, ends: p ? pink : violet }, p > 1 ? pink : color, 0.8, id++, 15); }
  return m;
}
/** O penteado de sempre com a cabeça deitada: o que pendia escorre pelo lado do rosto e se abre no travesseiro (`floor` atrás do centro). */
export function lyingHair(at: V3, bone: number, color: number, floor = 0.108): Mesh {
  const m = kaiHair([0, 0, 0], bone, color), z0 = O[2] - floor, p = m.pos, n = m.nor;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], y1 = 0.004, s = y1 - y; if (s <= 0) continue;
    const back = Math.max(0, Math.min(1, (-0.02 - z) / 0.07)), sx = x < 0 ? -1 : 1, layer = Math.max(0, Math.hypot(x, z + 0.0125) - 0.078) * 0.55, wob = Math.sin(x * 160 + z * 90) * 0.5 + Math.sin(z * 210 + 1) * 0.5;
    const drop = Math.max(0, z - z0 - layer), k = Math.min(1, s / Math.max(0.02, drop * 0.9)), e = k * k * (3 - 2 * k), free = Math.max(0, s - drop * 0.8);
    const nx = x * (1 + 0.16 * Math.sin(k * 2.4)) + sx * free * (0.95 - 0.25 * wob) * (1 - back * 0.55), ny = y1 - s * 0.12 - s * 0.75 * back + free * (0.55 * wob + 0.12) * (1 - back), nz = z - (z - z0 - layer) * e;
    p[i] = nx; p[i + 1] = ny; p[i + 2] = nz; const q = Math.min(0.6, free * 30 + back * k), a = n[i] * (1 - q), b = n[i + 1] * (1 - q) + q * 0.35, c = n[i + 2] * (1 - q) + q, l = Math.hypot(a, b, c) || 1; n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l; }
  for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) p[i + a] += at[a];
  return m;
}
