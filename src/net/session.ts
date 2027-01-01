import { dial, HALL, type Dial, type Link } from "./link.ts";
import {
  blank,
  cleanNick,
  FACES,
  noStats,
  read,
  VERSION,
  write,
  type Emote,
  type Packet,
  type Stage,
  type Way,
  type Word,
} from "./packet.ts";
import {
  cast,
  chair,
  cleanCode,
  follow,
  gather,
  newest,
  playerId,
  present,
  roomCode,
  seat,
  validCode,
  verdict,
  type Verdict,
} from "./party.ts";

/** O que a tela mostra de cada pessoa na sala. */
export interface Seat {
  id: string;
  nick: string;
  face: number;
  me: boolean;
  host: boolean;
  away: boolean;
  /** Já está no andar; os outros ainda escolhem. */
  playing: boolean;
  /** O gesto que está fazendo; `n` muda a cada pedido. */
  emote?: { kind: Emote; n: number };
}
export interface OpenRoom {
  code: string;
  nick: string;
  players: number;
  playing: boolean;
}
export type Trouble = "" | "offline" | "closed" | "empty" | "full" | "lost";
export interface RoomView {
  phase: "off" | "joining" | "in";
  trouble: Trouble;
  kind: Link["kind"] | "";
  code: string;
  me: string;
  host: boolean;
  seats: Seat[];
  /** Andar que o anfitrião escolheu para começar. */
  floor: number;
  stage: Stage | null;
  /** A partida já corre e eu ainda não entrei nela. */
  waiting: boolean;
  open: OpenRoom[];
}
const idle: RoomView = {
  phase: "off",
  trouble: "",
  kind: "",
  code: "",
  me: "",
  host: false,
  seats: [],
  floor: 0,
  stage: null,
  waiting: false,
  open: [],
};
/** O que o jogo faz pela sala. */
export interface Table {
  /** Uma semente em que todos os andares saem iguais para todo mundo. */
  deal(): number;
  /** A sala mudou de andar (ou voltou para a escolha). */
  play(stage: Stage): void;
  /** Saímos da sala. */
  over(): void;
}

/** Quanto o elevador espera, cheio, antes de descer. */
export const RIDE = 2.6;
/** Quanto a derrota fica na tela antes de recomeçar o andar. */
export const LOST = 5;
/** Depois de a ligação voltar, quanto espero os outros reaparecerem. */
export const SETTLE = 2.5;
/**
 * Todos mandam ao menos um resumo por segundo. Quem fica mudo por mais que isto
 * travou ou caiu sem avisar, e sai da conta até dar notícia de novo.
 */
export const SILENCE = 7;
/** Um gesto de cada vez, e por quanto tempo ele é contado a quem chega. */
export const EMOTE_GAP = 1;
const EMOTE_TOLD = 4;
/** Montando o andar o computador engasga; escondida, a aba quase não acorda. */
const BUSY = 25,
  ASLEEP = 90;
const SEEK = 2.8;
export const running = (how: Way | undefined) =>
  how === "start" || how === "next" || how === "again";

const slots = { nick: "neon-pulse-nick", face: "neon-pulse-face" };
const recall = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

/**
 * A sala vista de um computador: guarda quem está nela, manda o meu resumo e,
 * quando é a minha vez de ser anfitrião, muda o andar. A tela lê `view`; o jogo
 * escreve em `word` e lê `seats`.
 */
export class Session {
  /** O que conto de mim. O jogo escreve direto e chama `touch` se tem pressa. */
  word: Word = blank("", 0);
  seats: Word[] = [];
  /** Personagem de cada um, já sem repetição. */
  faces = new Map<string, number>();
  stage: Stage | null = null;
  /** Quando o último resumo de cada pessoa chegou, no relógio daqui (s). */
  heardAt = new Map<string, number>();
  verdict: Verdict = "on";
  /** Há quantos segundos o veredito é este. */
  since = 0;
  /** Falso enquanto a minha ligação com a sala está caída. */
  linked = true;

  private link?: Link;
  private hall?: Link;
  private table?: Table;
  private snapshot: RoomView = idle;
  private last = JSON.stringify(idle);
  private listeners = new Set<() => void>();
  private phase: RoomView["phase"] = "off";
  private trouble: Trouble = "";
  private code = "";
  private others: Word[] = [];
  private known = new WeakMap<object, Word | null>();
  private urgent = true;
  private sentAt = -9;
  private sentText = "";
  private seekFrom = 0;
  private aboard = true;
  private request = 0;
  private timer?: ReturnType<typeof setInterval>;
  private verdictAt = 0;
  private cutAt = -9;
  /** A última vez que este computador olhou a sala. */
  private awakeAt = -9;
  private beat = 0;
  private clashAt = 0;
  private emoteAt = -9;
  private emoteCount = 0;
  private hallNote = "";
  private dial: Dial;
  private clock: () => number;

  constructor(
    dialer: Dial = dial,
    clock: () => number = () => performance.now() * 0.001,
  ) {
    this.dial = dialer;
    this.clock = clock;
    this.word.nick = cleanNick(recall(slots.nick)).trim();
    const face = Number(recall(slots.face) || "x");
    this.word.face =
      Number.isInteger(face) && face >= 0 && face < FACES
        ? face
        : Math.floor(Math.random() * FACES);
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  view = () => this.snapshot;
  get nick() {
    return this.word.nick;
  }
  get face() {
    return this.faces.get(this.word.id) ?? this.word.face;
  }
  get inRoom() {
    return this.phase === "in";
  }
  /** Jogando num andar da sala, e não na escolha. */
  get playing() {
    return this.phase === "in" && this.aboard && running(this.stage?.how);
  }
  get chair() {
    return chair(this.seats)?.id === this.word.id;
  }
  attach(table: Table) {
    this.table = table;
    // O jogo pode terminar de carregar com a partida já correndo.
    if (this.playing) table.play(this.stage!);
  }

  rename(raw: string) {
    this.word.nick = cleanNick(raw);
    keep(slots.nick, this.word.nick.trim());
    this.touch();
    this.show();
  }
  choose(face: number) {
    if (this.playing || face < 0 || face >= FACES) return;
    if (this.seats.some((w) => w.id !== this.word.id && this.faces.get(w.id) === face))
      return;
    this.word.face = face;
    keep(slots.face, String(face));
    this.touch();
    this.tick();
    this.show();
  }
  pickFloor(floor: number) {
    if (!this.chair) return;
    this.word.floor = floor;
    this.touch();
    this.show();
  }

  /** Faz um gesto na sala. Falso se ainda é cedo ou se a partida já corre. */
  emote(kind: Emote) {
    const now = this.clock();
    if (this.phase !== "in" || this.playing || now - this.emoteAt < EMOTE_GAP)
      return false;
    this.emoteAt = now;
    this.emoteCount = (this.emoteCount % 1e6) + 1;
    this.word.emote = { kind, n: this.emoteCount };
    this.touch();
    this.show();
    return true;
  }

  /** Escuta as salas abertas enquanto a pessoa está na tela do multiplayer. */
  async browse(on: boolean) {
    if (!on) {
      if (this.phase === "off") this.closeHall();
      return;
    }
    if (this.hall) return;
    try {
      const hall = await this.dial(HALL);
      if (this.hall) return hall.leave();
      this.hall = hall;
      hall.onChange(() => this.show());
      hall.onLost((why) => {
        if (this.hall !== hall) return;
        this.closeHall();
        if (this.phase === "off" && !this.trouble) this.quit(why);
      });
      if (!this.hall) return;
      this.wind();
      this.show();
    } catch (e) {
      if (this.phase === "off" && !this.trouble) this.fail(e);
    }
  }
  private closeHall() {
    this.hall?.leave();
    this.hall = undefined;
    this.hallNote = "";
  }

  host = () => this.enter(roomCode(), false);
  join = (raw: string) => {
    const code = cleanCode(raw);
    if (!validCode(code)) {
      this.trouble = "empty";
      this.code = code;
      this.show();
      return Promise.resolve();
    }
    return this.enter(code, true);
  };
  private async enter(code: string, guest: boolean) {
    if (this.phase !== "off") this.quit("");
    const request = ++this.request,
      { nick, face } = this.word;
    this.word = blank(playerId(), Date.now());
    this.word.nick = nick.trim() || "Jogador";
    this.word.face = face;
    Object.assign(this, {
      phase: "joining",
      trouble: "",
      code,
      aboard: true,
      stage: null,
      seats: [],
      others: [],
      verdict: "on",
      linked: true,
    });
    this.cutAt = -9;
    this.awakeAt = this.clock();
    this.faces.clear();
    this.heardAt.clear();
    this.show();
    let link: Link;
    try {
      link = await this.dial(code);
    } catch (e) {
      if (request === this.request) this.fail(e);
      return;
    }
    if (request !== this.request) return link.leave();
    this.link = link;
    link.onChange(() => this.hear());
    link.onLost((why) => {
      if (this.link === link) this.quit(why);
    });
    if (this.link !== link) return;
    this.seekFrom = this.clock();
    if (!guest) this.phase = "in";
    void this.browse(true);
    this.wind();
    this.hear();
    this.tick();
  }
  private fail(e: unknown) {
    const why = (e as Error)?.message;
    this.quit(why === "closed" ? "closed" : "offline");
  }
  leave = () => this.quit("");
  private quit(trouble: Trouble) {
    const was = this.phase;
    this.request++;
    this.link?.leave();
    this.link = undefined;
    this.phase = "off";
    this.trouble = trouble;
    this.stage = null;
    this.seats = [];
    this.others = [];
    this.word.stage = this.word.pose = this.word.work = this.word.foes = null;
    this.announce();
    if (was === "in") this.table?.over();
    if (!this.hall) this.unwind();
    this.show();
  }
  private wind() {
    this.timer ??= setInterval(() => this.tick(), 50);
  }
  private unwind() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
  dispose() {
    this.quit("");
    this.closeHall();
    this.unwind();
  }

  /** Mando já, sem esperar a próxima volta. */
  touch() {
    this.urgent = true;
  }
  /** O anfitrião começa a descida, no andar que escolheu. */
  start = () => {
    if (!this.chair || running(this.stage?.how) || !this.table) return;
    this.word.stats = noStats();
    this.enact({
      n: (this.stage?.n ?? 0) + 1,
      seed: this.table.deal(),
      floor: this.word.floor,
      how: "start",
    });
  };
  /** De volta à escolha de personagem, todo mundo junto. */
  regroup = () => {
    if (!this.chair || !this.stage) return;
    this.enact({ ...this.stage, n: this.stage.n + 1, how: "lobby" });
  };
  /** Quem chegou no meio entra na partida que está correndo. */
  board = () => {
    this.aboard = true;
    this.word.stats = noStats();
    this.tick();
  };
  private enact(stage: Stage) {
    this.stage = stage;
    const w = this.word;
    w.stage = stage;
    w.life = "up";
    w.inside = w.safe = false;
    w.falls = w.pulse = 0;
    w.raising = w.foes = w.pose = w.call = w.emote = null;
    w.raised = [];
    w.work = running(stage.how) ? gather(stage.n, []) : null;
    w.loading = running(stage.how);
    this.verdict = "on";
    this.verdictAt = this.clock();
    this.touch();
    this.gatherSeats();
    this.table?.play(stage);
    this.show();
  }

  private hear() {
    const link = this.link;
    if (!link) return;
    const now = this.clock();
    // Se quem travou fui eu, os resumos velhos são culpa minha: espero os novos.
    if (now - this.awakeAt > 2) this.cutAt = now;
    this.awakeAt = now;
    this.others = [];
    for (const raw of link.others()) {
      if (typeof raw !== "object" || raw === null) continue;
      let word = this.known.get(raw);
      if (word === undefined) {
        word = read(raw);
        this.known.set(raw, word);
        if (word) this.heardAt.set(word.id, now);
      }
      if (!word || word.id === this.word.id) continue;
      const quiet = now - Math.max(this.heardAt.get(word.id) ?? now, this.cutAt);
      if (quiet < (word.away ? ASLEEP : word.loading ? BUSY : SILENCE))
        this.others.push(word);
    }
    this.gatherSeats();
  }
  private gatherSeats() {
    this.seats = seat(
      this.phase === "in" ? [this.word, ...this.others] : this.others,
    );
    const faces = cast(this.seats);
    this.faces.clear();
    this.seats.forEach((w, i) => this.faces.set(w.id, faces[i]));
  }

  tick = () => {
    const now = this.clock();
    if (this.phase === "joining" && this.link) this.seek(now);
    if (this.phase !== "in" || !this.link) {
      this.announce();
      return this.show();
    }
    this.linked = this.link.live?.() ?? true;
    if (!this.linked) this.cutAt = now;
    this.word.away = typeof document !== "undefined" && document.hidden;
    // Também sem novidade nenhuma: é o silêncio que conta quem travou.
    this.hear();
    if (!this.seats.some((w) => w.id === this.word.id))
      return this.quit("full");
    // Dois quiseram o mesmo personagem: quem perdeu adota o que lhe coube.
    const mine = this.faces.get(this.word.id)!;
    if (mine === this.word.face) this.clashAt = 0;
    else if (!this.clashAt) this.clashAt = now;
    else if (now - this.clashAt > 0.6) this.word.face = mine;

    const next = newest(this.stage, this.others);
    if (next && (!this.stage || next.n > this.stage.n || next.seed !== this.stage.seed)) {
      if (!running(next.how)) this.aboard = true;
      if (this.aboard) {
        if (next.how === "start") this.word.stats = noStats();
        this.enact(next);
      } else this.stage = next;
    } else if (this.aboard && this.stage && !this.word.stage) this.enact(this.stage);
    // Quem chega depois não vê de novo um gesto que já acabou.
    if (this.word.emote && now - this.emoteAt > EMOTE_TOLD) this.word.emote = null;
    if (this.playing) this.judge(now);
    this.announce();
    this.post(now);
    this.show();
  };
  /** Procura quem já está na sala antes de aparecer nela. */
  private seek(now: number) {
    this.hear();
    const waited = now - this.seekFrom;
    if (!this.others.length) {
      if (waited > SEEK) this.quit("empty");
      return;
    }
    if (waited < 0.35) return;
    if (this.seats.length >= 4) return this.quit("full");
    // Relógios de computadores diferentes não batem: entro depois do último.
    this.word.since = Math.max(
      Date.now(),
      ...this.others.map((w) => w.since + 1),
    );
    this.phase = "in";
    const stage = newest(null, this.others);
    this.aboard = !running(stage?.how);
    this.stage = this.aboard ? null : stage;
    this.touch();
  }
  private judge(now: number) {
    // Sem ligação só vejo a mim: o que eu decidisse valeria para todo mundo.
    const settled = now - this.cutAt > SETTLE,
      stage = this.stage!,
      call = settled ? verdict(this.seats, stage.n) : "on";
    if (call !== this.verdict) {
      this.verdict = call;
      this.verdictAt = now;
    }
    this.since = now - this.verdictAt;
    if (call === "on" || !this.chair) return;
    if (this.since > (call === "ride" ? RIDE : LOST))
      this.enact(follow(stage, call, 7));
  }
  /** Quem está de fato no andar comigo, eu incluído. */
  get here() {
    return present(this.seats, this.stage?.n ?? -1);
  }

  private post(now: number) {
    const w = this.word,
      gap = now - this.sentAt;
    if (!this.urgent && gap < 0.062) return;
    // Parado e sem novidade, um resumo por segundo mostra que ainda estou aqui.
    const packet = write(w),
      text = JSON.stringify({
        ...packet,
        p: Array.isArray(packet.p) && packet.p.slice(1),
      });
    if (!this.urgent && gap < 1 && text === this.sentText) return;
    this.sentText = text;
    this.urgent = false;
    this.sentAt = now;
    // Um resumo igual ao anterior pode nem ser entregue: o contador o faz novo.
    this.beat = (this.beat + 1) % 1000;
    this.link!.send({ ...packet, b: this.beat });
  }

  /** Conta no corredor que a sala existe, para quem estiver no menu entrar. */
  private announce() {
    const hall = this.hall;
    if (!hall) return;
    const listed = this.phase === "in" && this.chair,
      note: Packet = listed
        ? {
            v: VERSION,
            h: this.code,
            o: this.word.nick,
            m: this.seats.length,
            g: running(this.stage?.how) ? 1 : 0,
          }
        : { v: VERSION, h: "", o: "", m: 0, g: 0 },
      now = this.clock(),
      // A aba esquecida some do corredor: quem escuta exige um sinal recente.
      text = JSON.stringify(note) + (hall.kind === "tabs" ? Math.floor(now / 2) : "");
    if (text === this.hallNote) return;
    this.hallNote = text;
    hall.send(note);
  }
  private openRooms(): OpenRoom[] {
    if (!this.hall || this.phase === "in") return [];
    const rooms = new Map<string, OpenRoom>();
    for (const raw of this.hall.others()) {
      const r = raw as Packet;
      if (r.v !== VERSION || typeof r.h !== "string" || !validCode(r.h)) continue;
      const players = Number(r.m);
      if (!Number.isInteger(players) || players < 1 || players > 4) continue;
      rooms.set(r.h, {
        code: r.h,
        nick: (typeof r.o === "string" ? cleanNick(r.o).trim() : "") || "Jogador",
        players,
        playing: r.g === 1,
      });
    }
    return [...rooms.values()].slice(0, 6);
  }
  private show() {
    const boss = chair(this.seats)?.id,
      view: RoomView = {
        phase: this.phase,
        trouble: this.trouble,
        kind: this.link?.kind ?? this.hall?.kind ?? "",
        code: this.code,
        me: this.word.id,
        host: this.phase === "in" && boss === this.word.id,
        seats:
          this.phase !== "in"
            ? []
            : this.seats.map((w) => ({
                id: w.id,
                nick: w.nick || "Jogador",
                face: this.faces.get(w.id) ?? w.face,
                me: w.id === this.word.id,
                host: w.id === boss,
                away: w.away,
                playing: running(w.stage?.how),
                ...(w.emote && !running(w.stage?.how) && { emote: w.emote }),
              })),
        floor: chair(this.seats)?.floor ?? this.word.floor,
        stage: this.stage,
        waiting: this.phase === "in" && !this.aboard && running(this.stage?.how),
        open: this.openRooms(),
      },
      text = JSON.stringify(view);
    if (text === this.last) return;
    this.last = text;
    this.snapshot = view;
    this.listeners.forEach((fn) => fn());
  }
}
