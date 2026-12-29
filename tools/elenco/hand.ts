import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
/**
 * Mão ESQUERDA de base, no espaço do punho: dedos para -Z, palma para -Y, polegar em +X.
 * A direita sai do espelho em X. Um osso por falange; a pele dobra sem emenda.
 */
export const DIGITS = [
  // x do nó, z do nó, altura do nó, raio, três falanges, abertura
  [0.0272, -0.0835, 0.0030, 0.0076, 0.0445, 0.0265, 0.0215, -0.085],
  [0.0090, -0.0875, 0.0050, 0.0078, 0.0495, 0.0310, 0.0225, -0.02],
  [-0.0092, -0.0840, 0.0040, 0.0075, 0.0465, 0.0290, 0.0215, 0.05],
  [-0.0258, -0.0765, 0.0005, 0.0065, 0.0365, 0.0210, 0.0190, 0.13],
] as const;
const FAN = [-0.24, -0.06, 0.13, 0.33];
export const THUMB = { base: [0.0215, -0.0075, -0.0235] as V3, len: [0.043, 0.0335, 0.0265], r: 0.0093 };
export type HandLook = { skin: Tone; nail: Tone; glove?: Tone; trim?: Tone; half?: boolean; right?: boolean; fore?: number; fine?: number; brass?: Tone };
export function buildHand(l: HandLook) {
  const m = l.right ? -1 : 1, root = new T.Group(), bones: T.Group[] = [root], origins: V3[] = [[0, 0, 0]];
  const turns: T.Quaternion[] = [new T.Quaternion()];
  const joint = (parent: T.Group, at: V3, rx = 0, ry = 0, rz = 0) => { const g = new T.Group(); g.position.set(...(at as [number, number, number])); parent.add(g); g.rotation.order = "YXZ"; g.rotation.set(rx, m * ry, m * rz); bones.push(g); g.updateWorldMatrix(true, false); turns.push(g.getWorldQuaternion(new T.Quaternion())); let p = new T.Vector3(); g.updateWorldMatrix(true, false); p.setFromMatrixPosition(g.matrixWorld); origins.push([p.x, p.y, p.z]); return bones.length - 1; };
  const fingers = DIGITS.map(([x, z, y, , a, b], n) => { const i = joint(root, [m * x, y, z], 0, FAN[n]), j = joint(bones[i], [0, 0, -a]), k = joint(bones[j], [0, 0, -b]); return [i, j, k]; });
  const t0 = joint(root, [m * THUMB.base[0], THUMB.base[1], THUMB.base[2]], -0.16, -0.86, -0.9), t1 = joint(bones[t0], [0, 0, -THUMB.len[0]], -0.1, 0.1), t2 = joint(bones[t1], [0, 0, -THUMB.len[1]]);
  const clay = new Clay(origins, true), v = new T.Vector3(), e = new T.Euler(), qq = new T.Quaternion();
  // Tudo é dito no espaço do osso; aqui vira para a posição em que ele nasceu.
  const spin = (b: number, p: readonly number[]) => v.set(p[0], p[1], p[2]).applyQuaternion(turns[b]).toArray() as [number, number, number];
  const c = { limb: (b: number, l: Bead[], t: Tone, o?: any) => clay.limb(b, l.map((p) => [...spin(b, p), p[3]] as unknown as Bead), t, o), mass: (b: number, p: V3, s: V3, t: Tone, o: any = {}) => { qq.setFromEuler(e.set(...((o.turn ?? [0, 0, 0]) as [number, number, number]))).premultiply(turns[b]); const u = new T.Euler().setFromQuaternion(qq); return clay.mass(b, spin(b, p), s, t, { ...o, turn: [u.x, u.y, u.z] }); }, solid: (b: number, g: T.BufferGeometry, t: Tone) => clay.solid(b, g.applyQuaternion(turns[b]), t), bake: clay.bake.bind(clay), finish: () => clay.finish() };
  const blush: Tone = { color: new T.Color(l.skin.color).multiply(new T.Color(0.72, 0.42, 0.38)).getHex(), finish: [0, 0.55] };
  const fine = l.fine ?? 1, F = l.fore ?? 0.26;
  const X = (b: Bead[]): Bead[] => b.map(([x, y, z, r]) => [m * x, y, z, r] as Bead), P = ([x, y, z]: V3): V3 => [m * x, y, z];
  // Uma camada: pele, ou a luva por cima (um pouco maior, só até onde ela cobre).
  const layer = (tone: Tone, g: number, from: number, upto: 0 | 1 | 2) => {
    const k = 0.0032;
    c.mass(0, P([0.001, -0.0045, -0.046]), [0.0275 + g, 0.0112 + g, 0.036 + g], tone, { k: 0.018 });
    c.limb(0, X([[-0.001, 0.0005, 0.03, 0.0205 + g], [0, 0.001, 0.0, 0.0188 + g]]), tone, { k: 0.018 });
    if (from > 0.03) { c.limb(0, X([[-0.004, 0.001, 0.02, 0.018 + g], [-0.005, 0.002, 0.09, 0.0255 + g], [-0.006, 0.003, 0.17, 0.034 + g], [-0.004, 0.002, 0.25, 0.037 + g]]), tone, { k: 0.02, smooth: 3 }); c.limb(0, X([[0.007, 0.0, 0.02, 0.0165 + g], [0.009, 0.0, 0.1, 0.022 + g], [0.012, 0.001, 0.18, 0.030 + g]]), tone, { k: 0.02, smooth: 2 }); }
    // Metacarpos em leque, dorso arredondado e as duas almofadas da palma.
    for (const [x, z, y, r] of DIGITS) c.limb(0, X([[x * 0.45, 0.001, -0.004, 0.0135 + g], [x * 0.8, y * 0.7, z * 0.55, 0.0122 + g], [x, y - 0.0005, z + 0.004, r * 1.15 + g]]), tone, { k: 0.013, smooth: 2 });
    c.mass(0, P([0.0215, -0.0105, -0.034]), [0.0135 + g, 0.0118 + g, 0.029 + g], tone, { k: 0.016, turn: [0, m * -0.36, 0] });
    c.mass(0, P([-0.021, -0.0095, -0.034]), [0.0095 + g, 0.0098 + g, 0.029 + g], tone, { k: 0.016 });
    c.mass(0, P([0.002, -0.0065, -0.076]), [0.0285 + g, 0.0088 + g, 0.0105 + g], tone, { k: 0.014 });
    // Pele entre o polegar e o indicador.
    c.limb(0, X([[0.026, -0.004, -0.045, 0.0075 + g], [0.0315, -0.003, -0.064, 0.0062 + g]]), tone, { k: 0.014 });
    DIGITS.forEach(([, , , r, a, b, d], n) => {
      const [i, j, q] = fingers[n];
      c.limb(i, X([[0, 0.0002, 0.004, r * 1.1 + g], [0, 0.0004, -a * 0.32, r * 1.0 + g], [0, 0, -a * 0.66, r * 0.955 + g], ...(upto > 0 ? [[0, 0.0005, -a, r * 1.0 + g] as Bead] : [[0, 0, -a * 0.72, r * 0.98 + g] as Bead])]), tone, { k });
      c.mass(i, P([0, -r * 0.42, -a * 0.42]), [r * 0.8 + g, r * 0.62 + g, a * 0.3], tone, { k: 0.007 });
      if (upto < 1) return;
      c.limb(j, X([[0, 0.0004, 0, r * 0.99 + g], [0, 0, -b * 0.5, r * 0.915 + g], [0, 0.0003, -b, r * 0.89 + g]]), tone, { k: 0.006 });
      c.mass(j, P([0, -r * 0.4, -b * 0.48]), [r * 0.74 + g, r * 0.56 + g, b * 0.32], tone, { k: 0.006 });
      c.limb(q, X([[0, 0.0003, 0, r * 0.88 + g], [0, -0.0004, -d * 0.55, r * 0.845 + g], [0, -0.0008, -d + r * 0.72, r * 0.6 + g]]), tone, { k: 0.006 });
      c.mass(q, P([0, -r * 0.36, -d * 0.52]), [r * 0.72 + g, r * 0.56 + g, d * 0.36], tone, { k: 0.005 });
    });
    const [p, q, d] = THUMB.len, r = THUMB.r;
    c.limb(t0, X([[0, 0, 0.004, r * 1.35 + g], [0, 0, -p * 0.5, r * 1.18 + g], [0, 0.0004, -p, r * 1.1 + g]]), tone, { k: 0.011 });
    if (upto > 0 || l.half) c.limb(t1, X([[0, 0.0004, 0, r * 1.08 + g], [0, 0, -q * 0.45, r * 0.98 + g], ...(upto > 0 ? [[0, 0.0003, -q, r * 0.99 + g] as Bead] : [])]), tone, { k: 0.006 });
    if (upto > 0) { c.limb(t2, X([[0, 0.0003, 0, r * 0.98 + g], [0, -0.0004, -d * 0.5, r * 0.95 + g], [0, -0.001, -d + r * 0.7, r * 0.72 + g]]), tone, { k: 0.006 }); c.mass(t2, P([0, -r * 0.34, -d * 0.45]), [r * 0.82 + g, r * 0.58 + g, d * 0.42], tone, { k: 0.005 }); }
  };
  const crease = (b: number, z: number, r: number, deep: number, back: boolean) => { if (deep < 9) { const u = spin(b, [0, back ? r : -r * 0.8, z]); clay.stain(b, u as unknown as V3, back ? r * 0.8 : r * 0.42, blush, back ? 0.16 : 0.2); return; } const y = back ? 1 : -1; c.limb(b, X([[-r * 0.8, y * r * 0.62, z, 0.0006], [0, y * (r * 1.03 + deep), z + 0.0008, 0.0006], [r * 0.8, y * r * 0.62, z, 0.0006]]), l.skin, { k: 0.0022, cut: true, smooth: 3 }); };
  const wear = l.glove && !l.half;
  if (l.brass) { // Mão mecânica: miolo escuro fino e cascos de latão, um por falange, com pino em cada junta.
    layer({ color: 0x1b1a18, channel: -1, finish: [0.6, 0.5] }, -0.0022, l.fore === 0 ? 0 : 1, 2); c.bake(0.0034, 0.0001, 60, 0.0062, 0.28);
    const B = l.brass, pin: Tone = { color: 0x8d8a82, channel: -1, finish: [0.9, 0.3] }, edge: Tone = { ...B, color: new T.Color(B.color).multiplyScalar(0.62).getHex() };
    const sleeve = (b: number, r0: number, r1: number, z0: number, z1: number, tip = false) => { const pts = [[r0 * 0.8, 0], [r0 * 1.02, 0.02], [r0 * 1.1, 0.1], [r0 * 1.02, 0.16], [(r0 + r1) / 2, 0.5], [r1 * 1.02, 0.84], ...(tip ? [[r1 * 0.94, 0.9], [r1 * 0.6, 0.985], [0.0001, 1]] : [[r1 * 1.1, 0.9], [r1 * 1.02, 0.98], [r1 * 0.8, 1]])].map(([x, y]) => new T.Vector2(x, y * (z0 - z1))); const g = new T.LatheGeometry(pts, 16).rotateX(-Math.PI / 2).translate(0, 0, z0); c.solid(b, g, B); };
    const axle = (b: number, r: number, z = 0) => { c.solid(b, new T.CylinderGeometry(r * 0.62, r * 0.62, r * 2.25, 12).rotateZ(Math.PI / 2).translate(0, 0, z), pin); };
    DIGITS.forEach(([, , , r, a, b, d], n) => { const [i, j, q] = fingers[n]; axle(i, r); sleeve(i, r * 1.12, r * 1.02, -r * 0.75, -a + r * 0.7); axle(j, r * 0.95); sleeve(j, r * 1.02, r * 0.94, -r * 0.7, -b + r * 0.65); axle(q, r * 0.88); sleeve(q, r * 0.94, r * 0.84, -r * 0.6, -d, true); });
    { const [p, q, d] = THUMB.len, r = THUMB.r; sleeve(t0, r * 1.3, r * 1.14, -r * 0.4, -p + r * 0.75); axle(t1, r); sleeve(t1, r * 1.08, r * 0.98, -r * 0.7, -q + r * 0.65); axle(t2, r * 0.92); sleeve(t2, r * 0.98, r * 0.88, -r * 0.6, -d, true); }
    // Dorso e palma em chapas; punho com anéis.
    c.mass(0, P([0.0005, 0.0045, -0.046]), [0.0325, 0.0172, 0.034], B, { k: 0.004 }); for (const [x, z, y] of DIGITS) c.limb(0, X([[x * 0.55, 0.0165, -0.02, 0.0044], [x * 0.92, y + 0.0092, z + 0.013, 0.0056]]), B, { k: 0.004 }); c.limb(0, X([[-0.03, 0.0215, -0.03, 0.0012], [0.03, 0.0215, -0.036, 0.0012]]), edge, { k: 0.0015, cut: true });
    c.mass(0, P([0.019, -0.0095, -0.036]), [0.0145, 0.0138, 0.0275], B, { k: 0.003, turn: [0, m * -0.36, 0] }); c.mass(0, P([-0.018, -0.0095, -0.04]), [0.0125, 0.0122, 0.03], B, { k: 0.003 }); c.mass(0, P([0.002, -0.0085, -0.073]), [0.0285, 0.0098, 0.0105], B, { k: 0.003 }); c.bake(0.0029, 0.0001, 60, 0.0062, 0.35);
    for (const [z, r] of [[0.004, 0.0225], [0.015, 0.0235], [0.026, 0.0245]] as const) { const t = new T.TorusGeometry(r, 0.0036, 8, 28); t.translate(0, 0.0005, z); c.solid(0, t, z === 0.015 ? pin : B); }
  } else if (!wear) {
    layer(l.skin, 0, l.fore === 0 ? 0 : 1, 2);
    // Dobras: duas em cada nó, por cima, e uma por baixo; linhas da palma.
    DIGITS.forEach(([, , , r, a, b], n) => { const [i, j, q] = fingers[n]; void i; crease(j, 0.0021, r, 0, true); crease(j, -0.0021, r, 0, true); crease(j, 0, r, -0.0004, false); crease(q, 0, r * 0.95, 0, true); crease(q, 0, r * 0.93, -0.0004, false); crease(j, a * 1.02, r, 0, false); void b; });
    crease(t2, 0.0012, THUMB.r, 0, true); crease(t2, -0.0016, THUMB.r, 0, true); crease(t2, 0, THUMB.r, 0, false);
    c.limb(0, X([[0.030, -0.0135, -0.064, 0.0009], [0.013, -0.0200, -0.056, 0.0009], [0.0065, -0.0222, -0.034, 0.0009], [0.009, -0.0232, -0.014, 0.0008]]), l.skin, { k: 0.0045, cut: true, smooth: 4 });
    c.limb(0, X([[0.027, -0.0158, -0.071, 0.0009], [0.004, -0.0194, -0.068, 0.0009], [-0.029, -0.0195, -0.054, 0.0009]]), l.skin, { k: 0.0045, cut: true, smooth: 4 });
    // Tendões no dorso.
    for (const [x, z, y] of DIGITS.slice(0, 4)) c.limb(0, X([[x * 0.35, 0.0125, -0.012, 0.0022], [x * 0.75, y + 0.0098, z * 0.62, 0.0021], [x, y + 0.0085, z + 0.004, 0.0024]]), l.skin, { k: 0.007, smooth: 3 });
    c.bake(0.0029 / fine, 0.0001, 60, 0.0062, 0.28);
    // Unhas: chapas curvas encaixadas na ponta, por cima (lado do dorso, +Y).
    const nail = (b: number, r: number, d: number, w: number) => { const g = new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42); g.scale(r * w, r * 0.42, r * 0.82); g.rotateX(-0.09); g.translate(0, r * 0.62, -d + r * 1.1); c.solid(b, g, l.nail); };
    DIGITS.forEach(([, , , r, , , d], n) => nail(fingers[n][2], r * 0.92, d, 0.68)); nail(t2, THUMB.r * 0.94, THUMB.len[2], 0.74);
  }
  if (l.glove) {
    const g = 0.0027; layer(l.glove, g, l.fore === 0 ? 0 : 0.02, l.half ? 0 : 2);
    if (l.half) { // Boca de cada dedo cortada reta e o punho com fecho.
      DIGITS.forEach(([, , , r, a], n) => { c.mass(fingers[n][0], [0, 0, -a * 0.72 - 0.0125], [0.013, 0.013, 0.0125], l.glove!, { k: 0.0012, cut: true }); void r; });
    }
    for (const s of [1, 0, -1]) c.limb(0, X([[s * 0.0095 - 0.001, 0.0172, -0.02, 0.0017], [s * 0.0125, 0.0170, -0.05, 0.0017], [s * 0.017, 0.0156, -0.072, 0.0017]]), l.trim ?? l.glove, { k: 0.0015, smooth: 3 });
    c.bake(0.0032 / fine, 0.00025, 60, 0.0066, 0.28);
    const T0 = l.trim ?? l.glove;
    const band = new T.TorusGeometry(1, 0.13, 6, 30); band.scale(0.0262, 0.0252, 0.05); band.translate(m * 0.0005, 0.0005, 0.013); c.solid(0, band, T0);
    const tab = new T.BoxGeometry(0.017, 0.0035, 0.0125); tab.translate(m * -0.004, 0.0282, 0.013); c.solid(0, tab, { color: 0x4c4f55, channel: -1, finish: [0.7, 0.4] });
    for (const [x, z, y] of DIGITS) { const k = new T.SphereGeometry(1, 10, 7); k.scale(0.0078, 0.0036, 0.0088); k.translate(m * x, y + 0.0112, z + 0.001); c.solid(0, k, T0); }
  }
  const geo = c.finish();
  // Em vez de scale -1: a direita já nasce espelhada nas contas, com as faces certas.
  const curl = (amount: number, index = amount, thumb = amount, spread = 1) => {
    fingers.forEach((f, n) => { const k = Math.min(1, (n ? amount : index) * (1 + (n - 1) * 0.13 * (1 - amount))); bones[f[0]].rotation.set(-k * 1.4 - 0.05, m * DIGITS[n][7] * spread * (1 - k * 0.6), 0); bones[f[1]].rotation.x = -k * 1.72 - 0.1; bones[f[2]].rotation.x = -k * 1.0 - 0.07; });
    bones[t0].rotation.set(-0.1 - 0.8 * thumb, m * (-0.78 + 0.56 * thumb), m * (-0.9 - 0.7 * thumb)); bones[t1].rotation.set(-0.1 - 0.65 * thumb, m * 0.1, 0); bones[t2].rotation.set(-0.1 - 0.54 * thumb, 0, 0);
  };
  return { root, bones, geo, curl, F };
}
export function dress(h: { root: T.Object3D; bones: T.Object3D[]; geo: T.BufferGeometry }, mat: T.Material) {
  const holder = new T.Group(); h.root.updateWorldMatrix(true, true); const mesh = new T.SkinnedMesh(h.geo, mat); mesh.frustumCulled = false; holder.add(mesh); holder.add(h.root); holder.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(h.bones as T.Bone[])); return holder;
}
