import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Stride } from "./stride";
import { Frame, SOLE, add, band, drool, droop, knob, palm, placer, rod, tube, visage, type Beast, type Beat, type Detail, type Grasp, type Rig } from "./beast";
import { CORE as FIRE, EYE, LED, MAW, NET, black, blade, box, crimson, dark, disc, hoop, hull, iron, likeness, lit, oil, oily, pit, red, rust, sheet, shine, steel, stutter, works, yellow } from "./works";

// Arconte: a Primeira, o rei de corda. O primeiro corpo que a CAI montou, ainda com
// peças de relógio e de órgão de igreja: couraça de latão, coroa de tubos, uma
// fornalha no peito e, nas costas, a borboleta que lhe dá corda. Em volta do fogo
// estão as máscaras das sessões anteriores; uma das molduras continua vazia. Na mão,
// a chave que tranca tudo: ele a arrasta.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   esquerda — olho tapado por uma fechadura, ombreira e armadura inteiras;
//   direita  — câmera acesa, ombro arrebentado com as engrenagens de fora.

const brass: Tone = { color: 0x86672b, channel: -1, finish: [0.82, 0.36] },
  dull: Tone = { color: 0x43351a, channel: -1, finish: [0.6, 0.6] },
  grime: Tone = { color: 0x1d160c, channel: -1, finish: [0.4, 0.62] },
  hollow: Tone = { color: 0x060506, channel: -1, finish: [0, 0.9] },
  velvet: Tone = { color: 0x4a0d12, channel: -4, finish: [0, 0.94] },
  wine: Tone = { color: 0x24070a, channel: -4, finish: [0, 0.9] };
/** Em que ângulo da cabeça cada corrente nasce (0 é a testa) e até onde desce. */
const VEIL = [
  [-1.3, 0.24],
  [-1.85, 0.17],
  [-2.4, 0.22],
  [2.4, 0.14],
  [1.85, 0.25],
  [1.3, 0.19],
] as const;
const strand = (a: number, y: number): V3 => [Math.sin(a) * 0.13, 0.048 + y * 1.22, Math.cos(a) * 0.166 - 0.031];
const SIZE: V3 = [1.2, 1.22, 1.18],
  RISE: V3 = [0, 0.048, 0],
  p = (x: number, y: number, z: number): V3 => [x * SIZE[0], y * SIZE[1] + RISE[1], z * SIZE[2]];
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, 0.0055, 0.0142];
/** Do punho à ponta da chave, a folga da ponta e do punho ao meio da mão. */
const LENGTH = 1.24,
  CLEAR = 0.075,
  REACH = 0.135;

export function archon(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.86, 0.12];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.14, -0.08, true),
    LOIN = f.joint(BODY, 0, -0.16, -0.05, true),
    NECK = f.joint(CHEST, 0, 0.62, -0.04, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    CORE = f.joint(CHEST, 0, 0.33, 0.06),
    // As duas rodas que engrenam na do coração.
    WHEELS = [f.joint(CHEST, 0, 0.468, 0.062), f.joint(CHEST, 0, 0.192, 0.062)],
    WIND = f.joint(CHEST, 0, 0.33, -0.3),
    HALO = f.joint(NECK, 0, 1.0, -0.14);
  const sides = [-1, 1] as const;
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [];
  for (const s of sides) {
    const leg = f.joint(BODY, s * 0.19, -0.3, -0.04),
      shin = f.joint(leg, s * 0.235, -0.89, 0.075),
      paw = f.joint(shin, s * 0.235, -1.5, -0.03),
      arm = f.joint(CHEST, s * 0.44, 0.5, -0.05),
      fore = f.joint(arm, s * 0.57, -0.02, -0.08);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    TOE.push(f.joint(paw, s * 0.242, -1.5 + SOLE + 0.036, 0.185));
    ARM.push(arm);
    FORE.push(fore);
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  }
  const WRISTS: V3[] = sides.map((s) => [s * 0.585, -0.5, 0.05]),
    CLAW = f.joint(FORE[0], ...WRISTS[0]);
  const open: Grasp = { size: 1.95, bend: [0.22, 0.36, 0.32], long: 1.45, fan: 0.17, thumb: [0.5, 0.3] },
    shut: Grasp = { size: 1.95, bend: [1.15, 1.35, 0.85], long: 1.15, fan: 0.02, thumb: [1.25, 0.95] };
  const turn = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(new T.Vector3(0, 0.15, 1).normalize(), new T.Vector3(0, 1, -0.15).normalize(), new T.Vector3(-1, 0, 0)),
    ),
    loose = placer(WRISTS[0], turn),
    claw = (x: number, y: number, z: number): V3 => {
      const p = loose(x, y, z);
      return [2 * WRISTS[0][0] - p[0], p[1], p[2]];
    },
    LEFT = palm(f, CLAW, claw, open);
  // ── A chave: -Y é o palhetão, e o punho fecha em volta da haste. Nasce longe
  // do corpo, na mesma pose em que é forjada.
  const at: V3 = [1.8, 0, 0],
    GRIP = f.joint(BODY, ...at),
    FIST = f.joint(GRIP, ...at),
    clutch = placer(add(at, [0.05, 0, REACH]), new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0)))),
    RIGHT = palm(f, FIST, clutch, shut);

  // ── Correntes da coroa, capa, saia e cabos soltos ───────────────────────
  const veil = VEIL.map(([a, l], i) => ({ a, l, id: f.hang(HEAD, add(H, strand(a, 0.09)), [0.06, 0.04, 0.05], 1.02 + 0.07 * i, i * 1.3, 0.12, 0.04) }));
  // A capa deixa o meio das costas livre para a borboleta girar.
  const cape = [-0.35, -0.2, 0.2, 0.35].map((x, i) => f.hang(CHEST, [x, 0.56 - Math.abs(x) * 0.1, -0.24 + Math.abs(x) * 0.25], [0.08, 0.04, 0.045], 0.85 + i * 0.09, i * 1.5, 0.35, 0.04));
  const skirt = Array.from({ length: 9 }, (_, i) => {
    const a = 0.45 + (i / 8) * (Math.PI * 2 - 0.9);
    return { a, id: f.hang(BODY, [Math.sin(a) * 0.23, -0.27, -0.05 + Math.cos(a) * 0.17], [0.09, 0.05, 0.05], 1 + (i % 4) * 0.12, i * 1.3, Math.cos(a) > 0.2 ? 0.1 : 0.4, 0.06) };
  });
  const ropes = ([[-0.06, 0.09, 0.24, 0.0165, red], [0.05, 0.1, 0.34, 0.014, black], [0.0, 0.12, 0.2, 0.011, yellow]] as const).map(([x, z, fall, r, tone], i) => {
    const y = -0.1 - 0.03 * i,
      a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.05 + i * 0.25, i * 2, 0.3, 0.1),
      b = f.hang(a, [x * 1.2, y - fall, z + 0.05], [0.18, 0.1, 0.15], 1.15 + i * 0.25, i * 2 - 0.9, 0.4, 0.16);
    return { a, b, fall, r, tone };
  });
  const wet = drool(
    f,
    HEAD,
    JAW,
    [],
    ([[-0.04, 0.3], [0.008, 0.46], [0.042, 0.26]] as const).map(([x, length]) => ({ at: add(H, [x, -0.108, 0.142 - 9 * x * x]), out: [x * 5, 0, 1] as V3, length })),
    { slime: oil, blood: oil },
    0.42,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from, true),
      w = works(c, detail, 0x2ce9),
      { n, put, fang, bolt, cable, scratch, sparks, rag, tooth } = w,
      round = n(7, 11, 16);
    trunk();
    cuirass();
    furnace();
    organ();
    neck();
    mask();
    mandible();
    crown();
    halo();
    arms();
    legs();
    drapes();
    belt();
    key();
    wet.carve(c);
    return c.finish();

    /** Bacia, cintura sanfonada e a coluna de aço que sobe por dentro. */
    function trunk() {
      put(BODY, hull([[-0.18, -0.29, 0.13, 0.075], [-0.12, -0.28, 0.2, 0.105], [0.03, -0.28, 0.215, 0.11], [0.1, -0.29, 0.14, 0.075]]), iron);
      put(BODY, sheet([[-0.075, 0.07], [0.075, 0.07], [0.05, -0.1], [0, -0.16], [-0.05, -0.1]], 0.024, [0, -0.31, 0.112], [0.08, 0, 0], 0.006), brass);
      w.turned([0, -0.3, 0.13], [0.08, 0, 0]).gear(BODY, [0, 0, 0], 0.042, 12, 0.012, dull, 7);
      for (const s of sides) w.turned([s * 0.2, -0.3, -0.04], [0, (s * Math.PI) / 2, 0]).drum(BODY, 0.082, 0.06, { shell: s < 0 ? brass : iron, many: n(0, 6, 8) });
      w.bellows(LOIN, [[0, 0.1, -0.085], [0, -0.03, -0.075], [0, -0.2, -0.055]], 0.142, 7, black, 0.165);
      for (const s of sides) {
        w.piston(LOIN, [s * 0.15, 0.08, 0.02], [s * 0.145, -0.21, 0.035], 0.021, s < 0 ? 0.55 : 0.4);
        cable(LOIN, [[s * 0.09, 0.08, 0.07], [s * 0.125, -0.03, 0.1], [s * 0.07, -0.13, 0.095], [s * 0.1, -0.22, 0.05]], 0.0115, s < 0 ? crimson : black);
      }
    }

    /** Couraça de lâminas: inteira à esquerda; à direita faltam duas. */
    function cuirass() {
      put(CHEST, box(0.46, 0.5, 0.11, [0, 0.33, -0.155]), dark);
      put(CHEST, rod([-0.42, 0.53, -0.07], [0.42, 0.53, -0.07], 0.056, 0.056, round), iron);
      put(CHEST, hull([[-0.21, 0.575, 0.24, 0.035], [-0.03, 0.585, 0.27, 0.045], [0.075, 0.555, 0.2, 0.035]]), brass);
      for (const [i, s] of sides.entries()) {
        for (let k = 0; k < 6; k++) {
          if (s > 0 && (k === 1 || k === 2)) continue;
          const y = 0.545 - k * 0.082,
            q = Math.sqrt(1 - ((y - 0.33) / 0.42) ** 2),
            from = 0.64 + (s < 0 ? 0 : 0.1 * Math.sin(k * 2.1)),
            // A lâmina de baixo da avaria dobrou para fora.
            bent = s > 0 && k === 3 ? 0.075 : 0.006;
          put(CHEST, band(y, 0.1, s * from, s * 2.62, 0.315 * q + 0.022 - 0.002 * k, 0.205 * q + 0.022, 0.009, bent, 0.02).translate(0, 0, -0.08), k % 3 === 1 ? dull : brass);
          for (const a of [from + 0.16, from + 0.9]) put(CHEST, knob([Math.sin(s * a) * (0.315 * q + 0.034), y - 0.005, Math.cos(a) * (0.205 * q + 0.034) - 0.08], 0.0105, 0.0105, 0.0105, n(5, 7, 9)), iron);
        }
        for (let k = 0; k < 4; k++) put(CHEST, tube([[s * 0.2, 0.47 - k * 0.1, 0.075], [s * 0.285, 0.46 - k * 0.1, -0.03], [s * 0.2, 0.47 - k * 0.1, -0.17]], 0.013, n(5, 7, 9), n(6, 10, 14)), i && k < 2 ? steel : dark);
      }
      // Pela falha se vê a mola mestra e um eixo solto.
      w.spring(CHEST, [0.262, 0.36, -0.05], [0.262, 0.5, -0.05], 0.03, 5, 0.0065);
      w.turned([0.268, 0.42, 0.03], [0, 1.1, 0]).gear(CHEST, [0, 0, 0], 0.052, 14, 0.012, dull, 3);
      cable(CHEST, [[0.2, 0.52, 0.06], [0.31, 0.44, 0.07], [0.29, 0.34, 0.09], [0.21, 0.28, 0.13]], 0.0105, crimson);
      sparks(CHEST, [0.31, 0.39, 0.07], 0.085, [1, 0, 0.6]);
    }

    /** A fornalha: três rodas engrenadas, o fogo e quem veio antes. */
    function furnace() {
      put(CHEST, box(0.37, 0.48, 0.012, [0, 0.33, -0.02]), pit);
      for (const s of sides) put(CHEST, box(0.014, 0.47, 0.14, [s * 0.186, 0.33, 0.045]), dark);
      put(CHEST, box(0.36, 0.014, 0.14, [0, 0.565, 0.045]), dark);
      put(CHEST, box(0.36, 0.016, 0.15, [0, 0.093, 0.05]), dark);
      // Brasa por trás das rodas e na grelha de baixo.
      put(CHEST, disc(0.115, 0.006, [0, 0.33, -0.01], n(14, 22, 32)), lit(0x9c3206, FIRE));
      for (let i = 0; i < 5; i++) put(CHEST, box(0.04, 0.008, 0.09, [-0.13 + i * 0.065, 0.104, 0.05]), lit(0xc04808, FIRE));
      const frame: V3[] = [[0, 0.585, 0.122], [0.13, 0.575, 0.122], [0.187, 0.5, 0.122], [0.187, 0.2, 0.122], [0.17, 0.085, 0.122], [0, 0.075, 0.122], [-0.17, 0.085, 0.122], [-0.187, 0.2, 0.122], [-0.187, 0.5, 0.122], [-0.13, 0.575, 0.122], [0, 0.585, 0.122]];
      put(CHEST, tube(frame, 0.0165, n(5, 8, 10), n(26, 42, 60)), brass);
      for (const [x, y] of [[-0.187, 0.43], [-0.187, 0.24], [0.187, 0.43], [0.187, 0.24], [0.09, 0.58], [-0.09, 0.58], [0.1, 0.079], [-0.1, 0.079]] as const) bolt(CHEST, [x, y, 0.139], 0.0105);
      // Eixos das rodas.
      for (const y of [0.468, 0.33, 0.192]) put(CHEST, rod([0, y, -0.02], [0, y, 0.05], 0.014, 0.014, n(6, 9, 12)), steel);
      WHEELS.forEach((id, i) => w.gear(id, [0, 0, 0], 0.056, 10, 0.014, i ? dull : brass, i ? 4 : -1));
      // O coração: uma gaiola com o fogo dentro, no cubo da roda grande.
      w.gear(CORE, [0, 0, 0], 0.09, 16, 0.014, dull);
      put(CORE, knob([0, 0, 0.022], 0.046, 0.046, 0.036, n(12, 18, 26)), lit(0xff7a1a, FIRE));
      put(CORE, knob([0, 0, 0.03], 0.026, 0.026, 0.034, n(8, 12, 18)), lit(0xffd080, FIRE));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        put(CORE, tube([[Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.004], [Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0.044], [Math.cos(a + 0.4) * 0.01, Math.sin(a + 0.4) * 0.01, 0.07]], 0.0058, n(4, 5, 7), n(5, 8, 11)), iron);
      }
      put(CORE, knob([0, 0, 0.07], 0.013, 0.013, 0.009, n(6, 9, 12)), brass);
      // As máscaras das sessões anteriores, cada uma na sua moldura.
      const spots = [[-0.128, 0.462, 0.14], [0.128, 0.462, -0.12], [-0.128, 0.198, -0.16], [0.128, 0.198, 0]] as const,
        old: Tone[] = [brass, { color: 0x6b6a63, channel: -1, finish: [0.6, 0.5] }, dull];
      spots.forEach(([x, y, tilt], i) => {
        if (i < 3) visage(c, CHEST, [x, y, 0.06], [x * 1.2, (y - 0.33) * 0.8, 1], 0.58, { skin: old[i], hollow, blood: grime }, tilt, 0.012);
        put(CHEST, new T.TorusGeometry(1, 0.11, n(3, 4, 6), n(10, 16, 26)).scale(0.056, 0.079, 0.056).translate(x, y - 0.006, 0.062), i === 3 ? rust : iron);
        put(CHEST, rod([x, y, -0.02], [x, y, 0.04], 0.012, 0.012, n(5, 7, 9)), dark);
      });
      c.bake(n(0.018, 0.0112, 0.008), 0.0003, 44, 0.012);
      // A quarta está vazia: só os cabos esperando um rosto.
      for (const [i, tone] of ([crimson, black, yellow] as const).entries()) cable(CHEST, [[0.128, 0.2, 0.03], [0.115 + i * 0.014, 0.195 - i * 0.01, 0.075], [0.11 + i * 0.018, 0.165 - i * 0.016, 0.1], [0.112 + i * 0.02, 0.14 - i * 0.012, 0.115]], 0.0052, tone);
      put(CHEST, box(0.05, 0.02, 0.004, [0.128, 0.113, 0.128]), yellow);
      put(CHEST, box(0.034, 0.005, 0.003, [0.128, 0.113, 0.131]), dark);
      // Porta da esquerda escancarada; da outra só sobrou a dobradiça.
      const door = w.turned([-0.205, 0.33, 0.13], [0, -2.25, 0]);
      door.put(CHEST, sheet([[0, 0.23], [0.15, 0.23], [0.172, 0.19], [0.172, -0.2], [0.15, -0.235], [0, -0.235]], 0.016, [0, 0, 0], [0, 0, 0], 0.004), dull);
      for (let i = 0; i < 4; i++) {
        door.put(CHEST, box(0.1, 0.022, 0.006, [0.088, 0.12 - i * 0.075, 0.0095]), pit);
        door.put(CHEST, box(0.1, 0.022, 0.006, [0.088, 0.12 - i * 0.075, -0.0095]), pit);
      }
      for (const y of [0.17, -0.17]) {
        put(CHEST, rod([-0.205, 0.33 + y - 0.03, 0.13], [-0.205, 0.33 + y + 0.03, 0.13], 0.0125, 0.0125, n(6, 9, 12)), iron);
        put(CHEST, rod([0.205, 0.33 + y - 0.03, 0.13], [0.205, 0.33 + y + 0.03, 0.13], 0.0125, 0.0125, n(6, 9, 12)), rust);
      }
      put(CHEST, sheet([[0, 0.05], [0.045, 0.03], [0.03, -0.005], [0.06, -0.04], [0, -0.05]], 0.012, [0.208, 0.5, 0.135], [0, -0.9, 0], 0.003), dull);
    }

    /** Someiro e tubos de órgão nas costas, e a borboleta de dar corda. */
    function organ() {
      put(CHEST, box(0.62, 0.075, 0.12, [0, 0.612, -0.235]), dark);
      for (const y of [0.578, 0.648]) put(CHEST, box(0.64, 0.014, 0.135, [0, y, -0.235]), brass);
      const pipe = (x: number, h: number, r: number, i: number) => {
        const top = 0.65 + h,
          gone = i === 5,
          tone = i % 3 === 1 ? dull : brass;
        put(CHEST, rod([x, 0.65, -0.235], [x, 0.69, -0.235], r * 0.45, r, round), dull);
        put(CHEST, rod([x, 0.688, -0.235], [x + (gone ? 0.02 : 0), top, -0.235], r, r, round), tone);
        const cap = w.turned([x + (gone ? 0.02 : 0), top, -0.235], [-Math.PI / 2, 0, 0]);
        cap.put(CHEST, hoop(r, r * 0.16, [0, 0, 0], n(9, 14, 20)), gone ? rust : tone);
        cap.put(CHEST, disc(r * 0.88, 0.004, [0, 0, 0.001], n(9, 14, 20)), lit(0xff5a14, FIRE));
        // A boca do tubo, por onde ele geme.
        put(CHEST, sheet([[-r * 0.62, 0], [r * 0.62, 0], [r * 0.4, 0.045], [-r * 0.4, 0.045]], 0.008, [x, 0.72, -0.235 + r * 0.95], [0, 0, 0], 0), pit);
        put(CHEST, box(r * 1.35, 0.008, 0.012, [x, 0.717, -0.235 + r * 0.98]), iron);
      };
      ([[-0.27, 0.42, 0.034], [-0.19, 0.56, 0.038], [-0.105, 0.34, 0.031], [0.105, 0.4, 0.034], [0.19, 0.5, 0.038], [0.27, 0.2, 0.032]] as const).forEach(([x, h, r], i) => pipe(x, h, r, i));
      for (const s of sides) put(CHEST, tube([[s * 0.31, 0.79, -0.235], [s * 0.19, 0.8, -0.19], [s * 0.07, 0.79, -0.235]], 0.0085, n(4, 6, 8), n(5, 8, 12)), iron);
      scratch(CHEST, [[0.29, 0.85, -0.22], [0.31, 0.88, -0.21], [0.3, 0.92, -0.2]], 0.006, dull);
      // Tambor da corda e a borboleta.
      put(CHEST, disc(0.125, 0.07, [0, 0.33, -0.235], n(14, 22, 32)), brass);
      put(CHEST, hoop(0.108, 0.012, [0, 0.33, -0.272], n(14, 22, 32)), dull);
      put(CHEST, disc(0.094, 0.006, [0, 0.33, -0.271], n(14, 22, 32)), grime);
      if (detail) w.turned([0, 0.33, -0.272], [0, Math.PI, 0]).bolts(CHEST, [0, 0, 0.012], 0.108, n(0, 6, 8), 0.011);
      put(WIND, rod([0, 0, 0.03], [0, 0, -0.17], 0.018, 0.016, round), steel);
      put(WIND, disc(0.03, 0.03, [0, 0, -0.03], n(8, 12, 18)), iron);
      for (const s of sides) {
        put(WIND, new T.TorusGeometry(0.047, 0.0155, n(5, 7, 9), n(12, 20, 28)).translate(s * 0.052, 0, -0.17), brass);
        put(WIND, disc(0.034, 0.012, [s * 0.052, 0, -0.17], n(9, 14, 20)), dull);
      }
      put(WIND, knob([0, 0, -0.17], 0.026, 0.026, 0.02, n(7, 10, 14)), brass);
    }

    function neck() {
      w.bellows(NECK, [[0, 0.6, -0.085], [0, 0.7, -0.02], [0, 0.82, 0.055]], 0.074, n(5, 7, 8), black, 0.062);
      for (const s of sides) {
        w.piston(NECK, [s * 0.09, 0.62, 0.0], [s * 0.074, 0.83, 0.1], 0.0125, s < 0 ? 0.5 : 0.62);
        cable(NECK, [[s * 0.05, 0.62, 0.05], [s * 0.086, 0.71, 0.1], [s * 0.04, 0.81, 0.125]], 0.0088, s < 0 ? crimson : black);
      }
      put(NECK, new T.TorusGeometry(0.128, 0.022, n(5, 7, 9), n(18, 28, 40)).scale(1.05, 0.95, 1).rotateX(Math.PI / 2 - 0.5).translate(0, 0.65, -0.02), brass);
      for (let i = 0; i < n(5, 7, 9); i++) {
        const a = -1.3 + (i / n(4, 6, 8)) * 2.6;
        put(NECK, knob([Math.sin(a) * 0.137, 0.65 - 0.06 * Math.cos(a), -0.02 + Math.cos(a) * 0.112], 0.0105, 0.0105, 0.0105, n(5, 7, 9)), iron);
      }
    }

    /** O rosto da Primeira fundido em latão: é o da Kai, envelhecido e rachado. */
    function mask() {
      const { q, b } = likeness(c, HEAD, RISE, SIZE, brass);
      for (const s of sides) {
        // Testa carregada e maçãs altas.
        c.limb(HEAD, [b(s * 0.01, 0.036, 0.132, 0.011), b(s * 0.046, 0.043, 0.123, 0.0125), b(s * 0.084, 0.026, 0.086, 0.011)], brass, { k: 0.016, smooth: 3 });
        c.limb(HEAD, [b(s * 0.035, -0.034, 0.124, 0.011), b(s * 0.066, -0.026, 0.102, 0.013), b(s * 0.086, -0.012, 0.062, 0.011)], brass, { k: 0.018, smooth: 3 });
        c.mass(HEAD, p(s * 0.068, -0.072, 0.1), q(0.02, 0.03, 0.022), hollow, { k: 0.012, cut: true });
        c.mass(HEAD, p(s * 0.043, -0.001, 0.127), q(0.026, 0.0195, 0.034), hollow, { k: 0.005, cut: true, turn: [0, s * 0.2, s * -0.16] });
        c.stain(HEAD, p(s * 0.043, -0.012, 0.115), 0.036, grime, 0.95);
      }
      const cracks = [[[0.01, 0.16], [0.02, 0.13], [0.008, 0.1], [0.024, 0.072], [0.03, 0.04]], [[0.008, 0.1], [-0.012, 0.085], [-0.02, 0.06]], [[-0.06, -0.02], [-0.052, -0.045], [-0.06, -0.066]]].map((line) => line.map(([x, y]) => add(c.touch(HEAD, p(x, y, 0.25), p(x * 0.5, y, 0.02)), [0, 0, 0.0008]))),
        tears = ([[0.04, 0.06], [0.052, 0.04], [-0.046, 0.05]] as const).map(([x, l]) => [0, 0.5, 1].map((u) => add(c.touch(HEAD, p(x, -0.022 - l * u, 0.25), p(x * 0.5, -0.022 - l * u, 0.02)), [0, 0, 0.001])));
      const brows = BROW.map(([x, y]) => c.touch(HEAD, p(x, y, 0.3), p(x * 0.4, y - 0.02, 0)));
      c.mass(HEAD, [0, -0.162, 0.04], [0.26, 0.1, 0.26], hollow, { k: 0.003, cut: true });
      c.mass(HEAD, [0, -0.066, 0.045], [0.08, 0.036, 0.062], hollow, { k: 0.004, cut: true });
      for (const [x, y, z, r, tone, k] of [[0, 0.15, 0.06, 0.06, grime, 0.8], [0.07, 0.08, 0.08, 0.04, rust, 0.7], [-0.07, 0.1, 0.07, 0.045, dull, 0.9], [0, -0.05, 0.14, 0.022, grime, 0.7], [-0.08, -0.03, 0.05, 0.04, grime, 0.8]] as const) c.stain(HEAD, p(x, y, z), r, tone, k);
      c.bake(n(0.0142, 0.0098, 0.0068), 0.0004, 50, 0.011);
      for (const line of cracks) scratch(HEAD, line, 0.0019, hollow);
      for (const line of tears) put(HEAD, tube(line, 0.0028, n(3, 4, 6), n(4, 6, 8)), oil);
      w.lens(HEAD, p(0.043, -0.001, 0.101), 0.0265, true, 0, true);
      // Fechadura no lugar do outro olho.
      const lock = w.turned(p(-0.043, -0.001, 0.113), [0, -0.16, 0]);
      lock.put(HEAD, disc(0.0285, 0.012, [0, 0, 0], n(12, 18, 26)), dull);
      lock.put(HEAD, hoop(0.0245, 0.0035, [0, 0, 0.006], n(12, 18, 26)), brass);
      lock.put(HEAD, disc(0.0082, 0.003, [0, 0.0055, 0.0072], n(8, 12, 16)), pit);
      lock.put(HEAD, sheet([[-0.0032, 0.004], [0.0032, 0.004], [0.0068, -0.0155], [-0.0068, -0.0155]], 0.003, [0, 0, 0.0072], [0, 0, 0], 0), pit);
      if (detail) for (const [x, y] of [[-0.0185, 0.008], [0.0185, 0.008], [0, -0.0215]] as const) lock.put(HEAD, knob([x, y, 0.006], 0.0032, 0.0032, 0.0026, 6), iron);
      // Olhos dos outros, cravados na testa.
      BROW.forEach(([x, , r], i) => w.turned(brows[i], [-0.42, x * 5, 0]).lens(HEAD, [0, 0, -r * 0.05], r, i !== 2, 0, true));
      // Dentes de cima.
      const many = n(9, 12, 14),
        rim = (x: number) => 0.137 - 9 * x * x;
      cable(HEAD, [-1, -0.5, 0, 0.5, 1].map((u): V3 => [u * 0.07, -0.056 + 0.006 * u * u, rim(u * 0.07) - 0.004]), 0.0098, dull);
      for (let i = 0; i < many; i++) {
        const x = ((i / (many - 1)) * 2 - 1) * 0.068,
          l = 0.034 + 0.012 * Math.sin(i * 2.7) - 2 * x * x;
        tooth(HEAD, [x, -0.058, rim(x)], [x * 1.02, -0.058 - l, rim(x) + 0.002], 0.0088);
      }
      put(HEAD, box(0.12, 0.1, 0.012, [0, -0.07, 0.012]), pit);
      put(HEAD, disc(0.043, 0.006, [0, -0.09, 0.022], n(10, 16, 22)), lit(0xff6a14, MAW));
      put(HEAD, hoop(0.049, 0.0065, [0, -0.09, 0.026], n(10, 16, 22)), iron);
      for (const s of sides) w.turned([s * 0.104, 0.0055, 0.0142], [0, (s * Math.PI) / 2, 0]).drum(HEAD, 0.027, 0.02, { shell: dull, many: 0 });
    }

    /** Queixo de estátua, com a barba gravada em gomos curtos. */
    function mandible() {
      const j = (x: number, y: number, z: number): V3 => [x - HINGE[0], y - HINGE[1], z - HINGE[2]],
        bead = (x: number, y: number, z: number, r: number) => [...j(x, y, z), r] as unknown as Bead;
      for (const s of sides) c.limb(JAW, [bead(s * 0.098, 0.0, 0.018, 0.013), bead(s * 0.096, -0.062, 0.036, 0.0165), bead(s * 0.072, -0.106, 0.084, 0.0185), bead(0, -0.12, 0.132, 0.02)], brass, { k: 0.024, smooth: 4 });
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.021,
          z = 0.134 - 7 * x * x;
        c.limb(JAW, [bead(x, -0.112, z + 0.008, 0.0115), bead(x * 0.92, -0.14, z + 0.006, 0.0118), bead(x * 0.7, -0.166 + 0.05 * Math.abs(x) * 10 * 0.05, z - 0.006, 0.006)], i % 2 ? dull : brass, { k: 0.0055, smooth: 2 });
      }
      c.mass(JAW, j(0, -0.092, 0.07), [0.066, 0.03, 0.058], hollow, { k: 0.006, cut: true });
      c.stain(JAW, j(0.03, -0.12, 0.14), 0.03, grime, 0.85);
      c.stain(JAW, j(-0.07, -0.09, 0.08), 0.035, rust, 0.6);
      c.bake(n(0.0118, 0.0086, 0.0068), 0.0004, 50, 0.01);
      put(JAW, box(0.11, 0.014, 0.08, j(0, -0.113, 0.07)), dark);
      for (const s of sides) {
        w.turned(j(s * 0.121, 0.0055, 0.0142), [0, (s * Math.PI) / 2, 0]).bolt(JAW, [0, 0, 0], 0.0165);
        w.piston(JAW, j(s * 0.11, -0.015, 0.03), j(s * 0.086, -0.1, 0.09), 0.0075, 0.5);
      }
      const many = n(8, 11, 13);
      for (let i = 0; i < many; i++) {
        const x = (((i + 0.5) / many) * 2 - 1) * 0.066,
          z = 0.136 - 9 * x * x;
        tooth(JAW, j(x, -0.104, z), j(x, -0.104 + 0.028 + 0.01 * Math.sin(i * 2.3), z + 0.002), 0.0082);
      }
    }

    /** Coroa: tubos de órgão pregados na cabeça, e as correntes com as chaves. */
    function crown() {
      const ring = (geo: T.BufferGeometry) => geo.scale(1, 1.02, 1).rotateX(Math.PI / 2 - 0.14).translate(0, 0.19, -0.03);
      c.mass(HEAD, [0, 0.13, -0.035], [0.122, 0.105, 0.14], dull, { k: 0.02 });
      c.bake(n(0.022, 0.017, 0.0125), 0.0006, 40, 0.01);
      put(HEAD, ring(new T.CylinderGeometry(0.152, 0.146, 0.05, n(20, 30, 44), 1).rotateX(Math.PI / 2)), dull);
      for (const z of [-0.026, 0.026]) put(HEAD, ring(new T.TorusGeometry(0.15, 0.0085, n(4, 6, 8), n(20, 32, 46)).translate(0, 0, z)), brass);
      const many = 13;
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2,
          x = Math.sin(a),
          z = Math.cos(a),
          y = 0.19 + 0.02 * z,
          // O maior fica na frente; um deles foi arrancado, outro entortou.
          stub = i === 2,
          h = stub ? 0.045 : 0.09 + 0.085 * (1 + z) + (i % 2 ? 0 : 0.045),
          lean = i === 11 ? 0.055 : 0.02,
          r = i % 2 ? 0.0176 : 0.0215,
          from: V3 = [x * 0.158, y - 0.02, z * 0.16 - 0.03],
          to: V3 = [x * (0.16 + lean), y + h, z * (0.162 + lean) - 0.032];
        put(HEAD, rod(from, to, r, r, n(6, 9, 13)), stub ? rust : i % 3 === 1 ? dull : brass);
        const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize());
        put(HEAD, new T.TorusGeometry(r, r * 0.17, n(3, 4, 5), n(6, 10, 14)).applyQuaternion(q).translate(...(to as [number, number, number])), stub ? rust : brass);
        put(HEAD, new T.CylinderGeometry(r * 0.86, r * 0.86, 0.004, n(8, 12, 18)).rotateX(Math.PI / 2).applyQuaternion(q).translate(...(to as [number, number, number])), i % 4 === 1 ? pit : lit(i % 2 ? 0xffa01e : 0xff5a14, i % 2 ? NET : LED));
        if (h > 0.12) put(HEAD, box(r * 1.2, 0.022, 0.008, [0, 0, 0]).rotateY(a).translate(x * (0.163 + r), y + 0.056, z * (0.165 + r) - 0.03), pit);
      }
      for (let i = 0; i < n(5, 7, 9); i++) {
        const a = -1.5 + (i / n(4, 6, 8)) * 3;
        put(HEAD, knob([Math.sin(a) * 0.152, 0.178 + 0.02 * Math.cos(a), Math.cos(a) * 0.154 - 0.028], 0.0085, 0.0085, 0.0085, n(5, 7, 9)), iron);
      }
      veil.forEach(({ id, l }, i) => {
        w.links(id, [[0, 0.012, 0], [0.002, -l * 0.5, 0.0], [0, -l, 0]], n(0.0185, 0.0145, 0.0125), i % 2 ? steel : brass);
        small(id, [0, -l - 0.006, 0], new T.Vector3(0, -1, 0), 0.075, i % 3 === 1 ? rust : brass);
      });
    }

    /** Auréola: um sol de engrenagem e chaves girando atrás da cabeça. */
    function halo() {
      put(HALO, new T.TorusGeometry(0.36, 0.0135, n(4, 6, 8), n(36, 54, 76)), brass);
      put(HALO, new T.TorusGeometry(0.322, 0.0065, n(4, 5, 6), n(30, 48, 64)), dull);
      const many = n(20, 36, 36);
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2;
        put(HALO, box(0.02, 0.018, 0.016, [0, 0.374, 0]).rotateZ(a), i % 7 === 3 ? rust : brass);
      }
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2,
          d = new T.Vector3(Math.cos(a), Math.sin(a), 0);
        // Falta uma: é a que ele traz na mão.
        if (i !== 4) small(HALO, [d.x * 0.385, d.y * 0.385, 0], d, i % 2 ? 0.13 : 0.19, i % 4 === 3 ? rust : brass);
      }
      for (let i = 0; i < 3; i++) put(HALO, rod([0, 0, 0], [Math.cos(i * 2.094 + 0.5) * 0.36, Math.sin(i * 2.094 + 0.5) * 0.36, 0], 0.0075, 0.0075, n(4, 6, 8)), dull);
      put(NECK, rod([0, 0.62, -0.15], [0, 1.0, -0.17], 0.015, 0.013, n(6, 8, 11)), iron);
      put(NECK, rod([0, 1.0, -0.175], [0, 1.0, -0.12], 0.024, 0.024, n(7, 10, 14)), dull);
      for (const s of sides) put(NECK, tube([[s * 0.06, 0.63, -0.12], [s * 0.05, 0.76, -0.17], [0, 0.88, -0.166]], 0.0095, n(4, 6, 8), n(5, 8, 11)), iron);
    }

    function arms() {
      sides.forEach((s, i) => {
        const u: V3 = [s * 0.13, -0.52, -0.03],
          d: V3 = [s * 0.015, -0.48, 0.13],
          on = (v: V3, k: number, x = 0, z = 0): V3 => [v[0] * k + x, v[1] * k, v[2] * k + z];
        // Ombreira em três lâminas; da direita sobrou a de cima, erguida.
        const lames = i ? 1 : 3;
        for (let k = 0; k < lames; k++) {
          const dome = new T.SphereGeometry(1, n(12, 20, 30), n(3, 5, 8), 0, Math.PI * 2, k ? 0.95 : 0, k ? 0.52 : 1.4),
            r = 0.158 + 0.006 * k,
            pose = (geo: T.BufferGeometry) => geo.scale(r, 0.115, r * 1.08).rotateZ(-s * ((i ? 0.12 : 0.42) + 0.24 * k)).translate(s * (0.005 + 0.03 * k), (i ? 0.028 : 0.012) - 0.06 * k, 0),
            edge = k ? 1.47 : 1.4;
          put(ARM[i], pose(dome), k % 2 ? dull : i ? dull : brass);
          put(ARM[i], pose(new T.TorusGeometry(Math.sin(edge), 0.055, n(3, 4, 6), n(12, 20, 32)).rotateX(Math.PI / 2).translate(0, Math.cos(edge), 0)), k % 2 ? brass : dull);
        }
        if (!i) {
          const plate = w.turned([-0.03, 0.028, 0.181], [-0.3, -0.12, 0.06]);
          plate.put(ARM[0], box(0.115, 0.078, 0.012, [0, 0, 0]), grime);
          plate.stencil(ARM[0], [0, 0, 0.008], "07", 0.058, yellow, 0.005);
          if (detail) for (const x of sides) plate.bolt(ARM[0], [x * 0.05, 0.03, 0.007], 0.006);
        }
        // Junta do ombro: à direita, à mostra.
        w.turned([s * 0.012, -0.02, 0.0], [0, 0, 0]).drum(ARM[i], 0.076, 0.13, { shell: i ? iron : dull, many: i ? n(0, 6, 8) : 0 });
        if (i) {
          w.turned([0.02, -0.03, 0.082], [0, 0.2, 0]).gear(ARM[1], [0, 0, 0], 0.066, 14, 0.014, brass, 5);
          cable(ARM[1], [[-0.02, 0.05, 0.08], [0.09, 0.0, 0.11], [0.07, -0.12, 0.08], [0.07, -0.24, 0.03]], 0.0105, crimson);
          cable(ARM[1], [[0.06, 0.06, 0.05], [0.14, -0.03, 0.06], [0.11, -0.16, 0.03]], 0.0085, yellow);
          sparks(ARM[1], [0.1, -0.09, 0.08], 0.09, [0.8, -0.2, 0.5]);
        }
        put(ARM[i], rod([0, 0, 0], u, 0.043, 0.038, round), iron);
        for (const e of sides) w.piston(ARM[i], on(u, 0.16, e * 0.058, 0.03), on(u, 0.95, e * 0.046, 0.022), 0.0195, e < 0 ? 0.55 : 0.45);
        if (!i) {
          // Braçal inteiro, com friso.
          put(ARM[0], rod(on(u, 0.36), on(u, 0.74), 0.083, 0.073, n(9, 14, 20)), brass);
          for (const k of [0.36, 0.74]) put(ARM[0], rod(on(u, k - 0.018), on(u, k + 0.018), 0.09 - 0.02 * k, 0.09 - 0.02 * k, n(9, 14, 20)), dull);
        }
        // Cotovelo e antebraço.
        w.turned([0, 0, 0], [0, (s * Math.PI) / 2, 0]).drum(FORE[i], 0.064, 0.115, { shell: i ? iron : brass, many: n(0, 5, 7) });
        put(FORE[i], spur(s), i ? rust : brass);
        for (const e of sides) put(FORE[i], rod(on(d, 0.02, e * 0.024), on(d, 1, e * 0.02), 0.021, 0.018, round), e * s > 0 ? steel : iron);
        w.piston(FORE[i], on(d, 0.08, 0, -0.05), on(d, 0.95, 0, -0.038), 0.0175, 0.5);
        if (i) {
          for (const [k, tone] of [[0.3, dull], [0.52, brass], [0.86, brass]] as const) put(FORE[1], rod(on(d, k - 0.022), on(d, k + 0.022), 0.062 - 0.012 * k, 0.061 - 0.012 * k, n(9, 14, 20)), tone);
          cable(FORE[1], [on(d, 0.05, 0.04, 0.04), on(d, 0.4, 0.075, 0.035), on(d, 0.72, 0.03, 0.055), on(d, 0.98, 0.02, 0.03)], 0.0092, crimson);
        } else {
          put(FORE[0], rod(on(d, 0.24), on(d, 0.86), 0.073, 0.054, n(9, 14, 20)), brass);
          for (const k of [0.24, 0.55, 0.86]) put(FORE[0], rod(on(d, k - 0.016), on(d, k + 0.016), 0.086 - 0.031 * k, 0.085 - 0.031 * k, n(9, 14, 20)), dull);
          for (let k = 0; k < 3; k++) fang(FORE[0], [[...on(d, 0.36 + k * 0.16, -0.055), 0.013], [...on(d, 0.33 + k * 0.16, -0.115), 0.0012]] as unknown as Bead[], blade, n(4, 6, 8));
        }
      });
      w.grip(LEFT, f.from, claw, open, { plate: dull, back: brass, far: brass });
      w.grip(RIGHT, f.from, clutch, shut, { plate: iron, back: dark, far: iron, claws: false });
      // Punho: a bola em que a mão da chave gira.
      put(FIST, knob([0.05, 0, REACH + 0.004], 0.046, 0.044, 0.05, n(8, 12, 16)), dark);
    }

    /** Cotoveleira: a ponta que sai para trás. */
    function spur(s: number) {
      return rod([s * 0.004, 0.01, -0.03], [s * 0.01, 0.045, -0.13], 0.036, 0.004, n(6, 9, 12));
    }

    function legs() {
      sides.forEach((s, i) => {
        const knee: V3 = [s * 0.045, -0.59, 0.115],
          ankle: V3 = [0, -0.61, -0.105],
          on = (v: V3, u: number, x = 0, z = 0): V3 => [v[0] * u + x, v[1] * u, v[2] * u + z];
        put(LEG[i], rod([0, 0, 0], knee, 0.053, 0.046, round), iron);
        for (const e of sides) w.piston(LEG[i], on(knee, 0.1, e * 0.066, -0.05), on(knee, 0.96, e * 0.05, -0.045), 0.0225, e < 0 ? 0.5 : 0.6);
        if (!i) {
          put(LEG[0], rod(on(knee, 0.16), on(knee, 0.76), 0.112, 0.084, n(10, 16, 24)), brass);
          for (const k of [0.16, 0.46, 0.76]) put(LEG[0], rod(on(knee, k - 0.015), on(knee, k + 0.015), 0.124 - 0.045 * k, 0.123 - 0.045 * k, n(10, 16, 24)), dull);
        } else {
          put(LEG[1], sheet([[-0.075, 0.04], [0.075, 0.04], [0.082, -0.1], [0.05, -0.31], [-0.02, -0.35], [-0.055, -0.27], [-0.08, -0.1]], 0.024, on(knee, 0.18, 0, 0.074), [-0.19, 0, 0.05], 0.007), dull);
          for (const [x, k] of [[-0.05, 0.2], [0.05, 0.2], [0.03, 0.58]] as const) bolt(LEG[1], on(knee, k, x, 0.09), 0.012);
          cable(LEG[1], [on(knee, 0.12, 0.09, 0.02), on(knee, 0.5, 0.12, 0.03), add(knee, [0.05, -0.05, 0.02])], 0.0125, crimson);
          cable(LEG[1], [on(knee, 0.2, -0.085, 0.01), on(knee, 0.55, -0.11, 0.02), add(knee, [-0.05, -0.04, 0.01])], 0.0095, yellow);
        }
        w.turned([0, 0, 0], [0, (s * Math.PI) / 2, 0]).drum(SHIN[i], 0.074, 0.13, { shell: i ? iron : dull, many: n(0, 5, 7) });
        // Joelheira.
        put(SHIN[i], new T.SphereGeometry(1, n(10, 16, 24), n(5, 7, 10), 0, Math.PI * 2, 0, 1.35).rotateX(Math.PI / 2 - 0.1).scale(0.078, 0.088, 0.05).translate(0, 0.004, 0.055), i ? rust : brass);
        put(SHIN[i], knob([0, 0.004, 0.106], 0.015, 0.015, 0.009, n(6, 9, 12)), iron);
        put(SHIN[i], rod([0, 0, 0], ankle, 0.044, 0.038, round), iron);
        w.piston(SHIN[i], on(ankle, 0.08, 0, -0.065), on(ankle, 0.95, 0, -0.052), 0.0225, 0.5);
        if (i) {
          for (const [k, tone] of [[0.24, dull], [0.82, brass]] as const) put(SHIN[1], rod(on(ankle, k - 0.028), on(ankle, k + 0.028), 0.068, 0.066, n(10, 15, 22)), tone);
          w.spring(SHIN[1], on(ankle, 0.3), on(ankle, 0.76), 0.062, 6, 0.008, rust);
        } else {
          put(SHIN[0], rod(on(ankle, 0.17), on(ankle, 0.9), 0.079, 0.064, n(10, 16, 24)), brass);
          for (const k of [0.17, 0.9]) put(SHIN[0], rod(on(ankle, k - 0.016), on(ankle, k + 0.016), 0.09 - 0.017 * k, 0.09 - 0.017 * k, n(10, 16, 24)), dull);
          put(SHIN[0], rod(on(ankle, 0.2, 0, 0.074), on(ankle, 0.88, 0, 0.06), 0.013, 0.01, n(5, 7, 9)), dull);
        }
        // Sapata de ferro em lâminas e três garras de latão.
        put(PAW[i], knob([0, 0, 0], 0.058, 0.055, 0.058, n(8, 12, 18)), dark);
        put(PAW[i], hull([[-0.1, SOLE + 0.045, 0.045, 0.044], [-0.05, SOLE + 0.06, 0.068, 0.059], [0.06, SOLE + 0.062, 0.078, 0.061], [0.14, SOLE + 0.046, 0.083, 0.045], [0.21, SOLE + 0.035, 0.084, 0.034]]), i ? iron : dull);
        for (const z of [0.075, 0.135]) put(PAW[i], hull([[z - 0.022, SOLE + 0.063 - (z - 0.075) * 0.24, 0.085, 0.063 - (z - 0.075) * 0.24], [z + 0.022, SOLE + 0.058 - (z - 0.075) * 0.24, 0.088, 0.057 - (z - 0.075) * 0.24]]), i ? rust : brass);
        for (const [x, spin] of [[-0.053, -0.16], [0, 0], [0.053, 0.16]] as const) {
          const tip = (d: number, y: number): V3 => [x + Math.sin(spin) * d, y, Math.cos(spin) * d];
          put(TOE[i], knob(tip(0.0, -0.004), 0.029, 0.029, 0.03, n(6, 9, 12)), dark);
          fang(TOE[i], [[...tip(-0.01, 0.0), 0.031], [...tip(0.075, -0.002), 0.0265], [...tip(0.17, -0.029), 0.0035]] as unknown as Bead[], x ? (i ? iron : brass) : steel, n(6, 8, 10));
        }
      });
    }

    /** Capa e saia de veludo podre, e os cabos que escaparam da barriga. */
    function drapes() {
      skirt.forEach(({ a, id }, i) => {
        const l = 0.62 + 0.2 * Math.abs(Math.sin(i * 2.3)),
          x = Math.cos(a),
          z = -Math.sin(a),
          ox = Math.sin(a),
          oz = Math.cos(a);
        for (const k of detail ? [-1, 0, 1] : [-0.7, 0.7]) {
          const e = k * 0.058;
          c.limb(id, [[x * e, 0.03, z * e, 0.026], [x * e * 1.15 + ox * 0.045, -l * 0.35, z * e * 1.15 + oz * 0.045, 0.02], [x * e * 1.1 + ox * 0.05, -l * 0.72, z * e * 1.1 + oz * 0.05, 0.0165], [x * e * 0.8 + ox * 0.045, -l * (1 - 0.09 * Math.abs(k + (i % 3) - 1)), z * e * 0.8 + oz * 0.045, 0.007]], (i + Math.round(k)) % 3 ? velvet : wine, { k: 0.034, smooth: 3 });
        }
        c.stain(id, [ox * 0.04, -l * 0.9, oz * 0.04], 0.2, oily, 0.9);
      });
      cape.forEach((id, i) => {
        const l = [1.05, 1.3, 1.22, 0.9][i];
        for (const k of detail ? [-1, -0.5, 0, 0.5, 1] : [-0.85, 0, 0.85]) c.limb(id, [[k * 0.055, 0.02, 0.02, 0.03], [k * 0.072, -l * 0.3, -0.05 + 0.01 * k * (i % 2 ? 1 : -1), 0.0255], [k * 0.078, -l * 0.7, -0.1 - 0.012 * k * (i % 2 ? 1 : -1), 0.0225], [k * 0.07 + 0.01, -l * (1 - 0.08 * Math.abs(k + (i % 3) - 1)), -0.1, 0.007]], (i + 2 * k + 4) % 3 < 1 ? wine : velvet, { k: 0.04, smooth: 3 });
        c.stain(id, [0, -l * 0.95, -0.1], 0.3, oily, 0.95);
        c.stain(id, [0.03, -l * 0.35, -0.06], 0.13, oily, 0.6);
      });
      c.bake(n(0.043, 0.031, 0.0225), 0.0024, 22, 0.034);
      ropes.forEach(({ a, b, fall, r, tone }, i) => {
        const e = i % 2 ? 1 : -1,
          [x, , z] = f.place(a),
          [x2, , z2] = f.place(b),
          end: V3 = [0.018 * e, -0.22, 0.01];
        cable(a, [[-e * 0.02, 0.08, -0.06], [0, 0, 0], [e * 0.03, -fall * 0.5, 0.05], [x2 - x, -fall, z2 - z]], r, tone);
        put(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-e * 0.02, -0.11, 0.012], end], r, tone);
        w.frayed(b, end, r, i === 1);
        if (!i) sparks(b, add(end, [0, -0.07, 0]), 0.07, [0, -0.6, 0.2]);
      });
    }

    function belt() {
      put(BODY, new T.TorusGeometry(0.245, 0.024, n(5, 7, 9), n(24, 38, 54)).rotateX(Math.PI / 2).scale(1.02, 1.4, 0.78).translate(0, -0.225, -0.05), dull);
      for (let i = 0; i < 7; i++) {
        const a = -1.2 + i * 0.4;
        if (i !== 3) small(BODY, [Math.sin(a) * 0.262, -0.255, -0.05 + Math.cos(a) * 0.206], new T.Vector3(Math.sin(a) * 0.1, -1, Math.cos(a) * 0.1), 0.13 + 0.03 * (i % 3), i % 2 ? rust : brass);
      }
      rag(BODY, [0.21, -0.23, 0.09], 0.034, 0.12, 2, oily, [-0.1, 0.8, 0]);
    }

    /** Chave comum: argola, haste e dentes, apontada para `dir`. */
    function small(id: number, o: V3, dir: T.Vector3, l: number, tone: Tone) {
      const d = dir.clone().normalize(),
        side = new T.Vector3(-d.y, d.x, 0).normalize(),
        q = (k: number, e = 0): V3 => [o[0] + d.x * k + side.x * e, o[1] + d.y * k + side.y * e, o[2] + d.z * k + side.z * e];
      put(id, new T.TorusGeometry(0.0165, 0.0044, n(3, 4, 6), n(8, 12, 16)).translate(...(q(0.012) as [number, number, number])), tone);
      put(id, rod(q(0.026), q(l), 0.0052, 0.0052, n(4, 5, 7)), tone);
      for (const k of [0.72, 0.9]) put(id, rod(q(l * k), q(l * k, 0.026), 0.0052, 0.0052, 4), tone);
    }

    /** A chave-maça: um metro e meio de ferro, com uma lâmpada na argola. */
    function key() {
      const o = GRIP,
        around = n(8, 12, 18);
      put(o, rod([0, 0.24, 0], [0, -LENGTH - 0.03, 0], 0.0235, 0.027, around), iron);
      for (const y of [0.13, -0.13, -0.17, -0.72, -0.76]) put(o, rod([0, y - 0.012, 0], [0, y + 0.012, 0], 0.036, 0.036, around), brass);
      for (let i = 0; i < n(6, 11, 11); i++) put(o, new T.TorusGeometry(0.0255, n(0.0125, 0.0085, 0.0085), n(4, 5, 6), n(8, 12, 16)).rotateX(Math.PI / 2 + 0.15).translate(0, 0.095 - i * n(0.034, 0.0185, 0.0185), 0), i % 4 ? wine : oily);
      // Argola em trevo, com a lâmpada no meio.
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 6 + (i * Math.PI * 2) / 3;
        put(o, new T.TorusGeometry(0.066, 0.0165, n(5, 7, 9), n(14, 22, 30)).rotateY(Math.PI / 2).translate(0, 0.335 + Math.sin(a) * 0.075, Math.cos(a) * 0.075), brass);
      }
      put(o, knob([0, 0.335, 0], 0.032, 0.034, 0.034, n(9, 14, 20)), lit(0xff7a1a, FIRE));
      put(o, new T.TorusGeometry(0.037, 0.006, 4, n(10, 16, 24)).rotateY(Math.PI / 2).translate(0, 0.335, 0), iron);
      // Palhetão: três blocos com cortes, dos dois lados da haste.
      const block = (y: number, z: number, h: number, l: number, t: number, tone: Tone) => {
        const x = h / 2,
          b = l / 2,
          e = 0.008;
        put(o, sheet([[-b + e, -x], [b - e, -x], [b, -x + e], [b, x - e], [b - e, x], [-b + e, x], [-b, x - e], [-b, -x + e]], t, [0, y, z], [0, -Math.PI / 2, 0], 0.006), tone);
      };
      block(-LENGTH + 0.06, 0.135, 0.1, 0.24, 0.062, iron);
      block(-LENGTH + 0.06, 0.262, 0.17, 0.05, 0.068, rust);
      block(-LENGTH + 0.21, 0.12, 0.075, 0.2, 0.062, iron);
      block(-LENGTH + 0.225, 0.225, 0.1, 0.045, 0.068, steel);
      block(-LENGTH + 0.06, -0.085, 0.13, 0.13, 0.062, iron);
      block(-LENGTH + 0.2, -0.065, 0.055, 0.1, 0.062, rust);
      put(o, rod([0, -LENGTH - 0.06, 0], [0, -LENGTH + 0.005, 0], 0.033, 0.04, around), brass);
      for (const [y, z] of [[-LENGTH + 0.06, 0.1], [-LENGTH + 0.06, 0.19], [-LENGTH + 0.21, 0.1]] as const) for (const x of sides) put(o, knob([x * 0.032, y, z], 0.0085, 0.015, 0.015, n(5, 7, 9)), brass);
      // Um trapo e óleo presos nos dentes.
      w.turned([0.036, -LENGTH + 0.16, 0.2], [0, Math.PI / 2, 0]).rag(o, [0, 0, 0], 0.045, 0.15, 2, velvet);
      for (const [z, l] of [[0.16, 0.05], [0.25, 0.08]] as const) fang(o, [[0.02, -LENGTH + 0.015, z, 0.0075], [0.02, -LENGTH + 0.005 - l * 0.4, z, 0.0042], [0.02, -LENGTH - l * 0.8, z, 0.0055]], oil, n(4, 5, 7));
    }
  }

  const neck = f.bones[NECK],
    heart = f.bones[CORE],
    wheels = WHEELS.map((id) => f.bones[id]),
    wind = f.bones[WIND],
    sun = f.bones[HALO],
    claws = f.bones[CLAW],
    fore = f.bones[FORE[1]],
    elbow = f.place(FORE[1]),
    wrist = new T.Vector3(WRISTS[1][0] - elbow[0], WRISTS[1][1] - elbow[1], WRISTS[1][2] - elbow[2]);
  const strands = veil.map(({ id }) => f.bones[id]);
  // Rodas, borboleta e auréola giram soltas.
  for (const bone of [heart, ...wheels, wind, sun]) bone.name = "solto";
  let turns = 0,
    spin = 0,
    faint = 0;
  // Procissão: passos enormes e lentos, o peso todo de uma perna para a outra e a
  // cabeça sempre erguida. O braço da chave vai morto, puxado para trás.
  const stride = new Stride(f, rig, { chest: CHEST, loin: LOIN, leg: LEG, shin: SHIN, paw: PAW, toe: TOE }, {
    side: 0.235, ankle: -SOLE, ball: 0.2, heel: 0.1, lame: 1, limp: 0.22,
    lean: [0.02, 0.045, 0.13], chest: [0.03, 0.04, 0.12], prey: 0.12, low: [0.0, 0.01, 0.045],
    over: 0.07, roll: 0.13, hip: 0.15, shoulder: 0.2, jolt: 1.1, heave: 1.1, idle: 0.8, knee: 0.14, nod: 0.7,
    arms: [
      { hang: [0.05, 0.05, -0.05], out: [0.15, 0.17, 0.2], bend: [-0.18, -0.26, -0.55], swing: 0.3, late: 0.14, grope: 1 },
      { hang: [0.16, 0.22, 0.14], out: [0.1, 0.15, 0.15], bend: [-0.28, -0.3, -0.36], swing: 0.1 },
    ],
  });
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.42);
    const still = b.calm ? 0.3 : 1,
      free = b.kill ? 0 : 1,
      omen = b.kill ? b.kill.pose.gate : b.omen;
    // De vez em quando a corda escapa e a cabeça treme no lugar.
    neck.rotation.set(rig.head.rotation.x * 0.35 * free + 0.25 * faint, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free + 0.075 * stutter(b.t, 4.3, 0.55, 34, 5) * free * still);
    faint += ((b.stunned && !b.calm ? 1 : 0) - faint) * (1 - Math.exp(-b.dt * 9));
    // Relógio: a roda do coração anda um dente por tique e leva as outras. Antes da
    // onda ele dispara; atordoado, quase para.
    turns += b.dt * (1.6 + 2.6 * b.hunt + 9 * omen + 5 * b.snap) * (1 - 0.8 * faint);
    const tooth = Math.floor(turns),
      into = Math.min(1, (turns - tooth) * 3.2),
      tick = tooth + into + 0.35 * Math.sin(into * Math.PI) * (1 - into);
    heart.rotation.z = (tick * Math.PI) / 8;
    for (const wheel of wheels) wheel.rotation.z = Math.PI / 10 - (tick * Math.PI) / 5;
    wind.rotation.z = -tick * 0.16;
    spin += b.dt * (0.22 + 0.5 * b.hunt + 3.4 * omen) * (b.calm ? 0.5 : 1) * (1 - 0.7 * faint);
    sun.rotation.z = spin;
    // As coxas empurram os panos que estão na frente delas.
    for (const { a, id } of skirt) {
      const i = Math.sin(a) > 0 ? 1 : 0,
        thigh = stride.thigh[i] * Math.min(1, Math.abs(Math.sin(a)) * 2.4),
        p = f.bones[id].rotation;
      if (Math.cos(a) > 0.05) p.x = Math.min(p.x, thigh * 0.92);
      else if (Math.cos(a) < -0.05) p.x = Math.max(p.x, thigh * 0.85);
      p.z += Math.sin(a) * 0.3 * Math.max(0, -thigh);
    }
    const k = T.MathUtils.clamp(0.3 + 0.08 * Math.sin(b.t * 0.9) - 0.4 * b.hunt - 0.3 * b.wind + 0.7 * b.snap - (b.kill ? 0.3 : 0), -0.25, 1.1);
    f.bones[LEFT.knuckle].rotation.z = 0.7 * k;
    f.bones[LEFT.tip].rotation.z = 0.9 * k;
    f.bones[LEFT.thumb].rotation.z = 0.4 * k;
    claws.rotation.x = 0.1 - 0.3 * b.hunt + 0.05 * Math.sin(b.t * 1.3) * still;
  }
  const settle = () => droop(strands);
  const from0 = f.place(FORE[0]),
    grabs = claw(0, -0.16, 0.04);
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: new T.Vector3(grabs[0] - from0[0], grabs[1] - from0[1], grabs[2] - from0[2]), bend: new T.Vector3(-1, -0.35, -0.3) },
      right: { joints: [f.bones[ARM[1]], fore], tip: wrist.clone().addScaledVector(wrist.clone().normalize(), REACH), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(0, 0.05, 0.14),
    rooted: true,
    gait: stride.gait,
    walk: (b) => void stride.walk(b),
    tread: (b) => stride.tread(b),
    weapon: { grip: f.bones[GRIP], fist: f.bones[FIST], forearm: fore, wrist, arm: wrist.clone().normalize(), reach: REACH, length: LENGTH, clear: CLEAR },
    flex,
    settle,
    glow(i, b) {
      const omen = b.kill ? b.kill.pose.gate : b.omen,
        base = shine(i, b, faint);
      // O fogo bate com o relógio e cresce antes da onda; a coroa acende junto.
      if (i + 1 === FIRE) return ((b.calm ? 0.75 : 0.6 + 0.35 * b.hunt) + 0.22 * Math.max(0, 1 - ((turns % 1) * 2.4)) + 0.08 * Math.sin(b.t * 19) + 1.5 * omen) * (1 - 0.8 * faint);
      if (i + 1 === LED || i + 1 === NET) return Math.max(base * 0.8, 1.7 * omen);
      return i + 1 === EYE && b.kill ? 1.7 : base;
    },
  };
}
/** Olhos dos outros na testa: x e y do rosto-padrão e o raio da câmera. */
const BROW = [
  [0.004, 0.074, 0.0205],
  [0.05, 0.088, 0.0155],
  [-0.04, 0.098, 0.0145],
] as const;
