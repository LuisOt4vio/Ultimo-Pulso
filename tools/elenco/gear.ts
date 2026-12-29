import * as T from "three";
import { empty, type Mesh } from "./face";
import type { Tone, V3 } from "./sculpt";
export type Field = (x: number, y: number, z: number) => number;
const vec = (p: V3) => new T.Vector3(p[0], p[1], p[2]), clamp = (v: number) => Math.max(0, Math.min(1, v));
export const grad = (f: Field, p: T.Vector3) => { const e = 0.0012, g = f(p.x, p.y, p.z); return new T.Vector3(f(p.x + e, p.y, p.z) - g, f(p.x, p.y + e, p.z) - g, f(p.x, p.y, p.z + e) - g).normalize(); };
/** Encosta um ponto na superfície, `lift` metros acima dela. */
export function snap(f: Field, p: V3 | T.Vector3, lift = 0) { const q = p instanceof T.Vector3 ? p.clone() : vec(p); for (let i = 0; i < 9; i++) q.addScaledVector(grad(f, q), lift - f(q.x, q.y, q.z)); return q; }
/** Campo formado por peças já prontas: uma bolinha por vértice, achada por vizinhança. */
export function cloud(meshes: { pos: number[]; idx?: number[] }[], r: number, keep: (x: number, y: number, z: number) => boolean = () => true): Field {
  // Amostra também o meio dos triângulos: peça de malha larga não pode ter furo por onde o cabelo passe.
  const C = 0.012, D = 0.0032, m = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512), seen = new Set<number>();
  const put = (x: number, y: number, z: number) => { if (!keep(x, y, z)) return; const f = (Math.floor(x / 0.0016) + 1024) * 4194304 + (Math.floor(y / 0.0016) + 1024) * 2048 + (Math.floor(z / 0.0016) + 1024); if (seen.has(f)) return; seen.add(f); const k = key(Math.floor(x / C), Math.floor(y / C), Math.floor(z / C)), l = m.get(k); if (l) l.push(x, y, z); else m.set(k, [x, y, z]); };
  for (const q of meshes) { const p = q.pos; for (let i = 0; i < p.length; i += 3) put(p[i], p[i + 1], p[i + 2]);
    const t = q.idx; if (t) for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], e = Math.max(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2])), n = Math.min(24, Math.ceil(e / D)); if (n < 2 || !keep(p[a], p[a + 1], p[a + 2])) continue;
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const U = u / n, V = v / n, Q = 1 - U - V; put(p[a] * Q + p[b] * U + p[c] * V, p[a + 1] * Q + p[b + 1] * U + p[c + 1] * V, p[a + 2] * Q + p[b + 2] * U + p[c + 2] * V); } } }
  return (x, y, z) => { const X = Math.floor(x / C), Y = Math.floor(y / C), Z = Math.floor(z / C); let d = C * C; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const l = m.get(key(X + i, Y + j, Z + k)); if (l) for (let n = 0; n < l.length; n += 3) { const e = (l[n] - x) ** 2 + (l[n + 1] - y) ** 2 + (l[n + 2] - z) ** 2; if (e < d) d = e; } } return Math.sqrt(d) - r; };
}
export const either = (...f: Field[]): Field => (x, y, z) => { let d = 9; for (const g of f) d = Math.min(d, g(x, y, z)); return d; };
/** Tira um ponto de dentro de `f`, deixando `gap` de folga. */
export function clear(f: Field, p: T.Vector3, gap: number) { for (let i = 0; i < 8; i++) { const d = f(p.x, p.y, p.z); if (d >= gap) return p; p.addScaledVector(grad(f, p), gap - d + 0.0002); } return p; }
/** Camada de baixo: o que furaria a de cima volta para `gap` metros atrás dela. */
export function tuck(g: T.BufferGeometry, over: Field, gap = 0.003) {
  const p = g.attributes.position as T.BufferAttribute, n = g.attributes.normal as T.BufferAttribute, v = new T.Vector3(); let moved = 0;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (let j = 0; j < 4; j++) { const d = over(v.x, v.y, v.z); if (d < -gap || d > 0.012 || (j && d > 0)) break; const e = Math.max(0, d / 0.012), soft = 1 - e * e * (3 - 2 * e); const q = grad(over, v); if (q.x * n.getX(i) + q.y * n.getY(i) + q.z * n.getZ(i) < 0.55) break; v.addScaledVector(q, (-gap - d - 0.0002) * soft); if (!j) moved++; } p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return moved;
}
let over: { f: Field; gap: number } | undefined;
/** Enquanto valer, tudo o que for montado passa por cima de `f`. */
export const above = (f?: Field, gap = 0.0015) => void (over = f && { f, gap });
export function push(m: Mesh, grid: { p: T.Vector3; k: number }[][], tone: Tone, bone: number, closed = false) {
  if (over) for (const row of grid) for (const c of row) clear(over.f, c.p, c.k < 0.55 ? 0.0002 : over.gap);
  const c = new T.Color(tone.color), R = grid.length, C = grid[0].length, s = m.pos.length / 3, nor = Array.from({ length: R * C }, () => new T.Vector3()), a = new T.Vector3(), b = new T.Vector3();
  const tri = (i: number, j: number, k: number) => { const P = (n: number) => grid[Math.floor(n / C)][n % C].p; a.subVectors(P(j), P(i)); b.subVectors(P(k), P(i)); a.cross(b); nor[i].add(a); nor[j].add(a); nor[k].add(a); m.idx.push(s + i, s + j, s + k); };
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const p = i * C + j; tri(p, p + 1, p + C + 1); tri(p, p + C + 1, p + C); }
  if (closed) for (let i = 0; i < R; i++) { nor[i * C].add(nor[i * C + C - 1]); nor[i * C + C - 1].copy(nor[i * C]); }
  grid.forEach((row, i) => row.forEach(({ p, k }, j) => { const n = nor[i * C + j].normalize(); m.pos.push(p.x, p.y, p.z); m.nor.push(n.x, n.y, n.z); m.col.push(c.r * k, c.g * k, c.b * k); m.chan.push(tone.channel ?? -1); m.fin.push(...((tone.finish ?? [0.3, 0.5]) as [number, number])); m.bone.push(bone); }));
}
export type Frame = { field: Field; at: V3; axis: V3; front: V3 };
/** Raio de fora para dentro, em volta de um eixo: onde ele encosta na roupa. */
export function hit(fr: Frame, az: number, h: number, far = 0.3) {
  const A = vec(fr.axis).normalize(), F = vec(fr.front); F.addScaledVector(A, -F.dot(A)).normalize(); const S = new T.Vector3().crossVectors(A, F), r = (az * Math.PI) / 180;
  const d = F.multiplyScalar(Math.cos(r)).addScaledVector(S, Math.sin(r)), o = vec(fr.at).addScaledVector(A, h), p = new T.Vector3(); let t = far;
  for (let i = 0; i < 70; i++) { p.copy(o).addScaledVector(d, t); const v = fr.field(p.x, p.y, p.z); if (v < 0.0004) break; t -= Math.max(0.0006, v * 0.75); if (t < 0.004) break; }
  return { p: o.addScaledVector(d, t), n: d.clone() };
}
/** Placa que abraça o corpo: borda em chanfro, quina gasta mais clara. a, b vão de -1 a 1. */
export function panel(m: Mesh, fr: Frame, o: { az: (b: number) => [number, number]; h: (a: number) => [number, number]; thick: number; lift?: number; tone: Tone; bone: number; n?: number; k?: number; chamfer?: number; bevel?: number; out?: (a: number, b: number) => number; worn?: number }) {
  const n = o.n ?? 12, k = o.k ?? 10, bv = o.bevel ?? 0.09, line = (N: number) => { const l = [-1, -1, -1 + bv * 0.5, -1 + bv]; for (let i = 1; i < N; i++) l.push(-1 + bv + ((2 - 2 * bv) * i) / N); l.push(1 - bv, 1 - bv * 0.5, 1, 1); return l; }, U = line(n), V = line(k), lev = (i: number, N: number) => { const e = Math.min(i, N - 1 - i); return [0, 0.5, 0.92, 1][Math.min(3, e)]; };
  const ch = o.chamfer ?? 0.22, grid = V.map((b0, j) => U.map((a0, i) => {
    let a = a0, b = b0; const over = Math.abs(a) + Math.abs(b) - (2 - ch); if (over > 0) { a -= (Math.sign(a) * over) / 2; b -= (Math.sign(b) * over) / 2; }
    const [z0, z1] = o.az(b), az = z0 + ((z1 - z0) * (a + 1)) / 2, [h0, h1] = o.h(a), h = h0 + ((h1 - h0) * (b + 1)) / 2, q = hit(fr, az, h), g = grad(fr.field, q.p).lerp(q.n, 0.35).normalize(), up = Math.min(lev(i, U.length), lev(j, V.length));
    const raise = up === 0 ? -0.004 : (o.lift ?? 0) + o.thick * up + (o.out ? o.out(a, b) : 0);
    return { p: q.p.addScaledVector(g, raise), k: up === 0 ? 0.35 : up < 1 ? (o.worn ?? 1.55) : 0.92 + 0.1 * Math.sin(a * 3 + b * 5) };
  }));
  push(m, grid, o.tone, o.bone);
}
/** Fita costurada na superfície: tiras, cintos e vivos. */
export function ribbon(m: Mesh, f: Field, pts: V3[], w: number, thick: number, tone: Tone, bone: number, steps = 26, closed = false, lift = 0.0005) {
  const c = new T.CatmullRomCurve3(pts.map(vec), closed, "centripetal"), row: T.Vector3[] = [], nn: T.Vector3[] = [];
  for (let i = 0; i <= steps; i++) { const p = snap(f, c.getPoint((i % (closed ? steps : steps + 1)) / steps), lift); row.push(p); nn.push(grad(f, p)); }
  const grid = row.map((p, i) => { const t = new T.Vector3().subVectors(row[closed ? (i + 1) % steps : Math.min(steps, i + 1)], row[closed ? (i - 1 + steps) % steps : Math.max(0, i - 1)]).normalize(), s = new T.Vector3().crossVectors(nn[i], t).normalize(), n = nn[i];
    return ([[-0.5, -0.4], [-0.5, 0.8], [-0.42, 1], [0.42, 1], [0.5, 0.8], [0.5, -0.4]] as const).map(([a, b], j) => ({ p: p.clone().addScaledVector(s, a * w).addScaledVector(n, b * thick), k: j === 0 || j === 5 ? 0.4 : j === 1 || j === 4 ? 1.3 : 1 })); });
  push(m, grid, tone, bone);
}
/** Peça solta (fivela, bolso) virada para fora da superfície, com o alto para `up`. */
export function mount(m: Mesh, f: Field, at: V3, geo: T.BufferGeometry, tone: Tone, bone: number, lift = 0, up: V3 = [0, 1, 0], roll = 0) {
  const p = snap(f, at, lift), z = grad(f, p), x = new T.Vector3().crossVectors(vec(up), z).normalize(), y = new T.Vector3().crossVectors(z, x), M = new T.Matrix4().makeBasis(x, y, z).setPosition(p), g = geo.index ? geo.toNonIndexed() : geo; if (roll) g.rotateZ(roll);
  g.applyMatrix4(M); g.computeVertexNormals(); const a = g.attributes, c = new T.Color(tone.color), s = m.pos.length / 3;
  for (let i = 0; i < a.position.count; i++) { m.pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); m.nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); m.col.push(c.r, c.g, c.b); m.chan.push(tone.channel ?? -1); m.fin.push(...((tone.finish ?? [0.3, 0.5]) as [number, number])); m.bone.push(bone); m.idx.push(s + i); }
}
/** Chapa macia que acompanha o corpo inteiro: bolso, crachá, remendo. Nenhum canto entra na roupa. */
export function patch(m: Mesh, f: Field, at: V3, w: number, h: number, thick: number, tone: Tone, bone: number, lift = 0.0005, round = 0.12, n = 9) {
  const o = snap(f, at), z = grad(f, o), x = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), z).normalize(), y = new T.Vector3().crossVectors(z, x), l = [-1, -1, -0.94]; for (let i = 1; i < n; i++) l.push(-0.94 + (1.88 * i) / n); l.push(0.94, 1, 1); const N = l.length, lev = (i: number) => [0, 0.55, 1][Math.min(2, Math.min(i, N - 1 - i))];
  push(m, l.map((b0, j) => l.map((a0, i) => { let a = a0, b = b0; const q = round * 2, over = Math.abs(a) * (w / Math.min(w, h)) + Math.abs(b) * (h / Math.min(w, h)) - (w + h) / Math.min(w, h) + q; if (over > 0) { a -= (Math.sign(a) * over * Math.min(w, h)) / w / 2; b -= (Math.sign(b) * over * Math.min(w, h)) / h / 2; }
    const e = Math.min(lev(i), lev(j)); return { p: snap(f, o.clone().addScaledVector(x, (a * w) / 2).addScaledVector(y, (b * h) / 2), e ? lift + thick * e : -0.002), k: e === 0 ? 0.45 : e < 1 ? 1.22 : 1 }; })), tone, bone);
}
/** Bloco com quina: fivelas, bolsos, caixas. */
export function block(w: number, h: number, d: number, r = 0.18, hole = 0) {
  const q = Math.min(w, h) * r, s = new T.Shape(); s.moveTo(-w / 2 + q, -h / 2); s.lineTo(w / 2 - q, -h / 2); s.lineTo(w / 2, -h / 2 + q); s.lineTo(w / 2, h / 2 - q); s.lineTo(w / 2 - q, h / 2); s.lineTo(-w / 2 + q, h / 2); s.lineTo(-w / 2, h / 2 - q); s.lineTo(-w / 2, -h / 2 + q); s.closePath();
  if (hole) { const p = new T.Path(), a = w / 2 - hole, b = h / 2 - hole; p.moveTo(-a, -b); p.lineTo(-a, b); p.lineTo(a, b); p.lineTo(a, -b); p.closePath(); s.holes.push(p); }
  const b = Math.min(d * 0.25, 0.004); return new T.ExtrudeGeometry(s, { depth: d - b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, steps: 1 });
}
export { clamp };
