// O que a sala de cenas tem para passar: cada cena do jogo, a partida de mentira
// que leva até ela e as marcas da linha do tempo. Lógica pura.
import { CAPTURE, captureImpact } from "./capture.ts";
import { wounds } from "./maul.ts";
import { levels, sectors } from "./maze.ts";
import { LUNGE } from "./haunts.ts";
import { SCARE_PRELUDE } from "./horror.ts";
import { memories } from "./memories.ts";
import { shots } from "./prologue.ts";
import { reels } from "./recall.ts";
import { empty, outcome, type History } from "./story.ts";

export type ClipKind =
  "opening" | "memory" | "ride" | "death" | "scare" | "ending";
export interface Clip {
  id: string;
  kind: ClipKind;
  floor: number;
  name: string;
  /** O que diferencia uma cena da outra do mesmo grupo. */
  detail: string;
  /** Nome inteiro, para as anotações. */
  full: string;
}
export interface Mark {
  at: number;
  label: string;
}

/** Média do tempo em que a lanterna falha antes da morte aparecer. */
export const LEAD = (CAPTURE.minLead + CAPTURE.maxLead) / 2;
/** No susto, quanto o corredor fica quieto antes de a luz falhar. */
export const CALM = 0.8;
/** Quanto a tela do final fica no ar. */
export const CURTAIN = 6;

const finals: [ReturnType<typeof outcome>, string][] = [
  ["rebirth", "Renascimento"],
  ["echo_ghost", "Eco fantasma"],
  ["solitary", "Travessia solitária"],
  ["silent_reset", "Reinício silencioso"],
];
const last = levels.length - 1,
  floors = levels.map((_, i) => i);

export const groups: { name: string; clips: Clip[] }[] = [
  {
    name: "Abertura",
    clips: [
      {
        id: "abertura",
        kind: "opening",
        floor: 0,
        name: "A fuga da Sessão 06",
        detail: "",
        full: "Abertura",
      },
    ],
  },
  {
    name: "Mortes",
    clips: floors.map((i) => ({
      id: "morte-" + (i + 1),
      kind: "death",
      floor: i,
      name: levels[i].name,
      detail: "andar " + (i + 1),
      full: `Morte do ${levels[i].name}`,
    })),
  },
  {
    name: "Memórias",
    clips: floors.map((i) => ({
      id: "memoria-" + (i + 1),
      kind: "memory",
      floor: i,
      name: memories[i].title,
      detail: "andar " + (i + 1),
      full: `Memória ${i + 1} (${memories[i].title})`,
    })),
  },
  {
    name: "Elevador",
    clips: floors.slice(0, last).map((i) => ({
      id: "elevador-" + (i + 1),
      kind: "ride",
      floor: i,
      name: `Andar ${i + 1} para o ${i + 2}`,
      detail: sectors[i + 1],
      full: `Elevador do andar ${i + 1} para o ${i + 2}`,
    })),
  },
  {
    name: "Sustos do corredor",
    clips: floors.map((i) => ({
      id: "susto-" + (i + 1),
      kind: "scare",
      floor: i,
      name: sectors[i],
      detail: "andar " + (i + 1),
      full: `Susto do corredor, andar ${i + 1}`,
    })),
  },
  {
    name: "Finais",
    clips: finals.map(([id, name]) => ({
      id: "final-" + id,
      kind: "ending",
      floor: last,
      name,
      detail: "",
      full: `Final ${name}`,
    })),
  },
];
export const clips = groups.flatMap((g) => g.clips);

/** As escolhas de campanha que levam até a cena. */
export function campaign(clip: Clip): History {
  const h = empty(),
    all = (1 << levels.length) - 1;
  if (clip.kind !== "ending") {
    // Quem chegou ali achou tudo até aquele andar.
    h.saved = h.hacked = (1 << (clip.floor + 1)) - 1;
    h.shared = clip.floor > 2;
  } else if (clip.id === "final-rebirth") {
    h.saved = h.hacked = all;
    h.shared = true;
  } else if (clip.id === "final-echo_ghost") h.saved = h.hacked = 0b1000011;
  else if (clip.id === "final-silent_reset") h.burned = all;
  return h;
}

/** Marcas fixas da linha do tempo; as do elevador dependem das falas. */
export function marks({ kind, floor }: Clip): Mark[] {
  switch (kind) {
    case "opening":
      return shots.map((s) => ({ at: s.start, label: s.line }));
    case "memory":
      return reels[floor].shots.map((s) => ({ at: s.start, label: s.line }));
    case "death":
      return [
        { at: LEAD + CAPTURE.start, label: "Ele aparece" },
        { at: LEAD + captureImpact(floor), label: "Golpe" },
        { at: LEAD + wounds[floor], label: "Sangue na tela" },
        { at: LEAD + CAPTURE.cut, label: "Corte para o preto" },
      ].sort((a, b) => a.at - b.at);
    case "scare":
      return [
        { at: CALM, label: "A luz falha" },
        { at: CALM + SCARE_PRELUDE + LUNGE.cut, label: "O rosto aparece" },
        { at: CALM + SCARE_PRELUDE + LUNGE.gone, label: "O rosto some" },
      ];
    default:
      return [];
  }
}
/** Duração em segundos; zero quando depende das falas. */
export function runtime({ kind, floor }: Clip) {
  switch (kind) {
    case "opening":
      return shots[shots.length - 1].end;
    case "memory":
      return reels[floor].length;
    case "death":
      return LEAD + CAPTURE.end;
    case "scare":
      return CALM + SCARE_PRELUDE + LUNGE.end + 0.5;
    default:
      return 0;
  }
}

/** 75,3 vira "1:15,30". */
export function clock(seconds: number) {
  const n = Math.round(Math.max(0, seconds) * 100),
    pad = (v: number) => String(v).padStart(2, "0");
  return `${Math.floor(n / 6000)}:${pad(Math.floor(n / 100) % 60)},${pad(n % 100)}`;
}
export interface Note {
  clip: string;
  at: number;
  text: string;
}
/** As anotações em texto, na ordem da lista e do tempo. */
export function report(notes: readonly Note[]) {
  return clips
    .flatMap((c) =>
      notes
        .filter((n) => n.clip === c.id)
        .sort((a, b) => a.at - b.at)
        .map((n) => `${c.full}, ${clock(n.at)}: ${n.text || "olhar aqui"}`),
    )
    .join("\n");
}
