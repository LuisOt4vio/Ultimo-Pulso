/** Redução de malha por colapso de aresta (quádricas), sem inventar vértice: quem sobra é sempre um original. */
export type Soup = { pos: Float32Array; nor: Float32Array; col: Float32Array; chan: Float32Array; fin: Float32Array; idx: Uint32Array; imp: Float32Array; hold?: Uint8Array };
class Heap {
  k: number[] = []; v: number[] = [];
  push(k: number, v: number) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop(): [number, number] | undefined { const K = this.k, V = this.v; if (!K.length) return; const r: [number, number] = [K[0], V[0]], k = K.pop()!, v = V.pop()!, n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; }
}
/** Junta vértices idênticos em tudo; devolve de qual original veio cada um. */
export function weld(s: Soup) {
  const map = new Map<string, number>(), from: number[] = [], to = new Uint32Array(s.pos.length / 3);
  for (let i = 0; i < to.length; i++) { const k = [s.pos[i * 3] * 2e5, s.pos[i * 3 + 1] * 2e5, s.pos[i * 3 + 2] * 2e5, s.nor[i * 3] * 12, s.nor[i * 3 + 1] * 12, s.nor[i * 3 + 2] * 12, s.col[i * 3] * 200, s.col[i * 3 + 1] * 200, s.col[i * 3 + 2] * 200, s.chan[i] * 10].map(Math.round).join(); let j = map.get(k); if (j === undefined) { map.set(k, (j = from.length)); from.push(i); } to[i] = j; }
  const pick = (a: Float32Array, n: number) => { const o = new Float32Array(from.length * n); from.forEach((f, i) => { for (let q = 0; q < n; q++) o[i * n + q] = a[f * n + q]; }); return o; };
  const idx: number[] = []; for (let t = 0; t < s.idx.length; t += 3) { const a = to[s.idx[t]], b = to[s.idx[t + 1]], c = to[s.idx[t + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  return { soup: { pos: pick(s.pos, 3), nor: pick(s.nor, 3), col: pick(s.col, 3), chan: pick(s.chan, 1), fin: pick(s.fin, 2), imp: pick(s.imp, 1), hold: s.hold && Uint8Array.from(from.map((f) => s.hold![f])), idx: new Uint32Array(idx) } as Soup, from };
}
export function thin(s: Soup, target: number, o: { lc?: number; ln?: number } = {}) {
  const lc = o.lc ?? 0.006, ln = o.ln ?? 0.0028, P = s.pos, N = P.length / 3, T = s.idx.length / 3, tri = Uint32Array.from(s.idx), dead = new Uint8Array(T);
  // Lugares: vértices na mesma posição (emendas de cor ou de normal) andam juntos.
  const at = new Uint32Array(N), rep: number[] = [], map = new Map<string, number>(); const wedges: number[][] = [];
  for (let i = 0; i < N; i++) { const k = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`; let j = map.get(k); if (j === undefined) { map.set(k, (j = rep.length)); rep.push(i); wedges.push([]); } at[i] = j; wedges[j].push(i); }
  const M = rep.length, X = (p: number, a: number) => P[rep[p] * 3 + a], Q = new Float64Array(M * 10), W = new Float64Array(M), faces: number[][] = Array.from({ length: M }, () => []), gone = new Uint8Array(M), ver = new Uint32Array(M);
  let live = 0;
  const plane = (p: number, a: number, b: number, c: number, d: number, w: number) => { const q = p * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; };
  const edges = new Map<number, number>(), ek = (a: number, b: number) => (a < b ? a * M + b : b * M + a);
  for (let t = 0; t < T; t++) { const [a, b, c] = [at[tri[t * 3]], at[tri[t * 3 + 1]], at[tri[t * 3 + 2]]]; if (a === b || b === c || a === c) { dead[t] = 1; continue; } live++; for (const p of [a, b, c]) faces[p].push(t);
    const ux = X(b, 0) - X(a, 0), uy = X(b, 1) - X(a, 1), uz = X(b, 2) - X(a, 2), vx = X(c, 0) - X(a, 0), vy = X(c, 1) - X(a, 1), vz = X(c, 2) - X(a, 2); let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-14) continue; nx /= L; ny /= L; nz /= L; const A = L / 2, d = -(nx * X(a, 0) + ny * X(a, 1) + nz * X(a, 2));
    for (const p of [a, b, c]) { plane(p, nx, ny, nz, d, A / 3); W[p] += A / 3; } for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.set(ek(p, q), (edges.get(ek(p, q)) ?? 0) + 1); }
  // Borda aberta: um plano em pé em cada aresta solta, para a barra não encolher.
  const rim = new Uint8Array(M); for (let t = 0; t < T; t++) { if (dead[t]) continue; const v = [at[tri[t * 3]], at[tri[t * 3 + 1]], at[tri[t * 3 + 2]]]; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3]; if (edges.get(ek(a, b)) !== 1) continue; rim[a] = rim[b] = 1; const e = [0, 1, 2].map((q) => X(b, q) - X(a, q)), L2 = e[0] ** 2 + e[1] ** 2 + e[2] ** 2 || 1e-12, g = [0, 1, 2].map((q) => X(c, q) - X(a, q)), h = (g[0] * e[0] + g[1] * e[1] + g[2] * e[2]) / L2, n = g.map((x, q) => x - e[q] * h), l = Math.hypot(...n) || 1e-9, m = n.map((x) => x / l), d = -(m[0] * X(a, 0) + m[1] * X(a, 1) + m[2] * X(a, 2)); for (const p of [a, b]) plane(p, m[0], m[1], m[2], d, L2 * 1.2); } }
  const imp = new Float32Array(M), hold = new Uint8Array(M); for (let i = 0; i < N; i++) { imp[at[i]] = Math.max(imp[at[i]], s.imp[i]); if (s.hold?.[i]) hold[at[i]] = 1; }
  const err = (p: number, x: number, y: number, z: number) => { const q = p * 10; return Q[q] * x * x + 2 * Q[q + 1] * x * y + 2 * Q[q + 2] * x * z + 2 * Q[q + 3] * x + Q[q + 4] * y * y + 2 * Q[q + 5] * y * z + 2 * Q[q + 6] * y + Q[q + 7] * z * z + 2 * Q[q + 8] * z + Q[q + 9]; };
  const attr = (i: number, j: number) => { let c = 0, n = 0; for (let q = 0; q < 3; q++) { const a = Math.sqrt(s.col[i * 3 + q]), b = Math.sqrt(s.col[j * 3 + q]); c += (a - b) ** 2; n += (s.nor[i * 3 + q] - s.nor[j * 3 + q]) ** 2; } const far = Math.abs(s.chan[i] - s.chan[j]) > 0.05 ? 4 : 0, f = (s.fin[i * 2] - s.fin[j * 2]) ** 2 + (s.fin[i * 2 + 1] - s.fin[j * 2 + 1]) ** 2; return lc * lc * (c * 2.2 + far + f * 0.12) + ln * ln * n; };
  const near = (p: number) => { const o = new Set<number>(); for (const t of faces[p]) if (!dead[t]) for (let k = 0; k < 3; k++) { const q = at[tri[t * 3 + k]]; if (q !== p) o.add(q); } return o; };
  /** Para onde vai cada vértice de `p` se ele cair em `q`. */
  const pairs = (p: number, q: number) => { const o = new Map<number, number>(); for (const t of faces[p]) { if (dead[t]) continue; let a = -1, b = -1; for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; if (at[v] === p) a = v; else if (at[v] === q) b = v; } if (b >= 0 && !o.has(a)) o.set(a, b); } for (const t of faces[p]) { if (dead[t]) continue; for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; if (at[v] !== p || o.has(v)) continue; let best = -1, w = 1e9; for (const u of wedges[q]) { const d = attr(v, u); if (d < w) { w = d; best = u; } } o.set(v, best); } } return o; };
  const cost = (p: number, q: number) => { let a = 0, n = 0; for (const [v, u] of pairs(p, q)) { a += attr(v, u); n++; } return (Math.max(0, err(p, X(q, 0), X(q, 1), X(q, 2))) + (a / Math.max(1, n)) * W[p] * 1.6) * imp[p] ** 2 + 1e-16 * imp[p]; };
  const ok = (p: number, q: number) => {
    let shared = 0; const A = near(p), B = near(q); let common = 0; for (const x of A) if (B.has(x)) common++;
    for (const t of faces[p]) if (!dead[t]) for (let k = 0; k < 3; k++) if (at[tri[t * 3 + k]] === q) shared++;
    if (common !== shared || shared > 2) return false; if (rim[p] && shared !== 1) return false; if (!rim[p] && shared !== 2) return false;
    for (const t of faces[p]) { if (dead[t]) continue; const v = [at[tri[t * 3]], at[tri[t * 3 + 1]], at[tri[t * 3 + 2]]]; if (v.includes(q)) continue; const tri3 = (f: (r: number) => number) => { const [a, b, c] = v.map(f), ux = X(b, 0) - X(a, 0), uy = X(b, 1) - X(a, 1), uz = X(b, 2) - X(a, 2), vx = X(c, 0) - X(a, 0), vy = X(c, 1) - X(a, 1), vz = X(c, 2) - X(a, 2), l = ux * ux + uy * uy + uz * uz + vx * vx + vy * vy + vz * vz - (ux * vx + uy * vy + uz * vz); return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, l]; };
      const o = tri3((r) => r), n = tri3((r) => (r === p ? q : r)), lo = Math.hypot(o[0], o[1], o[2]), ln2 = Math.hypot(n[0], n[1], n[2]); if (ln2 < 1e-13) return false; if (lo > 1e-13 && (o[0] * n[0] + o[1] * n[1] + o[2] * n[2]) / (lo * ln2) < 0.35) return false; if (ln2 / (n[3] * 1.1547) < 0.05 && ln2 / n[3] < (lo / o[3]) * 0.6) return false; }
    return true; };
  const goal = new Int32Array(M).fill(-1), heap = new Heap();
  const plan = (p: number) => { ver[p]++; if (gone[p] || hold[p]) return; let b = -1, w = Infinity; for (const q of near(p)) { const c = cost(p, q); if (c < w && ok(p, q)) { w = c; b = q; } } goal[p] = b; if (b >= 0) heap.push(w, p + ver[p] * M); };
  for (let p = 0; p < M; p++) if (faces[p].length) plan(p);
  let last = 0;
  while (live > target) { const top = heap.pop(); if (!top) break; const p = top[1] % M, v = Math.floor(top[1] / M); if (gone[p] || ver[p] !== v) continue; const q = goal[p]; if (gone[q] || !ok(p, q)) { plan(p); continue; } last = top[0];
    const to = pairs(p, q), ring = near(p); gone[p] = 1;
    for (const t of faces[p]) { if (dead[t]) continue; let hit = false; for (let k = 0; k < 3; k++) if (at[tri[t * 3 + k]] === q) hit = true; if (hit) { dead[t] = 1; live--; continue; } for (let k = 0; k < 3; k++) if (at[tri[t * 3 + k]] === p) tri[t * 3 + k] = to.get(tri[t * 3 + k])!; faces[q].push(t); }
    for (let k = 0; k < 10; k++) Q[q * 10 + k] += Q[p * 10 + k]; W[q] += W[p]; faces[q] = faces[q].filter((t) => !dead[t]); for (const r of ring) { faces[r] = faces[r].filter((t) => !dead[t]); plan(r); } }
  const out: number[] = []; for (let t = 0; t < T; t++) if (!dead[t]) out.push(tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]);
  return { idx: new Uint32Array(out), last };
}
/** Ordem de desenho amiga do cache da placa e vértices renumerados pela ordem de uso. */
export function order(idx: Uint32Array, count: number) {
  const T = idx.length / 3, use: number[][] = Array.from({ length: count }, () => []); for (let i = 0; i < idx.length; i++) use[idx[i]].push((i / 3) | 0);
  const left = use.map((u) => u.length), done = new Uint8Array(T), stamp = new Int32Array(count).fill(-99), out: number[] = []; let time = 0, seed = 0; const C = 20; const stack: number[] = [];
  let f = 0; while (f >= 0) { const ring = new Set<number>(); for (const t of use[f]) if (!done[t]) { done[t] = 1; for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; out.push(v); stack.push(v); ring.add(v); left[v]--; if (time - stamp[v] > C) stamp[v] = time++; } }
    let best = -1, w = -1; for (const v of ring) if (left[v] > 0) { let p = 0; if (time - stamp[v] + 2 * left[v] <= C) p = time - stamp[v]; if (p > w) { w = p; best = v; } } if (best < 0) { while (stack.length) { const v = stack.pop()!; if (left[v] > 0) { best = v; break; } } while (best < 0 && seed < count) { if (left[seed] > 0) best = seed; else seed++; } } f = best; }
  const name = new Int32Array(count).fill(-1), from: number[] = []; const fin = out.map((v) => { if (name[v] < 0) { name[v] = from.length; from.push(v); } return name[v]; });
  return { idx: new Uint32Array(fin), from };
}
/** Árvore de caixas para perguntar se um raio bate em alguma coisa perto. */
export function scene(P: Float32Array, I: Uint32Array) {
  const T = I.length / 3, id = Uint32Array.from({ length: T }, (_, i) => i), cen = new Float32Array(T * 3); for (let t = 0; t < T; t++) for (let a = 0; a < 3; a++) cen[t * 3 + a] = (P[I[t * 3] * 3 + a] + P[I[t * 3 + 1] * 3 + a] + P[I[t * 3 + 2] * 3 + a]) / 3;
  const box: number[] = [], kid: number[] = [], span: number[] = [];
  const build = (a: number, b: number): number => { const n = kid.length; kid.push(-1); span.push(a, b); const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) { const v = P[I[id[i] * 3 + k] * 3 + q]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; } box.push(...lo, ...hi); if (b - a <= 6) return n; const ax = [0, 1, 2].sort((x, y) => hi[y] - lo[y] - (hi[x] - lo[x]))[0], part = id.slice(a, b).sort((x, y) => cen[x * 3 + ax] - cen[y * 3 + ax]); id.set(part, a); const m = (a + b) >> 1; build(a, m); kid[n] = build(m, b); return n; };
  build(0, T); const B = Float32Array.from(box), K = Int32Array.from(kid), S = Uint32Array.from(span), st = new Int32Array(64);
  /** Distância do primeiro choque até `far`, ou -1. */
  return (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number) => { const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, best = far, hit = -1; st[sp++] = 0; while (sp) { const n = st[--sp], b = n * 6; let t0 = 0, t1 = best, a = (B[b] - ox) * ix, c = (B[b + 3] - ox) * ix; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; a = (B[b + 1] - oy) * iy; c = (B[b + 4] - oy) * iy; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; a = (B[b + 2] - oz) * iz; c = (B[b + 5] - oz) * iz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      if (K[n] >= 0) { st[sp++] = K[n]; st[sp++] = n + 1; continue; }
      for (let i = S[n * 2]; i < S[n * 2 + 1]; i++) { const t = id[i] * 3, A = I[t] * 3, E = I[t + 1] * 3, F = I[t + 2] * 3, ex = P[E] - P[A], ey = P[E + 1] - P[A + 1], ez = P[E + 2] - P[A + 2], fx = P[F] - P[A], fy = P[F + 1] - P[A + 1], fz = P[F + 2] - P[A + 2], px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-14 && det < 1e-14) continue; const inv = 1 / det, tx = ox - P[A], ty = oy - P[A + 1], tz = oz - P[A + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const d = (fx * qx + fy * qy + fz * qz) * inv; if (d > 1e-5 && d < best) { best = d; hit = d; } } } return hit; };
}
