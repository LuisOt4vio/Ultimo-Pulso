import { LUNGE } from "./haunts.ts";

// O bote, andar por andar. Cada um tem o seu jeito de chegar, as suas mãos e a
// sua hora de abrir a boca, tudo na contagem de `LUNGE`, a mesma dos gritos
// (screams.ts). Só conta: haunting.ts mede a câmera e apparition.ts põe no corpo.

type V3 = readonly [number, number, number];
/** Uma mão no quadro. */
export type Grasp = {
  /** 0 fora, no corpo; 1 no lugar. */
  on: number;
  /** Lado e altura em meias telas, e metros do rosto para a câmera. */
  at: V3;
  /** Para onde vão os dedos e para onde olha a palma, vistos pela câmera. */
  fingers: V3;
  palm: V3;
  /** 0 aberta, 1 fechada. */
  curl: number;
};
export type Blow = {
  /** Onde o rosto está, em meias telas. */
  x: number;
  y: number;
  /** Distância até a lente; 1 é encostado. */
  near: number;
  /** O corpo diante da câmera, em radianos. */
  roll: number;
  yaw: number;
  pitch: number;
  /** A cabeça, à parte do corpo: virada, aceno e tombo. */
  turn: number;
  nod: number;
  tilt: number;
  /** Boca: até 1 é de gente; daí a 2, não. */
  gape: number;
  grin: number;
  /** Testa para cima (1) ou fechada (-1). */
  brow: number;
  /** Tronco dobrado para a frente. */
  hunch: number;
  /** 0–1: tremor da câmera. */
  shake: number;
  /** 0–1: falha de sinal. */
  glitch: number;
  /** Mão direita dela (à esquerda da tela) e a esquerda. */
  hands: readonly [Grasp, Grasp];
};
const { cut, hit, gone } = LUNGE,
  clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  /** Quanto de `a` a `b` já passou. */
  part = (t: number, a: number, b: number) => clamp((t - a) / (b - a)),
  soft = (u: number) => u * u * (3 - 2 * u),
  /** Arranca devagar e chega com tudo. */
  rush = (u: number) => u * u,
  /** Chega de uma vez e assenta. */
  snap = (u: number) => 1 - (1 - u) ** 4,
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  /** Um tranco: sobe na hora e morre. */
  jolt = (t: number, at: number, fall = 9) =>
    t < at ? 0 : Math.exp(-(t - at) * fall),
  /** Tremor de músculo, não de máquina: dois ritmos que não casam. */
  quiver = (t: number, f: number) => Math.sin(t * f) * 0.6 + Math.sin(t * f * 1.73 + 1) * 0.4,
  hand = (on: number, at: V3, fingers: V3, palm: V3, curl: number): Grasp => ({
    on,
    at,
    fingers,
    palm,
    curl,
  });

const calmly: Blow = {
  x: 0,
  y: 0,
  near: 2.1,
  roll: 0,
  yaw: 0,
  pitch: 0,
  turn: 0,
  nod: 0,
  tilt: 0.06,
  gape: 0.35,
  grin: 0,
  brow: 0.4,
  hunch: 0.1,
  shake: 0,
  glitch: 0,
  hands: [
    hand(0, [-1, -1, 0], [0, 1, 0], [0, 0, 1], 0.3),
    hand(0, [1, -1, 0], [0, 1, 0], [0, 0, 1], 0.3),
  ],
};

const blows: ((t: number) => Omit<Blow, "near"> & { near?: number })[] = [
  // A menina: vem correndo por baixo, para com a cara na lente e sorri. Só
  // depois a boca cai, e as mãozinhas batem dos dois lados do vidro.
  (t) => {
    const come = rush(part(t, cut, hit)),
      fall = snap(part(t, 0.46, 0.56)),
      slap = snap(part(t, 0.4, 0.47)),
      slap2 = snap(part(t, 0.5, 0.57)),
      w = quiver(t, 71) * fall,
      claw = part(t, 0.58, 0.64) * (0.5 + 0.5 * Math.sin(t * 29)),
      // Gritando, a cabeça bate de um lado para o outro e avança aos trancos.
      thrash = Math.sin((t - 0.5) * 38) * fall * (0.45 + 0.55 * jolt(t, 0.56, 4));
    return {
      near:
        5 - 3.96 * come - 0.04 * part(t, hit, gone) - 0.1 * fall * Math.abs(Math.sin((t - 0.5) * 19)),
      x: mix(0.5, 0, come),
      y: mix(-0.9, -0.02, come),
      roll: mix(-0.3, 0.1, come) + 0.02 * w,
      yaw: 0.16 * (1 - come),
      pitch: mix(0.35, 0.05, come),
      turn: 0.24 * thrash + 0.03 * w,
      nod: mix(0.3, -0.16, fall) * come,
      // O pescoço tomba de uma vez, e continua tombando.
      tilt: mix(-0.1, 0.62, snap(part(t, hit, hit + 0.08))) - 0.5 * fall + 0.2 * thrash + 0.04 * w,
      gape: 0.05 + 1.95 * fall,
      grin: 1 - fall,
      brow: 1,
      hunch: 0.2,
      shake: 0.55 * jolt(t, hit) + jolt(t, 0.46, 3.2) * 0.9,
      glitch: 0,
      hands: [
        // As palmas escorregam no vidro, arranhando.
        hand(slap, [-0.5 - 0.02 * thrash, mix(-1, -0.2, slap) - 0.2 * part(t, 0.52, gone), 0.07], [-0.12 + 0.08 * thrash, 1, 0.12], [0, 0, 1], 0.06 + 0.34 * claw),
        hand(slap2, [0.52 - 0.02 * thrash, mix(-1, 0.08, slap2) - 0.26 * part(t, 0.6, gone), 0.07], [0.22 + 0.08 * thrash, 1, 0.1], [0, 0, 1], 0.06 + 0.34 * (slap2 - claw) * part(t, 0.6, 0.66)),
      ],
    };
  },
  // O Seco: cai de lado para dentro do quadro já gritando, com a cabeça batendo
  // de um ombro ao outro.
  (t) => {
    const come = rush(part(t, cut, hit - 0.02)),
      grab = snap(part(t, 0.17, 0.3)),
      grab2 = snap(part(t, 0.34, 0.44)),
      whip = Math.sin((t - hit) * 46) * jolt(t, hit, 3.4);
    return {
      x: mix(1.3, 0, come) + 0.05 * whip,
      y: mix(0.55, 0, come),
      roll: mix(-1.25, -0.16, come),
      yaw: -0.5 * (1 - come),
      pitch: 0.1,
      turn: 0.34 * whip,
      nod: -0.18,
      tilt: 0.2 + 0.5 * whip,
      gape: mix(0.5, 1.7, part(t, cut, hit)) + 0.3 * part(t, 0.4, gone),
      grin: 0,
      brow: -0.6,
      hunch: 0.5,
      shake: 1 - 0.55 * part(t, hit, gone),
      glitch: 0,
      hands: [
        hand(grab2, [-0.62, mix(-1.2, -0.2, grab2), 0.05], [0.35, 0.85, 0.35], [0.5, -0.1, 0.85], 0.45 + 0.15 * quiver(t, 31)),
        // A primeira chega por cima, dedos pendurados na beira da tela.
        hand(grab, [0.66, mix(1.5, 0.5, grab), 0.08], [-0.45, -0.6, 0.55], [-0.4, -0.3, 0.85], 0.4),
      ],
    };
  },
  // O Paciente: uma mão agarra a beira do quadro, e a cabeça ensacada entra
  // atrás dela, devagar demais, e encosta. O pano entra e sai da boca.
  (t) => {
    const grab = snap(part(t, cut - 0.01, 0.17)),
      come = soft(part(t, cut + 0.03, 0.42)),
      push = soft(part(t, 0.5, gone)),
      breath = 0.5 + 0.5 * Math.sin((t - 0.3) * 19);
    return {
      x: mix(-1.25, 0.02, come),
      y: mix(-0.1, 0.02, come),
      near: mix(1.55, 1.04, come) - 0.04 * push,
      roll: mix(0.55, 0.08, come),
      yaw: mix(0.6, 0, come),
      pitch: 0,
      turn: mix(-0.5, 0, come) + 0.03 * quiver(t, 53),
      nod: -0.1 + 0.14 * push,
      tilt: mix(0.7, 0.2, come) + 0.03 * quiver(t, 61),
      gape: 0.5 + 1.2 * breath * come,
      grin: 0,
      brow: 0,
      hunch: 0.3,
      shake: 0.35 * grab + 0.55 * jolt(t, 0.4, 2.2),
      glitch: 0,
      hands: [
        hand(grab, [-0.72, mix(0.35, 0.16, come), 0.05], [0.8, 0.45, 0.25], [0.1, -0.2, 1], 0.3),
        hand(snap(part(t, 0.46, 0.56)), [0.6, mix(-1, -0.42, snap(part(t, 0.46, 0.56))), 0.03], [-0.12, 1, 0.18], [-0.35, 0, 0.9], 0.18 + 0.08 * quiver(t, 37)),
      ],
    };
  },
  // O Doutor: está de costas. A cabeça vira em três estalos, um por grito, e a
  // cada um ele está mais perto.
  (t) => {
    const a = snap(part(t, cut, 0.15)),
      b = snap(part(t, 0.35, 0.42)),
      c = snap(part(t, 0.62, 0.68));
    return {
      x: 0.05 * (1 - c),
      y: 0.02,
      near: 2.9 - 0.55 * a - 0.6 * b - 0.6 * c - 0.15 * part(t, cut, 0.62),
      roll: 0,
      // O corpo só termina de virar depois da cabeça.
      yaw: mix(Math.PI, 2.5, b) - 1.9 * snap(part(t, 0.66, 0.8)),
      pitch: 0,
      turn: 2.7 - 0.9 * a - 1 * b - 0.8 * c + 0.035 * quiver(t, 83),
      nod: -0.04 - 0.1 * c,
      tilt: 0.28 * a - 0.5 * b + 0.34 * c + 0.03 * c * quiver(t, 57),
      gape: 0.1 * a + 0.5 * b + 1.35 * c,
      grin: 0.7 * b * (1 - c),
      brow: mix(0.3, 1, c),
      hunch: 0.05,
      shake: 0.5 * jolt(t, cut, 14) + 0.7 * jolt(t, 0.35, 14) + jolt(t, 0.62, 3),
      glitch: 0,
      hands: [
        hand(c, [-0.6, mix(-1.2, -0.12, c), 0.0], [0.1, 1, 0.2], [0.8, 0, 0.5], 0.25),
        hand(c, [0.6, mix(-1.2, -0.12, c), 0.0], [-0.1, 1, 0.2], [-0.8, 0, 0.5], 0.25),
      ],
    };
  },
  // O Seco no teto: despenca de cabeça para baixo, para na altura dos olhos e a
  // cabeça tomba no pescoço de uma vez.
  (t) => {
    const come = rush(part(t, cut, hit)),
      sink = Math.exp(-part(t, hit, gone) * 7) * Math.cos((t - hit) * 27),
      over = snap(part(t, 0.55, 0.68)),
      w = quiver(t, 67);
    return {
      x: 0.03 * Math.sin(t * 9),
      y: mix(1.7, 0, come) - 0.16 * (t > hit ? sink : 0),
      roll: Math.PI + 0.05 * Math.sin(t * 8),
      yaw: 0,
      pitch: 0,
      turn: 0.16 * Math.sin(t * 52) * over,
      nod: -0.1,
      tilt: Math.PI - 0.85 * over + 0.05 * w,
      gape: 0.12 + 0.1 * come + 1.6 * over,
      grin: 0.8 * (1 - over),
      brow: -1,
      hunch: 0.1,
      shake: 0.8 * jolt(t, hit, 7) + 0.9 * jolt(t, 0.55, 3),
      glitch: 0,
      hands: [
        hand(snap(part(t, 0.3, 0.42)), [0.64, mix(1.6, 0.3, snap(part(t, 0.3, 0.42))), 0.06], [-0.2, -0.95, 0.25], [-0.45, 0, 0.9], 0.35 + 0.1 * w),
        hand(snap(part(t, 0.36, 0.5)), [-0.64, mix(1.6, 0.12, snap(part(t, 0.36, 0.5))), 0.06], [0.2, -0.95, 0.25], [0.45, 0, 0.9], 0.35 - 0.1 * w),
      ],
    };
  },
  // O Paciente de novo, por baixo: as mãos sobem primeiro pela beira da tela e
  // puxam a cabeça para cima.
  (t) => {
    const climb = snap(part(t, cut, 0.2)),
      climb2 = snap(part(t, 0.16, 0.28)),
      come = soft(part(t, 0.15, 0.4)),
      end = rush(part(t, 0.4, 0.62)),
      w = quiver(t, 59);
    return {
      x: mix(0.35, 0, come),
      y: mix(-1.75, 0, come),
      near: mix(1.7, 1.3, come) - 0.3 * end,
      roll: mix(0.42, -0.06, come),
      yaw: -0.2 * (1 - come),
      pitch: mix(-0.5, 0, come),
      turn: 0.04 * w * end,
      nod: mix(-0.6, 0.05, come) - 0.12 * end,
      tilt: mix(-0.5, -0.24, come) + 0.42 * end + 0.05 * w * end,
      gape: 0.2 + 1.6 * end,
      grin: 0,
      brow: 0,
      hunch: 0.45 * (1 - 0.5 * end),
      shake: 0.3 * climb + 0.95 * jolt(t, 0.58, 2.6),
      glitch: 0,
      hands: [
        hand(climb, [-0.56, mix(-1.6, mix(-0.72, -0.34, come), climb), 0.03], [0.16, 1, 0.16], [0, -0.1, 1], 0.24 + 0.05 * w),
        hand(climb2, [0.58, mix(-1.6, mix(-0.8, -0.2, come), climb2), 0.03], [-0.16, 1, 0.16], [0, -0.1, 1], 0.24 - 0.05 * w),
      ],
    };
  },
  // A cópia da Kai: chega sem pressa nenhuma e para, com a cara dela mesma. Aí
  // o rosto quebra.
  (t) => {
    const come = soft(part(t, cut, hit)),
      crack = snap(part(t, 0.5, 0.55)),
      again = snap(part(t, 0.72, 0.76)),
      touch = soft(part(t, 0.26, 0.48));
    return {
      x: 0,
      y: 0.01,
      near: mix(1.7, 1.12, come) - 0.1 * crack,
      roll: 0,
      yaw: 0,
      pitch: 0,
      turn: 0.3 * crack * (1 - again) - 0.12 * again,
      nod: -0.06 * crack,
      // A cabeça pula de um lado para o outro sem passar pelo meio.
      tilt: 1.05 * crack * (1 - again) - 0.5 * again + 0.03 * crack * quiver(t, 83),
      gape: 1.25 * crack + 0.7 * again,
      // O sorriso cresce devagar, sem parar onde o de gente para.
      grin: (0.15 + 0.85 * soft(part(t, 0.2, 0.49))) * (1 - crack),
      brow: crack,
      hunch: 0.03,
      shake: jolt(t, 0.5, 5) + 0.7 * jolt(t, 0.72, 5),
      glitch: 0.42 * jolt(t, 0.5, 16) + 0.42 * jolt(t, 0.72, 16),
      hands: [
        // Encosta a ponta dos dedos no vidro, como num espelho.
        hand(touch, [-0.5, mix(-1.1, -0.1, touch), 0.1], [-0.05, 1, 0.08], [0, 0, 1], 0.06 + 0.5 * crack),
        hand(crack, [0.56, mix(-1, -0.3, crack), 0.05], [-0.1, 1, 0.25], [-0.4, 0, 0.9], 0.4),
      ],
    };
  },
];

/** O bote do andar no instante `t`, contado do corte de luz. */
export function blow(floor: number, t: number, calm: boolean): Blow {
  if (calm) return calmly;
  const now = blows[floor](t),
    come = rush(part(t, cut, hit));
  return {
    ...now,
    // Quem não diz outra coisa acelera até a lente e continua empurrando.
    near:
      (now.near ?? 5 - 3.96 * come - 0.04 * part(t, hit, gone)) -
      // E no fim, um último bote: o corte vem com a boca em cima da lente.
      0.24 * rush(part(t, gone - 0.13, gone)),
    shake: clamp(now.shake),
  };
}
