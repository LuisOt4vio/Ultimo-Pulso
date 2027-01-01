// Os movimentos gravados das assombrações: leitura do arquivo e leitura de uma
// pose em qualquer ponto do ciclo. Só conta; quem põe nos ossos é apparition.ts.

/** Um movimento de public/sustos/gestos.bin (ver tools/gestos-sustos.mjs). */
export type Move = {
  /** Quadros; num movimento que se repete, o último é igual ao primeiro. */
  n: number;
  hz: number;
  /** Onde começa, em números, nos quadros. */
  em: number;
  /** Metros que o ator andou num ciclo; 0 é parado. */
  avanco: number;
  /** Comprimento da perna do ator e altura média do quadril, em metros. */
  perna: number;
  alto: number;
  /** Quando cada pé pousa, de 0 a 1, e qual: 0 esquerdo, 1 direito. */
  passos: readonly (readonly [number, number])[];
  /** Por quadro, os pés no chão: 1 esquerdo, 2 direito, 3 os dois. */
  chao: string;
};
export const MOVES = [
  "corre",
  "trote",
  "passo",
  "dispara",
  "arrasta",
  "cambaleia",
  "respiraF",
  "respiraM",
  "tonto",
  "agachado",
] as const;
export type MoveName = (typeof MOVES)[number];
export type Library = {
  bones: string[];
  moves: Record<MoveName, Move>;
  data: Int16Array;
  /** Números por quadro. */
  step: number;
};

export function readMoves(file: ArrayBuffer): Library {
  const long = new DataView(file).getUint32(0, true),
    head = JSON.parse(
      new TextDecoder().decode(new Uint8Array(file, 4, long)),
    ) as { ossos: string[]; gestos: Record<MoveName, Move> };
  for (const name of MOVES)
    if (!head.gestos[name]) throw new Error("Falta o movimento " + name);
  return {
    bones: head.ossos,
    moves: head.gestos,
    data: new Int16Array(file, 4 + long),
    step: head.ossos.length * 4 + 3,
  };
}

/** Uma pose: giro de cada osso e a posição de Bip01, em centímetros. */
export type Pose = { turn: Float32Array; at: Float32Array };
export const blankPose = (bones: number): Pose => ({
  turn: new Float32Array(bones * 4),
  at: new Float32Array(3),
});
const wrap = (x: number) => x - Math.floor(x);

/** A pose no ponto `phase` do ciclo (0–1, dá a volta sozinho). */
export function sample(lib: Library, name: MoveName, phase: number, out: Pose) {
  const { n, em } = lib.moves[name],
    { data, step, bones } = lib,
    x = wrap(phase) * (n - 1),
    i = Math.min(n - 2, Math.floor(x)),
    f = x - i,
    a = em + i * step,
    b = a + step,
    { turn, at } = out;
  // Os quadros vizinhos já vêm do mesmo lado: basta misturar e normalizar.
  for (let k = 0; k < bones.length * 4; k += 4) {
    const p = data[a + k] + (data[b + k] - data[a + k]) * f,
      q = data[a + k + 1] + (data[b + k + 1] - data[a + k + 1]) * f,
      r = data[a + k + 2] + (data[b + k + 2] - data[a + k + 2]) * f,
      s = data[a + k + 3] + (data[b + k + 3] - data[a + k + 3]) * f,
      l = 1 / (Math.hypot(p, q, r, s) || 1);
    turn[k] = p * l;
    turn[k + 1] = q * l;
    turn[k + 2] = r * l;
    turn[k + 3] = s * l;
  }
  const end = bones.length * 4;
  for (let k = 0; k < 3; k++)
    at[k] = (data[a + end + k] + (data[b + end + k] - data[a + end + k]) * f) / 100;
  return out;
}
/** Leva `a` na direção de `b`; 0 fica em `a`. */
export function blend(a: Pose, b: Pose, t: number) {
  if (t <= 0) return a;
  const p = a.turn,
    q = b.turn;
  for (let k = 0; k < p.length; k += 4) {
    const side =
        p[k] * q[k] + p[k + 1] * q[k + 1] + p[k + 2] * q[k + 2] + p[k + 3] * q[k + 3] < 0
          ? -t
          : t,
      u = 1 - t;
    let l = 0;
    for (let i = k; i < k + 4; i++) l += (p[i] = p[i] * u + q[i] * side) ** 2;
    l = 1 / (Math.sqrt(l) || 1);
    for (let i = k; i < k + 4; i++) p[i] *= l;
  }
  for (let k = 0; k < 3; k++) a.at[k] += (b.at[k] - a.at[k]) * t;
  return a;
}
/** Os pés no chão neste ponto do ciclo: 1 esquerdo, 2 direito, 3 os dois. */
export const planted = ({ chao, n }: Move, phase: number) =>
  +chao[Math.round(wrap(phase) * (n - 1))];

/** Quantos pés pousaram entre dois pontos do ciclo, para a frente. */
export function landings({ passos }: Move, from: number, to: number) {
  let many = 0;
  for (const [at] of passos)
    many += Math.floor(to - at) - Math.floor(from - at);
  return Math.max(0, many);
}
