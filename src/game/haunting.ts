import * as T from "three";
import { AHEAD, pace } from "./sync";
import type { AudioEngine, Presence } from "./AudioEngine";
import { apparition } from "./apparition";
import { closet } from "./apparitionCloset";
import { backstage } from "./apparitionStage";
import { blow } from "./apparitionStrike";
import {
  BEHIND,
  BLINK,
  HIDE,
  LUNGE,
  PLAYER,
  STRIKER,
  blink,
  approach,
  crossing,
  exposed,
  follow,
  lane,
  lineup,
  lunge,
  nook,
  stand,
  type Body,
  type HauntKind,
  type Pace,
} from "./haunts";
import { index, lift, open } from "./maze";
import { prefs } from "./settings";
import { REST, type Figure, type Haunt, type Seized } from "./spirit";

/** O que as assombrações sabem do jogador neste quadro. */
export type Sight = {
  dt: number;
  calm: boolean;
  torch: boolean;
  x: number;
  z: number;
  yaw: number;
  walking: boolean;
  /** Passos que a Kai já deu. */
  steps: number;
  /** Nenhuma parede entre ela e este deslocamento. */
  seen(dx: number, dz: number, r: number): boolean;
};
/** Um susto em andamento: segue, acabou, ou vira o bote. */
type Act = (s: Sight) => "go" | "end" | "strike";

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = T.MathUtils.clamp;
/** Distância do rosto à lente com a tangente do campo de visão em 1, em metros. */
const REACH = 0.122,
  /** O rosto de um adulto, dos olhos ao lábio: o tamanho que `REACH` espera. */
  SPAN = 0.068;
/** Ele se segura nas vigas e nos canos, um pouco abaixo do forro. */
const CEILING = lift.wallHeight - 0.62;

/** Segundos do silêncio. */
export const HUSH = 4.6;
/** Os avisos que não são de nenhum andar (unease.ts). */
export type Sign = "steps" | "shade" | "glimpse" | "hush" | "crowd" | "visit";
/** Dono de todas as assombrações dos corredores, uma por vez. */
export class Haunting {
  readonly bodies = {
    girl: apparition("girl"),
    husk: apparition("husk"),
    doctor: apparition("doctor"),
    hooded: apparition("hooded"),
    double: apparition("double"),
  } satisfies Record<Body, Figure>;
  /** Busca os corpos e os mostra à placa antes da hora. */
  private readonly stage: T.Object3D;
  /** Altura de cada corpo como foi feito: o vulto mexe na escala. */
  private readonly built = new Map<Figure, number>(
    Object.values(this.bodies).map((body) => [body, body.root.scale.y]),
  );
  /** 0–1: quanto as luzes do corredor e a lanterna falham agora. */
  dark = 0;
  /** Onde o rosto está no bote: é para lá que a lanterna aponta. */
  readonly lens = new T.Vector3();
  /** 0–1: tremor da câmera no bote. */
  shake = 0;
  private hear: () => AudioEngine | undefined;
  private act?: Act;
  private last?: HauntKind;
  private figure?: Figure;
  private size = 1;
  private sound?: Presence;
  private flick = -1;
  private doused = -1;
  /** `from`: o zero do bote no relógio do som. */
  private bout?: {
    age: number;
    floor: number;
    calm: boolean;
    who: Body;
    from?: number;
  };
  private h: Haunt = { ...REST };
  private trail: { x: number; z: number }[] = [];
  private tries = 0;
  private reach = 0;
  /** Pisadas do corpo em cena que já viraram som. */
  private trod = 0;

  constructor(hear: () => AudioEngine | undefined) {
    this.hear = hear;
    closet.small = typeof document !== "undefined" && prefs().textures === "low";
    const { girl, husk, hooded, doctor, double } = this.bodies;
    this.stage = backstage([girl, husk, hooded, doctor, double]);
  }
  /** Os corpos, para a cena e para o aquecimento dos materiais. */
  get roots() {
    return [...Object.values(this.bodies).map((body) => body.root), this.stage];
  }
  get busy() {
    return !!(this.act || this.bout);
  }
  /** Há um rosto na lente: a lanterna precisa baixar para não estourar. */
  get close() {
    return !!this.bout && lunge(this.bout.age, this.bout.calm).on;
  }

  /** Andar novo: esquece o que já apareceu e por onde ela andou. */
  reset() {
    this.dismiss();
    this.last = undefined;
    this.trail.length = 0;
    this.tries = 0;
  }
  /** Some com tudo na hora: captura, elevador, terminal. */
  dismiss() {
    this.clear(0.15);
    if (this.bout) this.hear()?.hushStrike();
    this.bout = undefined;
    this.dark = this.shake = 0;
  }
  private clear(fade = 0.35) {
    for (const body of Object.values(this.bodies)) body.root.visible = false;
    this.sound?.leave(fade);
    this.sound = this.figure = this.act = undefined;
    this.flick = this.doused = -1;
  }
  /** A luz falha e, quando volta, não há mais ninguém. */
  douse() {
    if (this.act && this.doused < 0) this.doused = 0;
  }

  /** Tenta começar um susto do andar no lugar onde a Kai está. */
  begin(floor: number, s: Sight, only?: HauntKind) {
    if (this.busy) return false;
    let order = only ? [only] : lineup(floor, this.last);
    // O primeiro é o do andar; se o lugar não ajuda por muito tempo, serve outro.
    this.tries++;
    if (!only && !this.last && this.tries > 12)
      order = [...order, ...lineup(floor, order[0])];
    // Melhor esperar um lugar perto do que surgir longe; a espera tem limite.
    this.reach = only ? 5 : Math.min(5, this.tries * 0.45);
    for (const kind of order) {
      // Ainda não chegou, ou a placa ainda não a conhece: fica para depois.
      if (!this.bodies[PLAYER[kind]].ready) continue;
      this.ready(s);
      const act = this[kind](s);
      if (!act) continue;
      this.act = act;
      this.last = kind;
      this.tries = 0;
      return true;
    }
    return false;
  }
  /** Dos corpos pedidos, os que já podem aparecer. */
  private here<B extends Body>(...who: B[]) {
    return who.filter((name) => this.bodies[name].ready);
  }
  private ready(s: Sight) {
    Object.assign(this.h, REST, {
      lunge: 0,
      lean: 0,
      grip: undefined,
      crawl: false,
      calm: s.calm,
      eye: undefined,
      odd: 0,
      frozen: false,
      blow: undefined,
    });
  }
  /** Um aviso solto: não conta como a assombração do andar. */
  omen(kind: Sign, s: Sight, crew = false) {
    if (this.busy) return false;
    this.ready(s);
    const act = this[kind](s, crew);
    if (!act) this.clear();
    this.act = act;
    return !!act;
  }
  /** O bote do andar, com o grito. */
  strike(floor: number, calm: boolean) {
    const own = STRIKER[floor],
      // A dona do andar não chegou: outra serve. Ninguém chegou: fica para a próxima.
      [who] = this.here(own, "husk", "hooded", "doctor", "girl");
    if (!who) return;
    this.clear(0.05);
    this.h = { ...REST, calm, pale: 0.35 };
    const from = this.hear()?.strike(floor, calm);
    this.bout = { age: 0, floor, calm, who, from };
  }

  /** Um quadro. Devolve `true` quando o susto em curso virou bote. */
  tick(floor: number, s: Sight) {
    this.remember(s);
    this.dark = this.shake = 0;
    const { bout } = this;
    if (bout) {
      const heard =
        bout.from === undefined ? undefined : this.hear()?.heard(bout.from);
      bout.age += pace(
        s.dt,
        heard === undefined ? undefined : heard + AHEAD - bout.age - s.dt,
      );
      const l = lunge(bout.age, s.calm);
      this.dark = l.dark;
      this.shake = l.on ? blow(bout.floor, bout.age, s.calm).shake : l.shake;
      if (bout.age >= (s.calm ? LUNGE.calm : LUNGE.end)) {
        this.bout = undefined;
        this.clear();
        this.dark = 0;
      }
      return false;
    }
    if (!this.act) return false;
    if (this.flick >= 0) {
      this.flick += s.dt;
      if (!s.calm) this.dark = blink(this.flick);
      if (this.flick >= BLINK.end) this.flick = -1;
    }
    if (this.doused >= 0) {
      this.doused += s.dt;
      const t = this.doused,
        body = this.figure;
      if (!s.calm) this.dark = blink(t);
      if (body && body.root.visible) {
        this.h.age += s.dt;
        if (s.calm) this.h.fade = Math.max(0, 1 - t / BLINK.end);
        body.pose(this.h);
        if (!s.calm && t >= BLINK.gone) body.root.visible = false;
      }
      if (t >= BLINK.end) this.clear();
      return false;
    }
    const state = this.act(s);
    if (state === "end") this.clear();
    if (state !== "strike") return false;
    this.strike(floor, s.calm);
    return true;
  }
  /** No bote, o rosto acompanha a câmera já pronta para desenhar. */
  frame(camera: T.PerspectiveCamera, calm: boolean) {
    const { bout, h } = this;
    if (!bout) return;
    const l = lunge(bout.age, calm),
      body: Figure = this.bodies[bout.who],
      { root } = body;
    root.visible = l.on;
    if (!l.on) return;
    if (this.figure !== body) this.take(bout.who);
    body.front.value = 1;
    const b = blow(bout.floor, bout.age, calm),
      // O rosto ocupa a mesma fatia da tela em qualquer campo de visão, e cabe
      // inteiro numa tela em pé.
      tall = Math.tan((camera.fov * Math.PI) / 360),
      wide = tall * camera.aspect,
      far =
        Math.max(0.15, (REACH * (body.span ?? SPAN)) / SPAN / Math.min(tall, wide * 1.3)) *
        b.near;
    if (body.lit) body.lit.value = LIT;
    spot.set(b.x * far * wide, b.y * far * tall, -far);
    // Tudo medido nos eixos da câmera e, daí, nos do corpo.
    stance.setFromEuler(angles.set(b.pitch, b.yaw, b.roll, "ZYX"));
    const back = spin.copy(stance).invert(),
      grow = 1 / root.scale.y;
    seized.head
      .setFromEuler(
        angles.set(
          b.nod + Math.atan2(spot.y, far),
          b.turn - Math.atan2(spot.x, far),
          b.tilt,
          "ZYX",
        ),
      )
      .premultiply(back);
    seized.gape = b.gape;
    seized.grin = b.grin;
    seized.brow = b.brow;
    seized.hunch = b.hunch;
    b.hands.forEach((g, i) => {
      const to = seized.hands[i],
        // Mais perto da câmera que o rosto: a meia tela ali é menor.
        deep = Math.max(0.1, far - g.at[2]),
        // Nem colada no rosto, nem longe demais do ombro.
        x = Math.sign(g.at[0]) * clamp(Math.abs(g.at[0]) * deep * wide, wide < tall ? 0.11 : 0.08, 0.26);
      to.on = g.on;
      to.curl = g.curl;
      to.at
        .set(x - spot.x, g.at[1] * deep * tall - spot.y, far - deep)
        .applyQuaternion(back)
        .multiplyScalar(grow);
      to.fingers.fromArray(g.fingers).applyQuaternion(back);
      to.palm.fromArray(g.palm).applyQuaternion(back);
    });
    h.age = bout.age;
    h.calm = calm;
    h.fade = l.fade * (1 - (b.glitch > 0.1 ? b.glitch : 0));
    h.blow = seized;
    root.quaternion.copy(camera.quaternion).multiply(stance);
    root.position.set(0, 0, 0);
    body.pose(h);
    root.updateMatrixWorld(true);
    spot.applyQuaternion(camera.quaternion).add(camera.position);
    // Medir antes de mover: a conta usa o corpo ainda na origem.
    body.face.getWorldPosition(face);
    root.position.copy(spot).sub(face);
    this.lens.copy(spot);
    root.updateMatrixWorld(true);
  }

  // ── Peças comuns ─────────────────────────────────────────────────────────
  private take(who: Body) {
    const body: Figure = this.bodies[who];
    this.figure = body;
    body.ink.value = body.front.value = 0;
    if (body.lit) body.lit.value = 1;
    body.begin?.();
    this.trod = 0;
    this.size = this.built.get(body)!;
    body.root.scale.setScalar(this.size);
    body.root.rotation.set(0, 0, 0);
    body.root.visible = true;
    return body;
  }
  /** Quantas pisadas o corpo deu desde a última pergunta: o som sai com o pé. */
  private landed() {
    const beats = this.figure!.beats ?? 0,
      n = beats - this.trod;
    this.trod = beats;
    return n;
  }
  private speak() {
    return (this.sound = this.hear()?.presence());
  }
  private remember(s: Sight) {
    const { trail } = this,
      top = trail[trail.length - 1];
    if (top && Math.hypot(s.x - top.x, s.z - top.z) < 0.35) return;
    const step = trail.length > 40 ? trail.shift()! : { x: 0, z: 0 };
    step.x = s.x;
    step.z = s.z;
    trail.push(step);
  }
  private put(p: { x: number; z: number; heading: number }) {
    const { root } = this.figure!;
    root.position.set(p.x, 0, p.z);
    root.rotation.set(0, p.heading, 0);
  }
  /** Vira a cabeça para o jogador, até onde um pescoço (deles) vai. */
  private watch(s: Sight, p: { x: number; z: number; heading: number }) {
    this.h.eye = gazeAt;
    gazeAt.x = s.x;
    gazeAt.z = s.z;
    this.h.gaze = clamp(
      wrap(Math.atan2(s.x - p.x, s.z - p.z) - p.heading),
      -1.75,
      1.75,
    );
  }
  /** Quanto o olhar da Kai está longe deste ponto, em radianos. */
  private off(s: Sight, p: { x: number; z: number }) {
    return Math.abs(wrap(Math.atan2(-(p.x - s.x), -(p.z - s.z)) - s.yaw));
  }
  /** Som e palidez conforme a distância, o lado e o que há no caminho. */
  private sense(s: Sight, p: { x: number; z: number }, loud = 1) {
    const dx = p.x - s.x,
      dz = p.z - s.z,
      d = Math.max(0.6, Math.hypot(dx, dz)),
      seen = s.seen(dx, dz, 0),
      lit = s.torch
        ? T.MathUtils.smoothstep(0.45 - this.off(s, p), 0, 0.19)
        : 0;
    this.h.pale = s.torch ? 0.75 + 0.55 * lit : 0.5;
    // De perto, pano claro na lanterna estouraria.
    if (this.figure?.lit) this.figure.lit.value = clamp(0.3 + d * 0.11, 0.5, 1);
    this.sound?.place(
      ((dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) / d) * 0.9,
      loud * Math.max(0, 1 - d / 26) ** 1.3 * (seen ? 1 : 0.55),
      seen ? 2600 + 9000 * Math.max(0, 1 - d / 16) : 620,
    );
    return { d, seen };
  }
  /** Movimento reduzido: ela só surge no meio do corredor e some. */
  private vision(p: { x: number; z: number; heading: number }, crawl = false) {
    const body = this.figure!,
      { h } = this;
    h.crawl = crawl;
    return (s: Sight) => {
      h.age += s.dt;
      h.fade = clamp(Math.min(h.age / 0.6, (2.6 - h.age) / 0.6), 0, 1);
      this.watch(s, p);
      this.sense(s, p);
      this.put(p);
      if (crawl) this.hang(p.heading);
      body.pose(h);
      return h.age > 2.6 ? "end" : "go";
    };
  }
  private hang(heading: number) {
    const { root } = this.figure!;
    root.position.y = CEILING;
    root.rotation.set(0, heading, Math.PI, "YXZ");
  }

  /** Um ponto do caminho que ela fez, `far` metros para trás. */
  private behind(s: Sight, far: number, p: { x: number; z: number }) {
    let left = far,
      x = s.x,
      z = s.z;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const q = this.trail[i],
        leg = Math.hypot(q.x - x, q.z - z);
      if (leg >= left) {
        p.x = x + ((q.x - x) * left) / leg;
        p.z = z + ((q.z - z) * left) / leg;
        return true;
      }
      left -= leg;
      x = q.x;
      z = q.z;
    }
    return false;
  }

  // ── Os avisos ────────────────────────────────────────────────────────────
  /**
   * Passos atrás dela, sem dono: um pouco depois dos seus, cada vez mais perto,
   * e um a mais quando ela para. Virou-se, acabou. Nunca há ninguém.
   */
  private steps(s: Sight): Act | undefined {
    if (!s.walking || this.trail.length < 12) return;
    const p = { x: s.x, z: s.z },
      far = 5.4;
    if (!this.behind(s, far, p)) return;
    const sound = this.speak(),
      { h } = this,
      kind = Math.random() < 0.5 ? "boot" : "bare",
      most = 8 + Math.floor(Math.random() * 7),
      due: number[] = [];
    let steps = s.steps,
      heard = 0,
      gap = far,
      stopped = 0;
    return (s) => {
      h.age += s.dt;
      for (; steps < s.steps; steps++)
        if (heard + due.length < most) {
          due.push(h.age + 0.27 + Math.random() * 0.06);
          gap = Math.max(2.5, gap - 0.26);
        }
      if (s.walking) stopped = 0;
      else {
        if (!stopped && heard > 2) due.push(h.age + 0.44);
        stopped += s.dt;
      }
      if (!this.behind(s, gap, p)) return "end";
      this.sense(s, p, 1.25);
      if (heard && this.off(s, p) < 1) return "end";
      while (due.length && due[0] <= h.age) {
        due.shift();
        heard++;
        sound?.tread(kind, 0.95);
      }
      return (heard >= most && !due.length) || stopped > 2.2 || h.age > 15
        ? "end"
        : "go";
    };
  }
  /** O prédio se calou: no meio do silêncio, um passo só, logo atrás. */
  private hush(): Act {
    const sound = this.speak(),
      { h } = this,
      p = { x: 0, z: 0 };
    let done = false;
    return (s) => {
      h.age += s.dt;
      p.x = s.x + Math.sin(s.yaw) * 2.2;
      p.z = s.z + Math.cos(s.yaw) * 2.2;
      this.sense(s, p, 1.1);
      if (!done && h.age > 3.1) {
        done = true;
        sound?.tread("boot", 0.85);
      }
      return h.age > HUSH ? "end" : "go";
    };
  }
  /** Um vulto parado no canto do olho. Olhou para ele, não há nada. */
  private shade(s: Sight): Act | undefined {
    const spots: { x: number; z: number; heading: number }[] = [];
    for (let k = 0; k < 4; k++) {
      const l = lane(s.x, s.z, (k * Math.PI) / 2),
        p = l && stand(l, 5, 11.5);
      // Fora do meio da visão: ele já está lá quando ela vira o rosto.
      if (p && this.off(s, p) > 0.42 && s.seen(p.x - s.x, p.z - s.z, 0.2)) spots.push(p);
    }
    const who = this.here("hooded", "husk", "doctor");
    if (!spots.length || !who.length) return;
    const p = spots[Math.floor(Math.random() * spots.length)],
      body = this.take(who[Math.floor(Math.random() * who.length)]),
      { h } = this;
    // Quase preto: um corpo inteiro na sombra, e não um buraco que ninguém nota.
    body.ink.value = 0.6;
    let gone = -1,
      caught = 0,
      lost = 0;
    return (s) => {
      h.age += s.dt;
      const d = Math.hypot(p.x - s.x, p.z - s.z),
        seen = s.seen(p.x - s.x, p.z - s.z, 0.2),
        off = this.off(s, p);
      lost = seen && off < 1.2 ? 0 : lost + s.dt;
      // Um instante de certeza, e só.
      if (seen && (off < 0.24 || d < 4)) caught += s.dt;
      if (gone < 0 && caught > 0.13) gone = 0;
      if (gone >= 0) gone += s.dt;
      // Um piscar de olhos entre ver e não ver mais.
      h.fade = gone < 0 ? Math.min(1, h.age / 0.3) : clamp(1 - (gone - 0.07) / (s.calm ? 0.4 : 0.09), 0, 1);
      this.watch(s, p);
      this.sense(s, p);
      this.put(p);
      body.pose(h);
      return h.fade <= 0 || lost > 5 || h.age > 16 ? "end" : "go";
    };
  }
  /** Alguém no corredor, só enquanto a luz ainda pisca para voltar. */
  private glimpse(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw, 7, 0.6),
      p = l && stand(l, 5.5, 11);
    if (!p || !s.seen(p.x - s.x, p.z - s.z, 0.2)) return;
    const [who] = this.here(...(Math.random() < 0.5 ? (["husk", "doctor"] as const) : (["doctor", "husk"] as const)));
    if (!who) return;
    const body = this.take(who);
    if (s.calm) return this.vision(p);
    const { h } = this;
    // O Seco, às vezes, é pego de quatro no chão.
    h.crawl = who === "husk" && Math.random() < 0.5;
    return (s) => {
      h.age += s.dt;
      this.watch(s, p);
      this.sense(s, p);
      this.put(p);
      body.pose(h);
      // Quando a luz firma, o corredor está vazio.
      return h.age > 0.5 ? "end" : "go";
    };
  }
  /** Raro: todos eles, juntos, no fim do corredor. */
  private crowd(s: Sight, crew: boolean): Act | undefined {
    const l = lane(s.x, s.z, s.yaw, 7, 0.45),
      p = l && stand(l, 8, 16);
    if (!l || !p || !s.seen(p.x - s.x, p.z - s.z, 0)) return;
    const who = this.here("hooded", "husk", "girl", "doctor", ...(crew ? [] : ["double" as const]));
    if (who.length < 3) return;
    const { h } = this,
      set = who.map((name, i) => {
        const body = this.take(name),
          across = (i - (who.length - 1) / 2) * 0.72,
          along = (i % 2 ? 0.75 : 0) + (name === "girl" ? -0.7 : 0),
          x = p.x + l.rx * across + l.ax * along,
          z = p.z + l.rz * across + l.az * along;
        this.put({ x, z, heading: p.heading });
        return { body, x, z };
      }),
      hide = () => {
        for (const { body } of set) body.root.visible = false;
      };
    let seen = 0,
      out = -1;
    return (s) => {
      h.age += s.dt;
      if (out < 0) {
        if (this.off(s, p) < 0.5 && s.seen(p.x - s.x, p.z - s.z, 0)) seen += s.dt;
        if (seen > 1.15 || h.age > 9 || Math.hypot(p.x - s.x, p.z - s.z) < 5) out = 0;
      } else out += s.dt;
      h.fade = s.calm ? clamp(Math.min(h.age / 0.6, out < 0 ? 1 : 1 - out / 0.6), 0, 1) : 1;
      if (out >= 0 && !s.calm) {
        this.dark = blink(out);
        if (out >= BLINK.gone) hide();
      }
      for (const { body, x, z } of set) {
        if (!body.root.visible) continue;
        this.watch(s, { x, z, heading: p.heading });
        body.pose(h);
      }
      return out > (s.calm ? 0.6 : BLINK.end) ? "end" : "go";
    };
  }
  /** Raro: a luz volta com alguém bem na frente dela, e cai de novo. */
  private visit(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw, 3),
      far = 2.9;
    if (!l || l.cells.length < 2 || !this.here("hooded").length) return;
    const p = {
      x: s.x - Math.sin(s.yaw) * far,
      z: s.z - Math.cos(s.yaw) * far,
      heading: s.yaw,
    };
    if (!open(index(p.x, p.z)) || !s.seen(p.x - s.x, p.z - s.z, 0.35)) return;
    if (s.calm) {
      this.take("hooded");
      return this.vision(p);
    }
    const body = this.take("hooded"),
      sound = this.speak(),
      { h } = this;
    h.pale = 0.9;
    let said = false;
    return (s) => {
      h.age += s.dt;
      this.watch(s, p);
      this.sense(s, p);
      if (!said) {
        said = true;
        sound?.say("gasp", 0.05);
      }
      this.put(p);
      body.pose(h);
      if (h.age > 0.55) this.douse();
      return "go";
    };
  }

  // ── Os sustos ────────────────────────────────────────────────────────────
  /** Térreo: a menina sai de um corredor e some no outro. */
  private runner(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      r = l && crossing(l, 5, 7.6 + this.reach);
    if (!r) return;
    const body = this.take("girl"),
      sound = this.speak(),
      p: Pace = { x: 0, z: 0, heading: 0 },
      { h } = this;
    sound?.say("child", 0.55);
    if (s.calm) {
      follow(r, r.mid, p);
      p.heading = Math.atan2(s.x - p.x, s.z - p.z);
      return this.vision(p);
    }
    // Às vezes ela para no meio, olha e só então termina de correr.
    const stops = Math.random() < 0.5;
    let d = 0,
      v = 4.4,
      held = 0;
    // Para no meio da passada, com um pé no ar: o corpo esquece de acabar o passo.
    h.frozen = true;
    return (s) => {
      const halt = stops && d > r.mid - 0.5 && held < 0.8;
      v += ((halt ? 0 : held ? 5.6 : 4.4) - v) * (1 - Math.exp(-s.dt * 10));
      if (halt && v < 1) held += s.dt;
      d += v * s.dt;
      follow(r, d, p);
      h.age += s.dt;
      h.travel = d / this.size;
      h.run = Math.min(1, v / 4.2);
      h.gape = held && halt ? clamp((held - 0.22) / 0.1, 0, 1) : h.gape * 0.86;
      this.watch(s, p);
      this.sense(s, p);
      this.put(p);
      body.root.visible = d < r.length;
      body.pose(h);
      if (this.landed()) sound?.tread("bare", 0.6 + 0.4 * h.run);
      // Os passos ainda se afastam um pouco, já atrás da parede.
      return d > r.length + 3.5 ? "end" : "go";
    };
  }
  /** Parada no fundo do corredor, até a luz falhar. */
  private still(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      p = l && stand(l, 7.2, 11.6);
    if (!p || !s.seen(p.x - s.x, p.z - s.z, 0)) return;
    const body = this.take("girl"),
      sound = this.speak(),
      { h } = this;
    if (s.calm) return this.vision(p);
    let watched = 0,
      snapped = 0;
    return (s) => {
      h.age += s.dt;
      const { d, seen } = this.sense(s, p);
      if (seen && this.off(s, p) < 0.4) watched += s.dt;
      if (!snapped && (watched > 1.5 || (seen && d < 6.5) || h.age > 8)) {
        snapped = h.age;
        sound?.say("crack");
        sound?.say("giggle", 0.12);
      }
      h.gape = snapped ? Math.min(1, (h.age - snapped) / 0.1) : 0;
      this.watch(s, p);
      this.put(p);
      body.pose(h);
      if (snapped && h.age - snapped > 0.75) this.douse();
      return "go";
    };
  }
  /** Um vulto rápido demais para ter certeza; às vezes ele volta. */
  private streak(s: Sight): Act | undefined {
    const find = (s: Sight, far: number) => {
      const l = lane(s.x, s.z, s.yaw);
      return l && crossing(l, 4.7, far);
    };
    let r = find(s, 7.6 + this.reach);
    if (!r) return;
    const body = this.take("husk"),
      sound = this.speak(),
      p: Pace = { x: 0, z: 0, heading: 0 },
      { h } = this,
      speed = 13;
    body.ink.value = 0.88;
    // Esticado no sentido da corrida, como um borrão.
    body.root.scale.z = this.size * 1.18;
    if (s.calm) {
      sound?.say("rush", 0.6);
      follow(r, r.mid, p);
      return this.vision(p);
    }
    sound?.say("rush", r.mid / speed);
    let d = 0,
      wait = 0,
      back = Math.random() < 0.4;
    return (s) => {
      if (wait > 0) {
        // Silêncio. E de novo, mais perto.
        wait -= s.dt;
        if (wait > 0) return "go";
        const next = find(s, 9);
        if (!next) return "end";
        r = next;
        d = 0;
        sound?.say("rush", r.mid / speed);
      }
      const from = d;
      d += speed * s.dt;
      follow(r!, d, p);
      h.age += s.dt;
      h.run = 1;
      h.travel = d / this.size;
      this.watch(s, p);
      this.sense(s, p, 1.25);
      this.put(p);
      body.root.visible = d < r!.length;
      body.pose(h);
      if (this.landed()) sound?.tread("bare", 1);
      // A lanterna falha logo depois que ele passa.
      if (from < r!.mid + 1.6 && d >= r!.mid + 1.6) this.flick = 0;
      if (d < r!.length + 3 || this.flick >= 0) return "go";
      if (!back) return "end";
      back = false;
      wait = 0.7 + Math.random() * 0.9;
      return "go";
    };
  }
  /** Alguém espia da quina. Olhou de volta, ele recolhe. */
  private peeker(s: Sight): Act | undefined {
    const find = (s: Sight, near: number, far: number) => {
      const l = lane(s.x, s.z, s.yaw);
      return l && nook(l, near, far);
    };
    let n = find(s, 6.2, 13.5);
    if (!n) return;
    const body = this.take("hooded"),
      sound = this.speak(),
      { h } = this;
    h.gape = 0.12;
    let lean = 0,
      looked = 0,
      phase: "out" | "in" | "flee" = "out",
      clock = 0,
      run = 0,
      again = Math.random() < 0.6;
    const p = { x: 0, z: 0, heading: 0 };
    sound?.say("scrape", 0.25);
    return (s) => {
      h.age += s.dt;
      clock += s.dt;
      const { side } = n!;
      p.x = n!.x;
      p.z = n!.z;
      p.heading = n!.heading;
      const { d } = this.sense(s, p, 1.1);
      if (phase === "out") {
        lean += (1 - lean) * (1 - Math.exp(-s.dt * 2.4));
        // A quina o esconde: basta olhar para lá.
        if (this.off(s, p) < 0.3 && lean > 0.55) looked += s.dt;
        else looked = Math.max(0, looked - s.dt);
        if (looked > 0.75 || d < 4.6 || exposed(n!, s.x, s.z) || clock > 11) {
          phase = "in";
          clock = 0;
          sound?.say("gasp");
        }
      } else if (phase === "in") {
        lean *= Math.exp(-s.dt * 16);
        if (clock > 0.24) {
          phase = "flee";
          clock = run = 0;
        }
      } else {
        // Já fora de vista: só os pés descalços indo embora.
        const from = run;
        run += 5 * s.dt;
        if (Math.floor(run) > Math.floor(from)) sound?.tread("bare", 0.95);
        p.x += side * run * Math.cos(p.heading);
        p.z -= side * run * Math.sin(p.heading);
        this.sense(s, p, 1.1);
        if (run > 6.5) {
          const next = again && find(s, 5, 10);
          again = false;
          if (!next) return "end";
          n = next;
          phase = "out";
          clock = looked = lean = 0;
          sound?.say("scrape", 0.25);
        }
      }
      body.root.visible = phase !== "flee";
      if (phase !== "flee") {
        const out = 0.34 * lean;
        p.x -= side * out * Math.cos(p.heading);
        p.z += side * out * Math.sin(p.heading);
        h.lean = -side * lean;
        h.fade = s.calm ? clamp(lean * 1.6, 0, 1) : 1;
        // Punho rente ao batente, que sai uns dez centímetros da parede.
        h.grip = [
          (-side * (HIDE - out + 0.13)) / this.size,
          1.12,
          (BEHIND - 0.09) / this.size,
        ];
        this.watch(s, p);
        this.put(p);
        body.pose(h);
      }
      return "go";
    };
  }
  /** De costas no meio do corredor. A cada piscada da luz, mais perto. */
  private turned(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      spot = l && stand(l, 9, 19);
    if (!spot || !s.seen(spot.x - s.x, spot.z - s.z, 0)) return;
    const body = this.take("doctor"),
      sound = this.speak(),
      p = { ...spot, heading: spot.heading + Math.PI },
      { h } = this;
    if (s.calm) return this.vision(p);
    let stage = 0,
      watched = 0,
      away = 0,
      twist = -1,
      moved = true,
      // Quanto falta do último passo arrastado, para trás, já com a luz de volta.
      drag = 0;
    return (s) => {
      h.age += s.dt;
      const step = Math.min(drag, DRAG.speed * s.dt);
      if (step > 0) {
        drag -= step;
        const d = Math.hypot(p.x - s.x, p.z - s.z);
        p.x += ((s.x - p.x) / d) * step;
        p.z += ((s.z - p.z) / d) * step;
        h.travel -= step / this.size;
      }
      h.run += ((step > 0 ? 0.4 : 0) - h.run) * (1 - Math.exp(-s.dt * 9));
      const { d, seen } = this.sense(s, p);
      if (seen && this.off(s, p) < 0.55) {
        watched += s.dt;
        away = 0;
      } else away += s.dt;
      // Desviou o olhar: quando voltar, não tem ninguém.
      if ((away > 0.9 || h.age > 14) && twist < 0) return "end";
      if (twist < 0) {
        if (!moved && this.flick >= BLINK.gone) {
          // No escuro ele encurta a distância, sempre de costas.
          moved = true;
          const end = Math.max(2.5, d * (stage === 1 ? 0.6 : 0.52)),
            next = Math.min(d, end + DRAG.length);
          drag = next - end;
          h.run = 0.4;
          p.x = s.x + ((p.x - s.x) / d) * next;
          p.z = s.z + ((p.z - s.z) / d) * next;
          p.heading = Math.atan2(p.x - s.x, p.z - s.z);
          sound?.tread("boot", 1);
        }
        const last = d < 3.4;
        if (moved && !drag && watched > (last ? 0.9 : 1.35)) {
          watched = 0;
          if (last) {
            twist = 0;
            sound?.say("crack");
            sound?.say("crack", 0.34);
            sound?.say("crack", 0.6);
          } else {
            stage++;
            moved = false;
            this.flick = 0;
          }
        }
        h.gaze = 0;
      } else {
        // Só a cabeça vira, aos trancos, até ficar de frente.
        twist += s.dt;
        const notch = [0, 0.34, 0.6].reduce(
          (sum, at) => sum + clamp((twist - at) / 0.09, 0, 1),
          0,
        );
        h.gaze = (notch / 3) * Math.PI;
        h.gape = clamp((twist - 0.6) / 0.2, 0, 1) * 0.5;
        if (twist > 1.02) return "strike";
      }
      this.put(p);
      body.pose(h);
      if (this.landed() && drag) sound?.tread("boot", 0.7);
      return "go";
    };
  }
  /** Pelo teto: vem até perto, olha para baixo e volta de costas. */
  private crawler(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw),
      r = l && approach(l, 6.6, 10.5 + this.reach, 4.3);
    if (!r) return;
    const body = this.take("husk"),
      sound = this.speak(),
      p: Pace = { x: 0, z: 0, heading: 0 },
      { h } = this;
    if (s.calm) {
      follow(r, r.length, p);
      return this.vision(p, true);
    }
    h.crawl = true;
    let d = 0,
      v = 3.3,
      held = 0;
    return (s) => {
      // Se a Kai avança, ele para antes de passar por cima dela.
      const under = Math.hypot(p.x - s.x, p.z - s.z) < 3.4 && d > 4,
        halt = held < 1.7 && (held > 0 || under || d > r.length - 0.4);
      v += ((halt ? 0 : held ? -6.8 : 3.3) - v) * (1 - Math.exp(-s.dt * 8));
      if (halt && Math.abs(v) < 0.5) {
        if (!held) sound?.say("breath", 0.1);
        held += s.dt;
      }
      d += v * s.dt;
      follow(r, Math.max(0, d), p);
      h.age += s.dt;
      h.travel = d / this.size;
      h.run = clamp(Math.abs(v) / 2.4, 0.12, 1);
      // Para, acha a Kai lá embaixo, e a cabeça tomba.
      h.gape = held && halt ? clamp((held - 0.6) / 0.12, 0, 1) : h.gape * 0.92;
      this.watch(s, p);
      this.sense(s, p, 1.15);
      this.put(p);
      this.hang(p.heading);
      body.root.visible = d > 0;
      body.pose(h);
      if (this.landed())
        sound?.tread("nail", 0.75 + 0.25 * Math.min(1, Math.abs(v) / 5));
      return held && d < -3 ? "end" : "go";
    };
  }
  /** Os passos que continuam depois que os seus param. */
  private follower(s: Sight): Act | undefined {
    if (!s.walking || this.trail.length < 14) return;
    const body = this.take("hooded"),
      sound = this.speak(),
      { h } = this,
      due: number[] = [],
      p = { x: s.x, z: s.z, heading: 0 };
    body.root.visible = false;
    let steps = s.steps,
      heard = 0,
      gap = 5.2,
      stopped = 0,
      shown = -1;
    return (s) => {
      h.age += s.dt;
      if (shown >= 0) {
        shown += s.dt;
        h.fade = s.calm ? Math.min(1, shown / 0.4) : 1;
        h.gape = clamp((shown - 0.28) / 0.12, 0, 1);
        if (!s.calm) {
          // Um passo só, cambaleando para cima dela.
          const d = Math.hypot(p.x - s.x, p.z - s.z),
            step = Math.min(Math.max(0, d - 1.5), 0.85 * s.dt);
          p.x += ((s.x - p.x) / d) * step;
          p.z += ((s.z - p.z) / d) * step;
          h.travel += step / this.size;
          h.run = 0.4;
          this.put(p);
        }
        this.watch(s, p);
        this.sense(s, p);
        body.pose(h);
        return shown > 0.62 ? "strike" : "go";
      }
      // O passo dele vem logo depois do dela, um pouco mais perto a cada um.
      for (; steps < s.steps; steps++) {
        due.push(h.age + 0.29);
        gap = Math.max(2.7, gap - 0.2);
      }
      if (s.walking) stopped = 0;
      else {
        if (!stopped && heard > 2) due.push(h.age + 0.36, h.age + 0.86);
        stopped += s.dt;
      }
      if (!this.behind(s, gap, p)) return "end";
      this.sense(s, p, 1.15);
      while (due.length && due[0] <= h.age) {
        due.shift();
        heard++;
        sound?.tread("bare", 0.95);
      }
      if (heard > 2 && this.off(s, p) < 0.85) {
        // Ela se virou: ele está ali.
        for (const far of [gap, 3.4, 2.8, 2.3])
          if (this.behind(s, far, p) && s.seen(p.x - s.x, p.z - s.z, 0.25)) {
            if (Math.hypot(p.x - s.x, p.z - s.z) < 1.9) continue;
            p.heading = Math.atan2(s.x - p.x, s.z - p.z);
            this.put(p);
            body.root.visible = true;
            shown = 0;
            sound?.say("gasp");
            return "go";
          }
        return "end";
      }
      if (h.age > 17 || stopped > 3.4) {
        // Não olhou. Só o ar na nuca, e mais nada.
        sound?.place(Math.random() < 0.5 ? -0.75 : 0.75, 0.95, 3200);
        sound?.say("breath");
        body.root.visible = false;
        this.sound = undefined;
        window.setTimeout(() => sound?.leave(0.6), 2200);
        return "end";
      }
      return "go";
    };
  }
  /** Ela mesma, no fim do corredor, andando como num espelho. */
  private mirror(s: Sight): Act | undefined {
    const l = lane(s.x, s.z, s.yaw, 8),
      far = l && stand(l, 17 - this.reach, 34);
    if (!l || !far || !s.seen(far.x - s.x, far.z - s.z, 0)) return;
    const body = this.take("double"),
      sound = this.speak(),
      { h } = this,
      { ax, az, rx, rz } = l,
      ox = s.x,
      oz = s.z,
      // Mesmo lado do corredor, à mesma distância do vidro que não existe.
      side = (s.x - far.x) * rx + (s.z - far.z) * rz,
      p = { x: far.x + rx * side, z: far.z + rz * side, heading: far.heading };
    if (s.calm) return this.vision(p);
    let own = 0,
      away = 0,
      speed = 0;
    return (s) => {
      h.age += s.dt;
      const go = (s.x - ox) * ax + (s.z - oz) * az,
        slip = (s.x - ox) * rx + (s.z - oz) * rz,
        near = Math.hypot(p.x - s.x, p.z - s.z);
      // Perto demais, o reflexo deixa de obedecer: a Kai para e ela não.
      if (own > 0 || near < 5 || (near < 9 && !s.walking && h.age > 1.5))
        own += s.dt * 2.6;
      const x = far.x + rx * (side + slip) - ax * (go + own),
        z = far.z + rz * (side + slip) - az * (go + own),
        moved = Math.hypot(x - p.x, z - p.z);
      if (!open(index(x, z))) {
        this.douse();
        return "go";
      }
      p.x = x;
      p.z = z;
      // O rumo dela, invertido como no vidro.
      const fx = -Math.sin(s.yaw),
        fz = -Math.cos(s.yaw),
        ahead = fx * ax + fz * az,
        across = fx * rx + fz * rz;
      p.heading = own
        ? Math.atan2(s.x - x, s.z - z)
        : Math.atan2(-ahead * ax + across * rx, -ahead * az + across * rz);
      speed +=
        (moved / Math.max(1e-3, s.dt) - speed) * (1 - Math.exp(-s.dt * 12));
      h.travel += moved / this.size;
      h.run = clamp(speed / 7.4, 0, 1);
      h.gape = own ? clamp((own - 0.6) / 2, 0, 1) * 0.7 : 0;
      // As pernas seguem; o resto do corpo desaprende.
      h.odd = clamp(own / 1.6, 0, 1);
      this.watch(s, p);
      const { d, seen } = this.sense(s, p, 1.1);
      this.put(p);
      body.pose(h);
      if (this.landed()) sound?.tread("boot", 0.9);
      away = seen && this.off(s, p) < 1.1 ? 0 : away + s.dt;
      if (away > 0.7) return "end";
      if (h.age > 24 || d > 30) this.douse();
      return own && d < 2.3 ? "strike" : "go";
    };
  }
}
/** O passo arrastado do Doutor: metros e metros por segundo. */
const DRAG = { length: 0.55, speed: 0.62 } as const,
  /** Quanto da lanterna vale com o rosto colado nela. */
  LIT = 0.4,
  gazeAt = { x: 0, y: 1.62, z: 0 },
  angles = new T.Euler(),
  stance = new T.Quaternion(),
  spin = new T.Quaternion(),
  spot = new T.Vector3(),
  face = new T.Vector3(),
  grasp = () => ({
    on: 0,
    at: new T.Vector3(),
    fingers: new T.Vector3(),
    palm: new T.Vector3(),
    curl: 0,
  }),
  seized: Seized = {
    head: new T.Quaternion(),
    gape: 0,
    grin: 0,
    brow: 0,
    hunch: 0,
    hands: [grasp(), grasp()],
  };
