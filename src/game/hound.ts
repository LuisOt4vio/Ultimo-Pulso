import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Crawl } from "./crawl";
import { Frame, add, drool, knob, plod, rod, type Beast, type Beat, type Detail, type Rig } from "./beast";
import { CORE, LED, MAW, RING, black, blade, blue, box, canvas, copper, crimson, dark, dead, disc, faded, gold, hoop, hull, iron, lit, navy, oil, oily, pit, red, rust, sheet, shine, steel, stutter, works, yellow, type Works } from "./works";

// Interceptor: o cão de guarda da CAI. Um chassi baixo coberto de lona, um fole de
// borracha no lugar da barriga e uma ratoeira no lugar da boca. Ele caça de ouvido:
// a orelha que sobrou é um microfone direcional e gira sozinha atrás do barulho.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   direita  — olho aceso, flanco arrombado com o motor à mostra, pata pelada;
//   esquerda — orelha inteira, olho morto, couro de lona costurado no focinho.

/** Onde a cabeça se prende ao corpo. */
export const HOUND_HEAD = [0, -0.25, 0.88] as const;
/** Do piso ao jarrete e ao punho: ele só encosta as garras. */
const HOCK = 0.27,
  WRIST = 0.16,
  /** Do piso à dobra das garras. */
  KNUCKLE = 0.04;

export function hound(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [...HOUND_HEAD],
    J: V3 = [0, -0.085, 0.05];
  const BODY = 0,
    NECK = f.joint(BODY, 0, 0.06, 0.62),
    HEAD = f.adopt(rig.head, BODY, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, J)),
    LOIN = f.joint(BODY, 0, 0.1, -0.12, true),
    HIPS = f.joint(LOIN, 0, 0.08, -0.5, true),
    /** Orelha inteira e o motor do peito: giram sozinhos. */
    EAR = f.joint(HEAD, ...add(H, [-0.074, 0.125, -0.035])),
    FAN = f.joint(BODY, 0.155, -0.03, 0.27),
    /** Triturador no fundo da boca. */
    MILL = f.joint(HEAD, ...add(H, [0, -0.074, 0.075]));
  const sides = [-1, 1] as const;
  // Ordem das patas: esquerda da frente, de trás, direita da frente, de trás.
  type Leg = { s: number; rear: boolean; up: number; low: number; foot: number; toe: number; hip: V3; knee: V3; end: V3; drop: V3 };
  const legs = sides.flatMap((s) =>
    [false, true].map((rear): Leg => {
      const hip: V3 = rear ? [s * 0.205, 0.0, -0.66] : [s * 0.275, -0.03, 0.46],
        knee: V3 = rear ? [s * 0.25, -0.42, -0.4] : [s * 0.33, -0.47, 0.21],
        end: V3 = rear ? [s * 0.225, -0.86, -0.84] : [s * 0.29, -1.07, 0.41],
        drop: V3 = rear ? [0, KNUCKLE - HOCK, 0.075] : [0, KNUCKLE - WRIST, 0.095],
        up = f.joint(rear ? HIPS : BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...end),
        toe = f.joint(foot, ...add(end, drop));
      return { s, rear, up, low, foot, toe, hip, knee, end, drop };
    }),
  );
  const TAIL = [f.adopt(rig.tail, HIPS, 0, 0.1, -0.83)];
  for (let i = 1; i < 6; i++) TAIL.push(f.joint(TAIL[i - 1], 0, 0.1 - 0.035 * i, -0.83 - 0.125 * i));

  // ── O que balança: cabos da barriga, abas de lona, crachás e a fita da boca ─
  const ropes = (
    [
      [-0.07, -0.1, -0.1, 0.22, 0.017, red],
      [0.05, -0.1, -0.2, 0.27, 0.02, black],
      [-0.02, -0.1, -0.31, 0.17, 0.013, gold],
      [0.1, -0.22, 0.16, 0.2, 0.014, crimson],
    ] as const
  ).map(([x, y, z, fall, r, tone], i) => {
    const a = f.hang(i < 3 ? LOIN : BODY, [x, y, z], [0.12, 0.08, 0.1], 1.5 + i * 0.31, i * 1.9, 0.26),
      b = f.hang(a, [x * 1.2, y - fall, z], [0.22, 0.1, 0.18], 1.5 + i * 0.31, i * 1.9 - 0.9, 0.36);
    return { a, b, fall, r, tone };
  });
  const flaps = (
    [
      [BODY, -0.2, -0.17, 0.12, -Math.PI / 2, 0.17, canvas],
      [BODY, -0.16, -0.22, 0.3, -Math.PI / 2, 0.13, faded],
      [BODY, 0.19, -0.2, 0.02, Math.PI / 2, 0.16, faded],
      [HIPS, -0.17, -0.07, -0.62, -Math.PI / 2, 0.16, navy],
      [HIPS, 0.17, -0.07, -0.68, Math.PI / 2, 0.2, canvas],
      [HIPS, 0, -0.02, -0.84, Math.PI, 0.2, faded],
    ] as const
  ).map(([up, x, y, z, turn, l, tone], i) => ({ turn, l, tone, id: f.hang(up, [x, y, z], [0.1, 0.05, 0.12], 1.1 + (i % 3) * 0.2, i * 1.7, 0.16, 0.12) }));
  const passes = (
    [
      [-0.045, -0.235, 0.735, 0.2],
      [0.05, -0.225, 0.74, -0.3],
    ] as const
  ).map(([x, y, z, tilt], i) => ({ tilt, id: f.hang(NECK, [x, y, z], [0.2, 0.3, 0.16], 1.7 + i * 0.4, i * 2.1, 0.25, 0.12) }));
  const TONGUE = [f.hang(JAW, add(add(H, J), [0.03, 0.0, 0.29]), [0.16, 0.08, 0.13], 2.1, 0.4, 0.3)];
  TONGUE.push(f.hang(TONGUE[0], add(f.place(TONGUE[0]), [0.012, -0.075, 0.03]), [0.28, 0.12, 0.2], 2.1, -0.6, 0.45));

  /** Beirada de cada arcada, de quem encara: da esquerda (0) à direita (1). */
  const rim = (w: number, long: number) => new T.CatmullRomCurve3(([[-0.064, 0.1], [-0.053, 0.23], [-0.041, 0.335], [-0.024, 0.382], [0, 0.393], [0.024, 0.382], [0.041, 0.335], [0.053, 0.23], [0.064, 0.1]] as const).map(([x, z]) => new T.Vector3(x * w, 0, z - long))),
    upper = rim(1, 0),
    lower = rim(0.88, 0.012 + J[2]);
  // Óleo escorrendo da boca, no lugar da baba.
  const wet = drool(
    f,
    HEAD,
    JAW,
    [],
    ([[0.12, 0.2], [0.34, 0.26], [0.62, 0.22], [0.86, 0.17]] as const).map(([u, length]) => {
      const p = lower.getPointAt(u);
      return { at: add(add(H, J), [p.x * 1.06, -0.04, p.z + 0.006]), out: (u > 0.4 && u < 0.6 ? [0, 0, 1] : [Math.sign(p.x), 0, 0.3]) as V3, length };
    }),
    { slime: oil, blood: oil },
    0.42,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from),
      w = works(c, detail, 0x1f3d),
      { n, rnd, put, cable, scratch, sparks, stitches, gash, rag, bolt } = w;
    trunk();
    engine();
    waist();
    neck();
    skull();
    mandible();
    legs.forEach(leg);
    tail();
    drapes();
    wet.carve(c);
    return c.finish();

    /** Peito de lona esticada sobre o chassi, com o flanco direito arrombado. */
    function trunk() {
      c.mass(BODY, [0, -0.03, 0.27], [0.25, 0.275, 0.4], canvas, { k: 0.09 });
      c.limb(BODY, [[0, 0.13, 0.56, 0.1], [0, 0.185, 0.36, 0.1], [0, 0.15, 0.04, 0.09]], canvas, { k: 0.09, smooth: 2 });
      c.limb(BODY, [[0, -0.18, 0.6, 0.07], [0, -0.27, 0.4, 0.06], [0, -0.23, 0.1, 0.05]], faded, { k: 0.07, smooth: 2 });
      for (const s of sides) c.limb(BODY, [[s * 0.1, 0.18, 0.36, 0.06], [s * 0.2, 0.08, 0.44, 0.075], [s * 0.21, -0.08, 0.48, 0.07]], s < 0 ? canvas : faded, { k: 0.07, smooth: 2 });
      // A lona sobra: pregas que descem da cernelha até a barriga.
      for (const [a, b, r] of [
        [[-0.17, 0.12, 0.2], [-0.235, -0.12, 0.12], 0.02],
        [[-0.2, 0.05, 0.34], [-0.23, -0.17, 0.28], 0.024],
        [[-0.13, 0.17, 0.05], [-0.2, -0.05, -0.03], 0.018],
        [[0.12, 0.18, 0.1], [0.2, 0.1, 0.0], 0.018],
        [[-0.12, -0.24, 0.52], [0.13, -0.24, 0.52], 0.02],
      ] as [V3, V3, number][])
        c.limb(BODY, [[...a, r * 0.7], [(a[0] + b[0]) * 0.52, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r], [...b, r * 0.5]] as unknown as Bead[], faded, { k: 0.035, smooth: 2 });
      const skin = (y: number, z: number): V3 => c.touch(BODY, [-0.6, y, z], [0, y, z]),
        seams = [0.13, 0.03, -0.08, -0.18].map((y) => skin(y, 0.055 + 0.05 * y)),
        hole = skin(-0.12, 0.22),
        plate = skin(0.04, 0.2);
      c.mass(BODY, [0.255, -0.03, 0.24], [0.15, 0.175, 0.225], pit, { k: 0.02, cut: true });
      c.stain(BODY, [0.2, -0.17, 0.24], 0.16, oily, 0.95);
      c.stain(BODY, [0, -0.25, 0.42], 0.17, oily, 0.8);
      c.stain(BODY, [-0.2, 0.1, 0.36], 0.09, oily, 0.6);
      c.stain(BODY, [-0.18, -0.13, 0.1], 0.13, navy, 0.95);
      c.bake(n(0.034, 0.0225, 0.0155), 0.0022, 26, 0.04);
      // Costura, rasgo e o número de série, no flanco esquerdo.
      const left = w.turned([0, 0, 0], [0, -Math.PI / 2, 0]),
        flat = ([x, y, z]: V3): V3 => [z, y, -x];
      left.stitches(BODY, seams.map(flat), n(5, 8, 11), 0.02, 0.006);
      left.gash(BODY, add(flat(hole), [0, 0, 0.01]), 0.075, [0, 0, 0.4]);
      left.stencil(BODY, add(flat(plate), [0, 0, 0.006]), "02", 0.12, dark, 0.012);
      // Espinha: um bloco de aço para cada vértebra, com a barbatana torta.
      for (let i = 0; i < n(5, 7, 7); i++) {
        const z = 0.56 - (i / n(4, 6, 6)) * 0.56,
          y = 0.265 - 0.42 * (z - 0.3) ** 2;
        put(BODY, box(0.085, 0.05, 0.052, [0, y, z], [0, 0, 0.05 * Math.sin(i * 2)]), iron);
        put(BODY, sheet([[-0.03, 0], [0.028, 0], [-0.012, 0.075 - 0.006 * Math.abs(i - 2)], [-0.028, 0.055]], 0.014, [0, y + 0.02, z], [0, -Math.PI / 2, 0.08 * Math.sin(i * 2.7)], 0.003), i % 3 === 2 ? rust : steel);
      }
      cable(BODY, [[-0.055, 0.2, 0.62], [-0.07, 0.27, 0.42], [-0.065, 0.265, 0.18], [-0.05, 0.17, -0.06]], 0.015, black);
      cable(BODY, [[0.06, 0.2, 0.62], [0.07, 0.265, 0.4], [0.075, 0.25, 0.16], [0.06, 0.16, -0.06]], 0.011, red);
      // Peitoral de chapa com a faixa de perigo.
      put(BODY, sheet([[-0.12, 0.13], [0.12, 0.13], [0.145, 0], [0.07, -0.13], [-0.07, -0.13], [-0.145, 0]], 0.03, [0, -0.1, 0.655], [0.22, 0, 0], 0.008), iron);
      for (let i = 0; i < 3; i++) put(BODY, box(0.035, 0.17, 0.008, [-0.07 + i * 0.07, -0.1, 0.676], [0.22, 0, -0.5]), yellow);
      for (const [x, y] of [[-0.1, 0.0], [0.1, 0.0], [-0.05, -0.19], [0.05, -0.19]] as const) bolt(BODY, [x, y, 0.672 + (y < -0.1 ? -0.03 : 0.02)], 0.012);
    }

    /** Dentro do flanco direito: o rack, o motor aceso e as costelas de aço. */
    function engine() {
      const inside = w.turned([0.118, -0.03, 0.24], [0, Math.PI / 2, 0]);
      inside.put(BODY, box(0.42, 0.33, 0.02, [0, 0, -0.02]), pit);
      for (let i = 0; i < n(3, 4, 5); i++) inside.tray(BODY, [0.0, 0.13 - i * (0.26 / n(2, 3, 4)), 0.0], 0.4, 0.042, 0.05, i, n(3, 5, 7), i === 1 ? 0.12 : 0.02 * Math.sin(i * 5));
      // Motor: carcaça, brasa e a ventoinha girando na frente dela.
      const hub = w.turned([0.15, -0.03, 0.27], [0, Math.PI / 2, 0]),
        around = n(12, 20, 30);
      hub.put(BODY, disc(0.112, 0.05, [0, 0, -0.01], around), dark);
      hub.put(BODY, disc(0.094, 0.006, [0, 0, 0.018], around), lit(0x6a0805, CORE));
      hub.put(BODY, hoop(0.07, 0.008, [0, 0, 0.022], around), lit(0xff2c18, CORE));
      hub.put(BODY, hoop(0.105, 0.014, [0, 0, 0.022], around), iron);
      w.turned([0, 0, 0], [0, Math.PI / 2, 0]).fan(FAN, [0, 0, 0.04], 0.088, n(4, 5, 6), rust);
      // Costelas: vergalhões da espinha ao esterno, um deles entortado para fora.
      for (let i = 0; i < 4; i++) {
        const z = 0.07 + i * 0.115,
          out = i === 1 ? 0.075 : 0;
        cable(BODY, [[0.07, 0.24, z + 0.02], [0.2, 0.16, z + 0.01], [0.258 + out, -0.02, z], [0.215 + out * 1.4, -0.17, z + 0.01], [0.1 + out * 1.5, -0.275, z + 0.02]], 0.0135, i % 2 ? steel : iron);
      }
      cable(BODY, [[0.12, 0.1, 0.09], [0.24, 0.04, 0.12], [0.22, -0.12, 0.16], [0.12, -0.18, 0.2]], 0.012, gold);
      cable(BODY, [[0.12, 0.08, 0.4], [0.25, 0.02, 0.36], [0.2, -0.14, 0.32], [0.1, -0.2, 0.34]], 0.014, crimson);
      cable(BODY, [[0.12, -0.08, 0.05], [0.22, -0.1, 0.14], [0.19, -0.15, 0.3], [0.12, -0.12, 0.42]], 0.01, blue);
      sparks(BODY, [0.235, 0.07, 0.1], 0.085, [1, 0.2, 0]);
      // Beirada da lona, arrancada em tiras.
      const edge = w.turned([0, 0, 0], [0, Math.PI / 2, 0]);
      for (let i = 0; i < n(3, 5, 5); i++) edge.rag(BODY, [-0.42 + i * (0.36 / n(2, 4, 4)), 0.125 - 0.02 * Math.abs(i - 2), 0.225 - 0.012 * Math.abs(i - 2)], 0.05, 0.06 + 0.05 * rnd(), 2, i % 2 ? faded : canvas, [0.35, 0, 0.1 * Math.sin(i * 2)]);
    }

    /** Cintura: um fole de borracha com dois pistões, e a bacia de ferro. */
    function waist() {
      w.bellows(LOIN, [[0, 0.02, 0.0], [0, 0.035, -0.24], [0, 0.03, -0.52]], 0.165, 9, black, 0.135);
      for (const s of sides) {
        w.piston(LOIN, [s * 0.145, 0.1, 0.0], [s * 0.13, 0.09, -0.53], 0.022, s < 0 ? 0.62 : 0.4);
        cable(LOIN, [[s * 0.1, -0.08, 0.04], [s * 0.18, -0.14, -0.16], [s * 0.12, -0.07, -0.44]], 0.013, s < 0 ? blue : red);
      }
      for (let i = 0; i < n(3, 5, 5); i++) {
        const z = -0.1 - i * (0.36 / n(2, 4, 4));
        put(LOIN, box(0.06, 0.04, 0.045, [0, 0.185, z], [0, 0, 0.06 * Math.sin(i * 3)]), iron);
        put(LOIN, sheet([[-0.022, 0], [0.022, 0], [-0.014, 0.045]], 0.01, [0, 0.2, z], [0, -Math.PI / 2, 0], 0.002), i === 2 ? rust : steel);
      }
      c.mass(HIPS, [0, 0.02, -0.66], [0.17, 0.14, 0.19], navy, { k: 0.07 });
      c.limb(HIPS, [[-0.13, 0.1, -0.56, 0.05], [0, 0.13, -0.6, 0.055], [0.13, 0.1, -0.56, 0.05]], canvas, { k: 0.05, smooth: 2 });
      c.limb(HIPS, [[-0.1, 0.1, -0.74, 0.03], [0.02, 0.13, -0.78, 0.036], [0.11, 0.08, -0.74, 0.03]], canvas, { k: 0.05, smooth: 2 });
      c.stain(HIPS, [0.12, -0.04, -0.62], 0.12, oily, 0.8);
      c.stain(HIPS, [-0.05, 0.12, -0.74], 0.08, oily, 0.7);
      c.bake(n(0.032, 0.022, 0.0155), 0.002, 28, 0.03);
      put(HIPS, box(0.2, 0.05, 0.3, [0, 0.145, -0.65], [0.1, 0, 0]), iron);
      for (const z of [-0.55, -0.75]) for (const x of [-0.07, 0.07]) w.turned([x, 0.174 - 0.1 * (z + 0.65), z], [-Math.PI / 2, 0, 0]).bolt(HIPS, [0, 0, 0], 0.013);
      put(HIPS, hull([[-0.86, 0.07, 0.05, 0.05], [-0.78, 0.06, 0.09, 0.08]]), dark);
    }

    /** Pescoço de fole, pistões e a coleira de contenção com a corrente partida. */
    function neck() {
      w.bellows(NECK, [[0, 0.01, -0.1], [0, -0.08, 0.06], [0, -0.21, 0.2]], 0.135, 8, black, 0.1);
      for (const [x, r] of [[-0.1, 0.017], [0.105, 0.02]] as const) w.piston(NECK, [x, 0.07, -0.06], [x * 0.75, -0.13, 0.21], r);
      cable(NECK, [[-0.05, 0.13, -0.06], [-0.075, 0.09, 0.08], [-0.05, -0.08, 0.22]], 0.013, red);
      cable(NECK, [[0.045, 0.13, -0.05], [0.09, 0.05, 0.1], [0.06, -0.1, 0.23]], 0.01, gold);
      const collar = w.turned([0, -0.1, 0.095], [0.86, 0, 0]);
      collar.put(NECK, hoop(0.128, 0.021, [0, 0, 0], n(14, 22, 32)), iron);
      collar.put(NECK, hoop(0.132, 0.009, [0, 0, 0.024], n(14, 22, 32)), rust);
      for (let i = 0; i < n(6, 9, 10); i++) {
        const a = (i / n(6, 9, 10)) * Math.PI * 2 + 0.2;
        collar.put(NECK, rod([Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], [Math.cos(a) * 0.195, Math.sin(a) * 0.195, 0], 0.013, 0.001, n(4, 6, 8)), i % 4 === 1 ? rust : blade);
      }
      // LED da coleira: o estado dele se lê de frente, de longe.
      collar.put(NECK, box(0.075, 0.05, 0.035, [0.0, -0.137, 0.012]), dark);
      collar.put(NECK, box(0.05, 0.012, 0.01, [0.0, -0.137, 0.032]), lit(0xff2a16, RING));
      w.links(NECK, [[-0.1, -0.16, 0.14], [-0.125, -0.24, 0.13], [-0.12, -0.36, 0.125]], 0.014);
    }

    /** Cabeça de chapa facetada, com couro de lona costurado no lado esquerdo. */
    function skull() {
      put(HEAD, hull([[-0.15, 0.05, 0.05, 0.05], [-0.1, 0.066, 0.086, 0.078], [0.03, 0.07, 0.1, 0.084], [0.1, 0.056, 0.092, 0.07], [0.14, 0.03, 0.072, 0.05]]), iron);
      put(HEAD, hull([[0.09, 0.02, 0.072, 0.058], [0.2, 0.008, 0.06, 0.046], [0.31, -0.004, 0.047, 0.036], [0.375, -0.01, 0.036, 0.027]]), iron);
      // Chapa de cima do focinho, com respiros, e a trufa de borracha.
      put(HEAD, hull([[0.1, 0.082, 0.034, 0.012], [0.24, 0.052, 0.026, 0.012], [0.36, 0.018, 0.02, 0.01]]), steel);
      put(HEAD, knob([0, 0.004, 0.384], 0.027, 0.02, 0.018, n(7, 10, 14)), black);
      for (const s of sides) {
        put(HEAD, knob([s * 0.011, 0.004, 0.399], 0.0065, 0.0075, 0.005, 6), pit);
        for (let i = 0; i < n(2, 3, 4); i++) put(HEAD, box(0.004, 0.03, 0.009, [s * (0.0625 - i * 0.0036), 0.006 - i * 0.003, 0.18 + i * 0.026], [0.35, s * 0.1, 0]), pit);
        // Arcada: a dobradiça do focinho com o queixo.
        const cheek = w.turned([s * 0.088, -0.03, 0.05], [0, (s * Math.PI) / 2, 0]);
        cheek.put(HEAD, sheet([[-0.075, 0.07], [0.055, 0.075], [0.075, 0.02], [0.03, -0.075], [-0.03, -0.075], [-0.085, 0.0]], 0.022, [0, 0, 0], [0, 0, 0], 0.005), dark);
        cheek.bolt(HEAD, [s * 0.045, 0.045, 0.013], 0.011);
      }
      // Couro do lado esquerdo: lona moldada na chapa, cortada torta no meio.
      c.mass(HEAD, [-0.004, 0.066, 0.0], [0.109, 0.094, 0.15], canvas, { k: 0.05 });
      c.limb(HEAD, [[-0.004, 0.036, 0.1, 0.071], [-0.004, 0.016, 0.2, 0.055], [-0.003, 0.006, 0.28, 0.043]], canvas, { k: 0.05, smooth: 2 });
      for (let i = 0; i < 4; i++) c.limb(HEAD, [[-0.02, 0.088 - i * 0.011, 0.17 + i * 0.03, 0.006], [-0.052 + i * 0.004, 0.062 - i * 0.011, 0.165 + i * 0.03, 0.009], [-0.064 + i * 0.005, 0.014 - i * 0.004, 0.15 + i * 0.03, 0.006]], faded, { k: 0.012, smooth: 2 });
      for (let i = 0; i < 6; i++) c.mass(HEAD, [0.098 + 0.012 * Math.sin(i * 2.3), 0.06, -0.14 + i * 0.09], [0.1, 0.2, 0.062], pit, { k: 0.006, cut: true });
      // Embaixo ela para na arcada: o céu da boca é de chapa.
      c.mass(HEAD, [0, -0.118, 0.26], [0.2, 0.075, 0.24], pit, { k: 0.006, cut: true });
      // Órbita esquerda afundada na lona.
      c.mass(HEAD, [-0.062, 0.062, 0.128], [0.034, 0.03, 0.05], pit, { k: 0.008, cut: true });
      c.stain(HEAD, [-0.07, 0.01, 0.15], 0.05, oily, 0.95);
      c.stain(HEAD, [-0.06, 0.13, -0.05], 0.045, oily, 0.7);
      c.bake(n(0.0165, 0.0105, 0.0072), 0.0011, 60, 0.012);
      stitches(HEAD, [[0.012, 0.166, 0.0], [0.004, 0.158, 0.06], [0.004, 0.128, 0.12]].map(([x, y, z]): V3 => [x, y, z]), n(3, 5, 7), 0.017, 0.004);
      stitches(HEAD, [[0.0, 0.086, 0.17], [-0.004, 0.072, 0.21], [-0.006, 0.058, 0.25]], n(2, 3, 4), 0.016, 0.006);
      // ── Olhos: o da direita é uma câmera; no da esquerda sobrou um ponto ───
      const eye = w.turned([0.058, 0.066, 0.128], [-0.04, 0.32, 0]);
      eye.lens(HEAD, [0, 0, 0], 0.045, true, n(0, 6, 8));
      put(HEAD, knob([-0.06, 0.062, 0.118], 0.0062, 0.0062, 0.005, 8), lit(0xff2412, LED));
      cable(HEAD, [[-0.06, 0.05, 0.12], [-0.085, 0.03, 0.15], [-0.088, -0.015, 0.14], [-0.078, -0.06, 0.15]], 0.0042, crimson);
      cable(HEAD, [[-0.05, 0.05, 0.125], [-0.07, 0.02, 0.165], [-0.066, -0.03, 0.17]], 0.0034, gold);
      // Sobrancelhas de chapa: fechadas para o meio, cara de quem já achou.
      const brow = (x: number, tilt: number, turn: number, tone: Tone) => w.turned([x, 0.112, 0.142], [0.5, turn, tilt]).put(HEAD, sheet([[-0.052, -0.012], [-0.05, 0.016], [0.05, 0.02], [0.054, -0.006], [0.03, -0.017]], 0.02, [0, 0, 0], [0, 0, 0], 0.004), tone);
      brow(0.062, 0.42, 0.3, dark);
      brow(-0.062, -0.42, -0.3, rust);
      // ── Orelhas ──────────────────────────────────────────────────────────
      // Esquerda: concha de aço com a grade do microfone; gira no próprio eixo.
      put(EAR, rod([0, -0.03, 0], [0, 0.03, 0], 0.024, 0.02, n(8, 12, 16)), dark);
      const shell: [number, number][] = [[-0.036, 0.0], [-0.052, 0.07], [-0.046, 0.14], [-0.016, 0.225], [0.012, 0.18], [0.04, 0.1], [0.044, 0.03], [0.03, -0.005]],
        cup = w.turned([0, 0.02, 0], [-0.12, 0, 0.16]);
      cup.put(EAR, sheet(shell, 0.018, [0, 0, -0.012], [0, 0, 0], 0.006), iron);
      cup.put(EAR, sheet(shell.map(([x, y]) => [x * 0.72, 0.014 + y * 0.8] as const), 0.008, [0, 0, 0.0], [0, 0, 0], 0), pit);
      for (const side of [0, 1]) {
        const line = (side ? shell.slice(3) : shell.slice(0, 4)).map(([x, y]): V3 => [x, y, 0.006]);
        cup.cable(EAR, line, 0.0065, steel);
      }
      for (let i = 0; i < n(3, 5, 7); i++) {
        const y = 0.03 + i * (0.12 / n(2, 4, 6));
        cup.put(EAR, rod([-0.036 + 0.0 * i, y, 0.006], [0.034 - 0.02 * (y / 0.15), y + 0.004, 0.006], 0.0022, 0.0022, 4), steel);
      }
      cup.put(EAR, knob([-0.004, 0.06, 0.008], 0.013, 0.013, 0.009, n(7, 9, 12)), lit(0xff2a16, RING));
      cable(HEAD, [[-0.06, 0.13, -0.05], [-0.09, 0.15, -0.09], [-0.07, 0.1, -0.15], [-0.03, 0.05, -0.17]], 0.007, red);
      // Direita: arrancada no parafuso, com os fios de fora.
      put(HEAD, sheet([[-0.03, 0], [-0.036, 0.04], [-0.018, 0.028], [-0.008, 0.062], [0.006, 0.03], [0.018, 0.045], [0.03, 0]], 0.016, [0.07, 0.136, -0.035], [-0.1, 0, -0.35], 0.003), rust);
      scratch(HEAD, [[0.074, 0.15, -0.03], [0.1, 0.19, -0.02], [0.095, 0.215, 0.0], [0.115, 0.23, 0.01]], 0.0042, crimson);
      scratch(HEAD, [[0.082, 0.15, -0.04], [0.112, 0.168, -0.05], [0.125, 0.16, -0.03]], 0.0036, gold);
      sparks(HEAD, [0.112, 0.226, 0.01], 0.06, [0.3, 0.8, 0.3]);
      // ── Ratoeira de cima ─────────────────────────────────────────────────
      jaws(HEAD, upper, -0.046, -1, false);
      put(HEAD, hull([[0.09, -0.044, 0.056, 0.006], [0.23, -0.044, 0.046, 0.006], [0.34, -0.044, 0.034, 0.006]]), pit);
      for (let i = 0; i < n(3, 5, 6); i++) put(HEAD, box(0.082 - i * 0.006, 0.006, 0.008, [0, -0.052, 0.14 + i * (0.2 / n(3, 5, 6))]), dark);
      // Goela: um túnel de chapa, a brasa no fundo e a coroa de lâminas girando.
      put(HEAD, new T.CylinderGeometry(0.066, 0.06, 0.1, n(10, 16, 22), 1, true).rotateX(Math.PI / 2).translate(0, -0.074, 0.05), dark);
      put(HEAD, disc(0.068, 0.008, [0, -0.074, 0.028], n(10, 16, 22)), pit);
      put(HEAD, disc(0.04, 0.006, [0, -0.074, 0.036], n(10, 16, 22)), lit(0xff2410, MAW));
      put(MILL, hoop(0.057, 0.0085, [0, 0, 0], n(10, 16, 22)), iron);
      for (const [r, d, shift, many] of [[0.056, 0.004, 0, n(6, 9, 10)], [0.052, -0.018, 0.3, n(5, 7, 8)]] as const)
        for (let i = 0; i < many; i++) {
          const a = shift + (i / many) * Math.PI * 2,
            to = a + 0.4;
          put(MILL, rod([Math.cos(a) * r, Math.sin(a) * r, d], [Math.cos(to) * r * 0.36, Math.sin(to) * r * 0.36, d + 0.006], 0.0105, 0.001, 4), i % 3 ? blade : rust);
        }
    }
    /** Barra e dentes de uma arcada: triângulos de aço e as presas de um cão. */
    function jaws(id: number, line: T.CatmullRomCurve3, y: number, way: 1 | -1, low: boolean) {
      const at = (u: number, up = 0): V3 => {
        const p = line.getPointAt(u);
        return [p.x, y + up, p.z];
      };
      cable(id, [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((u) => at(u)), 0.0115, low ? dark : iron);
      const many = n(13, 19, 23);
      for (let i = 0; i < many; i++) {
        const u = (i + (low ? 0.5 : 0)) / (many - (low ? 0 : 1)),
          near = Math.min(Math.abs(u - 0.335), Math.abs(u - 0.665)),
          long = 0.036 + 0.008 * Math.sin(i * 2.7 + way);
        if (near < 0.028) continue;
        const [x, , z] = at(u);
        w.tooth(id, at(u), [x * 1.02, y + way * long, z + 0.002], 0.0125);
      }
      // Presas: as de baixo fecham por dentro das de cima.
      for (const u of [0.335, 0.665]) {
        const [x, , z] = at(u);
        w.fang(id, [[x, y - way * 0.008, z, 0.0155], [x * 1.1, y + way * 0.035, z + 0.007, 0.0125], [x * 1.12, y + way * (low ? 0.066 : 0.082), z - 0.002, 0.001]], blade, n(5, 7, 10));
        put(id, rod([x, y - way * 0.004, z], [x * 1.03, y + way * 0.012, z + 0.002], 0.0175, 0.0145, 7), rust);
      }
    }
    function mandible() {
      put(JAW, hull([[-0.03, -0.03, 0.075, 0.022], [0.06, -0.044, 0.064, 0.024], [0.2, -0.046, 0.05, 0.022], [0.3, -0.042, 0.036, 0.02], [0.33, -0.036, 0.024, 0.014]]), dark);
      put(JAW, hull([[0.02, -0.066, 0.04, 0.01], [0.18, -0.07, 0.03, 0.012], [0.28, -0.06, 0.02, 0.01]]), iron);
      for (const s of sides) {
        const hinge = w.turned([s * 0.094, 0.0, 0.0], [0, (s * Math.PI) / 2, 0]);
        hinge.put(JAW, disc(0.034, 0.03, [0, 0, 0], n(10, 14, 20)), iron);
        hinge.bolt(JAW, [0, 0, 0.017], 0.016);
        put(JAW, rod([s * 0.088, -0.01, 0.0], [s * 0.066, -0.042, 0.09], 0.017, 0.013, n(6, 8, 10)), s > 0 ? steel : iron);
        w.piston(JAW, [s * 0.09, -0.012, 0.03], [s * 0.058, -0.03, 0.17], 0.009, 0.5);
      }
      jaws(JAW, lower, -0.02, 1, true);
      put(JAW, hull([[0.0, -0.024, 0.056, 0.006], [0.16, -0.024, 0.045, 0.006], [0.29, -0.022, 0.032, 0.006]]), pit);
      // A língua é uma fita de cabos que escapou do leitor.
      const strip = (id: number, points: V3[]) => {
        for (const x of [-0.015, -0.005, 0.005, 0.015]) cable(id, points.map(([a, b, d]): V3 => [a + x, b, d]), 0.0056, x === 0.005 ? red : crimson);
      };
      strip(JAW, [[0.004, -0.014, 0.06], [0.01, -0.004, 0.18], [0.03, 0.0, 0.29]]);
      strip(TONGUE[0], [[0, 0, 0], [0.006, -0.02, 0.026], [0.012, -0.075, 0.03]]);
      strip(TONGUE[1], [[0, 0, 0], [0.003, -0.045, 0.004], [-0.004, -0.09, 0.0]]);
      if (detail) for (const x of [-0.015, -0.005, 0.005, 0.015]) put(TONGUE[1], rod([x - 0.004, -0.088, 0], [x * 1.5 - 0.004, -0.112 - 0.01 * rnd(), 0], 0.003, 0.001, 4), copper);
    }

    /** Pata: tambor, manga de lona, pistões e três garras que se fincam. */
    function leg({ s, rear, up, low, foot, toe, hip, knee, end, drop }: Leg, i: number) {
      const u: V3 = add(knee, [-hip[0], -hip[1], -hip[2]]),
        d: V3 = add(end, [-knee[0], -knee[1], -knee[2]]),
        on = (v: V3, k: number, x = 0, y = 0, z = 0): V3 => [v[0] * k + x, v[1] * k + y, v[2] * k + z],
        bead = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [...on(v, k, x, y, z), r] as unknown as Bead,
        bare = i === 2,
        /** Bancada virada para o lado de fora da pata. */
        out = (at: V3): Works => w.turned(at, [0, (s * Math.PI) / 2, 0]),
        round = n(7, 10, 14),
        cloth = [canvas, navy, canvas, canvas][i];
      // Coxa ou braço: a lona cobre o ferro, menos na pata pelada.
      if (!bare) {
        c.limb(up, rear ? [bead(u, 0.02, 0.105), bead(u, 0.35, 0.1, 0, 0, 0.01), bead(u, 0.74, 0.064)] : [bead(u, 0.02, 0.092), bead(u, 0.38, 0.085), bead(u, 0.76, 0.062)], cloth, { k: 0.05, smooth: 2 });
        c.limb(up, [bead(u, 0.12, 0.03, s * 0.05, 0, 0.055), bead(u, 0.55, 0.028, s * 0.03, 0, 0.05)], faded, { k: 0.04 });
        c.stain(up, on(u, 0.72), 0.09, oily, 0.8);
        c.bake(n(0.029, 0.0195, 0.0135), 0.0018, 32, 0.02);
        for (let k = 0; k < n(5, 7, 9); k++) {
          const a = (k / n(5, 7, 9)) * Math.PI * 2,
            q = on(u, 0.74, Math.cos(a) * 0.056, 0, Math.sin(a) * 0.056);
          put(up, rod(q, add(q, [Math.cos(a) * 0.01, -0.045 - 0.04 * rnd(), Math.sin(a) * 0.01]), 0.026, 0.001, 4), cloth);
        }
        out(on(u, 0.42, s * (rear ? 0.1 : 0.086))).gash(up, [0, 0, 0], 0.042, [0, 0, 0.5 * s]);
      } else {
        put(up, hull([[0, 0, 0.055, 0.06], [0.2, 0, 0.05, 0.055], [0.4, 0, 0.036, 0.04]]).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...u).normalize())), iron);
        for (const k of [0.32, 0.48, 0.64]) put(up, new T.CylinderGeometry(0.056, 0.056, 0.03, 8, 1).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...u).normalize())).translate(...(on(u, k) as [number, number, number])), yellow);
        w.spring(up, on(u, 0.14, s * 0.075, 0, 0.02), on(u, 0.86, s * 0.055, 0, 0.02), 0.02, 8, 0.005);
      }
      put(up, rod(on(u, 0.5), u, 0.04, 0.034, round), iron);
      w.piston(up, on(u, 0.22, -s * 0.03, 0, rear ? -0.07 : 0.075), on(u, 0.95, -s * 0.02, 0, rear ? -0.045 : 0.045), 0.0165);
      // Ombro e joelho giram em tambores virados para fora.
      const front = out([s * (rear ? 0.045 : 0.05), 0, 0]).drum(up, rear ? 0.105 : 0.115, 0.1);
      if (i === 2) {
        const ring = out([s * 0.05, 0, 0]);
        ring.put(up, hoop(0.06, 0.007, [0, 0, front + 0.006], n(10, 16, 24), 0.5, 4.4), lit(0xff2a16, RING));
        ring.put(up, disc(0.032, 0.02, [0, 0, front + 0.006], n(8, 12, 16)), iron);
      } else out([s * 0.05, 0, 0]).put(up, disc(0.03, 0.02, [0, 0, front + 0.006], n(8, 12, 16)), i ? steel : dead);
      out([0, 0, 0]).drum(low, 0.058, 0.09, { many: n(0, 5, 6) });
      // Canela: ferro em cima, haste polida embaixo.
      put(low, rod(on(d, 0.02), on(d, 0.56), 0.034, 0.029, round), iron);
      put(low, rod(on(d, 0.5), d, 0.0215, 0.0215, round), steel);
      w.piston(low, on(d, 0.1, 0, 0.0, rear ? -0.048 : 0.045), on(d, 0.93, 0, 0, rear ? -0.03 : 0.028), 0.0125, 0.5);
      cable(low, [on(d, 0.0, -s * 0.045, 0.02, 0.01), on(d, 0.28, -s * 0.075, 0, 0.03), on(d, 0.62, -s * 0.05), on(d, 0.98, -s * 0.028)], 0.0085, [red, blue, crimson, gold][i]);
      if (!rear) cable(low, [on(d, 0.0, s * 0.04, 0.03, 0.0), on(d, 0.22, s * 0.07, 0, -0.03), on(d, 0.5, s * 0.03, 0, -0.02)], 0.007, i ? gold : black);
      if (rear) put(low, sheet([[-0.034, 0], [0.034, 0], [0.024, -0.2], [0, -0.25], [-0.024, -0.2]], 0.014, on(d, 0.12, 0, 0, 0.045), [0.62, 0, 0], 0.004), i === 1 ? iron : rust);
      // Pé: haste, bloco e três garras presas pela dobra.
      out([0, 0, 0]).put(foot, disc(0.036, 0.062, [0, 0, 0], n(9, 13, 18)), iron);
      out([s * 0.031, 0, 0]).bolt(foot, [0, 0, 0.002], 0.017);
      put(foot, rod([0, 0, 0], add(drop, [0, 0.012, -0.012]), 0.026, 0.031, round), rear ? steel : iron);
      put(foot, rod([0, -0.01, -0.03], add(drop, [0, 0.012, -0.045]), 0.011, 0.011, 6), dark);
      put(foot, box(0.118, 0.04, 0.075, add(drop, [0, 0.008, -0.014]), [0.12, 0, 0]), iron);
      put(foot, box(0.1, 0.016, 0.085, [0, drop[1] - KNUCKLE + 0.012, drop[2] - 0.02]), dark);
      for (const x of [-0.04, 0.04]) w.turned(add(drop, [x, 0.029, -0.014]), [-Math.PI / 2 + 0.12, 0, 0]).bolt(foot, [0, 0, 0], 0.009);
      for (const [x, turn] of [[-0.043, -0.26], [0, 0], [0.043, 0.26]] as const) {
        const tip = (l: number, y: number): V3 => [x + Math.sin(turn) * l, y, Math.cos(turn) * l],
          long = x ? 0.115 : 0.14;
        put(toe, knob(tip(0.006, 0.004), 0.0215, 0.0215, 0.0215, n(6, 8, 10)), dark);
        w.fang(toe, [[...tip(0, 0.006), 0.0195], [...tip(long * 0.45, 0.014), 0.0185], [...tip(long, -KNUCKLE + 0.004), 0.0022]] as unknown as Bead[], x || !bare ? blade : rust, n(5, 6, 8));
      }
    }

    /** Rabo: vértebras de aço num cabo, até a ponta arrancada. */
    function tail() {
      TAIL.forEach((id, i) => {
        const r = 0.034 - i * 0.004,
          to: V3 = [0, -0.035, -0.125];
        cable(id, [[0, 0, 0], [0.004, -0.014, -0.06], to], r * 0.42, i % 2 ? black : red);
        for (let k = 0; k < n(1, 2, 2); k++) put(id, hull([[-0.026, 0, r * 0.8, r * 0.8], [0.0, 0, r, r], [0.018, 0, r * 0.7, r * 0.7]]).rotateX(-0.27).translate(0, -0.017 * k - 0.004, -0.06 * k - 0.014), (i + k) % 4 === 2 ? rust : iron);
        if (i < 4) put(id, sheet([[-0.014, 0], [0.014, 0], [-0.012, 0.034 - i * 0.004]], 0.007, [0, r * 0.8, -0.014], [0, -Math.PI / 2, 0], 0.001), steel);
        if (i === 5) {
          for (const x of [-0.012, 0, 0.012]) put(id, rod(to, add(to, [x * 1.8, -0.02 + x, -0.07 + Math.abs(x)]), 0.0045, 0.002, 4), copper);
          sparks(id, add(to, [0, -0.02, -0.07]), 0.065, [0, -0.2, -1]);
        }
      });
    }
    /** Cabos da barriga, abas de lona e os crachás presos na coleira. */
    function drapes() {
      ropes.forEach(({ a, b, fall, r, tone }, i) => {
        const [x, , z] = f.place(a),
          [x2, , z2] = f.place(b),
          low = fall * 0.7,
          end: V3 = [0.014 * Math.sin(i * 2.1), -low, 0.01];
        cable(a, [[0, 0.07, 0], [0, 0, 0], [0.014 * Math.sin(i * 1.7), -fall * 0.5, 0.02], [x2 - x, -fall, z2 - z]], r, tone);
        put(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-0.014 * Math.sin(i * 1.7), -low * 0.5, 0.01], end], r, tone);
        w.frayed(b, end, r, i % 2 === 0);
        if (i === 1) sparks(b, add(end, [0, -0.07, 0]), 0.06, [0, -0.6, 0.2]);
      });
      for (const { id, turn, l, tone } of flaps) rag(id, [0, 0.01, 0], 0.085, l, n(2, 3, 3), tone, [0, turn, 0]);
      passes.forEach(({ id, tilt }, i) => w.turned([0, 0, 0], [0, 0, 0], 0.8).badge(id, tilt, !i));
      gash(HIPS, [-0.06, 0.05, -0.845], 0.04, [0, Math.PI, 0.3]);
    }
  }

  // ── Marcha: rasteja baixo quando procura e galopa quando acha ───────────
  const gait = new Crawl({
      legs: legs.map(({ s, rear, end }, i) => ({
        x: end[0] - s * 0.02,
        z: end[2] - 0.47 + (rear ? 0.14 : -0.02),
        walk: [0.75, 0, 0.25, 0.5][i],
        run: [0.88, 0.38, 0, 0.5][i],
        ...(rear ? { ankle: HOCK, ball: 0.075 } : { ankle: WRIST, ball: 0.095 }),
      })),
      ankle: WRIST,
      ball: 0.095,
      heel: 0.03,
      sweep: [0.4, 0.19, 0.98],
      duty: [0.78, 0.52, 0.31],
      fast: [2.6, 4.4],
      lift: 0.1,
      push: 0.62,
      weight: 0.7,
    }),
    struts = legs.map(({ s, rear, up, low, foot, end, knee }) => ({
      joints: [f.bones[up], f.bones[low]],
      tip: new T.Vector3(end[0] - knee[0], end[1] - knee[1], end[2] - knee[2]),
      bend: new T.Vector3(s * (rear ? 0.12 : 0.28), 0.1, rear ? 1 : -1),
      foot: f.bones[foot],
    })),
    neck = f.bones[NECK],
    loin = f.bones[LOIN],
    hips = f.bones[HIPS],
    ear = f.bones[EAR],
    fan = f.bones[FAN],
    mill = f.bones[MILL],
    spine = TAIL.map((id) => f.bones[id]),
    rest = new T.Vector3(...H),
    crane = rest.clone().sub(neck.position),
    tongue = f.bones[TONGUE[0]];
  // Ventoinha e triturador giram soltos: para onde pararem, pararam.
  fan.name = mill.name = "solto";
  let daze = 0,
    bend = 0,
    rise = 0,
    /** Tranco do motor engasgando. */
    stall = 0;
  function walk(b: Beat) {
    const { body, head } = rig,
      { run, going, jolt } = gait,
      soft = b.calm ? 0.6 : 1,
      free = b.kill ? 1 - b.kill.pose.face.w : 1,
      still = (1 - going) * soft,
      pace = 1 - run,
      // Galope: a garupa entra por baixo, as costas esticam, o peito despenca.
      gather = gait.beat(0.46) * run,
      fall = gait.beat(0.2) * run,
      idle = Math.sin(b.t * 0.7 + 0.6 * Math.sin(b.t * 0.23)) * still,
      // O motor vibra parado; o fole da cintura enche e esvazia.
      hum = (0.35 + 0.65 * b.hunt) * Math.sin(b.t * 41) * soft * free,
      pump = Math.sin(b.air * 1.9);
    stall = b.calm || b.kill ? 0 : stutter(b.t, 3.7, 0.5) * (1 - 0.7 * b.hunt);
    daze += ((b.stunned && !b.kill ? 1 : 0) - daze) * (1 - Math.exp(-b.dt * 6));
    bend += (b.turn - bend) * (1 - Math.exp(-b.dt * 6));
    const shake = daze * (0.5 * Math.sin(b.t * 31) + 0.5 * Math.sin(b.t * 47));
    // Procurando, o peito quase encosta no chão.
    const low = 0.05 * going * pace + 0.075 * b.alert * (1 - b.hunt) + 0.05 * b.hunt * (1 - run);
    body.position.set(
      (0.028 * gait.beat(0.3) * pace + 0.03 * idle) * soft + 0.012 * shake,
      -0.4 - low - 0.03 * run + (-0.014 * gait.beat(0.1, 2) * pace + 0.05 * -Math.cos(4 * Math.PI * (gait.phase - 0.2)) * run * going) * soft + 1.3 * jolt + 0.004 * pump * still + 0.0016 * hum - 0.34 * daze,
      -0.47 + 0.05 * gather + 0.06 * b.hunt - 0.1 * b.wind + 0.12 * b.snap,
    );
    body.rotation.set(
      (0.05 * b.alert + 0.13 * fall + 0.022 * gait.beat(0.05, 2) * pace) * soft + 0.24 * daze - 0.12 * b.wind + 0.1 * b.snap,
      (0.07 * gait.beat(0.05) * pace * soft + bend * 0.2) * free,
      (0.06 * gait.beat(0.3) * pace * soft - bend * 0.14 + 0.03 * idle + 0.012 * stall) * free + 0.3 * daze + 0.02 * shake,
    );
    // A coluna ondula de lado andando e dobra para cima e para baixo correndo.
    loin.rotation.set(-0.27 * gather - 0.05 * b.hunt * pace + 0.1 * daze, (-0.15 * gait.beat(0.05) * pace * soft - bend * 0.3) * free, -0.07 * gait.beat(0.3) * pace * soft);
    hips.rotation.set(-0.3 * gather + 0.012 * pump * still, (-0.1 * gait.beat(0.02) * pace * soft - bend * 0.25) * free, 0.09 * gait.beat(0.55) * pace * soft);
    loin.scale.set(1 + 0.03 * pump + 0.05 * b.voice, 1 + 0.02 * pump, 1);
    if (!b.kill) {
      // Cravada na Kai: a cabeça compensa o que o corpo faz e sobe perto dela.
      const up = b.calm ? 0.3 : 0.22 + 0.2 * b.alert + 0.62 * b.near * b.alert - 0.3 * daze;
      rise += (up - rise) * (1 - Math.exp(-b.dt * 5));
      head.rotation.x += 0.9 * -body.rotation.x + 0.1 * b.alert + 0.045 * gait.beat(0.12, 2) * soft - 0.12 * run + 0.25 * daze - 0.5 * rise * (0.4 + b.near) + 1.6 * jolt;
      head.rotation.y -= 0.8 * body.rotation.y;
      head.rotation.z += -0.7 * body.rotation.z + 0.3 * daze + 0.05 * shake + 0.1 * stall;
    }
  }
  function flex(b: Beat) {
    const { head, jaw } = rig;
    head.scale.setScalar(1.24);
    neck.rotation.set(head.rotation.x * 0.45 + 0.1 * gait.beat(0.3) * gait.run - (b.kill ? 0 : rise), head.rotation.y * 0.5, head.rotation.z * 0.4);
    // A cabeça vai na ponta do pescoço, embora não seja filha dele.
    head.position.copy(crane).applyEuler(neck.rotation).add(neck.position);
    if (b.kill) head.position.lerp(rest, b.kill.pose.face.w);
    // Na dúvida a ratoeira bate em falso, como quem prova o ar.
    const snapAt = stutter(b.t + 1.3, 2.9, 0.55 * b.alert * (1 - b.hunt), 21, 7);
    if (!b.kill) jaw.rotation.x = Math.max(0.03, jaw.rotation.x + 0.16 * snapAt);
    // A fita da boca encolhe antes de encostar no piso (posição do quadro anterior).
    tongue.scale.y = T.MathUtils.clamp((tongue.matrixWorld.elements[13] - b.floor - 0.05) / 0.22, 0.25, 1);
    fan.rotation.x -= b.dt * (b.kill ? 30 : (3 + 9 * b.alert + 20 * b.hunt + 8 * b.voice) * (1 - daze)) * (b.calm ? 0.35 : 1);
    mill.rotation.z -= b.dt * (b.kill ? 17 : (0.3 + 1.2 * b.alert + 10 * b.hunt + 6 * b.voice) * (1 - daze)) * (b.calm ? 0 : 1);
    // A orelha procura: gira aos saltos na ronda, crava na Kai quando a ouve.
    const at = b.t / 1.6,
      turn = Math.floor(at),
      seek = (k: number) => (Math.abs(Math.sin(k * 91.7 + 2.3) * 43758.5) % 1) * 2 - 1,
      ease = T.MathUtils.smoothstep(at - turn, 0, 0.16),
      swivel = T.MathUtils.lerp(seek(turn - 1), seek(turn), ease) * 0.95;
    ear.rotation.set(-0.5 * gait.run * b.hunt + 0.3 * daze, swivel * (1 - b.hunt) * (1 - daze) - 0.1 + 0.05 * Math.sin(b.t * 37) * b.hunt, -0.12 * b.alert + 0.35 * daze);
    // Rabo duro: baixo na ronda, levanta quando corre.
    const lift = 0.42 * gait.run + 0.2 * b.hunt;
    spine.forEach((p, i) => {
      const lag = 1.3 * b.t + 1.6 * b.chase - i * 0.7;
      p.rotation.set((i ? 0.02 : -0.55) + lift * (i ? 0.12 : 1) + 0.05 * Math.sin(lag * 0.8) + 0.1 * gait.beat(0.4 + i * 0.05) * gait.run, (0.09 * Math.sin(lag) + 0.05 * gait.beat(0.1 + i * 0.06) * (1 - gait.run)) * (b.calm ? 0.6 : 1), 0);
    });
  }
  const front = (i: 0 | 1) => {
    const { up, low, s } = legs[i * 2];
    return { joints: [f.bones[up], f.bones[low]], tip: struts[i * 2].tip, bend: new T.Vector3(s, 0.35, 0) };
  };
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: { left: front(0), right: front(1) },
    gaze: new T.Vector3(0.058, 0.066, 0.16),
    rooted: true,
    gait,
    walk,
    tread(b) {
      plod(struts, gait.feet, b.root, !!b.kill);
      // As garras ficam no piso enquanto o resto do pé já subiu.
      legs.forEach(({ toe }, i) => {
        const { pitch, down } = gait.feet[i];
        f.bones[toe].rotation.x = -pitch * (down ? 1 : 0.62);
      });
    },
    flex,
    glow: (i, b) => shine(i, b, daze),
  };
}
