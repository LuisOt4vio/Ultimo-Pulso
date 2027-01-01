import { served } from "./served";

/**
 * Os movimentos da turma no lobby: leitura dos arquivos de
 * `tools/turma/gestos.mjs`, mistura entre gestos e a conta dos pés no chão.
 * Nada aqui sabe de Three: uma pose é uma lista de números.
 */
interface Track {
  /** Quadros entre uma chave e a próxima. */
  step: number;
  keys: Float32Array;
}
export interface Clip {
  name: string;
  frames: number;
  hz: number;
  /** Segundos. */
  length: number;
  bones: Track[];
  root: Track;
  /** Por pé (esquerdo, direito), os quadros em que ele troca entre solto e apoiado. */
  ground: [number[], number[]];
  /** Metros que um ciclo de caminhada avança; zero para quem fica no lugar. */
  travel: number;
}
export interface Library {
  bones: string[];
  clips: Map<string, Clip>;
}
/** Um quaternion por osso e, no fim, a posição do quadril em cm. */
export type Pose = Float32Array;
export const blank = (bones: number): Pose => new Float32Array(bones * 4 + 3);

interface Sheet {
  hz: number;
  ossos: string[];
  passos: number[];
  gestos: Record<
    string,
    { n: number; em: number; p: number[]; chao: [number[], number[]]; anda?: number }
  >;
}
const ROT = 4095,
  POS = 50;

/** Abre um arquivo já descompactado e junta os gestos dele aos de `into`. */
export function readMoves(
  bytes: Uint8Array,
  into: Library = { bones: [], clips: new Map() },
): Library {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true),
    sheet: Sheet = JSON.parse(
      new TextDecoder().decode(bytes.subarray(4, 4 + size)),
    ),
    start = 4 + size,
    count = (bytes.length - start) / 2;
  if (!Number.isInteger(count)) throw new Error("gestos: arquivo cortado");
  if (into.bones.length && into.bones.join() !== sheet.ossos.join())
    throw new Error("gestos: esqueletos diferentes");
  into.bones = sheet.ossos;
  for (const [name, g] of Object.entries(sheet.gestos)) {
    let at = start + g.em;
    const track = (step: number, parts: number, unit: number): Track => {
      const n = Math.ceil((g.n - 1) / step) + 1,
        keys = new Float32Array(n * parts);
      for (let k = 0; k < parts; k++)
        for (let i = 0, v = 0; i < n; i++, at++) {
          const z = bytes[at] | (bytes[at + count] << 8);
          v += z & 1 ? -(z + 1) / 2 : z / 2;
          keys[i * parts + k] = v / unit;
        }
      return { step, keys };
    };
    const bones = sheet.ossos.map((_, i) => track(sheet.passos[g.p[i]], 4, ROT));
    into.clips.set(name, {
      name,
      frames: g.n,
      hz: sheet.hz,
      length: (g.n - 1) / sheet.hz,
      bones,
      root: track(sheet.passos[g.p[sheet.ossos.length]], 3, POS),
      ground: g.chao,
      travel: g.anda ?? 0,
    });
  }
  return into;
}

/** A pose de um gesto num instante. */
export function sample(clip: Clip, time: number, out: Pose) {
  const last = clip.frames - 1,
    f = Math.min(last, Math.max(0, time * clip.hz));
  for (let b = 0; b <= clip.bones.length; b++) {
    const turn = b < clip.bones.length,
      { step, keys } = turn ? clip.bones[b] : clip.root,
      parts = turn ? 4 : 3,
      ends = keys.length / parts - 1,
      k = Math.min(ends - 1, Math.floor(f / step)),
      from = k * step,
      t = (f - from) / (Math.min(last, from + step) - from),
      i = k * parts,
      o = b * 4;
    for (let c = 0; c < parts; c++)
      out[o + c] = keys[i + c] + (keys[i + parts + c] - keys[i + c]) * t;
    if (turn) straighten(out, o);
  }
  return out;
}
function straighten(p: Pose, o: number) {
  const l = Math.hypot(p[o], p[o + 1], p[o + 2], p[o + 3]) || 1;
  for (let c = 0; c < 4; c++) p[o + c] /= l;
}
/** Leva `pose` na direção de `to`, no lugar. */
export function blend(pose: Pose, to: Pose, w: number) {
  const end = pose.length - 3;
  for (let o = 0; o < end; o += 4) {
    const s =
      pose[o] * to[o] +
        pose[o + 1] * to[o + 1] +
        pose[o + 2] * to[o + 2] +
        pose[o + 3] * to[o + 3] <
      0
        ? -w
        : w;
    for (let c = 0; c < 4; c++)
      pose[o + c] = pose[o + c] * (1 - w) + to[o + c] * s;
    straighten(pose, o);
  }
  for (let o = end; o < pose.length; o++) pose[o] += (to[o] - pose[o]) * w;
}
export const ease = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** O pé está apoiado neste instante do gesto? */
export function planted(clip: Clip, foot: 0 | 1, time: number) {
  const f = time * clip.hz;
  let on = false;
  for (const at of clip.ground[foot]) {
    if (at > f) break;
    on = !on;
  }
  return on;
}

interface Layer {
  clip: Clip;
  time: number;
  /** Quanto já entrou, de 0 a 1, e em quantos segundos entra. */
  share: number;
  fade: number;
  loop: boolean;
  rate: number;
}
/**
 * Toca um gesto por vez e passa de um para o outro sem estalo. Cada gesto novo
 * entra por cima dos que ainda estavam saindo.
 */
export class Player {
  readonly pose: Pose;
  private other: Pose;
  private layers: Layer[] = [];
  constructor(bones: number) {
    this.pose = blank(bones);
    this.other = blank(bones);
  }
  get clip() {
    return this.layers.at(-1)?.clip;
  }
  get time() {
    return this.layers.at(-1)?.time ?? 0;
  }
  /** Segundos até o gesto atual acabar; infinito se ele se repete. */
  get left() {
    const top = this.layers.at(-1);
    return !top ? 0 : top.loop ? Infinity : top.clip.length - top.time;
  }
  /** Peso de quem está andando, para o corpo avançar junto com as pernas. */
  get stride() {
    let w = 0;
    for (const l of this.layers) {
      const e = ease(l.share);
      w = w * (1 - e) + (l.clip.travel ? e : 0);
    }
    return w;
  }
  play(clip: Clip, { fade = 0.5, loop = false, from = 0, rate = 1 } = {}) {
    // Muitos pedidos seguidos: a camada mais velha já quase não aparece.
    if (this.layers.length > 5) {
      this.layers.shift();
      this.layers[0].share = 1;
    }
    this.layers.push({
      clip,
      time: Math.min(from, clip.length),
      share: this.layers.length ? 0 : 1,
      fade: Math.max(0.01, fade),
      loop,
      rate,
    });
  }
  step(dt: number) {
    for (const l of [...this.layers]) {
      l.time += dt * l.rate;
      l.share = Math.min(1, l.share + dt / l.fade);
      if (!l.loop) continue;
      if (l.clip.travel) l.time %= l.clip.length;
      else if (l === this.layers.at(-1) && l.time > l.clip.length - 1.1) {
        // O repouso não fecha sozinho: recomeça por cima dele mesmo.
        l.loop = false;
        this.play(l.clip, { fade: 1.1, loop: true });
      }
    }
    let top = this.layers.length - 1;
    while (top > 0 && this.layers[top].share < 1) top--;
    if (top > 0) this.layers.splice(0, top);
    this.layers.forEach((l, i) => {
      sample(l.clip, l.time, i ? this.other : this.pose);
      if (i) blend(this.pose, this.other, ease(l.share));
    });
    return this.pose;
  }
  /** Os pés que o gesto que manda agora quer no chão. */
  footing(foot: 0 | 1) {
    let i = this.layers.length - 1;
    while (i > 0 && this.layers[i].share <= 0.5) i--;
    const l = this.layers[i];
    return !!l && planted(l.clip, foot, l.time);
  }
}

/**
 * Um pé que não escorrega. Apoiado, fica onde pisou; se o corpo pede outro
 * lugar, ele se levanta e dá um passo curto até lá.
 */
export class Foot {
  readonly at = [0, 0, 0];
  /** De 0 a 1 enquanto o pé segue o corpo; 1 = solto. */
  yaw = 0;
  locked = false;
  private gap = [0, 0, 0, 0];
  private air = 1;
  private span = 0.3;
  private lift = 0;
  get stepping() {
    return this.air < 1;
  }
  reset() {
    this.locked = false;
    this.air = 1;
    this.gap.fill(0);
  }
  /**
   * @param want onde o gesto quer o tornozelo (m, no mundo) @param yaw para onde a ponta do pé olha
   * @param floor a altura do tornozelo com a sola no chão
   */
  step(
    dt: number,
    want: readonly number[],
    yaw: number,
    down: boolean,
    floor: number,
    wait: boolean,
  ) {
    const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    if (this.locked) {
      const off = Math.hypot(this.at[0] - want[0], this.at[2] - want[2]),
        spin = Math.abs(turn(this.yaw - yaw));
      const far = off > 0.045 || spin > 0.24;
      if (!down || (far && (!wait || off > 0.16))) {
        this.locked = false;
        this.gap = [
          this.at[0] - want[0],
          this.at[1] - want[1],
          this.at[2] - want[2],
          turn(this.yaw - yaw),
        ];
        this.air = 0;
        this.lift = down ? Math.min(0.055, 0.02 + off * 0.3) : 0;
        this.span = down ? 0.3 + Math.min(0.14, off) : 0.16;
      } else {
        this.at[1] += (floor - this.at[1]) * Math.min(1, dt * 14);
        return;
      }
    }
    this.air = Math.min(1, this.air + dt / this.span);
    const e = 1 - ease(this.air),
      hop = Math.sin(Math.PI * this.air) * this.lift;
    for (let k = 0; k < 3; k++) this.at[k] = want[k] + this.gap[k] * e;
    this.at[1] = Math.max(floor, this.at[1] + hop);
    this.yaw = yaw + this.gap[3] * e;
    if (down && this.air >= 1) this.locked = true;
  }
}

/** Na página do Claude os binários viajam como texto (ver tools/pagina.mjs). */
const asText = import.meta.env?.MODE === "claude";
/** Os bytes de um arquivo de `public/turma`. */
export async function turma(file: string): Promise<ArrayBuffer> {
  const reply = await fetch(
    served("turma/" + (asText ? file.replace(/\.\w+$/, ".json") : file)),
  );
  if (!reply.ok) throw new Error(`${file}: ${reply.status}`);
  if (!asText) return reply.arrayBuffer();
  const text = atob(JSON.parse(await reply.text())),
    bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}
export async function unzip(file: ArrayBuffer): Promise<Uint8Array> {
  // Há hospedagem que entrega o arquivo já descompactado: aí é só usar.
  const raw = new Uint8Array(file);
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) return raw;
  if (typeof DecompressionStream === "undefined") {
    const { gunzipSync } =
      await import("three/examples/jsm/libs/fflate.module.js");
    return gunzipSync(raw);
  }
  const flow = new Blob([file])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(flow).arrayBuffer());
}
