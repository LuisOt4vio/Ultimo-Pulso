// Os sons do corpo dos Firewalls, calculados amostra por amostra: do que é feita
// a pisada de cada um, que motor gira no lugar do fôlego e o que o alto-falante e
// as lâminas fazem com a voz gravada. São todos máquinas; muda a oficina.
// Só números: quem toca é o AudioEngine.

type Rand = () => number;
type Hz = number | ((t: number) => number);
const tau = Math.PI * 2;

const hush = (n: number, rand: Rand) => {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  return out;
};
/** Passa-faixa com ganho 1 no centro; o centro pode andar com o tempo. */
function band(x: Float32Array, rate: number, hz: Hz, q: number) {
  const out = new Float32Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    a1 = 0,
    a2 = 0,
    b = 0;
  for (let i = 0; i < x.length; i++) {
    if (!i || (typeof hz !== "number" && i % 32 === 0)) {
      const w = (tau * (typeof hz === "number" ? hz : hz(i / rate))) / rate,
        alpha = Math.sin(w) / (2 * q);
      b = alpha / (1 + alpha);
      a1 = (-2 * Math.cos(w)) / (1 + alpha);
      a2 = (1 - alpha) / (1 + alpha);
    }
    const y = b * (x[i] - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = out[i] = y;
  }
  return out;
}
/** Passa-baixa suave, de duas voltas. */
function low(x: Float32Array, rate: number, hz: number) {
  const out = new Float32Array(x.length),
    k = 1 - Math.exp((-tau * hz) / rate);
  let a = 0,
    b = 0;
  for (let i = 0; i < x.length; i++) {
    a += (x[i] - a) * k;
    b += (a - b) * k;
    out[i] = b;
  }
  return out;
}
const add = (out: Float32Array, x: Float32Array, gain: (t: number) => number, rate: number) => {
  for (let i = 0; i < out.length; i++) out[i] += x[i] * gain(i / rate);
  return out;
};
const loudest = (x: Float32Array) => {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  return peak;
};
const power = (x: Float32Array) => {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / Math.max(1, x.length));
};
/** Satura de leve e deixa o pico em `peak`, com pontas sem estalo. */
function finish(x: Float32Array, rate: number, drive = 1.3, peak = 0.92) {
  const top = loudest(x) || 1,
    edge = Math.min(x.length >> 2, Math.round(rate * 0.012));
  for (let i = 0; i < x.length; i++)
    x[i] = (Math.tanh((x[i] / top) * drive) / Math.tanh(drive)) * peak * Math.min(1, (x.length - 1 - i) / edge);
  return x;
}
const bell = (t: number, from: number, to: number) =>
  t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from));
const after = (t: number, at: number, fade: number, attack = 0.0015) =>
  t < at ? 0 : (1 - Math.exp(-(t - at) / attack)) * Math.exp(-(t - at) / fade);

/** Tremor irregular de 0 a 1: o ferro prendendo e soltando, o motor falhando. */
export function flutter(rate: number, seconds: number, hz: number, rand: Rand = Math.random) {
  const out = low(hush(Math.round(rate * seconds), rand), rate, hz),
    spread = power(out) * 2.2 || 1;
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(1, 0.5 + out[i] / spread / 2));
  return out;
}

/** Chapa batida: parciais tortas, que morrem cada uma no seu tempo. */
function clang(out: Float32Array, rate: number, at: number, hz: number, fade: number, gain: number) {
  for (const [ratio, part] of [[1, 1], [1.47, 0.6], [2.09, 0.42], [2.83, 0.2]] as const)
    for (let i = Math.round(at * rate); i < out.length; i++) {
      const t = i / rate - at;
      if (t * ratio > fade * 9) break;
      out[i] += gain * part * Math.sin(tau * hz * ratio * t) * (1 - Math.exp(-t / 0.0008)) * Math.exp((-t * ratio) / fade);
    }
}

/** A pisada do Sentinel: sola de ferro, três garras, a carcaça chacoalhando e o pistão. */
export function stomp(rate: number, rand: Rand = Math.random) {
  const n = Math.round(rate * 0.86),
    out = new Float32Array(n),
    ball = 0.045 + 0.02 * rand(),
    deep = 38 + 5 * rand();
  // O peso: dois baques graves que caem de tom.
  for (const [at, gain] of [[0, 1], [ball, 0.6]] as const) {
    let turn = 0;
    for (let i = Math.round(at * rate); i < n; i++) {
      const t = i / rate - at;
      turn += (deep + 74 * Math.exp(-t / 0.024)) / rate;
      out[i] += gain * Math.sin(tau * turn) * (1 - Math.exp(-t / 0.0016)) * Math.exp(-t / 0.09);
    }
  }
  const raw = hush(n, rand);
  // Ferro contra chapa: contato seco, sem nada de mole.
  add(out, low(raw, rate, 380), (t) => 4.5 * (after(t, 0, 0.035) + 0.7 * after(t, ball, 0.035)), rate);
  add(out, band(raw, rate, 1250, 0.8), (t) => 2.2 * after(t, 0, 0.009) + 2.6 * after(t, ball, 0.011), rate);
  clang(out, rate, 0, 168 + 18 * rand(), 0.11, 0.3);
  clang(out, rate, ball, 262 + 40 * rand(), 0.07, 0.24);
  // As três garras chegam uma depois da outra.
  for (let i = 0; i < 3; i++) clang(out, rate, ball + 0.012 + 0.017 * i + 0.006 * rand(), 820 + 420 * rand(), 0.018, 0.1);
  // Porta, corrente e parafusos soltos chacoalham atrasados.
  for (let i = 0; i < 5; i++) clang(out, rate, 0.09 + 0.055 * i + 0.04 * rand(), 540 + 900 * rand(), 0.026, 0.055 * (1 - i / 7));
  // O pistão solta o ar.
  const hiss = 0.24 + 0.05 * rand();
  add(out, band(raw, rate, (t) => 1900 - 1500 * Math.max(0, t - hiss), 1.1), (t) => 0.5 * bell(t, hiss, hiss + 0.24), rate);
  return finish(out, rate, 2.4);
}

/** O que gira dentro de cada um. */
export type Motor = {
  /** Voltas por segundo: em marcha lenta e no máximo. */
  spin: readonly [number, number];
  /** Zumbidos do rotor: múltiplo do giro e força. */
  whine: readonly (readonly [number, number])[];
  /** Onde o bloco e a carcaça ressoam. */
  block: number;
  shell: number;
  /** Dentes mastigando em falso: altura e força. */
  teeth: readonly [number, number];
  /** Ar passando: altura e força. */
  air: readonly [number, number];
  /** Acelerações dentro de um ciclo (0: uma só). */
  revs?: number;
  /** Catraca ou relógio: batidas por segundo, altura e força. */
  ticks?: readonly [number, number, number];
  /** Tubo de órgão gemendo junto: altura e força. */
  pipe?: readonly [number, number];
};
export const motors: readonly Motor[] = [
  // Sentinel: motor pesado, com o triturador rodando em falso.
  { spin: [31, 55], whine: [[7, 0.16], [13.03, 0.09]], block: 210, shell: 620, teeth: [1150, 0.75], air: [460, 0.3] },
  // Interceptor: dois tempos pequeno e nervoso, três aceleradas por vez.
  { spin: [58, 112], whine: [[3, 0.14], [5.02, 0.08]], block: 340, shell: 880, teeth: [1500, 0.35], air: [700, 0.4], revs: 3 },
  // Warden: o guincho recolhendo a corrente, dente por dente.
  { spin: [15, 24], whine: [[17, 0.22], [23.1, 0.1]], block: 260, shell: 740, teeth: [980, 0.3], air: [900, 0.3], ticks: [9, 1180, 0.42] },
  // Mímico: gravador velho; a fita passa e o carretel estala.
  { spin: [9, 13], whine: [[29, 0.2], [47.3, 0.07]], block: 420, shell: 1250, teeth: [1700, 0.22], air: [2100, 0.75], ticks: [3.4, 1650, 0.2] },
  // Vigia: uma ventoinha enorme e o triturador lento atrás da pupila.
  { spin: [12, 21], whine: [[5, 0.26], [19.1, 0.12]], block: 120, shell: 430, teeth: [620, 0.85], air: [310, 0.8] },
  // Ceifador: a serra subindo de giro por cima da caldeira.
  { spin: [44, 96], whine: [[8, 0.34], [16.05, 0.16]], block: 170, shell: 1050, teeth: [1450, 0.4], air: [240, 0.6] },
  // Arconte: relógio, fole e um tubo de órgão que nunca fecha direito.
  { spin: [6, 9], whine: [[11, 0.1]], block: 95, shell: 380, teeth: [540, 0.35], air: [520, 0.5], ticks: [2.6, 760, 0.5], pipe: [58, 0.95] },
];
/**
 * O fôlego de cada um é o motor: gira e sobe de tom ao puxar, cai e engasga ao
 * soltar, com o que ele tiver de dentes mastigando em falso por cima.
 */
export function engine(rate: number, way: "in" | "out", rand: Rand = Math.random, own: Motor = motors[0]) {
  const pull = way === "in",
    seconds = pull ? 1.35 : 1.7,
    n = Math.round(rate * seconds),
    raw = hush(n, rand),
    out = new Float32Array(n),
    { spin: [idle, full], revs = 0, ticks, pipe } = own,
    each = seconds / (revs + 0.6),
    shape = revs
      ? // Curto e repetido, cada um mais fraco que o anterior.
        (t: number) => {
          const i = Math.floor(t / each);
          return i < revs ? bell(t - i * each, 0, each * 0.8) * (1 - 0.18 * i) : 0;
        }
      : pull
        ? (t: number) => Math.min(1, t / 0.75) ** 1.4 * Math.min(1, (seconds - t) / 0.14)
        : (t: number) => Math.min(1, t / 0.08) * Math.max(0, 1 - t / seconds) ** 1.25,
    // Voltas por segundo: acelera ou perde o giro.
    spin = (t: number) => {
      if (revs) return idle + (full - idle) * shape(t) * (pull ? 1 : 0.7);
      return pull ? idle + (full - idle) * Math.min(1, t / 1.1) ** 1.6 : full * 0.945 - (full * 0.945 - idle * 0.74) * Math.min(1, t / 1.5);
    },
    miss = flutter(rate, seconds, 11, rand),
    teeth = new Float32Array(n);
  let turn = rand(),
    jaw = rand();
  for (let i = 0; i < n; i++) {
    const t = i / rate,
      rev = spin(t) * (0.96 + 0.08 * miss[i]);
    turn += rev / rate;
    jaw += (rev * 0.43) / rate;
    // Dois tempos do motor e o chiado do rotor, que dá a altura.
    const beat = turn % 1,
      kick = Math.exp(-beat * 5) - 0.18;
    let sound = 0.9 * kick * (miss[i] < 0.2 ? 0.25 : 1);
    for (const [ratio, gain] of own.whine) sound += gain * Math.sin(tau * turn * ratio);
    out[i] = sound;
    teeth[i] = Math.exp(-(jaw % 1) * 9);
  }
  const block = band(out, rate, own.block, 0.9),
    shell = band(out, rate, own.shell, 1.6),
    grind = band(raw, rate, own.teeth[0], 1.4),
    air = band(raw, rate, own.air[0], 0.8);
  for (let i = 0; i < n; i++) out[i] = (0.35 * out[i] + 1.5 * block[i] + 0.9 * shell[i] + own.teeth[1] * grind[i] * teeth[i] + own.air[1] * air[i] * (0.4 + 0.6 * miss[i])) * shape(i / rate);
  if (pipe) {
    // Dois tubos quase afinados, batendo um contra o outro.
    const [hz, gain] = pipe;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let moan = 0;
      for (const [part, loud] of [[1, 0.6], [2, 0.42], [3, 0.3], [5, 0.12]] as const) moan += loud * (Math.sin(tau * hz * part * t) + 0.8 * Math.sin(tau * hz * 1.013 * part * t));
      out[i] += 0.32 * gain * moan * shape(t) * (0.7 + 0.3 * miss[i]);
    }
  }
  if (ticks) {
    // Tique e taque: as duas batidas da âncora nunca têm a mesma altura.
    const [often, hz, gain] = ticks;
    for (let i = 0, at = 0.06; at < seconds - 0.06; i++, at += (0.97 + 0.06 * rand()) / often) clang(out, rate, at, hz * (i % 2 ? 0.8 : 1), 0.014, gain * (0.35 + 0.65 * shape(at)));
  }
  // Parafuso solto batendo na carcaça.
  for (let i = 0; i < 3; i++) {
    const at = (0.15 + 0.7 * rand()) * seconds;
    clang(out, rate, at, 760 + 700 * rand(), 0.02, 0.22 * shape(at));
  }
  return finish(out, rate, 1.2);
}

/** Do que é feita uma pisada. Tempos em segundos, alturas em Hz. */
export type Tread = {
  seconds: number;
  /** Baques: quando, altura, quanto cai de tom, duração e força. */
  thud: readonly (readonly [number, number, number, number, number])[];
  /** Contato (ruído): quando, altura, largura, duração e força. */
  touch: readonly (readonly [number, number, number, number, number])[];
  /** Coisa dura batendo: quando, altura, duração e força. */
  knock: readonly (readonly [number, number, number, number])[];
  /** O quanto a chapa do piso responde. */
  plate: number;
  /** O pistão soltando o ar ou o pano varrendo: de, até, altura e força. */
  drag?: readonly [number, number, number, number];
};
/** A partir do Interceptor: o Sentinel tem a pisada dele em `stomp`. */
export const treads: readonly Tread[] = [
  // Interceptor: pata leve de ferro, quatro garras e o amortecedor.
  {
    seconds: 0.32,
    thud: [[0, 88, 66, 0.036, 0.8]],
    touch: [[0, 420, 0.7, 0.022, 3], [0, 1100, 0.8, 0.01, 2.6]],
    knock: [[0, 455, 0.024, 0.34], [0.006, 1320, 0.013, 0.24], [0.015, 1610, 0.011, 0.2], [0.023, 1240, 0.013, 0.18], [0.034, 1730, 0.01, 0.13]],
    plate: 0.14,
    drag: [0.09, 0.19, 1500, 0.2],
  },
  // Warden: perna fina de ferro, e o grilhão que chega depois dela.
  {
    seconds: 0.72,
    thud: [[0, 45, 60, 0.075, 1], [0.07, 52, 42, 0.05, 0.45]],
    touch: [[0, 420, 0.7, 0.03, 3.6], [0.07, 900, 0.8, 0.014, 2.6]],
    knock: [[0, 236, 0.06, 0.3], [0.07, 388, 0.045, 0.22], [0.1, 940, 0.035, 0.12], [0.16, 1230, 0.03, 0.1], [0.23, 870, 0.035, 0.09], [0.31, 1120, 0.028, 0.06], [0.38, 990, 0.03, 0.04]],
    plate: 0.15,
  },
  // Mímico: pé oco de manequim e as lâminas da tesoura batendo de leve.
  {
    seconds: 0.38,
    thud: [[0, 78, 46, 0.034, 0.65]],
    touch: [[0, 620, 0.7, 0.016, 2.8], [0.055, 1200, 0.8, 0.009, 2]],
    knock: [[0, 345, 0.02, 0.5], [0.055, 470, 0.016, 0.34], [0.1, 1480, 0.028, 0.08], [0.125, 1690, 0.024, 0.06]],
    plate: 0.07,
    drag: [0.15, 0.27, 900, 0.14],
  },
  // Vigia: mão de guindaste, a palma e depois dedo por dedo.
  {
    seconds: 0.66,
    thud: [[0, 47, 66, 0.08, 1]],
    touch: [[0, 340, 0.7, 0.034, 4.4], [0.004, 900, 0.8, 0.014, 3]],
    knock: [[0, 198, 0.07, 0.34], [0.024, 720, 0.024, 0.2], [0.041, 860, 0.022, 0.18], [0.057, 780, 0.022, 0.16], [0.076, 940, 0.02, 0.13]],
    plate: 0.18,
    drag: [0.22, 0.42, 1250, 0.3],
  },
  // Ceifador: ponta de lâmina fincando na grade, com o aço cantando.
  {
    seconds: 0.36,
    thud: [[0, 118, 95, 0.02, 0.4]],
    touch: [[0, 1500, 0.8, 0.007, 3], [0.016, 720, 0.8, 0.018, 1]],
    knock: [[0, 705, 0.036, 0.6], [0.001, 1160, 0.03, 0.42], [0.017, 505, 0.036, 0.28], [0.045, 1390, 0.022, 0.12]],
    plate: 0.2,
  },
  // Arconte: bota de latão, placa contra placa, chaves e o manto varrendo.
  {
    seconds: 0.98,
    thud: [[0, 37, 58, 0.13, 1], [0.065, 41, 40, 0.1, 0.6]],
    touch: [[0, 260, 0.7, 0.05, 3.6], [0.06, 700, 0.8, 0.02, 1.6]],
    knock: [[0, 182, 0.09, 0.26], [0.03, 305, 0.07, 0.22], [0.08, 462, 0.055, 0.16], [0.15, 1080, 0.045, 0.07], [0.21, 1310, 0.04, 0.055], [0.28, 960, 0.045, 0.05], [0.37, 1200, 0.035, 0.035]],
    plate: 0.17,
    drag: [0.2, 0.66, 620, 0.3],
  },
];
/** Uma pisada pela receita, sempre um pouco diferente da anterior. */
export function tread(rate: number, own: Tread, rand: Rand = Math.random) {
  const n = Math.round(rate * own.seconds),
    out = new Float32Array(n),
    raw = hush(n, rand),
    vary = (by: number) => 1 + (rand() - 0.5) * by,
    size = vary(0.12);
  for (const [at, hz, fall, fade, gain] of own.thud) {
    let turn = 0;
    for (let i = Math.round(at * rate); i < n; i++) {
      const t = i / rate - at;
      turn += (hz * size + fall * Math.exp(-t / 0.022)) / rate;
      out[i] += gain * Math.sin(tau * turn) * (1 - Math.exp(-t / 0.0018)) * Math.exp(-t / fade);
    }
  }
  for (const [at, hz, q, fade, gain] of own.touch) {
    const from = at * vary(0.5),
      loud = gain * vary(0.4);
    add(out, band(raw, rate, hz * vary(0.24), q), (t) => loud * after(t, from, fade), rate);
  }
  for (const [at, hz, fade, gain] of own.knock) {
    const from = at * vary(0.4),
      tune = hz * vary(0.16),
      loud = gain * vary(0.6);
    // Ferro batido não é afinado: parciais tortas, que morrem antes.
    for (const [ratio, part] of [[1, 1], [1.53, 0.55], [2.21, 0.28]] as const)
      for (let i = Math.round(from * rate); i < n; i++) {
        const t = i / rate - from;
        out[i] += loud * part * Math.sin(tau * tune * ratio * t) * Math.exp((-t * ratio) / fade);
      }
  }
  for (const [hz, fade, gain] of [[151, 0.075, 1], [237, 0.05, 0.7], [402, 0.034, 0.5]] as const)
    for (let i = 0; i < n; i++) out[i] += own.plate * gain * Math.sin((tau * hz * i) / rate) * Math.exp(-i / rate / fade);
  if (own.drag) {
    const [from, to, hz, gain] = own.drag,
      grip = flutter(rate, own.seconds, 30, rand);
    add(out, band(raw, rate, hz, 0.9), (t) => gain * bell(t, from, to) * (0.35 + 0.65 * grip[Math.min(n - 1, Math.round(t * rate))]), rate);
  }
  return finish(out, rate, 2);
}

/** O pé manco e a garra de ferro raspando no piso entre uma pisada e outra. */
export function scuff(rate: number, rand: Rand = Math.random) {
  const seconds = 0.46,
    raw = hush(Math.round(rate * seconds), rand),
    grip = flutter(rate, seconds, 34, rand),
    out = new Float32Array(raw.length),
    path = (t: number) => bell(t, 0, seconds) ** 0.8;
  add(out, band(raw, rate, (t) => 420 + 260 * t, 0.8), path, rate);
  add(out, band(raw, rate, 1450, 0.8), (t) => 0.4 * path(t), rate);
  add(out, low(raw, rate, 170), (t) => 1.2 * path(t), rate);
  // Ferro range: um guincho curto e desafinado que escorrega.
  add(out, band(raw, rate, (t) => 690 + 240 * Math.sin(t * 9), 9), (t) => 1.7 * path(t), rate);
  for (let i = 0; i < out.length; i++) out[i] *= 0.25 + 0.75 * grip[i];
  return finish(out, rate, 1.2);
}

/** Marreta no chão, em círculo sem emenda: prende, solta e bate nas juntas. */
export function scrape(rate: number, seconds = 3.2, rand: Rand = Math.random) {
  const n = Math.round(rate * seconds),
    seam = Math.round(rate * 0.25),
    all = n + seam,
    raw = hush(all, rand),
    grains = new Float32Array(all),
    out = new Float32Array(all);
  for (let at = 0; at < all; ) {
    const size = 0.25 + 0.75 * rand() ** 2,
      fade = rate * (0.008 + 0.026 * rand());
    for (let i = Math.round(at); i < Math.min(all, at + fade * 5); i++)
      grains[i] += raw[i] * size * Math.exp(-(i - at) / fade);
    at += rate * (0.011 + 0.05 * rand());
  }
  const rub = flutter(rate, all / rate, 5, rand);
  for (const [hz, q, gain] of [[285, 3.2, 1], [610, 4.2, 0.85], [1120, 4, 0.42]] as const)
    add(out, band(grains, rate, hz, q), () => gain, rate);
  add(out, low(raw, rate, 190), () => 0.4, rate);
  for (let i = 0; i < all; i++) out[i] *= 0.35 + 0.65 * rub[i];
  const top = loudest(out);
  // Juntas do piso: pancada curta de ferro maciço.
  for (let at = 0.3; at < seconds - 0.1; at += 0.55 + 0.6 * rand())
    for (const [hz, fade, gain] of [[176, 0.05, 0.5], [418, 0.045, 0.34], [907, 0.03, 0.16]] as const)
      for (let i = Math.round(at * rate); i < all; i++) {
        const t = i / rate - at;
        if (t > fade * 7) break;
        out[i] += gain * top * Math.sin(tau * hz * t) * Math.exp(-t / fade);
      }
  // O fim se funde no começo.
  const loop = out.slice(0, n);
  for (let i = 0; i < seam; i++) {
    const k = Math.sqrt(i / seam);
    loop[i] = loop[i] * k + out[n + i] * Math.sqrt(1 - i / seam);
  }
  const peak = loudest(loop) || 1;
  for (let i = 0; i < n; i++) loop[i] *= 0.9 / peak;
  return loop;
}

/** O que a garganta de cada um faz com a voz gravada. */
export type Throat = {
  /** Cone rasgado tremendo: quantos por segundo e o quanto fecha (0–1). */
  gargle: readonly [number, number];
  /** Tubo e corneta: altura e força. */
  throat: readonly [number, number];
  mouth: readonly [number, number];
  /** Ar sujo que acompanha a voz. */
  air?: number;
  /** Uma segunda voz por baixo: atraso, velocidade e força. */
  twin?: readonly [number, number, number];
  /** Fita gasta: o quanto o tom balança. */
  tape?: number;
  /** Triturador ligado no meio da voz: cortes por segundo e o quanto fecha. */
  grind?: readonly [number, number];
};
export const throats: readonly Throat[] = [
  // Sentinel: alto-falante rasgado, com as lâminas picotando cada palavra.
  { gargle: [34, 0.34], throat: [520, 1], mouth: [1480, 0.8], grind: [58, 0.62], twin: [0.018, 0.94, 0.4] },
  // Interceptor: rosnado de escapamento, cortado na rotação do motor.
  { gargle: [33, 0.4], throat: [560, 1], mouth: [1350, 0.8], grind: [84, 0.5], twin: [0.012, 0.7, 0.4] },
  // Warden: megafone de presídio, estourado e com microfonia de lata.
  { gargle: [22, 0.34], throat: [840, 1.3], mouth: [1750, 1], air: 0.25, twin: [0.03, 1.02, 0.35] },
  // Mímico: voz de fita, saindo por uma corneta, com outra pessoa por baixo.
  { gargle: [27, 0.3], throat: [780, 1.2], mouth: [1700, 0.7], tape: 1, twin: [0.05, 0.84, 0.4] },
  // Vigia: oco e grande, moído devagar pelo triturador.
  { gargle: [8, 0.5], throat: [290, 1.2], mouth: [720, 0.8], grind: [17, 0.6] },
  // Ceifador: gemido por dentro da caldeira, com a serra em cima.
  { gargle: [13, 0.45], throat: [380, 1.1], mouth: [1050, 0.8], grind: [122, 0.42], twin: [0.09, 1.12, 0.3], air: 0.3 },
  // Arconte: tubo de órgão: mais ar do que voz, e a mesma voz uma quarta abaixo.
  { gargle: [11, 0.3], throat: [330, 1.2], mouth: [940, 0.5], air: 0.8, twin: [0.22, 0.75, 0.55] },
];
/** Lê a gravação em outra velocidade, sem parar nas amostras. */
function reel(x: Float32Array, speed: (i: number) => number, late = 0) {
  const out = new Float32Array(x.length);
  for (let i = late, at = 0; i < x.length && at < x.length - 1; i++, at += speed(i)) {
    const j = Math.floor(at);
    out[i] = x[j] + (x[j + 1] - x[j]) * (at - j);
  }
  return out;
}

/** Passa a voz gravada pela garganta de cada um: tira o ronco, fecha num alto-falante e passa pelo que gira lá dentro. */
export function drown(voice: Float32Array, rate: number, rand: Rand = Math.random, own: Throat = throats[0]) {
  const { gargle: [shake, shut], tape = 0, twin, air = 0, grind } = own,
    from = voice;
  if (tape) voice = reel(voice, (i) => 1 + tape * (0.011 * Math.sin((tau * 5.1 * i) / rate) + 0.022 * Math.sin((tau * 0.9 * i) / rate)));
  if (twin) {
    const [late, speed, gain] = twin,
      other = band(reel(voice, () => speed, Math.round(late * rate)), rate, 520, 0.7);
    voice = voice.map((v, i) => v + gain * 1.6 * other[i]);
  }
  const n = voice.length,
    seconds = n / rate,
    rumble = low(voice, rate, 120),
    gargle = flutter(rate, seconds, shake, rand),
    out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (voice[i] - 0.8 * rumble[i]) * (1 - shut + shut * gargle[i]);
  if (grind) {
    const [cuts, deep] = grind,
      slip = flutter(rate, seconds, 6, rand);
    for (let i = 0, turn = 0; i < n; i++) {
      turn += (cuts * (0.86 + 0.28 * slip[i])) / rate;
      out[i] *= 1 - deep * Math.min(1, (turn % 1) * 2.4);
    }
  }
  const throat = band(out, rate, own.throat[0], 1.4),
    mouth = band(out, rate, own.mouth[0], 1.6);
  for (let i = 0; i < n; i++) out[i] += own.throat[1] * throat[i] + own.mouth[1] * mouth[i];
  if (air) {
    // O ar sujo segue a força da voz: sem voz, sem chiado.
    const force = low(out.map(Math.abs), rate, 9),
      wind = band(hush(n, rand), rate, own.mouth[0] * 1.2, 0.8);
    for (let i = 0; i < n; i++) out[i] += air * 2.4 * force[i] * wind[i];
  }
  // Mesma força da gravação, sem estourar.
  const level = Math.min(power(from) / (power(out) || 1), 0.95 / (loudest(out) || 1));
  for (let i = 0; i < n; i++) out[i] *= level * Math.min(1, i / 90, (n - 1 - i) / 90);
  return out;
}

export type Order = {
  rate: number;
  /** De qual Firewall. */
  k: number;
  /** Trechos da voz gravada: índice, amostras e amostras por segundo. */
  voices: [id: number, data: Float32Array, rate: number][];
};
export type Cooked = {
  body: Record<"stomp" | "scuff" | "in" | "out" | "scrape", Float32Array[]>;
  voices: Order["voices"];
};
/** Tudo de um Firewall de uma vez, com variações para nada se repetir. */
export function cook({ rate, k, voices }: Order): Cooked {
  const some = (n: number, make: () => Float32Array) => Array.from({ length: n }, make);
  return {
    body: {
      stomp: some(6, () => (k ? tread(rate, treads[k - 1]) : stomp(rate))),
      // Só o Sentinel é manco.
      scuff: some(k ? 0 : 3, () => scuff(rate)),
      in: some(3, () => engine(rate, "in", Math.random, motors[k])),
      out: some(4, () => engine(rate, "out", Math.random, motors[k])),
      scrape: some(1, () => scrape(rate)),
    },
    voices: voices.map(([id, data, hz]) => [id, drown(data, hz, Math.random, throats[k]), hz]),
  };
}
