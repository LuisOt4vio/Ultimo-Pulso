import * as T from "three";
import { bend, idOf, carveFace, headField, eyeball, EYE, empty, lids, type Face, type Mesh } from "./face";
import { kaiHair } from "./hair";
import { people } from "./mat";
import { Clay, type V3 } from "./sculpt";
/** Kai: rosto em coração, maçãs altas, queixo fino, olhos amendoados que sobem na ponta, sobrancelha reta e baixa. */
export const KAI: Face = { skin: 0xd6aa94, lips: 0xa05c58, brow: 0x1c1226, jaw: 0.94, cheek: 1.02, chin: 0.2, nose: -0.25, lip: 1.02, eye: 1, browY: -0.0005, thick: 0.86, open: 0.82, age: 0, gaunt: 0, mouth: 0.9, frown: 0.75, irisR: 0x5a6b80, irisL: 0x3fe8ff, glowL: true, scar: true,
  id: { gap: 0.0002, tilt: 0.0024, peak: 1.04, almond: 0.84, ew: 0.0008, jawW: -0.045, cheekW: 0.0012, chinW: -0.1, noseW: -0.18, up: 0.0014, noseZ: -0.001, mouthW: -0.02, lipU: 0.92, lipL: 1.06, arch: 0.72, tail: 0.003, hollow: 0.0004 } };
export function geometry(parts: Mesh[]) {
  const g = new T.BufferGeometry(); const cat = (k: keyof Mesh) => { const o: number[] = []; for (const p of parts) for (const v of p[k]) o.push(v); return o; };
  g.setAttribute("position", new T.Float32BufferAttribute(cat("pos"), 3)); g.setAttribute("normal", new T.Float32BufferAttribute(cat("nor"), 3)); g.setAttribute("color", new T.Float32BufferAttribute(cat("col"), 3));
  g.setAttribute("channel", new T.Float32BufferAttribute(cat("chan"), 1)); g.setAttribute("finish", new T.Float32BufferAttribute(cat("fin"), 2));
  const idx: number[] = []; let o = 0; for (const p of parts) { for (const i of p.idx) idx.push(i + o); o += p.pos.length / 3; } g.setIndex(idx); return g;
}
/** Tira fina que acompanha a pálpebra: borda, cílios e sobrancelha. */
function strip(m: Mesh, a: V3[], b: V3[], col: number, at: V3, chan = -3, rough = 0.5) {
  const c = new T.Color(col), s = m.pos.length / 3; for (let i = 0; i < a.length; i++) for (const p of [a[i], b[i]]) { m.pos.push(p[0] + at[0], p[1] + at[1], p[2] + at[2]); const n = new T.Vector3(p[0] * 0.3, 0.1, 1).normalize(); m.nor.push(n.x, n.y, n.z); m.col.push(c.r, c.g, c.b); m.chan.push(chan); m.fin.push(0, rough); m.bone.push(0); }
  const M = a.length >> 1, u = Math.max(0, M - 1), turn = (a[u + 1][0] - a[u][0]) * (b[u][1] - a[u][1]) - (a[u + 1][1] - a[u][1]) * (b[u][0] - a[u][0]) > 0; // frente sempre para fora
  for (let i = 0; i < a.length - 1; i++) { const k = s + i * 2; if (turn) m.idx.push(k, k + 3, k + 1, k, k + 2, k + 3); else m.idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
}
export function details(f: Face, at: V3): Mesh {
  const m = empty(), l = lids(f), N = 16, field = headField(f), d = idOf(f);
  const front = (x: number, y: number) => { let z = 0.13; for (let i = 0; i < 70; i++) { const v = field(x, y, z); if (v < 0.0002) break; z -= Math.max(0.0004, v * 0.7); } return z; };
  for (const s of [-1, 1]) {
    const on = (x: number, y: number, out: number): V3 => { const dx = x - EYE.x - d.gap, dy = y - EYE.y; const ball = EYE.z + Math.sqrt(Math.max(0, 0.0170 ** 2 - dx * dx - dy * dy)) + out; return [s * x, y, Math.max(ball, front(x, y) + 0.00025 + Math.max(0, out) * 0.5)]; }, soft = new T.Color(f.skin).multiply(new T.Color(0.62, 0.5, 0.48)).getHex();
    const xs = Array.from({ length: N + 1 }, (_, i) => l.xi + ((l.xo - l.xi) * i) / N);
    // Borda da pálpebra (pele escura), cílios de cima e linha de baixo.
    const edge = (y: (x: number) => number, up: number, w: number) => strip(m, xs.map((x) => on(x, y(x) - up * 0.0004, -0.0022)), xs.map((x) => on(x, y(x) + up * w, 0.0004)), 0x6d3f38, at, -2, 0.35);
    edge(l.up, 1, 0.0011); edge(l.low, -1, 0.0009);
    strip(m, xs.map((x) => on(x, l.up(x) + 0.0014, 0.0004)), xs.map((x, i) => { const t = i / N, p = on(x + 0.0024 * t ** 3, l.up(x) - 0.0004 + 0.0014 * t, 0.0022 + 0.0014 * t); return p; }), 0x070406, at);
strip(m, xs.slice(7, -1).map((x) => on(x, l.low(x) + 0.0001, 0.0005)), xs.slice(7, -1).map((x, i) => on(x + 0.0004, l.low(x) - 0.0006 - 0.0003 * (i / 9), 0.0008)), 0x4a2a24, at);
    // Dobra da pálpebra.
    strip(m, xs.slice(2, -1).map((x) => on(x, l.up(x) + d.fold, 0)), xs.slice(2, -1).map((x) => on(x, l.up(x) + d.fold + 0.0006, 0)), soft, at, -2, 0.6);
    // Sobrancelha: base cheia com pelos finos por cima.
    { const y0 = (t: number) => 0.0165 + f.browY - f.frown * 0.0036 * (1 - t) + 0.0062 * d.arch * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.06)) + d.tail * t * t + (f.sad ?? 0) * 0.006 * (1 - t), x0 = (t: number) => 0.0118 + d.gap + 0.0415 * d.browLen * t, h = (t: number) => (0.0056 - 0.0032 * t) * f.thick * Math.min(1, 0.45 + t * 6) * Math.min(1, 0.1 + (1 - t) * 4), P = (px: number, py: number, up: number): V3 => [s * px, py, front(px, py) + up], T0 = Array.from({ length: 13 }, (_, i) => i / 12);
      strip(m, T0.map((t) => P(x0(t), y0(t) - h(t) * 0.42, 0.0008)), T0.map((t) => P(x0(t) + 0.0006, y0(t) + h(t) * 0.42, 0.0008)), f.brow, at);
      for (let i = 0; i < 26; i++) { const t = i / 26, q = Math.abs((Math.sin(i * 12.9 + 3) * 4375.5) % 1), H = h(t), x = x0(t), y = y0(t) - H * (0.5 - 0.55 * q), lean = 0.0018 + 0.0036 * t, up = H * (0.62 - 0.5 * t); strip(m, [P(x, y, 0.0011), P(x + lean, y + up, 0.0013)], [P(x + 0.0009, y - 0.0001, 0.0011), P(x + lean + 0.0002, y + up, 0.0013)], f.brow, at); } }
  }
  // Sardas: pintas pequenas pousadas na pele.
  if (f.freckles) { const c = new T.Color(f.skin).multiply(new T.Color(0.74, 0.54, 0.42)); for (let i = 0; i < 84; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12543.123) % 1, x = u * 0.05, y = -0.0195 + v * 0.0135 * (1 - Math.abs(u) * 0.3), q = 0.0005 + 0.0006 * Math.abs((u * 7.3) % 1), z = front(Math.abs(x), y) + 0.0002, s = m.pos.length / 3; if (Math.abs(x) > 0.018 && y > -0.012) continue; for (let j = 0; j < 6; j++) { const a = (j / 6) * 6.283, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; m.pos.push(px + at[0], py + at[1], front(Math.abs(px), py) + 0.00025 + at[2]); m.nor.push(x * 8, 0, 1); m.col.push(c.r, c.g, c.b); m.chan.push(-2); m.fin.push(0, 0.55); m.bone.push(0); } for (let j = 1; j < 5; j++) m.idx.push(s, s + j, s + j + 1); void z; } }
  // Trincas do olho artificial dela (lado esquerdo, +X): sulco escuro e um fio de luz no fundo.
  if (f.scar) for (const [k, line] of ([[[0.0335, -0.0125], [0.0315, -0.0205], [0.0345, -0.0285], [0.0322, -0.0375], [0.0345, -0.0455], [0.0328, -0.0525]], [[0.0425, -0.0095], [0.0445, -0.0165], [0.0425, -0.0225], [0.0455, -0.0305]], [[0.0315, -0.0205], [0.0275, -0.0245], [0.0268, -0.0292]], [[0.0498, 0.0035], [0.0545, 0.0055], [0.0562, 0.0105]], [[0.034, 0.0245], [0.0355, 0.0305], [0.0335, 0.0365], [0.0362, 0.0425]]] as [number, number][][]).entries()) {
    const c = new T.CatmullRomCurve3(line.map(([x, y]) => new T.Vector3(x, y, 0)), false, "catmullrom", 0.12), N = line.length * 5, run = (w: number, up: number, col: number, chan: number, to = 1) => { const a: V3[] = [], b: V3[] = []; for (let i = 0; i <= N; i++) { const t = (i / N) * to, p = c.getPoint(t), g = c.getTangent(t), h = w * (1 - 0.8 * (i / N)) * (0.8 + 0.3 * Math.sin(i * 2.3 + k)); for (const [l, q] of [[a, -1], [b, 1]] as const) { const x = p.x - g.y * h * q, y = p.y + g.x * h * q; l.push([x, y, front(x, y) + up]); } } strip(m, a, b, col, at, chan, 0.5); };
    run(0.0011, 0.0003, 0x2a1a1c, -2); run(0.0004, 0.0005, 0x1f9db0, 1, 0.62); }
  return bend(m, f, at);
}
export function ear(at: V3, s: number, skin: number): T.BufferGeometry {
  const c = new Clay([at], true), t = { color: skin }, o = (x: number, y: number, z: number): V3 => [s * x, y, z];
  c.mass(0, o(0.0725, -0.013, -0.006), [0.0055, 0.024, 0.0145], t, { k: 0.006, turn: [0.18, s * 0.35, 0] });
  c.limb(0, [[s * 0.073, -0.012, 0.005, 0.0022], [s * 0.0765, 0.007, 0.002, 0.0026], [s * 0.081, 0.0135, -0.010, 0.0029], [s * 0.083, 0.002, -0.0205, 0.0028], [s * 0.0795, -0.016, -0.0185, 0.0025], [s * 0.075, -0.03, -0.009, 0.004], [s * 0.0725, -0.036, -0.003, 0.0045]], t, { k: 0.004, smooth: 4 });
  c.mass(0, o(0.0795, -0.012, -0.004), [0.0055, 0.0125, 0.0075], t, { k: 0.004, cut: true });
  c.bake(0.0024, 0, 9, 0.02, 0.35); return c.finish();
}

