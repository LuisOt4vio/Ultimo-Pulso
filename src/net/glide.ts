/**
 * Movimento liso a partir de fotos espaçadas. Cada foto traz a hora de quem a
 * tirou; aqui ela é mostrada um pouquinho atrasada, sempre entre duas, e o
 * atraso cresce sozinho quando a rede engasga. Só contas.
 */
export class Glide {
  private shots: { t: number; v: number[] }[] = [];
  /** Diferença entre o relógio daqui e o de quem mandou, pela foto mais rápida. */
  private base = Infinity;
  private jitter = 0;
  private gap = 0.08;
  /** Quanto o que se vê está atrás do relógio de quem mandou, somado à base. */
  private shown = NaN;
  private last = 0;
  private turns: ReadonlySet<number>;
  private jump: number;

  /** `turns`: quais valores são ângulos. `jump`: metros que contam como salto. */
  constructor(turns: readonly number[] = [], jump = 5) {
    this.turns = new Set(turns);
    this.jump = jump;
  }
  get empty() {
    return !this.shots.length;
  }
  clear() {
    this.shots.length = 0;
    this.base = Infinity;
    this.shown = NaN;
    this.jitter = 0;
  }
  /** Guarda uma foto: a hora dela, a hora daqui e os valores (x e z primeiro). */
  push(t: number, now: number, v: number[]) {
    const newest = this.shots[this.shots.length - 1];
    if (newest && t <= newest.t) {
      // Relógio que voltou muito é outra partida do mesmo jogador.
      if (newest.t - t < 2) return;
      this.clear();
    }
    const lag = now - t;
    // O relógio do outro pode andar um nada mais devagar: a base sobe sem pressa.
    this.base = Math.min(this.base + 0.0004, lag);
    this.jitter = Math.max(lag - this.base, this.jitter * 0.965);
    if (newest) {
      const pause = t - newest.t;
      if (pause < 0.35) this.gap += (pause - this.gap) * 0.1;
      else {
        // Estava parado, sem nada a contar: o trecho começa agora, no compasso.
        this.shots.push({ t: t - this.gap, v: newest.v });
        this.shown = NaN;
      }
    }
    this.shots.push({ t, v });
    if (this.shots.length > 40) this.shots.shift();
  }
  /** Os valores agora, escritos em `out`. Falso se ainda não há foto. */
  read(now: number, out: number[]) {
    const { shots } = this;
    if (!shots.length) return false;
    const want =
        this.base +
        Math.min(0.42, Math.max(0.09, this.gap * 1.35 + this.jitter)),
      // Nunca corrige mais que um sexto do tempo que passou: ninguém percebe.
      step = Math.min(0.1, Math.max(0, now - this.last)) / 6;
    this.last = now;
    if (!(Math.abs(want - this.shown) < 1)) this.shown = want;
    else this.shown += Math.max(-step, Math.min(step, want - this.shown));
    // Acabaram as fotos: espera nesta, em vez de saltar quando a próxima chegar.
    const t = Math.min(now - this.shown, shots[shots.length - 1].t);
    this.shown = now - t;
    let i = shots.length - 1;
    while (i > 0 && shots[i].t > t) i--;
    if (i > 1) {
      shots.splice(0, i - 1);
      i = 1;
    }
    const a = shots[i],
      b = shots[i + 1];
    if (!b || t <= a.t) return copy(a.v, out);
    if (Math.hypot(b.v[0] - a.v[0], b.v[1] - a.v[1]) > this.jump)
      return copy(t - a.t < b.t - t ? a.v : b.v, out);
    const k = Math.min(1, (t - a.t) / (b.t - a.t));
    for (let q = 0; q < a.v.length; q++) {
      let d = b.v[q] - a.v[q];
      if (this.turns.has(q)) d = Math.atan2(Math.sin(d), Math.cos(d));
      out[q] = a.v[q] + d * k;
    }
    return true;
  }
}
function copy(from: number[], to: number[]) {
  for (let i = 0; i < from.length; i++) to[i] = from[i];
  return true;
}
