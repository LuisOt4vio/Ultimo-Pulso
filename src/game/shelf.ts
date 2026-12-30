import { cutClip, type Clip } from "./audioAssets.ts";
import { served } from "./served.ts";
import { beds, shots } from "./shelfTable.ts";

// Os sons gravados do jogo: dois arquivos montados por tools/sons e recortados aqui.
// Quem toca pede pelo nome; se o arquivo não vier, o motor volta para a síntese.
export type Shot = keyof typeof shots;
export type Bed = keyof typeof beds;
/** Onde o ar passa em "rush", em segundos: antes disso ele só cresce. */
export const RUSH = 0.47;

/** O instante da claquete, que cada decodificador atrasa um pouco à sua maneira. */
export function clap(data: Float32Array, rate: number) {
  let at = 0;
  for (let i = 1; i < rate * 0.21; i++)
    if (Math.abs(data[i]) > Math.abs(data[at])) at = i;
  return at / rate;
}

type Desk = Pick<BaseAudioContext, "createBuffer">;
export function cutShots(c: Desk, file: AudioBuffer) {
  const data = file.getChannelData(0),
    rate = file.sampleRate,
    zero = clap(data, rate);
  return new Map(
    Object.entries(shots).map(([name, [start, long]]) => {
      const from = Math.round((zero + start) * rate),
        buffer = c.createBuffer(1, Math.ceil(long * rate), rate);
      buffer.getChannelData(0).set(data.subarray(from, from + buffer.length));
      return [name as Shot, buffer];
    }),
  );
}
export function cutBeds(c: Desk, file: AudioBuffer) {
  const zero = clap(file.getChannelData(0), file.sampleRate);
  return new Map(
    Object.entries(beds).map(([name, [start, long, rms, seam]]) => [
      name as Bed,
      cutClip(c, file, [zero + start, long, rms, seam], true, 0.68)[0] as Clip,
    ]),
  );
}

const open = async (name: string, rate: number) => {
  const r = await fetch(served(`audio/${name}.mp3`));
  if (!r.ok) throw Error(name);
  const desk = new OfflineAudioContext(1, 1, rate);
  return [desk, await desk.decodeAudioData(await r.arrayBuffer())] as const;
};
let first: Promise<ReadonlyMap<Shot, AudioBuffer>> | undefined,
  second: Promise<ReadonlyMap<Bed, Clip>> | undefined;
/** Os efeitos, lidos uma vez só: o jogo, o menu e os Ajustes usam os mesmos. */
export const openShots = () =>
  (first ??= open("efeitos", 44100)
    .then(([c, file]) => cutShots(c, file))
    .catch(() => new Map()));
/** Os fundos e os sons distantes. */
export const openBeds = () =>
  (second ??= open("fundos", 24000)
    .then(([c, file]) => cutBeds(c, file))
    .catch(() => new Map()));
