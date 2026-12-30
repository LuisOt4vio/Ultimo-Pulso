import { FACES, SEATS, type Stage, type Word, type Work } from "./packet.ts";

/**
 * As decisões da sala. Cada computador faz as mesmas contas sobre os mesmos
 * resumos e chega à mesma resposta, então ninguém precisa mandar em ninguém:
 * se o anfitrião cai, o próximo da fila já sabe que é a vez dele. Só contas.
 */

/** Os quatro lugares, por ordem de chegada. */
export function seat(words: readonly Word[]): Word[] {
  const first = new Map<string, Word>();
  for (const w of words) {
    const had = first.get(w.id);
    if (!had || w.since < had.since) first.set(w.id, w);
  }
  return [...first.values()]
    .sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1))
    .slice(0, SEATS);
}

/**
 * O personagem de cada lugar. Dois não podem ser o mesmo: quem chegou antes
 * fica, e o outro passa para o próximo livre.
 */
export function cast(seats: readonly Word[]): number[] {
  const taken = new Set<number>();
  return seats.map(({ face }) => {
    let pick = face;
    while (taken.has(pick)) pick = (pick + 1) % FACES;
    taken.add(pick);
    return pick;
  });
}

/** O anfitrião: começa a descida, chama o próximo andar e decide a derrota. */
export const chair = (seats: readonly Word[]): Word | undefined =>
  seats.find((w) => !w.away) ?? seats[0];

/** Quem está mesmo no andar `n`, olhando para a tela. */
export const present = (seats: readonly Word[], n: number) =>
  seats.filter((w) => w.stage?.n === n && !w.away && !w.loading);

/**
 * Quem move os Firewalls. Precisa estar em pé: a cena da morte usa o corpo do
 * Firewall, e quem cai passa a vez.
 */
export const driver = (seats: readonly Word[], n: number): Word | undefined =>
  present(seats, n).find((w) => w.life === "up");

/** O andar mais novo que alguém anunciou; empate se resolve igual em todos. */
export function newest(
  mine: Stage | null,
  words: readonly Word[],
): Stage | null {
  let best = mine;
  for (const { stage } of words) {
    if (!stage) continue;
    if (
      !best ||
      stage.n > best.n ||
      (stage.n === best.n && stage.seed < best.seed)
    )
      best = stage;
  }
  return best;
}

/** Soma o que cada um diz que já foi feito no andar `n`. */
export function gather(n: number, words: readonly Word[]): Work {
  const sum: Work = { n, badges: [], boards: 0, lift: false, rack: false },
    badges = new Set<number>();
  for (const { work } of words) {
    if (work?.n !== n) continue;
    for (const b of work.badges) badges.add(b);
    sum.boards |= work.boards;
    sum.lift ||= work.lift;
    sum.rack ||= work.rack;
  }
  sum.badges = [...badges].sort((a, b) => a - b);
  return sum;
}

/** `ride`: todo mundo em pé está na cabine. `lost`: ninguém ficou em pé. */
export type Verdict = "on" | "ride" | "lost";
export function verdict(seats: readonly Word[], n: number): Verdict {
  const here = present(seats, n);
  if (!here.length) return "on";
  const standing = here.filter((w) => w.life === "up");
  if (standing.length) return standing.every((w) => w.inside) ? "ride" : "on";
  // Quem ainda está no susto pode terminar de ver.
  return here.some((w) => w.life === "dying") ? "on" : "lost";
}

/** O próximo andar depois de um veredito. */
export function follow(stage: Stage, call: Verdict, floors: number): Stage {
  const n = stage.n + 1;
  if (call === "lost") return { ...stage, n, how: "again" };
  return stage.floor + 1 >= floors
    ? { ...stage, n, how: "won" }
    : { ...stage, n, floor: stage.floor + 1, how: "next" };
}

/** Alguém me levantou desta queda? */
export const lifted = (words: readonly Word[], me: string, fall: number) =>
  words.find((w) => w.raised.some((r) => r.id === me && r.fall === fall));
/** Quem está me levantando agora, e quanto falta. */
export const helper = (words: readonly Word[], me: string, fall: number) =>
  words.find(
    (w) => w.life === "up" && w.raising?.id === me && w.raising.fall === fall,
  );

// Letras que não se confundem lidas em voz alta nem escritas à mão.
const LETTERS = "ABCDEFGHJKLMNPRSTUVXZ";
export const CODE = 4;
export const roomCode = (rand: () => number = Math.random) =>
  Array.from(
    { length: CODE },
    () => LETTERS[Math.floor(rand() * LETTERS.length)],
  ).join("");
/** O que a pessoa digitou vira código: maiúsculas, sem espaço nem traço. */
export const cleanCode = (raw: string) =>
  raw
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, CODE);
export const validCode = (code: string) =>
  code.length === CODE && [...code].every((c) => LETTERS.includes(c));
/** O convite é o endereço do jogo com o código da sala: `/?sala=KBTX`. */
export function inviteTo(code: string, address: string) {
  const url = new URL(address);
  url.search = "?sala=" + code;
  url.hash = "";
  return url.href;
}
export function invitedTo(search: string) {
  const code = cleanCode(new URLSearchParams(search).get("sala") ?? "");
  return validCode(code) ? code : "";
}
export const playerId = (rand: () => number = Math.random) =>
  Array.from({ length: 6 }, () =>
    Math.floor(rand() * 36).toString(36),
  ).join("");
