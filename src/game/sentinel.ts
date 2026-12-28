import * as T from "three";
import { Gait, type Build } from "./gait";
import { reach as plant, type Limb } from "./mauler";
import { arc, type Heft } from "./wield";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { Frame, SOLE, add, dice, drool, knob, plate, rod, tube, type Beast, type Beat, type Detail, type Rig } from "./beast";

// Sentinel: o primeiro Firewall que a CAI pôs para vigiar. É um animatrônico de
// metal, lona e cabos: um barril de lona industrial costurada, uma porta
// corta-fogo arrombada no peito com o rack de rede atrás dela e uma câmera
// rachada no lugar do olho. Ninguém faz a manutenção dele há anos.
//
// LADOS, sempre de quem o encara de frente (+X é a direita, -X a esquerda):
//   direita  — marreta, ombro aceso, escapamento inteiro, serra, dobradiça boa;
//   esquerda — ombro partido e mais baixo, garra comprida que arrasta no piso,
//              escapamento quebrado, mandíbula solta, perna manca, rosto de lona.
// Nada aqui é espelhado: tests/sentinel.test.mjs confere.

const canvas: Tone = { color: 0x68654f, channel: -4, finish: [0, 0.92] },
  faded: Tone = { color: 0x56533f, channel: -4, finish: [0, 0.94] },
  navy: Tone = { color: 0x343a47, channel: -4, finish: [0, 0.92] },
  oily: Tone = { color: 0x15130f, channel: -4, finish: [0, 0.66] },
  pit: Tone = { color: 0x060607, channel: -4, finish: [1, 0.95] },
  thread: Tone = { color: 0xb8a67c, channel: -4, finish: [0, 0.85] },
  steel: Tone = { color: 0x9b9c9d, channel: -1, finish: [0.8, 0.36] },
  iron: Tone = { color: 0x565b61, channel: -1, finish: [0.65, 0.46] },
  dark: Tone = { color: 0x23262a, channel: -1, finish: [0.5, 0.55] },
  rust: Tone = { color: 0x5e3521, channel: -1, finish: [0.25, 0.85] },
  blade: Tone = { color: 0xb9b4a6, channel: -1, finish: [0.75, 0.3] },
  yellow: Tone = { color: 0xb98d17, channel: -1, finish: [0.1, 0.62] },
  oil: Tone = { color: 0x040404, channel: -1, finish: [0, 0.07] },
  copper: Tone = { color: 0xb86a35, channel: -1, finish: [0.9, 0.3] },
  card: Tone = { color: 0xb5ad92, channel: -1, finish: [0, 0.6] },
  dead: Tone = { color: 0x2b0605, channel: -1, finish: [0, 0.3] },
  red: Tone = { color: 0x7c1417, channel: -1, finish: [0, 0.45] },
  crimson: Tone = { color: 0xa30d12, channel: -1, finish: [0, 0.4] },
  black: Tone = { color: 0x191b1e, channel: -1, finish: [0, 0.45] },
  blue: Tone = { color: 0x2f5d73, channel: -1, finish: [0, 0.45] },
  gold: Tone = { color: 0xa67d1c, channel: -1, finish: [0, 0.45] };
// Luzes: cada canal obedece a glow(), lá embaixo.
const EYE = 1,
  RING = 2,
  CORE = 3,
  LED = 4,
  NET = 5,
  MAW = 6,
  SPARK = 7;
const lit = (color: number, channel: number): Tone => ({ color, channel });

/** Do punho ao meio da mão, do cabo ao centro da cabeça da marreta, a folga dela e meia cabeça. */
const REACH = 0.132,
  LENGTH = 1.3,
  CLEAR = 0.185,
  HALF = 0.25;
/** A perna que ele arrasta: 0 é a da esquerda de quem o encara. */
export const LAME = 0;

type Spin = readonly [number, number, number];
const box = (w: number, h: number, d: number, at: V3, [x, y, z]: Spin = [0, 0, 0]) =>
  new T.BoxGeometry(w, h, d).rotateX(x).rotateY(y).rotateZ(z).translate(...(at as [number, number, number]));
/** Disco e aro de frente para quem o encara. */
const disc = (r: number, deep: number, at: V3, n: number, r2 = r) =>
  new T.CylinderGeometry(r2, r, deep, n).rotateX(Math.PI / 2).translate(...(at as [number, number, number]));
const hoop = (r: number, thick: number, at: V3, n: number, from = 0, arc = Math.PI * 2) =>
  new T.TorusGeometry(r, thick, 5, n, arc).rotateZ(from).translate(...(at as [number, number, number]));
/** Chapa no plano XY, levada ao lugar. */
const sheet = (outline: readonly (readonly [number, number])[], thick: number, at: V3, spin: Spin = [0, 0, 0], bevel?: number) =>
  plate(outline, thick, bevel).rotateX(spin[0]).rotateY(spin[1]).rotateZ(spin[2]).translate(...(at as [number, number, number]));

/** Sorteio fixo por número: falhas e trancos iguais em toda partida. */
const chance = (n: number) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1;

export function sentinel(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [-0.04, 0.55, 0.46],
    /** A mandíbula só tem a dobradiça da direita. */
    HINGE: V3 = [0.31, -0.03, 0.02];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.2, -0.08, true),
    LOIN = f.joint(BODY, 0, -0.16, -0.06, true),
    NECK = f.joint(CHEST, 0, 0.42, 0.08, true),
    HEAD = f.adopt(rig.head, BODY, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    MILL = f.joint(HEAD, ...add(H, [-0.01, -0.1, 0.05]));
  const sides = [-1, 1] as const;
  /** Ombro, cotovelo e punho de cada lado: o da esquerda cedeu e o braço sobra. */
  const SHOULDER: V3[] = [
      [-0.7, 0.1, -0.05],
      [0.7, 0.3, -0.05],
    ],
    ELBOW: V3[] = [
      [-0.85, -0.53, -0.09],
      [0.86, -0.27, -0.09],
    ],
    WRIST: V3[] = [
      [-0.86, -1.2, 0.05],
      [0.88, -0.82, 0.08],
    ];
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    TOE: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [];
  sides.forEach((s, i) => {
    const leg = f.joint(BODY, s * 0.27, -0.4, -0.04),
      shin = f.joint(leg, s * 0.31, -0.93, 0.08),
      paw = f.joint(shin, s * 0.3, -1.47, -0.02),
      toe = f.joint(paw, s * 0.305, -1.47 + SOLE + 0.03, 0.12),
      arm = f.joint(CHEST, ...SHOULDER[i]),
      fore = f.joint(arm, ...ELBOW[i]);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    TOE.push(toe);
    ARM.push(arm);
    FORE.push(fore);
    rig.legs.push(f.bones[leg]);
    rig.shins.push(f.bones[shin]);
    rig.paws.push(f.bones[paw]);
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  });
  // Garra livre: quatro dedos de aço, cada um com duas juntas. Dedos para -Y,
  // palma para trás (-Z): dobrar é girar X para o lado positivo.
  const CLAW = f.joint(FORE[0], ...WRIST[0]),
    fingers = (
      [
        [-0.085, -0.62, 0.17],
        [-0.03, -0.2, 0.19],
        [0.032, 0.18, 0.19],
        [0.085, 0.6, 0.16],
      ] as const
    ).map(([x, fan, long], n) => {
      const root = add(WRIST[0], [x, -0.13, 0]),
        mid = add(root, [Math.sin(fan) * long, -Math.cos(fan) * long, 0]);
      return { n, fan, long, x, root: f.joint(CLAW, ...root), tip: -1, mid };
    });
  for (const one of fingers) one.tip = f.joint(one.root, ...one.mid);
  // A marreta nasce longe do corpo, para a lona não se misturar com ela.
  const at: V3 = [2, 0, 0],
    GRIP = f.joint(BODY, ...at),
    FIST = f.joint(GRIP, ...at);

  // ── O que balança: cabos, tiras de lona e crachás ───────────
  const ropes = (
    [
      [-0.24, -0.44, 0.3, 0.27, 0.027, red],
      [-0.15, -0.46, 0.32, 0.3, 0.025, black],
      [-0.09, -0.46, 0.27, 0.2, 0.014, blue],
      [-0.02, -0.46, 0.33, 0.33, 0.017, crimson],
      [0.07, -0.46, 0.33, 0.24, 0.018, gold],
      [0.16, -0.46, 0.3, 0.21, 0.02, black],
    ] as const
  ).map(([x, y, z, fall, r, tone], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.08, 0.05, 0.08], 1 + i * 0.17, i * 1.9, 0.26, 0.1),
      b = f.hang(a, [x * 1.08, y - fall, z + 0.05], [0.16, 0.09, 0.14], 1.1 + i * 0.17, i * 1.9 - 0.9, 0.36, 0.14);
    return { a, b, fall, r, tone, low: fall * 0.85 };
  });
  const apron = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2 + 0.2,
      front = Math.cos(a) > 0.3;
    return { a, front, id: f.hang(BODY, [Math.sin(a) * 0.43, -0.52, -0.04 + Math.cos(a) * 0.3], [0.07, 0.04, 0.04], 0.9 + (i % 4) * 0.12, i * 1.3, front ? 0.08 : 0.32, 0.05) };
  });
  const passes = (
    [
      [-0.21, 0.02, 0.4, 0.25],
      [0.17, -0.08, 0.41, -0.35],
      [0.11, -0.37, 0.41, 0.1],
    ] as const
  ).map(([x, y, z, tilt], i) => ({ tilt, id: f.hang(CHEST, [x, y, z], [0.16, 0.3, 0.14], 1.5 + i * 0.3, i * 2.1, 0.2, 0.12) }));

  // Óleo escorrendo da boca, no lugar da baba.
  const at0 = (x: number, y: number, z: number): V3 => add(H, [x, y, z]);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [],
    (
      [
        [-0.22, 0.34],
        [-0.09, 0.48],
        [0.06, 0.3],
        [0.17, 0.42],
      ] as const
    ).map(([x, length]) => ({ at: at0(x, -0.33, 0.235), out: [0, 0, 1] as V3, length })),
    { slime: oil, blood: oil },
    0.75,
  );

  function carve(detail: Detail = 2) {
    const c = new Clay(f.from),
      /** Um número para cada nível de detalhe. */
      n = (low: number, mid: number, high: number) => [low, mid, high][detail],
      rnd = dice(0x5e17),
      bolt = (id: number, p: V3, r = 0.014) => {
        c.solid(id, disc(r, 0.012, p, 6), steel);
        if (detail) c.solid(id, box(r * 1.5, r * 0.32, 0.004, add(p, [0, 0, 0.006]), [0, 0, rnd() * 3]), dark);
      },
      bolts = (id: number, p: V3, r: number, many: number, size = 0.014, from = 0.3) => {
        for (let i = 0; i < many; i++) {
          const a = from + (i / many) * Math.PI * 2;
          bolt(id, add(p, [Math.cos(a) * r, Math.sin(a) * r, 0]), size);
        }
      },
      cable = (id: number, points: V3[], r: number, tone: Tone) => c.solid(id, tube(points, r, n(4, 6, 8), n(5, 9, 14) + points.length), tone),
      /** Risco fino: rachadura, costura solta, fio. */
      scratch = (id: number, points: V3[], r: number, tone: Tone) => {
        for (let i = 1; i < points.length; i++) c.solid(id, rod(points[i - 1], points[i], r, r * 0.8, 4), tone);
      },
      sparks = (id: number, p: V3, r: number, way: V3 = [0, 0, 1]) => {
        for (let i = 0; i < n(5, 8, 11); i++) {
          const d = new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().addScaledVector(new T.Vector3(...way), 0.55).normalize(),
            l = r * (0.45 + 0.75 * rnd()),
            a = d.clone().multiplyScalar(r * 0.12);
          c.solid(id, rod(add(p, a.toArray()), add(p, d.multiplyScalar(l).toArray()), 0.0034, 0.0006, 3), lit(i % 3 ? 0xff7a1c : 0xffd884, SPARK));
        }
      },
      stitches = (id: number, line: V3[], many: number, wide: number, lift = 0.008) => {
        const path = new T.CatmullRomCurve3(line.map((p) => new T.Vector3(...p)));
        for (let i = 0; i < many; i++) {
          const u = (i + 0.5) / many,
            p = path.getPointAt(u),
            g = path.getTangentAt(u),
            q = new T.Vector3(-g.y, g.x, 0).normalize().multiplyScalar(wide),
            z = p.z + lift;
          c.solid(id, rod([p.x - q.x, p.y - q.y, z - 0.004], [p.x + q.x, p.y + q.y, z], 0.0042, 0.0042, 4), thread);
        }
      },
      /** Rasgo na lona: o buraco escuro, a haste de aço por baixo e um fio vermelho. */
      gash = (id: number, p: V3, r: number, spin: Spin) => {
        const star: [number, number][] = [];
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2,
            l = r * (i % 2 ? 0.66 + 0.12 * rnd() : 0.95 + 0.25 * rnd());
          star.push([Math.cos(a) * l * 0.8, Math.sin(a) * l]);
        }
        c.solid(id, sheet(star, 0.012, p, spin, 0), pit);
        const turn = new T.Euler(...spin, "ZYX"),
          on = (x: number, y: number, z: number): V3 => add(p, new T.Vector3(x, y, z).applyEuler(turn).toArray());
        c.solid(id, rod(on(-r * 0.25, -r * 0.55, 0.012), on(r * 0.25, r * 0.55, 0.012), r * 0.2, r * 0.2, n(5, 7, 9)), steel);
        scratch(id, [on(-r * 0.6, -r * 0.1, 0.02), on(0, r * 0.08, 0.034), on(r * 0.6, r * 0.12, 0.018)], 0.005, crimson);
      },
      /** Tira de lona em farrapos, pendurada pela borda de cima. */
      rag = (id: number, p: V3, w: number, l: number, teeth: number, tone: Tone, spin: Spin = [0, 0, 0]) => {
        const edge: [number, number][] = [
          [w, 0.03],
          [-w, 0.03],
        ];
        for (let i = 0; i <= teeth * 2; i++) edge.push([-w + (i / (teeth * 2)) * 2 * w, -l * (i % 2 ? 0.75 + 0.35 * rnd() : 0.3 + 0.22 * rnd())]);
        c.solid(id, sheet(edge, 0.012, p, spin, 0), tone);
      };
    trunk();
    cavity();
    skull();
    mandible();
    arms();
    legs();
    drapes();
    hammer();
    wet.carve(c);
    return c.finish();

    /** Barril de lona, aberto à força na frente. */
    function trunk() {
      c.mass(CHEST, [0, 0.08, -0.05], [0.58, 0.36, 0.36], canvas, { k: 0.1 });
      c.limb(CHEST, [[-0.6, 0.12, -0.05, 0.15], [-0.32, 0.31, -0.12, 0.19], [0, 0.38, -0.16, 0.2], [0.33, 0.4, -0.12, 0.19], [0.61, 0.32, -0.05, 0.15]], canvas, { k: 0.1, smooth: 2 });
      c.mass(CHEST, [0.03, 0.46, -0.24], [0.33, 0.17, 0.19], faded, { k: 0.1 });
      c.mass(LOIN, [0, -0.22, -0.03], [0.62, 0.36, 0.4], canvas, { k: 0.1 });
      c.mass(BODY, [0, -0.5, -0.04], [0.5, 0.17, 0.33], faded, { k: 0.08 });
      // A lona sobra e dobra: pregas que descem do ombro e da cintura.
      for (const [id, a, b, r] of [
        [CHEST, [-0.46, 0.12, 0.16], [-0.5, -0.2, 0.13], 0.03],
        [CHEST, [0.47, 0.22, 0.14], [0.51, -0.14, 0.15], 0.034],
        [CHEST, [0.38, 0.1, 0.24], [0.44, -0.18, 0.23], 0.024],
        [LOIN, [-0.5, -0.24, 0.02], [-0.36, -0.44, 0.2], 0.03],
        [LOIN, [0.52, -0.24, 0.04], [0.34, -0.45, 0.22], 0.034],
        [LOIN, [-0.3, -0.46, 0.26], [0.32, -0.49, 0.25], 0.03],
        [CHEST, [-0.36, 0.2, -0.36], [0.34, 0.06, -0.4], 0.032],
        [LOIN, [-0.36, -0.2, -0.36], [0.4, -0.3, -0.34], 0.035],
      ] as [number, V3, V3, number][])
        c.limb(id, [[...a, r * 0.7], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02, (a[2] + b[2]) / 2 + 0.02, r], [...b, r * 0.6]] as unknown as Bead[], faded, { k: 0.05, smooth: 2 });
      // Remendo escuro na cintura, do lado esquerdo.
      c.stain(LOIN, [-0.47, -0.27, 0.2], 0.22, navy);
      const skinned = (id: number, x: number, y: number) => c.touch(id, [x, y, 0.8], [x, y, -0.2]);
      const patch: V3[] = [-0.54, -0.48, -0.42, -0.36].map((x) => skinned(LOIN, x, -0.09 + 0.02 * Math.cos(x * 9))),
        seams: V3[] = [0.18, 0.05, -0.1, -0.25, -0.4].map((y) => skinned(CHEST, 0.47 - 0.05 * Math.abs(y), y));
      const holes = [skinned(CHEST, 0.52, 0.03), skinned(LOIN, 0.5, -0.25), skinned(CHEST, -0.49, 0.06)].map((p, i): V3 => [p[0] + (i < 2 ? 0.012 : -0.012), p[1], p[2] + 0.012]);
      // A porta arrombada rasgou a frente.
      c.mass(CHEST, [0, -0.19, 0.36], [0.33, 0.31, 0.36], pit, { k: 0.02, cut: true });
      c.stain(CHEST, [0, -0.19, 0.04], 0.33, pit);
      c.stain(LOIN, [0.05, -0.52, 0.3], 0.24, oily, 0.9);
      c.stain(CHEST, [-0.5, 0.05, 0.05], 0.16, oily, 0.6);
      c.stain(CHEST, [0.2, 0.3, 0.12], 0.2, oily, 0.75);
      c.stain(LOIN, [0.42, -0.35, 0.16], 0.13, oily, 0.6);
      c.bake(n(0.04, 0.026, 0.0185), 0.0025, 24, 0.05);
      stitches(LOIN, patch, n(4, 6, 8), 0.022);
      stitches(CHEST, seams, n(7, 11, 15), 0.02);
      gash(CHEST, holes[0], 0.075, [0, 0.75, 0.3]);
      gash(LOIN, holes[1], 0.11, [0.1, 0.72, 0.35]);
      gash(CHEST, holes[2], 0.075, [0, -0.75, -0.35]);
      // Marcas de garra na lona, à direita.
      for (let i = 0; i < 3; i++) scratch(CHEST, [[0.565, -0.02 - i * 0.045, 0.13], [0.6, -0.1 - i * 0.045, 0.07]], 0.006, pit);
      // ── Escapamentos: o da direita inteiro e aceso; o da esquerda partido ─
      const round = n(8, 12, 18);
      c.solid(CHEST, rod([0.4, 0.05, -0.24], [0.55, 0.98, -0.36], 0.072, 0.08, round), iron);
      for (const [y, x] of [[0.56, 0.482], [0.94, 0.543]] as const) c.solid(CHEST, new T.TorusGeometry(0.083, 0.014, 5, round).rotateX(Math.PI / 2).rotateZ(-0.16).translate(x, y, y > 0.8 ? -0.358 : -0.336), dark);
      c.solid(CHEST, rod([0.548, 0.972, -0.36], [0.551, 0.99, -0.361], 0.066, 0.066, round), lit(0xff3a12, CORE));
      cable(CHEST, [[-0.36, -0.02, -0.2], [-0.5, 0.36, -0.34], [-0.6, 0.54, -0.32], [-0.75, 0.66, -0.28]], 0.07, iron);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        c.solid(CHEST, rod([-0.735 + 0.055 * Math.cos(a) * 0.7, 0.648 + 0.055 * Math.cos(a) * 0.7, -0.285 + 0.058 * Math.sin(a)], [-0.8 + 0.09 * Math.cos(a), 0.7 + 0.09 * Math.cos(a), -0.27 + 0.09 * Math.sin(a)], 0.026, 0.002, 4), dark);
      }
      sparks(CHEST, [-0.79, 0.7, -0.24], 0.13, [-0.3, 0.4, 0.6]);
      // ── Serra cravada nas costas, atrás da cabeça, à direita ─────────────
      const teeth: [number, number][] = [],
        many = n(16, 22, 30);
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2,
          b = ((i + 0.72) / many) * Math.PI * 2,
          broken = i % 9 === 4;
        teeth.push([Math.cos(a) * 0.25, Math.sin(a) * 0.25], [Math.cos(b) * (broken ? 0.252 : 0.295), Math.sin(b) * (broken ? 0.252 : 0.295)]);
      }
      c.solid(CHEST, sheet(teeth, 0.012, [0.35, 0.72, -0.12], [-0.1, 0.25, 0.1], 0.002), rust);
      c.solid(CHEST, disc(0.05, 0.03, [0.35, 0.72, -0.115], 12), iron);
      // ── Tambores dos ombros ─────────────────────────────────────────────
      sides.forEach((_, i) => {
        const p: V3 = i ? [0.66, 0.34, 0.1] : [-0.67, 0.13, 0.1],
          front = p[2] + 0.085,
          rim = n(14, 22, 34);
        c.solid(CHEST, disc(0.235, 0.17, p, rim, 0.225), iron);
        c.solid(CHEST, hoop(0.2, 0.026, [p[0], p[1], front], rim), iron);
        c.solid(CHEST, disc(0.18, 0.012, [p[0], p[1], front - 0.002], rim), i ? dark : pit);
        bolts(CHEST, [p[0], p[1], front + 0.024], 0.2, n(5, 7, 8), 0.013);
        if (i) {
          // Aceso: um aro de luz partido em dois arcos, com o cubo no meio.
          c.solid(CHEST, hoop(0.142, 0.014, [p[0], p[1], front + 0.008], rim, 2.7, 3.7), lit(0xff2a16, RING));
          c.solid(CHEST, hoop(0.142, 0.014, [p[0], p[1], front + 0.008], n(5, 7, 10), 0.75, 0.75), lit(0xff2a16, RING));
          c.solid(CHEST, hoop(0.168, 0.008, [p[0], p[1], front + 0.004], rim, 2.6, 3.9), lit(0x8a0c06, RING));
          c.solid(CHEST, disc(0.082, 0.04, [p[0], p[1], front + 0.01], n(10, 16, 22)), iron);
          bolt(CHEST, [p[0], p[1], front + 0.034], 0.024);
          // Trapo de lona largado por cima.
          c.solid(CHEST, sheet([[-0.2, 0.02], [-0.13, 0.16], [0, 0.215], [0.13, 0.18], [0.19, 0.06], [0.1, 0.09], [0.07, 0.02], [0.02, 0.1], [-0.04, 0], [-0.08, 0.09], [-0.13, -0.02], [-0.15, 0.06]], 0.016, [p[0] - 0.02, p[1] + 0.045, front + 0.042], [-0.12, 0, 0], 0.003), canvas);
        } else {
          // Morto e aberto: falta um pedaço da tampa e os cabos caem dele.
          c.solid(CHEST, hoop(0.142, 0.013, [p[0], p[1], front - 0.004], n(6, 9, 12), 1, 1.6), dead);
          c.solid(CHEST, hoop(0.142, 0.013, [p[0], p[1], front - 0.004], n(6, 9, 12), 3.9, 1.5), dead);
          c.solid(CHEST, sheet([[0.05, 0.1], [0.2, 0.19], [0.17, 0.06], [0.24, 0.02], [0.16, -0.03], [0.19, -0.12], [0.04, -0.03]], 0.02, [p[0], p[1], front + 0.018], [0, -0.25, 0]), dark);
          cable(CHEST, [[p[0] - 0.02, p[1] + 0.02, front], [p[0] - 0.05, p[1] + 0.03, front + 0.07], [p[0] - 0.075, p[1] - 0.1, front + 0.09], [p[0] - 0.09, p[1] - 0.26, front + 0.05]], 0.011, gold);
          cable(CHEST, [[p[0] + 0.02, p[1] + 0.03, front], [p[0] + 0.05, p[1] + 0.05, front + 0.08], [p[0] + 0.09, p[1] - 0.08, front + 0.09], [p[0] + 0.05, p[1] - 0.32, front + 0.06]], 0.013, red);
          cable(CHEST, [[p[0] + 0.05, p[1] - 0.05, front], [p[0], p[1] - 0.06, front + 0.06], [p[0] - 0.01, p[1] - 0.2, front + 0.07]], 0.009, black);
        }
      });
      // ── Pescoço: um pistão e cabos esticados até a nuca ─────────────────
      c.solid(NECK, rod([0, 0.36, -0.06], [-0.01, 0.52, 0.2], 0.085, 0.07, n(8, 12, 16)), dark);
      c.solid(NECK, rod([-0.01, 0.5, 0.16], [-0.03, 0.57, 0.36], 0.052, 0.052, n(8, 12, 16)), steel);
      for (const [x, r, tone] of [[-0.14, 0.02, red], [0.13, 0.024, black], [0.19, 0.013, gold], [-0.19, 0.016, black]] as const)
        cable(NECK, [[x, 0.38, -0.02], [x * 1.25, 0.47, 0.12], [x * 0.9, 0.53, 0.3]], r, tone);
      cable(CHEST, [[0.26, 0.4, -0.22], [0.42, 0.3, -0.48], [0.5, 0.02, -0.46], [0.3, -0.24, -0.26]], 0.032, black);
      cable(CHEST, [[-0.24, 0.34, -0.22], [-0.4, 0.18, -0.48], [-0.46, -0.1, -0.44], [-0.26, -0.3, -0.24]], 0.032, black);
      cable(CHEST, [[-0.1, 0.44, -0.24], [-0.12, 0.2, -0.5], [0.06, -0.1, -0.5], [0.16, -0.36, -0.26]], 0.018, red);
    }

    /** Porta corta-fogo arrombada, com o rack e o reator do lado de dentro. */
    function cavity() {
      // Batentes tortos, com faixa de perigo e dentes nas duas bordas.
      for (const s of sides) {
        const x = s * 0.335,
          lean = s < 0 ? 0.05 : -0.07;
        c.solid(CHEST, box(0.075, 0.6, 0.1, [x, -0.19, 0.29], [0, s * 0.35, lean]), iron);
        for (let i = 0; i < n(3, 5, 5); i++) c.solid(CHEST, box(0.078, 0.034, 0.012, [x + lean * -(i - 2) * 0.1, -0.19 + (i - 2) * 0.115, 0.342], [0, s * 0.35, 0.6]), yellow);
        const rows = n(5, 6, 6);
        for (let i = 0; i < rows; i++) {
          const y = 0.06 - (i / (rows - 1)) * 0.46,
            l = 0.15 + 0.035 * Math.sin(i * 2.3 + s);
          c.fang(CHEST, [[x - s * 0.02, y, 0.32, 0.034], [x - s * l * 0.55, y - 0.012, 0.385, 0.022], [x - s * (l + 0.03), y - 0.05, 0.375, 0.002]], i % 4 === 2 ? rust : blade, n(4, 6, 8));
        }
      }
      c.solid(CHEST, box(0.68, 0.06, 0.1, [0, 0.12, 0.27], [0.1, 0, 0.03]), iron);
      c.solid(LOIN, box(0.62, 0.05, 0.09, [0.01, -0.5, 0.27], [-0.15, 0, -0.04]), iron);
      // A folha da porta, dobrada e pendurada para fora, à direita.
      c.solid(CHEST, box(0.17, 0.5, 0.022, [0.44, -0.17, 0.39], [0, -1.05, -0.05]), dark);
      for (let i = 0; i < 4; i++) c.solid(CHEST, box(0.172, 0.035, 0.026, [0.44, -0.33 + i * 0.11, 0.39], [0, -1.05, -0.05]), yellow);
      // Rack de rede: gavetas tortas com luzes, várias mortas.
      const slots = n(3, 5, 6);
      for (let i = 0; i < slots; i++) {
        const y = 0.04 - (i / (slots - 1)) * 0.44,
          turn = i === 1 ? -0.28 : 0.05 * Math.sin(i * 4);
        c.solid(CHEST, box(0.46, 0.055, 0.12, [0.01, y, 0.06], [0, 0, turn]), dark);
        for (let j = 0; j < n(3, 5, 7); j++) {
          const x = -0.19 + (j / n(2, 4, 6)) * 0.38,
            off = (i * 3 + j * 5) % 4 === 0;
          c.solid(CHEST, box(0.018, 0.012, 0.01, [x, y + x * turn, 0.123], [0, 0, turn]), off ? dead : lit((i + j) % 3 ? 0xff2a12 : 0xffa01e, (i + j) % 2 ? LED : NET));
        }
      }
      for (const [x, tone] of [[-0.2, red], [-0.12, blue], [0.14, black], [0.22, gold]] as const) cable(CHEST, [[x, 0.06, 0.12], [x * 1.2, -0.12, 0.2], [x * 0.7, -0.3, 0.17], [x, -0.46, 0.24]], 0.012, tone);
      // Reator rachado.
      const p: V3 = [-0.03, -0.17, 0.2],
        around = n(14, 24, 36),
        z = (d: number): V3 => [p[0], p[1], p[2] + d];
      c.solid(CHEST, disc(0.152, 0.08, z(0), around), dark);
      c.solid(CHEST, hoop(0.146, 0.017, z(0.044), around), iron);
      c.solid(CHEST, disc(0.128, 0.006, z(0.043), around), lit(0x6a0805, CORE));
      c.solid(CHEST, hoop(0.112, 0.009, z(0.05), around), lit(0xff2c18, CORE));
      c.solid(CHEST, hoop(0.078, 0.007, z(0.052), around), lit(0xff2c18, CORE));
      c.solid(CHEST, knob(z(0.044), 0.052, 0.052, 0.026, n(8, 12, 16)), lit(0xff6a30, CORE));
      for (const a of [0.5, 2.6, 3.9, 5.5]) c.solid(CHEST, box(0.05, 0.03, 0.02, add(z(0.05), [Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0]), [0, 0, a]), dark);
      scratch(CHEST, [add(z(0.066), [0.01, 0.128, 0]), add(z(0.076), [-0.018, 0.05, 0]), add(z(0.08), [0.022, 0.0, 0]), add(z(0.076), [-0.012, -0.05, 0]), add(z(0.066), [0.02, -0.125, 0])], 0.0055, pit);
      scratch(CHEST, [add(z(0.08), [0.022, 0, 0]), add(z(0.07), [0.09, 0.05, 0]), add(z(0.064), [0.13, 0.045, 0])], 0.0045, pit);
      // Fios soltos na borda de baixo.
      sparks(LOIN, [0.12, -0.44, 0.35], 0.1);
    }

    /** Bloco da cabeça: lona do lado esquerdo, chapa do direito e um olho só. */
    function skull() {
      c.solid(HEAD, sheet([[-0.33, 0.0], [-0.35, 0.3], [-0.29, 0.48], [-0.1, 0.53], [0.17, 0.52], [0.31, 0.4], [0.35, 0.18], [0.33, -0.01], [0.18, -0.03], [-0.2, -0.03]], 0.34, [0, 0, -0.01], [0, 0, 0], 0.035), dark);
      c.solid(HEAD, sheet([[-0.26, 0.06], [-0.28, 0.3], [-0.2, 0.44], [0.18, 0.46], [0.27, 0.3], [0.25, 0.05]], 0.14, [0, 0, -0.23], [0, 0, 0], 0.03), iron);
      // Chapa do rosto: a borda da esquerda é um rasgo.
      c.solid(HEAD, sheet([[-0.06, 0.5], [0.0, 0.42], [-0.05, 0.33], [0.03, 0.24], [-0.09, 0.12], [-0.03, 0.05], [-0.14, 0.0], [0.33, 0.01], [0.345, 0.18], [0.3, 0.38], [0.17, 0.5]], 0.045, [0, 0, 0.185], [0, 0, 0], 0.012), iron);
      c.solid(HEAD, box(0.03, 0.3, 0.26, [0.35, 0.18, 0.02], [0, 0, 0.05]), iron);
      for (let i = 0; i < 3; i++) c.solid(HEAD, box(0.13, 0.014, 0.012, [0.235, 0.06 + i * 0.035, 0.212], [0, 0, 0.06]), pit);
      scratch(HEAD, [[0.1, 0.5, 0.214], [0.13, 0.44, 0.214], [0.12, 0.4, 0.214], [0.2, 0.37, 0.214]], 0.005, pit);
      c.solid(HEAD, sheet([[0, 0], [0.05, 0.02], [0.09, -0.02], [0.05, -0.05], [0.02, -0.02]], 0.014, [0.2, 0.47, 0.205], [0, 0, 0], 0), pit);
      for (const [x, y] of [[0.3, 0.33], [0.31, 0.19], [0.05, 0.03]] as const) bolt(HEAD, [x, y, 0.213]);
      // Lona esticada por cima do outro lado, rasgada na borda.
      const rows = 12;
      for (let i = 0; i < rows; i++) {
        const y = 0.0 + i * 0.045,
          top = Math.max(0, y - 0.36),
          edge = [-0.12, -0.05, -0.02, -0.06, -0.08, 0.0, 0.02, -0.02, -0.05, 0.0, -0.03, -0.08][i];
        c.limb(HEAD, [[edge, y, 0.207, 0.02], [-0.16, y - 0.006, 0.212, 0.026], [-0.31 + top * 0.5, y, 0.17, 0.034], [-0.355 + top * 0.8, y, 0.03, 0.03], [-0.32 + top * 0.8, y, -0.15, 0.028]], canvas, { k: 0.05, smooth: 2 });
      }
      c.limb(HEAD, [[-0.07, 0.52, 0.16, 0.026], [-0.2, 0.5, 0.1, 0.034], [-0.22, 0.5, -0.12, 0.03]], canvas, { k: 0.04 });
      c.stain(HEAD, [-0.12, 0.08, 0.22], 0.14, oily, 0.9);
      c.stain(HEAD, [-0.33, 0.4, 0.06], 0.12, oily, 0.6);
      c.bake(n(0.026, 0.017, 0.011), 0.0016, 40, 0.02);
      stitches(HEAD, [[-0.02, 0.5, 0.235], [0.015, 0.42, 0.236], [-0.03, 0.34, 0.236]], n(2, 3, 4), 0.03, 0.002);
      stitches(HEAD, [[-0.03, 0.12, 0.236], [-0.07, 0.07, 0.236], [-0.13, 0.02, 0.236]], n(2, 3, 4), 0.03, 0.002);
      // ── A câmera ────────────────────────────────────────────────────────
      const eye: V3 = [-0.075, 0.275, 0.2],
        z = (d: number): V3 => [eye[0], eye[1], eye[2] + d],
        around = n(18, 30, 44);
      c.solid(HEAD, disc(0.215, 0.09, z(0.045), around, 0.2), iron);
      c.solid(HEAD, hoop(0.187, 0.024, z(0.088), around), steel);
      c.solid(HEAD, disc(0.17, 0.01, z(0.082), around), pit);
      bolts(HEAD, z(0.112), 0.19, n(5, 7, 8), 0.012, 0.6);
      c.solid(HEAD, disc(0.152, 0.008, z(0.088), around), lit(0x5c0603, EYE));
      c.solid(HEAD, hoop(0.137, 0.0085, z(0.095), around), lit(0xff2412, EYE));
      c.solid(HEAD, hoop(0.108, 0.0065, z(0.098), around), lit(0xd01408, EYE));
      c.solid(HEAD, knob(z(0.088), 0.086, 0.086, 0.03, n(10, 16, 22)), lit(0x9c0d06, EYE));
      c.solid(HEAD, disc(0.042, 0.012, z(0.118), n(10, 16, 22)), lit(0xff3a1c, EYE));
      c.solid(HEAD, disc(0.017, 0.01, z(0.127), n(8, 12, 16)), lit(0xffc9ae, EYE));
      // Vidro rachado e a íris trincada.
      const crack = (points: [number, number][], r: number) => scratch(HEAD, points.map(([x, y]): V3 => add(z(0.131 - 0.028 * Math.min(1, Math.hypot(x, y) / 0.12)), [x, y, 0])), r, pit);
      crack([[0.026, 0.15], [0.016, 0.07], [0.04, 0.045], [0.022, 0.012], [0.05, -0.035], [0.03, -0.09], [0.052, -0.14]], 0.0042);
      crack([[0.016, 0.07], [-0.04, 0.06], [-0.075, 0.09], [-0.13, 0.075]], 0.0036);
      crack([[0.05, -0.035], [-0.02, -0.055], [-0.06, -0.09], [-0.07, -0.135]], 0.0036);
      crack([[0.04, 0.045], [0.09, 0.07], [0.135, 0.065]], 0.0034);
      crack([[0.05, -0.035], [0.1, -0.04], [0.15, -0.075]], 0.0034);
      // Pálpebras de chapa: a da direita em pé e acesa, a da esquerda caída.
      const lid = (p: V3, long: number, turn: number, tone: Tone) => {
        const way = (x: number, y: number, d: number): V3 => add(p, [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), d]);
        c.solid(HEAD, sheet([[-long / 2, -0.042], [-long / 2 + 0.01, 0.045], [long / 2 - 0.02, 0.04], [long / 2 + 0.012, -0.01], [long / 2 - 0.006, -0.04]], 0.07, p, [0, 0, turn], 0.01), dark);
        c.solid(HEAD, box(long * 0.76, 0.02, 0.012, way(0.004, 0, 0.036), [0, 0, turn]), tone);
      };
      lid([0.17, 0.485, 0.31], 0.4, 0.4, lit(0xff2412, CORE));
      lid([-0.265, 0.355, 0.32], 0.31, -0.72, dead);
      // Óleo escorrendo do olho.
      for (const [x, l] of [[-0.05, 0.2], [0.005, 0.15], [0.05, 0.11]] as const) c.fang(HEAD, [[eye[0] + x, 0.13, 0.285, 0.011], [eye[0] + x + 0.003, 0.13 - l * 0.6, 0.262, 0.008], [eye[0] + x + 0.004, 0.13 - l, 0.262, 0.0105]], oil, n(4, 6, 7));
      // Dobradiça boa, à direita; à esquerda sobraram os fios.
      c.solid(HEAD, disc(0.06, 0.1, [0.335, -0.02, 0.13], n(10, 16, 22)), iron);
      bolt(HEAD, [0.335, -0.02, 0.188], 0.03);
      scratch(HEAD, [[-0.33, 0.0, 0.14], [-0.36, -0.05, 0.17], [-0.32, -0.09, 0.19], [-0.35, -0.13, 0.18]], 0.0055, crimson);
      scratch(HEAD, [[-0.3, 0.0, 0.17], [-0.32, -0.04, 0.21], [-0.29, -0.08, 0.2]], 0.005, gold);
      sparks(HEAD, [-0.33, -0.07, 0.2], 0.1, [-0.5, 0, 0.5]);
      // Cabo solto do lado direito da cabeça.
      cable(HEAD, [[0.2, 0.47, 0.13], [0.28, 0.56, 0.14], [0.4, 0.5, 0.12], [0.42, 0.34, 0.1]], 0.012, crimson);
      // ── Arcada de cima: duas fileiras de aço, da ferrugem à ponta ────────
      const lip = (x: number) => 0.245 - 0.9 * x * x;
      cable(HEAD, [-0.31, -0.16, 0, 0.16, 0.31].map((x): V3 => [x, -0.012, lip(x)]), 0.024, iron);
      const fronts = n(9, 11, 11);
      for (let i = 0; i < fronts; i++) {
        const u = (i / (fronts - 1)) * 2 - 1,
          x = u * 0.3,
          l = 0.17 + 0.05 * Math.sin(i * 2.7 + 1) - 0.03 * u * u,
          z0 = lip(x) + 0.008;
        tooth(HEAD, [x, -0.02, z0], [x + 0.012 * Math.sin(i * 1.9), -0.02 - l, z0 + 0.012], 0.03);
      }
      const backs = n(6, 9, 10);
      for (let i = 0; i < backs; i++) {
        const x = ((i + 0.5) / backs) * 0.54 - 0.27,
          l = 0.21 + 0.05 * Math.sin(i * 3.1);
        tooth(HEAD, [x, -0.02, lip(x) - 0.05], [x * 0.96, -0.02 - l, lip(x) - 0.045], 0.024);
      }
      // ── Goela: a boca é um triturador ───────────────────────────────────
      c.solid(HEAD, box(0.5, 0.26, 0.03, [0, -0.13, -0.1]), pit);
      c.solid(HEAD, disc(0.115, 0.01, [-0.01, -0.1, 0.015], n(12, 18, 24)), lit(0xff2410, MAW));
      for (const [r, d, shift] of [[0.165, 0.035, 0], [0.14, 0.0, 0.2]] as const) {
        const ring: [number, number][] = [],
          count = n(9, 12, 14);
        for (let i = 0; i < count; i++) {
          const a = shift + (i / count) * Math.PI * 2,
            b = a + (0.5 / count) * Math.PI * 2;
          ring.push([Math.cos(a) * r, Math.sin(a) * r], [Math.cos(b) * r * 0.7, Math.sin(b) * r * 0.7]);
        }
        // Coroa de lâminas: dentes para dentro, girando em volta da luz.
        for (let i = 0; i < count; i++) {
          const a = shift + (i / count) * Math.PI * 2,
            to = a + 0.35;
          c.solid(MILL, rod([Math.cos(a) * r, Math.sin(a) * r, d], [Math.cos(to) * r * 0.42, Math.sin(to) * r * 0.42, d + 0.012], 0.026, 0.002, 4), i % 3 ? blade : rust);
        }
        c.solid(MILL, hoop(r, 0.018, [0, 0, d], n(12, 18, 24)), iron);
      }
    }
    /** Dente de aço: ferrugem na raiz e ponta limpa. */
    function tooth(id: number, from: V3, to: V3, r: number) {
      const m: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + 0.008];
      c.fang(id, [[...from, r], [...m, r * 0.72], [...to, 0.0015]] as unknown as Bead[], blade, n(4, 5, 7));
      if (detail) c.solid(id, rod(from, [from[0] * 0.7 + to[0] * 0.3, from[1] * 0.7 + to[1] * 0.3, from[2] * 0.7 + to[2] * 0.3 + 0.004], r * 1.08, r * 0.5, 6), rust);
    }

    /** Queixo: pendurado só pela dobradiça da direita. */
    function mandible() {
      const p = (x: number, y: number, z: number): V3 => [x - HINGE[0], y - HINGE[1], z - HINGE[2]],
        lip = (x: number) => 0.215 - 0.9 * x * x;
      c.solid(JAW, sheet([[-0.3, -0.14], [-0.33, -0.22], [-0.24, -0.36], [0.2, -0.37], [0.31, -0.24], [0.3, -0.13], [0.2, -0.16], [-0.2, -0.17]], 0.06, p(0, 0, 0.19), [0, 0, 0], 0.014), iron);
      c.solid(JAW, sheet([[-0.28, -0.2], [-0.2, -0.36], [0.18, -0.36], [0.27, -0.22]], 0.2, p(0, 0, 0.06), [0, 0, 0], 0.02), dark);
      // Ramo da direita, inteiro até a dobradiça; o da esquerda parou no meio.
      c.solid(JAW, sheet([[0.0, 0.03], [0.16, -0.1], [0.19, -0.26], [0.08, -0.26], [-0.05, -0.02]], 0.05, p(0.325, 0, 0.02), [0, -Math.PI / 2, 0], 0.01), iron);
      c.solid(JAW, sheet([[0.1, -0.12], [0.13, -0.08], [0.15, -0.14], [0.19, -0.1], [0.19, -0.27], [0.08, -0.27]], 0.045, p(-0.32, 0, 0.02), [0, -Math.PI / 2, 0], 0.008), dark);
      for (let i = 0; i < 2; i++) c.solid(JAW, box(0.3, 0.01, 0.012, p(0.06, -0.285 - i * 0.03, 0.222), [0, 0, 0.03]), pit);
      // Remendo de lona no canto esquerdo do queixo.
      c.solid(JAW, sheet([[-0.335, -0.13], [-0.34, -0.23], [-0.25, -0.375], [-0.1, -0.38], [-0.13, -0.29], [-0.19, -0.27], [-0.17, -0.2], [-0.23, -0.15]], 0.03, p(0, 0, 0.226), [0, 0, 0], 0.008), canvas);
      stitches(JAW, [p(-0.17, -0.21, 0.24), p(-0.17, -0.27, 0.24), p(-0.12, -0.33, 0.24)], n(2, 3, 4), 0.026, 0.004);
      const outer = n(8, 10, 11);
      for (let i = 0; i < outer; i++) {
        const x = (i / (outer - 1)) * 0.5 - 0.25,
          l = 0.075 + 0.02 * Math.sin(i * 2.2);
        tooth(JAW, p(x, -0.16, lip(x) + 0.02), p(x, -0.16 + l, lip(x) + 0.035), 0.02);
      }
      const inner = n(6, 8, 9);
      for (let i = 0; i < inner; i++) {
        const x = (i / (inner - 1)) * 0.42 - 0.21,
          l = 0.15 + 0.035 * Math.sin(i * 2.9 + 1);
        tooth(JAW, p(x, -0.16, lip(x) - 0.03), p(x * 0.97, -0.16 + l, lip(x) - 0.02), 0.024);
      }
    }

    function arms() {
      sides.forEach((s, i) => {
        const el: V3 = add(ELBOW[i], [-SHOULDER[i][0], -SHOULDER[i][1], -SHOULDER[i][2]]),
          wr: V3 = add(WRIST[i], [-ELBOW[i][0], -ELBOW[i][1], -ELBOW[i][2]]),
          along = (v: V3, u: number, x = 0, z = 0): V3 => [v[0] * u + x, v[1] * u, v[2] * u + z],
          round = n(7, 10, 14);
        // Manga de lona até quase o cotovelo, com o ferro aparecendo embaixo.
        c.limb(ARM[i], [[0, 0, 0, 0.12], [...along(el, 0.35, s * 0.02), 0.128], [...along(el, 0.72), 0.108]] as unknown as Bead[], i ? canvas : navy, { k: 0.05, smooth: 2 });
        c.limb(ARM[i], [[...along(el, 0.2, s * 0.05, 0.05), 0.05], [...along(el, 0.55, -s * 0.01, 0.07), 0.045]] as unknown as Bead[], i ? faded : navy, { k: 0.05 });
        if (i) {
          // Antebraço da marreta: também de lona, amarrada no punho.
          c.limb(FORE[1], [[...along(wr, 0.16), 0.08], [...along(wr, 0.45, 0.01, 0.01), 0.1], [...along(wr, 0.78), 0.078]] as unknown as Bead[], canvas, { k: 0.05, smooth: 2 });
          c.stain(FORE[1], along(wr, 0.7), 0.1, oily, 0.8);
        }
        c.stain(ARM[i], along(el, 0.7), 0.12, oily, 0.75);
        c.bake(n(0.034, 0.022, 0.0145), 0.002, 30, 0.03);
        for (let k = 0; k < n(5, 7, 9); k++) {
          const a = (k / n(5, 7, 9)) * Math.PI * 2,
            q = along(el, 0.68, Math.cos(a) * 0.1, Math.sin(a) * 0.1);
          c.solid(ARM[i], rod(q, add(q, [Math.cos(a) * 0.012, -0.07 - 0.05 * rnd(), Math.sin(a) * 0.012]), 0.036, 0.001, 4), i ? canvas : navy);
        }
        gash(ARM[i], along(el, 0.38, s * 0.02, 0.135), 0.062, [0.1, s * 0.15, s * 0.4]);
        c.solid(ARM[i], rod(along(el, 0.6), el, 0.05, 0.045, round), iron);
        c.solid(ARM[i], rod(along(el, 0.5, -s * 0.06, 0.05), along(el, 0.97, -s * 0.055, 0.05), 0.017, 0.017, 6), steel);
        c.solid(FORE[i], disc(0.088, 0.13, [0, 0, 0.005], n(10, 16, 24)), iron);
        c.solid(FORE[i], disc(0.05, 0.02, [0, 0, 0.076], n(8, 12, 18)), steel);
        bolt(FORE[i], [0, 0, 0.09], 0.024);
        if (i) {
          c.solid(FORE[1], rod([0, 0, 0], along(wr, 1), 0.042, 0.04, round), steel);
          gash(FORE[1], along(wr, 0.45, 0.015, 0.108), 0.05, [-0.25, 0.1, 0.35]);
          cable(FORE[1], [[0.02, -0.02, 0.07], [0.12, -0.16, 0.05], [0.12, -0.36, 0.1], along(wr, 0.95, 0.045, 0.02)], 0.011, gold);
          return;
        }
        // Antebraço da garra: haste nua, grossa em cima, com pistão e cabos.
        c.solid(FORE[0], rod(along(wr, 0.02), along(wr, 0.55), 0.056, 0.05, round), iron);
        c.solid(FORE[0], rod(along(wr, 0.5), along(wr, 1), 0.032, 0.032, round), steel);
        c.solid(FORE[0], rod(along(wr, 0.06, 0.07, 0.02), along(wr, 0.6, 0.055, 0.02), 0.021, 0.021, 7), dark);
        c.solid(FORE[0], rod(along(wr, 0.55, 0.055, 0.02), along(wr, 0.96, 0.04, 0.015), 0.011, 0.011, 6), steel);
        cable(FORE[0], [[-0.06, 0.06, 0.02], [-0.13, -0.1, 0.03], [-0.12, -0.36, 0.09], along(wr, 0.98, -0.06, 0.02)], 0.014, red);
        cable(FORE[0], [[0.02, -0.02, 0.09], [-0.02, -0.16, 0.1], [0.05, -0.36, 0.14], along(wr, 0.97, 0.03, 0.045)], 0.01, gold);
        cable(ARM[0], [[-0.09, -0.2, 0.02], [-0.19, -0.36, 0], add(el, [-0.06, 0.05, 0.02])], 0.015, red);
      });
      // Garra: um bloco de aço e quatro dedos que terminam em faca.
      c.solid(CLAW, box(0.225, 0.11, 0.1, [0, -0.065, 0]), iron);
      c.solid(CLAW, box(0.19, 0.03, 0.12, [0, -0.02, 0]), dark);
      for (const x of [-0.075, 0.075]) bolt(CLAW, [x, -0.07, 0.054], 0.015);
      for (const { fan, long, root, tip } of fingers) {
        const x = Math.sin(fan) * long,
          y = -Math.cos(fan) * long;
        c.solid(root, knob([0, 0, 0], 0.03, 0.03, 0.03, n(6, 8, 10)), dark);
        c.solid(root, rod([0, 0, 0], [x, y, 0], 0.024, 0.019, n(5, 7, 9)), steel);
        c.solid(tip, knob([0, 0, 0], 0.026, 0.026, 0.026, n(6, 8, 10)), dark);
        c.fang(tip, [[0, 0, 0, 0.022], [fan * 0.035, -0.09, 0.012, 0.021], [fan * 0.02, -0.21, 0, 0.002]], blade, n(4, 5, 7));
      }
      // Punho da marreta: fechado e amarrado com cabo de aço.
      c.solid(FIST, box(0.1, 0.16, 0.1, [0, 0, 0.075]), iron);
      c.solid(FIST, box(0.13, 0.14, 0.06, [0, 0, 0.03]), dark);
      for (let k = 0; k < 4; k++) c.solid(FIST, box(0.12, 0.032, 0.05, [0, -0.057 + k * 0.038, -0.045]), steel);
      c.solid(FIST, knob([0, 0, REACH], 0.058, 0.058, 0.058, n(7, 10, 14)), dark);
      for (let k = 0; k < n(3, 4, 5); k++) c.solid(FIST, new T.TorusGeometry(0.083, 0.0085, 5, n(10, 16, 22)).scale(1, 1.05, 1).rotateX(Math.PI / 2 + 0.12 * Math.sin(k * 2)).translate(0, -0.066 + k * (0.132 / n(2, 3, 4)), 0.02), steel);
      cable(FIST, [[0.02, -0.1, -0.075], [-0.07, -0.04, -0.075], [0.06, 0.02, -0.095], [-0.03, 0.07, -0.085], [0.08, 0.1, -0.02], [0.09, 0.04, 0.09], [0.05, -0.12, 0.13]], 0.0105, crimson);
    }

    function legs() {
      sides.forEach((s, i) => {
        const round = n(7, 10, 14),
          cloth = i ? navy : canvas,
          knee: V3 = [s * 0.04, -0.53, 0.12],
          ankle: V3 = [-s * 0.01, -0.54, -0.1];
        c.limb(LEG[i], [[-s * 0.02, 0.02, 0, 0.165], [s * 0.02, -0.18, 0.04, 0.17], [s * 0.032, -0.37, 0.085, 0.14]], cloth, { k: 0.05, smooth: 2 });
        c.limb(LEG[i], [[s * 0.1, -0.06, 0.08, 0.05], [s * 0.02, -0.26, 0.16, 0.045]], cloth, { k: 0.05 });
        c.stain(LEG[i], [0, -0.38, 0.14], 0.16, oily, 0.7);
        c.bake(n(0.036, 0.024, 0.016), 0.0022, 28, 0.03);
        for (let k = 0; k < n(6, 8, 10); k++) {
          const a = (k / n(6, 8, 10)) * Math.PI * 2,
            q: V3 = [s * 0.034 + Math.cos(a) * 0.125, -0.38, 0.085 + Math.sin(a) * 0.125];
          c.solid(LEG[i], rod(q, add(q, [Math.cos(a) * 0.012, -0.08 - 0.06 * rnd(), Math.sin(a) * 0.012]), 0.042, 0.001, 4), cloth);
        }
        gash(LEG[i], [s * 0.045, -0.24, 0.212], 0.07, [0.15, s * 0.12, i ? -0.3 : 0.4]);
        c.solid(LEG[i], rod([s * 0.02, -0.3, 0.06], knee, 0.06, 0.05, round), iron);
        cable(LEG[i], [[s * 0.13, -0.3, 0.05], [s * 0.19, -0.44, 0.09], [s * 0.1, -0.56, 0.12]], 0.014, i ? gold : red);
        c.solid(SHIN[i], disc(0.1, 0.13, [0, 0, 0.03], n(10, 16, 24)), iron);
        c.solid(SHIN[i], disc(0.06, 0.02, [0, 0, 0.1], n(8, 12, 18)), steel);
        bolt(SHIN[i], [0, 0, 0.115], 0.028);
        c.solid(SHIN[i], rod([0, 0, 0], [0, -0.32, -0.06], 0.062, 0.058, round), iron);
        c.solid(SHIN[i], rod([0, -0.28, -0.052], ankle, 0.038, 0.038, round), steel);
        c.solid(SHIN[i], rod([s * 0.07, -0.05, -0.03], [s * 0.05, -0.48, -0.11], 0.015, 0.015, 6), steel);
        cable(SHIN[i], [[-s * 0.07, 0, 0.05], [-s * 0.12, -0.16, 0.04], [-s * 0.08, -0.34, -0.02], [-s * 0.05, -0.5, -0.06]], 0.013, i ? red : blue);
        if (!i) cable(SHIN[0], [[-0.08, 0.02, 0.02], [-0.16, -0.14, 0.05], [-0.11, -0.3, 0.02]], 0.012, red);
        // Pé: um sino de chapa e três garras.
        const foot: [number, number][] = [
          [-0.1, 0.045],
          [0.1, 0.045],
          [0.145, SOLE + 0.012],
          [-0.145, SOLE + 0.012],
        ];
        c.solid(PAW[i], sheet(foot, 0.2, [0, 0, 0.0], [-0.18, 0, 0], 0.012), iron);
        c.solid(PAW[i], box(0.24, 0.03, 0.27, [0, SOLE + 0.016, 0.01]), dark);
        for (const x of [-0.07, 0.07]) bolt(PAW[i], [x, -0.02, 0.112], 0.015);
        for (const [x, turn] of [[-0.09, -0.32], [0, 0], [0.09, 0.32]] as const) {
          const tip = (d: number, y: number): V3 => [x + Math.sin(turn) * d, y, Math.cos(turn) * d];
          c.fang(TOE[i], [[...tip(-0.03, 0.012), 0.048], [...tip(0.08, 0.014), 0.04], [...tip(0.21, -0.022), 0.004]] as unknown as Bead[], blade, n(5, 6, 8));
        }
      });
    }

    /** O que fica pendurado: tiras, cabos de rede e os crachás das vítimas. */
    function drapes() {
      apron.forEach(({ a, front, id }, i) => {
        const l = (front ? 0.2 : 0.3) + 0.1 * Math.abs(Math.sin(i * 2.3)),
          tone = i % 4 === 1 ? navy : i % 3 ? canvas : faded;
        if (detail < 2) {
          rag(id, [0, 0.02, 0], 0.14, l, n(2, 3, 3), tone, [0, a, 0]);
          return;
        }
        // Com volume: a lona dobra e cai em pontas.
        const x = Math.cos(a),
          z = -Math.sin(a),
          ox = Math.sin(a),
          oz = Math.cos(a);
        for (let k = -2; k <= 2; k++) {
          const w = k * 0.052,
            wave = 0.012 * Math.sin(k * 1.4 + i),
            end = l * (k % 2 ? 0.72 : 1.05 + 0.12 * Math.sin(k * 2.7 + i * 1.9));
          c.limb(id, [[x * w, 0.05, z * w, 0.024], [x * w * 1.08 + ox * (0.02 + wave), -l * 0.4, z * w * 1.08 + oz * (0.02 + wave), 0.022], [x * w * 1.05 + ox * 0.015, -end, z * w * 1.05 + oz * 0.015, 0.006]], tone, { k: 0.03 });
        }
        c.stain(id, [ox * 0.02, -l * 0.9, oz * 0.02], 0.12, oily, 0.7);
      });
      if (detail === 2) c.bake(0.0185, 0.0012, 26, 0.03);
      // Tiras curtas na borda rasgada da porta.
      for (let i = 0; i < n(4, 6, 7); i++) rag(LOIN, [-0.27 + i * (0.54 / n(3, 5, 6)), -0.52, 0.29], 0.055, 0.12 + 0.06 * rnd(), 1, i % 2 ? canvas : faded, [-0.1, 0, 0.1 * Math.sin(i * 3)]);
      ropes.forEach(({ a, b, fall, r, tone, low }, i) => {
        const [x, , z] = f.place(a),
          [x2, , z2] = f.place(b),
          end: V3 = [0.02 * Math.sin(i * 2.1), -low, 0.01];
        cable(a, [[0, 0.05, -0.08], [0, 0, 0], [0.012 * Math.sin(i * 1.7), -fall * 0.5, 0.035], [x2 - x, -fall, z2 - z]], r, tone);
        c.solid(b, knob([0, 0, 0], r, r, r, 6), tone);
        cable(b, [[0, 0, 0], [-0.02 * Math.sin(i * 1.7), -low * 0.5, 0.01], end], r, tone);
        // Metade com o plugue, metade arrancada no cobre.
        if (i % 2 === 0 && i !== 4) c.solid(b, box(r * 1.9, 0.05, r * 1.5, add(end, [0, -0.02, 0])), card);
        else for (const k of [-1, 0, 1]) c.solid(b, rod(end, add(end, [k * 0.022, -0.06 - 0.012 * (k + 1), 0.012 * k]), 0.0045, 0.002, 4), copper);
        if (i === 4) sparks(b, add(end, [0.01, -0.07, 0]), 0.1, [0, -0.6, 0.3]);
      });
      passes.forEach(({ tilt, id }, i) => {
        // Crachá preso no dente pelo cordão. O retrato fica à esquerda, como em
        // qualquer crachá lido de frente.
        const y = -0.13,
          p = (px: number, py: number, d: number): V3 => [px * Math.cos(tilt) - py * Math.sin(tilt), y + px * Math.sin(tilt) + py * Math.cos(tilt), d];
        scratch(id, [[-0.014, 0.02, -0.01], p(-0.012, 0.052, 0.004)], 0.004, crimson);
        scratch(id, [[0.014, 0.02, -0.01], p(0.012, 0.052, 0.004)], 0.004, crimson);
        c.solid(id, box(0.078, 0.105, 0.007, p(0, 0, 0), [0, 0, tilt]), card);
        c.solid(id, box(0.034, 0.04, 0.003, p(-0.014, 0.018, 0.0045), [0, 0, tilt]), black);
        for (let k = 0; k < 2; k++) c.solid(id, box(0.05 - k * 0.014, 0.006, 0.003, p(-k * 0.007, -0.018 - k * 0.014, 0.0045), [0, 0, tilt]), dark);
        if (i !== 1) c.solid(id, box(0.05, 0.012, 0.003, p(0.02, -0.03, 0.006), [0, 0, tilt + 0.9]), red);
      });
    }

    /**
     * Marreta: o cabo desce para -Y e a cabeça fica atravessada nele, ao longo de
     * Z. Quem bate é a face da frente (+Z), lisa de tanto uso; ver wield.ts.
     */
    function hammer() {
      const o = GRIP,
        L = LENGTH,
        round = n(8, 12, 16),
        side = 0.118,
        cut = 0.03,
        block: [number, number][] = [
          [-side + cut, -side],
          [side - cut, -side],
          [side, -side + cut],
          [side, side - cut],
          [side - cut, side],
          [-side + cut, side],
          [-side, side - cut],
          [-side, -side + cut],
        ],
        slab = (k: number, long: number, z: number, bevel: number) => sheet(block.map(([x, y]) => [x * k, y * k] as const), long, [0, -L, z], [0, 0, 0], bevel);
      c.solid(o, rod([0, 0.36, 0], [0, -L, 0], 0.0275, 0.0275, round), iron);
      c.solid(o, rod([0, 0.38, 0], [0, 0.34, 0], 0.036, 0.036, round), rust);
      c.solid(o, rod([0, -L + 0.26, 0], [0, -L + 0.11, 0], 0.04, 0.052, round), dark);
      for (const y of [0.235, 0.15]) c.solid(o, new T.TorusGeometry(0.045, 0.007, 5, round).rotateX(Math.PI / 2).translate(0, -L + y, 0), steel);
      for (let i = 0; i < n(5, 9, 14); i++) c.solid(o, new T.TorusGeometry(0.03, 0.0075, 4, n(7, 9, 12)).rotateX(Math.PI / 2 + 0.2).translate(0, 0.28 - i * (0.5 / n(5, 9, 14)), 0), i % 3 ? faded : oily);
      c.solid(o, slab(0.96, 0.34, 0, 0.006), dark);
      // Bocas de aço nas duas pontas: a da frente bate, a de trás está trincada.
      c.solid(o, slab(1.06, 0.1, HALF - 0.05, 0.014), steel);
      c.solid(o, slab(1.06, 0.1, -HALF + 0.05, 0.014), steel);
      scratch(o, [[-0.05, -L + 0.1, HALF + 0.001], [-0.02, -L + 0.05, HALF + 0.001], [-0.045, -L + 0.01, HALF + 0.001]], 0.0035, pit);
      scratch(o, [[0.127, -L + 0.08, -HALF + 0.03], [0.127, -L + 0.02, -HALF + 0.07], [0.127, -L - 0.05, -HALF + 0.05]], 0.0045, pit);
      // Faixas de perigo, inclinadas para o mesmo lado em todas as faces.
      for (const turn of [0, 1, 2, 3])
        for (let i = 0; i < n(3, 4, 4); i++) {
          const z = -0.105 + i * (0.21 / n(2, 3, 3)),
            stripe = sheet([[z - 0.03, -0.085], [z, -0.085], [z + 0.03, 0.085], [z, 0.085]], 0.006, [0, 0, 0.1205], [0, 0, 0], 0);
          c.solid(o, stripe.rotateY(Math.PI / 2).rotateZ((turn * Math.PI) / 2).translate(0, -L, 0), yellow);
        }
      // Óleo batido na boca da frente.
      for (const [x, y, r] of [[0.03, -0.03, 0.05], [-0.05, -0.06, 0.026], [0.06, 0.045, 0.018]] as const) c.solid(o, knob([x, -L + y, HALF], r, r * 0.8, 0.004, n(6, 8, 10)), oil);
    }
  }

  const chest = f.bones[CHEST],
    neck = f.bones[NECK],
    claws = f.bones[CLAW],
    fore = f.bones[FORE[1]],
    mill = f.bones[MILL],
    jawY = rig.jaw.position.y;
  // O triturador gira solto: para onde parar, parou.
  mill.name = "solto";
  const wrist = new T.Vector3(...add(WRIST[1], [-f.place(FORE[1])[0], -f.place(FORE[1])[1], -f.place(FORE[1])[2]]));
  let daze = 0,
    grope = 0,
    /** Marreta erguida ao lado da cabeça, pronta: só na caçada. */
    carry = 0,
    /** Tranco do motor engasgando. */
    stall = 0,
    /** O quanto a garra está riscando o piso. */
    scratching = 0;

  // ── Marcha: trezentos quilos de máquina sem manutenção. Arrasta a perna da
  // esquerda, joga o peso de uma para a outra e o tronco chega atrasado. Quando
  // caça, o motor acorda inteiro e ele para de mancar ─────────────────────────
  const build: Build = { side: 0.3, ankle: -SOLE, ball: 0.19, heel: 0.1, lame: LAME, limp: 0.75 },
    gait = new Gait(build),
    legs = sides.map((s, i) => ({
      joints: [f.bones[LEG[i]], f.bones[SHIN[i]]],
      tip: f.bones[PAW[i]].position.clone(),
      bend: new T.Vector3(s * 0.2, 0.1, 1),
    })),
    loin = f.bones[LOIN],
    headAt = rig.head.position.clone(),
    crane = headAt.clone().sub(chest.position),
    ankle = new T.Vector3(),
    knee = new T.Vector3(),
    /** Inclinação de cada coxa: negativa é para a frente. */
    legLean = [0, 0],
    held = new T.Quaternion(),
    rootQ = new T.Quaternion(),
    tilt = new T.Euler(0, 0, 0, "YXZ");
  function walk(b: Beat) {
    const g = gait.sway(),
      // Golpeando ele firma o tronco: o balanço do passo não puxa os braços.
      firm = b.hew ? T.MathUtils.smoothstep(b.hew.lift, 0, 1) * (1 - T.MathUtils.smoothstep(b.hew.loose, 0.35, 1)) : 0,
      quiet = 1 - 0.9 * firm,
      going = gait.going * quiet,
      run = gait.run * quiet,
      jolt = gait.jolt * quiet,
      { body, arms, elbows } = rig,
      soft = b.calm ? 0.55 : 1,
      still = (1 - going) * soft,
      /** Na morte, agachado sobre ela, quem manda é o roteiro. */
      free = b.kill?.pose.planted ? 1 - b.kill.pose.face.w : 1,
      // Golpe: joga o peito para trás e desce com o corpo inteiro.
      { lift, blow, loose } = b.hew ?? idle,
      // O corpo puxa e a marreta vem atrás: o tronco sai antes dela na descida.
      wind = T.MathUtils.smootherstep(lift, 0, 1) * (1 - T.MathUtils.smoothstep(blow, 0, 0.7)),
      // Quanto mais baixo o alvo, mais ele se dobra.
      snap =
        T.MathUtils.smoothstep(blow, 0.08, 1) *
        (1 - T.MathUtils.smootherstep(loose, 0, 0.85)) *
        (1 - 0.5 * T.MathUtils.smoothstep(b.hew?.mark.y ?? 0, 0.3, 1.5)),
      // Parado, o peso passa de uma perna para a outra, devagar.
      lean = Math.sin(b.t * 0.62 + 0.5 * Math.sin(b.t * 0.23)) * still * free,
      // Quem golpeia está com a postura de caça, mesmo que ainda não caçasse.
      fury = Math.max(b.hunt, T.MathUtils.smoothstep(lift, 0, 1) * (1 - T.MathUtils.smoothstep(loose, 0.1, 1))),
      // O motor vibra parado, mais forte quando ele acorda.
      heave = (0.12 + 0.2 * b.hunt) * Math.sin(b.t * 43) * soft * free;
    for (const k of ["over", "hip", "shoulder", "dip"] as const) g[k] *= quiet;
    build.limp = 0.75 * (1 - b.hunt);
    // Ficou fora de cena: já aparece com a marreta no lugar.
    carry += ((b.kill ? 0 : b.hunt * (1 - daze)) - carry) * (Math.abs(b.t - last) > 1 ? 1 : 1 - Math.exp(-b.dt * 5));
    last = b.t;
    const turnAt = b.t / 3.1,
      since = (turnAt - Math.floor(turnAt)) * 3.1;
    stall = b.calm || b.kill || chance(Math.floor(turnAt)) < 0.45 ? 0 : Math.sin(since * 46) * Math.exp(-since * 6) * (1 - 0.6 * b.hunt);
    daze += ((b.stunned && !b.kill ? 1 : 0) - daze) * (1 - Math.exp(-b.dt * 6));
    grope += (b.hunt * T.MathUtils.smoothstep(b.near, 0.25, 0.75) - grope) * (1 - Math.exp(-b.dt * 5));
    const shake = daze * soft * (0.5 * Math.sin(b.t * 31) + 0.5 * Math.sin(b.t * 47)),
      hang = 1 - daze;
    body.position.set(
      0.085 * g.over * (1 - 0.5 * run) + 0.1 * lean + 0.012 * shake,
      g.y * soft - 0.03 * Math.abs(lean) + 0.008 * heave - 0.045 * fury + 0.02 * wind - 0.2 * snap - 0.44 * daze + 0.02 * kick,
      0.06 * fury - 0.1 * wind + 0.16 * snap - 0.1 * daze,
    );
    body.rotation.set(
      0.05 + 0.055 * going + 0.1 * run + 0.05 * fury + 0.025 * g.dip * soft - 0.13 * wind + 0.26 * snap + 0.24 * daze - 0.5 * jolt,
      (0.17 + 0.05 * run) * g.hip * soft + b.turn * 0.12 - 0.16 * wind + 0.12 * snap,
      // O quadril cai do lado da perna que está no ar.
      0.05 * g.over * soft - 0.07 * lean - b.turn * 0.1,
    );
    // Tronco: torce ao contrário do quadril, tomba para a perna de apoio e
    // despenca um pouco a cada pisada. O ombro partido, à esquerda, cai mais.
    chest.rotation.set(
      (0.03 + 0.05 * going + 0.1 * run + 0.07 * fury - 0.05 * g.dip * soft - 1.5 * jolt + 0.3 * daze - 0.035 * heave) * free - 0.36 * wind + 0.46 * snap - 0.09 * kick,
      ((0.3 + 0.1 * run) * g.shoulder * soft - 0.1 * g.hip + b.turn * 0.18 + 0.08 * Math.sin(b.t * 0.41) * still + 0.03 * stall) * free - 0.26 * wind + 0.2 * snap,
      (-0.17 * (1 - 0.35 * run) * g.over * soft + 0.045 + 0.13 * lean - b.turn * 0.08 + 0.02 * shake) * free - 0.06 * wind,
    );
    loin.rotation.set(chest.rotation.x * 0.3, chest.rotation.y * 0.3, chest.rotation.z * 0.35);
    // A cabeça vai na ponta do tronco, embora não seja filha dele.
    rig.head.position.copy(crane).applyEuler(chest.rotation).add(chest.position);
    // Na pancada o rosto sai do caminho dos braços: para o lado da garra e erguido,
    // sem tirar o olho da vítima.
    rig.head.position.x -= 0.11 * snap;
    rig.head.position.y += 0.15 * snap;
    rig.head.rotation.x += (2.1 * jolt + 0.05 * g.dip) * soft * free + 0.55 * daze - 0.45 * snap;
    rig.head.rotation.z += (0.09 * g.over * soft + 0.04 * shake + 0.09 * stall) * free + 0.2 * daze + 0.12 * snap;
    // Braço livre: pêndulo pesado, com o cotovelo chegando depois; de perto ele
    // se estica para agarrar.
    const swing = Math.cos(Math.PI * 2 * (gait.phase - 0.05)) * going * soft,
      late = Math.cos(Math.PI * 2 * (gait.phase - 0.17)) * going * soft,
      claw = grope * (0.86 + 0.14 * Math.sin(b.t * 3.1)) * hang;
    arms[0].rotation.set(
      T.MathUtils.lerp(0.06 + (0.42 + 0.2 * run) * swing - 0.1 * run - 0.1 * lean, -1.12 + 0.16 * swing, claw) + 0.1 * daze,
      T.MathUtils.lerp(0.1 * run, 0.24, claw),
      T.MathUtils.lerp(-0.1 - 0.1 * going - 0.12 * run - 0.05 * g.over + 0.7 * jolt, -0.2, claw),
    );
    elbows[0].rotation.set(T.MathUtils.lerp(-0.16 - 0.16 * going - 0.42 * run + (0.2 + 0.16 * run) * late, -0.42 + 0.14 * Math.sin(b.t * 2.3), claw), 0, 0);
    // Braço do martelo: esticado para trás pelo peso. No golpe quem manda é hew().
    arms[1].rotation.set(
      0.16 + 0.06 * going - 0.06 * run - 0.13 * swing * (1 - run * 0.5) + 0.15 * daze,
      -0.1 * going,
      0.1 + 0.06 * going,
    );
    elbows[1].rotation.set(-0.26 - 0.04 * going - 0.08 * b.hunt + 0.08 * late, 0, 0);
    if (carry > 0.001) {
      const { lerp } = T.MathUtils;
      arms[1].rotation.set(lerp(arms[1].rotation.x, -0.5 + 0.05 * swing, carry), lerp(arms[1].rotation.y, 0, carry), lerp(arms[1].rotation.z, 0.72 + 0.04 * g.over, carry));
      elbows[1].rotation.x = lerp(elbows[1].rotation.x, -1.6 + 0.06 * late, carry);
    }
    // O tranco volta pelo cabo quando a marreta bate.
    if (blow > 0.97 && struck <= 0.97) since0 = 0;
    struck = blow;
    since0 += b.dt;
    kick = Math.exp(-since0 * 8) * Math.sin(since0 * 27);
  }
  // ── Golpe de duas mãos ─────────────────────────────────────────────────
  // A marreta sobe por fora da cabeça, no braço forte, enquanto a garra se estica
  // para a vítima; na descida a garra fecha no cabo e a pancada sai com as duas.
  // Nenhum braço passa pela cabeça: ela é larga demais para o braço da garra.
  const idle = { lift: 0, blow: 0, loose: 0 },
    /** Alcance confortável dos ombros às mãos no fim do golpe. */
    ARMS = 1.05,
    /** Do ombro ao meio da mão que segura a marreta, e ao pulso da mão livre. */
    wielder: Limb = { joints: [f.bones[ARM[1]], fore], tip: wrist.clone().addScaledVector(wrist.clone().normalize(), REACH), bend: new T.Vector3() },
    helper: Limb = { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: claws.position.clone(), bend: new T.Vector3() },
    heft: Heft = { aim: new T.Vector3(), via: new T.Vector3(), k: 0, turn: 0, edge: 0 },
    ready: Heft = { aim: new T.Vector3(), via: new T.Vector3(), k: 0, turn: 0, edge: 0 },
    mark = new T.Vector3(),
    [hang, high, over, hit, hold, goal, top, sky, down, along, across, crook] = Array.from({ length: 12 }, () => new T.Vector3()),
    grasp = new T.Matrix4(),
    grip = new T.Quaternion(),
    /** Como o pulso da garra estava no quadro anterior. */
    wristWas = new T.Quaternion(),
    /**
     * Braço e antebraço estendidos à frente. Entre pendurado e acima da cabeça há
     * quase meia-volta: passando por aqui ele nunca escolhe o outro lado.
     */
    front = [-1.75, -0.6].map((x) => new T.Quaternion().setFromEuler(new T.Euler(x, 0, 0))),
    /** Para onde o cotovelo aponta agora, no espaço do peito. */
    elbow = ({ joints: [upper, lower] }: Limb) => chest.worldToLocal(crook.setFromMatrixPosition(lower.matrixWorld)).sub(upper.position).normalize(),
    /** Ponto e direção no espaço do peito, levados para o mundo. */
    spot = (out: T.Vector3, x: number, y: number, z: number) => chest.localToWorld(out.set(x, y, z)),
    way = (out: T.Vector3, x: number, y: number, z: number) => out.set(x, y, z).transformDirection(chest.matrixWorld),
    /** Curva de três pontos. */
    glide = (out: T.Vector3, a: T.Vector3, via: T.Vector3, z: T.Vector3, k: number) =>
      out.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(via, 2 * k * (1 - k)).addScaledVector(z, k * k);
  let kick = 0,
    /** Segundos desde a última pancada. */
    since0 = 9,
    struck = 0,
    /** Hora do último quadro, e o quanto os dedos da garra estão deitados. */
    last = 0,
    turned = -9,
    lying = 0;
  function hew(b: Beat) {
    const h = b.hew,
      resting = carry >= 0.001;
    if (resting) {
      // Erguida ao lado da cabeça, do lado da marreta, com a face para a frente.
      const { y } = b.root.rotation;
      ready.aim.set(0.34 * Math.cos(y) - 0.5 * Math.sin(y), 0.78, -0.34 * Math.sin(y) - 0.5 * Math.cos(y)).normalize();
      way(ready.via, 0.8, -0.2, -0.35);
      ready.k = ready.edge = T.MathUtils.smootherstep(carry, 0, 1);
      ready.turn = T.MathUtils.smoothstep(carry, 0.35, 0.75);
    }
    if (!h) return resting ? ready : undefined;
    const { smoothstep, smootherstep } = T.MathUtils,
      up = smootherstep(h.lift, 0, 1),
      back = 1 - smootherstep(h.loose, 0, 1),
      // Caçando, ela volta para o lado da cabeça; senão, para o chão atrás dele.
      home = carry > 0.5;
    heft.rest = resting ? ready : undefined;
    b.root.updateMatrixWorld(true);
    // A cabeça da marreta desce em pé: precisa de meia cabeça de folga do piso.
    mark.copy(h.mark);
    mark.y = Math.max(mark.y, b.floor + HALF + 0.02);
    // De onde a mão sairia se ele só estivesse arrastando.
    fore.localToWorld(hang.copy(wielder.tip));
    // E para onde o cotovelo já aponta: ele sai e volta daí, sem trocar de lado.
    elbow(wielder);
    spot(high, 0.62, 0.98, 0.02);
    way(top, 0.3, -0.28, -0.91);
    // O golpe acaba de braço esticado: se o alvo está perto, as mãos descem e o
    // cabo aponta para ele, em vez de recuarem para dentro do peito.
    // As mãos passam ao lado da cabeça, que é larga: nunca por dentro dela.
    spot(hit, 0.78 - 0.06 * h.both, 0.3, 0.12);
    along.copy(mark).sub(hit);
    const far = along.length();
    along.divideScalar(far);
    const fwd = Math.max(0.1, far > LENGTH + ARMS ? far - LENGTH : (ARMS ** 2 - LENGTH ** 2 + far ** 2) / (2 * far));
    across.set(0, -1, 0).addScaledVector(along, along.y).normalize();
    hit.addScaledVector(along, fwd).addScaledVector(across, Math.sqrt(Math.max(0, ARMS ** 2 - fwd ** 2)));
    down.copy(mark).sub(hit).normalize();
    hit.copy(mark).addScaledVector(down, -LENGTH);
    let reach = 0,
      set = 1;
    heft.late = h.loose > 0 && !home;
    if (h.loose > 0 && home) {
      // Arranca do piso e a devolve ao ombro pelo caminho por onde ela veio.
      glide(goal, hang, spot(over, 0.95, 0.25, 0.85), hit, back);
      heft.aim.copy(down);
      way(heft.via, 0.4, 0.5, 0.75);
      heft.k = back;
      heft.turn = Math.max(back, ready.turn);
      heft.edge = Math.max(back, ready.edge!);
      reach = back;
      set = back;
    } else if (h.loose > 0) {
      // Arranca do piso e puxa de volta, varrendo o chão pelo lado.
      glide(goal, hang, spot(over, 0.85, -0.1, 0.75), hit, back);
      heft.aim.copy(down);
      way(heft.via, 0.93, -0.35, 0.1);
      heft.k = back;
      heft.turn = 1 - smoothstep(h.loose, 0.25, 0.75);
      heft.edge = smoothstep(back, 0.45, 1);
      reach = T.MathUtils.lerp(-0.1, 1, back);
      set = back;
    } else if (h.blow > 0) {
      glide(goal, high, spot(over, 0.72, 0.8, 1.05), hit, h.blow ** 1.7);
      sky.set(Math.cos(b.root.rotation.y) * 0.5, 1, -Math.sin(b.root.rotation.y) * 0.5).normalize();
      arc(heft.aim, top, sky, down, h.blow ** 2.1);
      heft.via.copy(heft.aim);
      heft.k = heft.turn = heft.edge = 1;
      reach = h.blow ** 1.7;
    } else {
      glide(goal, hang, spot(over, 1, 0.5, 0.5), high, up);
      heft.aim.copy(top);
      way(heft.via, 0.75, T.MathUtils.lerp(-0.35, 0.6, carry), -0.55);
      // As mãos vão na frente; a cabeça de ferro demora a sair do lugar.
      heft.k = smootherstep(h.lift, 0.08, 1);
      heft.edge = Math.max(up, resting ? ready.edge! : 0);
      heft.turn = b.kill ? 1 : Math.max(smoothstep(h.lift, 0.3, 0.8), resting ? ready.turn : 0);
      set = up;
    }
    wielder.bend.set(1, 0.3 - 0.35 * reach, 0.4 * (1 - reach) - 0.15).normalize();
    wielder.bend.lerpVectors(crook, wielder.bend, smoothstep(set, 0, 0.7));
    // Alvo longe demais: o braço chega ao fim do curso aos poucos, sem o cotovelo
    // travar reto num estalo.
    along.copy(goal).sub(sky.setFromMatrixPosition(rig.arms[1].matrixWorld));
    const span = along.length(),
      whole = fore.position.length() + wielder.tip.length(),
      soft = 0.86 * whole,
      give = 0.12 * whole;
    if (span > soft) goal.copy(sky).addScaledVector(along, (soft + give * (1 - Math.exp((soft - span) / give))) / span);
    wielder.joints.forEach((j, i) => j.quaternion.slerp(front[i], smoothstep(set, 0, 0.6)));
    plant(wielder, goal, 1);
    return heft;
  }
  /** O quanto a garra deixa o que fazia: estica para a vítima e depois pega o cabo. */
  function poise(b: Beat) {
    const h = b.hew;
    if (!h) return 0;
    const { smoothstep } = T.MathUtils;
    return Math.max(h.both, smoothstep(h.lift, 0.05, 0.75) * (1 - smoothstep(h.loose, 0.05, 0.8)) * (1 - (b.kill?.pose.left.w ?? 0)));
  }
  /** Anda com a garra comprida riscando o piso atrás dele, à esquerda. */
  function trail(b: Beat) {
    const w = b.kill ? 0 : (1 - T.MathUtils.smoothstep(grope, 0.05, 0.5)) * (1 - daze) * (1 - T.MathUtils.smoothstep(poise(b), 0, 0.35));
    scratching = w * Math.min(1, b.drive * 1.3);
    if (w <= 0) return;
    const swing = Math.cos(Math.PI * 2 * (gait.phase - 0.05)) * gait.going,
      high = 0.37 + 0.012 * Math.sin(b.t * 27) * b.drive;
    b.root.updateWorldMatrix(true, true);
    b.root.getWorldQuaternion(rootQ);
    helper.bend.set(-0.7, 0.2, -1);
    goal.set(-0.94 + 0.03 * swing, 0, -0.02 - 0.24 * gait.going + 0.13 * swing);
    b.root.localToWorld(goal);
    goal.y = b.floor + high;
    plant(helper, goal, w);
    claws.parent!.getWorldQuaternion(held).invert();
    grip.copy(held).multiply(rootQ).multiply(held.setFromEuler(tilt.set(0.7 + 0.06 * gait.going, 0, -0.05)));
    claws.quaternion.slerp(grip, w);
    for (const { root, tip, n } of fingers) {
      f.bones[root].rotation.x = T.MathUtils.lerp(f.bones[root].rotation.x, 0.12 + 0.05 * Math.sin(b.t * 19 + n * 2) * b.drive, w);
      f.bones[tip].rotation.x = T.MathUtils.lerp(f.bones[tip].rotation.x, -0.2, w);
    }
  }
  /** O braço sobra: perto do piso os dedos deitam nele em vez de atravessar. */
  function spare(b: Beat) {
    claws.updateWorldMatrix(true, false);
    const room = (goal.setFromMatrixPosition(claws.matrixWorld).y - b.floor - 0.03) / 0.53;
    down.set(0, -1, 0).transformDirection(claws.matrixWorld);
    const need = room >= 1 ? 0 : Math.max(0, Math.acos(T.MathUtils.clamp(room, -0.2, 1)) - Math.acos(T.MathUtils.clamp(-down.y, -1, 1))),
      // Gira para o lado que sobe mais rápido: a palma ou as costas da garra. Já
      // deitada de um lado, fica nele.
      palm = lying ? lying > 0 : across.set(0, 0, -1).transformDirection(claws.matrixWorld).y >= 0;
    lying += ((palm ? need : -need) - lying) * (1 - Math.exp(-b.dt * 16));
    if (Math.abs(lying) < 0.02) lying = 0;
    else claws.rotateX(lying);
  }
  function settle(b: Beat) {
    trail(b);
    clasp(b);
    if (!b.kill) spare(b);
    // O pulso tem motor: entre uma pose e outra ele gira, não teleporta.
    if (Math.abs(b.t - turned) < 0.2) claws.quaternion.copy(wristWas.rotateTowards(claws.quaternion, (b.hew?.blow ? 26 : 13) * b.dt));
    wristWas.copy(claws.quaternion);
    turned = b.t;
  }
  /** A garra fecha na ponta do cabo, atrás da outra mão. */
  function clasp(b: Beat) {
    const both = b.hew?.both ?? 0,
      w = poise(b),
      open = w * (1 - both);
    if (w <= 0) return;
    const pole = f.bones[GRIP],
      [upper, lower] = helper.joints;
    pole.updateWorldMatrix(true, false);
    pole.localToWorld(hold.set(0, 0.255, 0));
    along.set(0, -1, 0).transformDirection(pole.matrixWorld);
    const { blow } = b.hew!;
    // O cotovelo cai para fora; no cabo, mais ainda: o antebraço passa por baixo do queixo.
    helper.bend.set(-1, -0.55 - 0.35 * both, -0.15 - 0.35 * both);
    upper.updateWorldMatrix(true, true);
    // Vai e volta do cabo pela frente do corpo, saindo de onde a mão já está.
    lower.localToWorld(hang.copy(helper.tip)).lerp(spot(over, -0.8, 0.1, 1), w);
    helper.bend.normalize().lerpVectors(elbow(helper), helper.bend, T.MathUtils.smoothstep(w, 0, 0.7));
    helper.joints.forEach((j, i) => j.quaternion.slerp(front[i], T.MathUtils.smoothstep(w, 0, 0.6)));
    upper.updateWorldMatrix(true, true);
    // Na volta desce mais, para os dedos abrirem longe do queixo.
    spot(over, -0.15, b.hew!.loose > 0 ? -0.8 : -0.35, 1.1);
    for (let i = 0; i < 3; i++) {
      // Dedos de lado para o cabo, na direção em que o antebraço chega.
      down.copy(hold).sub(sky.setFromMatrixPosition((i ? lower : upper).matrixWorld));
      down.addScaledVector(along, -down.dot(along)).normalize();
      across.crossVectors(along, down);
      top.copy(hold).addScaledVector(down, -0.925 * REACH).addScaledVector(across, -0.046);
      plant(helper, glide(goal, hang, over, top, both), 1);
    }
    grasp.makeBasis(along, down.negate(), across.negate());
    grip.setFromRotationMatrix(grasp);
    lower.getWorldQuaternion(held).invert();
    // Aberta, a palma vira para a vítima.
    claws.rotateX(-0.6 * open);
    // O pulso se vira para o cabo antes de a mão chegar nele.
    claws.quaternion.slerp(held.multiply(grip), Math.max(both, T.MathUtils.smoothstep(blow, 0.05, 0.8) * w));
    const { lerp } = T.MathUtils;
    for (const { root, tip } of fingers) {
      f.bones[root].rotation.x = lerp(lerp(f.bones[root].rotation.x, -0.2, open), 1.15, both);
      f.bones[tip].rotation.x = lerp(lerp(f.bones[tip].rotation.x, 0.5, open), 1.45, both);
    }
  }
  /** Pernas: cada pé vai para onde a marcha o cravou, e o joelho dobra o que falta. */
  function tread(b: Beat) {
    const { root } = b,
      squat = b.kill?.pose.planted ? b.kill.pose.face.w : 0;
    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(rootQ);
    sides.forEach((s, i) => {
      const foot = gait.feet[i],
        leg = legs[i],
        paw = f.bones[PAW[i]],
        // Atordoado, cai com um joelho no chão.
        kneel = i === 0 ? daze : 0;
      for (const j of leg.joints) j.quaternion.identity();
      ankle.set(
        T.MathUtils.lerp(foot.x, s * 0.4, squat) + s * 0.12 * (daze - kneel),
        foot.y + 0.145 * kneel - 1.52,
        T.MathUtils.lerp(foot.z, 0.1, squat) - 0.62 * kneel + 0.24 * (daze - kneel),
      );
      // Quanto mais a perna encolhe, mais o joelho abre para fora: a coxa passa ao
      // lado da barriga, e não por dentro dela.
      const hip = f.place(LEG[i]),
        long = Math.hypot(ankle.x - hip[0] - rig.body.position.x, ankle.y - hip[1] - rig.body.position.y, ankle.z - hip[2] - rig.body.position.z),
        fold = T.MathUtils.smoothstep(1.02 - long, 0, 0.36) * T.MathUtils.smoothstep(ankle.z + 0.25, 0, 0.35);
      leg.bend.set(s * (0.18 + 1.25 * fold + 1.5 * squat), 0.1, 1);
      plant(leg, root.localToWorld(ankle), 1);
      knee.copy(leg.joints[1].position).applyQuaternion(leg.joints[0].quaternion);
      legLean[i] = Math.atan2(-knee.z, -knee.y);
      paw.parent!.getWorldQuaternion(held).invert();
      paw.quaternion.copy(held.multiply(rootQ)).multiply(held.setFromEuler(tilt.set(foot.pitch + 0.95 * kneel, foot.yaw + s * 0.3 * squat, 0)));
      f.bones[TOE[i]].rotation.x = foot.toe - 0.8 * kneel;
    });
  }
  /** O que está pendurado e não cabe mais até o piso deita nele, para a frente. */
  function lie(bone: T.Object3D, long: number, floor: number, yaw: number) {
    bone.updateWorldMatrix(true, false);
    const y = knee.setFromMatrixPosition(bone.matrixWorld).y;
    if (y - floor > long) return;
    ankle.set(0, -long, 0).applyMatrix4(bone.matrixWorld).sub(knee);
    const lean = Math.atan2(ankle.x * Math.sin(yaw) + ankle.z * Math.cos(yaw), -ankle.y),
      need = Math.acos(T.MathUtils.clamp((y - floor) / long, -0.1, 1));
    if (need > lean) bone.rotation.x -= (need - lean) * T.MathUtils.smoothstep(need, 0, 0.3);
  }
  function flex(b: Beat) {
    const free = b.kill ? 0 : 1,
      still = b.calm ? 0.35 : 1;
    // O pescoço não sustenta a cabeça: ela tomba para a esquerda e volta aos trancos.
    if (free) rig.head.rotation.z += 0.25 + 0.04 * Math.sin(b.t * 0.53) * still;
    neck.rotation.set(rig.head.rotation.x * 0.3 * free, rig.head.rotation.y * 0.4 * free, rig.head.rotation.z * 0.3 * free);
    // Só a dobradiça da direita segura o queixo: o outro lado despenca.
    // Na pancada ele trava os dentes: o queixo sai da frente do braço da garra.
    const bite = b.hew ? T.MathUtils.smoothstep(b.hew.blow, 0.2, 0.75) * (1 - T.MathUtils.smoothstep(b.hew.loose, 0.6, 1)) : 0;
    rig.jaw.rotation.x *= 1 - bite;
    const gape = (b.kill?.pose.jaw ?? rig.jaw.rotation.x) * (b.kill ? 1 - bite : 1);
    rig.jaw.rotation.z = 0.07 - 0.17 * bite + 0.2 * gape + (free ? 0.8 * Math.max(0, -gait.jolt) + 0.02 * stall : 0);
    // O queixo também desliza para baixo no trilho: aberto, mostra o triturador.
    rig.jaw.position.y = jawY + 0.12 * bite - 0.13 * T.MathUtils.smoothstep(gape, 0.3, 0.95);
    // Triturador: quase parado na ronda, ligado de vez na caçada e na morte.
    mill.rotation.z -= b.dt * (b.kill ? 17 : (0.3 + 1.2 * b.alert + 10 * b.hunt + 6 * b.voice) * (1 - daze)) * (b.calm ? 0 : 1);
    // As coxas empurram as tiras do avental que estão na frente delas.
    for (const { a, id } of apron) {
      const i = Math.sin(a) > 0 ? 1 : 0,
        side = Math.min(1, Math.abs(Math.sin(a)) * 2.4),
        thigh = legLean[i] * side,
        ahead = Math.cos(a);
      if (ahead > 0.05) f.bones[id].rotation.x = Math.min(f.bones[id].rotation.x, thigh * 0.92);
      else if (ahead < -0.05) f.bones[id].rotation.x = Math.max(f.bones[id].rotation.x, thigh * 0.85);
      f.bones[id].rotation.z += Math.sin(a) * 0.3 * Math.max(0, -thigh);
    }
    // De joelhos os cabos chegam ao piso.
    if (!b.kill)
      for (const { a, b: end, fall, r, low } of ropes) {
        lie(f.bones[a], fall, b.floor + r, b.root.rotation.y);
        lie(f.bones[end], low + 0.07, b.floor + r, b.root.rotation.y);
      }
    const k = T.MathUtils.clamp(0.28 + 0.07 * Math.sin(b.t * 1.2) * still - 0.42 * b.hunt - 0.3 * b.wind + 0.75 * b.snap - (b.kill ? 0.35 : 0), -0.3, 1.1);
    for (const { root, tip, n } of fingers) {
      // Um dedo de cada vez, como quem testa os motores.
      const own = k + 0.1 * Math.sin(b.t * 2.6 + n * 1.3) * still * free;
      f.bones[root].rotation.x = 0.6 * own;
      f.bones[tip].rotation.x = 0.8 * own;
    }
    claws.rotation.set(0.12 - 0.3 * b.hunt + 0.05 * Math.sin(b.t * 1.4) * still, 0, 0);
  }
  /** Brilho de cada canal: o estado dele se lê de longe pelo ombro direito. */
  function glow(i: number, b: Beat) {
    const { t, alert, hunt, voice } = b,
      { lerp } = T.MathUtils,
      channel = i + 1;
    if (b.calm) return [0.9, 0.5, 0.7, 0.8, 0.5, 0.25, 0][i];
    // Atordoado: quase tudo apaga, e o que sobra falha.
    const power = 1 - 0.88 * daze * (chance(Math.floor(t * 13) + i) > 0.3 ? 1 : 0.4),
      beat = Math.max(0, Math.sin(b.air * 2)) ** 3;
    if (channel === EYE) return (0.95 + 0.4 * hunt + 0.35 * voice) * (chance(Math.floor(t * 11)) < 0.06 ? 0.3 : 1) * power;
    // Fraco na ronda, piscando na dúvida, inteiro na caçada.
    if (channel === RING) return lerp(lerp(0.26 + 0.05 * Math.sin(t * 2), Math.sin(t * 9) > 0 ? 1.3 : 0.08, alert), 1.7 + 0.12 * Math.sin(t * 37), hunt) * power;
    if (channel === CORE) return (0.55 + 0.55 * beat + 0.4 * hunt) * power;
    if (channel === LED || channel === NET) return (chance(Math.floor(t * (channel === LED ? 6 : 11)) + 40 * i) > 0.42 ? 1.1 : 0.1) * power;
    if (channel === MAW) return b.kill ? 2 : (0.14 + 0.25 * alert + 1.1 * hunt + 0.7 * voice) * power;
    const spit = chance(Math.floor(t * 17) + 9);
    return spit > 0.84 ? 9 * (spit - 0.7) : 0.01;
  }
  const from0 = f.place(FORE[0]),
    grabs = add(WRIST[0], [0, -0.2, -0.03]);
  return {
    carve,
    bones: f.bones,
    // Com a cabeça baixa o queixo fica por cima do barril: o óleo escorre nele.
    spit: { ...wet.spit, lap: { body: rig.body, at: new T.Vector3(0, -0.14, 0.02), size: new T.Vector3(0.56, 0.56, 0.42) } },
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: new T.Vector3(grabs[0] - from0[0], grabs[1] - from0[1], grabs[2] - from0[2]), bend: new T.Vector3(-1, -0.35, -0.3) },
      right: { joints: [f.bones[ARM[1]], fore], tip: wrist.clone().addScaledVector(wrist.clone().normalize(), REACH), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(-0.075, 0.275, 0.34),
    weapon: { grip: f.bones[GRIP], fist: f.bones[FIST], forearm: fore, wrist, arm: wrist.clone().normalize(), reach: REACH, length: LENGTH, clear: CLEAR, half: HALF },
    rooted: true,
    gait,
    walk,
    hew,
    tread,
    flex,
    settle,
    drag: () => scratching,
    glow,
  };
}
