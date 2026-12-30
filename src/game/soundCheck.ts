import { audioFiles, level, prepareClips, rateOf, type Asset } from "./audioAssets";
import { loudness, prefs, type SoundChannel } from "./settings";
import { finish } from "./soundOutput";
import { served } from "./served";
import { openShots } from "./shelf";

/**
 * Amostra de cada volume dos Ajustes. Usa um contexto de som próprio: na pausa
 * o som da partida está parado e precisa continuar exatamente onde estava.
 */
type Take = [
  asset: Asset,
  clip: number,
  amount: number,
  at: number,
  long: number,
  rate?: number,
];
const takes: Partial<Record<SoundChannel, Take[]>> = {
  music: [["hunt", 0, 0.8, 0, 3]],
  ambience: [["room", 1, 0.86, 0, 3]],
  monsters: [["monster", 18, 0.95, 0, 2.2, 0.82]],
  scares: [["scare", 0, 0.6, 0, 1.7]],
  body: [
    ["steps", 0, 0.74, 0, 0.2],
    ["steps", 1, 0.74, 0.5, 0.2],
    ["steps", 2, 0.74, 1, 0.2],
    ["heart", 0, 0.6, 1.5, 0.7],
  ],
};

export class SoundCheck {
  private c = new AudioContext();
  private master = this.c.createGain();
  private limit = this.c.createDynamicsCompressor();
  private files = new Map<string, Promise<AudioBuffer>>();
  private playing: AudioScheduledSourceNode[] = [];
  private turn = 0;

  constructor() {
    this.master.connect(this.limit).connect(this.c.destination);
  }
  private file(name: string, rate = 24000) {
    let file = this.files.get(name);
    if (!file) {
      file = fetch(served("audio/" + encodeURIComponent(name)))
        .then((r) => r.arrayBuffer())
        .then((data) =>
          new OfflineAudioContext(2, 1, rate).decodeAudioData(data),
        );
      this.files.set(name, file);
    }
    return file;
  }
  private take(
    buffer: AudioBuffer,
    gain: number,
    at: number,
    long: number,
    rate = 1,
    from = 0,
    fade = Math.max(0.25, long * 0.4),
  ) {
    const c = this.c,
      source = c.createBufferSource(),
      amp = c.createGain(),
      start = c.currentTime + 0.03 + at,
      end = start + Math.min(long, (buffer.duration - from) / rate);
    source.buffer = buffer;
    source.playbackRate.value = rate;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.012);
    amp.gain.setValueAtTime(gain, Math.max(start + 0.012, end - fade));
    amp.gain.linearRampToValueAtTime(0, end);
    source.connect(amp).connect(this.master);
    source.start(start, from);
    source.stop(end);
    this.playing.push(source);
  }
  private beep(hz: number, at: number, long: number) {
    const c = this.c,
      tone = c.createOscillator(),
      amp = c.createGain(),
      t = c.currentTime + 0.03 + at;
    tone.type = "square";
    tone.frequency.value = hz;
    amp.gain.setValueAtTime(0.2, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + long);
    tone.connect(amp).connect(this.master);
    tone.start(t);
    tone.stop(t + long);
    this.playing.push(tone);
  }
  hush() {
    this.turn++;
    for (const source of this.playing) source.stop();
    this.playing.length = 0;
  }
  async play(channel: SoundChannel | "volume") {
    this.hush();
    const turn = this.turn,
      p = prefs(),
      id = channel === "volume" ? "body" : channel;
    this.master.gain.value = p.muted
      ? 0
      : 0.46 * loudness(p.volume) * loudness(p[id]);
    finish(this.master, this.limit, p);
    void this.c.resume().catch(() => {});
    try {
      if (id === "effects") {
        const shots = await openShots();
        if (turn !== this.turn) return;
        // Lanterna, marcha do gerador e faísca, na força em que tocam no jogo.
        for (const [name, amount, at] of [
          ["torch", 0.5, 0],
          ["gear", 0.36, 0.45],
          ["spark", 0.62, 0.95],
        ] as const) {
          const shot = shots.get(name);
          if (shot) this.take(shot, amount, at, shot.duration, 1, 0, 0.02);
        }
        if (!shots.size) {
          this.beep(196, 0, 0.12);
          this.beep(147, 0.15, 0.2);
        }
        return;
      }
      if (id === "voices") {
        const voice = await this.file("iris.mp3");
        if (turn === this.turn) this.take(voice, level(voice, 0.135), 0, 2.6);
        return;
      }
      for (const [asset, i, amount, at, long, rate] of takes[id] ?? []) {
        const clip = prepareClips(
          this.c,
          await this.file(audioFiles[asset], rateOf(asset)),
          asset,
        )[i];
        if (turn !== this.turn) return;
        if (clip) this.take(clip.buffer, clip.gain * amount, at, long, rate);
      }
    } catch {
      // Sem o arquivo não há amostra; o ajuste continua valendo.
    }
  }
  dispose() {
    this.hush();
    void this.c.close().catch(() => {});
  }
}
