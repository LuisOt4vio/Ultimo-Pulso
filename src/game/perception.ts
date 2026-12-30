import type { Mood } from "./stalker.ts";

export const senses = Array.from({ length: 7 }, (_, k) => ({
  patrol: 3.05 + k * 0.22,
  search: 2.5 + k / 3,
  walk: 5 + k * 0.65,
  run: k === 2 ? 19 : 12 + k * 1.15,
  sight: k === 4 ? 29 : 14 + k * 1.4,
  dark: k === 4 ? 11 : 4.4 + k * 0.45,
  cone: k === 0 ? 0.89 : 0.68 - k * 0.04,
}));
/** Metros a que um ruído ou a luz ainda deixam ele desconfiado, sem certeza. */
export const HINT = { run: 1.5, walk: 1.55, beam: 15 };
export const mind = () => ({
  mood: "patrol" as Mood,
  /** Casas que ele ainda vai olhar, na ordem. */
  plan: [] as number[],
  /** Até quando fica parado escutando, e quantas vezes já virou a cabeça. */
  pause: 0,
  turns: 0,
  /** Até quando vasculha antes de desistir, e se já fingiu ir embora. */
  until: 0,
  feinted: false,
  /** Até quando a caçada continua sem ele ver nem ouvir. */
  grip: 0,
  /** Onde perdeu a presa e para onde ela ia. */
  lost: { cell: -1, vx: 0, vz: 0 },
  /** Segundos de caçada acumulados: passou da conta, ele larga e dá um respiro. */
  heat: 0,
  /** Engasgou de tanto correr: até aqui só percebe quem encostar nele. */
  dull: 0,
  /** 0–1: desconfiança. Cheia, ele vai olhar. */
  doubt: 0,
  /** Segundos encarando quem olha para ele, e quando pode espreitar de novo. */
  stare: 0,
  met: false,
  since: 0,
  stalkAt: 0,
  /** Ronda: o ponto de agora, os últimos, e quando ele soube de alguém. */
  goal: -1,
  recent: [] as number[],
  contact: 0,
  marked: 0,
  nextPing: 10,
  ping: 0,
  hit: false,
  px: 0,
  pz: 0,
  dashAt: 0,
  dashReady: 0,
});
export function detect(
  k: number,
  range: number,
  facing: number,
  clear: boolean,
  light: boolean,
  moving: boolean,
  running: boolean,
  quiet: boolean,
  alert: boolean,
) {
  const s = senses[k],
    boost = alert ? 1.18 : 1;
  const heard =
    moving &&
    !quiet &&
    range < (running ? s.run : s.walk) * boost * (clear ? 1 : 0.76);
  const seen =
    clear &&
    (range < 2.2 ||
      (facing > s.cone && range < (light ? s.sight : s.dark) * boost));
  return { heard, seen };
}
