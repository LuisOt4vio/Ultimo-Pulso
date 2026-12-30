// A cabeça dos Firewalls: por onde rondam, como cortam caminho e onde procuram
// quando perdem alguém. São só decisões sobre o mapa; quem mexe o corpo é a
// GameScene. Nada aqui sabe onde a presa está sem que ele a tenha percebido, a
// não ser a ronda, que de tempos em tempos escolhe passar pela região dela.
import { at, cells, center, distance, N, neighbors } from "./maze.ts";

export type Mood =
  /** Ronda: ninguém por perto que ele saiba. */
  | "patrol"
  /** Ouviu ou viu alguma coisa: vai olhar. */
  | "check"
  /** Viu e ainda não atacou: chega por trás, ou encara quem o encara. */
  | "stalk"
  /** Caçada aberta. */
  | "hunt"
  /** Perdeu de vista e vasculha a fuga provável. */
  | "search";

type Random = () => number;
const column = (i: number) => i % N,
  row = (i: number) => Math.floor(i / N);

/** Por onde alguém segue se continuar na direção em que ia. */
export function flight(from: number, vx: number, vz: number, steps: number) {
  const out: number[] = [];
  let here = from,
    before = -1;
  while (out.length < steps) {
    let best = -1,
      score = -Infinity;
    for (const q of neighbors[here]) {
      if (q === before) continue;
      const s = (column(q) - column(here)) * vx + (row(q) - row(here)) * vz;
      if (s > score) {
        score = s;
        best = q;
      }
    }
    // De frente para a parede não há fuga adiante: ele vai até a presa.
    if (best < 0 || (!out.length && score < -0.9)) break;
    before = here;
    here = best;
    out.push(here);
  }
  return out;
}

/**
 * Onde cortar a fuga: a primeira casa adiante em que ele chega antes, ou junto.
 * Sem nenhuma, segue quem foge.
 */
export function cutoff(
  from: number,
  prey: number,
  vx: number,
  vz: number,
  reach: number,
) {
  const ahead = flight(prey, vx, vz, reach);
  for (let i = 0; i < ahead.length; i++)
    if (ahead[i] !== from && distance(from, ahead[i]) <= i + 1) return ahead[i];
  return prey;
}

/** Casas a até `far` passos de uma, com a distância de cada. */
function around(from: number, far: number) {
  const steps = new Map([[from, 0]]),
    queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const d = steps.get(queue[i])!;
    if (d >= far) continue;
    for (const q of neighbors[queue[i]])
      if (!steps.has(q)) {
        steps.set(q, d + 1);
        queue.push(q);
      }
  }
  return steps;
}

/**
 * Perdeu de vista em `lost`, fugindo para (vx, vz): as casas que ele vai olhar,
 * na ordem. Primeiro para onde a fuga apontava, depois as esquinas e os becos
 * em volta; os andares fundos vasculham mais e mais longe.
 */
export function searchPlan(
  lost: number,
  vx: number,
  vz: number,
  level: number,
  random: Random,
) {
  const speed = Math.hypot(vx, vz) || 1,
    first = flight(lost, vx, vz, 3).at(-1) ?? lost,
    plan = [first],
    from = at(lost);
  const options = [...around(lost, 4 + Math.ceil(level / 2))]
    .filter(([id, d]) => d >= 2 && id !== first)
    .map(([id, d]) => {
      const p = at(id),
        x = p.x - from.x,
        z = p.z - from.z,
        ahead = (x * vx + z * vz) / (Math.hypot(x, z) * speed),
        ways = neighbors[id].length;
      return {
        id,
        score:
          1.3 * ahead +
          (ways === 1 ? 0.7 : ways > 2 ? 0.4 : 0) -
          0.14 * d +
          0.9 * random(),
      };
    })
    .sort((a, b) => b.score - a.score);
  const more = 2 + Math.floor(level / 2);
  for (const { id } of options) {
    if (plan.length > more) break;
    if (plan.every((q) => distance(q, id) >= 2)) plan.push(id);
  }
  // Uma volta que faz sentido: sempre a mais perto da última.
  for (let i = 1; i < plan.length - 1; i++) {
    let best = i;
    for (let j = i + 1; j < plan.length; j++)
      if (distance(plan[i - 1], plan[j]) < distance(plan[i - 1], plan[best]))
        best = j;
    [plan[i], plan[best]] = [plan[best], plan[i]];
  }
  return plan;
}

/** Finge que desistiu: afasta-se até sumir de vista e volta ao mesmo ponto. */
export function feint(lost: number, from: number, random: Random) {
  const away = [...around(lost, 5)].filter(
    ([id, d]) => d >= 4 && distance(from, id) >= 2,
  );
  if (!away.length) return [];
  return [away[Math.floor(random() * away.length)][0], lost];
}

/** Uma casa perto do barulho: ele sabe a região, não o lugar. */
export function rumor(from: number, slack: number, random: Random) {
  const near = [...around(from, slack)].map(([id]) => id);
  return near[Math.floor(random() * near.length)];
}

/** Para onde a ronda puxa: longe de quem acabou de fugir, solta, ou em volta. */
export type Pull = "away" | "roam" | "near";
/**
 * Quanto tempo depois do último encontro. Primeiro um respiro, depois a ronda
 * livre; calmaria longa demais e ele passa a rondar a região de quem joga.
 */
export function pull(quiet: number, level: number, alarm: boolean): Pull {
  if (alarm) return quiet < 6 ? "roam" : "near";
  if (quiet < 12 - level) return "away";
  return quiet < 26 - 2 * level ? "roam" : "near";
}

/** O próximo ponto da ronda. `recent`: os últimos, que ele não repete. */
export function beat(
  from: number,
  prey: number,
  want: Pull,
  recent: readonly number[],
  random: Random,
) {
  const walk = around(from, 60),
    far = prey < 0 ? undefined : around(prey, 60),
    stale = recent.map((id) => around(id, 3));
  let best = from,
    score = -Infinity;
  for (const id of cells) {
    const own = walk.get(id);
    if (own === undefined || own < 3) continue;
    const gap = far?.get(id) ?? 12,
      ways = neighbors[id].length;
    let s = 1.6 * random() + (ways > 2 ? 0.35 : 0) - (id === center ? 0.6 : 0);
    for (const old of stale) if (old.has(id)) s -= 0.8;
    if (want === "near") s -= gap < 2 ? 2 : 0.55 * Math.max(0, gap - 4);
    else if (want === "away") s -= 0.4 * Math.max(0, 9 - gap);
    s -= 0.05 * Math.max(0, own - 14);
    if (s > score) {
      score = s;
      best = id;
    }
  }
  return best;
}

/** Para onde ele vira enquanto escuta parado: cada saída daquela casa. */
export function glance(cell: number, turn: number) {
  const ways = neighbors[cell];
  if (!ways.length) return 0;
  const q = ways[turn % ways.length];
  return Math.atan2(column(q) - column(cell), row(q) - row(cell));
}
