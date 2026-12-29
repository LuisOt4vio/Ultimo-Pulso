// O grito de cada susto. A gravação é uma só; cada um muda o tom dela, o caminho
// que o tom faz, o tremor e o trecho usado. Lógica pura (sem Web Audio).
import { CAPTURE } from "./capture.ts";
import { LUNGE } from "./haunts.ts";
import { beats } from "./maul.ts";

export type Cry = {
  /**
   * Cada vez que a gravação entra: [instante da cena, ponto dela em segundos]. No
   * ponto 0 ela traz a própria subida; nos outros já entra cheia.
   */
  shouts: readonly (readonly [at: number, from: number])[];
  /** O tom pela cena: [instante, semitons]. Entre dois pontos ele desliza. */
  tone: readonly (readonly [at: number, semitones: number])[];
  /** Tremor da voz: [vezes por segundo, semitons]. */
  shiver?: readonly [number, number];
  /** Segunda garganta: a mesma gravação, tantos semitons acima ou abaixo. */
  twin?: number;
  /** Acerta o volume: todos gritam igualmente alto. */
  gain: number;
};

const { cut } = CAPTURE;
/** O grito de cada morte, na contagem de `beats`. */
export const deathCries: readonly Cry[] = [
  // Sentinel: grosso; cede enquanto ele se debruça e sobe com a segunda marretada.
  {
    shouts: [[beats.sentinel.hit, 1.3]],
    tone: [[beats.sentinel.hit, -1], [1.2, -4], [beats.sentinel.again, -4], [cut, 2]],
    gain: 1,
  },
  // Interceptor: late. Um grito no bote e outro a cada mordida, mais alto.
  {
    shouts: [[beats.hound.hit, 0], [beats.hound.bites[0], 0.35], [beats.hound.bites[1], 0.35]],
    tone: [
      [beats.hound.hit, 7], [1.1, 1], [beats.hound.bites[0] - 0.01, 0],
      [beats.hound.bites[0], 7], [beats.hound.bites[1] - 0.01, 2],
      [beats.hound.bites[1], 9], [cut, 3],
    ],
    gain: 0.94,
  },
  // Warden: sirene de presídio, subindo e descendo.
  {
    shouts: [[beats.warden.hit, 0.4]],
    tone: [[beats.warden.hit, -3], [0.86, 4], [1.1, -3], [1.34, 4], [1.58, -3], [1.82, 4], [cut, -3]],
    gain: 0.94,
  },
  // Mímico: guincho fino e trêmulo; dispara quando arranca a máscara.
  {
    shouts: [[beats.mimic.hit, 0], [beats.mimic.rip, 0.35]],
    tone: [[beats.mimic.hit, 6], [beats.mimic.rip - 0.01, 5], [beats.mimic.rip, 9], [cut, 11]],
    shiver: [11, 0.7],
    gain: 0.92,
  },
  // Vigia: despenca do agudo ao grave, como quem é engolida pelo olho.
  {
    shouts: [[beats.watcher.hit, 0.5]],
    tone: [[beats.watcher.hit, 9], [beats.watcher.gulp, -3], [cut, -5]],
    gain: 0.94,
  },
  // Ceifador: sobe do fundo junto com ela, erguida pelo gancho.
  {
    shouts: [[beats.reaper.hook, 1.3]],
    tone: [[beats.reaper.hook, -5], [beats.reaper.gulp, 1], [cut, 7]],
    gain: 0.95,
  },
  // Arconte: duas gargantas que não combinam, a mais grave de todas embaixo.
  {
    shouts: [[beats.archon.open, 1.5]],
    tone: [[beats.archon.open, 5], [beats.archon.lunge, 2], [cut, 4]],
    twin: -9,
    gain: 1.03,
  },
];

const { cut: face, hit, gone } = LUNGE;
/** O grito de cada bote de corredor, na contagem de `LUNGE`. */
export const strikeCries: readonly Cry[] = [
  // A menina: o mais fino de todos.
  { shouts: [[face, 0]], tone: [[face, 6], [hit, 10], [gone, 11], [2, 7]], shiver: [13, 0.4], gain: 0.92 },
  // O casco: salta do grave ao agudo quando encosta e desaba.
  { shouts: [[face, 1.2]], tone: [[face, -7], [hit, 5], [gone, -5], [2, -7]], gain: 0.96 },
  // O encapuzado: um lamento que ondula.
  { shouts: [[face, 0.8]], tone: [[face, 0], [gone, -1], [2, -4]], shiver: [6, 1.8], gain: 1 },
  // O médico: três gritos em degraus, cada um mais agudo.
  {
    shouts: [[face, 0], [0.36, 0.35], [0.63, 0.35]],
    tone: [[face, -1], [0.35, -1], [0.36, 3], [0.62, 3], [0.63, 7], [gone, 7], [2, 2]],
    gain: 0.94,
  },
  // O casco no teto: cai em cima dela.
  { shouts: [[face, 0.5]], tone: [[face, 11], [gone, -2], [2, -6]], gain: 0.93 },
  // O encapuzado de lado: vem de baixo e não para de subir.
  { shouts: [[face, 0.9]], tone: [[face, -7], [gone, 5], [2, 0]], gain: 0.94 },
  // A cópia da Kai: duas vozes desencontradas.
  { shouts: [[face, 0.4]], tone: [[face, 4], [gone, 5], [2, 1]], twin: -5, gain: 0.98 },
];

/** Quando a gravação começa a tocar, para o grito estourar no instante marcado. */
export const entry = ([at, from]: readonly [number, number]) =>
  at - (from ? 0.012 : 0.06);

/** Tom do grito no instante `t` da cena, em semitons. */
export function toneAt({ tone, shiver }: Cry, t: number): number {
  let k = 0;
  while (k < tone.length && tone[k][0] <= t) k++;
  const a = tone[Math.max(0, k - 1)],
    b = tone[Math.min(k, tone.length - 1)],
    u = b[0] > a[0] ? Math.max(0, (t - a[0]) / (b[0] - a[0])) : 0;
  return (
    a[1] +
    (b[1] - a[1]) * u +
    (shiver ? shiver[1] * Math.sin(2 * Math.PI * shiver[0] * (t - tone[0][0])) : 0)
  );
}
