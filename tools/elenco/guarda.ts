import * as T from "three";
import { Clay, type Tone, type V3 } from "./sculpt";
import { empty } from "./face"; import { block, mount, panel, ribbon, type Field, type Frame } from "./gear"; import { geometry } from "./main"; import { solid } from "./elenco";
/** Capacete dos seguranças da Aether: ninguém tem rosto. Origem no meio da cabeça. */
export function helmet(mat: T.Material) {
  const c: any = new Clay([[0, 0, 0]], true), shell: Tone = { color: 0x565b61, channel: -1, finish: [0.35, 0.55] }, wool: Tone = { color: 0x1c1d1f, channel: -4, finish: [0, 0.9] }, rub: Tone = { color: 0x1a1b1d, channel: -5, finish: [0, 0.5] }, steel: Tone = { color: 0x8c9095, channel: -1, finish: [0.8, 0.35] };
  c.mass(0, [0, 0.0, 0.0], [0.074, 0.1, 0.088], wool, { k: 0.02 }); c.limb(0, [[0, -0.05, -0.01, 0.062], [0, -0.13, -0.02, 0.058]], wool, { k: 0.02 }); c.bake(0.006, 0.0005, 40, 0.02, 0.5);
  c.mass(0, [0, 0.036, -0.012], [0.096, 0.1, 0.114], shell, { k: 0.02 }); c.mass(0, [0, -0.005, -0.045], [0.09, 0.075, 0.085], shell, { k: 0.03 }); for (const s of [-1, 1]) c.mass(0, [s * 0.082, -0.015, -0.01], [0.022, 0.05, 0.045], shell, { k: 0.015 });
  c.limb(0, [[-0.075, 0.034, 0.055, 0.012], [-0.04, 0.042, 0.098, 0.012], [0, 0.044, 0.108, 0.012], [0.04, 0.042, 0.098, 0.012], [0.075, 0.034, 0.055, 0.012]], shell, { k: 0.012, smooth: 3 }); c.mass(0, [0, -0.045, 0.085], [0.074, 0.076, 0.085], shell, { k: 0.006, cut: true }); c.limb(0, [[0, 0.15, 0.06, 0.004], [0, 0.146, -0.02, 0.004], [0, 0.1, -0.12, 0.004]], shell, { k: 0.004, cut: true, smooth: 4 });
  const l = c.shapes.slice(), sf: Field = (x, y, z) => c.field(l, x, y, z); c.bake(0.0052, 0.0003, 40, 0.02, 0.5);
  // Respirador com dois filtros.
  c.mass(0, [0, -0.062, 0.07], [0.043, 0.036, 0.042], rub, { k: 0.02 }); c.mass(0, [0, -0.032, 0.088], [0.017, 0.022, 0.02], rub, { k: 0.02 }); const rl = c.shapes.slice(), rf: Field = (x, y, z) => c.field(rl, x, y, z); c.bake(0.0045, 0.0002, 40, 0.02, 0.5);
  const m = empty(); for (const s of [-1, 1]) { const g = new T.CylinderGeometry(0.024, 0.026, 0.026, 18).rotateZ(s * -1.25).rotateY(s * -0.5).translate(s * 0.052, -0.074, 0.088); solid(m, g, rub); solid(m, new T.CylinderGeometry(0.019, 0.019, 0.004, 18).translate(0, 0.015, 0).rotateZ(s * -1.25).rotateY(s * -0.5).translate(s * 0.052, -0.074, 0.088), steel); ribbon(m, rf, [[s * 0.03, -0.045, 0.1], [s * 0.042, -0.04, 0.07]], 0.014, 0.003, rub, 0, 8); mount(m, sf, [s * 0.1, 0.0, -0.01], block(0.038, 0.044, 0.01, 0.2), rub, 0, 0); mount(m, sf, [s * 0.1, 0.0, -0.01], new T.CylinderGeometry(0.008, 0.009, 0.006, 10).rotateX(Math.PI / 2), steel, 0, 0.01); }
  solid(m, new T.CylinderGeometry(0.0125, 0.014, 0.012, 16).rotateX(Math.PI / 2).translate(0, -0.066, 0.115), steel);
  // Visor escuro com uma fresta vermelha.
  const v: any = new Clay([[0, 0, 0]], true); v.mass(0, [0, 0.0, 0.0], [0.084, 0.075, 0.1], rub, { k: 0.02 }); const vl = v.shapes.slice(), vf: Frame = { field: (x, y, z) => v.field(vl, x, y, z), at: [0, 0, 0], axis: [0, 1, 0], front: [0, 0, 1] };
  panel(m, vf, { az: () => [-66, 66], h: (a) => [-0.022 - 0.004 * a * a, 0.036], thick: 0.006, lift: 0.004, tone: { color: 0x0b0c0f, channel: -1, finish: [0.6, 0.08] }, bone: 0, n: 22, k: 8, chamfer: 0.3, bevel: 0.08, worn: 2.5 });
  panel(m, vf, { az: () => [-44, 44], h: () => [0.0035, 0.0085], thick: 0.002, lift: 0.0095, tone: { color: 0xff2a1c, channel: 1, finish: [0, 0.3] }, bone: 0, n: 16, k: 2, chamfer: 0.2, bevel: 0.2, worn: 1 });
  const g = new T.Group(); g.add(new T.Mesh(c.finish(), mat), new T.Mesh(geometry([m]), mat)); return g;
}
