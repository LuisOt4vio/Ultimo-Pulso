import type { Member } from "./troupe";

export const EMOTES = [
  "acenar",
  "dancar",
  "comemorar",
  "rir",
  "palmas",
  "ombros",
] as const;
export type Emote = (typeof EMOTES)[number];

/** O que o rosto faz enquanto o corpo faz o gesto. */
export type Mood = "calmo" | "fala" | "ri" | "sono" | "atento" | "esforco";
/** Para onde a pessoa olha: uma pessoa (id), a câmera, ou solta. */
export type Gaze = { at: string } | "camera" | "livre" | "gesto";
export interface Act {
  id: string;
  clip: string;
  mood: Mood;
  gaze: Gaze;
  /** Segundos; sem isto, o gesto toca inteiro. */
  last?: number;
  /** De que instante do gesto começar. */
  from?: number;
}
interface Role {
  /** Repousos, do mais comum ao menos. */
  rest: string[];
  /** O que faz sozinha: nome do gesto, rosto e quantas vezes mais que o normal. */
  deeds: [clip: string, mood: Mood, weight: number][];
  talk: string[];
  listen: string[];
  nod: string[];
  laugh: string;
  /** Como se apresenta quando é escolhida. */
  intro: [clip: string, mood: Mood][];
  walk: string;
  phone: string;
  emotes: Record<Emote, string[]>;
  /** Segundos parada entre uma coisa e outra. */
  calm: [number, number];
}
const male = {
  listen: ["m.escuta"],
  nod: ["m.sim", "m.sim2"],
  phone: "m.celular",
};
const female = {
  listen: ["f.escuta"],
  nod: ["f.sim", "f.sim2"],
  phone: "f.celular",
};
export const roles: Record<Member, Role> = {
  // Paciente e prático: mede o lugar com os olhos, mão na cintura.
  bento: {
    ...male,
    rest: ["m.calmo", "m.solto"],
    deeds: [
      ["m.cintura", "calmo", 1.4],
      ["m.cruza", "calmo", 1.4],
      ["m.poeira", "atento", 1.2],
      ["m.pescoco", "esforco", 1],
      ["m.olha2", "atento", 1],
      ["m.alonga", "esforco", 0.7],
      ["m.pensa", "atento", 0.9],
      ["m.bracos", "calmo", 0.6],
      ["m.boceja", "sono", 0.5],
    ],
    talk: ["m.fala", "m.fala2"],
    laugh: "m.ri",
    intro: [["m.cruza", "calmo"]],
    walk: "bento.anda",
    emotes: {
      acenar: ["m.aceno"],
      dancar: ["m.danca2"],
      comemorar: ["m.vibra3", "m.vibra2"],
      rir: ["m.ri"],
      palmas: ["m.palmas"],
      ombros: ["m.ombros"],
    },
    calm: [2, 4.5],
  },
  // Firme e atenta: confere a turma e o caminho.
  duda: {
    ...female,
    rest: ["f.calmo", "f.leve"],
    deeds: [
      ["f.cintura", "calmo", 1.4],
      ["f.alonga", "esforco", 1],
      ["f.olha2", "atento", 1.2],
      ["f.junta", "atento", 1],
      ["f.cabelo", "calmo", 0.9],
      ["f.pescoco", "esforco", 0.8],
      ["f.bracos", "calmo", 0.8],
      ["f.pensa", "atento", 0.7],
      ["f.poeira", "atento", 0.6],
    ],
    talk: ["f.fala", "f.fala2"],
    laugh: "f.ri",
    intro: [["f.cintura", "calmo"]],
    walk: "duda.anda",
    emotes: {
      acenar: ["f.aceno"],
      dancar: ["f.danca3"],
      comemorar: ["f.vibra"],
      rir: ["f.ri"],
      palmas: ["f.palmas"],
      ombros: ["f.ombros"],
    },
    calm: [1.8, 4],
  },
  // Não para quieto.
  nino: {
    ...male,
    rest: ["m.solto", "m.leve"],
    deeds: [
      ["m.perna", "calmo", 1.4],
      ["m.bracos", "esforco", 1.3],
      ["m.danca3", "ri", 1],
      ["m.olha", "atento", 1],
      ["m.espera", "calmo", 1.2],
      ["m.rosto", "calmo", 0.8],
      ["m.alonga", "esforco", 0.9],
      ["m.pescoco", "esforco", 0.6],
      ["m.poeira", "atento", 0.6],
    ],
    talk: ["m.fala3", "m.fala2"],
    laugh: "m.ri2",
    intro: [["m.bracos", "ri"]],
    walk: "nino.anda",
    emotes: {
      acenar: ["m.aceno2"],
      dancar: ["m.danca"],
      comemorar: ["m.vibra", "m.vibra2"],
      rir: ["m.ri2"],
      palmas: ["m.palmas"],
      ombros: ["m.ombros"],
    },
    calm: [1.2, 3],
  },
  // Cansada e boa gente.
  cida: {
    ...female,
    rest: ["f.leve", "f.calmo"],
    deeds: [
      ["f.boceja", "sono", 1.5],
      ["f.pescoco", "esforco", 1.2],
      ["f.rosto", "calmo", 1],
      ["f.junta", "calmo", 1.1],
      ["f.poeira", "atento", 1.2],
      ["f.olha", "atento", 0.9],
      ["f.quadril", "calmo", 1],
      ["f.perna", "esforco", 0.6],
      ["f.pensa", "atento", 0.8],
    ],
    talk: ["f.fala2", "f.fala"],
    laugh: "f.ri",
    intro: [["f.poeira", "calmo"]],
    walk: "cida.anda",
    emotes: {
      acenar: ["f.aceno"],
      dancar: ["f.danca2"],
      comemorar: ["f.vibra2"],
      rir: ["f.ri"],
      palmas: ["f.palmas"],
      ombros: ["f.ombros"],
    },
    calm: [2.2, 5],
  },
  // Escuta o prédio; o fone nunca fica quieto.
  teo: {
    ...male,
    rest: ["m.leve", "m.calmo"],
    deeds: [
      ["m.fone", "atento", 1.8],
      ["m.fone2", "atento", 1.5],
      ["m.danca3", "calmo", 0.8],
      ["m.pensa", "atento", 1],
      ["m.olha", "atento", 1],
      ["m.cabelo", "calmo", 0.9],
      ["m.cruza", "calmo", 0.8],
      ["m.rosto", "calmo", 0.6],
      ["m.boceja", "sono", 0.5],
    ],
    talk: ["m.fala2", "m.fala"],
    laugh: "m.ri",
    intro: [["m.fone", "calmo"]],
    walk: "teo.anda",
    emotes: {
      acenar: ["m.aceno"],
      dancar: ["m.danca3"],
      comemorar: ["m.vibra"],
      rir: ["m.ri"],
      palmas: ["m.palmas"],
      ombros: ["m.ombros"],
    },
    calm: [1.8, 4.2],
  },
  // Música na cabeça o tempo todo.
  jade: {
    ...female,
    rest: ["f.solto", "f.calmo"],
    deeds: [
      ["f.danca2", "ri", 1.5],
      ["f.quadril", "calmo", 1.2],
      ["f.cabelo", "calmo", 1.1],
      ["f.perna", "calmo", 1],
      ["f.bracos", "calmo", 0.9],
      ["f.olha2", "atento", 0.9],
      ["f.coca", "calmo", 0.8],
      ["f.alonga", "esforco", 0.8],
      ["f.rosto", "calmo", 0.5],
    ],
    talk: ["f.fala3", "f.fala"],
    laugh: "f.ri2",
    intro: [["f.quadril", "ri"]],
    walk: "jade.anda",
    emotes: {
      acenar: ["f.aceno2"],
      dancar: ["f.danca"],
      comemorar: ["f.vibra3", "f.vibra2"],
      rir: ["f.ri2"],
      palmas: ["f.palmas"],
      ombros: ["f.ombros"],
    },
    calm: [1.3, 3.2],
  },
};
const emoteMood: Record<Emote, Mood> = {
  acenar: "ri",
  dancar: "ri",
  comemorar: "ri",
  rir: "ri",
  palmas: "ri",
  ombros: "calmo",
};

interface Soul {
  id: string;
  who: Member;
  /** Onde está, da esquerda para a direita. */
  x: number;
  /** Até quando está ocupada, e quando quer fazer algo de novo. */
  busy: number;
  next: number;
  /** Ainda chegando: não entra em nada. */
  coming: boolean;
  away: boolean;
  done: Map<string, number>;
  emotes: number;
  rests: number;
}
interface Cue {
  at: number;
  act: Act;
}
/** Não repete o mesmo gesto na mesma pessoa antes disto (s). */
export const REPEAT = 40;
/** Gestos diferentes que de longe parecem o mesmo: a mão vai à cabeça. */
const HEAD = /\.(cabelo|coca|rosto|pensa|boceja|fone2?)$/;
/** Nem o mesmo gesto em duas pessoas antes disto. */
const ECHO = 12;

/**
 * Quem faz o quê, e quando. Cada um tem o seu relógio; às vezes dois vizinhos
 * conversam; quando alguém entra, os outros percebem.
 */
export class Agenda {
  now = 0;
  /** Pedido de menos movimento: ninguém inventa nada, só atende. */
  calm = false;
  private souls = new Map<string, Soul>();
  private cues: Cue[] = [];
  private seen = new Map<string, number>();
  private chat = 7;
  constructor(
    private length: (clip: string) => number,
    private random: () => number = Math.random,
  ) {}
  private between = (a: number, b: number) => a + (b - a) * this.random();
  private pick = <V>(list: readonly V[]) =>
    list[Math.floor(this.random() * list.length)];

  sit(id: string, who: Member, x: number, coming = false) {
    const old = this.souls.get(id);
    if (old && old.who === who) {
      old.x = x;
      return;
    }
    this.drop(id);
    this.souls.set(id, {
      id,
      who,
      x,
      busy: 0,
      next: this.now + this.between(0.8, 4.5),
      coming,
      away: old?.away ?? false,
      done: new Map(),
      emotes: 0,
      rests: 0,
    });
  }
  rise(id: string) {
    this.drop(id);
    this.souls.delete(id);
  }
  /** Esquece o que estava marcado para a pessoa, e a conversa em que ela estava. */
  private drop(id: string) {
    this.cues = this.cues.filter(
      ({ act }) =>
        act.id !== id && !(typeof act.gaze === "object" && act.gaze.at === id),
    );
  }
  setAway(id: string, away: boolean) {
    const s = this.souls.get(id);
    if (!s || s.away === away) return;
    s.away = away;
    this.drop(id);
    s.busy = this.now;
    s.next = this.now + this.between(1, 2.5);
  }
  /** O repouso de agora, alternando entre os da pessoa. */
  rest(id: string) {
    const s = this.souls.get(id);
    if (!s) return "";
    const list = roles[s.who].rest;
    return list[s.rests++ % 3 === 2 ? 1 : 0];
  }
  private cue(after: number, act: Act, gap?: [number, number]) {
    const s = this.souls.get(act.id);
    if (!s) return;
    const at = this.now + after,
      end = at + Math.min(act.last ?? Infinity, this.length(act.clip));
    s.busy = Math.max(s.busy, end);
    s.next = s.busy + this.between(...(gap ?? roles[s.who].calm));
    s.done.set(act.clip, end);
    this.seen.set(act.clip, end);
    this.cues.push({ at, act });
  }
  private free = (s: Soul) =>
    !s.coming && !s.away && s.busy <= this.now;

  /** Pedido de gesto: passa na frente de tudo. */
  emote(id: string, kind: Emote) {
    const s = this.souls.get(id);
    if (!s || s.coming) return false;
    this.drop(id);
    s.busy = 0;
    const list = roles[s.who].emotes[kind];
    this.cue(0, {
      id,
      clip: list[s.emotes++ % list.length],
      mood: emoteMood[kind],
      gaze: kind === "dancar" || kind === "rir" ? "gesto" : "camera",
    });
    // Riso e festa pegam: um vizinho livre entra junto.
    if (kind !== "rir" && kind !== "comemorar" && kind !== "dancar") return true;
    const pal = [...this.souls.values()]
      .filter((o) => o.id !== id && this.free(o))
      .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    if (pal) {
      const clip =
        kind === "rir" ? roles[pal.who].laugh : roles[pal.who].emotes.palmas[0];
      this.cue(this.between(0.7, 1.5), {
        id: pal.id,
        clip,
        mood: "ri",
        gaze: { at: id },
        last: 5,
      });
    }
    return true;
  }
  /** Apresentação: escolheu esta pessoa agora. */
  introduce(id: string, after = 0.25) {
    const s = this.souls.get(id);
    if (!s || s.away) return;
    s.coming = false;
    const [clip, mood] = this.pick(roles[s.who].intro);
    this.cue(after, { id, clip, mood, gaze: "camera" });
  }
  /** Alguém vem entrando: todos olham, um ou dois acenam. */
  arrive(id: string) {
    const s = this.souls.get(id);
    if (!s) return;
    s.coming = true;
    const others = [...this.souls.values()].filter(
      (o) => o.id !== id && !o.coming && !o.away,
    );
    const idle = others.filter(this.free);
    idle.forEach((o, i) => {
      if (i > 1) return;
      this.cue(1.7 + i * 1.1 + this.random() * 0.5, {
        id: o.id,
        clip: i
          ? this.pick(roles[o.who].nod)
          : roles[o.who].emotes.acenar[0],
        mood: "ri",
        gaze: { at: id },
      });
    });
  }
  /** Chegou ao lugar: cumprimenta. */
  landed(id: string) {
    const s = this.souls.get(id);
    if (!s) return;
    s.coming = false;
    this.cue(0.35, {
      id,
      clip: roles[s.who].emotes.acenar[0],
      mood: "ri",
      gaze: "camera",
    });
  }

  private talk(a: Soul, b: Soul) {
    const say = this.fresh(a, roles[a.who].talk);
    if (!say) return false;
    const long = Math.min(this.length(say), this.between(6.5, 9)),
      to = (s: Soul): Gaze => ({ at: s.id });
    this.cue(0, { id: a.id, clip: say, mood: "fala", gaze: to(b), last: long });
    this.cue(0.3, {
      id: b.id,
      clip: this.pick(roles[b.who].listen),
      mood: "atento",
      gaze: to(a),
      last: long * 0.5,
      from: this.between(0, 4),
    });
    const nod = this.pick(roles[b.who].nod),
      turn = long + 0.1;
    this.cue(0.3 + long * 0.5, {
      id: b.id,
      clip: nod,
      mood: "atento",
      gaze: to(a),
    });
    const ending = this.random(),
      reply = this.fresh(b, roles[b.who].talk);
    if (ending < 0.4 || !reply) {
      // Os dois acham graça.
      this.cue(turn, { id: b.id, clip: roles[b.who].laugh, mood: "ri", gaze: to(a), last: 4.5 });
      this.cue(turn + 0.5, { id: a.id, clip: roles[a.who].laugh, mood: "ri", gaze: to(b), last: 4 });
      return true;
    }
    const short = Math.min(this.length(reply), this.between(5, 7));
    this.cue(turn, { id: b.id, clip: reply, mood: "fala", gaze: to(a), last: short });
    this.cue(turn, {
      id: a.id,
      clip: this.pick(roles[a.who].listen),
      mood: "atento",
      gaze: to(b),
      last: short * 0.6,
      from: this.between(4, 8),
    });
    this.cue(turn + short * 0.6, {
      id: a.id,
      clip: ending < 0.6 ? roles[a.who].emotes.ombros[0] : this.pick(roles[a.who].nod),
      mood: "calmo",
      gaze: to(b),
    });
    return true;
  }
  private fresh(s: Soul, list: readonly string[]) {
    return list.find(
      (c) =>
        (s.done.get(c) ?? -Infinity) < this.now - REPEAT &&
        (this.seen.get(c) ?? -Infinity) < this.now - ECHO,
    );
  }
  private alone(s: Soul) {
    const touched = Math.max(
        -Infinity,
        ...[...s.done].filter(([c]) => HEAD.test(c)).map(([, at]) => at),
      ),
      ready = (echo: number) =>
      roles[s.who].deeds.filter(
        ([c]) =>
          // De braços abertos, só com espaço: ao lado dos outros bateria neles.
          (this.souls.size < 2 || !/alonga/.test(c)) &&
          (!HEAD.test(c) || touched < this.now - 15) &&
          (s.done.get(c) ?? -Infinity) < this.now - REPEAT &&
          (this.seen.get(c) ?? -Infinity) < this.now - echo,
      );
    let list = ready(ECHO);
    if (!list.length) list = ready(0);
    // Tudo foi feito há pouco: espera mais um instante.
    if (!list.length) {
      s.next = this.now + 1;
      return;
    }
    // O que ainda não fez nesta noite tem preferência.
    const pull = (d: Role["deeds"][number]) => d[2] * (s.done.has(d[0]) ? 1 : 3);
    let roll = this.random() * list.reduce((n, d) => n + pull(d), 0);
    const [clip, mood] = list.find((d) => (roll -= pull(d)) < 0) ?? list[0];
    this.cue(0, { id: s.id, clip, mood, gaze: "gesto" });
  }

  /** O que começa agora. */
  step(dt: number): Act[] {
    this.now += dt;
    this.chat -= dt;
    const free = [...this.souls.values()]
      .filter(this.free)
      .sort((a, b) => a.x - b.x);
    if (this.calm) this.chat = 5;
    else if (this.chat <= 0 && free.length > 1) {
      // Só vizinhos de verdade: ninguém fala por cima de quem está no meio.
      const line = [...this.souls.values()].sort((a, b) => a.x - b.x),
        pairs = line
          .slice(1)
          .map((b, i) => [line[i], b] as const)
          .filter((p) => p.every(this.free));
      if (pairs.length) {
        const pair = this.pick(pairs),
          [a, b] = this.random() < 0.5 ? pair : [pair[1], pair[0]];
        this.chat = this.talk(a, b) || this.talk(b, a) ? this.between(9, 20) : 3;
      } else this.chat = 0.5;
    } else {
      // Um por vez, para ninguém começar no mesmo instante.
      const ready = free.find((s) => s.next <= this.now);
      if (ready) {
        this.alone(ready);
        for (const s of free)
          if (s !== ready && s.next < this.now + 0.7)
            s.next = this.now + this.between(0.7, 1.8);
      }
    }
    for (const s of this.souls.values())
      if (s.away && !s.coming && s.busy <= this.now && s.next <= this.now)
        this.cue(
          0,
          {
            id: s.id,
            clip: roles[s.who].phone,
            mood: "sono",
            gaze: "gesto",
          },
          [0, 0],
        );
    const due = this.cues.filter((c) => c.at <= this.now);
    this.cues = this.cues.filter((c) => c.at > this.now);
    return due.sort((a, b) => a.at - b.at).map((c) => c.act);
  }
}

/**
 * Onde cada lugar fica e de onde a câmera olha, para a forma da tela. O lugar 0
 * é o do próprio jogador: à frente dos outros.
 */
export interface Plan {
  spots: { x: number; z: number; turn: number }[];
  camera: { x: number; y: number; z: number; aim: [number, number, number] };
  fov: number;
  /** Quanto a imagem sobe, em alturas de tela: embaixo ficam os botões da sala. */
  rise: number;
}
/** `last` é o último lugar ocupado: com pouca gente, a câmera chega mais perto. */
export function plan(seats: number, aspect: number, last = seats - 1): Plan {
  const fov = 27,
    tan = Math.tan((fov * Math.PI) / 360);
  if (seats <= 1) {
    const away = Math.max(2.5 / (2 * tan), 1.35 / (2 * tan * aspect));
    return {
      spots: [{ x: 0, z: 0.9, turn: 0 }],
      camera: { x: 0, y: 1.42, z: 0.9 + away, aim: [0, 0.98, 0.9] },
      fov,
      rise: 0,
    };
  }
  const tall = aspect < 1,
    near = Math.min(1, Math.max(0.84, aspect / 1.65)),
    spots = tall
      ? [
          { x: -0.37, z: 0.75, turn: 0.04 },
          { x: 0.37, z: 0.25, turn: -0.08 },
          { x: -1.12, z: 0.15, turn: 0.18 },
          { x: 1.12, z: 0, turn: -0.18 },
        ]
      : [
          { x: -0.62 * near, z: 0.95, turn: 0.08 },
          { x: 0.7 * near, z: 0.25, turn: -0.12 },
          { x: -1.88 * near, z: 0.1, turn: 0.26 },
          { x: 1.98 * near, z: -0.15, turn: -0.28 },
        ],
    // Cabe a pessoa da frente em altura, e quem está na sala em largura.
    high = (tall ? 3.3 : 2.42) / (2 * tan),
    wide = Math.max(
      ...spots
        .slice(0, seats)
        .filter((_, i) => !tall || i <= Math.max(1, last))
        .map((s) => (Math.abs(s.x) + (tall ? 0.36 : 0.56)) / (tan * aspect) + s.z - spots[0].z),
    ),
    camera: Plan["camera"] = {
      x: 0,
      y: tall ? 1.62 : 1.5,
      z: spots[0].z + Math.max(high, wide),
      aim: [0, tall ? 1.1 : 1.05, 0.3],
    },
    // Onde cairia o alto da cabeça do jogador, e onde ele deve ficar.
    pitch = Math.atan2(camera.y - camera.aim[1], camera.z - camera.aim[2]),
    head = Math.atan2(1.8 - camera.y, camera.z - spots[0].z) + pitch,
    top = tall ? 0.28 : 0.24;
  return {
    spots: spots.slice(0, seats),
    camera,
    fov,
    rise: 0.5 - top - Math.tan(head) / tan / 2,
  };
}
