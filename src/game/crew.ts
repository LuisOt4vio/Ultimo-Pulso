import { CREW, type Member } from "./troupe";
import { served } from "./served";
import { tallies, type Stats } from "../net/packet";

/**
 * A turma do multiplayer. Seis pessoas que não têm nada a ver com a campanha:
 * entraram no prédio por conta própria e só querem sair. Cada uma tem um jeito
 * que ajuda o grupo.
 */
export interface Hand {
  id: Member;
  name: string;
  job: string;
  /** Cor da pessoa na sala, no nome sobre a cabeça e nos avisos. */
  color: string;
  /** Altura dos olhos em pé, em metros: vale para o corpo e para a câmera. */
  eyes: number;
  /** O que ela faz de melhor, em uma frase. */
  gift: string;
}
const people: Record<Member, Omit<Hand, "id">> = {
  bento: {
    name: "Bento",
    job: "Eletricista",
    color: "#f08a2c",
    eyes: 1.72,
    gift: "Quando erra num painel, não faz barulho.",
  },
  duda: {
    name: "Duda",
    job: "Socorrista",
    color: "#ea5a4e",
    eyes: 1.65,
    gift: "Levanta quem caiu na metade do tempo.",
  },
  nino: {
    name: "Nino",
    job: "Entregador",
    color: "#35c6a7",
    eyes: 1.67,
    gift: "Corre muito mais antes de cansar.",
  },
  cida: {
    name: "Cida",
    job: "Zeladora",
    color: "#7db3e0",
    eyes: 1.6,
    gift: "Enxerga a luzinha dos crachás do dobro da distância.",
  },
  teo: {
    name: "Téo",
    job: "Técnico de som",
    color: "#e3bb3e",
    eyes: 1.71,
    gift: "Escuta os passos do monstro de longe, até atrás das paredes.",
  },
  jade: {
    name: "Jade",
    job: "Grafiteira",
    color: "#a5d64b",
    eyes: 1.62,
    gift: "Corre fazendo só o barulho de quem anda.",
  },
};
export const crew: readonly Hand[] = CREW.map((id) => ({ id, ...people[id] }));
/** Agachada, a pessoa fica com três quartos da altura. */
export const CROUCH = 0.76;
export const portrait = (id: Member) =>
  served(`crew/${id}.webp`);

/** O que saber do monstro de cada andar, sem falar da história. */
export const tips = [
  "Ele segue quem viu por último. Quebre a linha de visão e mude de corredor.",
  "Ele ouve corrida de longe. Quando apitar, vem uma arrancada: dobre a esquina.",
  "Quando o anel roxo passar pelo chão, ninguém se mexe.",
  "Ele pendura crachás falsos. Se a foto não tem rosto, é armadilha.",
  "Lanterna no rosto trava ele por dois segundos. Depois ele demora para travar de novo.",
  "Ele corta caminho. Se a tela falhar, ele está perto: mude de direção.",
  "Ele troca o anel pela arrancada. Quando tudo fica quieto, ele ainda está caçando.",
] as const;

/** Tempo segurando a tecla para levantar alguém. */
export const RAISE = 3.6;
/** Quanto tempo o pulso aguenta em cada queda do mesmo andar. */
export const pulseLeft = (falls: number) => [0, 60, 40][falls] ?? 25;

type Tally = (typeof tallies)[number];
const prizes: [Tally, number, (n: number) => string][] = [
  ["raises", 1, (n) => (n === 1 ? "Levantou um amigo" : `Levantou ${n} amigos`)],
  ["boards", 1, (n) => (n === 1 ? "Ligou 1 painel" : `Ligou ${n} painéis`)],
  ["badges", 1, (n) => (n === 1 ? "Pegou 1 crachá" : `Pegou ${n} crachás`)],
  ["calls", 3, (n) => `Chamou o monstro ${n} vezes`],
  ["metres", 200, (n) => `Correu ${n} metros`],
  ["falls", 1, (n) => (n === 1 ? "Caiu 1 vez" : `Caiu ${n} vezes`)],
];
/**
 * Um destaque para cada pessoa: aquilo em que ela foi a melhor do grupo. Cada
 * destaque sai uma vez só enquanto houver outro para dar.
 */
export function awards(list: readonly { id: string; stats: Stats }[]) {
  const out = new Map<string, string>(),
    given = new Set<Tally>();
  for (const [key, least, say] of prizes) {
    const best = list
      .filter((p) => !out.has(p.id) && p.stats[key] >= least)
      .sort((a, b) => b.stats[key] - a.stats[key])[0];
    if (!best || list.some((p) => p.stats[key] > best.stats[key])) continue;
    out.set(best.id, say(best.stats[key]));
    given.add(key);
  }
  for (const p of list) {
    if (out.has(p.id)) continue;
    const rest = prizes.find(([key, least]) => p.stats[key] >= least);
    out.set(p.id, rest ? rest[2](p.stats[rest[0]]) : "Chegou até aqui");
  }
  return out;
}
