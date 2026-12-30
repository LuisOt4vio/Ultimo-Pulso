import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { scene } from "./enxuga";
import { ISLES, onIsle, PLAIN as SPOT, TALL, WIDE } from "./ilhas.mjs";
import { BONE } from "@game/troupe";

/** O rosto preparado por rosto.mjs, já com ossos, sombra de contato e lugar na pintura. */
type W = [number, number][];
export function vestir(
  file: string,
  /** O que sobrou do corpo: faz sombra no rosto (aba, gola, óculos). */
  body: { pos: Float32Array; idx: ArrayLike<number> },
  neck: (x: number, y: number, z: number) => W,
) {
  const raw = gunzipSync(readFileSync(file)),
    long = raw.readUInt32LE(0),
    { verts: n, near, far } = JSON.parse(raw.subarray(4, 4 + long).toString()) as Record<string, number>;
  let p = 4 + long;
  const take = (count: number) => {
      const b = raw.subarray(p, (p += count * 4));
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
    },
    pos = new Float32Array(take(n * 3)),
    nor = new Float32Array(take(n * 3)),
    uv = new Float32Array(take(n * 2)),
    kind = new Float32Array(take(n)),
    held = new Float32Array(take(n)),
    index = new Uint32Array(take(near)),
    lite = new Uint32Array(take(far));
  const all = new Float32Array(body.pos.length + pos.length),
    base = body.pos.length / 3,
    tris = new Uint32Array(body.idx.length + near);
  all.set(body.pos);
  all.set(pos, body.pos.length);
  tris.set(Array.from(body.idx));
  tris.set(index.map((i) => i + base), body.idx.length);
  const hit = scene(all, tris),
    shade = new Float32Array(n),
    skin: W[] = [],
    RAYS = 40;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos.subarray(i * 3, i * 3 + 3),
      [a, b, c] = nor.subarray(i * 3, i * 3 + 3);
    let open = 0;
    // Direções espalhadas por igual, mais juntas em volta da normal.
    for (let q = 0; q < RAYS; q++) {
      const h = 1 - (2 * q + 1) / RAYS,
        r = Math.sqrt(1 - h * h),
        t = q * 2.399963;
      let d = [a + Math.cos(t) * r, b + h, c + Math.sin(t) * r];
      const l = Math.hypot(...d) || 1;
      d = d.map((v) => v / l);
      const far = hit(x + a * 0.0012, y + b * 0.0012, z + c * 0.0012, d[0], d[1], d[2], 0.3);
      open += far < 0 ? 1 : Math.min(1, far / 0.09) ** 0.8;
    }
    shade[i] = open / RAYS;
    const h = held[i];
    skin.push([[BONE.head, h], ...neck(x, y, z).map(([bone, k]) => [bone, k * (1 - h)] as [number, number])]);
  }
  return { n, pos, nor, uv, kind, shade, skin, near: index, far: lite };
}

/** Qual ilha da pintura serve a um ponto da roupa, com o giro em volta e a altura nela. */
type Unroll = (x: number, y: number, z: number, isle: string) => [turn: number, along: number];
/**
 * Abre a roupa na pintura. Vértice que fica entre duas ilhas, ou na emenda de trás,
 * é repetido: devolve de qual original veio cada um e as listas de triângulos novas.
 */
export function abrir(
  pos: Float32Array,
  lists: ArrayLike<number>[],
  isleOf: (x: number, y: number, z: number, vertex: number) => keyof typeof ISLES | null,
  unroll: Unroll,
) {
  const from: number[] = [],
    uv: number[] = [],
    ids = new Map<string, number>(),
    out = lists.map((list) => {
      const made: number[] = [];
      for (let t = 0; t < list.length; t += 3) {
        const V = [list[t], list[t + 1], list[t + 2]],
          at = V.map((v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]] as const),
          c = [0, 1, 2].map((a) => (at[0][a] + at[1][a] + at[2][a]) / 3),
          isle = isleOf(c[0], c[1], c[2], V[0]),
          turns = isle ? at.map((p) => unroll(...p, isle)) : [],
          wide = turns.map((q) => q[0]),
          wrap = isle !== null && Math.max(...wide) - Math.min(...wide) > 1;
        V.forEach((v, q) => {
          const over = wrap && turns[q][0] < 0 ? 2 : 0,
            key = `${v} ${isle} ${over}`;
          let i = ids.get(key);
          if (i === undefined) {
            ids.set(key, (i = from.length));
            from.push(v);
            const [x, y] = isle ? onIsle(isle, turns[q][0] + over, turns[q][1]) : SPOT;
            uv.push(Math.min(65535, Math.round((x / WIDE) * 65535)), Math.min(65535, Math.round((y / TALL) * 65535)));
          }
          made.push(i);
        });
      }
      return made;
    });
  return { from, uv, lists: out };
}
