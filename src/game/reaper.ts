import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Crawl } from "./crawl";
import { Frame, GROUND, add, drool, droop, knob, plate, plod, rod, tube, type Beast, type Beat, type Detail, type Rig } from "./beast";
import { CORE, EYE, LED, MAW, RING, black, blade, blue, box, canvas, card, crimson, dark, dead, disc, faded, gold, hoop, hull, iron, likeness, lit, navy, oil, oily, pit, red, rust, sheet, shine, steel, stutter, works, yellow } from "./works";

// Ceifador: a máquina que limpava os túneis do Núcleo. Um torso de aço de mulher,
// com um manto escuro nos ombros, aparafusado em cima de uma aranha: motor com
// escapamentos no tórax, caldeira acesa no abdômen e, na ponta da cauda, uma serra
// que nunca para. O rosto é uma máscara fundida em aço, partida de orelha a orelha.
// No lugar das mãos, duas foices.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   esquerda — pálpebra soldada, foice de aço, escapamento inteiro;
//   direita  — órbita aberta com a câmera, foice enferrujada, escapamento partido.

const face: Tone = { color: 0x7f7f7a, channel: -1, finish: [0.7, 0.36] },
  tarnish: Tone = { color: 0x2f2b28, channel: -1, finish: [0.4, 0.6] },
  hollow: Tone = { color: 0x060506, channel: -1, finish: [0, 0.9] },
  mane: Tone = { color: 0x0b0b0c, channel: -1, finish: [0, 0.34] };
/** Em que ângulo da cabeça cada maço de cabos nasce (0 é a testa) e até onde desce. */
const MESH = [
  [-0.5, 0.4],
  [0.74, 0.34],
  [-1.05, 0.52],
  [1.15, 0.5],
  [-1.7, 0.46],
  [1.75, 0.48],
  [-2.45, 0.24],
  [2.5, 0.22],
] as const;
const SIZE: V3 = [0.88, 1.08, 0.96],
  RISE: V3 = [0, 0.045, 0],
  p = (x: number, y: number, z: number): V3 => [x * SIZE[0], y * SIZE[1] + RISE[1], z * SIZE[2]];
/** Onde o cabelo larga a cabeça e passa a cair solto. */
const strand = (a: number, y: number): V3 => p(Math.sin(a) * 0.107, y, Math.cos(a) * (Math.cos(a) < 0 ? 0.162 : 0.137) - 0.02);
/** Quanto cada elo da cauda dobra para trazer a serra por cima do ombro. */
const STRIKE = [0.12, 0.06, 0.06, 0.06],
  ASIDE = [0.6, 0.2, -0.3, -0.5];
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, 0.0093, 0.0115];
/** O rasgo da boca: `a` é o ângulo em volta do rosto. */
const grin = (a: number, y: number, out = 0): V3 => [Math.sin(a) * (0.079 + out), y + 0.034 * (a / 1.25) ** 2, 0.024 + Math.cos(a) * (0.092 + out)];

export function reaper(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.44, 0.5];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, -0.12, 0.2, true),
    NECK = f.joint(CHEST, 0, 0.27, 0.32, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    SAC = f.adopt(rig.tail, BODY, 0, -0.16, -0.3, true),
    TAIL = ([[0, 0.0, -1.06], [0, 0.42, -1.24], [0, 0.84, -1.12], [0, 1.08, -0.74]] as const).reduce<number[]>((ids, [x, y, z]) => [...ids, f.joint(ids.at(-1) ?? SAC, x, y, z)], []),
    SAW = f.joint(TAIL[3], 0, 1.06, -0.36);
  const sides = [-1, 1] as const;
  // ── Seis patas ──────────────────────────────────────────────────────────
  type Leg = { s: number; n: number; up: number; low: number; foot: number; hip: V3; knee: V3; toe: V3 };
  const legs = sides.flatMap((s) =>
    ([[0.07, 0.62, 0.74, 0.86], [-0.07, 0.76, 1.0, 0.04], [-0.22, 0.64, 0.82, -0.82]] as const).map(([hz, kx, tx, tz], n): Leg => {
      const hip: V3 = [s * 0.15, -0.24, hz],
        knee: V3 = [s * kx, 0.2 - 0.04 * n, hz + (tz - hz) * (n ? 0.4 : 0.24)],
        toe: V3 = [s * tx, GROUND + 0.004, tz],
        up = f.joint(BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...toe);
      return { s, n, up, low, foot, hip, knee, toe };
    }),
  );
  // ── Braços de louva-a-deus com as foices ────────────────────────────────
  const arms = sides.map((s) => {
    const shoulder: V3 = [s * 0.25, 0.18, 0.3],
      elbow: V3 = [s * 0.46, -0.15, 0.43],
      wrist: V3 = [s * 0.4, 0.06, 0.68],
      up = f.joint(CHEST, ...shoulder),
      low = f.joint(up, ...elbow),
      fist = f.joint(low, ...wrist);
    return { s, up, low, fist, shoulder, elbow, wrist, hold: add(wrist, [-s * 0.02, 0.056, 0.112]) };
  });
  const ropes = ([[-0.08, 0.1, 0.24, 0.018, red], [0.06, 0.02, 0.32, 0.015, black], [0.0, -0.12, 0.22, 0.013, gold]] as const).map(([x, z, fall, r, tone], i) => {
    const y = -0.36,
      a = f.hang(BODY, [x, y, z], [0.12, 0.07, 0.11], 1.2 + i * 0.25, i * 1.8, 0.3),
      b = f.hang(a, [x * 1.1, y - fall, z + 0.02], [0.2, 0.1, 0.17], 1.35 + i * 0.25, i * 1.8 - 0.9, 0.4);
    return { a, b, fall, r, tone };
  });
  const cape = [-0.19, -0.065, 0.065, 0.19].map((x, i) => f.hang(CHEST, [x, 0.25, 0.17 + Math.abs(x) * 0.25], [0.1, 0.05, 0.05], 1 + i * 0.13, i * 1.6, 0.35, 0.06)),
    badges = ([[0.24, -0.22, -0.56], [-0.2, -0.28, -0.74], [0.1, -0.35, -0.86]] as const).map(([x, y, z], i) => f.hang(SAC, [x, y, z], [0.16, 0.2, 0.16], 1.7 + i * 0.25, i * 2.1, 0.45)),
    LOCKS = MESH.map(([a], i) => f.hang(HEAD, add(H, strand(a, 0.07)), [0.05, 0.03, 0.05], 1.1 + 0.08 * i, i * 1.3, Math.cos(a) > 0.2 ? 0.04 : 0.12, Math.cos(a) > 0.2 ? 0.02 : 0.05));
  const wet = drool(
    f,
    HEAD,
    JAW,
    [],
    ([[-0.45, 0.26], [0.05, 0.42], [0.4, 0.3]] as const).map(([a, length]) => ({ at: add(H, grin(a, -0.112, 0.004)), out: [Math.sin(a), 0, Math.cos(a)] as V3, length })),
    { slime: oil, blood: oil },
    0.34,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from, true),
      w = works(c, detail, 0x5e1d),
      { n, rnd, put, fang, bolt, cable, scratch, sparks, stitches, gash, rag, tooth } = w,
      round = n(6, 9, 13);
    engine();
    torso();
    shawl();
    neck();
    mask();
    mandible();
    hair();
    boiler();
    legwork();
    sickles();
    tail();
    drapes();
    wet.carve(c);
    return c.finish();

    /** Tórax: bloco do motor, seis cilindros aletados e os escapamentos. */
    function engine() {
      put(BODY, hull([[-0.34, -0.19, 0.09, 0.07], [-0.24, -0.2, 0.14, 0.1], [0.1, -0.21, 0.145, 0.11], [0.24, -0.2, 0.11, 0.085], [0.3, -0.2, 0.06, 0.05]]), iron);
      put(BODY, hull([[-0.26, -0.33, 0.07, 0.04], [0.16, -0.33, 0.085, 0.045]]), dark);
      for (let i = 0; i < 5; i++) put(BODY, box(0.21, 0.012, 0.03, [0, -0.365, -0.2 + i * 0.08]), rust);
      for (const s of sides) {
        for (let i = 0; i < 3; i++) {
          const z = 0.12 - i * 0.14,
            a: V3 = [s * 0.07, -0.13, z],
            b: V3 = [s * 0.17, 0.0, z - 0.015],
            at = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
            q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());
          put(BODY, rod(at(0), at(1), 0.04, 0.038, n(8, 12, 16)), dark);
          for (let k = 0; k < n(3, 4, 5); k++) put(BODY, new T.TorusGeometry(0.043, 0.0068, 4, n(8, 12, 18)).applyQuaternion(q).translate(...(at((k + 0.7) / n(3.4, 4.4, 5.4)) as [number, number, number])), i === 1 ? rust : steel);
          put(BODY, rod(at(1), at(1.14), 0.029, 0.022, n(6, 9, 12)), steel);
          // Coletor: cada cilindro sopra no cano do seu lado.
          put(BODY, tube([at(0.75), [s * 0.215, 0.0, z - 0.03], [s * 0.205, 0.02, z - 0.09]], 0.0145, n(5, 7, 9), n(5, 8, 12)), rust);
        }
        const broken = s > 0,
          pipe: V3[] = broken ? [[0.205, 0.0, 0.1], [0.21, 0.02, -0.12], [0.2, 0.08, -0.29], [0.215, 0.21, -0.34]] : [[-0.205, 0.0, 0.1], [-0.21, 0.02, -0.12], [-0.2, 0.09, -0.29], [-0.215, 0.27, -0.36], [-0.235, 0.46, -0.41]];
        put(BODY, tube(pipe, 0.03, n(7, 10, 14), n(9, 14, 20)), rust);
        const end = pipe[pipe.length - 1],
          mouth = w.turned(end, [-Math.PI / 2 + 0.24, 0, 0]);
        mouth.put(BODY, hoop(0.0315, 0.0075, [0, 0, 0], n(9, 14, 20)), broken ? rust : iron);
        mouth.put(BODY, disc(0.026, 0.004, [0, 0, 0.0], n(9, 14, 20)), lit(0xff4a16, CORE));
        if (broken) scratch(BODY, [add(end, [0.03, 0.0, 0.01]), add(end, [0.05, 0.035, 0.02]), add(end, [0.04, 0.05, 0.03])], 0.006, rust);
        else for (let k = 0; k < 3; k++) put(BODY, hoop(0.033, 0.005, [0, 0, 0], n(9, 14, 20)).rotateX(-1.15).translate(-0.205 - 0.012 * k, 0.17 + 0.09 * k, -0.325 - 0.024 * k), dark);
        // Cubo de cada pata.
        for (const { hip, s: own } of legs) if (own === s) w.turned(add(hip, [-s * 0.012, 0, 0]), [0, (s * Math.PI) / 2, 0]).drum(BODY, 0.054, 0.06, { many: n(0, 4, 5) });
      }
      for (const [points, r, tone] of [
        [[[-0.06, -0.09, 0.2], [-0.02, -0.03, 0.05], [0.04, -0.03, -0.1], [0.03, -0.08, -0.3]], 0.0135, red],
        [[[0.05, -0.09, 0.2], [0.03, -0.045, 0.08], [-0.03, -0.04, -0.12], [-0.05, -0.09, -0.32]], 0.011, black],
        [[[-0.1, -0.2, 0.22], [-0.17, -0.3, 0.1], [-0.13, -0.36, -0.08], [-0.05, -0.3, -0.3]], 0.0095, blue],
      ] as const) cable(BODY, points as unknown as V3[], r, tone);
      w.turned([0, -0.22, 0.29], [0.15, 0, 0]).drum(BODY, 0.05, 0.04, { many: n(0, 5, 6) });
    }

    /** Torso fino: costelas de vergalhão em volta de um cilindro cheio de luzes. */
    function torso() {
      w.bellows(CHEST, [[0, -0.05, 0.262], [0, -0.14, 0.225], [0, -0.23, 0.17]], 0.062, 6, black, 0.075);
      w.turned([0, -0.115, 0.17], [-Math.PI / 2, 0, 0]).gear(CHEST, [0, 0, -0.115], 0.115, 18, 0.02, rust, 4);
      for (const s of sides) w.piston(CHEST, [s * 0.075, -0.03, 0.275], [s * 0.085, -0.225, 0.19], 0.0125, s < 0 ? 0.55 : 0.4);
      put(CHEST, rod([0, -0.06, 0.26], [0, 0.18, 0.27], 0.066, 0.075, n(9, 14, 20)), dark);
      for (let i = 0; i < 3; i++) w.tray(CHEST, [0, -0.02 + i * 0.045, 0.318], 0.09, 0.03, 0.04, i, n(2, 3, 4));
      for (let i = 0; i < 6; i++) {
        const y = 0.13 - i * 0.043,
          k = Math.sqrt(1 - ((y - 0.03) / 0.24) ** 2);
        for (const s of sides) {
          // Uma das costelas da direita foi arrancada pela metade.
          const cut = s > 0 && i === 3,
            line = (cut ? [2.9, 2.2, 1.5] : [2.9, 2.2, 1.5, 0.9, 0.36]).map((a): V3 => [s * Math.sin(a) * 0.148 * k, y - 0.018 * Math.cos(a) - 0.004, 0.275 + Math.cos(a) * 0.115 * k]);
          put(CHEST, tube(line, 0.0088, n(4, 6, 8), n(6, 10, 15)), i % 3 === 1 ? rust : steel);
          if (cut) scratch(CHEST, [line[2], add(line[2], [0.012, -0.03, 0.02]), add(line[2], [0.004, -0.055, 0.026])], 0.0036, crimson);
        }
      }
      // Esterno com o número, e as clavículas.
      put(CHEST, sheet([[-0.052, 0.062], [0.052, 0.062], [0.045, -0.02], [0.018, -0.13], [-0.018, -0.13], [-0.045, -0.02]], 0.018, [0, 0.105, 0.389], [0.05, 0, 0], 0.005), iron);
      put(CHEST, box(0.078, 0.062, 0.006, [0, 0.128, 0.401], [0.05, 0, 0]), pit);
      w.turned([0, 0.128, 0.406], [0.05, 0, 0]).stencil(CHEST, [0, 0, 0], "06", 0.047, yellow, 0.005);
      for (const s of sides) {
        put(CHEST, rod([s * 0.04, 0.17, 0.37], [s * 0.24, 0.2, 0.31], 0.0165, 0.0165, round), steel);
        put(CHEST, rod([s * 0.02, 0.19, 0.2], [s * 0.24, 0.19, 0.28], 0.0165, 0.0165, round), iron);
        bolt(CHEST, [s * 0.04, 0.152, 0.394], 0.0068);
      }
      cable(CHEST, [[0.05, 0.14, 0.33], [0.1, 0.05, 0.37], [0.07, -0.08, 0.33], [0.04, -0.2, 0.25]], 0.0095, red);
      cable(CHEST, [[-0.05, 0.12, 0.33], [-0.09, 0.0, 0.36], [-0.05, -0.12, 0.31], [-0.06, -0.22, 0.24]], 0.0075, gold);
      sparks(CHEST, [0.14, 0.01, 0.3], 0.06, [1, 0, 0.5]);
    }

    /** Manto escuro: gola alta atrás da cabeça e farrapos nos ombros. */
    function shawl() {
      c.limb(CHEST, [[-0.27, 0.185, 0.3, 0.05], [-0.16, 0.235, 0.235, 0.058], [0, 0.25, 0.2, 0.06], [0.16, 0.235, 0.235, 0.056], [0.265, 0.185, 0.3, 0.046]], navy, { k: 0.04, smooth: 3 });
      c.limb(CHEST, [[-0.17, 0.25, 0.32, 0.026], [-0.135, 0.33, 0.25, 0.03], [0, 0.385, 0.19, 0.032], [0.135, 0.32, 0.25, 0.028], [0.16, 0.24, 0.32, 0.022]], oily, { k: 0.05, smooth: 3 });
      c.mass(CHEST, [0, 0.13, 0.185], [0.17, 0.13, 0.045], navy, { k: 0.05 });
      for (let i = 0; i < 4; i++) c.limb(CHEST, [[-0.19 + i * 0.125, 0.29, 0.2 + 0.03 * Math.abs(i - 1.5), 0.012], [-0.2 + i * 0.13, 0.17, 0.155 + 0.03 * Math.abs(i - 1.5), 0.017], [-0.17 + i * 0.115, 0.03, 0.15, 0.009]], i % 2 ? oily : navy, { k: 0.03, smooth: 2 });
      c.stain(CHEST, [-0.22, 0.2, 0.31], 0.07, faded, 0.6);
      c.stain(CHEST, [0.1, 0.2, 0.18], 0.11, oily, 0.85);
      c.bake(n(0.027, 0.0185, 0.013), 0.0018, 30, 0.026);
      for (let i = 0; i < n(5, 7, 8); i++) {
        const s = i % 2 ? 1 : -1,
          k = Math.floor(i / 2);
        rag(CHEST, [s * (0.27 - k * 0.05), 0.175 + 0.012 * k, 0.325 - 0.012 * k], 0.036, 0.09 + 0.06 * rnd(), 2, k % 2 ? oily : navy, [-0.1, s * 0.5, s * 0.1]);
      }
      stitches(CHEST, [[-0.24, 0.225, 0.335], [-0.2, 0.25, 0.3], [-0.15, 0.275, 0.28]], n(3, 5, 6), 0.013, 0.008);
      gash(CHEST, [0.21, 0.225, 0.318], 0.026, [-0.7, 0.3, 0.3]);
    }

    function neck() {
      w.bellows(NECK, [[0, 0.2, 0.275], [0, 0.31, 0.35], [0, 0.41, 0.44]], 0.041, n(5, 7, 8), black, 0.035);
      for (const s of sides) w.piston(NECK, [s * 0.05, 0.21, 0.32], [s * 0.04, 0.4, 0.46], 0.0075, 0.5);
      cable(NECK, [[0.02, 0.2, 0.34], [0.05, 0.3, 0.41], [0.02, 0.39, 0.47]], 0.0068, crimson);
      cable(NECK, [[-0.03, 0.22, 0.24], [-0.05, 0.34, 0.3], [-0.03, 0.45, 0.38]], 0.008, gold);
    }

    /** Rosto fundido em aço: uma pálpebra soldada, a outra órbita aberta. */
    function mask() {
      const { q } = likeness(c, HEAD, RISE, SIZE, face);
      // Fechado: pálpebra lisa com o cordão de solda.
      c.mass(HEAD, p(-0.043, -0.001, 0.108), q(0.024, 0.017, 0.019), face, { k: 0.012 });
      const weld = [0, 0.33, 0.66, 1].map((u) => c.touch(HEAD, p(-0.021 - 0.045 * u, -0.007 - 0.009 * Math.sin(u * Math.PI), 0.25), p(-0.021 - 0.045 * u, -0.007, 0.02))),
        tears = ([[-0.05, 0.06], [-0.036, 0.034], [0.03, 0.05], [0.05, 0.062]] as const).map(([x, l]) => [0, 0.5, 1].map((u) => add(c.touch(HEAD, p(x, -0.022 - l * u, 0.25), p(x * 0.5, -0.022 - l * u, 0.02)), [0, 0, 0.0008]))),
        cracks = [
          [[0.045, 0.03], [0.04, 0.06], [0.052, 0.085], [0.036, 0.11], [0.042, 0.14]],
          [[0.052, 0.085], [0.07, 0.1]],
          [[-0.03, 0.15], [-0.02, 0.12], [-0.032, 0.095]],
        ].map((line) => line.map(([x, y]) => add(c.touch(HEAD, p(x, y, 0.25), p(x * 0.5, y, 0.02)), [0, 0, 0.0006])));
      c.mass(HEAD, p(0.043, -0.001, 0.125), q(0.025, 0.0205, 0.034), hollow, { k: 0.004, cut: true, turn: [0, 0.2, -0.12] });
      // Tudo abaixo do rasgo é da mandíbula.
      c.mass(HEAD, [0, -0.152, 0.04], [0.24, 0.1, 0.24], hollow, { k: 0.003, cut: true });
      c.mass(HEAD, [0, -0.058, 0.03], [0.068, 0.034, 0.058], hollow, { k: 0.004, cut: true });
      c.mass(HEAD, p(0, 0.03, -0.08), q(0.1, 0.12, 0.08), tarnish, { k: 0.02 });
      for (const [x, y, z, r, tone, k] of [[0.043, 0.0, 0.11, 0.032, tarnish, 0.95], [-0.045, -0.004, 0.115, 0.018, tarnish, 0.7], [0, 0.16, 0.05, 0.06, tarnish, 0.8], [0.08, -0.03, 0.05, 0.04, rust, 0.8], [-0.07, 0.07, 0.07, 0.03, rust, 0.6], [0.0, -0.05, 0.14, 0.016, tarnish, 0.5]] as const) c.stain(HEAD, p(x, y, z), r, tone, k);
      c.bake(n(0.0092, 0.0066, 0.005), 0.0003, 60, 0.01);
      put(HEAD, tube(weld, 0.0026, n(4, 5, 6), n(5, 9, 14)), tarnish);
      if (detail) weld.slice(0, -1).forEach((at, i) => scratch(HEAD, [add(at, [-0.004, 0.007, 0.0]), add(weld[i + 1], [0.004, -0.007, 0.001])], 0.0016, steel));
      for (const line of tears) put(HEAD, tube(line, 0.0023, n(3, 4, 5), n(4, 6, 8)), oil);
      for (const line of cracks) scratch(HEAD, line, 0.0014, hollow);
      w.lens(HEAD, p(0.043, -0.001, 0.098), 0.0205, true, 0);
      for (const [x, y] of [[-0.075, 0.09], [0.078, 0.06], [-0.082, 0.03]] as const) w.turned(c.touch(HEAD, p(x, y, 0.2), p(x * 0.4, y, 0)), [0, Math.sign(x) * 0.8, 0]).bolt(HEAD, [0, 0, 0], 0.0065);
      // Rasgo de orelha a orelha.
      const span = 1.3;
      cable(HEAD, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => grin(u * span, -0.048)), 0.0072, tarnish);
      const many = n(13, 17, 21);
      for (let i = 0; i < many; i++) {
        const a = ((i / (many - 1)) * 2 - 1) * span,
          l = 0.03 + 0.016 * Math.abs(Math.sin(i * 2.7)) - 0.012 * (a / span) ** 2;
        tooth(HEAD, grin(a, -0.048), add(grin(a, -0.048 - l, 0.003), [0, 0, 0]), 0.0064);
      }
      put(HEAD, box(0.09, 0.09, 0.012, [0, -0.07, 0.0]), pit);
      put(HEAD, disc(0.028, 0.006, [0, -0.077, 0.012], n(9, 14, 20)), lit(0xff2410, MAW));
      put(HEAD, hoop(0.034, 0.005, [0, -0.077, 0.014], n(9, 14, 20)), iron);
    }

    function mandible() {
      const j = (at: V3): V3 => [at[0] - HINGE[0], at[1] - HINGE[1], at[2] - HINGE[2]],
        bead = (a: number, y: number, out: number, r: number) => [...j(grin(a, y, out)), r] as unknown as Bead;
      c.limb(JAW, [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35].map((a) => bead(a, -0.108 + 0.01 * Math.cos(a), -0.004, 0.0135)), face, { k: 0.018, smooth: 3 });
      c.limb(JAW, [bead(-0.5, -0.137, -0.008, 0.014), bead(0, -0.146, 0.0, 0.018), bead(0.5, -0.137, -0.008, 0.014)], face, { k: 0.026, smooth: 3 });
      for (const s of sides) c.limb(JAW, [bead(s * 1.3, -0.104, -0.004, 0.0125), [...j([s * 0.08, -0.03, 0.03]), 0.0115] as unknown as Bead, [...j([s * 0.078, 0.008, 0.012]), 0.013] as unknown as Bead], face, { k: 0.016, smooth: 3 });
      c.stain(JAW, j([0.03, -0.12, 0.11]), 0.022, tarnish, 0.8);
      c.stain(JAW, j([-0.06, -0.1, 0.06]), 0.026, rust, 0.8);
      c.bake(n(0.0088, 0.0066, 0.005), 0.0003, 60, 0.01);
      put(JAW, box(0.09, 0.012, 0.075, j([0, -0.112, 0.055])), dark);
      for (const s of sides) {
        w.turned(j([s * 0.09, 0.0093, 0.0115]), [0, (s * Math.PI) / 2, 0]).bolt(JAW, [0, 0, 0], 0.014);
        w.piston(JAW, j([s * 0.089, -0.012, 0.024]), j(grin(s * 0.95, -0.11, 0.006)), 0.0052, 0.5);
      }
      const many = n(12, 16, 20);
      for (let i = 0; i < many; i++) {
        const a = (((i + 0.5) / many) * 2 - 1) * 1.24,
          l = 0.03 + 0.014 * Math.abs(Math.sin(i * 2.3)) - 0.01 * (a / 1.24) ** 2;
        tooth(JAW, j(grin(a, -0.098, -0.001)), j(grin(a, -0.098 + l, 0.001)), 0.006);
      }
    }

    /** Cabos no lugar do cabelo: correm rentes à cabeça e caem sobre o rosto. */
    function hair() {
      const many = n(14, 20, 28);
      put(HEAD, knob(p(0, 0.07, -0.03), 0.086, 0.104, 0.118, n(10, 16, 22)), mane);
      for (let i = 0; i < many; i++) {
        const a = -3.05 + (i / (many - 1)) * 6.1;
                const o = strand(a, 0),
          top: V3 = p(0.012 * Math.sign(a), 0.186, -0.01 + 0.35 * (o[2] + 0.02)),
          // Na testa os cabos param no meio: é por ali que se vê o rosto.
          short = Math.abs(a) < 0.3;
        cable(HEAD, [top, [o[0] * 0.62, p(0, 0.168, 0)[1], o[2] * 0.72], [o[0] * 0.95, p(0, 0.12, 0)[1], o[2] * 0.94], ...(short ? [] : [strand(a, 0.055)])], n(0.0125, 0.0095, 0.0075) * (0.8 + 0.4 * rnd()), i % 9 === 4 ? crimson : mane);
      }
      MESH.forEach(([a, l], k) => {
        const o = strand(a, 0.07),
          front = Math.cos(a) > 0.2,
          own = n(3, 4, 6);
        for (let i = 0; i < own; i++) {
          const b = a + (i / (own - 1) - 0.5) * 0.52,
            q = strand(b, 0.1),
            e = l * (0.66 + 0.42 * rnd()),
            x = q[0] - o[0],
            z = q[2] - o[2],
            bend = (rnd() - 0.5) * 0.05,
            r = n(0.0075, 0.006, 0.005) * (0.75 + 0.5 * rnd()),
            end: V3 = [x * 0.4 - bend * 0.5, -e, z * 0.4 + (front ? 0.004 : -0.02)];
          cable(LOCKS[k], [[x, 0.034, z], [x + Math.sin(b) * 0.008, -0.06, z + (front ? 0.014 : -0.004)], [x * 0.8 + bend, -e * 0.55, z * 0.8 + (front ? 0.014 : -0.012)], end], r, i === 1 && k % 3 === 0 ? crimson : mane);
          if (i % 3 === 0) w.frayed(LOCKS[k], end, r * 0.9, i === 3);
        }
      });
    }

    /** Abdômen: caldeira rebitada, com guelras de fogo e a porta da fornalha. */
    function boiler() {
      const at: V3 = [0, -0.08, -0.72],
        size: V3 = [0.31, 0.29, 0.38],
        // Ponto da casca: `u` do focinho (0) à traseira (π), `a` em volta.
        on = (u: number, a: number, lift = 0): V3 => [at[0] + Math.cos(a) * Math.sin(u) * (size[0] + lift), at[1] + Math.sin(a) * Math.sin(u) * (size[1] + lift), at[2] + Math.cos(u) * (size[2] + lift)];
      w.bellows(SAC, [[0, -0.17, -0.28], [0, -0.14, -0.36], [0, -0.11, -0.45]], 0.1, 4, black, 0.13);
      put(SAC, new T.SphereGeometry(1, n(16, 26, 38), n(9, 14, 20)).rotateX(Math.PI / 2).scale(...(size as [number, number, number])).translate(...(at as [number, number, number])), iron);
      for (const [u, tone] of [[0.55, rust], [1.05, dark], [1.62, rust], [2.2, dark]] as const) {
        put(SAC, new T.TorusGeometry(1, 0.045, n(4, 5, 6), n(20, 32, 46)).scale(size[0] * Math.sin(u) * 1.005, size[1] * Math.sin(u) * 1.005, 0.36).translate(at[0], at[1], at[2] + Math.cos(u) * size[2]), tone);
        for (let i = 0; i < n(6, 10, 14); i++) {
          const a = (i / n(6, 10, 14)) * Math.PI * 2 + u;
          put(SAC, knob(on(u, a, 0.012), 0.0095, 0.0095, 0.0095, n(4, 6, 8)), steel);
        }
      }
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          // Guelras: a fenda acesa e as barras por cima.
          const u = 1.2 + i * 0.27,
            slit = w.turned(on(u, s > 0 ? 0.12 : Math.PI - 0.12, 0.002), [0, s * (Math.PI / 2 + (u - 1.57) * 0.8), 0]);
          slit.put(SAC, sheet([[-0.024, 0.075], [0.024, 0.085], [0.03, 0.0], [0.022, -0.09], [-0.024, -0.08], [-0.03, 0.0]], 0.016, [0, 0, 0], [0, 0, 0], 0.002), pit);
          slit.put(SAC, sheet([[-0.017, 0.066], [0.017, 0.075], [0.022, 0.0], [0.015, -0.08], [-0.017, -0.07], [-0.022, 0.0]], 0.004, [0, 0, 0.0095], [0, 0, 0], 0), lit(i === 1 ? 0xff5a18 : 0xe03410, CORE));
          for (let k = 0; k < 3; k++) slit.put(SAC, rod([-0.034, -0.05 + k * 0.05, 0.014], [0.034, -0.045 + k * 0.05, 0.014], 0.0055, 0.0055, 5), k === 1 ? steel : dark);
        }
      // Porta da fornalha, atrás.
      const door = w.turned([0.0, -0.13, -1.075], [0.14, Math.PI, 0]);
      door.put(SAC, disc(0.12, 0.05, [0, 0, 0], n(12, 20, 28)), dark);
      door.put(SAC, disc(0.088, 0.006, [0, 0, 0.026], n(12, 20, 28)), lit(0xff4a14, CORE));
      door.put(SAC, hoop(0.105, 0.014, [0, 0, 0.026], n(14, 22, 32)), rust);
      for (let i = 0; i < 4; i++) door.put(SAC, rod([-0.095, -0.054 + i * 0.036, 0.034], [0.095, -0.054 + i * 0.036, 0.034], 0.0075, 0.0075, 6), iron);
      door.bolts(SAC, [0, 0, 0.034], 0.106, n(4, 6, 8), 0.0105);
      // Manômetro, válvula e a mangueira do motor.
      const dial = w.turned([0.13, 0.17, -0.54], [-0.5, 0.35, 0]);
      dial.put(SAC, disc(0.045, 0.035, [0, 0, 0], n(12, 18, 26)), dark);
      dial.put(SAC, disc(0.036, 0.004, [0, 0, 0.0185], n(12, 18, 26)), card);
      dial.put(SAC, hoop(0.04, 0.0055, [0, 0, 0.018], n(12, 18, 26)), steel);
      dial.scratch(SAC, [[0, 0, 0.022], [0.02, 0.018, 0.022]], 0.0024, red);
      put(SAC, rod([-0.1, 0.17, -0.66], [-0.11, 0.27, -0.67], 0.017, 0.014, n(6, 9, 12)), steel);
      put(SAC, new T.TorusGeometry(0.034, 0.0065, n(4, 5, 7), n(9, 14, 20)).rotateX(Math.PI / 2).translate(-0.11, 0.27, -0.67), red);
      cable(SAC, [[-0.05, -0.05, -0.32], [-0.12, 0.13, -0.42], [-0.13, 0.19, -0.56], [-0.1, 0.18, -0.65]], 0.0145, black);
      cable(SAC, [[0.06, -0.06, -0.32], [0.17, 0.05, -0.42], [0.22, 0.1, -0.6], [0.13, 0.2, -0.76]], 0.0125, red);
      // Faixa de aviso na lona que ainda cobre o lombo.
      for (let i = 0; i < 3; i++) w.turned(on(1.28 + i * 0.16, 2.0, 0.004), [-0.95, -0.45, 0.5]).put(SAC, box(0.02, 0.09, 0.006, [0, 0, 0]), yellow);
      sparks(SAC, on(1.4, -0.5, 0.01), 0.07, [0.8, -0.3, 0]);
      badges.forEach((id, i) => w.badge(id, 0.2 - 0.25 * i, i === 1));
    }

    /** Patas: fêmur hidráulico e uma canela que é só lâmina. */
    function legwork() {
      legs.forEach(({ s, n: k, up, low, hip, knee, toe }, i) => {
        const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
          d: V3 = [toe[0] - knee[0], toe[1] - knee[1], toe[2] - knee[2]],
          on = (v: V3, t: number, x = 0, y = 0, z = 0): V3 => [v[0] * t + x, v[1] * t + y, v[2] * t + z],
          odd = i === 1 || i === 5;
        put(up, knob([0, 0, 0], 0.047, 0.047, 0.047, n(8, 12, 16)), dark);
        put(up, rod(on(u, 0), on(u, 1), 0.021, 0.019, round), steel);
        put(up, rod(on(u, 0.08), on(u, 0.58), 0.036, 0.031, n(7, 10, 14)), odd ? rust : iron);
        put(up, rod(on(u, 0.54), on(u, 0.6), 0.038, 0.038, n(7, 10, 14)), yellow);
        w.piston(up, on(u, 0.06, 0, 0.055), on(u, 0.95, 0, 0.038), 0.0145, 0.52);
        cable(up, [on(u, 0, 0, -0.03, 0.02), on(u, 0.35, 0, -0.065, 0.02), on(u, 0.75, 0, -0.045, 0.01), on(u, 1.02, s * 0.01, -0.03, 0.02)], 0.0088, [red, black, crimson][k]);
        w.turned([0, 0, 0], [0, k === 1 ? 0 : k ? Math.PI : 0, 0]).drum(low, 0.046, 0.085, { many: n(0, 4, 6) });
        fang(low, [[...on(d, 0), 0.026], [...on(d, 0.12, s * 0.008), 0.031], [...on(d, 0.5, s * 0.012), 0.0205], [...on(d, 0.85, s * 0.004), 0.0125], [...on(d, 1), 0.0016]] as unknown as Bead[], odd ? rust : iron, n(5, 7, 10));
        // Gume preso na canela por três parafusos.
        fang(low, [[...on(d, 0.34, -s * 0.012), 0.012], [...on(d, 0.62, -s * 0.026), 0.0105], [...on(d, 0.99), 0.0014]] as unknown as Bead[], blade, n(4, 5, 7));
        for (const t of [0.36, 0.5, 0.64]) put(low, knob(on(d, t, s * 0.004, 0, 0.02), 0.0085, 0.0085, 0.0085, n(5, 6, 8)), steel);
        w.piston(low, on(d, 0.03, -s * 0.03, 0, -0.024), on(d, 0.4, -s * 0.012, 0, -0.018), 0.0105, 0.5);
        if (k === 1) rag(low, on(d, 0.22, s * 0.02, 0, 0.02), 0.034, 0.13, 2, s < 0 ? canvas : navy, [-0.1, s * 0.8, 0]);
      });
    }

    /** Foices parafusadas no punho, com o pistão que as fecha. */
    function sickles() {
      arms.forEach(({ s, up, low, fist, shoulder, elbow, wrist, hold }, i) => {
        const u: V3 = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]],
          d: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
          on = (v: V3, k: number, x = 0, y = 0, z = 0): V3 => [v[0] * k + x, v[1] * k + y, v[2] * k + z];
        w.turned([0, 0, 0.006], [0, 0, 0]).drum(up, 0.052, 0.08, { many: n(0, 5, 6) });
        put(up, rod(on(u, 0), on(u, 1), 0.023, 0.021, round), iron);
        w.piston(up, on(u, 0.1, s * 0.03), on(u, 0.95, s * 0.026), 0.0115);
        cable(up, [on(u, 0, -s * 0.03, 0.02, 0.02), on(u, 0.5, -s * 0.05, 0, 0.03), on(u, 1, -s * 0.02, 0, 0.02)], 0.0072, i ? crimson : gold);
        w.turned([0, 0, 0], [0, (s * Math.PI) / 2, 0]).drum(low, 0.036, 0.07, { many: n(0, 4, 5) });
        for (const x of [-0.014, 0.014]) put(low, rod(on(d, 0.02, x), on(d, 1, x), 0.0125, 0.0115, round), x * s > 0 ? steel : iron);
        w.piston(low, on(d, 0.1, 0, -0.035), on(d, 1.12, 0, 0.0), 0.01, 0.6);
        // Punho: garfo, eixo e o talão da lâmina.
        const h: V3 = [hold[0] - wrist[0], hold[1] - wrist[1], hold[2] - wrist[2]],
          at = (p: V3): V3 => add(h, p);
        w.turned([0, 0, 0], [0, (s * Math.PI) / 2, 0]).drum(fist, 0.036, 0.05, { many: 0 });
        put(fist, rod([0, 0, 0], at([0, 0.03, -0.03]), 0.024, 0.02, round), dark);
        put(fist, rod(at([0, -0.05, 0.02]), at([0, 0.2, -0.1]), 0.0185, 0.0185, round), iron);
        for (const y of [0.02, 0.13]) put(fist, rod(at([-0.028, y, -0.012 - y * 0.45]), at([0.028, y, -0.012 - y * 0.45]), 0.0105, 0.0105, 6), steel);
        const spine = new T.CatmullRomCurve3([[0, 0.18, -0.1], [0, 0.235, 0.06], [0, 0.215, 0.28], [0, 0.09, 0.5], [0, -0.13, 0.66], [0, -0.3, 0.7]].map(([x, y, z]) => new T.Vector3(x, y, z))),
          steps = n(10, 16, 24),
          shape = (inner: number, outer: number, notch = 0) => {
            const a: [number, number][] = [],
              b: [number, number][] = [];
            for (let k = 0; k <= steps; k++) {
              const u = k / steps,
                p = spine.getPointAt(u),
                t = spine.getTangentAt(u),
                wide = 0.094 * (1 - u) ** 0.55 * Math.min(1, 0.45 + u * 5) + 0.002,
                chip = notch && k % 5 === 3 ? 0.12 : 0;
              a.push([p.z + t.y * wide * outer, p.y + t.z * wide * outer]);
              b.push([p.z + t.y * wide * (inner + chip), p.y + t.z * wide * (inner + chip)]);
            }
            return [...a, ...b.reverse()];
          },
          // plate() trabalha em XY: aqui X é a frente dele.
          cut = (geo: T.BufferGeometry, tone: Tone) => put(fist, geo.rotateY(-Math.PI / 2).translate(...(h as [number, number, number])), tone);
        cut(plate(shape(-0.62, 0.42), 0.0095, 0.0024), i ? rust : iron);
        cut(plate(shape(-1, -0.55, 1), 0.005, 0.0014), blade);
        cut(plate(shape(0.36, 0.52), 0.014, 0.003), dark);
        for (const k of [0.14, 0.3]) {
          const p = spine.getPointAt(k);
          for (const e of sides) put(fist, disc(0.0115, 0.005, [0, 0, 0], 6).rotateY((e * Math.PI) / 2).translate(h[0] + e * 0.007, h[1] + p.y - 0.01, h[2] + p.z), steel);
        }
        // Óleo escorrido no gume.
        for (const [k, l] of [[0.35, 0.1], [0.6, 0.14]] as const) {
          const p = at(spine.getPointAt(k).toArray());
          fang(fist, [[p[0], p[1] - 0.03, p[2], 0.0058], [p[0], p[1] - 0.05 - l * 0.4, p[2], 0.0034], [p[0], p[1] - 0.05 - l * 0.8, p[2], 0.0044]], oil, n(4, 5, 6));
        }
      });
    }

    /** Cauda de guindaste, elo por elo, até a serra. */
    function tail() {
      const chain: { id: number; a: V3; b: V3 }[] = [
        { id: SAC, a: [0, -0.02, -0.98], b: f.place(TAIL[0]) },
        ...TAIL.map((id, i) => ({ id, a: f.place(id), b: i < 3 ? f.place(TAIL[i + 1]) : f.place(SAW) })),
      ];
      chain.forEach(({ id, a, b }, j) => {
        const o = f.from[id],
          thin = 1 - 0.12 * j,
          dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
          // Espinhos para fora da curva.
          out: V3 = [0, dir.z, -dir.y],
          at = (k: number, x = 0, y = 0): V3 => [a[0] + (b[0] - a[0]) * k - o[0] + x, a[1] + (b[1] - a[1]) * k - o[1] + out[1] * y, a[2] + (b[2] - a[2]) * k - o[2] + out[2] * y];
        for (const s of sides) {
          w.turned(at(0, s * 0.03), [0, (s * Math.PI) / 2, 0]).drum(id, 0.052 * thin, 0.04, { many: n(0, 4, 5) });
          if (!j) continue;
          put(id, rod(at(0, s * 0.036 * thin), at(1, s * 0.032 * thin), 0.0165 * thin, 0.015 * thin, round), s < 0 ? iron : rust);
        }
        if (!j) return;
        for (let i = 0; i < 3; i++) {
          const k = 0.24 + i * 0.26;
          put(id, rod(at(k, -0.04 * thin), at(k, 0.04 * thin), 0.013 * thin, 0.013 * thin, n(5, 7, 9)), dark);
          fang(id, [[...at(k, 0, 0.01), 0.015 * thin], [...at(k + 0.02, 0, 0.055), 0.01 * thin], [...at(k + 0.08, 0, 0.1 * thin), 0.0012]] as unknown as Bead[], blade, n(4, 5, 7));
        }
        w.piston(id, at(0.06, 0, -0.045), at(0.95, 0, -0.035), 0.0155 * thin, 0.5);
        cable(id, [at(0, 0.03, 0.02), at(0.35, 0.05, 0.03), at(0.7, 0.045, 0.0), at(1, 0.03, 0.02)], 0.0095, j % 2 ? red : black);
      });
      // Serra circular, o motor e a proteção torta.
      const teeth: [number, number][] = [],
        many = n(16, 22, 26);
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2,
          b = ((i + 0.78) / many) * Math.PI * 2;
        teeth.push([Math.cos(a) * 0.168, Math.sin(a) * 0.168], [Math.cos(b) * 0.205, Math.sin(b) * 0.205]);
      }
      put(SAW, plate(teeth, 0.006, 0.0016), blade);
      put(SAW, disc(0.112, 0.0085, [0, 0, 0], n(14, 20, 28)), rust);
      put(SAW, disc(0.048, 0.034, [0, 0, 0], n(9, 13, 18)), dark);
      for (let i = 0; i < 5; i++) put(SAW, disc(0.012, 0.0095, [Math.cos(i * 1.257) * 0.078, Math.sin(i * 1.257) * 0.078, 0], n(6, 9, 12)), pit);
      const end = TAIL[3];
      put(end, disc(0.056, 0.17, [0, 0, 0.2], n(10, 14, 20), 0.062), iron);
      for (let i = 0; i < n(3, 5, 6); i++) put(end, hoop(0.061, 0.0055, [0, 0, 0.135 + i * (0.12 / n(2, 4, 5))], n(12, 18, 24)), rust);
      for (const s of sides) cable(end, [[s * 0.045, 0.0, 0.14], [s * 0.075, 0.03, 0.24], [s * 0.05, 0.0, 0.36], [0, -0.02, 0.38]], 0.0125, iron);
      cable(end, [[0.03, 0.03, 0.16], [0.1, 0.09, 0.05], [0.06, 0.0, -0.08], [0.03, -0.06, -0.12]], 0.0105, crimson);
      put(end, knob([0, 0.07, 0.2], 0.016, 0.016, 0.016, n(6, 9, 12)), lit(0xff2412, RING));
      put(end, disc(0.02, 0.012, [0, 0.062, 0.2], n(6, 9, 12)).rotateX(0), dark);
    }

    function drapes() {
      ropes.forEach(({ a, b, fall, r, tone }, i) => {
        const e = i % 2 ? 1 : -1,
          end: V3 = [0.018 * e, -0.2, 0.01];
        cable(a, [[-e * 0.02, 0.09, -0.02], [0, 0, 0], [e * 0.025, -fall * 0.5, 0.03], [f.place(b)[0] - f.place(a)[0], -fall, 0.02]], r, tone);
        put(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-e * 0.02, -0.1, 0.012], end], r, tone);
        w.frayed(b, end, r, i === 1);
        if (!i) sparks(b, add(end, [0, -0.07, 0]), 0.06, [0, -0.6, 0.2]);
      });
      cape.forEach((id, i) => {
        const l = [0.46, 0.6, 0.54, 0.38][i];
        rag(id, [0, 0.03, 0.01], 0.078, l, n(2, 3, 4), i === 2 ? oily : navy, [0.22, Math.PI, 0]);
        if (i % 2) rag(id, [0.02, 0.0, 0.022], 0.05, l * 0.6, 2, faded, [0.16, Math.PI, 0.08]);
      });
      put(CHEST, disc(0.018, 0.01, [0.052, 0.045, 0.342], n(7, 10, 14)), dead);
      put(CHEST, knob([-0.052, 0.045, 0.345], 0.0085, 0.0085, 0.006, n(6, 8, 11)), lit(0xff2412, LED));
    }
  }

  const chest = f.bones[CHEST],
    neck = f.bones[NECK],
    saw = f.bones[SAW],
    tail = TAIL.map((id) => f.bones[id]),
    locks = LOCKS.map((id) => f.bones[id]),
    lever = arms.map(({ up, low, fist }) => [up, low, fist].map((id) => f.bones[id]));
  const struts = legs.map(({ s, n, up, low, foot, knee, toe }) => ({
      joints: [f.bones[up], f.bones[low]],
      tip: new T.Vector3(toe[0] - knee[0], toe[1] - knee[1], toe[2] - knee[2]),
      bend: new T.Vector3(s, 1.1, [0.05, 0, -0.35][n]),
      foot: f.bones[foot],
    })),
    // Três apoiadas, três no ar, sem bater todas no mesmo instante.
    gait = new Crawl({
      legs: legs.map(({ s, n, toe }) => {
        const at = ((n + (s < 0 ? 0 : 1)) % 2) * 0.5 + 0.02 * (n - 1);
        return { x: toe[0], z: toe[2], walk: (at + 1) % 1, run: (at + 1) % 1 };
      }),
      ankle: 0.004,
      ball: 0,
      heel: 0,
      sweep: [0.36, 0.17, 0.88],
      duty: [0.68, 0.58, 0.46],
      fast: [2.6, 4.4],
      lift: 0.16,
      push: 0,
      weight: 0.5,
      narrow: 1,
      splay: 0.2,
    });
  function walk(b: Beat) {
    const { body, head } = rig,
      { run, going, jolt } = gait,
      soft = b.calm ? 0.5 : 1,
      free = b.kill ? 0 : 1;
    // O corpo balança pendurado nas patas; andando, abaixa-se para farejar.
    body.position.set(
      0.035 * gait.beat(0.2) * soft + 0.02 * Math.sin(b.t * 0.6) * (1 - going),
      -0.03 * going - 0.05 * b.hunt + 0.02 * gait.beat(0.18, 2) * soft + jolt + 0.012 * Math.sin(b.air),
      0.05 * b.hunt - 0.05 * b.wind + 0.09 * b.snap,
    );
    body.rotation.set(0.05 * b.hunt + 0.035 * gait.beat(0.4, 2) * soft, (0.06 * gait.beat(0.45) * soft + 0.16 * b.turn) * free, (0.045 * gait.beat(0.2) * soft - 0.1 * b.turn) * free);
    if (!b.kill) {
      // A cabeça vai solta, um instante atrás de cada passo.
      head.rotation.z += 0.11 * gait.beat(0.36) * (1 - 0.4 * run) * soft;
      head.rotation.x += 0.12 + 0.07 * gait.beat(0.3, 2) * soft - 0.16 * b.hunt;
    }
  }
  // A serra gira solta.
  saw.name = "solto";
  let spin = 0,
    rear = 0,
    faint = 0;
  // Fica de lado para a frente, para o disco aparecer inteiro.
  const facing = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 0.75),
    whirl = new T.Quaternion(),
    axle = new T.Vector3(0, 0, 1);
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.32);
    const still = b.calm ? 0.3 : 1;
    const free = b.kill ? 0 : 1;
    // O pescoço trava e solta num tranco, sempre para o mesmo lado.
    neck.rotation.set(rig.head.rotation.x * 0.4 * free, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free + 0.13 * stutter(b.t, 3.7, 0.6, 30, 6) * free * still);
    // Ergue o torso quando caça e arqueia para trás antes do golpe.
    rear += ((0.12 * b.hunt + 0.35 * b.wind - 0.3 * b.snap) - rear) * (1 - Math.exp(-b.dt * 10));
    const breath = Math.sin(b.air);
    chest.rotation.set((b.kill ? b.kill.pose.foe.bow : -rear + 0.05 * gait.beat(0.32, 2)) + 0.018 * breath, 0, b.kill ? 0 : -0.05 * gait.beat(0.28));
    // O motor em marcha lenta sacode a caldeira; de vez em quando ele engasga.
    const kick = stutter(b.t, 2.9, 0.5, 52, 5) * still * (1 - 0.6 * faint),
      hum = Math.sin(41 * b.t + 22 * b.chase) * 0.0035 * still;
    rig.tail.rotation.x = 0.4 * rig.tail.rotation.x - 0.05 * b.hunt + 0.035 * kick + hum;
    rig.tail.rotation.y = 0.45 * rig.tail.rotation.y;
    rig.tail.rotation.z += 0.02 * kick;
    const strike = b.kill ? b.kill.pose.gate : 0;
    tail.forEach((p, i) => {
      const w = 1.3 * b.t + 1.2 * b.chase - i * 0.7;
      p.rotation.set((0.05 + 0.04 * b.hunt) * Math.sin(w) + (b.calm ? 0 : 0.09 * b.hunt + 0.2 * b.wind + 0.05 * b.snap) + (b.kill ? 0.12 * b.kill.pose.foe.bow * (1 - strike) + STRIKE[i] * strike : 0), 0.02 * Math.sin(w * 1.3) + ASIDE[i] * strike, 0.07 * Math.cos(w * 0.8) * still - 0.13 * strike);
    });
    spin += b.dt * (b.calm ? 1.2 : b.stunned ? 2 : 9 + 26 * b.hunt);
    saw.quaternion.copy(facing).multiply(whirl.setFromAxisAngle(axle, spin % (Math.PI * 2)));
    // Foices: sobem alternadas enquanto ele anda e descem juntas no golpe.
    lever.forEach(([up, low, fist], i) => {
      const s = sides[i],
        saws = Math.sin(1.2 * b.t + 4 * b.chase + i * Math.PI) * (0.05 + 0.2 * b.hunt) * still;
      up.rotation.set(saws - 0.25 * b.hunt - 1.0 * b.wind + 0.35 * b.snap, s * (0.35 * b.wind - 0.25 * b.snap), s * (0.12 * b.hunt + 0.4 * b.wind));
      low.rotation.set(-0.6 * saws - 0.35 * b.wind + 0.75 * b.snap, -s * 0.3 * b.snap, 0);
      fist.rotation.set(0.1 * Math.sin(b.t * 1.7 + i * 2) * still, 0, 0);
    });
    // Atordoado, desaba sobre as pernas e pende para um lado.
    faint += ((b.stunned && !b.calm ? 1 : 0) - faint) * (1 - Math.exp(-b.dt * 9));
    rig.body.position.y -= 0.34 * faint;
    rig.body.rotation.z += 0.17 * faint;
    chest.rotation.x += 0.5 * faint;
    neck.rotation.x += 0.35 * faint;
  }
  const settle = (b: Beat) => {
    plod(struts, gait.feet, b.root, !!b.kill);
    droop(locks);
  };
  // Alcança com o meio do gume: é ele que fecha no pescoço.
  const limb = (i: number) => {
    const { up, low, elbow, hold: h } = arms[i];
    return { joints: [f.bones[up], f.bones[low]], tip: new T.Vector3(h[0] - elbow[0], h[1] + 0.02 - elbow[1], h[2] + 0.46 - elbow[2]), bend: new T.Vector3(sides[i], -0.5, -0.5) };
  };
  return { carve, bones: f.bones, spit: wet.spit, limbs: { left: limb(0), right: limb(1) }, gaze: new T.Vector3(0.036, 0.044, 0.13), gait, walk, flex, settle, rooted: true,
    glow(i, b) {
      const base = shine(i, b, faint);
      // A fornalha respira com o motor: sobe na caça e quase apaga quando ele cai.
      if (i + 1 === CORE) return (b.calm ? 0.7 : 0.6 + 0.3 * Math.sin(5 * b.t + 9 * b.chase) + 0.12 * Math.sin(b.t * 23) + 0.7 * b.hunt + 0.6 * b.wind) * (1 - 0.8 * faint);
      return i + 1 === EYE && b.kill ? 1.7 : base;
    },
  };
}
