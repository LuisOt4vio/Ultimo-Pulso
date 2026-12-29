import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { empty, type Mesh } from "./face";
import { above, block, cloud, either, hit, mount, panel, ribbon, tuck, type Field, type Frame } from "./gear";
const suit0: Tone = { color: 0x383a49, channel: -4, finish: [0, 0.8] }, plate0: Tone = { color: 0x6a6e76, channel: -1, finish: [0.45, 0.5] }, plate20: Tone = { color: 0x565960, channel: -1, finish: [0.45, 0.55] }, web0: Tone = { color: 0x5a4d3b, channel: -4, finish: [0, 0.85] }, dark: Tone = { color: 0x1a1a1f, channel: -5, finish: [0, 0.6] },
  steel: Tone = { color: 0x9a9da2, channel: -1, finish: [0.8, 0.35] }, pink0: Tone = { color: 0xd23a86, channel: -4, finish: [0, 0.45] }, pouch0: Tone = { color: 0x4d4536, channel: -4, finish: [0, 0.85] };
/** Calçado; `s` = +1 é o pé esquerdo. O dedão fica sempre do lado de dentro. */
export function boot(m: Mesh, s: number, color: number, tall: boolean): T.BufferGeometry {
    // Coturno. O dedão fica do lado de dentro: em +X (pé esquerdo) a ponta puxa para -X.
    const bt: any = new Clay([[0, 0, 0]], true), fieldOf = (k: any): Field => { const l = k.shapes.slice(); return (x, y, z) => k.field(l, x, y, z); }, leather: Tone = { color, channel: -5, finish: [0, tall ? 0.5 : 0.32] }, x = s * 0.1, i = -s, B = (b: Bead[], o: any = {}) => bt.limb(0, b, leather, { k: 0.02, smooth: 3, ...o });
    B(tall ? [[x, 0.292, -0.016, 0.052], [x, 0.2, -0.02, 0.0485], [x, 0.12, -0.022, 0.0445], [x, 0.075, -0.024, 0.045]] : [[x, 0.105, -0.022, 0.04], [x, 0.07, -0.024, 0.042]]); B([[x, 0.048, -0.05, 0.038], [x, 0.05, 0.0, 0.037]]);
    B([[x, 0.1, 0.0, 0.036], [x + i * 0.006, 0.068, 0.05, 0.034], [x + i * 0.0135, 0.045, 0.098, 0.031], [x + i * 0.0115, 0.04, 0.142, 0.026]]); B([[x - i * 0.004, 0.05, 0.02, 0.034], [x - i * 0.0155, 0.038, 0.072, 0.03], [x - i * 0.0145, 0.034, 0.112, 0.026]], { k: 0.024 });
    bt.mass(0, [x + i * 0.05, 0.028, 0.012], [0.017, 0.022, 0.036], leather, { k: 0.02, cut: true }); bt.mass(0, [x, -0.028, 0.03], [0.2, 0.04, 0.3], leather, { k: 0.004, cut: true }); const bf = fieldOf(bt); bt.bake(0.0062, 0.0004, 40, 0.02, 0.5); const geo = bt.finish();
    const lx = (z: number) => (z > 0.02 ? x + i * 0.006 * Math.min(1, (z - 0.02) / 0.05) : x); for (let n = tall ? 0 : 6; n < 8; n++) { const y = 0.275 - n * 0.026 - (n > 5 ? (n - 5) * 0.004 : 0), z = n < 6 ? 0.03 : 0.045 + (n - 6) * 0.03; for (const e of [-1, 1]) ribbon(m, bf, [[lx(z) - e * 0.019, y, z + 0.02], [lx(z) + e * 0.019, y - 0.016, z + 0.03]], 0.0042, 0.0026, dark, 0, 6, false, 0.001); }
    // Sola recortada na forma do pé.
    const half: [number, number][] = [[-0.032, -0.088], [0.03, -0.088], [0.0385, -0.06], [0.034, -0.005], [0.0455, 0.045], [0.0455, 0.082], [0.03, 0.125], [0.002, 0.158], [-0.026, 0.168], [-0.043, 0.148], [-0.0475, 0.1], [-0.0355, 0.045], [-0.029, -0.005], [-0.039, -0.06]]; const sh = new T.Shape(new T.CatmullRomCurve3(half.map(([a, b]) => new T.Vector3(x + s * a * 0.95, -b * 0.96, 0)), true, "centripetal").getPoints(52).slice(0, -1).map((p) => new T.Vector2(p.x, p.y))); let g: T.BufferGeometry = new T.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 1, curveSegments: 8 }); g = g.rotateX(-Math.PI / 2).translate(0, 0.0025, 0); const cc = new T.Color(0x1d1b1a), ps = g.attributes.position, st = m.pos.length / 3; g.computeVertexNormals(); for (let n = 0; n < ps.count; n++) { m.pos.push(ps.getX(n), ps.getY(n), ps.getZ(n)); m.nor.push(g.attributes.normal.getX(n), g.attributes.normal.getY(n), g.attributes.normal.getZ(n)); m.col.push(cc.r, cc.g, cc.b); m.chan.push(-5); m.fin.push(0, 0.7); m.bone.push(0); m.idx.push(st + n); }
    return geo;
}
/** Farda da ilustração da memória 04. Esquerda dela = +X. */
export function kaiBody(guard = false) {
  const suit: Tone = guard ? { color: 0x363a3e, channel: -4, finish: [0, 0.85] } : suit0, plate: Tone = guard ? { ...plate0, color: 0x545a60 } : plate0, plate2: Tone = guard ? { ...plate20, color: 0x44494f } : plate20, web: Tone = guard ? { ...web0, color: 0x4a463c } : web0, pink: Tone = guard ? { color: 0x7d1614, channel: -4, finish: [0, 0.45] } : pink0, pouch: Tone = guard ? { ...pouch0, color: 0x303029 } : pouch0;
  const J = { sh: (s: number): V3 => [s * 0.166, 1.366, -0.026], el: (s: number): V3 => [s * 0.243, 1.092, -0.034], wr: (s: number): V3 => [s * 0.285, 0.858, 0.022] };
  const c: any = new Clay([[0, 0, 0]], true), arms: any = [new Clay([[0, 0, 0]], true), new Clay([[0, 0, 0]], true)];
  const L = (k: any, b: Bead[], o: any = {}) => k.limb(0, b, suit, { k: 0.035, smooth: 3, ...o }), M = (k: any, p: V3, s: V3, o: any = {}) => k.mass(0, p, s, suit, { k: 0.05, ...o });
  M(c, [0, 1.245, -0.024], [0.128, 0.17, 0.095]); M(c, [0, 1.085, -0.014], [0.108, 0.13, 0.08]); M(c, [0, 0.95, -0.014], [0.136, 0.1, 0.1]);
  for (const s of [-1, 1]) { M(c, [s * 0.052, 1.262, 0.04], [0.06, 0.062, 0.043]); L(c, [[s * 0.03, 1.402, -0.03, 0.044], [s * 0.1, 1.382, -0.03, 0.046], [s * 0.15, 1.36, -0.028, 0.048]]); L(c, [[s * 0.08, 0.93, -0.01, 0.092], [s * 0.088, 0.78, -0.004, 0.08], [s * 0.092, 0.6, 0.002, 0.064], [s * 0.094, 0.5, 0.004, 0.056], [s * 0.096, 0.4, -0.012, 0.056], [s * 0.098, 0.27, -0.014, 0.046]], { k: 0.026 }); }
  L(c, [[0, 1.46, -0.018, 0.05], [0, 1.4, -0.026, 0.054], [0, 1.36, -0.03, 0.07]], { k: 0.04 });
  // Pano repuxado: na cintura, na virilha e debaixo do braço.
  for (const s of [-1, 1]) for (const [y, x0, z0, d] of [[1.075, 0.115, 0.0, 0.016], [1.045, 0.118, 0.01, -0.012], [1.105, 0.112, -0.02, 0.02]] as const) c.limb(0, [[s * x0, y, z0, 0.004], [s * x0 * 0.8, y + d * 0.5, z0 + 0.06, 0.0055], [s * x0 * 0.35, y + d, z0 + 0.09, 0.003]], suit, { k: 0.012, cut: true, smooth: 4 });
  const A = [-1, 1].map((s, i) => { const k = arms[i], [a, b, w] = [J.sh(s), J.el(s), J.wr(s)], at = (p: V3, q: V3, t: number, r: number, dx = 0, dz = 0): Bead => [p[0] + (q[0] - p[0]) * t + s * dx, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + dz, r];
    L(k, [[a[0] - s * 0.03, a[1] + 0.004, a[2], 0.05], at(a, b, 0.1, 0.0515, 0.004), at(a, b, 0.45, 0.0455, 0, 0.004), at(a, b, 0.85, 0.0385), at(b, w, 0.02, 0.0385, 0, -0.004), at(b, w, 0.28, 0.0415), at(b, w, 0.7, 0.034), at(b, w, 1.0, 0.0285)], { k: 0.02 });
    const l0 = k.shapes.slice(), clean: Field = (x, y, z) => k.field(l0, x, y, z);
    // Dobras em anéis tortos, juntas no cotovelo e soltas no resto.
    for (const [seg, t, r, tilt, w0] of [[0, 0.36, 0.047, 0.012, 0.0045], [0, 0.5, 0.0455, -0.014, 0.004], [0, 0.7, 0.042, 0.016, 0.0045], [0, 0.82, 0.04, -0.01, 0.005], [0, 0.92, 0.039, 0.008, 0.005], [1, 0.02, 0.04, -0.008, 0.005], [1, 0.12, 0.0415, 0.012, 0.0045], [1, 0.5, 0.038, -0.012, 0.0035]] as const) { const p = seg ? at(b, w, t, 0) : at(a, b, t, 0), ph = t * 37, ring: Bead[] = []; for (let n = 0; n <= 6; n++) { const u = ph + (n / 6) * 4.3; ring.push([p[0] + Math.cos(u) * r * 1.03, p[1] + Math.sin(u * 1.0 + 1) * tilt, p[2] + Math.sin(u) * r * 1.03, w0 * (0.5 + 0.5 * Math.sin((n / 6) * Math.PI))]); } k.limb(0, ring, suit, { k: 0.01, cut: true, smooth: 3 }); }
    return { s, k, a, b, w, clean }; });
  const fieldOf = (k: any): Field => { const l = k.shapes.slice(); return (x, y, z) => k.field(l, x, y, z); }, body = fieldOf(c), m = empty();
  const nk: any = new Clay([[0, 0, 0]], true); L(nk, [[0, 1.5, -0.014, 0.05], [0, 1.4, -0.026, 0.056], [0, 1.34, -0.032, 0.066]]); const neck: Frame = { field: fieldOf(nk), at: [0, 0, -0.024], axis: [0, 1, 0], front: [0, 0, 1] };
  const boots: T.BufferGeometry[] = [];
  const trunk: Frame = { field: body, at: [0, 0, -0.015], axis: [0, 1, 0], front: [0, 0, 1] };
  // ---- Colete. Azimute: + é a esquerda dela.
  panel(m, trunk, { az: (b) => [-52 + 6 * b, 52 - 6 * b], h: (a) => [1.168 + 0.018 * a * a, 1.352 - 0.028 * a * a], thick: 0.013, lift: 0.006, tone: plate, bone: 0, n: 22, k: 14, chamfer: 0.34, bevel: 0.07, out: (a, b) => 0.003 * (1 - a * a) * (1 - b * b) });
  // Quilha do peito e respiros: quebram a placa lisa.
  above(either(body, cloud([m], 0.001)), 0.0004); panel(m, trunk, { az: (b) => [-7 - 5 * b, 7 + 5 * b], h: () => [1.185, 1.336], thick: 0.007, lift: 0.021, tone: plate2, bone: 0, n: 6, k: 14, chamfer: 0.3, bevel: 0.1 });
  for (const s of [-1, 1]) for (const [n, y] of [1.2, 1.214, 1.228].entries()) ribbon(m, body, [[s * 0.045, y, 0.1], [s * (0.074 - n * 0.004), y + 0.006, 0.09]], 0.005, 0.0025, dark, 0, 8, false, 0.0215); above();
  for (const s of [-1, 1]) { const f = (x: number, y: number): [number, number] => (s > 0 ? [x, y] : [-y, -x]);
    panel(m, trunk, { az: () => f(2.5, 44), h: () => [1.112, 1.164], thick: 0.01, lift: 0.005, tone: plate2, bone: 0, n: 12, k: 5, chamfer: 0.4, bevel: 0.13 });
    panel(m, trunk, { az: () => f(2.5, 40), h: () => [1.056, 1.107], thick: 0.01, lift: 0.004, tone: plate2, bone: 0, n: 12, k: 5, chamfer: 0.4, bevel: 0.13 });
    panel(m, trunk, { az: () => f(56, 108), h: (a) => [1.075, 1.2 + 0.02 * a * s], thick: 0.009, lift: 0.004, tone: plate2, bone: 0, n: 10, k: 8, chamfer: 0.45, bevel: 0.12 });
    // Gola alta, aberta na frente.
    panel(m, neck, { az: (b) => f(30 - 5 * b, 178), h: (a) => [1.392 + 0.012 * a * s, 1.447 + 0.022 * a * s], thick: 0.007, lift: 0.012, tone: plate2, bone: 0, n: 22, k: 7, chamfer: 0.4, bevel: 0.12, out: (_a, b) => 0.004 * (b + 1) });
    // Costas: duas placas e a espinha.
    panel(m, trunk, { az: () => f(186 - 360 * +(s < 0) + (s < 0 ? 360 : 0), 236), h: () => [1.19, 1.35], thick: 0.011, lift: 0.005, tone: plate, bone: 0, n: 12, k: 12, chamfer: 0.4, bevel: 0.09 });
    panel(m, trunk, { az: () => f(186, 232), h: () => [1.07, 1.175], thick: 0.009, lift: 0.004, tone: plate2, bone: 0, n: 10, k: 8, chamfer: 0.4, bevel: 0.11 });
    above(either(body, cloud([m], 0.0042, (_x, y) => y > 1.16)), 0.0012);
    // Tiras do ombro com fivela, vivo rosa no flanco e nas costelas.
    ribbon(m, body, [[s * 0.08, 1.305, 0.09], [s * 0.094, 1.37, 0.045], [s * 0.101, 1.41, -0.02], [s * 0.094, 1.36, -0.09], [s * 0.075, 1.26, -0.13]], 0.03, 0.0045, web, 0, 34, false, 0.003); above();
    mount(m, body, [s * 0.0885, 1.345, 0.075], block(0.042, 0.026, 0.006, 0.2, 0.007), steel, 0, 0.018);
    mount(m, body, [s * 0.0795, 1.318, 0.085], block(0.036, 0.02, 0.007, 0.25), dark, 0, 0.02);
    ribbon(m, body, [[s * 0.098, 1.33, 0.05], [s * 0.112, 1.25, 0.035], [s * 0.103, 1.17, 0.04], [s * 0.095, 1.09, 0.05], [s * 0.11, 1.0, 0.055]], 0.0045, 0.0025, pink, 0, 30);
    for (const y of [1.138, 1.082]) { ribbon(m, body, [[s * 0.055, y, 0.08], [s * 0.095, y, 0.05], [s * 0.112, y, 0.0], [s * 0.1, y, -0.06]], 0.022, 0.004, web, 0, 20, false, 0.014); mount(m, body, [s * 0.082, y, 0.065], block(0.028, 0.03, 0.006, 0.2, 0.006), steel, 0, 0.018); }
    for (const [x, y] of [[0.1, 1.215], [0.092, 1.31]] as const) mount(m, body, [s * x * 0.93, y, 0.08], new T.CylinderGeometry(0.0055, 0.0065, 0.005, 8).rotateX(Math.PI / 2), steel, 0, 0.019);
  }
  for (const s of [-1, 1]) { const q = (x: number, y: number): [number, number] => (s > 0 ? [x, y] : [-y, -x]);
    const lg: any = new Clay([[0, 0, 0]], true); L(lg, [[s * 0.088, 0.78, -0.004, 0.08], [s * 0.092, 0.6, 0.002, 0.064], [s * 0.094, 0.5, 0.004, 0.056], [s * 0.096, 0.4, -0.012, 0.056], [s * 0.098, 0.27, -0.014, 0.046], [s * 0.1, 0.12, -0.02, 0.04]], { k: 0.026 }); const lf = fieldOf(lg), leg: Frame = { field: lf, at: [s * 0.094, 0, -0.004], axis: [0, 1, 0], front: [0, 0, 1] };
    panel(m, leg, { az: () => [-58, 58], h: (a) => [0.45 + 0.012 * (1 - a * a) * -1, 0.555 + 0.012 * (1 - a * a)], thick: 0.013, lift: 0.005, tone: plate, bone: 0, n: 12, k: 8, chamfer: 0.5, bevel: 0.12, out: (a, b) => 0.008 * (1 - a * a) * (1 - b * b) });
    panel(m, leg, { az: () => [-52, 52], h: () => [0.285, 0.435], thick: 0.01, lift: 0.004, tone: plate2, bone: 0, n: 12, k: 12, chamfer: 0.34, bevel: 0.1 });
    const loop = (h: number, w: number, t: Tone, lift: number) => { const p: V3[] = []; for (let i = 0; i < 14; i++) p.push(hit(leg, (i * 360) / 14, h).p.toArray() as V3); ribbon(m, lf, p, w, 0.004, t, 0, 34, true, lift); };
    loop(0.72, 0.03, web, 0.003); loop(0.655, 0.024, web, 0.003); loop(0.5, 0.02, web, 0.001); loop(0.36, 0.018, web, 0.001);
    mount(m, lf, hit(leg, s * 78, 0.72).p.toArray() as V3, block(0.036, 0.04, 0.007, 0.2, 0.007), steel, 0, 0.006); if (s > 0) mount(m, lf, hit(leg, 104, 0.675).p.toArray() as V3, block(0.066, 0.12, 0.028, 0.14), pouch, 0, 0.004);
    void q;
    boots.push(boot(m, s, guard ? 0x1d1c1c : 0x2b2725, true));
  }
  // Cinto, fivela e bolsos.
  const waist: V3[] = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.sin(a) * 0.13, 1.005, -0.014 + Math.cos(a) * 0.1]; });
  ribbon(m, body, waist, 0.04, 0.006, web, 0, 48, true, 0.006); mount(m, body, [0, 1.005, 0.1], block(0.056, 0.042, 0.011, 0.22), steel, 0, 0.01); mount(m, body, [0, 1.005, 0.1], block(0.03, 0.02, 0.005, 0.3), dark, 0, 0.021);
  for (const [x, z, w, h, s] of [[0.098, 0.065, 0.062, 0.075, 1], [0.14, -0.01, 0.07, 0.09, 1], [0.098, 0.065, 0.062, 0.075, -1], [0.14, -0.01, 0.07, 0.09, -1]] as const) { mount(m, body, [s * x, 0.972, z], block(w, h, 0.036, 0.14), pouch, 0, 0.002); mount(m, body, [s * x, 0.972 + h * 0.27, z], block(w * 1.06, h * 0.44, 0.042, 0.16), pouch, 0, 0.002); mount(m, body, [s * x, 0.972 + h * 0.08, z], block(0.013, 0.018, 0.046, 0.2), dark, 0, 0.002); }
  A.forEach(({ s, a, b, w, clean }) => { const f = clean, dir = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], len = (v: V3) => Math.hypot(...v), up = dir(a, b), fo = dir(b, w), U: Frame = { field: f, at: b, axis: up, front: [0, 0, 1] }, W: Frame = { field: f, at: w, axis: fo, front: [0, 0, 1] }, H = len(up), G = len(fo), side = (x: number, y: number): [number, number] => (s > 0 ? [x, y] : [-y, -x]);
    // Ombreira em duas peças, braçadeira, cotoveleira e proteção do antebraço.
    panel(m, U, { az: (v) => side(18 - 14 * v, 158 + 12 * v), h: (q) => [H * 0.62 - 0.012 * (1 - q * q), H * 1.02], thick: 0.012, lift: 0.009, tone: plate, bone: 0, n: 16, k: 10, chamfer: 0.4, bevel: 0.09, out: (q, v) => 0.012 * (1 - q * q) * (0.6 + 0.4 * v) });
    panel(m, U, { az: () => side(26, 150), h: (q) => [H * 0.5 - 0.01 * (1 - q * q), H * 0.68], thick: 0.009, lift: 0.004, tone: plate2, bone: 0, n: 14, k: 6, chamfer: 0.5, bevel: 0.12 });
    const loop = (fr: Frame, h: number, wd: number, t: Tone, lift: number) => { const pts: V3[] = []; for (let i = 0; i < 12; i++) pts.push(hit(fr, i * 30, h).p.toArray() as V3); ribbon(m, f, pts, wd, 0.004, t, 0, 28, true, lift); };
    loop(U, H * 0.36, 0.026, web, 0.002); mount(m, f, hit(U, s * 70, H * 0.36).p.toArray() as V3, block(0.03, 0.034, 0.007, 0.2, 0.007), steel, 0, 0.005, up);
    panel(m, W, { az: () => side(70, 200), h: () => [G * 0.86, G * 1.12], thick: 0.01, lift: 0.004, tone: plate2, bone: 0, n: 12, k: 8, chamfer: 0.6, bevel: 0.13 });
    panel(m, W, { az: (v) => side(28 - 6 * v, 158 + 6 * v), h: () => [G * 0.12, G * 0.76], thick: 0.01, lift: 0.004, tone: plate, bone: 0, n: 14, k: 12, chamfer: 0.3, bevel: 0.09, out: (q) => 0.004 * (1 - q * q) });
    loop(W, G * 0.3, 0.018, web, 0.002); loop(W, G * 0.62, 0.018, web, 0.002);
    ribbon(m, f, [0.98, 0.8, 0.6, 0.4, 0.2, 0.05].map((t) => hit(U, s * 8, H * t).p.toArray() as V3), 0.004, 0.0022, pink, 0, 20);
  });
  const stop = either((x, y, z) => body(x, y, z) - 0.003, cloud([m], 0.0085, (_x, y) => y > 1.28));
  c.bake(0.0092, 0.0006, 30, 0.03, 0.55); const trunkGeo = c.finish(); const armGeo = arms.map((k: any) => (k.bake(0.0068, 0.0005, 30, 0.03, 0.5), k.finish()));
  return { mesh: m, stop, soft: [trunkGeo, ...armGeo, ...boots] as T.BufferGeometry[], J };
}
