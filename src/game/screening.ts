import * as T from "three";
import { AudioEngine } from "./AudioEngine";
import { dice } from "./cast";
import { CALM, CURTAIN, LEAD, campaign, clips, marks, runtime, type Clip, type Mark } from "./clips";
import { chaseTrack } from "./coldOpen";
import type { GameScene } from "./GameScene";
import { SCARE_PRELUDE } from "./horror";
import { initial } from "./hud";
import { onStage } from "./mauler";
import { at, index, loadFloor, start } from "./maze";
import { shots } from "./prologue";
import { carved } from "./quarry";
import { reels } from "./recall";
import { prefs } from "./settings";
import { crossing, outcome, persist, type Line } from "./story";
import { AHEAD, pace } from "./sync";
import { Theatre } from "./theatre";

/** Folga no fim: a cena para antes de o jogo seguir para a próxima. */
const EDGE = 1e-3;
/** A planta em que as cenas de corredor acontecem. */
const MAP = 6001;
const nap = () => new Promise((r) => requestAnimationFrame(r));
/** O último da lista que já começou em `t`. */
const latest = (starts: number[], t: number) =>
  Math.max(0, starts.filter((at) => at <= t).length - 1);

/** Um aparelho de som desligado: aceita tudo e não toca nada. */
const mute = (line: AudioEngine["line"]) =>
  new Proxy({} as AudioEngine, {
    get: (_, key) => (key === "line" ? line : () => undefined),
  });

/**
 * Passa as cenas do jogo de verdade, uma por vez, com pausa, câmera lenta e volta
 * no tempo. O relógio do jogo fica na mão daqui: nada anda sem `step`. Só existe
 * em desenvolvimento, por isso mexe direto no que a GameScene guarda para si.
 */
export class Projector {
  clip?: Clip;
  marks: Mark[] = [];
  length = 0;
  playing = false;
  ready = false;
  loop = false;
  speed = 1;
  sound = true;
  /** Muda a cada recomeço: as telas por cima da cena remontam. */
  run = 0;
  /** Chamado quando algo da lista acima muda. */
  onchange = () => {};

  /** Relógio que o jogo enxerga, em milissegundos. */
  private now = 1000;
  private real = 0;
  private turn = 0;
  private engine?: AudioEngine;
  private silent = mute((speaker, text) => this.spoken(speaker, text));
  /** O zero da morte no relógio do som, enquanto ele estiver no lugar. */
  private zero?: number;
  /** O som saiu do lugar (câmera lenta, salto): precisa recomeçar. */
  private stale = false;
  /** Sons agendados de uma vez só, para poder calar no meio. */
  private booked = new Set<AudioScheduledSourceNode>();
  private booking = false;
  private lines: Line[] = [];
  /** Tempo já passado na tela do final. */
  private curtain = 0;
  private from = 0;
  private cued = false;
  private luck = dice(1);

  constructor(private game: GameScene) {
    const g = game;
    // Aqui o teclado e o mouse são da sala, e o jogo não pausa sozinho.
    window.removeEventListener("keydown", g["down"]);
    window.removeEventListener("keyup", g["up"]);
    window.removeEventListener("blur", g["pause"]);
    document.removeEventListener("fullscreenchange", g["fullscreenChange"]);
    g["canvas"].removeEventListener("click", g["clickCanvas"]);
    g["pacer"]["draw"] = this.tick;
    // Fim da viagem: a sala para aqui, ou mostra a tela do final.
    g["completeFloor"] = () => {
      if (this.clip?.kind !== "ending") return;
      g["ui"].scene = false;
      g["closeTheatre"]();
      g["ui"].status = "win";
      g["send"]();
    };
    window.addEventListener("resize", this.redraw);
  }
  dispose() {
    this.turn++;
    window.removeEventListener("resize", this.redraw);
    this.engine?.dispose();
  }

  /** Onde a cena está, em segundos. */
  get time() {
    const g = this.game;
    switch (this.clip?.kind) {
      case "opening":
        return g["intro"].elapsed;
      case "memory":
        return g["recall"].elapsed;
      case "ride":
      case "ending":
        return g["rideTime"] + this.curtain;
      case "death":
        return Math.max(0, this.dying - g["ui"].captureLead + LEAD);
      case "scare":
        return g["time"] - this.from;
      default:
        return 0;
    }
  }
  private get dying() {
    return (this.now - this.game["capturedAt"]) / 1000;
  }
  /** O relógio das animações de CSS que ficam por cima da cena, em milissegundos. */
  get overlay() {
    return (
      1000 *
      (this.clip?.kind === "death"
        ? this.dying
        : this.game["ui"].status === "win"
          ? this.curtain
          : this.time)
    );
  }

  async open(clip: Clip) {
    const turn = ++this.turn,
      g = this.game;
    this.halt();
    this.clip = clip;
    this.ready = false;
    this.marks = [];
    this.length = 0;
    this.onchange();
    // A tela de espera aparece antes do trabalho pesado.
    await nap();
    await nap();
    if (turn !== this.turn) return;
    this.listen();
    this.clear();
    const h = campaign(clip);
    persist(h);
    g["log"] = h;
    g["floor"] = clip.floor;
    const staged = clip.kind === "death" || clip.kind === "scare";
    g["mapSeed"] = MAP;
    this.reseed();
    this.fair(() => {
      if (clip.kind === "opening") this.straighten();
      if (staged || clip.kind === "opening") g["setup"]();
    });
    this.begin();
    const wait = performance.now();
    while (
      performance.now() - wait < 20000 &&
      (!g["compiled"] ||
        ((clip.kind === "death" || clip.kind === "opening") && !carved(g["body"])))
    ) {
      await nap();
      if (turn !== this.turn) return;
    }
    await this.voices(clip);
    if (turn !== this.turn) return;
    g["stageReady"] = true;
    this.length = runtime(clip) || this.schedule();
    if (this.marks.length === 0) this.marks = marks(clip);
    this.ready = true;
    this.seek(0);
    this.play();
  }

  /** Espera as gravações: sem elas a morte cai no som de reserva. */
  private async voices({ kind, floor }: Clip) {
    const real = this.engine,
      since = performance.now();
    if (!real) return;
    const here = () =>
      kind === "ride" || kind === "ending"
        ? // As falas gravadas decidem quanto a viagem dura.
          real["clips"].size >= 4
        : kind === "memory" || (real["loaded"] && real["assets"].has("scare"));
    while (!here() && performance.now() - since < 6000) await nap();
    if (kind === "death" || kind === "opening")
      await Promise.race([real.tune(floor), new Promise((r) => setTimeout(r, 3000))]);
  }

  play() {
    if (!this.ready) return;
    this.listen();
    if (this.time >= this.length - 0.02) this.seek(0);
    this.playing = true;
    this.tune();
    // Do começo, os sons são marcados todos de novo, junto com a imagem.
    if (this.time < 0.02) this.begin();
    this.onchange();
  }
  pause() {
    this.playing = false;
    this.engine?.pause();
    this.onchange();
  }
  setSpeed(speed: number) {
    this.speed = speed;
    this.tune();
    this.onchange();
  }
  setSound(on: boolean) {
    this.sound = on;
    this.tune();
    this.onchange();
  }
  /** Vai para um instante, para a frente ou para trás, e desenha esse quadro. */
  seek(to: number) {
    if (!this.ready) return;
    const g = this.game,
      goal = T.MathUtils.clamp(to, 0, this.length - EDGE);
    this.stale = true;
    g["audio"] = this.silent;
    this.blind(() => {
      if (goal < this.time || goal - this.time > 1.5) this.rewind(goal);
      for (let i = 0; i < 6000 && goal - this.time > 1e-4; i++)
        this.step(Math.min(1 / 60, goal - this.time));
    });
    this.redraw();
    if (this.playing) this.tune();
    this.onchange();
  }
  /** Um quadro para a frente ou para trás, parado. */
  nudge(frames: number) {
    if (this.playing) this.pause();
    this.seek(this.time + frames / 60);
  }

  // ——— Sorteio ———
  /**
   * Tremor, falha de luz e respingo saem de sorteio. Aqui ele é sempre o mesmo:
   * o quadro de 1,50 s de uma anotação é igual toda vez, em qualquer computador.
   */
  private fair(run: () => void) {
    const native = Math.random;
    Math.random = this.luck;
    try {
      run();
    } finally {
      Math.random = native;
    }
  }
  private reseed() {
    this.luck = dice(1 + clips.indexOf(this.clip!));
  }

  // ——— Relógio ———
  private tick = (now: number) => {
    const dt = Math.min(0.1, (now - this.real) / 1000);
    this.real = now;
    if (!this.ready || !this.playing || dt <= 0) return;
    const left = this.length - EDGE - this.time,
      step = this.paced(dt * this.speed);
    if (step < left) return this.step(step);
    if (left > 0) this.step(left);
    if (this.loop) {
      this.seek(0);
      this.play();
    } else this.pause();
  };
  /** A morte anda pelo relógio do som, como no jogo; o bote já faz isso sozinho. */
  private paced(step: number) {
    if (this.zero === undefined || this.game["audio"] !== this.engine) return step;
    const heard = this.engine?.heard(this.zero);
    return pace(step, heard === undefined ? undefined : heard + AHEAD - this.dying - step);
  }
  private step(dt: number) {
    this.fair(() => this.advance(dt));
  }
  private advance(dt: number) {
    const g = this.game;
    g["last"] = this.now;
    this.now += dt * 1000;
    if (g["ui"].status === "win") {
      this.curtain += dt;
      return;
    }
    const before = this.lines.length - g["lines"].length;
    if (this.clip?.kind === "scare") this.scare();
    g["loop"](this.now);
    const after = this.lines.length - g["lines"].length;
    if (g["ui"].scene && !g["ui"].recall && after !== before) this.keepTime(after);
  }
  /** Roda sem desenhar: só o último quadro interessa. */
  private blind(run: () => void) {
    const g = this.game,
      draw = g["drawFrame"];
    g["drawFrame"] = () => {};
    try {
      run();
    } finally {
      g["drawFrame"] = draw;
    }
  }
  private redraw = () => {
    const g = this.game;
    if (!this.ready) return;
    g["darkDrawn"] = false;
    switch (this.clip?.kind) {
      case "opening":
        return g["playFilm"](g["intro"].elapsed, 0, true);
      case "death":
        if (this.dying < 0.15) return this.lastSight();
        return g["renderCapture"](this.dying);
      case "scare":
        return g["render"]();
      default:
        if (g["theatre"]) g["drawTheatre"]();
    }
  };

  // ——— Preparar e recomeçar ———
  /** Desliga a cena anterior sem deixar nada dela no jogo. */
  private clear() {
    const g = this.game;
    g["film"] = g["kill"] = undefined;
    g["capturedAt"] = 0;
    for (const f of g["foes"]) if (f) f.state.maul = undefined;
    g["strike06"]();
    g["closeTheatre"]();
    g["cancelSusto"]();
    g["keys"].clear();
    this.curtain = 0;
    this.lines = [];
  }
  private halt() {
    this.playing = false;
    this.hush();
    this.engine?.pause();
  }
  /** Em algumas plantas a reta da abertura está lacrada: sorteia outra. */
  private straighten() {
    const g = this.game;
    for (let i = 0; i < 40; i++) {
      loadFloor(0, g["mapSeed"]);
      if (chaseTrack()) return;
      g["mapSeed"] = Math.floor(Math.random() * 0xffffffff) + 1;
    }
  }
  /** Põe a cena no zero. */
  private begin() {
    this.reseed();
    this.now = 1000;
    this.fair(() => this.raise());
  }
  private raise() {
    const g = this.game,
      clip = this.clip!,
      { floor } = clip,
      log = g["log"];
    if (clip.kind !== "opening" || !g["set06"]) this.clear();
    g["last"] = this.now;
    g["ui"] = {
      ...initial,
      floor,
      status: "play",
      evidence: log.saved,
      burned: log.burned,
      shared: log.shared,
      opening: clip.kind === "opening",
    };
    this.run++;
    this.booking = true;
    switch (clip.kind) {
      case "opening":
        if (g["set06"]) this.rewind(0);
        else g["openFilm"]((g["track06"] = chaseTrack())!);
        break;
      case "memory":
        g["theatre"] = new Theatre(g["light"].castShadow);
        g["stageReady"] = true;
        Object.assign(g["recall"], { floor, elapsed: 0, shot: -1, hold: 0, black: 1, flash: 0 });
        g["ui"].recall = g["ui"].scene = true;
        g["theatre"].playMemory(floor);
        g["warmTheatre"]();
        g["audio"]?.lift();
        g["audio"]?.recallBed(floor);
        break;
      case "ride":
      case "ending":
        this.board();
        break;
      case "death":
        this.corner();
        break;
      case "scare":
        this.wander();
    }
    if (this.ready) g["stageReady"] = true;
    this.booking = false;
    g["send"]();
  }
  /** Volta para o ponto barato mais perto antes de `goal`. */
  private rewind(goal: number) {
    const g = this.game,
      { kind, floor } = this.clip!;
    if (kind === "opening" || kind === "memory") {
      const film = kind === "opening",
        clock = film ? g["intro"] : g["recall"],
        list = film ? shots : reels[floor].shots,
        shot = list[latest(list.map((s) => s.start), goal)];
      // A fala começa com a tomada; o corpo do monstro só precisa do último segundo.
      Object.assign(clock, { elapsed: shot.start, shot: -1, hold: 0 });
      g["rehearsed"] = true;
      g["filmAt"] = shot.start - 1e-3;
      this.step(0);
      clock.elapsed = Math.max(shot.start, film ? goal - 1 : goal);
      g["filmAt"] = clock.elapsed;
      this.step(0);
    } else if (kind === "ride" || kind === "ending") {
      if (g["ui"].status === "win" || !g["theatre"]) this.begin();
      this.speak(latest(this.marks.map((m) => m.at), goal));
    } else this.begin();
  }

  // ——— Elevador e finais ———
  private board() {
    const g = this.game;
    g["theatre"] = new Theatre(g["light"].castShadow);
    g["stageReady"] = true;
    g["ui"].scene = true;
    if (this.clip!.kind === "ending") g["ui"].ending = outcome(g["log"]);
    this.lines = crossing(this.clip!.floor, g["log"], g["session"]());
    g["lines"] = [...this.lines];
    g["crossingLength"] = this.lines.length;
    g["time"] = this.from = 100;
    g["audio"]?.lift();
    g["ride"]();
    this.keepTime(1);
  }
  /** Quanto dura uma fala gravada; as outras só têm o bipe das letras. */
  private spoken(speaker: string, text: string) {
    const real = this.engine;
    if (!real) return 0;
    const reader = {
      voice: (name?: string) => (name && real["clips"].get(name)?.duration) || 0,
    };
    return real.line.call(reader as AudioEngine, speaker, text);
  }
  /** Mede as falas uma vez; depois disso elas caem sempre no mesmo instante. */
  private schedule() {
    const g = this.game;
    let t = 0;
    g["audio"] = this.silent;
    this.marks = this.lines.map((line, i) => {
      const mark = { at: t, label: line[1] };
      g["time"] = this.from + t;
      g["present"](...line);
      t = g["until"] - this.from;
      if (i === this.lines.length - 1) this.length = t;
      return mark;
    });
    const end = this.length;
    this.speak(0);
    return this.clip!.kind === "ending" ? end + CURTAIN : end;
  }
  /** A fala na tela vai até a marca da próxima. */
  private keepTime(said: number) {
    if (!this.marks.length) return;
    const next = this.marks[said]?.at ?? this.length - (this.clip!.kind === "ending" ? CURTAIN : 0);
    this.game["until"] = this.from + next - 1e-6;
  }
  /** Pula para a fala `i`, no instante em que ela começa. */
  private speak(i: number) {
    const g = this.game,
      t = this.marks[i].at;
    g["lines"] = this.lines.slice(i);
    g["time"] = this.from + t;
    g["rideTime"] = t;
    g["nextLine"]();
    this.keepTime(i + 1);
  }

  // ——— Morte e susto ———
  /** A Kai no reto da morte, com o Firewall já em cima dela. */
  private corner() {
    const g = this.game,
      f = g["hunters"][0];
    Object.assign(g["pos"], at(start));
    const stage = g["killStage"]();
    Object.assign(g["pos"], { x: stage.x, z: stage.z });
    g["yaw"] = Math.atan2(-stage.dx, -stage.dz);
    g["pitch"] = 0;
    g["time"] = 60;
    g["ui"].act = 1;
    onStage(stage, { x: 0, y: 1.52, z: 2.2 }, f.root.position);
    f.root.rotation.set(0, Math.atan2(-stage.dx, -stage.dz), 0);
    f.next = index(f.root.position.x, f.root.position.z);
    f.wait = f.turn = 0;
    // Ele chega sempre com o mesmo passo e o mesmo fôlego.
    f.state.travel = f.state.air = 0;
    f.march(0);
    f.gait?.stand();
    // O último quadro do jogo, que fica na tela enquanto a lanterna falha.
    g["render"]();
    g["capture"]();
    g["capturedAt"] = g["dying"].now = this.now;
    this.zero = g["dying"].zero;
    g["dying"].zero = undefined;
  }
  /** O corredor antes da morte, sem a cena dela por cima. */
  private lastSight() {
    const g = this.game,
      kill = g["kill"];
    g["kill"] = g["film"] = undefined;
    g["render"]();
    g["kill"] = kill;
  }
  /** Um corredor vazio: o rosto entra sozinho, na hora marcada. */
  private wander() {
    const g = this.game;
    g["setup"]();
    g["ui"].status = "play";
    for (const f of g["hunters"]) {
      f.next = -1;
      f.root.visible = false;
    }
    const stage = g["killStage"]();
    Object.assign(g["pos"], { x: stage.x, z: stage.z });
    g["yaw"] = g["yawRef"] = Math.atan2(-stage.dx, -stage.dz);
    g["pitch"] = 0;
    g["lines"] = [];
    g["time"] = g["horrorTick"] = this.from = 60;
    // O diretor de sustos fica parado: quem manda é a linha do tempo.
    g["scareAt"] = g["apparitionAt"] = g["nextHorror"] = g["nextHint"] = Infinity;
    this.cued = false;
  }
  private scare() {
    const g = this.game;
    if (this.cued || this.time < CALM) return;
    this.cued = true;
    g["preScareUntil"] = g["scareStrikeAt"] = this.from + CALM + SCARE_PRELUDE;
  }

  // ——— Som ———
  /** O navegador só libera o som depois de um clique. */
  private listen() {
    if (this.engine || !navigator.userActivation?.hasBeenActive) return;
    const real = (this.engine = new AudioEngine()),
      c = real["c"];
    for (const make of ["createOscillator", "createBufferSource"] as const) {
      const native = c[make].bind(c) as () => AudioScheduledSourceNode;
      (c as unknown as Record<string, unknown>)[make] = () => {
        const node = native();
        if (this.booking) {
          this.booked.add(node);
          node.addEventListener("ended", () => this.booked.delete(node));
        }
        return node;
      };
    }
    real.apply(prefs());
  }
  /** Som só em velocidade normal; fora dela a imagem anda sozinha. */
  private tune() {
    const g = this.game,
      real = this.engine,
      live = !!real && this.playing && this.sound && this.speed === 1;
    g["audio"] = live ? real : this.silent;
    if (!real) return;
    if (!live) {
      this.stale = true;
      return real.pause();
    }
    if (this.stale) {
      this.hush();
      // Daqui em diante o que se ouve não é mais esta cena.
      this.zero = undefined;
      const { bout } = g["haunting"] as unknown as { bout?: { from?: number } };
      if (bout) bout.from = undefined;
      // No zero quem chama os sons é o próprio começo da cena.
      if (this.time > 0.02 && this.clip?.kind === "opening") real.introCue(g["intro"].shot);
      if (this.clip?.kind === "memory") real.recallBed(this.clip.floor);
    }
    this.stale = false;
    real.resume();
  }
  /** Cala o que ficou tocando da cena de antes. */
  private hush() {
    const real = this.engine;
    if (!real) return;
    for (const node of this.booked)
      try {
        node.stop();
      } catch {}
    this.booked.clear();
    real.voice();
    real.hushStrike(0.05);
    real.introCue(-1);
    real.recallBed(-1);
    real.resetRoomAudio();
    real.drag(0, 20, 0, false);
    const mix = real["sceneMix"].gain;
    mix.cancelScheduledValues(0);
    mix.setValueAtTime(1, real["c"].currentTime);
  }
}
