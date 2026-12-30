import { at, cell, cells, center, clueSite, distance, N, neighbors, open, passages, records, seals, signSites, start } from "./maze.ts";
import { mixSeed, seeded } from "./variation.ts";

// O medo sem inimigo: passos sem dono, vultos que somem, silêncio, luzes que se
// apagam até ela e câmeras que a seguem. Sem DOM nem Three: só o quando e o onde.
export const OMENS = ["steps", "shade", "hush", "blackout", "stare"] as const;
export type Omen = (typeof OMENS)[number];
/** O que só algumas partidas veem, e no máximo uma vez em cada uma. */
export const RARES = ["crowd", "visit", "verdict", "knock"] as const;
export type Rare = (typeof RARES)[number];
/** Chance por andar: perto de quatro em cada dez partidas inteiras têm uma. */
export const RARE_CHANCE = 0.075;

type Dice = () => number;
const range = (rng: Dice, a: number, b: number) => a + (b - a) * rng();
export const nextOmen = (floor: number, first: boolean, rng: Dice = Math.random) =>
  first ? range(rng, 45, 70) : range(rng, 55, 90 - Math.min(6, floor) * 2.5);
/** Respiro entre qualquer aviso e um evento raro. */
const BREATH = 24;

/** Quem decide o próximo. O jogo diz se é hora e tenta começar. */
export class Unease {
  private at = Infinity;
  /** O raro não espera o intervalo inteiro, só o último aviso assentar. */
  private clear = 0;
  private floor = 0;
  private tries = 0;
  private bag: Omen[] = [];
  private last?: Omen;
  private rareAt = Infinity;
  private rare?: Rare;
  /** A partida já teve o seu evento raro. */
  private spent = false;
  private rng: Dice;
  constructor(rng: Dice = Math.random) {
    this.rng = rng;
  }
  /** Andar novo. `seen`: o raro da partida anterior, que não se repete. */
  reset(floor: number, seen?: string) {
    const { rng } = this;
    if (!floor) this.spent = false;
    this.floor = floor;
    this.at = nextOmen(floor, true, rng);
    this.clear = this.tries = 0;
    this.bag = [];
    this.last = this.rare = undefined;
    this.rareAt = Infinity;
    if (this.spent || rng() >= RARE_CHANCE) return;
    const pool = RARES.filter((kind) => kind !== seen);
    this.rare = pool[Math.floor(rng() * pool.length)];
    this.rareAt = range(rng, 45, 110);
  }
  /** Nada antes deste instante: outro susto acabou de passar. */
  wait(until: number) {
    this.at = Math.max(this.at, until);
    this.clear = Math.max(this.clear, until);
  }
  /** Um quadro calmo. Devolve o que começou. */
  tick(t: number, begin: (kind: Omen | Rare) => boolean) {
    const { rng } = this;
    if (this.rare && t >= this.rareAt && t >= this.clear) {
      const { rare } = this;
      if (begin(rare)) {
        this.rare = undefined;
        this.spent = true;
        this.at = t + nextOmen(this.floor, false, rng) + 8;
        return rare;
      }
      this.rareAt = t + 0.7;
    }
    if (t < this.at) return;
    const kind = this.next();
    if (begin(kind)) {
      this.bag.shift();
      this.last = kind;
      this.tries = 0;
      this.at = t + nextOmen(this.floor, false, rng);
      this.clear = t + BREATH;
      return kind;
    }
    this.at = t + 0.6;
    // O lugar não ajuda: passa a vez e volta a tentar este depois.
    if (++this.tries % 7 === 0) {
      const late = this.bag.shift()!;
      if (this.bag.length) this.bag.push(late);
    }
  }
  /** Todos saem uma vez antes de algum se repetir, e nunca dois seguidos. */
  private next() {
    if (!this.bag.length) {
      const pool = OMENS.filter((kind) => kind !== this.last);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      this.bag = pool;
    }
    return this.bag[0];
  }
}

// ── As luzes se apagando ─────────────────────────────────────────────────
const ROWS = 7;
export const DUSK = { fall: 5.4, hold: 3.2, back: 0.9, far: ROWS * cell } as const;
export const DUSK_END = DUSK.fall + DUSK.hold + DUSK.back;
/** Quando a fileira `k` apaga (1 é a mais longe): cada uma mais depressa. */
export const rowOut = (k: number) => DUSK.fall * (k / ROWS) ** 0.75;
export type Dusk = {
  /** Daqui para fora, em metros, está tudo apagado. */
  radius: number;
  /** 0–1: quanto o apagado escurece. */
  dark: number;
  /** Fileiras já apagadas. */
  rows: number;
  /** 0–1: a energia que sobe antes de cair e deixa o corredor todo aceso. */
  surge: number;
};
export function dusk(age: number, calm: boolean): Dusk {
  let rows = 0;
  while (rows < ROWS && age >= rowOut(rows + 1)) rows++;
  if (age >= DUSK_END) return { radius: DUSK.far, dark: 0, rows, surge: 0 };
  if (age < DUSK.fall) {
    // Sem piscar para quem pede calma: a sombra desliza em vez de saltar.
    const from = rows ? rowOut(rows) : 0,
      slide = calm ? (age - from) / (rowOut(rows + 1) - from) : 0;
    const up = Math.min(1, age / 0.7);
    return {
      radius: DUSK.far - (rows + slide) * cell,
      dark: 1,
      rows,
      surge: up * up * (3 - 2 * up),
    };
  }
  const back = age - DUSK.fall - DUSK.hold;
  if (back < 0) return { radius: 0, dark: 1, rows, surge: 0 };
  const on = calm
    ? back / DUSK.back
    : back < 0.06 || (back > 0.2 && back < 0.27)
      ? 0.7
      : back < 0.42
        ? 0
        : 0.6 + (0.4 * (back - 0.42)) / (DUSK.back - 0.42);
  return { radius: 0, dark: 1 - on, rows, surge: 0 };
}

// ── Onde ficam as câmeras e os monitores ─────────────────────────────────
const STEPS = [-N, 1, N, -1];
export type Mount = {
  cell: number;
  /** Pé da parede e para onde ela olha: (sen, cos) do ângulo. */
  x: number;
  z: number;
  angle: number;
  /** De que lado da parede a peça fica. */
  side: -1 | 1;
};
/** `busy`: células com objetos no chão ou na altura dos olhos. */
export function surveil(
  level: number,
  seed: number,
  busy: ReadonlySet<number>,
) {
  const rng = seeded(mixSeed(seed, level, 4177)),
    key = (id: number, step: number) => id + ":" + step,
    taken = new Set([
      ...[...seals, ...passages].map((m) => key(m.cell, m.step)),
      ...signSites(level).map((s) => key(s.cell, STEPS[s.wall])),
    ]),
    walls: { id: number; step: number }[] = [];
  for (const id of cells) {
    if (id === start || id === center) continue;
    // De frente para um corredor, para ver longe e ser vista de longe.
    for (const step of STEPS)
      if (!open(id + step) && open(id - step) && !taken.has(key(id, step)))
        walls.push({ id, step });
  }
  for (let i = walls.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [walls[i], walls[j]] = [walls[j], walls[i]];
  }
  const mount = ({ id, step }: { id: number; step: number }): Mount => {
      const angle = (-STEPS.indexOf(step) * Math.PI) / 2,
        { x, z } = at(id);
      return {
        cell: id,
        x: x - (Math.sin(angle) * cell) / 2,
        z: z - (Math.cos(angle) * cell) / 2,
        angle,
        side: rng() < 0.5 ? -1 : 1,
      };
    },
    pick = (from: typeof walls, count: number, gap: number, near?: number[]) => {
      const chosen: typeof walls = [];
      const add = (list: typeof walls) => {
        for (const w of list) {
          if (chosen.length >= count) return;
          if (chosen.every((c) => distance(c.id, w.id) >= gap)) chosen.push(w);
        }
      };
      // Um logo no caminho de saída: toda partida vê pelo menos esse.
      if (near) {
        const far = (w: (typeof walls)[number]) => distance(start, w.id),
          ahead = from.filter((w) => far(w) >= near[0]);
        add(
          [
            ahead.find((w) => far(w) <= near[1]) ??
              ahead.sort((a, b) => far(a) - far(b))[0],
          ].filter(Boolean),
        );
      }
      add(from);
      return chosen.map(mount);
    };
  const quiet = new Set([records[level].id, clueSite(level)]);
  const cameras = pick(
    walls.filter((w) => neighbors[w.id].length >= 2),
    5 + Number(level > 2),
    5,
    [2, 5],
  );
  return {
    cameras,
    // Longe das câmeras: cada um é uma surpresa sozinho.
    screens: pick(
      walls.filter(
        (w) =>
          !busy.has(w.id) &&
          !quiet.has(w.id) &&
          cameras.every((c) => distance(c.cell, w.id) > 1),
      ),
      3,
      7,
      [3, 7],
    ),
  };
}
