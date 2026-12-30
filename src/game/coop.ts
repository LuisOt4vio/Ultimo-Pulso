import { crew, CROUCH, RAISE, pulseLeft } from "./crew";
import { Mates, type MatePose } from "./mates";
import { elbow, Glide } from "../net/glide";
import type { FoeShot, Life, Stage, Way, Word } from "../net/packet";
import { driver, gather, helper, lifted, present, type Verdict } from "../net/party";
import type { Session } from "../net/session";

/** Uma pessoa da turma, como a tela mostra. */
export interface MateView {
  id: string;
  nick: string;
  face: number;
  me: boolean;
  life: Life;
  /** Segundos que restam do pulso de quem caiu. */
  pulse: number;
  inside: boolean;
  away: boolean;
  loading: boolean;
  /** É atrás desta pessoa que ele está. */
  hunted: boolean;
}
/** O multiplayer na tela. O objeto só é trocado quando algo visível muda. */
export interface CoopView {
  n: number;
  how: Way;
  floor: number;
  host: boolean;
  mates: MateView[];
  life: Life;
  pulse: number;
  /** Quem está me levantando, e quanto falta (0–1). */
  helper: string;
  help: number;
  /** Quem eu posso levantar agora. */
  raise: { nick: string; k: number } | null;
  /** Rack âmbar ao alcance: 0–1 do tempo segurado; -1 sem rack. */
  rack: number;
  /** De quem ele está atrás, quando não é de mim. */
  prey: string;
  inside: number;
  standing: number;
  verdict: Verdict;
  watching: string;
  toast: { n: number; text: string; bad: boolean } | null;
  /** Segundos até poder chamar de novo. */
  hush: number;
  /** Quanto o pulso desta queda dura ao todo. */
  full: number;
  /** O menu está aberto por cima do jogo, que continua. */
  aside: boolean;
  /** Já clicou na partida pelo menos uma vez. */
  touched: boolean;
  /** A minha ligação com a sala caiu e está tentando voltar. */
  cut: boolean;
}
/** Quem ele pode caçar, com o que ele ouve e enxerga dessa pessoa. */
export interface Prey {
  id: string;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  torch: boolean;
  quiet: boolean;
  running: boolean;
  walking: boolean;
  here: number;
  /** Para onde a pessoa vai. */
  vx: number;
  vz: number;
  /** As últimas casas por onde passou. */
  past: number[];
  /** Falso para quem caiu, está na cabine ou saiu da tela. */
  fair: boolean;
}
/** Um aviso na tela, para quem está perto ou longe. */
export interface Signpost {
  id: string;
  kind: "down" | "call";
  x: number;
  z: number;
  nick: string;
  color: string;
  /** Quanto resta do pulso de quem caiu, de 0 a 1. */
  left: number;
}

const CALL_SHOWN = 7;
const SIGN_NEAR = 2.4;
export const CALL_WAIT = 9;
const FOES = 2;
const BADGE_RANGE = 24;

interface Track {
  glide: Glide;
  out: number[];
  heard: number;
  life: Life;
  falls: number;
  call: number;
  callAt: number;
  pulse: number;
  noise: number;
  pose: MatePose;
  prey: Prey;
  here: number;
}
/** Um ponto no mapa de papel. */
export interface Mark {
  x: number;
  z: number;
  color: string;
  label: string;
  /** Amigo em pé, amigo caído, crachá ou monstro. */
  shape: "dot" | "cross" | "card" | "eye";
}
/** O que mudou na sala desde o último quadro, para o jogo reagir. */
export interface News {
  badges: { cell: number; by: string; id: string }[];
  boards: { i: number; by: string }[];
  lift: string | null;
  rack: string | null;
  calls: { nick: string; id: string; x: number; z: number }[];
  /** Barulho perto de alguém: quem move os Firewalls manda conferir. */
  noises: { id: string; x: number; z: number }[];
  fell: { nick: string; id: string; x: number; z: number }[];
  rose: string[];
}

export class Coop {
  readonly mates = new Mates();
  view: CoopView;
  stage: Stage;
  toast: CoopView["toast"] = null;
  aside = false;
  touched = false;
  private pulseFrom = 0;
  private pulseAll = 0;
  /** Meu ajudante, minha presa a levantar e o rack: o jogo escreve aqui. */
  raise: { id: string; nick: string; fall: number; k: number } | null = null;
  rack = -1;
  prey = "";
  /** Quem eu assisto quando estou fora. */
  watch = "";
  /** Minha volta ao jogo: por uns segundos ele me ignora. */
  graceUntil = 0;
  callAt = -99;
  private tracks = new Map<string, Track>();
  private foes = Array.from({ length: FOES }, () => ({
    glide: new Glide([2], 6),
    out: [0, 0, 0],
    // O que sobra do salto quando muda quem move os Firewalls.
    slip: [0, 0],
  }));
  private foeFrom = "";
  private foeAt = -1;
  private shots: FoeShot[] = [];
  private seen = { badges: new Set<number>(), boards: 0, lift: false, rack: false };
  private toastUntil = 0;
  private toastN = 0;
  private last = "";
  private names = "";
  private room: Session;

  constructor(room: Session, stage: Stage) {
    this.room = room;
    this.stage = stage;
    this.view = this.project(0);
    this.cast();
  }
  get word(): Word {
    return this.room.word;
  }
  get me() {
    return this.room.word.id;
  }
  get face() {
    return this.room.face;
  }
  /** Altura dos meus olhos, ou dos olhos do amigo que eu assisto. */
  get eyes() {
    const { life } = this.word,
      friend = life === "out" ? this.poses().find((p) => p.id === this.watch) : undefined;
    return friend
      ? crew[friend.face].eyes * (friend.quiet ? CROUCH : 1)
      : crew[this.face].eyes;
  }
  /** O jeito da personagem que eu escolhi. */
  is(id: (typeof crew)[number]["id"]) {
    return crew[this.face].id === id;
  }
  /** Sou eu quem move os Firewalls neste instante? */
  get driving() {
    return driver(this.room.seats, this.stage.n)?.id === this.me;
  }
  get order() {
    return Math.max(
      0,
      this.room.seats.findIndex((w) => w.id === this.me),
    );
  }
  get headcount() {
    return Math.max(1, present(this.room.seats, this.stage.n).length);
  }
  private others() {
    return this.room.seats.filter((w) => w.id !== this.me);
  }

  /** Andar novo ou de novo: esquece o que era do outro. */
  enter(stage: Stage) {
    this.stage = stage;
    this.seen = { badges: new Set(), boards: 0, lift: false, rack: false };
    this.tracks.clear();
    this.shots = [];
    this.foeFrom = "";
    this.foeAt = -1;
    this.raise = null;
    this.rack = -1;
    this.prey = this.watch = "";
    this.toast = null;
    this.graceUntil = 0;
    this.callAt = -99;
    for (const f of this.foes) f.glide.clear();
  }
  cast() {
    return this.mates.cast(
      this.others().map((w) => ({ id: w.id, face: this.room.faces.get(w.id) ?? w.face })),
    );
  }
  say(text: string, now: number, bad = false, long = 3.4) {
    this.toast = { n: ++this.toastN, text, bad };
    this.toastUntil = now + long;
  }

  /**
   * Um quadro da rede: alisa quem anda, junta o que os outros fizeram e conta
   * as novidades. `now` é o relógio da página; `cellOf`, a casa de um ponto.
   */
  tick(now: number, cellOf: (x: number, z: number) => number): News {
    const news: News = {
        badges: [],
        boards: [],
        lift: null,
        rack: null,
        calls: [],
        noises: [],
        fell: [],
        rose: [],
      },
      { n } = this.stage;
    if (this.toast && now > this.toastUntil) this.toast = null;
    const others = this.others();
    for (const id of this.tracks.keys())
      if (!others.some((w) => w.id === id)) this.tracks.delete(id);
    for (const w of others) this.follow(w, now, cellOf, news);

    const all = gather(n, others);
    for (const { nick, id, work } of others) {
      if (work?.n !== n) continue;
      for (const cell of work.badges)
        if (!this.seen.badges.has(cell) && all.badges.includes(cell)) {
          this.seen.badges.add(cell);
          news.badges.push({ cell, by: nick, id });
        }
      const fresh = work.boards & ~this.seen.boards;
      for (let i = 0; i < 8; i++)
        if (fresh & (1 << i)) news.boards.push({ i, by: nick });
      this.seen.boards |= fresh;
      if (work.lift && !this.seen.lift) {
        this.seen.lift = true;
        news.lift = nick;
      }
      if (work.rack && !this.seen.rack && !this.word.work?.rack) {
        this.seen.rack = true;
        news.rack = nick;
      }
    }
    // Repito o que aprendi: se quem fez sair da sala, o andar não esquece.
    const mine = this.word.work;
    if (mine) {
      mine.boards |= all.boards;
      mine.lift ||= all.lift;
      mine.rack ||= all.rack;
    }
    return news;
  }
  private follow(
    w: Word,
    now: number,
    cellOf: (x: number, z: number) => number,
    news: News,
  ) {
    const here = w.stage?.n === this.stage.n;
    let k = this.tracks.get(w.id);
    if (!k) {
      k = {
        glide: new Glide([2]),
        out: [0, 0, 0, 0],
        heard: -1,
        life: w.life,
        falls: w.falls,
        call: w.call?.n ?? 0,
        callAt: -99,
        pulse: 1,
        noise: w.noise,
        here: -1,
        pose: {
          id: w.id,
          nick: w.nick,
          face: 0,
          x: 0,
          z: 0,
          yaw: 0,
          pitch: 0,
          torch: false,
          quiet: false,
          running: false,
          busy: false,
          life: "up",
          away: false,
          raising: false,
        },
        prey: {
          id: w.id,
          x: 0,
          z: 0,
          yaw: 0,
          pitch: 0,
          torch: false,
          quiet: false,
          running: false,
          walking: false,
          here: -1,
          vx: 0,
          vz: 0,
          past: [],
          fair: false,
        },
      };
      this.tracks.set(w.id, k);
    }
    const { pose, prey } = k,
      p = here ? w.pose : null;
    if (p && p.t !== k.heard) {
      k.heard = p.t;
      k.glide.push(p.t, now, [p.x, p.z, p.yaw, p.pitch]);
    }
    const there = here && !w.loading && k.glide.read(now, k.out);
    if (!there) {
      k.here = -1;
      prey.fair = false;
      return;
    }
    const [x, z, yaw, pitch] = k.out;
    Object.assign(pose, {
      nick: w.nick,
      face: this.room.faces.get(w.id) ?? w.face,
      x,
      z,
      yaw,
      pitch,
      torch: !!p?.torch && w.life !== "dying",
      quiet: !!p?.quiet,
      running: !!p?.running,
      busy: !!p?.busy,
      life: w.life,
      away: w.away,
      raising: !!w.raising,
    });
    const cell = cellOf(x, z);
    if (cell !== prey.here) {
      prey.past.push(cell);
      if (prey.past.length > 4) prey.past.shift();
    }
    // O rumo sai do que ele andou de verdade; parado, vale para onde olha.
    const dx = x - prey.x,
      dz = z - prey.z,
      moving = !!p?.walking && Math.hypot(dx, dz) > 0.002;
    Object.assign(prey, {
      x,
      z,
      yaw,
      pitch,
      here: cell,
      torch: pose.torch,
      quiet: pose.quiet,
      // A Jade corre fazendo só o barulho de quem anda.
      running: pose.running && crew[pose.face].id !== "jade",
      walking: !!p?.walking,
      vx: moving ? dx : -Math.sin(yaw),
      vz: moving ? dz : -Math.cos(yaw),
      fair: w.life === "up" && !w.away && !w.inside && !w.safe,
    });
    k.here = cell;
    k.pulse = w.pulse / pulseLeft(w.falls);
    if (w.life !== k.life) {
      if (w.life === "dying") news.fell.push({ nick: w.nick, id: w.id, x, z });
      else if (w.life === "up" && k.life === "down") news.rose.push(w.nick);
      k.life = w.life;
    }
    if (w.call && w.call.n !== k.call) {
      k.call = w.call.n;
      k.callAt = now;
      news.calls.push({ nick: w.nick, id: w.id, x: w.call.x, z: w.call.z });
    }
    if (w.noise !== k.noise) {
      k.noise = w.noise;
      news.noises.push({ id: w.id, x, z });
    }
  }

  /** Os amigos que estão no andar agora. */
  poses(): MatePose[] {
    return [...this.tracks.values()].filter((k) => k.here >= 0).map((k) => k.pose);
  }
  /** Quem ele pode caçar além de mim. */
  preys(): Prey[] {
    return [...this.tracks.values()].filter((k) => k.here >= 0).map((k) => k.prey);
  }

  /** O passo de lado para não ficar dentro de um amigo em pé. */
  apart(me: { x: number; z: number }, dt: number) {
    const near = this.poses().filter((p) => p.life === "up");
    return elbow(me, near, this.order, dt);
  }

  /** O que quem move os Firewalls contou por último, alisado. */
  foe(i: number, now: number, dt: number, at: { x: number; z: number }) {
    const f = this.foes[i],
      shot = this.shots[i];
    if (!shot || !f.glide.read(now, f.out)) return;
    const fade = Math.exp(-dt * 7);
    if (Math.hypot(at.x - f.out[0], at.z - f.out[1]) > 5) f.slip[0] = f.slip[1] = 0;
    f.slip[0] *= fade;
    f.slip[1] *= fade;
    return {
      shot,
      x: f.out[0] + f.slip[0],
      z: f.out[1] + f.slip[1],
      yaw: f.out[2],
    };
  }
  /** Lê os Firewalls de quem manda neles; `at` é onde eles estão na minha tela. */
  hearFoes(now: number, at: readonly { x: number; z: number }[]) {
    const boss = driver(this.room.seats, this.stage.n);
    if (!boss || boss.id === this.me || !boss.foes) return this.shots.length;
    if (boss.id !== this.foeFrom) {
      this.foeFrom = boss.id;
      this.foeAt = -1;
      this.foes.forEach((f, i) => {
        f.glide.clear();
        const shot = boss.foes!.list[i];
        f.slip = shot && at[i] ? [at[i].x - shot.x, at[i].z - shot.z] : [0, 0];
        if (Math.hypot(...f.slip) > 4) f.slip = [0, 0];
      });
    }
    if (boss.foes.t !== this.foeAt) {
      this.foeAt = boss.foes.t;
      this.shots = boss.foes.list;
      this.shots.forEach((s, i) =>
        this.foes[i]?.glide.push(boss.foes!.t, now, [s.x, s.z, s.yaw]),
      );
    }
    return this.shots.length;
  }
  /** Passei a mover os Firewalls: o que chegou de outro não vale mais. */
  takeWheel() {
    this.foeFrom = "";
  }

  /** Peguei um crachá, ou soube que alguém pegou. */
  took(cell: number, mine: boolean) {
    const w = this.word;
    this.seen.badges.add(cell);
    if (mine) w.stats.badges++;
    if (w.work && !w.work.badges.includes(cell)) w.work.badges.push(cell);
    if (mine) this.room.touch();
  }
  lit(i: number) {
    const w = this.word;
    this.seen.boards |= 1 << i;
    w.stats.boards++;
    if (w.work) w.work.boards |= 1 << i;
    this.room.touch();
  }
  unlocked() {
    this.seen.lift = true;
    if (this.word.work) this.word.work.lift = true;
    this.room.touch();
  }
  noise() {
    this.word.noise++;
    this.room.touch();
  }

  // ── Cair, levantar e chamar ──────────────────────────────────────────────
  /** Fui pego: o susto começa. */
  startFall() {
    const w = this.word;
    w.life = "dying";
    w.falls++;
    w.stats.falls++;
    w.raising = null;
    this.raise = null;
    this.room.touch();
  }
  /** O susto acabou: fico no chão, com o pulso contando. */
  land(now: number) {
    const w = this.word;
    w.life = "down";
    w.pulse = pulseLeft(w.falls);
    this.pulseFrom = now;
    this.pulseAll = w.pulse;
    this.room.touch();
  }
  /** Fora até o próximo andar. */
  drop() {
    const w = this.word;
    w.life = "out";
    w.pulse = 0;
    this.room.touch();
  }
  /** O relógio de quem está no chão. Diz se alguém o levantou ou se acabou. */
  pulse(now: number, dt: number): "" | "up" | "out" {
    const w = this.word;
    if (w.life !== "down") return "";
    const friend = lifted(this.others(), w.id, w.falls);
    if (friend) {
      w.life = "up";
      w.pulse = 0;
      this.graceUntil = now + 3.5;
      this.say(`${friend.nick} te levantou. Corre!`, now);
      this.room.touch();
      return "up";
    }
    // Com alguém ajoelhado do lado, o pulso espera.
    if (helper(this.others(), w.id, w.falls)) this.pulseFrom += dt;
    w.pulse = Math.max(0, this.pulseAll - (now - this.pulseFrom));
    if (w.pulse > 0) return "";
    this.drop();
    return "out";
  }
  /** Perto de quem caiu, segurando a tecla. Devolve verdadeiro ao terminar. */
  help(x: number, z: number, hold: boolean, still: boolean, dt: number) {
    const w = this.word;
    let best: Word | undefined,
      near = 1.9;
    for (const o of this.others()) {
      const k = this.tracks.get(o.id);
      if (o.life !== "down" || !k || k.here < 0) continue;
      const d = Math.hypot(k.pose.x - x, k.pose.z - z);
      if (d < near) {
        near = d;
        best = o;
      }
    }
    if (!best || w.raised.some((r) => r.id === best!.id && r.fall === best!.falls)) {
      this.raise = w.raising = null;
      return false;
    }
    if (this.raise?.id !== best.id || this.raise.fall !== best.falls)
      this.raise = { id: best.id, nick: best.nick, fall: best.falls, k: 0 };
    const time = this.is("duda") ? RAISE / 2 : RAISE;
    this.raise.k = hold && still ? Math.min(1, this.raise.k + dt / time) : 0;
    w.raising = this.raise.k > 0 ? { id: best.id, fall: best.falls, k: this.raise.k } : null;
    if (this.raise.k < 1) return false;
    w.raised.push({ id: best.id, fall: best.falls });
    w.raising = this.raise = null;
    w.stats.raises++;
    this.room.touch();
    return true;
  }
  /** Chama a turma: aparece para todos, e o monstro também ouve. */
  call(now: number, x: number, z: number) {
    if (now - this.callAt < CALL_WAIT) return false;
    const w = this.word;
    this.callAt = now;
    w.call = { n: (w.call?.n ?? 0) + 1, x, z };
    w.noise++;
    w.stats.calls++;
    this.room.touch();
    return true;
  }
  signposts(now: number, me: { x: number; z: number }): Signpost[] {
    const list: Signpost[] = [];
    for (const [id, k] of this.tracks) {
      if (k.here < 0) continue;
      const { nick, face, x, z } = k.pose,
        color = crew[face].color;
      // Já estou do lado: a pessoa se vê, e a placa só cobriria ela.
      if (Math.hypot(x - me.x, z - me.z) < SIGN_NEAR) continue;
      if (k.life === "down")
        list.push({ id, kind: "down", x, z, nick, color, left: k.pulse || 0 });
      else if (now - k.callAt < CALL_SHOWN && k.life === "up")
        list.push({ id, kind: "call", x, z, nick, color, left: 1 });
    }
    return list;
  }
  /** Quem assistir: o que eu escolhi, ou o primeiro em pé. */
  scene(step = 0): MatePose | undefined {
    const up = this.poses().filter((p) => p.life === "up");
    if (!up.length) return this.poses().find((p) => p.life !== "out");
    let i = up.findIndex((p) => p.id === this.watch);
    if (i < 0) i = 0;
    const p = up[(i + step + up.length) % up.length];
    this.watch = p.id;
    return p;
  }

  /** Os pontos do mapa: a turma toda, e o que a minha personagem percebe. */
  marks(
    x: number,
    z: number,
    badges: Iterable<{ x: number; z: number }>,
    foes: Iterable<{ x: number; z: number }>,
  ): Mark[] {
    const list: Mark[] = this.poses()
      .filter((p) => p.life !== "out")
      .map((p) => ({
        x: p.x,
        z: p.z,
        color: crew[p.face].color,
        label: p.nick,
        shape: p.life === "up" ? "dot" : "cross",
      }));
    if (this.is("cida"))
      for (const b of badges)
        if (Math.hypot(b.x - x, b.z - z) < BADGE_RANGE)
          list.push({ ...b, color: "#1c2233", label: "", shape: "card" });
    if (this.is("teo"))
      for (const f of foes)
        list.push({ ...f, color: "#b3201a", label: "", shape: "eye" });
    return list;
  }

  /** Refaz o que a tela mostra, se mudou. */
  update(now: number) {
    const next = this.project(now),
      text = JSON.stringify(next);
    if (text !== this.last) {
      this.last = text;
      this.view = next;
    }
    const names = this.room.seats
      .map((w) => w.id + this.room.faces.get(w.id))
      .join();
    if (names === this.names) return false;
    this.names = names;
    return this.cast();
  }
  private project(now: number): CoopView {
    const w = this.word,
      { seats } = this.room,
      { n } = this.stage,
      here = present(seats, n),
      up = here.filter((m) => m.life === "up"),
      aid = w.life === "down" ? helper(this.others(), w.id, w.falls) : undefined;
    return {
      n,
      how: this.stage.how,
      floor: this.stage.floor,
      host: this.room.chair,
      mates: seats.map((m) => ({
        id: m.id,
        nick: m.nick || "Jogador",
        face: this.room.faces.get(m.id) ?? m.face,
        me: m.id === w.id,
        life: m.life,
        pulse: Math.ceil(m.pulse),
        inside: m.inside,
        away: m.away,
        loading: m.loading || m.stage?.n !== n,
        hunted: m.id === this.prey,
      })),
      life: w.life,
      pulse: Math.ceil(w.pulse),
      helper: aid?.nick ?? "",
      help: Math.round((aid?.raising?.k ?? 0) * 20) / 20,
      raise: this.raise && {
        nick: this.raise.nick,
        k: Math.round(this.raise.k * 50) / 50,
      },
      rack: Math.round(this.rack * 50) / 50,
      prey:
        this.prey && this.prey !== w.id
          ? (seats.find((m) => m.id === this.prey)?.nick ?? "")
          : "",
      inside: up.filter((m) => m.inside).length,
      standing: up.length,
      verdict: this.room.verdict,
      watching:
        w.life === "out"
          ? (seats.find((m) => m.id === this.watch)?.nick ?? "")
          : "",
      toast: this.toast,
      hush: Math.max(0, Math.ceil(CALL_WAIT - (now - this.callAt))),
      full: this.pulseAll,
      aside: this.aside,
      touched: this.touched,
      cut: !this.room.linked,
    };
  }
  dispose() {
    this.mates.dispose();
  }
}
