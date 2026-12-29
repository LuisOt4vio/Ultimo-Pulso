import * as T from "three";
import { Clay, noise, type Bead, type Tone, type V3 } from "./sculpt";

export type Face = {
  skin: number; lips: number; brow: number;
  /** 1 = neutro */
  jaw: number; cheek: number; chin: number; nose: number; lip: number; eye: number; browY: number; thick: number;
  shut?: boolean; open: number; age: number; gaunt: number; freckles?: number; mouth: number; frown: number; sad?: number;
  irisR: number; irisL: number; glowL?: boolean; glowR?: boolean; look?: [number, number];
  scar?: boolean; blood?: boolean;
  /** Traços que fazem cada rosto ser de uma pessoa só. Tudo em metros ou fração; 0 = molde. */
  id?: Partial<Id>;
};
const BLANK = { gap: 0, tilt: 0, peak: 0.86, almond: 0.78, ew: 0, fold: 0.0036, long: 0, mouthY: 0, jawW: 0, cheekW: 0, chinW: 0, chinZ: 0, noseW: 0, noseL: 0, noseZ: 0, hump: 0, up: 0, mouthW: 0, smirk: 0, droop: 0, lipU: 1, lipL: 1, part: 0, ridge: 0, arch: 1, tail: 0, browLen: 1, bags: 0, cleft: 0, jowl: 0, foreZ: 0, hollow: 0 };
export type Id = typeof BLANK;
export const idOf = (f: Face): Id => ({ ...BLANK, ...f.id });
export const EYE = { x: 0.0322, y: 0, z: 0.0645, r: 0.0150 };
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const gauss = (d: number, w: number) => Math.exp(-((d / w) ** 2));

/** Deformação que leva o molde ao rosto da pessoa. Zero em cima dos olhos, para a pálpebra não soltar do globo. */
export function warp(f: Face) {
  const d = idOf(f);
  return (x: number, y: number, z: number): V3 => {
    const ax = Math.abs(x), s = Math.sign(x), mz = ss(0.055, 0.08, z), nose = ss(0.076, 0.092, z), my = y + 0.0655; let X = x, Y = y, Z = z;
    X += x * d.noseW * gauss(x, 0.02) * gauss(y + 0.035, 0.015) * nose;
    const down = ss(0.012, -0.03, y) * ss(-0.058, -0.043, y) * gauss(x, 0.02) * nose; Y -= d.noseL * down; Z += d.noseZ * down * gauss(x, 0.013);
    Z += d.hump * gauss(x, 0.009) * gauss(y + 0.004, 0.011) * nose; Y += d.up * gauss(x, 0.015) * gauss(y + 0.033, 0.011) * ss(0.088, 0.102, z);
    X += x * d.mouthW * gauss(my, 0.015) * gauss(x, 0.03) * mz; Y += d.mouthY * gauss(my, 0.02) * gauss(x, 0.034) * mz;
    Y += (d.smirk * gauss(x - 0.021, 0.009) - d.droop * gauss(ax - 0.021, 0.008)) * gauss(my, 0.012) * mz;
    Y -= d.long * ss(-0.02, -0.09, y); X += x * d.jawW * ss(-0.02, -0.075, y); X += s * d.cheekW * gauss(y + 0.02, 0.028) * ss(0.042, 0.06, ax) * ss(-0.01, 0.035, z);
    X -= s * d.hollow * gauss(y + 0.05, 0.018) * ss(0.028, 0.045, ax) * ss(0.0, 0.035, z);
    X += s * 0.022 * Math.tanh(ax / 0.016) * gauss(ax, 0.036) * d.chinW * ss(-0.074, -0.098, y); Z += d.chinZ * ss(-0.076, -0.092, y) * gauss(x, 0.026) * ss(0.03, 0.06, z) - d.cleft * gauss(x, 0.003) * gauss(y + 0.095, 0.008) * mz;
    Z += d.foreZ * ss(0.03, 0.07, y) * ss(0.03, 0.08, z);
    return [X, Y, Z];
  };
}
/** Aplica a deformação a uma malha já pronta, com as normais corrigidas. */
export function bend(m: Mesh, f: Face, at: V3): Mesh {
  const w = warp(f), e = 0.0004, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < m.pos.length; i += 3) { const x = m.pos[i] - at[0], y = m.pos[i + 1] - at[1], z = m.pos[i + 2] - at[2], p = w(x, y, z), u = w(x + e, y, z), v = w(x, y + e, z), q = w(x, y, z + e);
    a.set(u[0] - p[0], u[1] - p[1], u[2] - p[2]).divideScalar(e); b.set(v[0] - p[0], v[1] - p[1], v[2] - p[2]).divideScalar(e); c.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).divideScalar(e);
    const nx = m.nor[i], ny = m.nor[i + 1], nz = m.nor[i + 2]; n.crossVectors(b, c).multiplyScalar(nx).addScaledVector(new T.Vector3().crossVectors(c, a), ny).addScaledVector(new T.Vector3().crossVectors(a, b), nz).normalize();
    m.pos[i] = p[0] + at[0]; m.pos[i + 1] = p[1] + at[1]; m.pos[i + 2] = p[2] + at[2]; m.nor[i] = n.x; m.nor[i + 1] = n.y; m.nor[i + 2] = n.z; }
  return m;
}
export function lids(f: Face) {
  const d = idOf(f);
  if (f.shut) { // Fechado: a pálpebra de cima desce até a de baixo, em arco para baixo.
    const a = 0.0164 + d.gap, b = 0.0488 + d.gap + d.ew, y = (x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return mix(-0.0030 - d.tilt * 0.45, 0.0018 + d.tilt, t) - 0.0058 * Math.sin(Math.PI * t) ** 0.85; };
    return { xi: a, xo: b, up: y, low: y }; }
  const xi = 0.0164 + d.gap, xo = 0.0488 + d.gap + d.ew, yi = -0.0030 - d.tilt * 0.45, yo = 0.0030 + d.tilt - (f.sad ?? 0) * 0.002, hU = 0.0082 * f.open * f.eye, hL = 0.0064 * Math.min(1, f.open * 1.05) * f.eye;
  const s = (x: number) => (x - xi) / (xo - xi);
  const up = (x: number) => { const t = Math.max(0, Math.min(1, s(x))); return mix(yi, yo, t) + hU * Math.sin(Math.PI * t ** d.peak) ** d.almond - (f.frown > 0 ? f.frown * 0.0022 * (1 - t) : 0); };
  const low = (x: number) => { const t = Math.max(0, Math.min(1, s(x))); return Math.min(up(x), mix(yi, yo, t) - hL * Math.sin(Math.PI * t ** 1.12) ** 0.85); };
  return { xi, xo, up, low };
}
export function headField(f: Face) {
  const c: any = new Clay([[0, 0, 0]], true), t: Tone = { color: 0xffffff }, d = idOf(f);
  const m = (at: V3, size: V3, k = 0.03, o: any = {}) => c.mass(0, at, size, t, { k, ...o });
  const l = (b: Bead[], k = 0.02, o: any = {}) => c.limb(0, b, t, { k, smooth: 3, ...o });
  // Crânio, testa e o volume do rosto.
  m([0, 0.034, -0.014], [0.0735, 0.084, 0.0905], 0.03);
  m([0, 0.034, 0.03], [0.061, 0.055, 0.0555], 0.03);
  m([0, -0.028, 0.026], [0.0545 * f.cheek, 0.062, 0.054], 0.03);
  m([0, -0.06, 0.05], [0.029, 0.036, 0.036], 0.03);
  for (const s of [-1, 1]) {
    // Mandíbula: do lóbulo ao queixo, com canto marcado.
    l([[s * 0.055 * f.jaw, -0.03, -0.002, 0.012], [s * 0.0495 * f.jaw, -0.06, 0.012, 0.0115], [s * 0.0365 * f.jaw, -0.0755, 0.038, 0.0125], [s * 0.0235 * f.jaw, -0.0885 - 0.003 * f.chin, 0.0595, 0.0122], [s * 0.0095, -0.0955 - 0.004 * f.chin, 0.0715, 0.0116]], 0.034);
    // Maçã do rosto e arco.
    m([s * 0.0455 * f.cheek, -0.0235, 0.052], [0.018, 0.0125, 0.017], 0.03, { turn: [0, s * 0.5, s * 0.35] });
    l([[s * 0.05, -0.02, 0.034, 0.0075], [s * 0.0585, -0.014, 0.0, 0.007]], 0.03);
    m([s * 0.0415 * f.jaw, -0.036, 0.016], [0.0205, 0.046, 0.042], 0.035);
    // Osso da sobrancelha.
    l([[s * 0.009, 0.0165 - 0.003 * f.frown, 0.0815 + 0.003 * d.ridge, 0.0065 + 0.0012 * d.ridge], [s * 0.028, 0.0225 - 0.003 * d.ridge, 0.0785 + 0.004 * d.ridge, 0.0072 + 0.0014 * d.ridge], [s * 0.05, 0.0165 - 0.002 * d.ridge, 0.0585 + 0.003 * d.ridge, 0.0062 + 0.001 * d.ridge]], 0.016);
    // Órbita.
    m([s * (0.0305 + d.gap), 0.0005, 0.0975], [0.0215, 0.0135, 0.0195], 0.016, { cut: true });
    // Pálpebras: o globo por baixo da pele.
    m([s * (EYE.x + d.gap), EYE.y, EYE.z], [0.0174, 0.0164, 0.0169], 0.006);
    // Bochecha funda.
    if (f.gaunt) m([s * 0.0595, -0.055, 0.0635], [0.0105 + 0.004 * f.gaunt, 0.024, 0.014], 0.036, { cut: true });
    // Têmpora.
    m([s * 0.083, 0.022, 0.045], [0.0125, 0.024, 0.026], 0.034, { cut: true });
  }
  for (const s of [-1, 1]) m([s * 0.0285 * f.jaw, -0.0475, 0.044], [0.0205 * f.jaw, 0.034, 0.0325 - 0.006 * f.gaunt], 0.03);
  // Entre a mandíbula e o queixo, sem degrau.
  m([0, -0.075, 0.05], [0.0375 * f.jaw, 0.0215, 0.031], 0.034);
  if (d.jowl) for (const s of [-1, 1]) m([s * 0.037, -0.083, 0.046], [0.015, 0.0135 * d.jowl, 0.022], 0.022);
  // Queixo.
  m([0, -0.095 - 0.004 * f.chin, 0.0765], [0.0135, 0.0108, 0.0118], 0.026);
  // Nariz: ponte, dorso, ponta e asas.
  const n = f.nose;
  l([[0, 0.013, 0.0795, 0.0068], [0, -0.006, 0.0848, 0.0062], [0, -0.0205, 0.0935 + 0.004 * n, 0.0062], [0, -0.0305, 0.1005 + 0.0055 * n, 0.0068]], 0.0165);
  for (const s of [-1, 1]) {
    m([s * 0.0082, -0.0355, 0.0935 + 0.002 * n], [0.0048, 0.0050, 0.0076], 0.0065);
    m([s * 0.0052, -0.0412, 0.0982 + 0.003 * n], [0.0025, 0.0030, 0.0042], 0.0024, { cut: true });
    // Sulco ao lado da boca.
    if (f.age) l([[s * 0.0155, -0.038, 0.0935, 0.002], [s * 0.0255, -0.055, 0.0875, 0.0012 + 0.002 * f.age], [s * 0.0285, -0.075, 0.0795, 0.0008 + 0.0016 * f.age]], 0.01 , { cut: true });
  }
  // Boca: volume dos dentes, lábios, sulco do meio e a linha.
  m([0, -0.0635, 0.0735], [0.0265, 0.0195, 0.0195], 0.02);
  const w = 0.0205 * f.mouth, z = 0.0905, shut = d.part ? 0 : 0.0024;
  for (const s of [-1, 1]) {
    l([[0.0, -0.0608, z + 0.0032, 0.0036 * f.lip * d.lipU], [s * 0.0065, -0.0594, z + 0.0032, 0.0042 * f.lip * d.lipU], [s * 0.0145, -0.0618, z - 0.0012, 0.0033 * f.lip * d.lipU], [s * w, -0.0652, z - 0.0085, 0.0018]], 0.0045);
    l([[0.0, -0.0708 + shut - d.part, z + 0.0012, 0.0049 * f.lip * d.lipL], [s * 0.0085, -0.0702 + shut - d.part, z + 0.0004, 0.0048 * f.lip * d.lipL], [s * 0.0165, -0.0678 + shut * 0.6 - d.part * 0.7, z - 0.0042, 0.003 * f.lip * d.lipL], [s * w, -0.0655 - d.part * 0.2, z - 0.0085, 0.0016]], 0.0045);
    l([[0, -0.0655 - d.part * 0.5, z + (d.part ? 0.0076 : 0.0079), d.part ? 0.002 + d.part * 0.35 : 0.0012], [s * 0.012, -0.0651 - d.part * 0.45, z + (d.part ? 0.0046 : 0.005), d.part ? 0.002 + d.part * 0.28 : 0.0012], [s * (w - 0.0005), -0.0657 - 0.0012 * (f.sad ?? 0), z - 0.0035, 0.0012]], 0.0024, { cut: true });
  }
  l([[0, -0.0478, z + 0.0084, 0.0022], [0, -0.0555, z + 0.0082, 0.0026]], 0.006, { cut: true });
  m([0, -0.0835, 0.0985], [0.014, 0.0052, 0.0066], 0.012, { cut: true });
  const list = c.shapes;
  return (x: number, y: number, z: number) => c.field(list, x, y, z) as number;
}

export type Mesh = { pos: number[]; nor: number[]; col: number[]; chan: number[]; fin: number[]; bone: number[]; idx: number[] };
export const empty = (): Mesh => ({ pos: [], nor: [], col: [], chan: [], fin: [], bone: [], idx: [] });
const lin = (hex: number) => new T.Color(hex).toArray() as [number, number, number];

export function carveFace(f: Face, at: V3, bone: number, dense = 1): Mesh {
  const field = headField(f), out = empty(), lid = lids(f), d0 = idOf(f);
  const C: V3 = [0, -0.008, -0.004];
  // Linhas e colunas apertadas onde o olhar pousa: olhos, nariz e boca.
  const warp = (n: number, from: number, to: number, weight: (t: number) => number) => {
    const sum = [0], N = 600; for (let i = 1; i <= N; i++) sum.push(sum[i - 1] + weight(mix(from, to, (i - 0.5) / N)));
    const list: number[] = []; let j = 0;
    for (let i = 0; i <= n; i++) { const want = (i / n) * sum[N]; while (j < N && sum[j + 1] < want) j++; const k = sum[j + 1] > sum[j] ? (want - sum[j]) / (sum[j + 1] - sum[j]) : 0; list.push(mix(from, to, Math.min(1, (j + k) / N))); }
    return list;
  };
  const D = Math.PI / 180;
  const cols = warp(Math.round(140 * dense), -180, 180, (a) => 0.28 + 0.7 * gauss(a, 14) + 1.0 * gauss(a, 46) + 0.9 * gauss(Math.abs(a) - 24, 13)),
    rows = warp(Math.round(150 * dense), -80, 89.9, (e) => 0.42 + 1.9 * gauss(e - 6, 8) + 3.4 * gauss(e + 32, 6.5) + 0.6 * gauss(e + 18, 9));
  const W = cols.length;
  const skin = lin(f.skin), lips = lin(f.lips);
  const inside: boolean[] = [];
  for (const e of rows) for (const a of cols) {
    const d: V3 = [Math.sin(a * D) * Math.cos(e * D), Math.sin(e * D), Math.cos(a * D) * Math.cos(e * D)];
    let t = 0.17;
    for (let i = 0; i < 60; i++) { const v = field(C[0] + d[0] * t, C[1] + d[1] * t, C[2] + d[2] * t); if (v < 0.00012) break; t -= Math.max(0.00025, v * 0.72); if (t < 0.01) break; }
    let x = C[0] + d[0] * t, y = C[1] + d[1] * t, z = C[2] + d[2] * t;
    let hole = false;
    const ax = Math.abs(x);
    if (z > 0.03 && ax > lid.xi - 0.0002 && ax < lid.xo + 0.0002) {
      const u = lid.up(ax), l = lid.low(ax);
      if (u - l > 0.0008) {
        if (Math.abs(y - u) < 0.00085) y = u; else if (Math.abs(y - l) < 0.00085) y = l;
        else if (y < u && y > l) hole = true;
      }
    }
    const eps = 0.0007, g = field(x, y, z);
    let gx = field(x + eps, y, z) - g, gy = field(x, y + eps, z) - g, gz = field(x, y, z + eps) - g; const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L;
    // Sombra de dobra.
    const near = field(x + gx * 0.01, y + gy * 0.01, z + gz * 0.01) / 0.01, wide = field(x + gx * 0.034, y + gy * 0.034, z + gz * 0.034) / 0.034;
    const shade = (0.56 + 0.44 * Math.max(0, Math.min(1, near))) * (0.72 + 0.28 * Math.max(0, Math.min(1, wide)));
    let r = skin[0], gg = skin[1], b = skin[2], rough = 0.5;
    const tint = (k: number, tr: number, tg: number, tb: number) => { r *= mix(1, tr, k); gg *= mix(1, tg, k); b *= mix(1, tb, k); };
    // Sangue sob a pele: maçãs, nariz e queixo; olheira; barba não.
    tint(0.34 * gauss(Math.hypot(ax - 0.042, y + 0.03, z - 0.068), 0.019), 1.06, 0.8, 0.77);
    tint(0.5 * gauss(Math.hypot(ax * 0.8, y + 0.036, (z - 0.1) * 0.6), 0.011), 1.1, 0.74, 0.7);
    if (z > 0.03) {
      const under = gauss(ax - 0.029 - d0.gap, 0.0135) * gauss(y + 0.0115 + 0.002 * d0.bags, 0.0055);
      tint(under * (0.2 + 0.3 * f.gaunt + 0.42 * d0.bags), 0.62, 0.45, 0.55);
      const lidShade = gauss(ax - 0.031 - d0.gap, 0.0155) * gauss(y - 0.0105, 0.0042);
      tint(lidShade * 0.6, 0.62, 0.45, 0.45);
      // Lábios.
      const mw = 0.0210 * f.mouth, q = Math.min(1, ax / mw), ym = -0.0655,
        topY = ym + (0.0092 - 0.0012 * gauss(ax, 0.0028)) * f.lip * d0.lipU * (1 - q ** 2.1), botY = ym - d0.part - 0.0108 * f.lip * d0.lipL * (1 - q ** 2.4) ** 0.8;
      const lipK = ax < mw ? ss(-0.0007, 0.0015, topY - y) * ss(-0.0007, 0.0015, y - botY) * ss(mw, mw - 0.002, ax) : 0;
      if (lipK > 0) { r = mix(r, lips[0], lipK * 0.85); gg = mix(gg, lips[1], lipK * 0.85); b = mix(b, lips[2], lipK * 0.85); rough = mix(rough, 0.36, lipK); }
      if (ax < mw + 0.0005 && Math.abs(y - ym + d0.part * 0.5) < 0.0045 + d0.part) { const c4 = field(x + gx * 0.0032, y + gy * 0.0032, z + gz * 0.0032) / 0.0032, k = (d0.part ? ss(0.6, 0.15, c4) : ss(0.34, 0.02, c4)) * ss(mw + 0.0005, mw - 0.0025, ax); tint(k, 0.16, 0.07, 0.07); rough = mix(rough, 0.8, k); }
      const nostril = gauss(Math.hypot(ax - 0.0052, y + 0.0416), 0.0022) * ss(0.09, 0.095, z); tint(nostril, 0.12, 0.06, 0.06);
      if (f.freckles && f.freckles > 9) { const n = noise(x * 420 + 9, y * 420, z * 90 + 4), k = ss(0.66, 0.78, n) * gauss(y + 0.02, 0.022) * ss(0.055, 0.04, ax * 0.9); tint(k * f.freckles, 0.66, 0.5, 0.42); }
      // Placa do olho artificial: trincas finas em volta do olho esquerdo dela.
      if (f.scar && x > 9) { const cr = (px: number, py: number, qx: number, qy: number) => { const dx = qx - px, dy = qy - py, tt = Math.max(0, Math.min(1, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy))); return gauss(Math.hypot(x - px - dx * tt, y - py - dy * tt), 0.0013); };
        const k = Math.max(cr(0.03, -0.012, 0.027, -0.03), cr(0.027, -0.03, 0.034, -0.045), cr(0.04, -0.009, 0.048, -0.026), cr(0.048, -0.026, 0.044, -0.04), cr(0.046, 0.006, 0.058, 0.012), cr(0.034, -0.045, 0.031, -0.06)); tint(k, 0.2, 0.22, 0.28); }
      if (f.age) { const k = gauss(y - 0.05 - 0.004 * Math.sin(ax * 60), 0.0011) + gauss(y - 0.062, 0.0011) + gauss(Math.hypot(ax - 0.053, y + 0.001) - 0.006, 0.0012) * ss(0.05, 0.054, ax); tint(Math.min(1, k) * f.age * 0.6, 0.6, 0.5, 0.48); }
    }
    const blot = noise(x * 60 + 3, y * 60, z * 60) * 0.6 + noise(x * 190, y * 190 + 8, z * 190) * 0.4;
    const tone = shade * (0.9 + 0.2 * blot);
    inside.push(hole);
    if (hole) z = EYE.z - 0.004;
    out.pos.push(x + at[0], y + at[1], z + at[2]); out.nor.push(gx, gy, gz);
    out.col.push(r * tone, gg * tone, b * tone); out.chan.push(-2); out.fin.push(0, rough + 0.06 * (blot - 0.5)); out.bone.push(bone);
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    if (+inside[a] + +inside[b] + +inside[c] + +inside[d] > 3) continue;
    // A diagonal liga os vértices de cor mais parecida: sem dente de serra no lábio.
    const dif = (p: number, q: number) => Math.abs(out.col[p * 3 + 1] - out.col[q * 3 + 1]) + Math.abs(out.col[p * 3 + 2] - out.col[q * 3 + 2]);
    if (dif(a, d) <= dif(b, c) || +inside[b] + +inside[c]) out.idx.push(a, b, d, a, d, c); else out.idx.push(a, b, c, b, d, c);
  }
  return bend(out, f, at);
}

/** Globo com anéis de cor: pupila, íris com raios, borda escura e esclera. */
/** Para o jogo: marca a íris (2 = olho direito dela, 3 = esquerdo) e guarda o desenho do brilho em `fin`. */
export const TAG = { on: false };
export function eyeball(at: V3, iris: number, bone: number, yaw: number, pitch: number, glow = false): Mesh {
  const out = empty(), N = 32, rings = [0, 9, 11.5, 15.5, 20.5, 26, 29.5, 32, 38, 50, 70, 95], c = lin(iris), D = Math.PI / 180;
  const q = new T.Quaternion().setFromEuler(new T.Euler(-pitch, yaw, 0, "YXZ")), v = new T.Vector3();
  for (const [j, a] of rings.entries()) for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, R = EYE.r * (a < 28 ? 1.0 + 0.02 * Math.cos((a / 28) * Math.PI / 2) : 1);
    v.set(Math.sin(a * D) * Math.cos(t), Math.sin(a * D) * Math.sin(t), Math.cos(a * D)).applyQuaternion(q);
    out.pos.push(at[0] + v.x * R, at[1] + v.y * R, at[2] + v.z * R); out.nor.push(v.x, v.y, v.z);
    let col: number[]; const ray = 0.75 + 0.5 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1);
    if (glow) col = j < 1 ? [0.9, 1, 1] : j < 3 ? c.map((n) => 0.12 + 0.5 * n) : j < 6 ? c.map((n) => n * ray * (j < 4 ? 0.28 : 0.62)) : j < 8 ? c.map((n) => n * 0.1) : [0.3, 0.42, 0.45];
    else col = j < 2 ? [0.003, 0.003, 0.004] : j < 6 ? c.map((n) => n * ray * (j < 4 ? 1.35 : 0.85)) : j < 7 ? c.map((n) => n * 0.18) : [0.62 - 0.0034 * a, 0.56 - 0.0046 * a, 0.53 - 0.0044 * a];
    const up = Math.max(0, v.y); if (!glow) col = col.map((n) => n * (1 - 0.62 * up)); // sombra da pálpebra
    if (TAG.on && j < 7) { const n = c.map((k) => (j < 2 ? 0.004 : k * ray * (j < 4 ? 1.35 : j < 6 ? 0.85 : 0.18)) * (1 - 0.62 * up)); out.col.push(n[0], n[1], n[2]); out.chan.push(at[0] < 0 ? 2 : 3); out.fin.push(j < 1 ? 1 : j < 3 ? 0.62 : j < 6 ? Math.min(0.9, ray * (j < 4 ? 0.28 : 0.62)) : 0.1, 0.07); out.bone.push(bone); continue; }
    out.col.push(col[0], col[1], col[2]); out.chan.push(glow && j < 7 ? 1 : -6); out.fin.push(1, 0.07); out.bone.push(bone);
  }
  const W = N + 1;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, c2 = a + W, d = c2 + 1; out.idx.push(a, c2, d, a, d, b); }
  return out;
}
