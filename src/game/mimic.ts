import * as T from "three";
import type { Maul } from "./maul";
import { onStage, type Stage } from "./mauler";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Stride } from "./stride";
import { Frame, SOLE, add, dice, drool, droop, knob, rod, tube, type Beast, type Beat, type Detail, type Rig } from "./beast";
import { CORE, EYE, LED, MAW, black, blade, blue, box, canvas, card, crimson, dark, dead, disc, faded, gold, hoop, hull, iron, likeness, lit, navy, oil, oily, pit, red, rust, sheet, shine, steel, stutter, works, yellow } from "./works";

// Mímico: o recepcionista do Arquivo. Um boneco de ventríloquo do tamanho de gente,
// de plástico creme, com o rosto da Kai aparafusado na frente do crânio de aço. O
// gravador de rolo no peito guarda as vozes que ele repete pela corneta do ombro. A
// mão direita foi trocada por uma tesoura de motor; a esquerda tem um bisturi em
// cada dedo.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   esquerda — inteiro: paletó azul, corneta, cabelo, mão de bisturis, sapato;
//   direita  — desmontado: casca quebrada, microfone, tesoura, perna de ferro.

const cream: Tone = { color: 0x857a66, channel: -1, finish: [0, 0.42] },
  worn: Tone = { color: 0x5d5342, channel: -1, finish: [0, 0.62] },
  skin: Tone = { color: 0x9a8773, channel: -1, finish: [0, 0.33] },
  umber: Tone = { color: 0x4f3c2e, channel: -1, finish: [0, 0.4] },
  lips: Tone = { color: 0x7d1b20, channel: -1, finish: [0, 0.25] },
  shadow: Tone = { color: 0x2a1c22, channel: -1, finish: [0, 0.5] },
  grime: Tone = { color: 0x2b241a, channel: -1, finish: [0, 0.7] },
  hollow: Tone = { color: 0x070607, channel: -1, finish: [0, 0.9] },
  hair: Tone = { color: 0x050506, channel: -4, finish: [0, 0.4] },
  patent: Tone = { color: 0x0b0b0d, channel: -1, finish: [0.1, 0.2] },
  tape: Tone = { color: 0x1d120c, channel: -1, finish: [0.3, 0.22] },
  brass: Tone = { color: 0x7d6426, channel: -1, finish: [0.75, 0.42] },
  silk: Tone = { color: 0x560e12, channel: -4, finish: [0, 0.7] };
/** Em que ângulo da cabeça cada mecha nasce (0 é a testa). */
const MESH = [-0.95, -1.55, -2.2, -2.85, -3.5, -4.15];
/** Do desenho do rosto ao espaço da cabeça. */
const SIZE: V3 = [0.9, 1.02, 0.98],
  SHIFT: V3 = [0.0035, 0.041, 0.0055],
  p = (x: number, y: number, z: number): V3 => [x * SIZE[0] + SHIFT[0], y * SIZE[1] + SHIFT[1], z * SIZE[2] + SHIFT[2]],
  q = (x: number, y: number, z: number): V3 => [x * SIZE[0], y * SIZE[1], z * SIZE[2]],
  b4 = (x: number, y: number, z: number, r: number) => [...p(x, y, z), r] as unknown as Bead;
/** Ponto do couro cabeludo onde o cabelo passa a cair solto. */
const strand = (a: number, y: number): V3 => [Math.sin(a) * 0.099 + 0.0035, 0.041 + y * 1.02, Math.cos(a) * 0.146 - 0.018];
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, 0.0093, 0.0118];
/** Do punho ao eixo da tesoura, e o comprimento das lâminas. */
const PIVOT: V3 = [0, -0.17, 0],
  BLADE = 0.62;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * Mecha comprida e molhada, em fios que se juntam na ponta. `path` no espaço do
 * osso que a balança.
 */
function lock(c: Clay, id: number, path: V3[], tone: Tone, seed: number, { n = 12, wide = 0.016, thin = 0.0011, tip = 0.35 } = {}) {
  const rnd = dice(seed),
    line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
    steps = Math.max(5, path.length + 2);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2,
      out = Math.sqrt(rnd()) * wide,
      end = 0.72 + 0.28 * rnd(),
      wave = rnd() * 6;
    const pts = Array.from({ length: steps + 1 }, (_, k): V3 => {
      const u = (k / steps) * end,
        q = line.getPoint(u),
        w = out * (1 - (1 - tip) * u) * (1 + 0.25 * Math.sin(u * 9 + wave));
      return [q.x + Math.cos(a + u) * w, q.y, q.z + Math.sin(a + u) * w * 0.6];
    });
    c.solid(id, tube(pts, thin * (0.7 + 0.6 * rnd()), 3, steps * 2), tone);
  }
}

export function mimic(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.62, 0.12];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.06, -0.06, true),
    LOIN = f.joint(BODY, 0, -0.18, -0.04, true),
    NECK = f.joint(CHEST, 0, 0.44, -0.05, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    MASK = f.joint(HEAD, ...H, H),
    // Mechas em volta da cabeça, cada uma presa na altura da têmpora.
    LOCKS = MESH.map((a, i) => f.hang(MASK, add(H, strand(a, 0.1)), [0.05, 0.04, 0.06], 1.5, i * 1.3, 0.2, 0.05, H)),
    DECK = f.joint(CHEST, 0.012, 0.235, 0.078),
    REELS = [-1, 1].map((s) => f.joint(DECK, 0.012 + s * 0.05, 0.252, 0.108)),
    NEEDLE = f.joint(DECK, 0.067, 0.176, 0.112),
    HORN = f.joint(CHEST, -0.2, 0.49, -0.11),
    MIC = f.joint(CHEST, 0.29, 0.6, 0.1);
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [],
    HAND: number[] = [];
  // Ombro esquerdo mais alto: a corneta foi aparafusada torta.
  const SHOULDER = sides.map((s): V3 => [s * 0.255, s < 0 ? 0.43 : 0.37, -0.06]),
    EL = sides.map((s): V3 => [s * 0.095, -0.45, -0.04]),
    WR = sides.map((s): V3 => [s * 0.01, -0.41, 0.13]);
  sides.forEach((s, i) => {
    const leg = f.joint(BODY, s * 0.12, -0.28, -0.04),
      shin = f.joint(leg, s * 0.15, -0.88, 0.07),
      paw = f.joint(shin, s * 0.15, -1.485, -0.03),
      arm = f.joint(CHEST, ...SHOULDER[i]),
      elbow = add(SHOULDER[i], EL[i]),
      fore = f.joint(arm, ...elbow);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    TOE.push(f.joint(paw, s * 0.155, -1.485 + SOLE + 0.03, 0.11));
    ARM.push(arm);
    FORE.push(fore);
    HAND.push(f.joint(fore, ...add(elbow, WR[i])));
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  });
  // Mão de bisturis: palma para a coxa. Dobrar é girar Z para o positivo.
  const wrist = f.place(HAND[0]),
    fingers = (
      [
        [-0.05, -0.2, 0.085],
        [-0.017, -0.06, 0.1],
        [0.017, 0.08, 0.098],
        [0.05, 0.22, 0.08],
      ] as const
    ).map(([z, fan, long], n) => {
      const root = add(wrist, [0, -0.125, z]),
        id = f.joint(HAND[0], ...root),
        way: V3 = [0, -Math.cos(fan), Math.sin(fan)];
      return { n, way, long, root: id, tip: f.joint(id, ...add(root, [0, way[1] * long, way[2] * long])) };
    }),
    THUMB = f.joint(HAND[0], ...add(wrist, [0.012, -0.05, 0.06]));
  const BLADES = [0, 1].map(() => f.joint(HAND[1], ...add(f.place(HAND[1]), PIVOT)));

  // ── O que balança: fita, cabos do rombo, rostos, saia, lenço e as abas ─────
  const ropes = ([[0.11, -0.1, 0.06, 0.24, 0.017, red], [0.075, -0.14, 0.075, 0.3, 0.013, black]] as const).map(([x, y, z, fall, r, tone], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.3 + i * 0.3, i * 2.1, 0.3, 0.1),
      b = f.hang(a, [x + 0.02 - i * 0.03, y - fall, z + 0.03], [0.18, 0.1, 0.15], 1.4 + i * 0.3, i * 2.1 - 0.9, 0.4, 0.16);
    return { a, b, fall, r, tone };
  });
  const tapes = [-0.055, 0.02, 0.08].map((x, i) => f.hang(DECK, [x, 0.17, 0.115], [0.14, 0.2, 0.16], 1.9 + i * 0.35, i * 2.3, 0.4, 0.1)),
    faces = ([[-0.155, 0.045, 0.4], [0.055, 0.105, 2.2], [0.175, 0.01, 3.7]] as const).map(([x, z, phase]) => f.hang(BODY, [x, -0.285, z], [0.1, 0.16, 0.08], 1.5, phase, 0.4, 0.05)),
    skirt = [-0.12, -0.035, 0.055, 0.13].map((x, i) => f.hang(BODY, [x, -0.31, 0.085 - Math.abs(x) * 0.35], [0.07, 0.05, 0.05], 1.1 + i * 0.13, i * 1.3, 0.34, 0.05)),
    tails = [-0.13, -0.03, 0.08].map((x, i) => f.hang(BODY, [x, -0.24, -0.165 + Math.abs(x) * 0.3], [0.12, 0.05, 0.05], 1 + i * 0.12, i * 1.7 + 0.6, 0.45, 0.06)),
    scarf = f.hang(CHEST, [-0.06, 0.45, 0.07], [0.12, 0.1, 0.1], 1.5, 1.2, 0.35, 0.05);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [],
    ([[-0.03, 0.26], [0.022, 0.4]] as const).map(([x, length]) => ({ at: add(H, [x, -0.098, 0.108]), out: [0, 0, 1] as V3, length })),
    { slime: oil, blood: oil },
    0.32,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from, true),
      w = works(c, detail, 0x3c77),
      { n, rnd, put, cable, scratch, sparks, stitches, gash, rag, bolt, tooth } = w,
      round = n(6, 9, 13);
    trunk();
    jacket();
    waist();
    neck();
    deck();
    horn();
    skull();
    mandible();
    mask();
    arms();
    shears();
    legs();
    drapes();
    wet.carve(c);
    return c.finish();

    /** Casca de manequim, arrombada do lado direito, com a armação aparecendo. */
    function trunk() {
      c.mass(CHEST, [0, 0.21, -0.065], [0.18, 0.26, 0.12], cream, { k: 0.05 });
      c.limb(CHEST, [[-0.235, 0.43, -0.06, 0.06], [-0.1, 0.455, -0.08, 0.066], [0.1, 0.42, -0.08, 0.066], [0.235, 0.37, -0.06, 0.06]], cream, { k: 0.05, smooth: 3 });
      // Emenda das duas metades do molde e o rombo.
      c.limb(CHEST, [[0.0, 0.5, 0.03, 0.005], [0.0, 0.32, 0.066, 0.005], [0.0, -0.05, 0.06, 0.005]], hollow, { k: 0.004, cut: true, smooth: 2 });
      c.mass(CHEST, [0.17, 0.12, 0.045], [0.1, 0.125, 0.115], hollow, { k: 0.006, cut: true, turn: [0, 0, 0.3] });
      c.mass(CHEST, [0.12, 0.0, 0.06], [0.08, 0.07, 0.09], hollow, { k: 0.006, cut: true });
      c.mass(CHEST, [0.205, 0.26, 0.02], [0.04, 0.05, 0.07], hollow, { k: 0.006, cut: true });
      c.stain(CHEST, [0.12, 0.2, 0.05], 0.12, grime, 0.9);
      c.stain(CHEST, [-0.05, 0.42, 0.02], 0.08, worn, 0.8);
      c.stain(CHEST, [0.12, 0.4, -0.02], 0.07, grime, 0.7);
      c.stain(CHEST, [0, 0.0, 0.05], 0.12, grime, 0.9);
      const at = c.touch(CHEST, [0.112, 0.362, 0.25], [0.112, 0.362, -0.1]);
      c.bake(n(0.03, 0.0205, 0.0155), 0.001, 24, 0.03);
      const tin = w.turned(at, [-0.36, 0.5, 0]);
      tin.put(CHEST, sheet([[-0.056, 0.034], [0.056, 0.034], [0.056, -0.034], [-0.056, -0.034]], 0.009, [0, 0, 0.004], [0, 0, 0], 0.004), dark);
      tin.stencil(CHEST, [0, 0, 0.0105], "04", 0.054, yellow, 0.005);
      for (const x of [-0.047, 0.047]) tin.bolt(CHEST, [x, 0, 0.009], 0.0058);
      // Rachaduras que saem do rombo.
      const run = (points: [number, number][]) => scratch(CHEST, points.map(([x, y]): V3 => {
        const z = 0.12 * Math.sqrt(Math.max(0, 1 - (x / 0.18) ** 2 - ((y - 0.21) / 0.26) ** 2)) - 0.065;
        return [x, y, z + 0.001];
      }), 0.0028, hollow);
      run([[0.135, 0.27], [0.12, 0.31], [0.13, 0.335], [0.105, 0.38]]);
      run([[0.09, 0.06], [0.055, 0.075], [0.04, 0.05], [-0.01, 0.07], [-0.03, 0.04]]);
      // Lá dentro: coluna, engrenagens do gravador e fiação.
      for (let i = 0; i < 3; i++) put(CHEST, tube([[0.02, 0.21 - i * 0.07, 0.0], [0.13, 0.2 - i * 0.07, 0.015], [0.165, 0.18 - i * 0.07, -0.05]], 0.0085, n(4, 6, 8), n(5, 8, 12)), i === 1 ? rust : steel);
      w.turned([0.115, 0.15, 0.0], [0, 0.5, 0]).gear(CHEST, [0, 0, 0], 0.045, 14, 0.012, brass, 5);
      w.turned([0.13, 0.075, 0.012], [0, 0.6, 0]).gear(CHEST, [0, 0, 0], 0.03, 10, 0.012, iron);
      w.turned([0.1, 0.02, 0.0], [0, 0.45, 0]).tray(CHEST, [0, 0, 0], 0.12, 0.034, 0.03, 1, n(3, 4, 6), 0.1);
      for (const [points, r, tone] of [
        [[[0.08, 0.24, 0.05], [0.15, 0.22, 0.06], [0.16, 0.1, 0.06], [0.1, -0.06, 0.05]], 0.009, crimson],
        [[[0.06, 0.18, 0.05], [0.12, 0.16, 0.075], [0.12, 0.04, 0.08], [0.07, -0.1, 0.06]], 0.008, gold],
        [[[0.19, 0.24, 0.0], [0.2, 0.14, 0.02], [0.17, 0.05, 0.02], [0.13, -0.05, 0.03]], 0.0075, blue],
      ] as const) cable(CHEST, points as unknown as V3[], r, tone);
      sparks(CHEST, [0.16, 0.2, 0.05], 0.07, [0.6, 0, 0.8]);
      // Costas: tampa de serviço e a chave de corda dos bonecos.
      put(CHEST, box(0.17, 0.2, 0.03, [0.045, 0.2, -0.185], [-0.05, 0, 0]), iron);
      for (const [x, y] of [[-0.025, 0.285], [0.115, 0.285], [-0.025, 0.115], [0.115, 0.115]] as const) w.turned([x, y, -0.202], [0, Math.PI, 0]).bolt(CHEST, [0, 0, 0], 0.01);
      put(CHEST, rod([0.045, 0.2, -0.19], [0.045, 0.2, -0.27], 0.012, 0.012, 8), steel);
      for (const s of sides) put(CHEST, new T.TorusGeometry(0.034, 0.0095, n(4, 6, 8), n(10, 16, 22)).translate(0.045 + s * 0.04, 0.2, -0.28), brass);
    }

    /** Paletó azul de recepção: inteiro à esquerda, arrancado à direita. */
    function jacket() {
      c.mass(CHEST, [-0.03, 0.18, -0.075], [0.178, 0.3, 0.138], navy, { k: 0.05 });
      c.limb(CHEST, [[-0.245, 0.435, -0.06, 0.07], [-0.13, 0.465, -0.09, 0.074], [0.02, 0.46, -0.11, 0.058]], navy, { k: 0.05, smooth: 3 });
      c.mass(CHEST, [0.13, 0.2, 0.09], [0.2, 0.42, 0.155], pit, { k: 0.01, cut: true, turn: [0, 0, 0.12] });
      c.mass(CHEST, [0.2, 0.25, -0.05], [0.12, 0.5, 0.2], pit, { k: 0.01, cut: true });
      c.stain(CHEST, [-0.16, 0.1, 0.02], 0.09, oily, 0.85);
      c.stain(CHEST, [-0.05, 0.3, -0.2], 0.12, oily, 0.7);
      c.stain(CHEST, [-0.24, 0.45, -0.02], 0.07, faded, 0.5);
      c.bake(n(0.033, 0.0225, 0.0165), 0.0016, 30, 0.03);
      // Lapela, botões e a barra rasgada.
      const lapel = w.turned([-0.083, 0.31, 0.062], [-0.16, -0.32, 0.12]);
      lapel.put(CHEST, sheet([[-0.045, 0.13], [0.02, 0.13], [0.034, -0.1], [0.0, -0.03], [-0.052, 0.02], [-0.03, 0.045]], 0.012, [0, 0, 0], [0, 0, 0], 0.002), oily);
      for (const y of [0.15, 0.08]) put(CHEST, disc(0.011, 0.008, [-0.075, y, 0.077 - (0.15 - y) * 0.12], n(8, 12, 16)), brass);
      for (let i = 0; i < 4; i++) rag(CHEST, [-0.17 + i * 0.052, -0.06, 0.035 + 0.012 * i], 0.034, 0.11 + 0.05 * rnd(), 2, i % 2 ? navy : oily, [-0.05, -0.5 + i * 0.16, 0]);
      const tag = w.turned([-0.135, 0.235, 0.061], [-0.05, -0.55, 0]);
      tag.put(CHEST, box(0.07, 0.026, 0.006, [0, 0, 0]), card);
      tag.put(CHEST, box(0.05, 0.006, 0.003, [0, 0.002, 0.004]), dark);
      stitches(CHEST, [[-0.21, 0.12, -0.005], [-0.17, 0.09, 0.032], [-0.12, 0.08, 0.055]], n(3, 5, 8), 0.008, 0.003);
    }

    function waist() {
      w.bellows(LOIN, [[0, 0.02, -0.06], [0.005, -0.1, -0.05], [0, -0.23, -0.045]], 0.085, 7, black, 0.078);
      for (const s of sides) w.piston(LOIN, [s * 0.1, 0.02, -0.06], [s * 0.105, -0.24, -0.04], 0.015, s < 0 ? 0.45 : 0.6);
      // Bacia de manequim, presa por um cinto de couro com fivela.
      c.mass(BODY, [0, -0.3, -0.045], [0.16, 0.095, 0.115], cream, { k: 0.04 });
      for (const s of sides) c.mass(BODY, [s * 0.13, -0.31, 0.0], [0.055, 0.06, 0.07], hollow, { k: 0.01, cut: true });
      c.stain(BODY, [0, -0.28, 0.07], 0.1, grime, 0.9);
      c.bake(n(0.028, 0.019, 0.0135), 0.001, 24, 0.03);
      put(BODY, new T.TorusGeometry(0.15, 0.0145, 6, n(14, 24, 36)).rotateX(Math.PI / 2).scale(1.08, 1.7, 0.84).translate(0, -0.262, -0.045), patent);
      put(BODY, sheet([[-0.024, 0.02], [0.024, 0.02], [0.024, -0.02], [-0.024, -0.02]], 0.01, [0, -0.262, 0.088], [0, 0, 0], 0.003), brass);
      for (const s of sides) w.turned([s * 0.118, -0.29, 0.03], [0, 0, 0]).drum(BODY, 0.05, 0.05, { many: n(0, 4, 5) });
    }

    /** Pescoço de fole com anel, e o lenço vermelho da farda. */
    function neck() {
      w.bellows(NECK, [[0, 0.43, -0.07], [0.002, 0.52, -0.005], [0, 0.6, 0.07]], 0.05, 7, black, 0.044);
      for (const s of sides) w.piston(NECK, [s * 0.052, 0.44, -0.02], [s * 0.044, 0.6, 0.095], 0.0085, 0.5);
      cable(NECK, [[0.03, 0.44, 0.02], [0.075, 0.52, 0.05], [0.045, 0.6, 0.1]], 0.0065, crimson);
      cable(NECK, [[-0.02, 0.44, -0.1], [-0.06, 0.55, -0.05], [-0.03, 0.62, 0.03]], 0.0075, gold);
      const loop = Array.from({ length: 11 }, (_, i): Bead => {
        const a = (i / 10) * Math.PI * 2 + 0.5;
        return [Math.sin(a) * 0.086, 0.455 + 0.022 * Math.cos(a + 0.6) + 0.006 * Math.sin(i * 2.4), Math.cos(a) * 0.082 - 0.05, 0.019 + 0.004 * Math.sin(i * 1.9)];
      });
      c.limb(CHEST, loop, silk, { k: 0.012, smooth: 2 });
      c.mass(CHEST, [-0.058, 0.445, 0.055], [0.024, 0.026, 0.02], silk, { k: 0.012 });
      c.stain(CHEST, [0.04, 0.46, 0.03], 0.04, oily, 0.85);
      c.bake(n(0.0165, 0.0115, 0.008), 0.001, 50, 0.014);
      rag(scarf, [0.004, 0, 0.012], 0.03, 0.2, n(1, 2, 2), silk, [-0.12, 0, 0.1]);
      rag(scarf, [-0.018, 0, 0.0], 0.024, 0.14, 1, silk, [-0.06, 0.2, -0.24]);
    }

    /** Gravador de rolo no esterno: carretéis, teclas, VU aceso e a luz de gravando. */
    function deck() {
      put(DECK, box(0.225, 0.155, 0.055, [0, 0, -0.01]), iron);
      put(DECK, sheet([[-0.118, 0.078], [0.118, 0.078], [0.118, -0.078], [-0.118, -0.078]], 0.012, [0, 0, 0.018], [0, 0, 0], 0.004), dark);
      put(DECK, box(0.2, 0.006, 0.004, [0, -0.034, 0.026]), steel);
      for (const [x, y] of [[-0.107, 0.067], [0.107, 0.067], [-0.107, -0.067], [0.107, -0.067]] as const) bolt(DECK, [x, y, 0.025], 0.0068);
      for (let i = 0; i < 4; i++) put(DECK, box(0.02, 0.022, i === 1 ? 0.012 : 0.02, [-0.062 + i * 0.024, -0.057, 0.03]), i === 3 ? red : i === 1 ? steel : card);
      put(DECK, knob([-0.095, -0.055, 0.026], 0.0085, 0.0085, 0.006, n(7, 9, 12)), lit(0xff2412, LED));
      put(DECK, box(0.06, 0.036, 0.008, [0.066, -0.056, 0.026]), black);
      put(DECK, box(0.05, 0.027, 0.004, [0.066, -0.056, 0.031]), lit(0xc77a1e, CORE));
      put(NEEDLE, rod([0, 0, 0], [0, 0.024, 0], 0.0012, 0.0008, 4), black);
      // Cabeçote e o caminho da fita entre os dois carretéis.
      put(DECK, box(0.03, 0.018, 0.018, [0, -0.02, 0.03]), steel);
      cable(DECK, [[-0.085, 0.0, 0.032], [-0.045, -0.024, 0.036], [0.045, -0.024, 0.036], [0.085, 0.0, 0.032]], 0.0024, tape);
      REELS.forEach((id, i) => {
        const r = 0.043,
          around = n(14, 22, 32);
        put(id, disc(r * (i ? 0.62 : 0.86), 0.011, [0, 0, 0], around), tape);
        for (const z of [-0.0065, 0.0075]) put(id, hoop(r, 0.0024, [0, 0, z], around), steel);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + i;
          put(id, rod([0, 0, 0.008], [Math.cos(a) * r, Math.sin(a) * r, 0.008], 0.0055, 0.0035, 5), steel);
        }
        put(id, disc(0.011, 0.012, [0, 0, 0.008], n(6, 8, 12)), brass);
      });
      // A fita arrebentada escorre pelo corpo.
      tapes.forEach((id, i) => {
        const l = [0.46, 0.3, 0.6][i];
        for (let k = 0; k < n(2, 3, 3); k++) {
          const s = k - 1;
          put(id, tube([[0, 0.02, -0.02], [0, 0, 0], [0.018 * s, -l * 0.2, 0.02 + 0.006 * k], [-0.028 * s, -l * 0.45, 0.012], [0.03 * s + 0.01, -l * 0.7, 0.018], [0.012 * s, -l * (0.9 + 0.1 * k), 0.008]], 0.0028, 4, n(9, 14, 20)).scale(1, 1, 0.8), tape);
        }
      });
    }

    /** Corneta de aviso, parafusada no ombro esquerdo; no direito, o microfone. */
    function horn() {
      const bell = new T.LatheGeometry([[0.012, -0.12], [0.015, -0.065], [0.03, -0.005], [0.06, 0.05], [0.104, 0.086], [0.111, 0.09], [0.101, 0.082], [0.054, 0.04], [0.022, -0.01], [0.008, -0.06]].map(([r, y]) => new T.Vector2(r, y)), n(14, 22, 34));
      const tilt = w.turned([0, 0.1, 0.04], [0, -0.3, 0]);
      tilt.put(HORN, bell.rotateX(Math.PI / 2 - 0.14), brass);
      tilt.put(HORN, disc(0.019, 0.006, [0, 0.0, 0.0], n(8, 12, 18)), lit(0xc77a1e, CORE));
      tilt.put(HORN, new T.CylinderGeometry(0.036, 0.04, 0.06, n(10, 14, 20)).rotateX(Math.PI / 2).translate(0, 0.012, -0.13), dark);
      tilt.put(HORN, new T.TorusGeometry(0.031, 0.006, 6, n(10, 16, 22)).rotateX(-0.14).translate(0, 0, -0.005), rust);
      tilt.scratch(HORN, [[-0.09, -0.03, 0.082], [-0.06, -0.02, 0.06], [-0.055, 0.005, 0.055], [-0.03, 0.01, 0.02]], 0.0026, hollow);
      put(HORN, rod([0, -0.04, 0.02], [0, 0.085, 0.02], 0.011, 0.011, 7), rust);
      put(HORN, box(0.07, 0.016, 0.07, [0, -0.02, 0.02]), iron);
      cable(CHEST, [[-0.085, 0.3, 0.075], [-0.14, 0.36, 0.085], [-0.2, 0.44, 0.045], [-0.2, 0.55, -0.09], [-0.19, 0.6, -0.19]], 0.0085, black);
      // Pescoço de ganso até ao lado do rosto: ele grava enquanto ouve.
      cable(CHEST, [[0.2, 0.4, -0.09], [0.26, 0.5, -0.12], [0.315, 0.6, -0.05], [0.31, 0.63, 0.04], [0.29, 0.6, 0.1]], 0.0085, dark);
      put(CHEST, rod([0.2, 0.37, -0.085], [0.2, 0.42, -0.095], 0.019, 0.015, n(7, 10, 14)), steel);
      put(MIC, rod([0, 0, 0], [-0.012, -0.012, 0.07], 0.013, 0.015, n(7, 10, 14)), dark);
      put(MIC, knob([-0.016, -0.016, 0.088], 0.024, 0.024, 0.027, n(8, 12, 16)), steel);
      put(MIC, new T.TorusGeometry(0.0235, 0.0032, 5, n(9, 14, 20)).translate(-0.014, -0.014, 0.076), brass);
    }

    /** Debaixo do rosto: crânio de aço, dois olhos de câmera e dentes em fila dupla. */
    function skull() {
      // Calota escura, aberta em cima: o que ele lembra gira ali dentro.
      put(HEAD, knob([0, 0.07, -0.025], 0.074, 0.084, 0.092, n(9, 14, 22)), dark);
      put(HEAD, hull([[-0.02, 0.05, 0.068, 0.075], [0.045, 0.045, 0.066, 0.07], [0.07, 0.04, 0.052, 0.058]]), dark);
      put(HEAD, sheet([[-0.022, 0.05], [0.022, 0.05], [0.058, 0.018], [0.062, -0.006], [0.02, -0.018], [0, -0.004], [-0.02, -0.018], [-0.062, -0.006], [-0.058, 0.018]], 0.018, [0, 0.084, 0.074], [-0.3, 0, 0], 0.005), iron);
      for (const s of sides) {
        // Órbita funda, com o ferro da testa caído por cima, e a maçã do rosto.
        put(HEAD, disc(0.0335, 0.012, [s * 0.0385, 0.04, 0.076], n(12, 18, 26)), pit);
        put(HEAD, sheet([[-0.029, 0.005], [0.026, 0.01], [0.03, 0], [-0.026, -0.007]], 0.009, [s * 0.04, 0.0685, 0.088], [0.3, s * 0.3, s * 0.3], 0.003), s < 0 ? iron : rust);
        put(HEAD, sheet([[-0.026, 0.012], [0.034, 0.02], [0.036, 0.004], [0.012, -0.036], [-0.012, -0.034]], 0.013, [s * 0.043, 0.0, 0.086], [0.22, s * 0.55, s * -0.1], 0.004), s < 0 ? rust : iron);
        w.piston(HEAD, [s * 0.068, 0.06, 0.05], [s * 0.054, -0.03, 0.08], 0.0062, 0.5);
        cable(HEAD, [[s * 0.03, 0.02, 0.088], [s * 0.022, -0.004, 0.103], [s * 0.034, -0.02, 0.094]], 0.003, s < 0 ? crimson : black);
        cable(HEAD, [[s * 0.052, 0.024, 0.084], [s * 0.066, -0.004, 0.084], [s * 0.056, -0.03, 0.074]], 0.0034, s < 0 ? black : crimson);
      }
      w.lens(HEAD, [-0.0385, 0.041, 0.088], 0.0255, true, 0);
      w.lens(HEAD, [0.041, 0.038, 0.088], 0.0195, true, 0);
      put(HEAD, sheet([[0, 0.03], [0.012, -0.012], [0.003, -0.006], [-0.003, -0.006], [-0.012, -0.012]], 0.008, [0, 0.006, 0.084], [0, 0, 0], 0), pit);
      put(HEAD, rod([0, 0.075, 0.084], [0, 0.03, 0.088], 0.006, 0.004, 6), steel);
      w.turned([0.004, 0.112, 0.064], [-0.75, 0, 0]).gear(HEAD, [0, 0, 0], 0.03, 12, 0.008, brass, 4);
      cable(HEAD, [[-0.05, 0.1, 0.045], [-0.03, 0.135, 0.045], [0.0, 0.12, 0.072], [0.03, 0.1, 0.078]], 0.0042, tape);
      cable(HEAD, [[0.052, 0.1, 0.04], [0.034, 0.142, 0.02], [-0.01, 0.15, 0.03], [-0.045, 0.12, 0.05]], 0.0042, tape);
      // Alto-falante no lugar da goela.
      put(HEAD, box(0.084, 0.075, 0.012, [0, -0.055, 0.028]), pit);
      put(HEAD, disc(0.027, 0.006, [0, -0.055, 0.037], n(9, 14, 20)), lit(0xff2410, MAW));
      for (let i = 0; i < 4; i++) put(HEAD, box(0.062, 0.0045, 0.006, [0, -0.075 + i * 0.0135, 0.043]), dark);
      put(HEAD, hoop(0.032, 0.0045, [0, -0.055, 0.042], n(9, 14, 20)), iron);
      for (const [row, many] of [[0, n(9, 11, 13)], [1, n(0, 9, 11)]] as const) {
        const wide = 0.05 - row * 0.009,
          rim = (x: number) => 0.102 - row * 0.02 - 12 * x * x;
        if (many) cable(HEAD, [-1, -0.5, 0, 0.5, 1].map((u): V3 => [u * wide, -0.026, rim(u * wide)]), 0.0075, iron);
        for (let i = 0; i < many; i++) {
          const x = ((i / (many - 1)) * 2 - 1) * wide,
            l = 0.034 + 0.014 * Math.sin(i * 2.7 + row);
          tooth(HEAD, [x, -0.026, rim(x)], [x * 1.02, -0.026 - l, rim(x) - 0.003 * row], 0.0068);
        }
      }
    }

    /** Queixo de boneco de ventríloquo: a peça de plástico e os dentes atrás dela. */
    function mandible() {
      const j = (x: number, y: number, z: number): V3 => sub([x, y, z], HINGE),
        bead = (x: number, y: number, z: number, r: number) => [...j(x, y, z), r] as unknown as Bead;
      c.mass(JAW, j(0.0035, -0.076, 0.092), [0.05, 0.034, 0.027], skin, { k: 0.016 });
      for (const s of sides) {
        c.limb(JAW, [bead(0.0035, -0.098, 0.103, 0.0125), bead(0.0035 + s * 0.028, -0.094, 0.095, 0.0125), bead(0.0035 + s * 0.053, -0.072, 0.064, 0.0105), bead(0.0035 + s * 0.068, -0.036, 0.034, 0.009), bead(0.0035 + s * 0.072, 0.0, 0.016, 0.0085)], skin, { k: 0.014, smooth: 4 });
        c.limb(JAW, [bead(0.0035, -0.05, 0.119, 0.0058), bead(0.0035 + s * 0.017, -0.0485, 0.114, 0.0055), bead(0.0035 + s * 0.034, -0.043, 0.099, 0.0036)], lips, { k: 0.006, smooth: 4 });
      }
      c.mass(JAW, j(0.0035, -0.052, 0.068), [0.047, 0.034, 0.034], hollow, { k: 0.004, cut: true });
      c.stain(JAW, j(0.02, -0.075, 0.12), 0.014, grime, 0.7);
      c.stain(JAW, j(-0.04, -0.09, 0.09), 0.022, worn, 0.8);
      c.bake(n(0.0075, 0.0056, 0.0042), 0.0002, 60, 0.01);
      // Os dois cortes que descem dos cantos da boca.
      for (const s of sides) scratch(JAW, [j(0.0035 + s * 0.033, -0.046, 0.107), j(0.0035 + s * 0.034, -0.066, 0.111), j(0.0035 + s * 0.031, -0.09, 0.106), j(0.0035 + s * 0.028, -0.104, 0.1)], 0.0021, hollow);
      put(JAW, sheet([[-0.042, -0.055], [0.042, -0.055], [0.03, -0.088], [-0.03, -0.088]], 0.05, j(0, 0, 0.05), [0, 0, 0], 0.006), dark);
      for (const s of sides) {
        put(JAW, rod(j(s * 0.07, 0.009, 0.012), j(s * 0.052, -0.07, 0.06), 0.0075, 0.0065, n(5, 7, 10)), steel);
        w.turned(j(s * 0.074, 0.0093, 0.0118), [0, (s * Math.PI) / 2, 0]).bolt(JAW, [0, 0, 0], 0.012);
      }
      const many = n(8, 10, 12);
      for (let i = 0; i < many; i++) {
        const x = (((i + 0.5) / many) * 2 - 1) * 0.044;
        tooth(JAW, j(x, -0.062, 0.095 - 12 * x * x), j(x, -0.062 + 0.021 + 0.007 * Math.sin(i * 2.3), 0.096 - 12 * x * x), 0.0062);
      }
    }

    /** O rosto da Kai em plástico: maquiado, sorrindo, rachado e fora do lugar. */
    function mask() {
      const on = (x: number, y: number, lift = 0.0008): V3 => add(c.touch(MASK, p(x, y, 0.26), p(x * 0.5, y, 0.02)), [0, 0, lift]);
      likeness(c, MASK, SHIFT, SIZE, skin);
      for (const s of sides) {
        // Sorriso pintado: os cantos sobem até a maçã do rosto.
        c.limb(MASK, [b4(0, -0.066, 0.1425, 0.0052), b4(s * 0.0075, -0.064, 0.141, 0.0056), b4(s * 0.027, -0.066, 0.129, 0.0046), b4(s * 0.047, -0.056, 0.112, 0.0022)], lips, { k: 0.006, smooth: 4 });
      }
      const brows = sides.map((s) => [0, 0.35, 0.7, 1].map((u) => on(s * (0.02 + 0.05 * u), 0.043 + 0.014 * Math.sin(u * 2.4 + (s > 0 ? 0.35 : 0)), 0.0002))),
        tears = ([[-0.05, 0.062], [-0.036, 0.04], [0.042, 0.066], [0.054, 0.03]] as const).map(([x, l]) => [0, 0.33, 0.66, 1].map((u) => on(x * (1 + 0.05 * u), -0.013 - l * u))),
        cracks = [
          [[0.052, 0.018], [0.045, 0.05], [0.055, 0.07], [0.04, 0.1], [0.05, 0.13]],
          [[0.055, 0.07], [0.028, 0.078], [0.018, 0.105]],
          [[0.06, -0.016], [0.052, -0.035], [0.062, -0.05], [0.056, -0.07]],
          [[0.052, -0.035], [0.03, -0.042], [0.026, -0.055]],
          [[-0.02, 0.15], [-0.03, 0.12], [-0.018, 0.1], [-0.03, 0.08]],
        ].map((line) => line.map(([x, y]) => on(x, y))),
        screws = sides.flatMap((s) => [[0.083, 0.078], [0.062, -0.058]].map(([x, y]) => ({ s, at: on(s * x, y, 0.001) })));
      // Só a casca: tira o recheio, a nuca e tudo abaixo da boca.
      c.mass(MASK, p(-0.0035, 0.049, 0.0165), q(0.0945, 0.117, 0.108), hollow, { k: 0.003, cut: true });
      c.mass(MASK, p(-0.0035, -0.012, 0.0325), q(0.086, 0.09, 0.09), hollow, { k: 0.003, cut: true });
      c.mass(MASK, p(0, 0.05, -0.17), q(0.34, 0.34, 0.166), hollow, { k: 0.004, cut: true });
      c.mass(MASK, p(0, -0.176, 0.06), q(0.24, 0.1, 0.24), hollow, { k: 0.003, cut: true });
      for (const s of sides) {
        // Os furos dos olhos não batem direito com as câmeras de trás.
        c.mass(MASK, p(s * 0.0435, s > 0 ? -0.003 : 0.0, 0.135), q(0.0245, s > 0 ? 0.0155 : 0.0175, 0.06), hollow, { k: 0.003, cut: true, turn: [0, s * 0.2, -s * 0.12] });
        c.stain(MASK, p(s * 0.044, 0.004, 0.125), 0.034, shadow, 0.85);
        c.stain(MASK, p(s * 0.056, -0.034, 0.115), 0.019, lips, 0.32);
      }
      // O pedaço que falta, na têmpora direita.
      c.mass(MASK, p(0.075, 0.083, 0.075), q(0.026, 0.022, 0.05), hollow, { k: 0.002, cut: true, turn: [0, 0.5, 0.5] });
      c.mass(MASK, p(0.062, 0.104, 0.085), q(0.015, 0.021, 0.05), hollow, { k: 0.002, cut: true, turn: [0, 0.4, -0.4] });
      c.stain(MASK, p(0.075, 0.075, 0.09), 0.036, grime, 0.75);
      c.stain(MASK, p(-0.04, 0.1, 0.1), 0.03, worn, 0.7);
      c.stain(MASK, p(-0.075, -0.05, 0.08), 0.026, grime, 0.7);
      c.bake(n(0.0084, 0.0064, 0.0048), 0.0001, 70, 0.009);
      for (const line of brows) put(MASK, tube(line, 0.0026, n(3, 4, 5), n(4, 7, 10)), hair);
      for (const line of tears) put(MASK, tube(line, 0.0021, n(3, 4, 5), n(4, 6, 8)), oil);
      for (const line of cracks) scratch(MASK, line, 0.0013, hollow);
      for (const { s, at } of screws) w.turned(at, [0, s * 0.95, 0]).bolt(MASK, [0, 0, 0], 0.0068);
      wig();
    }

    /** Peruca preta, curta e reta: inteira à esquerda, arrancada à direita. */
    function wig() {
      c.mass(MASK, p(-0.008, 0.075, -0.026), q(0.111, 0.119, 0.146), hair, { k: 0.02 });
      c.mass(MASK, p(-0.002, 0.064, -0.028), q(0.097, 0.109, 0.13), pit, { k: 0.004, cut: true });
      c.mass(MASK, p(0.108, 0.13, 0.0), q(0.052, 0.06, 0.08), pit, { k: 0.01, cut: true });
      c.mass(MASK, p(0, -0.03, 0.13), q(0.24, 0.135, 0.12), pit, { k: 0.006, cut: true });
      c.mass(MASK, p(0, -0.1, -0.03), q(0.3, 0.09, 0.3), pit, { k: 0.006, cut: true });
      c.bake(n(0.0165, 0.0125, 0.0095), 0.0008, 60, 0.02);
      const own = works(c, detail, 0x9d3b).rnd,
        many = n(22, 32, 42),
        thin = n(0.0042, 0.0026, 0.0019),
        hairs = n(2, 4, 6);
      for (let i = 0; i < many; i++) {
        const a = -4.5 + (i / (many - 1)) * 5.7,
          sx = Math.sin(a),
          sz = Math.cos(a),
          fringe = Math.abs(a) < 0.62,
          gone = a > 0.62 || a < -3.8;
        if (gone && i % 3) continue;
        const near = MESH.reduce((best, m, k) => (Math.abs(m - a) < Math.abs(MESH[best] - a) ? k : best), 0),
          far = 0.98 + 0.06 * own(),
          root: V3[] = [p(sx * 0.024 - 0.012, 0.19, sz * 0.04 - 0.028), p(sx * 0.08 * far, 0.162, sz * 0.112 - 0.026)],
          o = { n: hairs, wide: 0.0155, thin, tip: 0.55 };
        if (fringe || gone) {
          const end = fringe ? 0.04 + 0.014 * own() : 0.02 + 0.06 * own();
          lock(c, MASK, [...root, p(sx * 0.109 * far, 0.1, sz * 0.147 - 0.022), p(sx * 0.111 * far, end, sz * 0.15 - 0.02)], hair, 300 + i, o);
          continue;
        }
        // Colado na cabeça até a têmpora; daí para baixo, solto.
        const end = -0.1 - 0.035 * own();
        lock(c, MASK, [...root, p(sx * 0.11 * far, 0.1, sz * 0.147 - 0.022), p(sx * 0.112 * far, 0.07, sz * 0.149 - 0.021)], hair, 300 + i, { ...o, tip: 0.9 });
        lock(c, LOCKS[near], [p(sx * 0.106 * far, 0.118, sz * 0.142 - 0.022), p(sx * 0.112 * far, 0.03, sz * 0.15 - 0.021), p(sx * 0.108 * far, end, sz * 0.143 - 0.018)], hair, 500 + i, { ...o, n: hairs + 1, tip: 0.6 });
      }
    }

    function arms() {
      const along = (v: V3, u: number, x = 0, z = 0): V3 => [v[0] * u + x, v[1] * u, v[2] * u + z],
        bead = (v: V3, r: number) => [...v, r] as unknown as Bead;
      // Esquerda: manga de paletó até o cotovelo e casca de manequim daí para baixo.
      const [el, el2] = EL,
        [wr, wr2] = WR;
      c.limb(ARM[0], [[0, 0.004, 0, 0.066], bead(along(el, 0.3), 0.061), bead(along(el, 0.7), 0.05), bead(along(el, 0.88), 0.052)], navy, { k: 0.03, smooth: 2 });
      for (const u of [0.42, 0.62]) c.limb(ARM[0], [bead(along(el, u, -0.045, 0.01), 0.012), bead(along(el, u + 0.05, 0, 0.05), 0.014), bead(along(el, u + 0.02, 0.045, 0.01), 0.011)], navy, { k: 0.016, smooth: 2 });
      c.stain(ARM[0], along(el, 0.8), 0.09, oily, 0.85);
      c.bake(n(0.023, 0.016, 0.0115), 0.0014, 36, 0.018);
      gash(ARM[0], along(el, 0.42, -0.012, 0.062), 0.034, [0.06, -0.15, 0.4]);
      for (let i = 0; i < 4; i++) rag(ARM[0], along(el, 0.92, Math.sin(i * 1.7) * 0.036, Math.cos(i * 1.7) * 0.036), 0.024, 0.075, 1, i % 2 ? oily : navy, [0, i * 1.7, 0]);
      w.turned([0, 0, 0], [0, 0, 0]).drum(FORE[0], 0.04, 0.075, { many: 0 });
      put(FORE[0], rod([0, 0, 0], wr, 0.017, 0.015, round), steel);
      c.limb(FORE[0], [bead(along(wr, 0.12), 0.036), bead(along(wr, 0.4), 0.041), bead(along(wr, 0.72), 0.032), bead(along(wr, 0.94), 0.027)], cream, { k: 0.02, smooth: 3 });
      c.mass(FORE[0], along(wr, 0.46, -0.03, 0.02), [0.026, 0.08, 0.034], hollow, { k: 0.004, cut: true, turn: [-0.3, 0, 0] });
      c.stain(FORE[0], along(wr, 0.9), 0.06, grime, 0.85);
      c.stain(FORE[0], along(wr, 0.4, -0.03, 0.02), 0.07, worn, 0.7);
      c.bake(n(0.0195, 0.014, 0.0102), 0.0004, 36, 0.016);
      cable(FORE[0], [along(wr, 0.26, -0.024, 0.02), along(wr, 0.46, -0.036, 0.026), along(wr, 0.68, -0.022, 0.018)], 0.006, crimson);
      cable(FORE[0], [along(wr, 0.28, -0.018, 0.03), along(wr, 0.5, -0.024, 0.036), along(wr, 0.66, -0.016, 0.026)], 0.005, gold);
      hand();
      // Direita: casca quebrada por cima do braço de ferro, e fita enrolada.
      w.turned([0, 0, 0.012], [0, 0, 0]).drum(ARM[1], 0.066, 0.1, { cap: pit, many: n(0, 5, 6) });
      w.turned([0, 0, 0.068], [0, 0, 0]).gear(ARM[1], [0, 0, 0], 0.042, 11, 0.014, brass, 3);
      put(ARM[1], rod([0, 0, 0], el2, 0.026, 0.023, round), iron);
      c.limb(ARM[1], [bead(along(el2, 0.12), 0.05), bead(along(el2, 0.34), 0.052), bead(along(el2, 0.56), 0.043)], cream, { k: 0.02, smooth: 3 });
      c.mass(ARM[1], along(el2, 0.5, 0.034, 0.03), [0.034, 0.07, 0.04], hollow, { k: 0.004, cut: true });
      c.mass(ARM[1], along(el2, 0.64, -0.02, 0), [0.05, 0.03, 0.07], hollow, { k: 0.004, cut: true, turn: [0, 0, 0.5] });
      c.stain(ARM[1], along(el2, 0.5), 0.08, grime, 0.85);
      c.bake(n(0.0225, 0.016, 0.0118), 0.0005, 36, 0.016);
      w.piston(ARM[1], along(el2, 0.22, 0.05, 0.0), along(el2, 0.98, 0.045, 0.0), 0.0135);
      w.spring(ARM[1], along(el2, 0.6, 0.0, 0.03), along(el2, 0.93, 0.0, 0.034), 0.014, 7, 0.0038);
      w.turned([0, 0, 0], [0, 0, 0]).drum(FORE[1], 0.046, 0.09, { many: n(0, 4, 5) });
      for (const [x, z, r, tone] of [[-0.016, 0.0, 0.015, steel], [0.018, -0.006, 0.0125, iron], [0.0, 0.022, 0.0085, brass]] as const) put(FORE[1], rod(along(wr2, 0.03, x, z), along(wr2, 1, x, z), r, r, round), tone);
      const wound: V3[] = Array.from({ length: n(16, 26, 34) }, (_, i) => {
        const u = i / (n(16, 26, 34) - 1),
          a = u * Math.PI * 9;
        return along(wr2, 0.2 + 0.5 * u, Math.cos(a) * 0.036, Math.sin(a) * 0.036);
      });
      put(FORE[1], tube(wound, 0.0052, n(3, 4, 5), n(34, 60, 90)), tape);
      cable(FORE[1], [[0.03, -0.01, 0.03], along(wr2, 0.4, 0.06, 0.05), along(wr2, 0.8, 0.055, 0.03), along(wr2, 1.0, 0.03, 0.0)], 0.0085, red);
    }

    /** Mão de manequim: dedos de plástico, juntas de aço e um bisturi em cada ponta. */
    function hand() {
      c.limb(HAND[0], [[0, 0.0, 0, 0.026], [0.002, -0.05, 0.002, 0.034], [0, -0.1, 0.0, 0.03]], cream, { k: 0.02, smooth: 2 });
      c.limb(HAND[0], [[0, -0.075, -0.045, 0.021], [0, -0.1, 0, 0.024], [0, -0.075, 0.045, 0.021]], cream, { k: 0.026, smooth: 2 });
      c.stain(HAND[0], [-0.02, -0.09, 0.02], 0.045, grime, 0.8);
      c.bake(n(0.0135, 0.0098, 0.007), 0.0003, 50, 0.012);
      put(HAND[0], rod([0, 0.012, 0], [0, -0.012, 0], 0.03, 0.03, n(8, 12, 18)), steel);
      for (const z of [-0.026, 0.026]) w.turned([-0.031, -0.075, z], [0, -Math.PI / 2, 0]).bolt(HAND[0], [0, 0, 0], 0.0075);
      const blades = (id: number, way: V3, from: number, l: number) => {
        const at = (d: number): V3 => [way[0] * d, way[1] * d, way[2] * d],
          turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(...way));
        put(id, rod(at(from - 0.02), at(from + 0.03), 0.0066, 0.0058, 7), steel);
        const cut = sheet([[-0.009, 0], [0.009, 0], [0.01, -l * 0.5], [0.004, -l * 0.88], [-0.0065, -l], [-0.009, -l * 0.6]], 0.0034, [0, 0, 0], [0, -Math.PI / 2, 0], 0.001);
        put(id, cut.applyQuaternion(turn).translate(...(at(from + 0.02) as [number, number, number])), blade);
      };
      for (const { way, long, root, tip, n: k } of fingers) {
        const end = (d: number): V3 => [0, way[1] * d, way[2] * d],
          bare = k === 2;
        put(root, knob([0, 0, 0], 0.0145, 0.0145, 0.0145, n(6, 8, 11)), steel);
        put(root, rod(end(0.008), end(long - 0.008), bare ? 0.0068 : 0.0135, bare ? 0.0062 : 0.0118, n(6, 8, 11)), bare ? iron : cream);
        put(tip, knob([0, 0, 0], 0.0122, 0.0122, 0.0122, n(6, 8, 11)), steel);
        put(tip, rod(end(0.006), end(0.062), bare ? 0.0062 : 0.0116, bare ? 0.006 : 0.0104, n(6, 8, 11)), bare ? iron : k ? cream : worn);
        blades(tip, way, 0.06, 0.13 - 0.012 * Math.abs(k - 1.4));
        if (!bare) scratch(tip, [[-0.011, way[1] * 0.052, way[2] * 0.052 - 0.006], [-0.0115, way[1] * 0.05, way[2] * 0.05 + 0.006]], 0.0024, crimson);
      }
      const way = new T.Vector3(0.32, -0.7, 0.62).normalize().toArray(),
        end = (d: number): V3 => [way[0] * d, way[1] * d, way[2] * d];
      put(THUMB, knob([0, 0, 0], 0.017, 0.017, 0.017, n(6, 8, 11)), steel);
      put(THUMB, rod(end(0.01), end(0.075), 0.0145, 0.0125, n(6, 8, 11)), cream);
      blades(THUMB, way, 0.074, 0.075);
    }

    /** Tesoura de motor no lugar da mão: engrenagem, eixo e duas lâminas dentadas. */
    function shears() {
      const id = HAND[1],
        // De lado: a folha da tesoura fica no plano da frente para trás.
        flat = w.turned([0, 0, 0], [0, -Math.PI / 2, 0]);
      put(id, rod([0, 0.02, 0], [0, -0.03, 0], 0.036, 0.04, n(9, 14, 20)), dark);
      put(id, new T.TorusGeometry(0.038, 0.007, 5, n(10, 16, 24)).rotateX(Math.PI / 2).translate(0, -0.006, 0), rust);
      for (const s of sides) flat.put(id, sheet([[-0.03, 0.0], [0.03, 0.0], [0.022, -0.17], [0.012, -0.195], [-0.012, -0.195], [-0.022, -0.17]], 0.008, [0, 0, s * 0.024], [0, 0, 0], 0.002), s < 0 ? iron : rust);
      flat.gear(id, [0, -0.075, 0], 0.044, 13, 0.02, brass, 7);
      flat.put(id, disc(0.02, 0.07, [PIVOT[2], PIVOT[1], 0], n(9, 14, 20)), steel);
      for (const s of sides) flat.put(id, disc(0.012, 0.004, [0, PIVOT[1], s * 0.036], 6), dark);
      cable(id, [[0.03, 0.03, -0.01], [0.055, -0.04, -0.02], [0.03, -0.1, -0.02]], 0.0075, red);
      BLADES.forEach((own, i) => {
        const s = i ? 1 : -1,
          z = s * 0.0065,
          L = BLADE;
        flat.put(own, sheet([[-s * 0.024, 0.045], [s * 0.02, 0.04], [s * 0.042, -0.05], [s * 0.05, -L * 0.35], [s * 0.034, -L * 0.72], [-s * 0.002, -L], [-s * 0.009, -L * 0.7], [-s * 0.01, -0.05]], 0.0095, [0, 0, z], [0, 0, 0], 0.0028), i ? iron : rust);
        // Fio amolado e dentado.
        const edge: [number, number][] = [[s * 0.006, -0.05]],
          many = n(7, 12, 15);
        for (let k = 0; k <= many; k++) edge.push([-s * (0.013 + (k % 2) * 0.006), -0.06 - (L * 0.9 - 0.06) * (k / many)]);
        edge.push([-s * 0.002, -L], [s * 0.012, -L * 0.7]);
        flat.put(own, sheet(edge, 0.0056, [0, 0, z], [0, 0, 0], 0.0014), blade);
        flat.put(own, rod([-s * 0.004, 0.02, z], [-s * 0.05, 0.085, z * 1.6], 0.0105, 0.0085, n(5, 7, 9)), iron);
        flat.put(own, knob([-s * 0.05, 0.085, z * 1.6], 0.0135, 0.0135, 0.0135, n(6, 8, 11)), steel);
        if (detail) for (const u of [0.24, 0.42]) flat.put(own, disc(0.0085, 0.0105, [s * 0.022, -L * u, z], n(8, 10, 14)), pit);
        // Óleo escorrido no aço e um farrapo de farda preso no fio.
        w.fang(own, [[-s * 0.007, -L * 0.3, s * 0.012, 0.004], [-s * 0.008, -L * 0.42, s * 0.014, 0.003], [-s * 0.0075, -L * 0.5, s * 0.012, 0.0045]], oil, n(4, 5, 7));
      });
      rag(BLADES[0], [-0.006, -BLADE * 0.5, 0.0], 0.03, 0.12, 2, canvas, [0, 1.2, 0.1]);
    }

    function legs() {
      sides.forEach((s, i) => {
        const knee: V3 = [s * 0.03, -0.6, 0.11],
          ankle: V3 = [0, -0.605, -0.1],
          on = (v: V3, u: number, x = 0, z = 0): V3 => [v[0] * u + x, v[1] * u, v[2] * u + z],
          bead = (v: V3, r: number) => [...v, r] as unknown as Bead;
        put(LEG[i], rod([0, 0, 0], knee, 0.026, 0.024, round), iron);
        c.limb(LEG[i], [bead(on(knee, 0.06), 0.074), bead(on(knee, 0.35), 0.069), bead(on(knee, 0.7), 0.053), bead(on(knee, 0.88), 0.046)], cream, { k: 0.03, smooth: 3 });
        if (i) {
          c.mass(LEG[1], on(knee, 0.5, 0.04, 0.045), [0.05, 0.12, 0.05], hollow, { k: 0.005, cut: true, turn: [-0.18, 0, 0.12] });
          c.mass(LEG[1], on(knee, 0.88, -0.02, 0.0), [0.07, 0.05, 0.08], hollow, { k: 0.005, cut: true, turn: [0, 0, 0.35] });
        }
        c.stain(LEG[i], on(knee, 0.8), 0.09, grime, 0.85);
        c.stain(LEG[i], on(knee, 0.25, s * 0.05, 0.03), 0.07, worn, 0.8);
        c.bake(n(0.027, 0.0195, 0.0142), 0.0006, 30, 0.02);
        if (i) {
          cable(LEG[1], [on(knee, 0.3, 0.03, 0.035), on(knee, 0.5, 0.04, 0.048), on(knee, 0.74, 0.03, 0.035)], 0.0075, crimson);
          w.piston(LEG[1], on(knee, 0.34, 0.018, 0.03), on(knee, 0.92, 0.01, 0.03), 0.0105, 0.4);
        }
        w.turned([0, 0, 0.008], [0, 0, 0]).drum(SHIN[i], 0.05, 0.085, { many: n(0, 4, 5) });
        bolt(SHIN[i], [0, 0, 0.057], 0.017);
        if (!i) {
          // Meia escura, desfiada, e o sapato de verniz da farda.
          put(SHIN[0], rod([0, 0, 0], ankle, 0.022, 0.02, round), iron);
          c.limb(SHIN[0], [bead(on(ankle, 0.08), 0.045), bead(on(ankle, 0.3, 0, -0.008), 0.051), bead(on(ankle, 0.65), 0.035), bead(on(ankle, 0.96), 0.028)], cream, { k: 0.025, smooth: 3 });
          c.stain(SHIN[0], on(ankle, 0.75), 0.17, shadow, 0.95);
          c.stain(SHIN[0], on(ankle, 0.2, 0, 0.04), 0.05, grime, 0.8);
          c.bake(n(0.025, 0.018, 0.0132), 0.0005, 30, 0.018);
          scratch(SHIN[0], [on(ankle, 0.14, 0.02, 0.044), on(ankle, 0.2, 0.0, 0.049), on(ankle, 0.27, 0.012, 0.045), on(ankle, 0.36, -0.006, 0.042)], 0.0026, hollow);
          put(PAW[0], knob([0, 0, 0], 0.03, 0.03, 0.03, n(7, 10, 14)), steel);
          put(PAW[0], hull([[-0.062, SOLE + 0.046, 0.027, 0.034], [-0.03, SOLE + 0.05, 0.036, 0.042], [0.04, SOLE + 0.038, 0.037, 0.03], [0.15, SOLE + 0.027, 0.045, 0.022]], 0.5), patent);
          put(PAW[0], box(0.06, 0.03, 0.05, [0, SOLE + 0.014, -0.034]), black);
          put(TOE[0], hull([[-0.03, -0.003, 0.045, 0.023], [0.04, -0.006, 0.044, 0.021], [0.088, -0.012, 0.028, 0.014]], 0.5), patent);
          put(PAW[0], new T.TorusGeometry(0.038, 0.0055, 5, n(9, 14, 20)).rotateX(1.2).translate(0, SOLE + 0.075, 0.03), patent);
        } else {
          // Perna de ferro, sem casca, com mola no lugar da panturrilha.
          put(SHIN[1], rod([-0.012, 0, 0], on(ankle, 1, -0.008), 0.017, 0.015, round), steel);
          put(SHIN[1], rod([0.018, 0, 0], on(ankle, 1, 0.012), 0.0125, 0.011, round), iron);
          w.piston(SHIN[1], on(ankle, 0.06, 0, -0.045), on(ankle, 0.96, 0, -0.034), 0.0125, 0.42);
          w.spring(SHIN[1], on(ankle, 0.12, 0, 0.036), on(ankle, 0.6, 0, 0.03), 0.0165, 9, 0.0042);
          cable(SHIN[1], [[0.03, 0.02, 0.02], on(ankle, 0.3, 0.056, 0.02), on(ankle, 0.7, 0.045, 0.0), on(ankle, 1, 0.02, 0)], 0.0085, blue);
          const band = w.turned(on(ankle, 0.74), [0.16, 0, 0]);
          band.put(SHIN[1], new T.CylinderGeometry(0.031, 0.033, 0.05, n(9, 14, 20)), yellow);
          put(PAW[1], knob([0, 0, 0], 0.032, 0.03, 0.032, n(7, 10, 14)), iron);
          put(PAW[1], sheet([[-0.04, 0.0], [0.04, 0.0], [0.056, SOLE + 0.012], [-0.056, SOLE + 0.012]], 0.09, [0, 0, 0.0], [-0.2, 0, 0], 0.008), rust);
          put(PAW[1], box(0.1, 0.024, 0.19, [0, SOLE + 0.013, 0.045]), black);
          for (const [x, turn] of [[-0.034, -0.16], [0, 0], [0.034, 0.16]] as const) {
            const tip = (d: number, y: number): V3 => [x + Math.sin(turn) * d, y, Math.cos(turn) * d];
            put(TOE[1], rod(tip(-0.03, -0.008), tip(0.045, -0.008), 0.0165, 0.0145, n(6, 8, 11)), steel);
            put(TOE[1], knob(tip(0.045, -0.008), 0.0165, 0.0165, 0.0165, n(6, 8, 11)), dark);
            w.fang(TOE[1], [[...tip(0.045, -0.006), 0.0135], [...tip(0.085, -0.008), 0.0105], [...tip(0.125, -0.023), 0.002]] as unknown as Bead[], blade, n(5, 6, 8));
          }
        }
      });
    }

    /** Saia e abas do paletó em tiras, cabos do rombo e os rostos de reserva. */
    function drapes() {
      skirt.forEach((id, i) => rag(id, [0, 0.03, 0], 0.056, [0.36, 0.42, 0.28, 0.2][i], n(2, 3, 3), [navy, oily, navy, faded][i], [-0.05, 0, 0]));
      tails.forEach((id, i) => rag(id, [0, 0.05, 0], 0.07, [0.52, 0.44, 0.3][i], n(2, 3, 4), i === 1 ? oily : navy, [0.05, Math.PI, 0]));
      ropes.forEach(({ a, b, fall, r, tone }, i) => {
        const [x, , z] = f.place(a),
          [x2, , z2] = f.place(b),
          end: V3 = [0.016 * Math.sin(i * 2.1), -fall * 0.6, 0.01];
        cable(a, [[-0.02, 0.06, -0.05], [0, 0, 0], [0.02, -fall * 0.5, 0.03], [x2 - x, -fall, z2 - z]], r, tone);
        put(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-0.02, -fall * 0.3, 0.01], end], r, tone);
        w.frayed(b, end, r, i === 1);
        if (!i) sparks(b, add(end, [0, -0.07, 0]), 0.055, [0, -0.6, 0.2]);
      });
      // Outros rostos, pendurados no cinto: é só trocar.
      faces.forEach((id, i) => {
        const tone = [worn, cream, umber][i];
        c.mass(id, [0, -0.095, 0.0], [0.056, 0.078, 0.036], tone, { k: 0.012 });
        c.limb(id, [[0, -0.075, 0.034, 0.005], [0, -0.1, 0.041, 0.0085]], tone, { k: 0.012 });
        c.limb(id, [[-0.04, -0.045, 0.02, 0.008], [0, -0.055, 0.032, 0.007], [0.04, -0.045, 0.02, 0.008]], tone, { k: 0.012, smooth: 2 });
        c.mass(id, [0, -0.095, -0.022], [0.047, 0.069, 0.038], hollow, { k: 0.004, cut: true });
        for (const s of sides) {
          c.mass(id, [s * 0.021, -0.072, 0.03], [0.0125, 0.0095, 0.03], hollow, { k: 0.004, cut: true, turn: [0, 0, s * (i ? 0.35 : -0.35)] });
          c.limb(id, [[0, -0.133, 0.034, 0.0045], [s * 0.022, i ? -0.128 : -0.141, 0.026, 0.0035]], lips, { k: 0.005 });
        }
        if (i === 1) c.mass(id, [0.002, -0.136, 0.03], [0.017, 0.014, 0.04], hollow, { k: 0.004, cut: true });
        c.stain(id, [0.03, -0.05, 0.02], 0.026, grime, 0.9);
        c.stain(id, [-0.02, -0.15, 0.02], 0.028, grime, 0.8);
        c.bake(n(0.017, 0.0125, 0.0092), 0.0002, 40, 0.016);
        cable(id, [[0, 0.02, 0.0], [0, 0.0, 0.012], [0, -0.02, 0.006]], 0.0034, steel);
        if (i === 2) scratch(id, [[0.01, -0.03, 0.035], [0.0, -0.06, 0.041], [0.014, -0.085, 0.042], [0.004, -0.115, 0.043]], 0.0018, hollow);
        else put(id, disc(0.006, 0.006, [0.021, -0.072, 0.012], n(6, 8, 10)), i ? dead : lit(0x8c1a0c, EYE));
      });
    }
  }

  const wristL = f.bones[HAND[0]],
    wristR = f.bones[HAND[1]],
    neck = f.bones[NECK],
    horn = f.bones[HORN],
    mic = f.bones[MIC],
    needle = f.bones[NEEDLE],
    veil = f.bones[MASK],
    locks = LOCKS.map((id) => f.bones[id]),
    blades = BLADES.map((id) => f.bones[id]),
    reels = REELS.map((id) => f.bones[id]),
    veilAt = veil.position.clone(),
    grabbed = new T.Vector3(),
    turned = new T.Quaternion(),
    base = new T.Quaternion();
  // Carretéis giram soltos: param onde a fita parar.
  for (const reel of reels) reel.name = "solto";
  const to = new T.Vector3(),
    from = new T.Vector3(),
    over = new T.Vector3(),
    side = new T.Vector3(),
    frame = new T.Matrix4(),
    // Do eixo das lâminas (para baixo) e do pino da tesoura para o punho.
    rested = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1), new T.Vector3(0, -1, 0))).invert(),
    // Onde a mão esquerda segura a máscara.
    pinch = new T.Vector3(0.07, -0.17, 0.02);
  let gap = 0.12,
    spin = 0,
    level = 0;
  // Anda como quem aprendeu olhando: postura certa demais, braços que esquecem de
  // balançar e a cabeça parada no ar, cravada na Kai. Caçando, corre com a tesoura
  // na frente do corpo e o outro braço solto.
  const stride = new Stride(f, rig, { chest: CHEST, loin: LOIN, leg: LEG, shin: SHIN, paw: PAW, toe: TOE }, {
    side: 0.125, ankle: -SOLE, ball: 0.15, heel: 0.085, lame: 1, limp: 0.16,
    lean: [0, 0.02, 0.13], chest: [0.02, 0.0, 0.12], prey: 0.12, low: [0.01, 0.015, 0.04],
    over: 0.035, roll: 0.05, hip: 0.2, shoulder: 0.05, jolt: 0.6, heave: 0.25, idle: 0.25, knee: 0.06, nod: 0,
    arms: [
      { hang: [0.02, 0.02, 0.16], out: [0.07, 0.07, 0.12], bend: [-0.1, -0.14, -0.2], swing: 0.24, late: 0.26, grope: 1 },
      { hang: [0.02, -0.06, -0.5], out: [0.08, 0.08, 0.1], bend: [-0.14, -0.24, -0.95], swing: 0.06 },
    ],
  });
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.34);
    const free = b.kill ? 0 : 1,
      // Cabeça de boneco: de tempos em tempos a engrenagem do pescoço pula um dente.
      tick = b.calm ? 0 : stutter(b.t, 3.1, 0.55, 38, 7) * (1 - 0.6 * b.hunt);
    neck.rotation.set(rig.head.rotation.x * 0.35 * free, rig.head.rotation.y * 0.4 * free + 0.05 * tick, rig.head.rotation.z * 0.5 * free + 0.12 * tick);
    // Tesourada: abre devagar e fecha de uma vez, mais depressa na caça.
    const beat = (0.42 * b.t + 0.55 * b.chase) % 1,
      snip = beat < 0.72 ? beat / 0.72 : Math.max(0, 1 - (beat - 0.72) / 0.05),
      want = b.kill ? 0.55 * b.kill.pose.gate : b.calm ? 0.1 + 0.05 * Math.sin(b.t) : 0.05 + (0.1 + 0.3 * b.hunt) * snip + 0.5 * b.wind - 0.6 * b.snap;
    gap += (Math.max(0.02, want) - gap) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 26));
    blades.forEach((o, i) => (o.rotation.x = (i ? -1 : 1) * gap));
    // Atordoado ele arria: a tesoura vai para a frente em vez de fincar no piso.
    rig.elbows[1].rotation.x -= 0.75 * stride.daze;
    wristR.rotation.set(-0.18 - 0.2 * b.hunt - 0.8 * stride.daze, 0, 0);
    const k = T.MathUtils.clamp(0.22 + 0.08 * Math.sin(b.t * 1.4) - 0.3 * b.hunt - 0.2 * b.wind + 0.6 * b.snap + (b.kill ? 0.45 * b.kill.pose.mask : 0), -0.2, 1);
    for (const { root, tip, n } of fingers) {
      // Tamborila os bisturis, um de cada vez.
      const own = k + (b.calm ? 0.05 : 0.11) * Math.max(0, Math.sin(b.t * 2.6 - n * 0.7)) * free;
      f.bones[root].rotation.z = 0.7 * own;
      f.bones[tip].rotation.z = 0.8 * own;
    }
    f.bones[THUMB].rotation.z = 0.35 * k;
    wristL.rotation.x = 0.1 - 0.3 * b.hunt;
    // Rolos: giram com a voz e quase param quando ele se cala. O ponteiro do VU
    // sobe com o som e cai devagar.
    spin += b.dt * (0.9 + 9 * b.voice + 2.2 * b.hunt) * (1 - 0.9 * stride.daze);
    reels[0].rotation.z = spin;
    reels[1].rotation.z = spin * 1.25;
    level += (Math.max(b.voice, 0.25 * b.hunt) - level) * (1 - Math.exp(-b.dt * (b.voice > level ? 24 : 5)));
    needle.rotation.z = 0.85 - 1.6 * level + 0.05 * Math.sin(b.t * 23) * level;
    horn.rotation.set(0.05 * b.voice * Math.sin(b.t * 47), 0.25 * rig.head.rotation.y, 0.04 * b.voice * Math.sin(b.t * 61));
    // O microfone procura o som antes da cabeça.
    mic.rotation.set(0.1 * Math.sin(b.t * 0.9), -0.35 + 0.8 * rig.head.rotation.y * free + 0.25 * Math.sin(b.t * 0.7) * (1 - b.hunt) + 0.1 * tick, 0);
    // Os panos saem da frente das coxas.
    skirt.forEach((id, i) => (f.bones[id].rotation.x = Math.min(f.bones[id].rotation.x, 0.95 * Math.min(0, stride.thigh[i < 2 ? 0 : 1]))));
    tails.forEach((id, i) => (f.bones[id].rotation.x = Math.max(f.bones[id].rotation.x, 0.9 * Math.max(0, i === 0 ? stride.thigh[0] : i === 2 ? stride.thigh[1] : 0.6 * Math.max(...stride.thigh)))));
  }
  /** Vira o punho: lâminas na horizontal, uma de cada lado do pescoço dela. */
  function snare(pose: Maul, stage: Stage) {
    wristR.updateWorldMatrix(true, false);
    onStage(stage, { x: pose.cam.x, y: pose.cam.y - 0.1, z: pose.cam.z - 0.1 }, to);
    to.sub(from.setFromMatrixPosition(wristR.matrixWorld)).normalize();
    over.set(0, 1, 0).addScaledVector(to, -to.y).normalize();
    frame.makeBasis(over, side.crossVectors(to, over), to);
    turned.setFromRotationMatrix(frame).multiply(rested);
    wristR.parent!.getWorldQuaternion(base).invert();
    wristR.quaternion.slerp(base.multiply(turned), pose.right.w);
  }
  function settle(b: Beat) {
    // A máscara escorrega um pouco quando a boca abre demais.
    const loose = Math.max(0, rig.jaw.rotation.x - 0.35);
    veil.position.copy(veilAt);
    veil.position.y -= 0.012 * loose;
    veil.position.z += 0.01 * loose;
    veil.rotation.set(-0.1 * loose, 0, 0.035 * Math.sin(b.t * 0.9) * (b.calm ? 0.3 : 1) + 0.07 * loose);
    const off = b.kill?.pose.mask ?? 0;
    if (off > 0) {
      // Vai junto com a mão que a arranca.
      wristL.updateWorldMatrix(true, false);
      rig.head.updateWorldMatrix(true, false);
      rig.head.worldToLocal(wristL.localToWorld(grabbed.copy(pinch)));
      veil.position.lerp(grabbed, off);
      wristL.getWorldQuaternion(turned);
      rig.head.getWorldQuaternion(base).invert();
      veil.quaternion.slerp(base.multiply(turned), off * 0.7);
    }
    if (b.kill && b.kill.pose.right.w > 0) snare(b.kill.pose, b.kill.stage);
    droop(locks);
  }
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: new T.Vector3(WR[0][0] + 0.03, WR[0][1] - 0.16, WR[0][2]), bend: new T.Vector3(-1, -0.35, -0.3) },
      // A direita alcança com o punho; quem aponta a tesoura é `snare`.
      right: { joints: [f.bones[ARM[1]], f.bones[FORE[1]]], tip: new T.Vector3(...WR[1]), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(0, 0.045, 0.13),
    rooted: true,
    gait: stride.gait,
    walk: (b) => void stride.walk(b),
    tread: (b) => stride.tread(b),
    flex,
    settle,
    glow(i, b) {
      const base = shine(i, b, stride.daze);
      // Atrás da máscara os olhos só acendem de verdade quando ele acha a Kai.
      if (i + 1 === EYE && !b.calm && !b.kill) return base * (0.45 + 0.75 * b.hunt + 0.3 * b.alert);
      // O VU e a garganta da corneta seguem a voz gravada.
      if (i + 1 === CORE) return b.calm ? 0.7 : (0.4 + 2 * level) * (1 - 0.85 * stride.daze);
      return base;
    },
  };
}
