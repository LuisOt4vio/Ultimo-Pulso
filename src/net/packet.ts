/**
 * O que cada jogador conta aos outros, várias vezes por segundo: um resumo
 * inteiro de si mesmo. Não há servidor nem fila de recados, então perder um
 * aviso não estraga nada: o próximo conta tudo de novo. Só contas, sem DOM.
 *
 * O que chega vem do computador de outra pessoa: `read` confere campo a campo e
 * recusa o que não tiver cabimento.
 */
export const VERSION = 1;
export const SEATS = 4;
/** Quantos personagens existem para escolher (src/game/crew.ts). */
export const FACES = 6;
export const NICK = 14;

/** De onde o andar veio: começo, próximo, de novo, fim da descida ou sala. */
export const ways = ["lobby", "start", "next", "again", "won"] as const;
export type Way = (typeof ways)[number];
/** O andar em que a sala está. Só o anfitrião cria; `n` sempre sobe. */
export interface Stage {
  n: number;
  seed: number;
  floor: number;
  how: Way;
}
export const lives = ["up", "dying", "down", "out"] as const;
/** Em pé, no meio do susto, caído esperando ajuda ou fora até o próximo andar. */
export type Life = (typeof lives)[number];

export interface Pose {
  /** Relógio de quem mandou, em segundos. */
  t: number;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  torch: boolean;
  quiet: boolean;
  running: boolean;
  walking: boolean;
  /** Com um painel ou o teclado do elevador aberto. */
  busy: boolean;
}
/** O que já foi feito no andar `n`. Só cresce, e as partes de todos se somam. */
export interface Work {
  n: number;
  badges: number[];
  /** Um bit por painel pronto. */
  boards: number;
  lift: boolean;
  /** O rack âmbar do andar já foi usado para atrasar o Firewall. */
  rack: boolean;
}
export interface FoeShot {
  x: number;
  z: number;
  yaw: number;
  tracking: boolean;
  stunned: boolean;
  dashing: boolean;
  /** Avisa antes do pulso (Warden e Arconte). */
  omen: boolean;
  /** Quem ele persegue; vazio se ninguém. */
  prey: string;
  /** O anel no chão: de onde saiu e há quanto tempo. */
  ring?: { x: number; z: number; age: number };
}
export const tallies = [
  "badges",
  "boards",
  "raises",
  "falls",
  "calls",
  "metres",
] as const;
export type Stats = Record<(typeof tallies)[number], number>;
export const noStats = (): Stats => ({
  badges: 0,
  boards: 0,
  raises: 0,
  falls: 0,
  calls: 0,
  metres: 0,
});

/**
 * Os gestos da sala. A posição na lista é o que viaja pela rede: um gesto novo
 * entra no fim. São os mesmos nomes do palco (src/LobbyStage.tsx).
 */
export const emotes = [
  "acenar",
  "dancar",
  "comemorar",
  "rir",
  "palmas",
  "ombros",
] as const;
export type Emote = (typeof emotes)[number];

/** Tudo o que um jogador diz de si. */
export interface Word {
  id: string;
  nick: string;
  /** Quando entrou na sala: decide a ordem dos lugares. */
  since: number;
  face: number;
  /** Andar que ele escolheu para começar; vale o do anfitrião. */
  floor: number;
  stage: Stage | null;
  away: boolean;
  loading: boolean;
  life: Life;
  inside: boolean;
  /** Quantas vezes caiu neste andar e quanto resta do pulso, em segundos. */
  falls: number;
  pulse: number;
  pose: Pose | null;
  work: Work | null;
  /** Está levantando alguém agora: quem, qual queda e quanto falta. */
  raising: { id: string; fall: number; k: number } | null;
  /** Já levantou: a pessoa e a queda. */
  raised: { id: string; fall: number }[];
  /** Chamado no mapa: número que sobe e o lugar. */
  call: { n: number; x: number; z: number } | null;
  /** Sobe a cada barulho que o Firewall ouve de longe: painel errado, chamado. */
  noise: number;
  /** Acabou de voltar ao jogo: ele ainda não pode pegar esta pessoa. */
  safe: boolean;
  stats: Stats;
  foes: { t: number; list: FoeShot[] } | null;
  /** Gesto que está fazendo na sala; o número sobe a cada um. */
  emote: { kind: Emote; n: number } | null;
}
export function blank(id: string, since: number): Word {
  return {
    id,
    nick: "",
    since,
    face: 0,
    floor: 0,
    stage: null,
    away: false,
    loading: false,
    life: "up",
    inside: false,
    falls: 0,
    pulse: 0,
    pose: null,
    work: null,
    raising: null,
    raised: [],
    call: null,
    noise: 0,
    safe: false,
    stats: noStats(),
    foes: null,
    emote: null,
  };
}

const round = (v: number, k: number) => Math.round(v * k) / k;
const bits = (...flags: boolean[]) =>
  flags.reduce((sum, on, i) => sum + (on ? 1 << i : 0), 0);
const turn = (a: number) => round(Math.atan2(Math.sin(a), Math.cos(a)), 1000);

export type Packet = Record<string, unknown>;
/** Encolhe para caber em alguns centos de letras. */
export function write(w: Word): Packet {
  const { pose: p, work, stage, foes } = w;
  return {
    v: VERSION,
    i: w.id,
    n: w.nick,
    j: w.since,
    c: w.face,
    l: w.floor,
    s: stage && [stage.n, stage.seed, stage.floor, ways.indexOf(stage.how)],
    a: [
      bits(w.away, w.loading, w.inside, w.safe),
      lives.indexOf(w.life),
      w.falls,
      round(w.pulse, 10),
      w.noise,
    ],
    p: p && [
      round(p.t, 1000),
      round(p.x, 1000),
      round(p.z, 1000),
      turn(p.yaw),
      round(p.pitch, 100),
      bits(p.torch, p.quiet, p.running, p.walking, p.busy),
    ],
    w: work && [work.n, bits(work.lift, work.rack), work.boards, ...work.badges],
    r: w.raising && [w.raising.id, w.raising.fall, round(w.raising.k, 100)],
    u: w.raised.slice(-8).flatMap((r) => [r.id, r.fall]),
    y: w.call && [w.call.n, round(w.call.x, 10), round(w.call.z, 10)],
    k: tallies.map((name) => Math.round(w.stats[name])),
    e: w.emote && [emotes.indexOf(w.emote.kind), w.emote.n],
    f: foes && [
      round(foes.t, 1000),
      ...foes.list.map((f) => [
        round(f.x, 1000),
        round(f.z, 1000),
        turn(f.yaw),
        bits(f.tracking, f.stunned, f.dashing, f.omen),
        f.prey,
        ...(f.ring
          ? [round(f.ring.x, 100), round(f.ring.z, 100), round(f.ring.age, 100)]
          : []),
      ]),
    ],
  };
}

const num = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && v >= min && v <= max;
const whole = (v: unknown, min: number, max: number): v is number =>
  num(v, min, max) && Number.isInteger(v);
const name = (v: unknown): v is string =>
  typeof v === "string" && /^[a-z0-9]{6}$/.test(v);
const list = (v: unknown, min: number, max: number): v is unknown[] =>
  Array.isArray(v) && v.length >= min && v.length <= max;
/** Metros: o andar inteiro cabe nisto, com folga. */
const FAR = 120;

/** Tira o que não é letra, número ou pontuação comum e corta no limite. */
export function cleanNick(raw: string) {
  return Array.from(
    raw
      .normalize("NFC")
      .replace(/[^\p{L}\p{M}\p{N} ._\-!?]/gu, "")
      .replace(/\s+/g, " ")
      .trimStart(),
  )
    .slice(0, NICK)
    .join("");
}

function readFoe(raw: unknown): FoeShot | null {
  if (!list(raw, 5, 8)) return null;
  const [x, z, yaw, flags, prey, rx, rz, age] = raw;
  if (!num(x, -FAR, FAR) || !num(z, -FAR, FAR) || !num(yaw, -4, 4)) return null;
  if (!whole(flags, 0, 15) || !(prey === "" || name(prey))) return null;
  const ring =
    num(rx, -FAR, FAR) && num(rz, -FAR, FAR) && num(age, 0, 60)
      ? { x: rx, z: rz, age }
      : undefined;
  return {
    x,
    z,
    yaw,
    tracking: !!(flags & 1),
    stunned: !!(flags & 2),
    dashing: !!(flags & 4),
    omen: !!(flags & 8),
    prey,
    ring,
  };
}

/** O contrário de `write`; `null` se não for um jogador deste jogo. */
export function read(raw: unknown): Word | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Packet;
  if (r.v !== VERSION || !name(r.i) || !num(r.j, 0, 9e15)) return null;
  const w = blank(r.i, r.j);
  w.nick = typeof r.n === "string" ? cleanNick(r.n).trim() : "";
  if (whole(r.c, 0, FACES - 1)) w.face = r.c;
  if (whole(r.l, 0, 6)) w.floor = r.l;
  if (list(r.s, 4, 4)) {
    const [n, seed, floor, how] = r.s;
    if (
      whole(n, 1, 1e6) &&
      whole(seed, 1, 0xffffffff) &&
      whole(floor, 0, 6) &&
      whole(how, 0, ways.length - 1)
    )
      w.stage = { n, seed, floor, how: ways[how] };
  }
  if (list(r.a, 5, 5)) {
    const [flags, life, falls, pulse, noise] = r.a;
    if (whole(flags, 0, 15)) {
      w.away = !!(flags & 1);
      w.loading = !!(flags & 2);
      w.inside = !!(flags & 4);
      w.safe = !!(flags & 8);
    }
    if (whole(life, 0, lives.length - 1)) w.life = lives[life];
    if (whole(falls, 0, 999)) w.falls = falls;
    if (num(pulse, 0, 120)) w.pulse = pulse;
    if (whole(noise, 0, 1e6)) w.noise = noise;
  }
  if (list(r.p, 6, 6)) {
    const [t, x, z, yaw, pitch, flags] = r.p;
    if (
      num(t, 0, 1e9) &&
      num(x, -FAR, FAR) &&
      num(z, -FAR, FAR) &&
      num(yaw, -4, 4) &&
      num(pitch, -2, 2) &&
      whole(flags, 0, 31)
    )
      w.pose = {
        t,
        x,
        z,
        yaw,
        pitch,
        torch: !!(flags & 1),
        quiet: !!(flags & 2),
        running: !!(flags & 4),
        walking: !!(flags & 8),
        busy: !!(flags & 16),
      };
  }
  if (list(r.w, 3, 43)) {
    const [n, flags, boards, ...badges] = r.w;
    if (
      whole(n, 1, 1e6) &&
      whole(flags, 0, 3) &&
      whole(boards, 0, 255) &&
      badges.every((b) => whole(b, 0, 9999))
    )
      w.work = {
        n,
        lift: !!(flags & 1),
        rack: !!(flags & 2),
        boards,
        badges: badges as number[],
      };
  }
  if (list(r.r, 3, 3)) {
    const [id, fall, k] = r.r;
    if (name(id) && whole(fall, 0, 999) && num(k, 0, 1))
      w.raising = { id, fall, k };
  }
  if (list(r.u, 0, 16))
    for (let i = 0; i + 1 < r.u.length; i += 2) {
      const id = r.u[i],
        fall = r.u[i + 1];
      if (name(id) && whole(fall, 0, 999)) w.raised.push({ id, fall });
    }
  if (list(r.y, 3, 3)) {
    const [n, x, z] = r.y;
    if (whole(n, 1, 1e6) && num(x, -FAR, FAR) && num(z, -FAR, FAR))
      w.call = { n, x, z };
  }
  if (list(r.k, tallies.length, tallies.length))
    tallies.forEach((key, i) => {
      const v = (r.k as unknown[])[i];
      if (whole(v, 0, 1e6)) w.stats[key] = v;
    });
  if (list(r.e, 2, 2)) {
    const [kind, n] = r.e;
    if (whole(kind, 0, emotes.length - 1) && whole(n, 1, 1e6))
      w.emote = { kind: emotes[kind], n };
  }
  if (list(r.f, 1, 3)) {
    const [t, ...foes] = r.f,
      shots = foes.map(readFoe);
    if (num(t, 0, 1e9) && shots.every((s) => s !== null))
      w.foes = { t, list: shots as FoeShot[] };
  }
  return w;
}
