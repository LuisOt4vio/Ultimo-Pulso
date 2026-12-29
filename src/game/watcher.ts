import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Crawl } from "./crawl";
import { Frame, GROUND, SOLE, Tether, add, drool, knob, palm, placer, plod, rod, splay, tube, type Beast, type Beat, type Detail, type Grasp, type Rig } from "./beast";
import { CORE, EYE as BEAM, LED, MAW, RING, black, blade, blue, box, canvas, card, crimson, dark, dead, disc, faded, gold, hoop, hull, iron, lit, navy, oil, oily, pit, red, rust, sheet, shine, steel, stutter, works, yellow } from "./works";

// Vigia: a câmera que olhava o prédio inteiro. Uma carcaça de aço do tamanho de um
// torso com um olho só, de esmalte trincado e fios no lugar das veias. A íris é um
// diafragma de lâminas; atrás dela há um triturador. As pálpebras são duas conchas
// de aço com dentes na beira. Anda em quatro braços de guindaste que terminam em
// mãos, leva dois arpões de ar comprimido e arrasta pelo cabo o monitor em que
// assistia a tudo.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   esquerda — coberto por uma capa de lona costurada;
//   direita  — tampa arrancada, com o rack e a ventoinha à mostra.

const enamel: Tone = { color: 0x8a8068, channel: -1, finish: [0, 0.24] },
  casing: Tone = { color: 0x4a4436, channel: -1, finish: [0.05, 0.7] },
  glass: Tone = { color: 0x07080a, channel: -1, finish: [0.35, 0.09] };

const EYE: V3 = [0, 0.03, 0.13],
  R = 0.3,
  /** Raio da íris e da pupila em repouso. */
  IRIS = 0.142,
  PUPIL = 0.052,
  /** Raio de fora das pálpebras. */
  LID = 0.344,
  LINKS = 14,
  GAP = 0.13,
  /** Dobradiça da boca. */
  HINGE: V3 = [0, -0.3, 0.0];
/** Vira a casca do avesso: a parede de dentro. */
function flip(geo: T.BufferGeometry) {
  const i = geo.index!,
    n = geo.attributes.normal;
  for (let k = 0; k < i.count; k += 3) {
    const a = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, a);
  }
  for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
  return geo;
}

export function watcher(rig: Rig): Beast {
  const f = new Frame(rig),
    BODY = 0,
    BALL = f.adopt(rig.head, BODY, ...EYE),
    LOWER = f.adopt(rig.jaw, BODY, ...EYE),
    UPPER = f.joint(BODY, ...EYE),
    HOLE = f.joint(BALL, ...EYE),
    MILL = f.joint(BALL, ...add(EYE, [0, 0, 0.1])),
    CHIN = f.joint(BODY, ...HINGE),
    FAN = f.joint(BODY, 0.415, 0.16, -0.04),
    MAST = f.joint(BODY, -0.02, 0.5, -0.14),
    CAMS = ([[-0.13, 0.75, -0.08], [0.1, 0.82, -0.12], [0.2, 0.64, -0.18]] as const).map(([x, y, z]) => f.joint(MAST, x, y, z));
  const sides = [-1, 1] as const;

  // ── Quatro patas de guindaste, abertas até o chão ───────────────────────
  type Leg = { s: number; n: number; up: number; low: number; foot: number; hip: V3; knee: V3; wrist: V3; out: V3 };
  const legs = sides.flatMap((s) =>
    ([[0.1, 0.72, 0.7], [-0.32, 0.78, -0.7]] as const).map(([hz, fx, fz], n): Leg => {
      const hip: V3 = [s * 0.24, -0.4, hz],
        knee: V3 = [s * 0.86, 0.14 - 0.05 * n, fz * 0.62],
        wrist: V3 = [s * fx, GROUND - SOLE, fz],
        up = f.joint(BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...wrist);
      return { s, n, up, low, foot, hip, knee, wrist, out: n ? [s * 0.85, -0.05, 0.35] : [s * 0.5, -0.05, 0.86] };
    }),
  );
  const flat: Grasp = { size: 1.62, bend: [0.05, 0.24, 0.2], long: 1.42, fan: 0.24, nail: 1.1, thumb: [0.3, 0.2] };
  const soles = legs.map(({ s, wrist, out }) => {
    // Palma para baixo, dedos para a frente e para fora.
    const y = new T.Vector3(...(out as [number, number, number])).normalize().negate(),
      z = new T.Vector3(0, -1, 0).addScaledVector(y, y.y).normalize(),
      x = new T.Vector3().crossVectors(y, z);
    return placer([...wrist], new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), -s);
  });
  const palms = legs.map(({ foot }, i) => palm(f, foot, soles[i], flat));
  const claws = palms.map((p, i) => splay(f, p, soles[i], flat));
  // ── Dois braços com lançador de arpão ───────────────────────────────────
  const arms = sides.map((s) => {
    const shoulder: V3 = [s * 0.27, -0.34, -0.06],
      elbow: V3 = [s * 0.6, -0.5, 0.2],
      wrist: V3 = [s * 0.5, -0.26, 0.72],
      up = f.joint(BODY, ...shoulder),
      low = f.joint(up, ...elbow),
      fist = f.joint(low, ...wrist);
    return { s, up, low, fist, shoulder, elbow, wrist };
  });
  const spears = arms.map(({ s, fist, wrist }) => {
    const at = add(wrist, [-s * 0.045, 0, 0.125]);
    return { id: f.joint(fist, ...at), at, dir: new T.Vector3(-s * 0.16, 0.1, 1).normalize() };
  });
  const REACH = 0.78;

  const nerve = Array.from({ length: LINKS }, (_, i) => f.joint(BODY, 0.02, -0.42 - i * GAP, -0.36)),
    tether = new Tether(rig.body, nerve.map((id) => f.bones[id]), GAP, 0.035, 0.175, 0.4),
    root0 = new T.Vector3(0.02, -0.42, -0.36);
  const ropes = ([[-0.09, 0.02, 0.2, 0.019, red], [0.07, -0.06, 0.3, 0.015, black], [-0.02, -0.16, 0.24, 0.017, gold], [0.12, 0.06, 0.16, 0.012, blue]] as const).map(([x, z, fall, r, tone], i) => {
    const y = -0.56,
      a = f.hang(BODY, [x, y, z], [0.12, 0.07, 0.11], 1.2 + i * 0.22, i * 1.7, 0.3),
      b = f.hang(a, [x * 1.1, y - fall, z + 0.02], [0.2, 0.1, 0.17], 1.3 + i * 0.22, i * 1.7 - 0.9, 0.4);
    return { a, b, fall, r, tone };
  });
  const cloth = ([[-0.36, 0.02, 0.1], [-0.3, -0.24, 0.02], [-0.28, 0.0, -0.42], [-0.02, -0.02, -0.5]] as const).map(([x, y, z], i) => f.hang(BODY, [x, y - 0.12, z], [0.08, 0.05, 0.08], 1 + i * 0.13, i * 1.6, 0.35));

  // Fios de óleo de pálpebra a pálpebra e da beira de baixo.
  const rim = (a: number, drop = 0): V3 => add(EYE, [Math.sin(a) * (R + 0.034), drop, Math.cos(a) * (R + 0.034)]);
  const spitty = drool(
    f,
    UPPER,
    LOWER,
    [-0.62, 0.3].map((a) => ({ from: rim(a, 0.008), to: rim(a * 0.96, -0.012) })),
    ([[-0.46, 0.24], [0.14, 0.36], [0.5, 0.2]] as const).map(([a, length]) => ({
      at: add(rim(a, -0.062), [Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012]),
      run: [rim(a, 0.0), add(rim(a, -0.018), [Math.sin(a) * 0.017, 0, Math.cos(a) * 0.017]), add(rim(a, -0.042), [Math.sin(a) * 0.016, 0, Math.cos(a) * 0.016])],
      out: [Math.sin(a), 0, Math.cos(a)] as V3,
      length,
    })),
    { slime: oil, blood: oil },
    0.4,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from, true),
      w = works(c, detail, 0x3e11),
      { n, rnd, put, fang, bolt, cable, scratch, sparks, stitches, rag, tooth } = w,
      round = n(6, 9, 13);
    /** Calota em volta do eixo Z: do ângulo `a` ao `b`, contados da frente. */
    const dome = (r: number, a: number, b: number, at: V3, [x, y, z]: V3 = [1, 1, 1]) =>
      new T.SphereGeometry(r, n(14, 24, 36), n(6, 10, 15), 0, Math.PI * 2, a, b - a).rotateX(Math.PI / 2).scale(x, y, z).translate(...(at as [number, number, number]));
    housing();
    hood();
    hatch();
    mouth();
    eyeball();
    lids();
    turret();
    cranes();
    guns();
    drapes();
    monitor();
    lookouts();
    spitty.carve(c);
    return c.finish();

    /** Carcaça redonda, aro da órbita e a viseira que pesa sobre o olho. */
    function housing() {
      put(BODY, dome(0.43, 1.03, Math.PI, [0, 0.05, -0.08], [1, 1.04, 1.02]), iron);
      // Emendas da carcaça: quatro nervuras rebitadas.
      for (const a of [0.55, 1.35, 2.1, 2.9, 4.1, 5.2]) {
        const line = Array.from({ length: 7 }, (_, i): V3 => {
          const u = 1.06 + (i / 6) * 1.75;
          return [Math.cos(a) * Math.sin(u) * 0.436, 0.05 + Math.sin(a) * Math.sin(u) * 0.452, -0.08 + Math.cos(u) * 0.444];
        });
        put(BODY, tube(line, 0.0135, n(4, 5, 7), n(6, 10, 16)), a > 3 ? rust : dark);
      }
      put(BODY, new T.RingGeometry(0.2, 0.385, n(18, 28, 44)).translate(0, EYE[1], 0.118), pit);
      put(BODY, hoop(0.377, 0.03, [0, EYE[1], 0.138], n(22, 34, 52)), steel);
      put(BODY, hoop(0.405, 0.017, [0, EYE[1], 0.112], n(20, 30, 44)), rust);
      w.bolts(BODY, [0, EYE[1], 0.166], 0.378, n(8, 12, 16), 0.0145, 0.2);
      // Viseira torta, com a faixa de aviso quase apagada.
      const visor = w.turned([0, EYE[1] + 0.012, 0.25], [0.14, 0, 0.05]);
      visor.put(BODY, new T.CylinderGeometry(0.4, 0.425, 0.24, n(10, 18, 28), 1, true, -1.12, 2.2).rotateX(-Math.PI / 2), iron);
      visor.put(BODY, flip(new T.CylinderGeometry(0.39, 0.415, 0.24, n(10, 18, 28), 1, true, -1.12, 2.2).rotateX(-Math.PI / 2)), dark);
      visor.put(BODY, hoop(0.42, 0.0105, [0, 0, 0.12], n(14, 24, 36), Math.PI / 2 - 1.08, 2.2), steel);
      for (let i = 0; i < 5; i++) {
        const a = -0.72 + i * 0.36;
        visor.turned([Math.sin(a) * 0.418, Math.cos(a) * 0.418, 0.05], [0, 0, -a]).put(BODY, box(0.05, 0.006, 0.11, [0, 0.003, 0], [0, 0.6, 0]), yellow);
      }
      for (const a of [-1.0, -0.5, 0, 0.5, 0.96]) visor.turned([Math.sin(a) * 0.408, Math.cos(a) * 0.408, -0.08], [-Math.PI / 2, 0, -a]).bolt(BODY, [0, 0, 0.006], 0.012);
      // Duas luzes de gravação, uma morta.
      for (const s of sides) {
        const lamp = w.turned([s * 0.385, -0.235, 0.14], [0.35, s * 0.6, 0]);
        lamp.put(BODY, disc(0.032, 0.05, [0, 0, 0], n(9, 14, 20)), dark);
        lamp.put(BODY, knob([0, 0, 0.026], 0.021, 0.021, 0.012, n(8, 12, 16)), s < 0 ? lit(0xff2412, RING) : dead);
        lamp.put(BODY, hoop(0.026, 0.0055, [0, 0, 0.026], n(9, 14, 20)), steel);
      }
      cable(BODY, [[0.37, -0.25, 0.1], [0.43, -0.13, 0.05], [0.46, 0.02, 0.0], [0.42, 0.08, -0.05]], 0.011, red);
      cable(BODY, [[0.36, -0.26, 0.08], [0.44, -0.2, -0.05], [0.42, -0.12, -0.22], [0.3, -0.2, -0.36]], 0.013, black);
    }

    /** Capa de lona costurada: cobre o lado esquerdo e rasga antes do direito. */
    function hood() {
      c.mass(BODY, [-0.01, 0.055, -0.09], [0.452, 0.472, 0.458], canvas, { k: 0.05 });
      for (let i = 0; i < 4; i++) {
        // Dobras puxadas para trás.
        const y = 0.36 - i * 0.18;
        c.limb(BODY, [[-0.28 - 0.05 * Math.min(i, 2), y + 0.03, 0.06, 0.018], [-0.39 - 0.02 * (i % 2), y - 0.02, -0.12, 0.024], [-0.29, y - 0.05, -0.34, 0.016]], i % 2 ? faded : canvas, { k: 0.05, smooth: 3 });
      }
      c.mass(BODY, [0.0, 0.03, 0.42], [0.62, 0.62, 0.365], pit, { k: 0.012, cut: true, turn: [0, -0.18, 0] });
      c.mass(BODY, [0.36, 0.0, -0.1], [0.31, 0.62, 0.7], pit, { k: 0.012, cut: true, turn: [0, 0, 0.16] });
      c.mass(BODY, [-0.3, 0.3, -0.38], [0.11, 0.09, 0.09], pit, { k: 0.01, cut: true });
      c.stain(BODY, [-0.4, -0.1, -0.05], 0.16, oily, 0.85);
      c.stain(BODY, [-0.2, 0.46, -0.1], 0.14, navy, 0.85);
      c.stain(BODY, [-0.1, 0.1, -0.53], 0.18, oily, 0.75);
      c.bake(n(0.05, 0.0335, 0.0235), 0.0026, 20, 0.05);
      for (let i = 0; i < n(3, 5, 6); i++) {
        const a = 2.2 + i * (1.75 / n(2, 4, 5));
        w.turned([Math.cos(a) * 0.435, 0.05 + Math.sin(a) * 0.45, 0.085], [0, -0.35, a - Math.PI / 2]).rag(BODY, [0, 0, 0], 0.075, 0.07 + 0.05 * rnd(), 2, i % 2 ? faded : canvas, [0.2, 0, Math.PI]);
      }
      stitches(BODY, [[-0.06, 0.505, 0.0], [-0.2, 0.445, 0.035], [-0.33, 0.33, 0.045]], n(4, 7, 10), 0.03, 0.02);
      w.turned([-0.445, 0.05, -0.12], [0, -1.5, 0]).gash(BODY, [0, 0, 0.012], 0.062, [0, 0, 0.3]);
    }

    /** Tampa arrancada: rack de luzes, ventoinha e um maço de fios. */
    function hatch() {
      const h = w.turned([0.37, 0.05, -0.1], [0, 1.32, 0]);
      h.put(BODY, sheet([[-0.13, 0.2], [0.13, 0.2], [0.15, 0.1], [0.15, -0.13], [0.11, -0.19], [-0.11, -0.19], [-0.15, -0.13], [-0.15, 0.1]], 0.02, [0, 0, 0.045], [0, 0, 0], 0.002), pit);
      for (let i = 0; i < 4; i++) h.put(BODY, i % 2 ? box(0.03, 0.36, 0.03, [i > 1 ? 0.145 : -0.145, 0, 0.06]) : box(0.3, 0.026, 0.03, [0, i ? -0.185 : 0.195, 0.06]), i === 3 ? rust : dark);
      for (let i = 0; i < 4; i++) h.tray(BODY, [0.0, 0.035 - i * 0.05, 0.07], 0.24, 0.036, 0.03, i, n(4, 6, 8), i === 1 ? 0.11 : 0);
      h.put(BODY, hoop(0.062, 0.009, [-0.06, 0.115, 0.075], n(12, 18, 26)), steel);
      w.turned([0, 0, 0], [0, 1.32, 0]).fan(FAN, [0, 0, 0], 0.057, 5, iron);
      h.cable(BODY, [[0.05, 0.16, 0.06], [0.08, 0.12, 0.11], [0.05, 0.05, 0.12], [0.1, -0.02, 0.09]], 0.009, crimson);
      h.cable(BODY, [[0.02, 0.17, 0.06], [0.05, 0.09, 0.125], [0.1, 0.06, 0.1], [0.12, -0.08, 0.08]], 0.008, gold);
      h.sparks(BODY, [0.11, -0.02, 0.1], 0.09, [0, 0, 1]);
      for (const [x, y] of [[-0.12, 0.17], [0.12, 0.17], [-0.12, -0.16], [0.12, -0.16]] as const) h.bolt(BODY, [x, y, 0.076], 0.0105);
    }

    /** A boca de baixo: uma armadilha que não para de mastigar. */
    function mouth() {
      const j = (x: number, y: number, z: number): V3 => [x - HINGE[0], y - HINGE[1], z - HINGE[2]],
        rim = (x: number) => 0.325 - 5 * x * x;
      put(BODY, hull([[-0.12, -0.36, 0.15, 0.07], [0.12, -0.375, 0.165, 0.075], [0.24, -0.385, 0.14, 0.06], [0.31, -0.385, 0.1, 0.045]]), dark);
      put(BODY, sheet([[-0.088, 0.036], [0.088, 0.036], [0.08, -0.034], [-0.08, -0.034]], 0.014, [0, -0.381, 0.315], [0, 0, 0], 0.005), iron);
      w.stencil(BODY, [0, -0.381, 0.3255], "05", 0.056, yellow, 0.005);
      for (const x of [-0.072, 0.072]) bolt(BODY, [x, -0.381, 0.323], 0.0075);
      cable(BODY, [-0.135, -0.075, 0, 0.075, 0.135].map((x): V3 => [x, -0.438, rim(x)]), 0.0135, iron);
      const many = n(9, 11, 13);
      for (let i = 0; i < many; i++) {
        const x = ((i / (many - 1)) * 2 - 1) * 0.13;
        tooth(BODY, [x, -0.44, rim(x)], [x * 1.02, -0.5 - 0.016 * Math.sin(i * 2.7), rim(x) + 0.004], 0.012);
      }
      put(BODY, box(0.21, 0.09, 0.02, [0, -0.475, 0.12]), pit);
      put(BODY, disc(0.036, 0.01, [0, -0.475, 0.134], n(9, 14, 20)), lit(0xff2410, MAW));
      put(BODY, hoop(0.045, 0.008, [0, -0.475, 0.138], n(9, 14, 20)), iron);
      for (const s of sides) {
        put(CHIN, sheet([[-0.045, 0.03], [0.03, 0.03], [0.1, -0.16], [0.3, -0.225], [0.29, -0.265], [0.06, -0.24], [-0.02, -0.15]], 0.02, j(s * 0.165, -0.3, 0.0), [0, -Math.PI / 2, 0], 0.005), s < 0 ? iron : rust);
        w.turned(j(s * 0.178, -0.3, 0), [0, (s * Math.PI) / 2, 0]).drum(CHIN, 0.042, 0.03, { many: n(0, 4, 5) });
        w.piston(CHIN, j(s * 0.185, -0.36, 0.05), j(s * 0.13, -0.535, 0.24), 0.0125, 0.5);
      }
      put(CHIN, sheet([[-0.13, 0.0], [0.13, 0.0], [0.105, -0.055], [0.05, -0.075], [-0.05, -0.075], [-0.105, -0.055]], 0.03, j(0, -0.53, 0.3), [0.12, 0, 0], 0.007), iron);
      put(CHIN, box(0.26, 0.02, 0.26, j(0, -0.548, 0.17)), dark);
      for (const x of [-0.09, 0.09]) bolt(CHIN, j(x, -0.553, 0.318), 0.012);
      const low = n(8, 10, 12);
      for (let i = 0; i < low; i++) {
        const x = (((i + 0.5) / low) * 2 - 1) * 0.122;
        tooth(CHIN, j(x, -0.53, rim(x) - 0.006), j(x * 1.02, -0.475 + 0.012 * Math.sin(i * 2.3), rim(x) - 0.004), 0.0115);
      }
    }

    /** O olho: esmalte trincado, fios por veias, o diafragma e o triturador. */
    function eyeball() {
      const edge = Math.asin((IRIS + 0.004) / R),
        on = (b: number, a: number, lift = 0): V3 => [Math.sin(b) * Math.cos(a) * (R + lift), Math.sin(b) * Math.sin(a) * (R + lift), Math.cos(b) * (R + lift)];
      put(BALL, dome(R, edge, 2.1, [0, 0, 0]), enamel);
      for (let i = 0; i < n(9, 15, 24); i++) {
        // Nascem nos cantos, se dividem e morrem antes da íris.
        const a = (i % 2 ? 0 : Math.PI) + (rnd() - 0.5) * 2.7,
          close = 0.62 + rnd() * 0.35,
          line = Array.from({ length: 7 }, (_, k): V3 => on(1.5 + (close - 1.5) * (k / 6), a + 0.1 * Math.sin(k * 2.3 + i * 1.7), -0.001));
        cable(BALL, line, 0.0022 + 0.0032 * rnd(), i % 5 === 4 ? black : i % 3 ? red : crimson);
      }
      for (const [b, a, turn] of [[0.62, 0.9, 1], [0.58, 2.5, -1], [0.66, 4.4, 1]] as const) {
        let at = on(b, a, 0.0006);
        for (let k = 1; k < 7; k++) {
          const next = on(b + k * 0.1, a + turn * 0.09 * Math.sin(k * 2.1) + 0.02 * k, 0.0006);
          scratch(BALL, [at, next], 0.0026 - 0.0003 * k, pit);
          at = next;
        }
      }
      // Anel de luzes em volta do diafragma.
      const z = Math.sqrt(R * R - IRIS * IRIS);
      put(BALL, hoop(IRIS + 0.008, 0.0125, [0, 0, z + 0.002], n(20, 32, 48)), steel);
      put(BALL, hoop(IRIS + 0.031, 0.007, [0, 0, z - 0.014], n(18, 28, 40)), dark);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.26;
        put(BALL, knob([Math.cos(a) * (IRIS + 0.027), Math.sin(a) * (IRIS + 0.027), z - 0.007], 0.0095, 0.0095, 0.008, n(5, 7, 10)), i % 5 === 3 ? dead : lit(0xff2814, RING));
      }
      // Goela: paredes de aço, anéis e a brasa no fundo.
      put(BALL, flip(new T.CylinderGeometry(0.136, 0.105, 0.4, n(14, 22, 32), 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.055)), dark);
      for (let i = 0; i < 4; i++) put(BALL, hoop(0.129 - i * 0.007, 0.0085, [0, 0, 0.2 - i * 0.085], n(14, 22, 32)), i % 2 ? rust : iron);
      put(BALL, disc(0.108, 0.01, [0, 0, -0.13], n(14, 22, 30)), lit(0x8a0c04, BEAM));
      put(BALL, disc(0.066, 0.012, [0, 0, -0.126], n(12, 18, 26)), lit(0xff2a10, BEAM));
      put(BALL, disc(0.026, 0.014, [0, 0, -0.122], n(8, 12, 18)), lit(0xffb48c, BEAM));
      // Duas coroas de dentes: a de fora parada, a de dentro girando.
      const crown = (id: number, r: number, at: number, many: number, long: number) => {
        for (let i = 0; i < many; i++) {
          const a = (i / many) * Math.PI * 2,
            [x, y] = [Math.cos(a), Math.sin(a)],
            l = long * (0.85 + 0.3 * Math.abs(Math.sin(i * 2.1)));
          fang(id, [[x * r, y * r, at, 0.0135], [x * (r - l * 0.55), y * (r - l * 0.55), at + 0.022, 0.009], [x * (r - l), y * (r - l), at + 0.012, 0.0012]] as unknown as Bead[], blade, n(4, 5, 7));
        }
      };
      crown(BALL, 0.13, 0.185, n(9, 12, 14), 0.052);
      put(MILL, hoop(0.115, 0.011, [0, 0, 0], n(14, 22, 30)), steel);
      crown(MILL, 0.112, 0, n(7, 9, 11), 0.062);
      // A lâmpada na ponta do eixo do moinho: é ela que se vê pela pupila.
      put(MILL, rod([0, 0, -0.22], [0, 0, 0.06], 0.013, 0.02, n(6, 9, 12)), dark);
      put(MILL, knob([0, 0, 0.082], 0.036, 0.036, 0.03, n(9, 14, 20)), lit(0xff2a10, BEAM));
      put(MILL, knob([0, 0, 0.098], 0.018, 0.018, 0.02, n(7, 10, 14)), lit(0xffb48c, BEAM));
      put(MILL, hoop(0.037, 0.006, [0, 0, 0.074], n(9, 14, 20)), steel);
      diaphragm();
    }

    /** Nove lâminas: a beira de dentro segue a pupila, a de fora fica no globo. */
    function diaphragm() {
      const rings = n(3, 4, 6),
        across = n(3, 4, 6),
        many = 9;
      for (let b = 0; b < many; b++) {
        const pos: number[] = [],
          grow: number[] = [],
          index: number[] = [];
        for (let j = 0; j <= rings; j++)
          for (let i = 0; i <= across; i++) {
            const u = j / rings,
              v = i / across,
              r = PUPIL + (IRIS + 0.004 - PUPIL) * u,
              a = ((b + v * 1.22) / many) * Math.PI * 2 + 0.85 * (1 - u);
            pos.push(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(R * R - r * r) - 0.026 * (1 - u) - 0.006 + 0.0075 * v);
            grow.push(1 - u);
          }
        for (let j = 0; j < rings; j++)
          for (let i = 0; i < across; i++) {
            const a = j * (across + 1) + i,
              d = a + across + 1;
            index.push(a, d, a + 1, d, d + 1, a + 1);
          }
        const leaf = new T.BufferGeometry();
        leaf.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        leaf.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(grow.length * 2), 2));
        leaf.setIndex(index);
        leaf.computeVertexNormals();
        put(BALL, leaf, b % 3 === 1 ? iron : b % 3 ? dark : steel);
        const bones = leaf.attributes.skinIndex,
          weights = leaf.attributes.skinWeight;
        grow.forEach((g, i) => {
          bones.setXYZW(i, HOLE, BALL, 0, 0);
          weights.setXYZW(i, g, 1 - g, 0, 0);
        });
      }
    }

    /** Pálpebras: duas conchas de aço com dentes que se encaixam. */
    function lids() {
      for (const [id, d] of [[UPPER, 1], [LOWER, -1]] as const) {
        const shell = (r: number) => {
          const geo = new T.SphereGeometry(r, n(10, 18, 28), n(4, 7, 11), 0, Math.PI, 0, Math.PI / 2);
          return d > 0 ? geo : geo.rotateZ(Math.PI);
        };
        put(id, shell(LID), d > 0 ? iron : rust);
        put(id, flip(shell(LID - 0.022)), pit);
        put(id, new T.TorusGeometry(LID - 0.008, 0.0145, n(5, 6, 8), n(14, 24, 36), Math.PI).rotateX(Math.PI / 2), steel);
        for (const a of [-0.95, -0.32, 0.3, 0.92])
          put(id, tube([0.12, 0.45, 0.8, 1.15].map((e): V3 => [Math.sin(a) * Math.cos(e) * (LID + 0.002), d * Math.sin(e) * (LID + 0.002), Math.cos(a) * Math.cos(e) * (LID + 0.002)]), 0.0095, n(4, 5, 7), n(4, 7, 10)), dark);
        for (let i = 0; i < n(5, 9, 11); i++) {
          const a = -1.15 + i * (2.3 / n(4, 8, 10));
          w.turned([Math.sin(a) * (LID - 0.002), d * 0.052, Math.cos(a) * (LID - 0.002)], [-d * 0.15, a, 0]).bolt(id, [0, 0, 0.002], 0.0105);
        }
        const many = n(9, 11, 13);
        for (let i = 0; i < many; i++) {
          const a = -1.02 + ((i + (d > 0 ? 0 : 0.5)) / (many - 1)) * 2.04,
            r = LID - 0.004,
            l = (d > 0 ? 0.062 : 0.045) + 0.016 * Math.sin(i * 2.4);
          if (a > 1.05) continue;
          tooth(id, [Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(a) * (r + 0.004), -d * l, Math.cos(a) * (r + 0.004)], 0.0135);
        }
        if (d > 0) {
          // Trincas e um remendo soldado por cima da pálpebra.
          const lay = (a: number, e: number): V3 => [Math.sin(a) * Math.cos(e) * (LID + 0.001), Math.sin(e) * (LID + 0.001), Math.cos(a) * Math.cos(e) * (LID + 0.001)];
          scratch(id, [lay(0.05, 0.08), lay(0.12, 0.2), lay(0.02, 0.32), lay(0.14, 0.46), lay(0.1, 0.62)], 0.0038, pit);
          w.turned(lay(-0.62, 0.38), [-0.38, -0.62, 0.2]).put(id, sheet([[-0.06, 0.05], [0.055, 0.056], [0.065, -0.045], [-0.05, -0.055]], 0.012, [0, 0, 0.002], [0, 0, 0], 0.004), rust);
        }
      }
    }

    /** Base giratória: coroa dentada, cubo e os suportes das patas. */
    function turret() {
      put(BODY, new T.CylinderGeometry(0.2, 0.23, 0.14, n(12, 20, 30)).translate(0, -0.4, -0.1), iron);
      put(BODY, new T.CylinderGeometry(0.17, 0.13, 0.13, n(12, 20, 30)).translate(0, -0.53, -0.1), dark);
      w.turned([0, -0.462, -0.1], [Math.PI / 2, 0, 0]).gear(BODY, [0, 0, 0], 0.262, n(18, 26, 32), 0.03, rust, 5);
      w.bellows(BODY, [[0.0, -0.55, -0.1], [0, -0.63, -0.1]], 0.1, 3, black, 0.075);
      for (const { hip, s, n: back } of legs) {
        put(BODY, rod([s * 0.08, -0.42, hip[2] * 0.6 - 0.04], [hip[0], hip[1], hip[2]], 0.05, 0.045, round), dark);
        w.turned(add(hip, [0, 0, back ? -0.05 : 0.05]), [0, back ? Math.PI : 0, 0]).drum(BODY, 0.074, 0.03, { many: n(0, 5, 6) });
      }
      for (const { shoulder, s } of arms) put(BODY, rod([s * 0.12, -0.36, -0.08], [...shoulder], 0.036, 0.034, round), iron);
    }

    function cranes() {
      legs.forEach(({ s, n: back, up, low, hip, knee, wrist }, i) => {
        const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
          d: V3 = [wrist[0] - knee[0], wrist[1] - knee[1], wrist[2] - knee[2]],
          along = new T.Vector3(...(u as [number, number, number])).normalize(),
          high = new T.Vector3(0, 1, 0).addScaledVector(along, -along.y).normalize(),
          side = new T.Vector3().crossVectors(along, high),
          // Ponto na lança: `k` ao longo, `y` para cima e `x` para o lado dela.
          on = (k: number, y = 0, x = 0): V3 => [u[0] * k + high.x * y + side.x * x, u[1] * k + high.y * y + side.y * x, u[2] * k + high.z * y + side.z * x],
          at = (k: number, x = 0, z = 0): V3 => [d[0] * k + x, d[1] * k, d[2] * k + z],
          face = (id: number, r: number, deep: number) => w.turned([0, 0, 0], [0, back ? Math.PI : 0, 0]).drum(id, r, deep, { many: n(0, 5, 7) });
        face(up, 0.066, 0.12);
        // Lança treliçada: três longarinas e o ziguezague entre elas.
        for (const [y, x] of [[0.042, 0], [-0.032, 0.036], [-0.032, -0.036]] as const) put(up, rod(on(0.04, y, x), on(0.98, y * 0.6, x * 0.6), 0.0145, 0.012, round), i === 3 ? rust : iron);
        const bays = n(4, 6, 7);
        for (let k = 0; k < bays; k++) {
          const a = 0.1 + (k / bays) * 0.82,
            b = a + 0.82 / bays,
            t = 1 - 0.4 * a;
          for (const x of [-1, 1]) put(up, rod(on(a, 0.042 * t, 0), on(b, -0.032 * t, 0.036 * x * t), 0.0065, 0.0065, n(4, 5, 6)), steel);
          if (detail) put(up, rod(on(b, -0.032 * t, 0.036 * t), on(b, -0.032 * t, -0.036 * t), 0.0065, 0.0065, 5), dark);
        }
        w.piston(up, on(0.12, -0.072), on(0.9, -0.05), 0.021, 0.5, i % 3 ? dark : yellow);
        cable(up, [on(0.0, 0.05, 0.03), on(0.3, 0.085, 0.02), on(0.7, 0.055, 0.03), on(1.02, 0.055, 0.0)], 0.0105, [red, blue, gold, red][i]);
        // Joelho e perna de um tubo só, com a camisa pintada.
        face(low, 0.06, 0.11);
        put(low, rod(at(0), at(1), 0.022, 0.018, round), steel);
        put(low, rod(at(0.04), at(0.5), 0.044, 0.036, n(7, 10, 14)), i % 3 ? iron : dark);
        for (const k of [0.12, 0.44]) put(low, rod(at(k), at(k + 0.035), 0.05, 0.048, n(7, 10, 14)), k > 0.3 ? yellow : rust);
        w.piston(low, at(0.05, 0, back ? 0.055 : -0.055), at(0.86, 0, back ? 0.034 : -0.034), 0.0155, 0.48);
        cable(low, [[0, 0.05, 0.03], at(0.12, s * 0.075, 0), at(0.42, s * 0.06, 0.02), at(0.75, s * 0.045, 0.0), at(0.98, s * 0.012, 0)], 0.0095, [red, black, black, crimson][i]);
        if (i === 1 || i === 2) for (let k = 0; k < 2; k++) w.turned(at(0.3 + k * 0.22, 0, 0.03), [0, k * 1.6, 0]).rag(low, [0, 0, 0.012], 0.045, 0.12 + 0.05 * k, 2, k ? navy : canvas, [-0.08, 0, 0.1]);
        paw(i);
      });
    }

    /** Mãos de aço no lugar dos pés: palma de chapa, quatro dedos e o polegar. */
    function paw(i: number) {
      const g = flat.size;
      w.grip(palms[i], f.from, soles[i], flat, { plate: i % 3 ? iron : rust, thick: 1, thumb: [[0.062 * g, -0.055 * g, 0.012 * g], [0.078 * g, -0.1 * g, 0.018 * g]] });
    }

    /** Braços dos arpões: pistão, tambor de corda, garrafa de ar e a farpa. */
    function guns() {
      arms.forEach(({ s, up, low, fist, shoulder, elbow, wrist }, i) => {
        const u: V3 = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]],
          d: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
          on = (v: V3, k: number, x = 0, y = 0): V3 => [v[0] * k + x, v[1] * k + y, v[2] * k];
        put(up, knob([0, 0, 0], 0.05, 0.05, 0.05, n(8, 12, 16)), dark);
        put(up, rod([0, 0, 0], u, 0.03, 0.026, round), i ? rust : iron);
        w.piston(up, on(u, 0.1, 0, 0.045), on(u, 0.95, 0, 0.036), 0.0135);
        w.turned([0, 0, 0], [0, (s * Math.PI) / 2, 0]).drum(low, 0.043, 0.08, { many: n(0, 4, 5) });
        for (const y of [-0.017, 0.019]) put(low, rod(on(d, 0.03, 0, y), on(d, 1, 0, y * 0.8), 0.0155, 0.0135, round), y > 0 ? steel : iron);
        cable(low, [[0, -0.03, 0], on(d, 0.3, s * 0.05, -0.05), on(d, 0.7, s * 0.05, -0.04), on(d, 1.0, s * 0.02, -0.02)], 0.0095, i ? red : black);
        // Lançador.
        const { at: p, dir, id } = spears[i],
          o: V3 = [p[0] - wrist[0], p[1] - wrist[1], p[2] - wrist[2]],
          q = (k: number, y = 0, x = 0): V3 => [o[0] + dir.x * k + x, o[1] + dir.y * k + y, o[2] + dir.z * k];
        put(fist, knob([0, 0, 0], 0.036, 0.036, 0.036, n(8, 12, 16)), dark);
        put(fist, rod(q(-0.2), q(0.14), 0.041, 0.037, n(9, 14, 20)), iron);
        for (const k of [-0.19, -0.03, 0.11]) put(fist, rod(q(k), q(k + 0.03), 0.047, 0.047, n(9, 14, 20)), k < 0 && k > -0.1 ? rust : steel);
        put(fist, rod(q(-0.17, 0.066), q(0.06, 0.066), 0.024, 0.024, n(8, 12, 16)), yellow);
        put(fist, knob(q(0.06, 0.066), 0.024, 0.024, 0.024, n(8, 12, 16)), yellow);
        w.turned(q(-0.09, -0.062, s * 0.01), [0, (s * Math.PI) / 2, 0]).drum(fist, 0.05, 0.05, { many: 0 });
        cable(fist, [q(-0.16, 0.07), q(-0.24, 0.05, s * 0.03), q(-0.22, -0.01, s * 0.03)], 0.008, red);
        const at = (k: number): V3 => [dir.x * k, dir.y * k, dir.z * k],
          turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
        put(id, rod(at(-0.42), at(0.7), 0.0165, 0.012, n(6, 9, 12)), steel);
        put(id, rod(at(0.38), at(0.45), 0.026, 0.021, n(6, 9, 12)), rust);
        for (let k = 0; k < n(3, 5, 7); k++) put(id, new T.TorusGeometry(0.0195, 0.006, n(3, 4, 5), n(8, 11, 14)).rotateX(Math.PI / 2).applyQuaternion(turn).translate(...(at(0.24 + k * 0.012) as [number, number, number])), oily);
        // Ponta em farpa dupla.
        fang(id, [[...at(0.68), 0.012], [...at(0.75), 0.028], [...at(REACH + 0.09), 0.001]] as unknown as Bead[], blade, 4);
        for (const e of sides)
          for (const [back, wide] of [[0.72, 0.08], [0.6, 0.064]] as const) {
            const side = new T.Vector3(e * wide, 0, 0).applyQuaternion(turn),
              b = at(back - 0.075),
              m = at(back + 0.02);
            fang(id, [[...m, 0.0105], [m[0] + side.x * 0.5, m[1] + side.y * 0.5, (m[2] + b[2]) / 2 + side.z * 0.5, 0.0095], [b[0] + side.x, b[1] + side.y, b[2] + side.z, 0.001]] as unknown as Bead[], i ? rust : blade, 5);
          }
        // Um farrapo de farda na farpa.
        const h = at(0.6);
        rag(id, [h[0], h[1] - 0.01, h[2]], 0.032, 0.13, 2, i ? canvas : navy, [0, 0.5, 0.1]);
      });
    }

    /** Cabos soltos embaixo e tiras da capa. */
    function drapes() {
      ropes.forEach(({ a, b, fall, r, tone }, i) => {
        const e = i % 2 ? 1 : -1,
          end: V3 = [0.02 * e, -0.22, 0.01];
        cable(a, [[-e * 0.02, 0.1, -0.03], [0, 0, 0], [e * 0.025, -fall * 0.5, 0.03], [f.place(b)[0] - f.place(a)[0], -fall, 0.02]], r, tone);
        put(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-e * 0.02, -0.11, 0.012], end], r, tone);
        w.frayed(b, end, r, i === 1);
        if (i === 0) sparks(b, add(end, [0, -0.07, 0]), 0.065, [0, -0.6, 0.2]);
      });
      cloth.forEach((id, i) => rag(id, [0, 0.12, 0], [0.09, 0.08, 0.1, 0.1][i], [0.4, 0.34, 0.5, 0.42][i], n(2, 3, 3), [canvas, oily, faded, navy][i], [0, [-1.2, -1.35, -2.6, Math.PI][i], 0]));
    }

    /** O cabo grosso e, na ponta, o monitor ainda ligado. */
    function monitor() {
      nerve.forEach((id, i) => {
        if (i === LINKS - 1) return;
        const r = 0.023 - 0.0006 * i;
        put(id, rod([0, 0.006, 0], [0, -GAP - 0.006, 0], r, r, n(6, 9, 12)), black);
        for (let k = 0; k < n(1, 2, 3); k++) put(id, new T.TorusGeometry(r * 1.05, 0.0055, 4, n(8, 11, 16)).rotateX(Math.PI / 2).translate(0, -GAP * ((k + 0.5) / n(1, 2, 3)), 0), i % 4 === 2 ? rust : dark);
        if (i % 4 === 0) put(id, rod([0, -0.02, 0], [0, -0.065, 0], r * 1.45, r * 1.45, n(7, 10, 14)), steel);
        const a = i * 1.9;
        cable(id, [[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a + 0.5) * r * 1.2, -GAP * 0.5, Math.sin(a + 0.5) * r * 1.2], [Math.cos(a + 1.9) * r, -GAP, Math.sin(a + 1.9) * r]], 0.0065, i % 2 ? crimson : gold);
      });
      const tv = nerve[LINKS - 1],
        y = -0.2;
      put(tv, rod([0, 0.02, 0], [0, -0.08, 0], 0.036, 0.05, n(8, 12, 16)), dark);
      put(tv, new T.BoxGeometry(0.34, 0.2, 0.29).translate(0, y - 0.05, 0), casing);
      put(tv, new T.BoxGeometry(0.24, 0.12, 0.2).translate(0, y + 0.1, 0), casing);
      for (let i = 0; i < n(3, 5, 6); i++) for (const s of sides) put(tv, box(0.008, 0.1, 0.016, [s * 0.121, y + 0.1, -0.075 + i * (0.15 / n(2, 4, 5))]), pit);
      // A tela olha para baixo da corda: para trás de quem o arrasta.
      put(tv, new T.SphereGeometry(0.4, n(10, 14, 18), n(4, 6, 8), 0, Math.PI * 2, 0, 0.36).scale(1, 1, 0.8).rotateX(Math.PI).translate(0, y + 0.224, 0), lit(0xd8431c, CORE));
      for (const [x, z, a, b] of [[0, 0.128, 0.34, 0.034], [0, -0.128, 0.34, 0.034], [0.153, 0, 0.034, 0.29], [-0.153, 0, 0.034, 0.29]] as const) put(tv, box(a, 0.04, b, [x, y - 0.162, z]), dark);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        scratch(tv, [[Math.cos(a) * 0.02, y - 0.178, Math.sin(a) * 0.02], [Math.cos(a) * (0.08 + 0.05 * (i % 2)), y - 0.17, Math.sin(a) * 0.1]], 0.0026, pit);
      }
      for (const s of sides) put(tv, rod([s * 0.05, y - 0.02, 0.13], [s * 0.19, y + 0.12, 0.3], 0.004, 0.0025, 5), steel);
      for (const x of [0.09, 0.125]) put(tv, new T.CylinderGeometry(0.013, 0.013, 0.02, n(6, 9, 12)).translate(x, y - 0.185, 0.128), card);
    }

    /** Mastro torto com três câmeras comuns, que ainda procuram alguém. */
    function lookouts() {
      put(MAST, tube([[0, -0.08, 0.02], [0.0, 0.1, 0], [0.03, 0.2, 0.0], [0.09, 0.3, -0.0]], 0.0165, n(5, 7, 9), n(6, 10, 14)), iron);
      put(MAST, tube([[0.0, 0.1, 0], [-0.06, 0.18, 0.02], [-0.11, 0.24, 0.05]], 0.0125, n(5, 6, 8), n(5, 8, 11)), rust);
      put(MAST, tube([[0.0, 0.03, 0], [0.12, 0.08, -0.02], [0.2, 0.13, -0.04]], 0.0125, n(5, 6, 8), n(5, 8, 11)), rust);
      put(MAST, new T.CylinderGeometry(0.08, 0.095, 0.03, n(9, 12, 16)).translate(0, -0.005, 0.0), dark);
      CAMS.forEach((id, i) => {
        const k = [1, 1.18, 0.88][i];
        put(id, box(0.075 * k, 0.07 * k, 0.17 * k, [0, 0.02, 0.02]), i === 1 ? card : casing);
        put(id, box(0.094 * k, 0.008, 0.21 * k, [0, 0.062 * k, 0.035]), rust);
        put(id, rod([0, 0.02, 0.1 * k], [0, 0.02, 0.145 * k], 0.029 * k, 0.034 * k, n(9, 13, 18)), dark);
        put(id, knob([0, 0.02, 0.143 * k], 0.026 * k, 0.026 * k, 0.012, n(8, 12, 16)), i === 2 ? glass : lit(0xc21a0c, BEAM));
        put(id, knob([0.024 * k, 0.047 * k, 0.108 * k], 0.0055, 0.0055, 0.005, 6), lit(0xff2a12, LED));
        cable(id, [[0, 0.0, -0.06 * k], [0.02, -0.05, -0.1], [-0.01, -0.13, -0.09], [0.03 * (i - 1), -0.22, -0.05]], 0.0055, i === 1 ? crimson : black);
      });
    }
  }

  const upper = f.bones[UPPER],
    hole = f.bones[HOLE],
    chin = f.bones[CHIN],
    mast = f.bones[MAST],
    mill = f.bones[MILL],
    fan = f.bones[FAN],
    cams = CAMS.map((id) => f.bones[id]),
    lever = arms.map(({ up, low, fist }) => [up, low, fist].map((id) => f.bones[id])),
    anchor = new T.Vector3(),
    back = new T.Vector3(),
    away = new T.Vector3();
  const struts = legs.map(({ s, n, up, low, foot, wrist, knee }) => ({
      joints: [f.bones[up], f.bones[low]],
      tip: new T.Vector3(wrist[0] - knee[0], wrist[1] - knee[1], wrist[2] - knee[2]),
      bend: new T.Vector3(s, 0.9, n ? -0.35 : 0.3),
      foot: f.bones[foot],
    })),
    // Troca as mãos em diagonal, com um tempo de diferença: é pesado demais.
    gait = new Crawl({
      legs: legs.map(({ s, n, wrist }) => {
        const at = (s < 0) === !n ? 0 : 0.5;
        return { x: wrist[0], z: wrist[2], walk: at + 0.05 * n, run: at + 0.03 * n };
      }),
      ankle: -SOLE,
      ball: 0.1,
      heel: 0.03,
      sweep: [0.36, 0.17, 0.98],
      duty: [0.74, 0.62, 0.46],
      fast: [2.6, 4.4],
      lift: 0.15,
      push: 0.42,
      weight: 0.85,
    });
  function walk(b: Beat) {
    const { body } = rig,
      { run, going, jolt } = gait,
      soft = b.calm ? 0.5 : 1,
      free = b.kill ? 0 : 1,
      breath = Math.sin(b.air);
    // A cabeça pesa: cai para o lado das mãos apoiadas e tranca a cada pisada.
    body.position.set(
      (0.045 * gait.beat(0.28) + 0.02 * Math.sin(b.t * 0.55) * (1 - going)) * soft,
      -0.02 * going - 0.05 * b.hunt + 0.022 * gait.beat(0.22, 2) * soft + 1.2 * jolt + 0.012 * breath,
      0.05 * b.hunt - 0.05 * b.wind + 0.08 * b.snap,
    );
    body.rotation.set(
      (0.03 * gait.beat(0.36, 2) * (0.5 + run) + 0.03 * Math.sin(b.t * 0.7) * (1 - going)) * soft + 0.05 * b.hunt,
      (0.05 * gait.beat(0.5) * soft + 0.14 * b.turn) * free,
      (0.065 * gait.beat(0.28) * soft + 0.03 * Math.sin(b.t * 0.43) * (1 - going) - 0.12 * b.turn) * free,
    );
  }
  // Triturador e ventoinha giram soltos.
  mill.name = fan.name = "solto";
  const spun = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 1.32),
    axle = new T.Vector3(0, 0, 1),
    turn = new T.Quaternion();
  let whirl = 0,
    lid = 0.5,
    pupil = 1,
    shut2 = 0;
  function flex(b: Beat) {
    // Pisca de repente, às vezes duas vezes; atordoado, fecha de vez.
    const slot = Math.floor(b.t / 3.1),
      sec = b.t - slot * 3.1,
      odd = Math.abs(Math.sin(slot * 91.7) * 437.58) % 1,
      blink = (at: number) => Math.exp(-(((sec - at) / 0.055) ** 2)),
      shutting = b.calm ? 0.5 * blink(1.4) : Math.max(blink(0.6 + odd), odd > 0.6 ? blink(0.82 + odd) : 0) * (1 - 0.7 * b.hunt);
    shut2 += ((b.stunned && !b.calm ? 1 : 0) - shut2) * (1 - Math.exp(-b.dt * 10));
    const wide = b.kill ? 0.7 * b.kill.pose.gate : 0.4 + 0.22 * b.hunt + 0.12 * b.voice + 0.1 * b.wind;
    lid += (wide - lid) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 9));
    const closed = Math.max(b.kill ? 0 : shutting, shut2, 0.85 * b.snap);
    upper.rotation.x = -lid * (1 - closed) + 0.02 * Math.sin(b.t * 13) * b.hunt;
    rig.jaw.rotation.x *= 1 - 0.9 * Math.max(closed * (b.kill ? 0 : 1), 0);
    // Pupila: respira, encolhe na caça e estala no golpe.
    const want = b.kill ? b.kill.pose.iris : 1 + 0.16 * Math.sin(b.t * 0.9) - 0.42 * b.hunt + 0.9 * b.snap + 0.5 * b.voice;
    pupil += (want - pupil) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 7));
    hole.scale.set(Math.max(0.12, pupil), Math.max(0.12, pupil), 1);
    if (b.kill) rig.head.rotation.set(0, 0, 0);
    // O globo varre os lados mesmo quando o corpo está parado: gira de um alvo ao
    // outro num estalo de motor, chega passando do ponto e treme até assentar.
    if (!b.kill && !b.calm) {
      const at = b.t * 1.3,
        jump = Math.floor(at),
        ease = 1 - Math.exp(-(at - jump) * 9) * Math.cos((at - jump) * 16),
        spot = (k: number, h: number) => T.MathUtils.lerp(Math.sin((jump - 1) * k), Math.sin(jump * k), ease) * h * (1 - b.hunt);
      rig.head.rotation.y += spot(2.7, 0.17) + 0.05 * stutter(b.t, 2.3, 0.4, 60, 9);
      rig.head.rotation.x += spot(4.1, 0.09);
    }
    // O moinho atrás da pupila acelera quando ela se abre.
    whirl += b.dt * (b.calm ? 0.6 : 1.4 + 5 * b.hunt + 6 * b.voice + (b.kill ? 9 + 8 * b.kill.pose.iris : 0)) * (1 - 0.95 * shut2);
    mill.rotation.z = whirl;
    fan.quaternion.copy(spun).multiply(turn.setFromAxisAngle(axle, whirl * 2.6)).multiply(turn.copy(spun).invert());
    // A boca não para: resmunga baixo e abre junto com a voz.
    const mutter = 0.5 + 0.5 * Math.sin(b.t * 5.3 + 2 * Math.sin(b.t * 1.7));
    chin.rotation.x = 0.05 + 0.05 * mutter * (b.calm ? 0.4 : 1) + 0.34 * b.voice + 0.08 * b.hunt + (b.kill ? 0.3 * b.kill.pose.gate : 0);
    chin.rotation.z = 0.03 * Math.sin(b.t * 2.1) * mutter;
    if (shut2 > 0) {
      rig.body.position.y -= 0.34 * shut2;
      rig.body.rotation.z += 0.2 * shut2;
    }
    mast.rotation.set(0.04 * Math.sin(b.t * 2.3) - 0.2 * rig.body.rotation.x, 0, 0.05 * Math.sin(b.t * 1.7) + 0.3 * rig.body.rotation.z);
    cams.forEach((p, i) => {
      const pan = Math.sin(b.t * (0.7 + 0.2 * i) + i * 2.1);
      p.rotation.set(0.25 + 0.1 * Math.sin(b.t * 0.9 + i), (1 - b.hunt) * 0.9 * T.MathUtils.clamp(pan * 1.6, -1, 1), (i - 1) * 0.12);
    });
    // Arpões: um avança enquanto o outro recua; no golpe os dois espetam.
    lever.forEach(([up, low, fist], i) => {
      const s = sides[i],
        poke = Math.sin(1.1 * b.t + 3.2 * b.chase + i * Math.PI) * (0.06 + 0.16 * b.hunt);
      up.rotation.set(poke - 0.18 * b.hunt - 0.75 * b.wind + 0.35 * b.snap, s * (0.12 * b.wind - 0.3 * b.snap), s * (0.1 * b.hunt + 0.2 * b.wind));
      low.rotation.set(-0.5 * poke - 0.1 * b.hunt + 0.55 * b.wind - 0.35 * b.snap, -s * 0.12 * b.snap, 0);
      fist.rotation.set(0.12 * Math.sin(b.t * 1.6 + i * 2) * (1 - b.hunt), 0, 0);
    });
  }
  function settle(b: Beat) {
    const root = rig.body.parent!;
    plod(struts, gait.feet, root);
    claws.forEach((claw, i) => claw(gait.feet[i]));
    rig.body.localToWorld(anchor.copy(root0));
    back.set(0.12, 0, -1).transformDirection(root.matrixWorld);
    back.y = 0;
    back.normalize();
    // Agarrado nela, o monitor escorre para trás dele, longe do olho.
    const w = b.kill?.pose.face.w ?? 0;
    if (w > 0) {
      away.copy(anchor).addScaledVector(back, 1.1);
      away.y = b.floor + 0.2;
    }
    tether.update(anchor, b.floor, b.dt, back, w > 0 ? { at: away, w: 0.3 * w } : undefined);
  }
  const limb = (i: number) => {
    const { up, low, elbow } = arms[i],
      { at, dir } = spears[i],
      tip = new T.Vector3(...(at as [number, number, number])).addScaledVector(dir, REACH);
    return { joints: [f.bones[up], f.bones[low]], tip: tip.sub(new T.Vector3(...(elbow as [number, number, number]))), bend: new T.Vector3(sides[i], -0.3, -0.4) };
  };
  return {
    carve,
    bones: f.bones,
    spit: spitty.spit,
    limbs: { left: limb(0), right: limb(1) },
    gaze: new T.Vector3(0, 0, R),
    drag: () => tether.scrape,
    gait,
    walk,
    flex,
    settle,
    rooted: true,
    glow(i, b) {
      const base = shine(i, b, shut2);
      // A brasa sobe com a pupila; a tela do monitor chia o tempo todo.
      if (i + 1 === BEAM) return b.kill ? 1.1 + 0.5 * b.kill.pose.iris : base;
      if (i + 1 === CORE) return (b.calm ? 0.7 : 0.55 + 0.5 * (0.5 + 0.5 * Math.sin(b.t * 31)) * (0.5 + 0.5 * Math.sin(b.t * 7.3))) * (1 - 0.6 * shut2);
      return base;
    },
  };
}
