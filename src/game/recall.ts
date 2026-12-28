/**
 * Roteiro das memórias vistas no elevador: tomadas, legendas e sons. Lógica
 * pura (sem Three.js nem DOM); a encenação fica em recallSets.ts.
 */
export type Noise =
  | "wall"
  | "slam"
  | "scuff"
  | "fall"
  | "blow"
  | "heart"
  | "flat"
  | "click"
  | "spark"
  | "door"
  | "denied"
  | "step"
  | "static"
  | "glass"
  | "dial"
  | "ring"
  | "chain"
  | "drain";

/** Relógio do filme, lido pela sobreposição a cada quadro. */
export interface RecallClock {
  floor: number;
  elapsed: number;
  shot: number;
  hold: number;
  black: number;
  flash: number;
}
/** Timbre de rádio de quem narra a memória. */
export const narrator = (reel: Reel) =>
  reel.eyes === "SESSÃO 01" ? "KAI" : reel.eyes;

export interface Reel {
  /** Quem viveu a cena; é pelos olhos dessa pessoa que ela é vista. */
  eyes: string;
  shots: { start: number; end: number; line: string }[];
  /** `note`: qual tecla do telefone, quando o som é de discagem. */
  noises: [time: number, noise: Noise, note?: number][];
  length: number;
}
/** Tomadas em sequência: [duração, legenda]. */
const reel = (
  eyes: string,
  cuts: [number, string][],
  noises: Reel["noises"],
): Reel => {
  let t = 0;
  const shots = cuts.map(([time, line]) => ({
    start: t,
    end: (t += time),
    line,
  }));
  return { eyes, shots, noises, length: t };
};
const beats = (from: number, to: number, gap: number) =>
  Array.from(
    { length: Math.floor((to - from) / gap) + 1 },
    (_, i): [number, Noise] => [from + i * gap, "heart"],
  );

/** O número que ela disca na primeira memória e o instante de cada tecla. */
export const CALL = {
  digits: "2714903",
  at: [6.95, 7.25, 7.55, 7.85, 8.15, 8.45, 8.75],
  /** Tira o fone do gancho; começa a chamar; a sala corta a linha. */
  lift: 9.65,
  ring: 11,
  cut: 12.9,
} as const;
/** Coluna e linha de um algarismo no teclado do telefone. */
export const phoneKey = (digit: number): [col: number, row: number] =>
  digit ? [(digit - 1) % 3, Math.floor((digit - 1) / 3)] : [1, 3];
/** Os dois tons (Hz) que cada tecla de telefone toca de verdade. */
export const touchTone = (digit: number): [low: number, high: number] => {
  const [col, row] = phoneKey(digit);
  return [[697, 770, 852, 941][row], [1209, 1336, 1477][col]];
};

export const reels: Reel[] = [
  // Sessão 01 na cadeira de transferência; Maya atrás do vidro.
  reel(
    "SESSÃO 01",
    [
      [5.4, "Eles disseram que eu não sentiria frio depois da transferência."],
      [5.8, "Pedi pra ligar pra minha mãe antes. Deixaram."],
      [6.2, "Depois apagaram o número."],
    ],
    [
      [0.4, "drain"],
      ...CALL.at.map((at, i): Reel["noises"][number] => [
        at,
        "dial",
        +CALL.digits[i],
      ]),
      [CALL.lift, "click"],
      [CALL.ring, "ring"],
      [12.6, "click"],
      [12.9, "denied"],
      [14.5, "drain"],
      [16.3, "slam"],
    ],
  ),
  // 041 dentro do tanque.
  reel(
    "SINAL 041",
    [
      [
        7.4,
        "O barulho atrás da parede não é ventilação. É gente tentando lembrar como se puxa o ar.",
      ],
      [5.2, "Eu bati no vidro por meses."],
      [6.4, "Você foi a primeira que bateu de volta."],
    ],
    [
      [0.3, "drain"],
      [8, "glass"],
      [8.7, "glass"],
      [9.4, "glass"],
      [10.4, "glass"],
      [11.6, "glass"],
      [14, "step"],
      [14.6, "step"],
      [15.2, "step"],
      [15.8, "step"],
      [16.7, "glass"],
      ...beats(17, 18.8, 0.85),
    ],
  ),
  // Maya na triagem e no canal de manutenção.
  reel(
    "MAYA",
    [
      [5.4, "Laudo rasurado: Vértice-01 continua acordando em cópias novas."],
      [5, "As antigas não estão morrendo."],
      [
        7.4,
        "Escondi uma delas no canal de manutenção. Se eu sumir, procurem lá.",
      ],
    ],
    [
      [5.7, "step"],
      [6.4, "scuff"],
      [6.5, "step"],
      [7.2, "scuff"],
      [7.4, "step"],
      [7.9, "scuff"],
      [8.3, "step"],
      [8.8, "scuff"],
      [9.2, "step"],
      [9.9, "static"],
      [14.1, "wall"],
      [15.2, "step"],
      [15.8, "step"],
      [16.4, "step"],
      [17, "step"],
    ],
  ),
  // A operação de Kai e o reflexo adiantado dois segundos.
  reel(
    "KAI",
    [
      [4, "Mandei a equipe parar."],
      [
        7.2,
        "Alguém no meu canal repetiu a ordem… com a minha voz, dois segundos antes.",
      ],
      [6.2, "A Aether tem a minha voz desde a Sessão 01."],
    ],
    [
      [0.3, "step"],
      [0.8, "step"],
      [1.3, "step"],
      [1.8, "step"],
      [4.4, "static"],
      [6.6, "step"],
      [7.1, "step"],
      [7.6, "step"],
      [8.1, "step"],
      [8.4, "door"],
      [13.55, "glass"],
      [15.4, "glass"],
      [16.5, "slam"],
    ],
  ),
  // As placas e as gavetas do Arquivo.
  reel(
    "KAI",
    [
      [5, "Risquei essa placa pra reconhecer a minha no escuro."],
      [6.8, "No Arquivo achei mais seis."],
      [6.2, "Todas com o mesmo risco. Todas com o meu nome."],
    ],
    [
      [1.2, "scuff"],
      [2.2, "scuff"],
      [3.2, "scuff"],
      [6.1, "door"],
      // Cada gaveta bate quando chega ao fim do trilho.
      [6.6, "slam"],
      [7.4, "slam"],
      [8.2, "slam"],
      [9, "slam"],
      [9.8, "slam"],
      [10.6, "slam"],
      [12.4, "chain"],
      [13.8, "chain"],
      [15.6, "door"],
      [17, "click"],
      [17.4, "click"],
    ],
  ),
  // Íris arranca o cabo, morre e acorda do lado de dentro.
  reel(
    "ÍRIS",
    [
      [7.4, "Quando eu puxei o cabo, achei que ia morrer. Morri."],
      [5.6, "O código do elevador não te salva, Kai."],
      [6, "Se chegar lá embaixo, procura o batimento 041."],
    ],
    [
      [0.9, "scuff"],
      [1.7, "spark"],
      [2.6, "spark"],
      [3.5, "spark"],
      [3.7, "blow"],
      [4.3, "fall"],
      [5.3, "flat"],
      [7.6, "static"],
      [10.4, "denied"],
      [13, "static"],
      ...beats(13.6, 18.6, 1.1),
    ],
  ),
  // Cael entrega as chaves à Sessão 01.
  reel(
    "CAEL",
    [
      [
        6.8,
        "Fundimos os chefes de segurança aos corredores: precisávamos de vigias que nunca dormissem.",
      ],
      [6.2, "Quando a Sessão 01 chegou ao Coração, ofereci as minhas chaves."],
      [6.8, "Ela aceitou. Nunca mais saiu."],
    ],
    [
      // Um passo para cada balanço da câmera, até parar diante dela.
      [1, "step"],
      [1.94, "step"],
      [2.93, "step"],
      [3.78, "step"],
      [4.62, "step"],
      [5.59, "step"],
      [7.2, "step"],
      [2, "static"],
      [3.4, "static"],
      [10.6, "chain"],
      [13.4, "scuff"],
      [15.6, "slam"],
      [16.1, "slam"],
      [16.6, "slam"],
      ...beats(17.2, 19, 0.8),
    ],
  ),
];

export const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Transição suave de 0 a 1 entre os instantes a e b. */
export const ease = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Solavanco único: sobe e volta a zero. */
export const hop = (t: number, from: number, time: number) =>
  t > from && t < from + time ? Math.sin(((t - from) / time) * Math.PI) : 0;
