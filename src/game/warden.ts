import * as T from "three";
import { Clay, type Bead, type V3 } from "./sculpt";
import { Stride } from "./stride";
import { Frame, SOLE, Tether, add, chain, drool, droop, knob, rod, tube, type Beast, type Beat, type Detail, type Rig } from "./beast";
import { CORE, LED, MAW, RING, black, blade, blue, box, canvas, card, crimson, dark, dead, disc, faded, gold, hoop, hull, iron, lit, navy, oil, oily, pit, red, rust, sheet, shine, steel, works, yellow } from "./works";

// Warden: o carcereiro da Triagem. Dois metros e meio de estrutura fina, com um aro
// de tração parafusado na cabeça e o peito feito de grades que abrem como porta de
// cela. Lá dentro gira a sirene: é dela que sai a onda. No braço ele leva o
// guincho, com a corrente e o gancho.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   direita  — guincho, corrente e gancho, cilindro de gás, ombro de chapa;
//   esquerda — mão de agulhas, frasco no antebraço, suporte de soro, ombro de lona.

const LINKS = 13,
  GAP = 0.125;
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, -0.009, 0.026];

export function warden(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.93, 0.27];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.16, -0.1, true),
    LOIN = f.joint(BODY, 0, -0.16, -0.06, true),
    NECK = f.joint(CHEST, 0, 0.62, -0.02, true),
    HEAD = f.adopt(rig.head, BODY, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    HEART = f.joint(CHEST, 0.012, 0.31, 0.0),
    /** Refletor da sirene: gira em volta da lâmpada. */
    SIREN = f.joint(HEART, 0.012, 0.31, 0.0);
  const sides = [-1, 1] as const;
  // Costelas presas atrás: abrem como duas folhas de porta.
  const DOOR = sides.map((s) => f.joint(CHEST, s * 0.1, 0.3, -0.2, true));
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [],
    HAND: number[] = [];
  const SHOULDER = sides.map((s): V3 => [s * 0.33, 0.55, -0.06]),
    ELBOW = sides.map((s): V3 => [s * 0.44, -0.04, -0.1]),
    WRIST = sides.map((s): V3 => [s * 0.45, -0.58, 0.05]);
  sides.forEach((s, i) => {
    const leg = f.joint(BODY, s * 0.14, -0.3, -0.05),
      shin = f.joint(leg, s * 0.18, -0.9, 0.08),
      paw = f.joint(shin, s * 0.17, -1.515, -0.03);
    TOE.push(f.joint(paw, s * 0.172, -1.515 + SOLE + 0.03, 0.12));
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    const arm = f.joint(CHEST, ...SHOULDER[i]),
      fore = f.joint(arm, ...ELBOW[i]);
    ARM.push(arm);
    FORE.push(fore);
    HAND.push(f.joint(fore, ...WRIST[i]));
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  });
  // Mão de agulhas: dedos para -Y, palma para trás. Dobrar é girar X para o positivo.
  const fingers = (
    [
      [-0.054, -0.3, 0.15],
      [-0.018, -0.1, 0.17],
      [0.02, 0.1, 0.165],
      [0.056, 0.32, 0.14],
    ] as const
  ).map(([x, fan, long], n) => {
    const root = add(WRIST[0], [x, -0.115, 0]),
      id = f.joint(HAND[0], ...root);
    return { n, fan, long, root: id, tip: f.joint(id, ...add(root, [Math.sin(fan) * long, -Math.cos(fan) * long, 0])) };
  });
  // Onde a corrente sai do guincho, na palma da outra mão.
  const hold: V3 = add(WRIST[1], [0, -0.13, 0.0]),
    links = Array.from({ length: LINKS }, (_, i) => f.joint(BODY, hold[0], hold[1] - i * GAP, hold[2])),
    grip = new T.Group();
  grip.position.set(0, -0.13, 0);
  f.bones[HAND[1]].add(grip);
  const tether = new Tether(rig.body, links.map((id) => f.bones[id]), GAP, 0.022, 0.06, 0.46);

  // ── O que balança: cabos da cintura, avental, chaves, ferramentas e o soro ─
  const ropes = (
    [
      [-0.06, -0.06, 0.08, 0.3, 0.02, red],
      [0.055, -0.05, 0.09, 0.24, 0.016, black],
      [0.0, -0.08, 0.1, 0.36, 0.013, gold],
    ] as const
  ).map(([x, y, z, fall, r, tone], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.2 + i * 0.3, i * 1.9, 0.3, 0.1),
      b = f.hang(a, [x + 0.02 - i * 0.02, y - fall, z + 0.03], [0.18, 0.1, 0.15], 1.2 + i * 0.3, i * 1.9 - 0.9, 0.4, 0.16);
    return { a, b, fall, r, tone };
  });
  const skirt = [-0.165, -0.055, 0.06, 0.17].map((x, i) => f.hang(BODY, [x, -0.32 - 0.02 * (i % 2), 0.13 - Math.abs(x) * 0.3], [0.07, 0.05, 0.05], 1.05 + i * 0.13, i * 1.3, 0.34, 0.05)),
    coat = [-0.15, 0.0, 0.15].map((x, i) => f.hang(BODY, [x, -0.28, -0.175 + Math.abs(x) * 0.3], [0.12, 0.05, 0.05], 0.95 + i * 0.12, i * 1.7 + 0.6, 0.45, 0.06)),
    keys = f.hang(BODY, [0.13, -0.33, 0.12], [0.14, 0.1, 0.12], 2.1, 0.9, 0.5),
    belt = ([[-0.225, 0.3], [0.235, 1.7]] as const).map(([x, p]) => f.hang(BODY, [x, -0.31, -0.02], [0.1, 0.1, 0.08], 1.35, p, 0.3)),
    drip = ([[-0.335, 0.4], [-0.225, 2.2]] as const).map(([x, p], i) => f.hang(CHEST, [x, 1.05, -0.2], [0.12, 0.2, 0.14], 1.5 + i * 0.35, p, 0.35)),
    tag = f.hang(HEAD, [0.215, 1.02, 0.25], [0.2, 0.3, 0.2], 1.9, 0.4, 0.3);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [],
    ([[-0.036, 0.3], [0.02, 0.44], [0.044, 0.22]] as const).map(([x, length]) => ({ at: add(H, [x, -0.105, 0.128 - 9 * x * x]), out: [0, 0, 1] as V3, length })),
    { slime: oil, blood: oil },
    0.3,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from),
      w = works(c, detail, 0x77b3),
      { n, rnd, put, cable, scratch, sparks, stitches, gash, rag, bolt, tooth } = w;
    trunk();
    cage();
    waist();
    neck();
    skull();
    mandible();
    arms();
    legs();
    drapes();
    hook();
    wet.carve(c);
    return c.finish();

    /** Costas de chapa, xale de lona nos ombros e o vão onde fica a sirene. */
    function trunk() {
      c.limb(CHEST, [[-0.31, 0.56, -0.07, 0.088], [-0.14, 0.645, -0.1, 0.1], [0.02, 0.66, -0.11, 0.095]], canvas, { k: 0.07, smooth: 2 });
      c.limb(CHEST, [[0.02, 0.66, -0.11, 0.09], [0.13, 0.63, -0.1, 0.082], [0.22, 0.58, -0.09, 0.06]], faded, { k: 0.07, smooth: 2 });
      c.mass(CHEST, [-0.02, 0.36, -0.235], [0.21, 0.3, 0.075], faded, { k: 0.07 });
      for (const [a, b, r] of [
        [[-0.24, 0.66, -0.02], [-0.36, 0.5, 0.03], 0.02],
        [[-0.12, 0.72, -0.03], [-0.16, 0.6, 0.05], 0.018],
        [[0.06, 0.73, -0.05], [0.14, 0.62, 0.03], 0.016],
        [[-0.16, 0.5, -0.3], [0.12, 0.3, -0.31], 0.022],
        [[0.14, 0.52, -0.3], [-0.06, 0.12, -0.3], 0.022],
      ] as [V3, V3, number][])
        c.limb(CHEST, [[...a, r * 0.7], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.01, r], [...b, r * 0.5]] as unknown as Bead[], canvas, { k: 0.04, smooth: 2 });
      c.stain(CHEST, [-0.1, 0.58, 0.02], 0.13, oily, 0.85);
      c.stain(CHEST, [0.1, 0.3, -0.3], 0.16, oily, 0.8);
      c.stain(CHEST, [-0.33, 0.5, -0.04], 0.09, navy, 0.9);
      c.bake(n(0.034, 0.0225, 0.0155), 0.0022, 26, 0.04);
      stitches(CHEST, [[-0.22, 0.655, 0.02], [-0.15, 0.67, 0.02], [-0.07, 0.675, 0.0]], n(3, 5, 7), 0.02, 0.012);
      for (let i = 0; i < n(3, 5, 5); i++) rag(CHEST, [-0.3 + i * (0.42 / n(2, 4, 4)), 0.565 + 0.02 * Math.sin(i * 1.7), 0.02 - 0.012 * i], 0.055, 0.1 + 0.07 * rnd(), 2, i % 2 ? canvas : faded, [-0.12, 0, 0.1 * Math.sin(i * 3)]);
      // Fundo do vão: chapa, coluna de aço e o rack da Triagem.
      put(CHEST, sheet([[-0.17, 0.24], [0.17, 0.24], [0.2, 0.1], [0.14, -0.26], [-0.14, -0.26], [-0.2, 0.1]], 0.02, [0, 0.34, -0.175], [0, 0, 0], 0.004), dark);
      for (let i = 0; i < n(3, 4, 5); i++) w.tray(CHEST, [0, 0.53 - i * (0.4 / n(2, 3, 4)), -0.14], 0.3, 0.036, 0.04, i, n(3, 5, 7), i === 2 ? -0.16 : 0.03 * Math.sin(i * 4));
      for (let i = 0; i < n(5, 8, 9); i++) {
        const y = 0.62 - i * (0.82 / n(4, 7, 8));
        put(y > 0.03 ? CHEST : LOIN, box(0.06, 0.052, 0.055, [0, y, y > 0.03 ? -0.29 : -0.13], [0, 0, 0.05 * Math.sin(i * 2)]), iron);
      }
      // Clavículas: vigas em V que seguram os ombros.
      for (const s of sides) {
        put(CHEST, rod([s * 0.03, 0.575, 0.045], [s * 0.3, 0.575, -0.03], 0.021, 0.021, n(6, 9, 12)), steel);
        put(CHEST, rod([s * 0.02, 0.555, -0.16], [s * 0.3, 0.54, -0.08], 0.024, 0.024, n(6, 9, 12)), iron);
      }
      put(CHEST, sheet([[-0.085, 0.045], [0.085, 0.045], [0.075, -0.04], [0.05, -0.062], [-0.05, -0.062], [-0.075, -0.04]], 0.022, [0, 0.548, 0.078], [0.1, 0, 0], 0.006), dark);
      w.turned([0, 0.542, 0.0935], [0.1, 0, 0]).stencil(CHEST, [0, 0, 0], "03", 0.062, yellow, 0.005);
      for (const x of [-0.068, 0.068]) bolt(CHEST, [x, 0.572, 0.093], 0.0085);
      // Ombreira de chapa, à direita, com a faixa de perigo.
      const plate = w.turned([0.335, 0.6, -0.055], [0.12, 0.35, -0.3]);
      plate.put(CHEST, hull([[-0.11, 0.0, 0.085, 0.045], [-0.02, 0.025, 0.115, 0.06], [0.09, 0.0, 0.1, 0.05]]), iron);
      for (let i = 0; i < 3; i++) plate.put(CHEST, box(0.026, 0.1, 0.006, [-0.055 + i * 0.055, 0.0, 0.092], [0, 0, -0.5]), yellow);
      // Cilindro de gás nas costas, à direita, com a mangueira até o pescoço.
      put(CHEST, new T.CylinderGeometry(0.062, 0.062, 0.42, n(10, 16, 22)).translate(0.13, 0.32, -0.37), rust);
      put(CHEST, knob([0.13, 0.53, -0.37], 0.061, 0.05, 0.061, n(9, 14, 18)), rust);
      put(CHEST, rod([0.13, 0.55, -0.37], [0.13, 0.63, -0.37], 0.018, 0.014, 8), steel);
      for (const y of [0.2, 0.44]) put(CHEST, new T.TorusGeometry(0.065, 0.009, 5, n(10, 16, 22)).rotateX(Math.PI / 2).translate(0.13, y, -0.37), dark);
      cable(CHEST, [[0.13, 0.61, -0.37], [0.18, 0.74, -0.3], [0.12, 0.78, -0.14], [0.06, 0.7, -0.06]], 0.014, black);
      // Suporte de soro, à esquerda: haste torta com dois ganchos.
      cable(CHEST, [[-0.17, 0.3, -0.3], [-0.2, 0.62, -0.28], [-0.26, 0.86, -0.23], [-0.28, 1.1, -0.2]], 0.0125, steel);
      put(CHEST, rod([-0.35, 1.095, -0.2], [-0.21, 1.115, -0.2], 0.008, 0.008, 6), steel);
      for (const x of [-0.335, -0.225]) put(CHEST, new T.TorusGeometry(0.017, 0.0045, 4, n(7, 10, 14), 4.6).translate(x, 1.075, -0.2), steel);
      sparks(CHEST, [0.2, 0.52, 0.05], 0.09, [0.4, 0.2, 1]);
      cable(CHEST, [[0.15, 0.6, 0.0], [0.2, 0.62, 0.05], [0.21, 0.55, 0.06]], 0.006, crimson);
    }

    /** Grades de aço, a sirene acesa e as mangueiras esticadas até ela. */
    function cage() {
      sides.forEach((s, k) => {
        const id = DOOR[k],
          round = n(5, 7, 9);
        put(id, rod([s * 0.1, 0.565, -0.2], [s * 0.1, 0.08, -0.2], 0.014, 0.014, n(6, 9, 12)), steel);
        for (let i = 0; i < 7; i++) {
          const y = 0.53 - i * 0.068,
            wide = 0.2 + 0.055 * Math.sin((i / 6) * 2.6),
            broken = (i === 2 && s > 0) || (i === 5 && s < 0),
            line: V3[] = [
              [s * 0.09, y + 0.02, -0.2],
              [s * wide * 0.82, y + 0.005, -0.19],
              [s * (wide + 0.035), y - 0.03, -0.08],
              [s * (wide + 0.055), y - 0.06, 0.07],
              [s * (wide + 0.02), y - 0.085, 0.19],
            ];
          put(id, tube(broken ? line.slice(0, 4) : line, 0.0125, round, n(7, 11, 16)), i % 3 === 1 ? rust : iron);
          if (broken) scratch(id, [line[3], add(line[3], [s * 0.014, -0.03, 0.02]), add(line[3], [s * 0.004, -0.06, 0.015])], 0.004, crimson);
          else w.fang(id, [[...line[4], 0.0135], [s * (wide - 0.03), y - 0.095, 0.24, 0.0105], [s * (wide - 0.085), y - 0.1, 0.272, 0.0012]] as unknown as Bead[], blade, round);
          put(id, knob(line[0], 0.02, 0.02, 0.02, n(6, 8, 10)), dark);
        }
        // Travessas em pé: é uma porta de cela.
        for (const [x, z] of [[0.052, 0.07], [0.034, -0.08]] as const) put(id, tube([0, 1, 2, 3].map((i): V3 => [s * (0.2 + x + 0.055 * Math.sin((i / 3) * 2.6)), 0.47 - i * 0.136, z]), 0.0095, round, n(5, 8, 12)), steel);
      });
      const lock = w.turned([0.268, 0.29, 0.12], [0, 0.9, 0]);
      lock.put(DOOR[1], box(0.05, 0.07, 0.03, [0, 0, 0]), rust);
      lock.put(DOOR[1], disc(0.009, 0.006, [0, -0.008, 0.016], 8), pit);
      // Sirene: base, lâmpada, gaiola de arame e o refletor que dá a volta.
      const around = n(12, 18, 26);
      put(HEART, new T.CylinderGeometry(0.075, 0.09, 0.055, around).translate(0, -0.105, 0), dark);
      put(HEART, new T.CylinderGeometry(0.052, 0.06, 0.03, around).translate(0, 0.108, 0), dark);
      put(HEART, knob([0, 0, 0], 0.052, 0.085, 0.052, n(10, 16, 22)), lit(0xff2c14, CORE));
      put(HEART, knob([0, 0.0, 0.0], 0.062, 0.095, 0.02, n(8, 12, 16)), lit(0xff7a3a, CORE));
      for (const y of [-0.045, 0.0, 0.045]) put(HEART, new T.TorusGeometry(0.088, 0.0045, 4, around).rotateX(Math.PI / 2).translate(0, y, 0), steel);
      for (let i = 0; i < n(4, 6, 8); i++) {
        const a = (i / n(4, 6, 8)) * Math.PI * 2 + 0.3;
        put(HEART, rod([Math.cos(a) * 0.088, -0.09, Math.sin(a) * 0.088], [Math.cos(a) * 0.088, 0.095, Math.sin(a) * 0.088], 0.0045, 0.0045, 4), steel);
      }
      put(SIREN, new T.CylinderGeometry(0.07, 0.07, 0.15, n(8, 12, 16), 1, true, 0, 2.3), steel);
      put(SIREN, new T.CylinderGeometry(0.074, 0.074, 0.155, n(8, 12, 16), 1, true, -0.02, 2.34), dark);
      // Mangueiras grossas, da sirene aos ombros e à cintura.
      for (const [points, r, tone] of [
        [[[-0.02, 0.43, 0.0], [-0.07, 0.5, 0.05], [-0.16, 0.5, 0.0], [-0.22, 0.56, -0.08]], 0.018, red],
        [[[0.04, 0.43, 0.01], [0.09, 0.49, 0.06], [0.16, 0.47, 0.0], [0.2, 0.54, -0.08]], 0.015, black],
        [[[-0.03, 0.2, 0.02], [-0.09, 0.12, 0.07], [-0.07, 0.0, 0.04], [-0.02, -0.08, -0.02]], 0.017, red],
        [[[0.06, 0.2, 0.02], [0.12, 0.12, 0.05], [0.08, 0.0, 0.05], [0.03, -0.08, -0.02]], 0.012, blue],
        [[[0.1, 0.3, 0.0], [0.17, 0.3, 0.03], [0.17, 0.2, -0.06], [0.12, 0.12, -0.14]], 0.01, gold],
      ] as const) cable(CHEST, points as unknown as V3[], r, tone);
    }

    /** Cintura fina: fole, dois pistões e a bacia de ferro com o cinto. */
    function waist() {
      w.bellows(LOIN, [[0, 0.1, -0.1], [0, -0.06, -0.08], [0, -0.24, -0.05]], 0.1, 8, black, 0.085);
      for (const s of sides) w.piston(LOIN, [s * 0.115, 0.13, -0.09], [s * 0.12, -0.25, -0.04], 0.018, s < 0 ? 0.6 : 0.42);
      put(CHEST, hull([[-0.2, 0.085, 0.13, 0.035], [-0.02, 0.085, 0.14, 0.035], [0.03, 0.08, 0.1, 0.025]]), iron);
      put(BODY, hull([[-0.16, -0.29, 0.13, 0.07], [-0.09, -0.29, 0.17, 0.09], [0.04, -0.29, 0.165, 0.085], [0.1, -0.29, 0.11, 0.055]]), iron);
      put(BODY, new T.TorusGeometry(0.17, 0.02, 6, n(14, 22, 32)).rotateX(Math.PI / 2).scale(1.12, 1.6, 0.86).translate(0, -0.29, -0.03), oily);
      put(BODY, box(0.085, 0.07, 0.02, [0, -0.29, 0.118]), rust);
      put(BODY, box(0.055, 0.04, 0.024, [0, -0.29, 0.12]), pit);
      for (const s of sides) {
        const hip = w.turned([s * 0.15, -0.31, 0.055], [0, 0, 0]);
        hip.drum(BODY, 0.072, 0.09, { many: n(0, 5, 6) });
        cable(BODY, [[s * 0.12, -0.24, 0.06], [s * 0.2, -0.27, 0.11], [s * 0.19, -0.38, 0.09]], 0.009, s < 0 ? blue : crimson);
      }
    }

    function neck() {
      w.bellows(NECK, [[0, 0.6, -0.09], [0, 0.71, 0.0], [0, 0.8, 0.11], [0, 0.88, 0.2]], 0.07, n(7, 11, 12), black, 0.056);
      for (const [x, r, k] of [[-0.075, 0.015, 0.6], [0.08, 0.013, 0.4]] as const) w.piston(NECK, [x, 0.6, -0.03], [x * 0.7, 0.87, 0.2], r, k);
      cable(NECK, [[-0.03, 0.62, 0.0], [-0.09, 0.74, 0.1], [-0.04, 0.86, 0.24]], 0.01, red);
      cable(NECK, [[0.03, 0.6, -0.12], [0.1, 0.78, -0.03], [0.05, 0.93, 0.14]], 0.012, gold);
      // Coleira com cadeado: ele também é preso.
      put(NECK, new T.TorusGeometry(0.1, 0.0155, 7, n(14, 20, 28)).rotateX(Math.PI / 2 - 0.62).translate(0, 0.7, 0.0), iron);
      const lock = w.turned([-0.085, 0.655, 0.075], [0, -0.7, 0.12]);
      lock.put(NECK, box(0.046, 0.05, 0.022, [0, -0.03, 0]), rust);
      lock.put(NECK, new T.TorusGeometry(0.016, 0.0045, 5, n(8, 12, 16)), steel);
    }

    /** Rosto comprido de chapa: duas órbitas fundas, capuz de lona e o aro. */
    function skull() {
      put(HEAD, hull([[-0.11, 0.09, 0.055, 0.065], [-0.05, 0.095, 0.082, 0.098], [0.04, 0.09, 0.086, 0.105], [0.086, 0.08, 0.074, 0.098]]), dark);
      const face: [number, number][] = [[-0.062, 0.196], [0.062, 0.196], [0.086, 0.13], [0.084, 0.06], [0.06, -0.012], [0.03, -0.034], [-0.03, -0.034], [-0.06, -0.012], [-0.084, 0.06], [-0.086, 0.13]];
      put(HEAD, sheet(face, 0.028, [0, 0, 0.1], [0, 0, 0], 0.009), iron);
      // Maçãs do rosto: duas chapas em cunha que afundam a boca.
      for (const s of sides) {
        put(HEAD, sheet([[-0.034, 0.045], [0.03, 0.03], [0.02, -0.05], [-0.012, -0.056]], 0.018, [s * 0.056, 0.022, 0.114], [0.12, s * 0.42, s * -0.12], 0.005), s < 0 ? iron : rust);
        // Órbitas: funis escuros, com a lente lá no fundo.
        const at: V3 = [s * 0.038, 0.088, 0.112];
        put(HEAD, disc(0.031, 0.014, at, n(12, 18, 26)), pit);
        put(HEAD, hoop(0.0315, 0.0062, add(at, [0, 0, 0.007]), n(12, 18, 26)), s < 0 ? steel : rust);
        for (let i = 0; i < 3; i++) bolt(HEAD, add(at, [Math.cos(i * 2.1 + 1) * 0.041, Math.sin(i * 2.1 + 1) * 0.041, 0.003]), 0.0058);
      }
      w.lens(HEAD, [-0.038, 0.088, 0.1185], 0.0205, true, 0);
      put(HEAD, knob([0.038, 0.088, 0.119], 0.007, 0.007, 0.004, n(7, 9, 12)), lit(0xff2412, LED));
      scratch(HEAD, [[0.055, 0.112, 0.121], [0.034, 0.1, 0.123], [0.042, 0.08, 0.123], [0.025, 0.066, 0.121]], 0.0022, steel);
      put(HEAD, sheet([[0, 0.03], [0.013, -0.006], [0.004, -0.012], [-0.004, -0.012], [-0.013, -0.006]], 0.006, [0, 0.036, 0.1155], [0, 0, 0], 0), pit);
      // Óleo escorrendo das órbitas.
      for (const [x, l] of [[-0.05, 0.075], [-0.034, 0.05], [0.045, 0.09], [0.03, 0.045]] as const) w.fang(HEAD, [[x, 0.06, 0.117, 0.0042], [x * 1.04, 0.06 - l * 0.6, 0.1205, 0.003], [x * 1.05, 0.06 - l, 0.119, 0.0042]], oil, n(4, 5, 7));
      // Capuz de lona, costurado na testa e rasgado do lado direito.
      c.mass(HEAD, [0, 0.12, -0.03], [0.103, 0.108, 0.115], canvas, { k: 0.04 });
      c.limb(HEAD, [[-0.09, 0.15, 0.06, 0.02], [-0.045, 0.19, 0.103, 0.02], [0.02, 0.203, 0.106, 0.02], [0.07, 0.18, 0.08, 0.016]], canvas, { k: 0.03, smooth: 2 });
      c.limb(HEAD, [[0, 0.1, -0.12, 0.066], [0.01, 0.0, -0.13, 0.056], [0.0, -0.08, -0.12, 0.03]], faded, { k: 0.04, smooth: 2 });
      c.limb(HEAD, [[-0.096, 0.13, 0.05, 0.018], [-0.102, 0.05, 0.05, 0.018], [-0.094, -0.03, 0.06, 0.013], [-0.09, -0.1, 0.07, 0.004]], canvas, { k: 0.025, smooth: 2 });
      for (let i = 0; i < 3; i++) c.limb(HEAD, [[-0.06 + i * 0.05, 0.2, 0.05, 0.007], [-0.05 + i * 0.045, 0.225, -0.03, 0.01], [-0.04 + i * 0.035, 0.18, -0.12, 0.007]], faded, { k: 0.02, smooth: 2 });
      c.mass(HEAD, [0.105, 0.09, 0.0], [0.036, 0.055, 0.055], pit, { k: 0.008, cut: true });
      c.stain(HEAD, [-0.05, 0.2, 0.08], 0.045, oily, 0.85);
      c.stain(HEAD, [-0.1, -0.02, 0.05], 0.05, oily, 0.9);
      c.stain(HEAD, [0.05, 0.19, -0.03], 0.05, navy, 0.85);
      c.bake(n(0.0165, 0.0105, 0.0075), 0.0011, 60, 0.012);
      stitches(HEAD, [[-0.06, 0.18, 0.118], [-0.01, 0.188, 0.126], [0.045, 0.184, 0.114]], n(4, 6, 9), 0.013, 0.002);
      // ── Arcada e goela ───────────────────────────────────────────────────
      const rim = (x: number) => 0.123 - 11 * x * x;
      cable(HEAD, [-0.058, -0.032, 0, 0.032, 0.058].map((x): V3 => [x, -0.036, rim(x)]), 0.0095, iron);
      const many = n(9, 11, 13);
      for (let i = 0; i < many; i++) {
        const x = ((i / (many - 1)) * 2 - 1) * 0.055,
          l = 0.042 + 0.014 * Math.sin(i * 2.7 + 1);
        tooth(HEAD, [x, -0.036, rim(x) + 0.001], [x * 1.04, -0.036 - l, rim(x) + 0.004], 0.0085);
      }
      put(HEAD, box(0.1, 0.09, 0.012, [0, -0.07, 0.0]), pit);
      put(HEAD, disc(0.026, 0.006, [0, -0.068, 0.012], n(9, 14, 20)), lit(0xff2410, MAW));
      put(HEAD, hoop(0.032, 0.005, [0, -0.068, 0.014], n(9, 14, 20)), iron);
      // Afastadores: puxam os cantos da boca e se prendem no aro.
      for (const s of sides) cable(HEAD, [[s * 0.05, -0.058, 0.112], [s * 0.074, -0.052, 0.124], [s * 0.115, -0.012, 0.104], [s * 0.168, 0.09, 0.07], [s * 0.178, 0.135, 0.055]], 0.0052, steel);
      // Aro de tração, preso ao crânio por quatro parafusos, com oito lâmpadas.
      const ring = w.turned([0, 0.135, -0.015], [Math.PI / 2 - 0.16, 0, 0]),
        around = n(20, 32, 44);
      ring.put(HEAD, new T.TorusGeometry(0.205, 0.0125, n(5, 6, 8), around), iron);
      ring.put(HEAD, new T.TorusGeometry(0.205, 0.006, 5, around).translate(0, 0, -0.017), rust);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39,
          at: V3 = [Math.cos(a) * 0.219, Math.sin(a) * 0.219, 0];
        ring.put(HEAD, knob(at, 0.0135, 0.0135, 0.0115, n(6, 8, 10)), i === 1 || i === 6 ? dead : lit(0xff2a16, RING));
        ring.put(HEAD, new T.TorusGeometry(0.0135, 0.0035, 4, n(6, 9, 12)).rotateY(Math.PI / 2).rotateZ(a).translate(Math.cos(a) * 0.214, Math.sin(a) * 0.214, 0), dark);
      }
      for (const a of [0.7, 2.35, 3.9, 5.5]) {
        const x = Math.sin(a),
          z = Math.cos(a),
          y = 0.135 + 0.032 * z;
        put(HEAD, rod([x * 0.236, y, z * 0.246 - 0.015], [x * 0.085, y - 0.002, z * 0.11 - 0.015], 0.0075, 0.0045, 7), steel);
        put(HEAD, rod([x * 0.232, y, z * 0.242 - 0.015], [x * 0.25, y, z * 0.26 - 0.015], 0.0165, 0.0165, 6), iron);
      }
      // Hastes do colete, arrancadas: sobem tortas e terminam em ponta.
      cable(HEAD, [[0.19, -0.06, -0.07], [0.205, 0.14, -0.05], [0.19, 0.26, -0.07], [0.15, 0.36, -0.1]], 0.0085, steel);
      put(HEAD, rod([0.205, 0.11, -0.05], [0.205, 0.165, -0.05], 0.019, 0.019, 8), iron);
    }

    function mandible() {
      const p = (x: number, y: number, z: number): V3 => add([x, y, z], [-HINGE[0], -HINGE[1], -HINGE[2]]),
        rim = (x: number) => 0.112 - 12 * x * x;
      put(JAW, sheet([[-0.05, -0.088], [0.05, -0.088], [0.046, -0.125], [0.024, -0.172], [-0.024, -0.172], [-0.046, -0.125]], 0.024, p(0, 0, 0.108), [0.1, 0, 0], 0.006), iron);
      put(JAW, sheet([[-0.044, -0.095], [0.044, -0.095], [0.03, -0.15], [-0.03, -0.15]], 0.07, p(0, 0, 0.065), [0, 0, 0], 0.008), dark);
      for (const s of sides) {
        put(JAW, sheet([[-0.02, 0.015], [0.018, 0.015], [0.09, -0.085], [0.085, -0.13], [0.04, -0.12], [-0.01, -0.03]], 0.014, p(s * 0.068, 0, 0.02), [0, -Math.PI / 2, 0], 0.004), s < 0 ? iron : rust);
        w.turned([s * 0.077, 0, 0], [0, (s * Math.PI) / 2, 0]).bolt(JAW, [0, 0, 0], 0.017);
        w.piston(JAW, p(s * 0.077, -0.045, 0.035), p(s * 0.045, -0.128, 0.1), 0.007, 0.5);
      }
      for (let i = 0; i < 3; i++) put(JAW, box(0.05 - i * 0.008, 0.004, 0.006, p(0, -0.118 - i * 0.014, 0.121 - i * 0.0014)), pit);
      cable(JAW, [-0.05, -0.028, 0, 0.028, 0.05].map((x): V3 => p(x, -0.089, rim(x))), 0.0085, dark);
      const many = n(8, 10, 12);
      for (let i = 0; i < many; i++) {
        const x = (((i + 0.5) / many) * 2 - 1) * 0.047,
          l = 0.036 + 0.012 * Math.sin(i * 2.3);
        tooth(JAW, p(x, -0.089, rim(x)), p(x * 1.03, -0.089 + l, rim(x) + 0.001), 0.0078);
      }
      sparks(JAW, p(-0.07, -0.1, 0.06), 0.045, [-1, 0, 0.4]);
    }

    function arms() {
      const round = n(7, 10, 14);
      sides.forEach((_, i) => {
        const el = add(ELBOW[i], [-SHOULDER[i][0], -SHOULDER[i][1], -SHOULDER[i][2]]),
          wr = add(WRIST[i], [-ELBOW[i][0], -ELBOW[i][1], -ELBOW[i][2]]),
          along = (v: V3, u: number, x = 0, z = 0): V3 => [v[0] * u + x, v[1] * u, v[2] * u + z];
        w.turned([0, 0, 0.02], [0, 0, 0]).drum(ARM[i], 0.082, 0.12, { cap: i ? dark : pit });
        if (i) {
          // Braço do guincho: ferro nu, com mola e pistão.
          put(ARM[1], rod([0, 0, 0], el, 0.036, 0.032, round), iron);
          w.spring(ARM[1], along(el, 0.18, 0.045, 0.0), along(el, 0.86, 0.04, 0.0), 0.02, 9, 0.005);
          w.piston(ARM[1], along(el, 0.14, -0.045, 0.02), along(el, 0.95, -0.04, 0.02), 0.0165);
        } else {
          c.limb(ARM[0], [[0, 0, 0, 0.078], [...along(el, 0.35, -0.01), 0.072], [...along(el, 0.72), 0.052]] as unknown as Bead[], canvas, { k: 0.04, smooth: 2 });
          c.limb(ARM[0], [[...along(el, 0.1, -0.03, 0.04), 0.024], [...along(el, 0.55, 0.0, 0.04), 0.02]] as unknown as Bead[], faded, { k: 0.03 });
          c.stain(ARM[0], along(el, 0.66), 0.09, oily, 0.85);
          c.bake(n(0.026, 0.0175, 0.012), 0.0016, 34, 0.02);
          for (let k = 0; k < n(4, 6, 8); k++) {
            const a = (k / n(4, 6, 8)) * Math.PI * 2,
              q = along(el, 0.7, Math.cos(a) * 0.046, Math.sin(a) * 0.046);
            put(ARM[0], rod(q, add(q, [Math.cos(a) * 0.01, -0.05 - 0.05 * rnd(), Math.sin(a) * 0.01]), 0.022, 0.001, 4), canvas);
          }
          gash(ARM[0], along(el, 0.36, -0.01, 0.076), 0.04, [0.05, -0.1, 0.4]);
          put(ARM[0], rod(along(el, 0.6), el, 0.034, 0.03, round), iron);
          cable(ARM[0], [along(el, 0.62, -0.05, 0), along(el, 0.85, -0.075, 0.01), add(el, [-0.045, -0.03, 0.02])], 0.009, red);
        }
        w.turned([0, 0, 0.0], [0, 0, 0]).drum(FORE[i], 0.054, 0.1, { many: n(0, 5, 6) });
        for (const [x, r, tone] of [[-0.018, 0.017, steel], [0.02, 0.014, iron]] as const) put(FORE[i], rod(along(wr, 0.02, x), along(wr, 0.98, x * 0.7), r, r * 0.9, round), tone);
      });
      // ── Antebraço esquerdo: o frasco e a mão de agulhas ──────────────────
      const wr = add(WRIST[0], [-ELBOW[0][0], -ELBOW[0][1], -ELBOW[0][2]]),
        at = (u: number, x = 0, z = 0): V3 => [wr[0] * u + x, wr[1] * u, wr[2] * u + z];
      put(FORE[0], rod(at(0.28, 0, 0.055), at(0.72, 0, 0.055), 0.029, 0.029, n(9, 14, 20)), dead);
      put(FORE[0], rod(at(0.42, 0, 0.0555), at(0.71, 0, 0.0555), 0.0305, 0.0305, n(9, 14, 20)), lit(0x7a0d06, CORE));
      for (const u of [0.26, 0.5, 0.73]) put(FORE[0], rod(at(u, 0, 0.055), at(u + 0.035, 0, 0.055), 0.036, 0.036, n(9, 14, 20)), steel);
      cable(FORE[0], [at(0.76, 0, 0.055), at(0.86, -0.02, 0.06), at(1.02, -0.03, 0.02)], 0.007, crimson);
      cable(FORE[0], [at(0.02, -0.04, 0.02), at(0.25, -0.075, 0.03), at(0.6, -0.05, 0.0), at(0.98, -0.03, -0.01)], 0.009, red);
      put(HAND[0], box(0.14, 0.085, 0.055, [0, -0.06, 0]), iron);
      put(HAND[0], box(0.115, 0.03, 0.068, [0, -0.018, 0]), dark);
      for (const x of [-0.045, 0.045]) bolt(HAND[0], [x, -0.062, 0.03], 0.01);
      for (const { fan, long, root, tip, n: k } of fingers) {
        const x = Math.sin(fan) * long,
          y = -Math.cos(fan) * long;
        put(root, knob([0, 0, 0], 0.0175, 0.0175, 0.0175, n(6, 8, 10)), dark);
        put(root, rod([0, 0, 0], [x, y, 0], 0.0135, 0.011, n(5, 7, 9)), steel);
        put(tip, knob([0, 0, 0], 0.015, 0.015, 0.015, n(6, 8, 10)), dark);
        put(tip, rod([0, 0, 0], [fan * 0.02, -0.07, 0], 0.011, 0.009, n(5, 7, 9)), k === 1 ? dead : iron);
        put(tip, rod([fan * 0.02, -0.065, 0], [fan * 0.05, -0.21, 0.0], 0.0048, 0.0006, n(4, 5, 7)), blade);
      }
      // ── Antebraço direito: o guincho com a corrente enrolada ─────────────
      const winch = w.turned(at(0.42, 0.0, 0.0).map((v, k) => (k ? v : -v)) as unknown as V3, [0, 0, 0]);
      for (const z of [-0.075, 0.075]) winch.put(FORE[1], disc(0.092, 0.014, [0, 0, z], n(14, 20, 30)), iron);
      winch.put(FORE[1], disc(0.05, 0.14, [0, 0, 0], n(10, 14, 20)), dark);
      winch.gear(FORE[1], [0, 0, 0.096], 0.058, 12, 0.016, rust, 4);
      const turns = n(25, 33, 41);
      const coil: V3[] = Array.from({ length: turns }, (_, i) => {
        const u = i / (turns - 1),
          a = u * Math.PI * 8;
        return [Math.cos(a) * 0.066, Math.sin(a) * 0.066, -0.055 + u * 0.11];
      });
      winch.links(FORE[1], coil, 0.0155);
      winch.links(FORE[1], [[0.066, 0, 0.055], [0.06, -0.1, 0.05], [0.02, -0.26, 0.0], [0, -0.33, 0.0]], 0.0165);
      put(FORE[1], box(0.03, 0.03, 0.1, [0.075, -0.16, 0.055]), yellow);
      cable(FORE[1], [[0.045, 0.0, 0.03], [0.1, -0.08, 0.04], [0.09, -0.3, 0.09], [0.03, -0.5, 0.14]], 0.009, gold);
      // Mão fechada em volta da guia da corrente.
      put(HAND[1], box(0.12, 0.07, 0.07, [0, -0.04, 0]), iron);
      put(HAND[1], new T.TorusGeometry(0.036, 0.012, n(5, 6, 8), n(10, 14, 20)).rotateX(Math.PI / 2).translate(0, -0.125, 0), steel);
      for (let k = 0; k < 4; k++) {
        const x = -0.045 + k * 0.03;
        put(HAND[1], tube([[x, -0.07, 0.03], [x, -0.12, 0.058], [x, -0.165, 0.03], [x * 0.9, -0.15, -0.015]], 0.012, n(5, 7, 9), n(5, 8, 10)), k % 2 ? iron : steel);
      }
      put(HAND[1], tube([[-0.055, -0.05, -0.01], [-0.075, -0.1, -0.02], [-0.03, -0.14, -0.045]], 0.0135, n(5, 7, 9), n(4, 6, 8)), iron);
    }

    function legs() {
      sides.forEach((s, i) => {
        const round = n(7, 10, 14),
          knee: V3 = [s * 0.04, -0.6, 0.13],
          ankle: V3 = [-s * 0.01, -0.615, -0.11],
          on = (v: V3, u: number, x = 0, z = 0): V3 => [v[0] * u + x, v[1] * u, v[2] * u + z];
        // Coxa: a da esquerda enfaixada em lona, a da direita com caneleira de ferro.
        if (!i) {
          c.limb(LEG[0], [[0, -0.03, 0.0, 0.085], [...on(knee, 0.4), 0.078], [...on(knee, 0.74), 0.056]] as unknown as Bead[], canvas, { k: 0.05, smooth: 2 });
          for (let k = 0; k < 4; k++) c.limb(LEG[0], [[...on(knee, 0.16 + k * 0.15, -0.076 + k * 0.004, 0.0), 0.014], [...on(knee, 0.2 + k * 0.15, 0, 0.078 - k * 0.004), 0.015], [...on(knee, 0.24 + k * 0.15, 0.074 - k * 0.004, 0.0), 0.012]] as unknown as Bead[], faded, { k: 0.016, smooth: 2 });
          c.stain(LEG[0], on(knee, 0.7), 0.1, oily, 0.85);
          c.bake(n(0.028, 0.0185, 0.013), 0.0018, 32, 0.02);
          gash(LEG[0], on(knee, 0.45, 0, 0.078), 0.05, [0.2, 0, 0.4]);
        } else {
          put(LEG[1], rod([0, 0, 0], knee, 0.046, 0.04, round), iron);
          put(LEG[1], sheet([[-0.055, 0.02], [0.055, 0.02], [0.062, -0.14], [0.034, -0.34], [-0.034, -0.34], [-0.062, -0.14]], 0.022, on(knee, 0.16, 0, 0.055), [-0.21, 0, 0.06], 0.006), dark);
          for (let k = 0; k < 3; k++) put(LEG[1], box(0.09 - k * 0.006, 0.016, 0.006, on(knee, 0.3 + k * 0.1, 0, 0.071), [-0.21, 0, 0.5]), yellow);
        }
        put(LEG[i], rod(on(knee, 0.55), knee, 0.036, 0.034, round), iron);
        w.piston(LEG[i], on(knee, 0.12, s * 0.055, -0.045), on(knee, 0.97, s * 0.03, -0.045), 0.0175);
        cable(LEG[i], [on(knee, 0.2, -s * 0.07, 0.02), on(knee, 0.6, -s * 0.095, 0.04), add(knee, [-s * 0.05, -0.04, 0.03])], 0.0105, i ? red : gold);
        // Joelho e canela: hastes finas de perna de pau.
        w.turned([0, 0, 0.012], [0, 0, 0]).drum(SHIN[i], 0.066, 0.1, { many: n(0, 5, 6) });
        bolt(SHIN[i], [0, 0, 0.07], 0.022);
        put(SHIN[i], rod([0, 0, 0], on(ankle, 0.55), 0.036, 0.032, round), iron);
        put(SHIN[i], rod(on(ankle, 0.5), ankle, 0.023, 0.023, round), steel);
        w.piston(SHIN[i], on(ankle, 0.07, 0, -0.045), on(ankle, 0.95, 0, -0.036), 0.0135, 0.45);
        cable(SHIN[i], [[s * 0.05, 0.0, 0.03], on(ankle, 0.25, s * 0.08, 0.03), on(ankle, 0.6, s * 0.05, 0.01), on(ankle, 0.97, s * 0.025, 0.01)], 0.0095, i ? blue : red);
        // Grilhão, com um elo que sobrou.
        const cuff = w.turned(on(ankle, 0.8), [0.17, 0, 0]);
        cuff.put(SHIN[i], new T.CylinderGeometry(0.043, 0.045, 0.05, n(10, 16, 22)), rust);
        for (const y of [-0.025, 0.025]) cuff.put(SHIN[i], new T.TorusGeometry(0.044, 0.006, 5, n(10, 16, 22)).rotateX(Math.PI / 2).translate(0, y, 0), iron);
        cuff.links(SHIN[i], [[s * 0.052, 0.0, 0.0], [s * 0.066, -0.05, 0.005], [s * 0.062, -0.1, 0.0]], 0.0135);
        // Pé: chapa comprida e três garras.
        put(PAW[i], sheet([[-0.052, 0.04], [0.052, 0.04], [0.074, SOLE + 0.012], [-0.074, SOLE + 0.012]], 0.12, [0, 0, 0.0], [-0.2, 0, 0], 0.01), iron);
        put(PAW[i], box(0.13, 0.026, 0.2, [0, SOLE + 0.014, 0.03]), dark);
        for (const x of [-0.035, 0.035]) bolt(PAW[i], [x, -0.02, 0.076], 0.01);
        for (const [x, turn] of [[-0.048, -0.24], [0, 0], [0.048, 0.24]] as const) {
          const tip = (d: number, y: number): V3 => [x + Math.sin(turn) * d, y, Math.cos(turn) * d];
          w.fang(TOE[i], [[...tip(-0.03, 0.006), 0.026], [...tip(0.07, 0.008), 0.022], [...tip(0.17, -0.024), 0.003]] as unknown as Bead[], blade, n(5, 6, 8));
        }
      });
    }

    /** Avental em tiras, chaves, ferramentas, soro e a etiqueta de triagem. */
    function drapes() {
      ropes.forEach(({ a, b, fall, r, tone }, i) => {
        const [x, , z] = f.place(a),
          [x2, , z2] = f.place(b),
          low = fall * 0.7,
          end: V3 = [0.016 * Math.sin(i * 2.1), -low, 0.01];
        cable(a, [[0, 0.06, -0.06], [0, 0, 0], [0.016 * Math.sin(i * 1.7), -fall * 0.5, 0.03], [x2 - x, -fall, z2 - z]], r, tone);
        put(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-0.016 * Math.sin(i * 1.7), -low * 0.5, 0.01], end], r, tone);
        w.frayed(b, end, r, i === 1);
        if (!i) sparks(b, add(end, [0, -0.07, 0]), 0.06, [0, -0.6, 0.2]);
      });
      skirt.forEach((id, i) => {
        const l = [0.42, 0.3, 0.46, 0.34][i];
        rag(id, [0, 0.02, 0], 0.066, l, n(2, 3, 3), [canvas, navy, faded, canvas][i], [-0.06, 0, 0]);
        if (detail) scratch(id, [[-0.02, -l * 0.3, 0.008], [0.012, -l * 0.42, 0.01]], 0.0032, crimson);
      });
      coat.forEach((id, i) => rag(id, [0, 0.03, 0], 0.095, [0.7, 0.56, 0.78][i], n(2, 3, 4), i === 1 ? navy : oily, [0.05, Math.PI, 0]));
      // Molho de chaves das celas.
      put(keys, new T.TorusGeometry(0.03, 0.0036, 5, n(10, 14, 20)).translate(0, -0.03, 0.012), rust);
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.34,
          l = 0.075 + 0.012 * (i % 3),
          to = (d: number, o = 0): V3 => [Math.sin(a) * (0.03 + d) + Math.cos(a) * o, -0.03 - Math.cos(a) * (0.03 + d), 0.012 + 0.004 * (i % 2)];
        put(keys, rod(to(0), to(l), 0.004, 0.004, 5), i % 2 ? steel : rust);
        for (const d of [0.68, 0.9]) put(keys, rod(to(l * d), to(l * d, 0.017), 0.0036, 0.0036, 4), i % 2 ? steel : rust);
      }
      // Cutelo e serra de osso, no cinto.
      put(belt[0], rod([0, 0.02, 0], [0, -0.13, 0], 0.015, 0.015, n(6, 8, 10)), oily);
      put(belt[0], sheet([[-0.035, 0.085], [0.045, 0.085], [0.055, -0.08], [0.02, -0.095], [-0.035, -0.085]], 0.007, [0, -0.21, 0.01], [0, -Math.PI / 2, 0], 0.002), steel);
      put(belt[1], tube([[0, 0.02, 0], [0, -0.1, 0], [0, -0.14, -0.03]], 0.0125, n(5, 6, 8)), oily);
      put(belt[1], tube([[0, -0.12, -0.03], [0, -0.17, -0.055], [0, -0.38, -0.055], [0, -0.42, -0.02]], 0.007, n(4, 5, 7)), steel);
      put(belt[1], box(0.003, 0.3, 0.022, [0, -0.27, 0]), steel);
      for (let i = 0; i < n(5, 9, 13); i++) put(belt[1], rod([0, -0.13 - i * (0.27 / n(4, 8, 12)), 0.009], [0, -0.136 - i * (0.27 / n(4, 8, 12)), 0.023], 0.006, 0.0008, 4), rust);
      // Bolsas de soro com óleo dentro: uma cheia, uma murcha, com a mangueira solta.
      drip.forEach((id, i) => {
        const h = i ? 0.12 : 0.17;
        put(id, sheet([[-0.018, 0], [0.018, 0], [0.045, -0.03], [0.047, -h], [0.014, -h - 0.03], [-0.014, -h - 0.03], [-0.047, -h], [-0.045, -0.03]], i ? 0.016 : 0.036, [0, 0, 0], [0, 0, 0], i ? 0.005 : 0.014), card);
        put(id, sheet([[-0.044, -h * (i ? 0.72 : 0.36)], [0.044, -h * (i ? 0.72 : 0.36)], [0.041, -h], [0.012, -h - 0.022], [-0.012, -h - 0.022], [-0.041, -h]], i ? 0.019 : 0.04, [0, 0, 0], [0, 0, 0], 0.004), oil);
        cable(id, [[0, -h - 0.02, 0], [0.02, -h - 0.12, 0.02], [i ? 0.05 : 0.07, -h - 0.26, 0.05], [i ? 0.02 : 0.1, -h - 0.36, 0.08]], 0.0055, i ? card : red);
      });
      // Etiqueta de triagem presa no aro: a faixa de baixo é a preta.
      scratch(tag, [[0, 0, 0], [0.004, -0.06, 0]], 0.0022, card);
      put(tag, box(0.052, 0.09, 0.004, [0, -0.1, 0]), card);
      put(tag, box(0.052, 0.022, 0.0055, [0, -0.112, 0]), red);
      put(tag, box(0.052, 0.022, 0.0055, [0, -0.134, 0]), black);
    }

    /** Corrente e o gancho do tamanho de um antebraço. */
    function hook() {
      chain(c, links, GAP, 0.0205, steel, rust);
      const id = links[LINKS - 1];
      put(id, rod([0, 0.03, 0], [0, -0.1, 0], 0.017, 0.015, n(7, 10, 14)), iron);
      put(id, new T.TorusGeometry(0.026, 0.009, n(5, 6, 8), n(9, 13, 18)).rotateY(0.4).translate(0, 0.03, 0), steel);
      w.fang(id, [[0, -0.08, 0, 0.0155], [0.0, -0.17, 0, 0.017], [0.03, -0.255, 0, 0.0175], [0.095, -0.285, 0, 0.017], [0.15, -0.245, 0, 0.0145], [0.165, -0.17, 0, 0.0095], [0.158, -0.115, 0, 0.0014]], blade, n(6, 9, 12));
      put(id, rod([0, -0.02, -0.055], [0, -0.02, 0.055], 0.013, 0.013, 7), yellow);
      // Pedaço do uniforme de quem ele puxou por último.
      rag(id, [0.12, -0.27, 0.01], 0.035, 0.13, 2, navy, [0, 0.3, 0.15]);
      rag(id, [0.095, -0.28, -0.008], 0.028, 0.09, 2, canvas, [0, -0.4, -0.1]);
    }
  }

  const anchor = new T.Vector3(),
    behind = new T.Vector3(),
    pinned = new T.Vector3(),
    claw = f.bones[HAND[0]],
    fist = f.bones[HAND[1]],
    heart = f.bones[HEART],
    siren = f.bones[SIREN],
    neck = f.bones[NECK],
    doors = DOOR.map((id) => f.bones[id]);
  // O refletor gira solto: para onde parar, parou.
  siren.name = "solto";
  let ajar = 0.2,
    /** Batida da sirene neste quadro: a luz e as grades seguem a mesma. */
    thump = 0,
    /** O que o prenúncio da onda já adiantou da batida. */
    rush = 0;
  // Alto demais para o próprio peso: passos compridos de perna de pau, o tronco vem
  // depois e a cabeça, presa no aro, quase não mexe. A corrente puxa o ombro.
  const stride = new Stride(f, rig, { chest: CHEST, loin: LOIN, leg: LEG, shin: SHIN, paw: PAW, toe: TOE }, {
    side: 0.16, ankle: -SOLE, ball: 0.14, heel: 0.07, lame: 0, limp: 0.18,
    lean: [0.02, 0.07, 0.2], chest: [0.05, 0.1, 0.22], prey: 0.16, low: [0.015, 0.03, 0.05],
    over: 0.07, roll: 0.13, hip: 0.15, shoulder: 0.2, jolt: 0.85, heave: 0.5, idle: 0.8, knee: 0.12, nod: 0.45,
    arms: [
      { hang: [0.05, 0.02, -0.12], out: [0.09, 0.12, 0.2], bend: [-0.12, -0.2, -0.5], swing: 0.36, late: 0.16, grope: 1 },
      { hang: [0.1, 0.2, 0.14], out: [0.1, 0.13, 0.18], bend: [-0.24, -0.26, -0.34], swing: 0.12 },
    ],
  });
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.28);
    const free = b.kill ? 0 : 1;
    neck.rotation.set(rig.head.rotation.x * 0.4 * free, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free);
    // Tum-tum: a sirene acende e as grades estremecem antes de cada onda.
    rush += 1.4 * b.omen * b.dt;
    const beat = (b.calm ? 0.7 * b.t : 1.15 * b.t + 0.9 * b.chase + rush) % 1;
    thump = Math.exp(-(((beat - 0.12) / 0.07) ** 2)) + 0.7 * Math.exp(-(((beat - 0.34) / 0.08) ** 2));
    heart.scale.setScalar(1 + 0.015 * thump + 0.12 * b.omen);
    siren.rotation.y += b.dt * (1.5 + 2.5 * b.alert + 6 * b.hunt + 14 * b.omen + (b.kill ? 12 : 0)) * (1 - stride.daze) * (b.calm ? 0.5 : 1);
    const want = 0.1 + 0.12 * b.hunt + 0.62 * b.omen + 0.3 * b.wind + 0.35 * b.voice - 0.24 * b.snap;
    // Na morte as costelas são a porta da cela: abrem inteiras e trancam.
    if (b.kill) ajar = -0.34 + 1.35 * b.kill.pose.gate;
    else ajar += (want - ajar) * (1 - Math.exp(-b.dt * 9));
    doors.forEach((d, i) => (d.rotation.y = sides[i] * (ajar + 0.025 * thump + 0.02 * Math.sin(b.t * 1.7 + i) + 0.5 * Math.max(0, -stride.gait.jolt))));
    // Agulhas: um dedo de cada vez, como quem escolhe a veia; na caça abrem.
    const k = T.MathUtils.clamp(0.4 - 0.5 * b.hunt - 0.3 * b.wind + 0.75 * b.snap + (b.kill ? 0.25 : 0), -0.25, 1.1);
    for (const { root, tip, n } of fingers) {
      const own = k + (0.13 * Math.sin(b.t * 2.1 + n * 1.4) + 0.05 * Math.sin(b.t * 17 + n) * b.hunt) * (b.calm ? 0.5 : 1) * free;
      f.bones[root].rotation.x = 0.7 * own;
      f.bones[tip].rotation.x = 0.85 * own;
    }
    claw.rotation.x = 0.12 - 0.35 * b.hunt + 0.2 * b.snap;
    fist.rotation.x = 0.15 * b.drive;
    // As tiras do avental saem da frente das coxas.
    coat.forEach((id, i) => {
      const back = Math.max(0, i === 0 ? stride.thigh[0] : i === 2 ? stride.thigh[1] : 0.6 * Math.max(...stride.thigh));
      f.bones[id].rotation.x = Math.max(f.bones[id].rotation.x, 0.9 * back);
    });
    skirt.forEach((id, i) => (f.bones[id].rotation.x = Math.min(f.bones[id].rotation.x, 0.95 * Math.min(0, stride.thigh[i < 2 ? 0 : 1]))));
  }
  function settle(b: Beat) {
    droop([f.bones[tag]]);
    const root = rig.body.parent!;
    root.updateWorldMatrix(true, true);
    grip.getWorldPosition(anchor);
    behind.set(0.25, 0, -1).transformDirection(root.matrixWorld);
    behind.y = 0;
    behind.normalize();
    const tool = b.kill?.pose.tool;
    if (tool && tool.w > 0) {
      const { x, z, dx, dz } = b.kill!.stage;
      pinned.set(x - dz * tool.x + dx * tool.z, tool.y, z + dx * tool.x + dz * tool.z);
      tether.update(anchor, b.floor, b.dt, behind, { at: pinned, w: tool.w });
    } else tether.update(anchor, b.floor, b.dt, behind);
  }
  const palm = (i: number, y: number) => new T.Vector3(WRIST[i][0] - ELBOW[i][0], WRIST[i][1] - ELBOW[i][1] + y, WRIST[i][2] - ELBOW[i][2]);
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: palm(0, -0.17), bend: new T.Vector3(-1, -0.35, -0.3) },
      right: { joints: [f.bones[ARM[1]], f.bones[FORE[1]]], tip: palm(1, -0.13), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(-0.038, 0.088, 0.14),
    rooted: true,
    gait: stride.gait,
    walk: (b) => void stride.walk(b),
    tread: (b) => stride.tread(b),
    flex,
    settle,
    drag: () => tether.scrape,
    glow(i, b) {
      const base = shine(i, b, stride.daze);
      // A onda se anuncia: a sirene e o aro acendem juntos antes de ela sair.
      if (i + 1 === CORE) return b.calm ? 0.6 + 0.35 * thump : (0.45 + 0.7 * thump + 0.35 * b.hunt + 2.4 * b.omen) * (1 - 0.85 * stride.daze);
      if (i + 1 === RING) return base + 2.6 * b.omen;
      return base;
    },
  };
}
