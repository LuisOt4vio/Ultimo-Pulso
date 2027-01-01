import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { compiled } from "./compile";
import { crew } from "./crew";
import { prefs, resolutions } from "./settings";
import type { Member } from "./troupe";
import { Agenda, plan, roles, type Act, type Emote, type Plan } from "./lobbyAgenda";
import { Actor, type Model } from "./lobbyActor";
import { LobbySet, ambience } from "./lobbySet";
import { ease, readMoves, turma, unzip, type Library } from "./lobbyMotion";

export interface Guest {
  id: string;
  face: number;
  me: boolean;
  away: boolean;
  emote?: { kind: Emote; n: number };
}
/** Uma pessoa no palco. O corpo (`actor`) chega depois, quando carrega. */
interface Body {
  id: string;
  who: Member;
  slot: number;
  me: boolean;
  away: boolean;
  emote?: number;
  actor?: Actor;
  /** Corpo pronto, à espera de o de agora escurecer. */
  next?: Actor;
  /** 1 = só o vulto escuro; 0 = aceso. */
  veil: number;
  /** Some e aparece: 1 = não está à vista. */
  gone: number;
  goneWant: number;
  speed: number;
  /** Entrando pelo elevador: quanto falta para sair andando. */
  wait: number;
  walking: boolean;
  /** Já pode aparecer no lugar. */
  entering: boolean;
  lost: boolean;
  act?: Act;
  actLeft: number;
  glance: number;
  glanceAt: string | null;
  wander: T.Vector3;
  /** Está olhando para a câmera. */
  seen: boolean;
  turn: number;
  ghost: number;
}
const clamp = T.MathUtils.clamp;
const near = (a: number, b: number, speed: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-speed * dt));
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const CABIN = -4.4,
  SILL = -3.35,
  /** Entram um pouco mais depressa que o ator gravado. */
  HASTE = 1.14;

/** Do melhor ao mais leve: tamanho da imagem e do reflexo no piso. */
const LEVELS = [
  [1, 0.34],
  [0.86, 0.34],
  [0.74, 0.3],
  [0.74, 0.2],
  [0.6, 0.2],
  [0.6, 0],
  [0.5, 0],
] as const;

/** Silhueta de quem ainda está carregando. */
function shadowOf() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.filter = "blur(5px)";
  g.fillStyle = "#fff";
  g.beginPath();
  g.ellipse(128, 62, 25, 33, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(116, 84);
  g.bezierCurveTo(112, 112, 62, 106, 58, 140);
  g.bezierCurveTo(48, 190, 50, 230, 46, 276);
  g.lineTo(64, 282);
  g.bezierCurveTo(70, 240, 76, 210, 84, 184);
  g.lineTo(86, 262);
  g.bezierCurveTo(82, 340, 88, 410, 88, 488);
  g.lineTo(76, 502);
  g.lineTo(116, 502);
  g.bezierCurveTo(116, 430, 122, 360, 128, 292);
  g.bezierCurveTo(134, 360, 140, 430, 140, 502);
  g.lineTo(180, 502);
  g.lineTo(168, 488);
  g.bezierCurveTo(168, 410, 174, 340, 170, 262);
  g.lineTo(172, 184);
  g.bezierCurveTo(180, 210, 186, 240, 192, 282);
  g.lineTo(210, 276);
  g.bezierCurveTo(206, 230, 208, 190, 198, 140);
  g.bezierCurveTo(194, 106, 144, 112, 140, 84);
  g.fill();
  return new T.CanvasTexture(c);
}

/** As formas do rosto vêm também no corpo, todas zeradas: lá só custam tempo. */
function lighten(mesh: T.Mesh) {
  const shapes = mesh.geometry.morphAttributes.position;
  if (!shapes) return;
  const still = shapes.every((a) => {
    for (let i = 0; i < a.count; i++)
      if (Math.abs(a.getX(i)) + Math.abs(a.getY(i)) + Math.abs(a.getZ(i)) > 1e-3) return false;
    return true;
  });
  if (!still) return;
  mesh.geometry.morphAttributes = {};
  mesh.morphTargetInfluences = undefined;
  mesh.morphTargetDictionary = undefined;
}

export class LobbyScene {
  readonly canvas = document.createElement("canvas");
  /** Chamado quando a primeira imagem está pronta. */
  onReady = () => {};
  calm = false;
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(27, 1, 0.1, 40);
  private set = new LobbySet();
  private air: T.WebGLRenderTarget;
  private library: Library = { bones: [], clips: new Map() };
  private agenda = new Agenda((c) => this.library.clips.get(c)?.length ?? 4);
  private bodies = new Map<string, Body>();
  private leaving: Body[] = [];
  private models = new Map<Member, Promise<Model>>();
  private made: Model[] = [];
  private plan: Plan = plan(4, 1.7);
  /** Distância e altura da imagem agora, a caminho das do plano. */
  private lens = [0, 0];
  private count = 0;
  private frame = 0;
  private last = 0;
  private time = 0;
  private dead = false;
  private shown = false;
  private gateHold = 0;
  private mouse = [0, 0, 0, 0];
  private size = [0, 0];
  private ratioMax = 1;
  private slow: number[] = [];
  /** Degrau de qualidade, e há quantas medidas está tudo bem nele. */
  private level = 0;
  private calmFor = 0;
  private patience = 8;
  private busy = 0;
  private ghostMap = shadowOf();
  private ghostShape = new T.PlaneGeometry(0.93, 1.86).translate(0, 0.91, 0);
  private ghosts: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  /** Quanto cada nome subiu para não cobrir o vizinho. */
  private lifts = new WeakMap<HTMLElement, number>();
  private watch: ResizeObserver;
  private moves: Promise<void>;

  constructor(
    private host: HTMLElement,
    /** Elementos que acompanham as pessoas: nomes, lugares vazios e toques. */
    private tags: ReadonlyMap<string, HTMLElement>,
  ) {
    this.canvas.setAttribute("aria-hidden", "true");
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    }));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16 * prefs().brightness;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = prefs().shadows === "low" ? T.PCFShadowMap : T.PCFSoftShadowMap;
    this.scene.background = new T.Color(0x0b0a09);
    this.scene.fog = new T.FogExp2(0x15130f, 0.042);
    this.air = ambience(renderer);
    this.scene.environment = this.air.texture;
    this.scene.environmentIntensity = 0.34;
    this.scene.add(this.set.root);
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(
        this.ghostShape,
        new T.MeshBasicMaterial({
          map: this.ghostMap,
          alphaMap: this.ghostMap,
          color: 0x40372b,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      m.visible = false;
      m.renderOrder = 2;
      this.ghosts.push(m);
      this.scene.add(m);
    }
    // Primeiro só o que a entrada usa; o resto chega com a turma já no palco.
    const bring = async (name: string) => {
      const bytes = await unzip(await turma(name));
      if (!this.dead) readMoves(bytes, this.library);
    };
    this.moves = bring("gestos-base.bin");
    this.moves
      .then(() => bring("gestos-mais.bin"))
      .catch((e) => console.warn("Gestos do lobby:", e));
    host.prepend(this.canvas);
    this.watch = new ResizeObserver(() => this.fit());
    this.watch.observe(host);
    this.canvas.addEventListener("webglcontextlost", this.lost);
    addEventListener("pointermove", this.point, { passive: true });
    document.addEventListener("visibilitychange", this.wake);
    void this.set.ready().then(async () => {
      if (this.dead) return;
      await compiled(renderer, this.scene, this.camera);
      if (this.dead) return;
      this.shown = true;
      this.onReady();
    });
    this.wake();
  }

  private point = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    this.mouse[0] = (e.clientX / innerWidth) * 2 - 1;
    this.mouse[1] = (e.clientY / innerHeight) * 2 - 1;
  };
  private lost = (e: Event) => e.preventDefault();
  private wake = () => {
    cancelAnimationFrame(this.frame);
    this.last = 0;
    if (!document.hidden && !this.dead)
      this.frame = requestAnimationFrame(this.draw);
  };
  private fit() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.size = [w, h];
    const top = resolutions[prefs().resolution],
      // O palco é uma cena pequena: aguenta mais pontos que o jogo.
      cap = Math.sqrt((Math.max(top.width, 1920) * Math.max(top.height, 1080)) / (w * h));
    this.ratioMax = Math.min(devicePixelRatio, 2, cap);
    this.apply();
    this.replan();
  }
  private apply() {
    const [w, h] = this.size,
      [scale, mirror] = LEVELS[this.level],
      ratio = Math.max(Math.min(0.7, this.ratioMax), this.ratioMax * scale);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.set.resize(w * ratio, h * ratio, mirror);
  }
  private replan() {
    const [w, h] = this.size;
    if (!w || !this.count) return;
    this.plan = this.measure();
    this.lens = [this.plan.camera.z, this.plan.rise];
    this.camera.aspect = w / h;
    this.camera.fov = this.plan.fov;
    this.camera.updateProjectionMatrix();
    this.set.frame(w < h, this.plan.spots[0]);
    for (const b of this.bodies.values())
      if (b.actor && !b.walking && b.wait <= 0) this.stand(b);
  }
  private measure = () =>
    plan(
      this.count,
      this.size[0] / this.size[1],
      Math.max(0, ...[...this.bodies.values()].map((b) => b.slot)),
    );
  private spot = (b: { slot: number }) =>
    this.plan.spots[Math.min(b.slot, this.plan.spots.length - 1)];
  /** Põe a pessoa no lugar dela, sem caminhada. */
  private stand(b: Body) {
    const s = this.spot(b);
    b.turn = s.turn;
    b.actor!.place.position.set(s.x, 0, s.z);
    b.actor!.place.rotation.y = s.turn;
    b.actor!.settle();
  }

  /** Quem está na sala agora. Mexe só em quem mudou. */
  seat(list: (Guest | null)[]) {
    const first = !this.count,
      again = this.count !== list.length;
    this.count = list.length;
    if (again) this.replan();
    const here = new Set(list.flatMap((g) => (g ? [g.id] : [])));
    for (const b of [...this.bodies.values()])
      if (!here.has(b.id)) this.leave(b);
    for (const g of list) {
      if (!g) continue;
      const who = crew[g.face]?.id ?? crew[0].id;
      let b = this.bodies.get(g.id);
      if (!b) {
        b = this.welcome(g, who, first || this.calm || list.length === 1);
      } else if (b.who !== who) this.swap(b, who);
      if (again || b.me !== g.me) {
        b.me = g.me;
        b.slot = this.slotFor(b);
        if (b.actor && b.wait <= 0 && !b.walking) this.stand(b);
        this.agenda.sit(b.id, b.who, this.spot(b).x);
      }
      if (b.away !== g.away) {
        b.away = g.away;
        this.agenda.setAway(b.id, g.away);
        if (!g.away && b.act?.clip === roles[b.who].phone) b.actLeft = 0;
      }
      if (g.emote && g.emote.n !== b.emote) {
        if (b.emote !== undefined || !first) this.emote(b.id, g.emote.kind);
      }
      b.emote = g.emote?.n ?? -1;
    }
    // Chegou ou saiu alguém: a câmera se ajeita devagar.
    if (this.size[0]) this.plan = this.measure();
  }
  private slotFor(b: { id: string; me: boolean; slot: number }) {
    if (b.me || this.count === 1) return 0;
    const taken = new Set(
      [...this.bodies.values()].filter((o) => o.id !== b.id).map((o) => o.slot),
    );
    if (b.slot > 0 && b.slot < this.count && !taken.has(b.slot)) return b.slot;
    for (let i = 1; i < this.count; i++) if (!taken.has(i)) return i;
    return 0;
  }
  /** Lugares sem ninguém, para o convite. */
  empty() {
    const taken = new Set([...this.bodies.values()].map((b) => b.slot));
    return Array.from({ length: this.count }, (_, i) => i).filter((i) => !taken.has(i));
  }
  private welcome(g: Guest, who: Member, inPlace: boolean): Body {
    const b: Body = {
      id: g.id,
      who,
      slot: -1,
      me: g.me,
      away: false,
      veil: 1,
      gone: 1,
      goneWant: 1,
      speed: 1,
      wait: 0,
      walking: false,
      entering: !inPlace,
      lost: false,
      actLeft: 0,
      glance: 0,
      glanceAt: null,
      wander: new T.Vector3(0, 1.4, 6),
      seen: true,
      turn: 0,
      ghost: 0,
    };
    b.slot = this.slotFor(b);
    this.bodies.set(b.id, b);
    this.agenda.sit(b.id, who, this.spot(b).x, !inPlace);
    void this.dress(b, who);
    return b;
  }
  /** Busca o corpo e só troca se a pessoa ainda quiser ser essa. */
  private async dress(b: Body, who: Member) {
    let actor: Actor;
    this.busy++;
    try {
      const [model] = await Promise.all([this.model(who), this.moves, this.set.ready()]);
      if (this.stale(b, who)) return;
      actor = new Actor(who, model, this.library);
      actor.play(this.library.clips.get(roles[who].rest[0]), { loop: true, from: Math.random() * 6 });
      await this.warm(actor);
    } catch (e) {
      if (this.dead) return;
      console.warn("Pessoa do lobby:", who, e);
      if (!this.stale(b, who)) {
        b.lost = true;
        // Sem corpo, fica a silhueta com o nome; ninguém espera por ela.
        b.entering = false;
      }
      return;
    } finally {
      this.busy--;
    }
    if (this.stale(b, who)) return actor.dispose();
    b.lost = false;
    if (b.actor) {
      // Primeiro o de agora escurece; `show` faz a troca no escuro.
      b.next?.dispose();
      b.next = actor;
      return;
    }
    this.enter(b, actor);
  }
  /** O corpo entra em cena: pelo elevador, ou acendendo no lugar da silhueta. */
  private enter(b: Body, actor: Actor, swapped = false) {
    b.actor = actor;
    b.gone = b.goneWant = 0;
    b.veil = 1;
    actor.look.gone.value = 0;
    actor.look.veil.value = 1;
    this.scene.add(actor.place);
    if (b.entering && !swapped) {
      const ahead = [...this.bodies.values()].filter((o) => o !== b && o.wait > 0).length;
      b.wait = 0.85 + ahead * 1.3;
      b.veil = 0;
      actor.place.position.set((this.spot(b).x > 0 ? 1 : -1) * 0.3, 0, CABIN);
      actor.place.rotation.y = 0;
      actor.settle();
      this.agenda.arrive(b.id);
      return;
    }
    b.entering = false;
    b.walking = false;
    b.wait = 0;
    this.stand(b);
    actor.step(0, this.calm);
    if (!this.calm && (b.me || swapped)) this.agenda.introduce(b.id, swapped ? 0.15 : 0.9);
  }
  private stale = (b: Body, who: Member) =>
    this.dead || this.bodies.get(b.id) !== b || b.who !== who;
  private swap(b: Body, who: Member) {
    b.who = who;
    this.agenda.sit(b.id, who, this.spot(b).x, b.entering);
    b.act = undefined;
    b.actLeft = 0;
    void this.dress(b, who);
  }
  private leave(b: Body) {
    this.bodies.delete(b.id);
    this.agenda.rise(b.id);
    b.next?.dispose();
    if (b.actor) this.fade(b, b.actor, 1.05);
  }
  /** Um corpo que se desfaz sozinho, fora da lista da sala. */
  private fade(b: Body, actor: Actor, speed = 2.4) {
    this.leaving.push({ ...b, actor, next: undefined, goneWant: 1, speed, walking: false });
  }
  private model(who: Member) {
    let m = this.models.get(who);
    if (!m) {
      m = this.fetchModel(who).catch(async (e) => {
        // Rede falhou: tenta mais uma vez.
        await new Promise((r) => setTimeout(r, 900));
        if (this.dead) throw e;
        return this.fetchModel(who);
      });
      this.models.set(who, m);
      // Se falhou de vez, quem escolher de novo tenta de novo.
      m.catch(() => this.models.delete(who));
    }
    return m;
  }
  private async fetchModel(who: Member): Promise<Model> {
    const bytes = await turma(`${who}.glb`),
      { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, ""),
      own = new Set<{ dispose(): void }>();
    scene.traverse((o) => {
      const mesh = o as T.Mesh;
      if (!mesh.isMesh) return;
      own.add(mesh.geometry);
      lighten(mesh);
      for (const m of [mesh.material].flat() as T.MeshStandardMaterial[]) {
        own.add(m);
        for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap])
          if (t) {
            t.anisotropy = 4;
            own.add(t);
          }
        // Cabelo, cílios e barba: recorte suave, sem serrilhado.
        if (m.alphaTest > 0 || m.transparent) {
          m.transparent = false;
          m.depthWrite = true;
          m.alphaTest = m.alphaTest || 0.35;
          m.alphaToCoverage = true;
          m.side = T.DoubleSide;
        }
      }
    });
    const model = {
      root: scene,
      dispose: () =>
        own.forEach((o) => {
          const image = (o as T.Texture).image as ImageBitmap | undefined;
          o.dispose();
          image?.close?.();
        }),
    };
    if (this.dead) {
      model.dispose();
      throw new Error("palco fechado");
    }
    this.made.push(model);
    return model;
  }
  /** Sobe texturas e programas aos poucos, para a entrada não engasgar. */
  private async warm(actor: Actor) {
    const maps = new Set<T.Texture>();
    actor.place.traverse((o) => {
      const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined;
      for (const t of [m?.map, m?.normalMap, m?.roughnessMap]) if (t) maps.add(t);
    });
    for (const t of maps) {
      if (this.dead) return;
      this.renderer.initTexture(t);
      if (this.shown && !document.hidden) await new Promise(requestAnimationFrame);
    }
    if (!this.dead) await compiled(this.renderer, actor.place, this.camera, this.scene);
  }
  /** Deixa por perto quem pode ser escolhido a seguir. */
  preload() {
    void (async () => {
      for (const c of crew) {
        if (this.dead) return;
        await this.model(c.id).catch(() => {});
        await new Promise((r) => setTimeout(r, 400));
      }
    })();
  }
  emote(id: string, kind: Emote) {
    const b = this.bodies.get(id);
    if (b?.actor && b.wait <= 0 && !b.walking) this.agenda.emote(id, kind);
  }

  private begin(act: Act) {
    const b = this.bodies.get(act.id),
      clip = this.library.clips.get(act.clip);
    // O segundo arquivo ainda não chegou: fica no repouso.
    if (!b?.actor || !clip || b.walking || b.wait > 0) return;
    // No celular fica até voltar.
    const phone = act.clip === roles[b.who].phone;
    if (phone && (!b.away || b.act?.clip === act.clip)) return;
    b.act = act;
    b.actLeft = phone ? Infinity : Math.min(act.last ?? Infinity, clip.length - (act.from ?? 0));
    b.actor.play(clip, { fade: 0.55, from: act.from, loop: phone });
    b.actor.mood = act.mood;
  }

  private draw = (now: number) => {
    this.frame = requestAnimationFrame(this.draw);
    const limit = prefs().frameLimit;
    if (limit && this.last && now - this.last < 1000 / limit - 1) return;
    const dt = this.last ? Math.min(0.066, (now - this.last) / 1000) : 1 / 60;
    if (this.last) this.pace(now - this.last);
    this.last = now;
    if (this.size[0] && this.count) this.step(dt);
  };
  /** Fora do alvo por um tempo: diminui a imagem; com folga, tenta voltar. */
  private pace(ms: number) {
    // Carregar alguém pesa por um instante: não conta.
    if (!this.shown || this.busy || ms > 250) {
      this.slow = [];
      return;
    }
    this.slow.push(ms);
    if (this.slow.length < 50) return;
    // Um quadro atrasado em cada quatro já se vê: não basta a metade estar em dia.
    const ranked = this.slow.sort((a, b) => a - b),
      mid = ranked[30],
      late = ranked[37];
    this.slow = [];
    if (late > 18.5 && this.level < LEVELS.length - 1) {
      // Subiu há pouco e não aguentou: demora mais para tentar de novo.
      this.patience = this.calmFor < 0 ? 90 : 8;
      this.level++;
    } else if (mid < 17.6 && late < 17.9 && ++this.calmFor > this.patience && this.level) {
      this.level--;
      this.calmFor = -6;
      return this.apply();
    } else return;
    this.calmFor = 0;
    this.apply();
  }

  private step(dt: number) {
    this.time += dt;
    this.agenda.calm = this.calm;
    for (const act of this.agenda.step(dt)) this.begin(act);
    // A câmera respira e acompanha o mouse de leve.
    this.lens[0] = near(this.lens[0], this.plan.camera.z, 1.6, dt);
    this.lens[1] = near(this.lens[1], this.plan.rise, 1.6, dt);
    const [w, h] = this.size;
    this.camera.setViewOffset(w, h, 0, this.lens[1] * h, w, h);
    const c = this.plan.camera,
      t = this.calm ? 0 : this.time;
    for (const k of [0, 1])
      this.mouse[k + 2] = near(this.mouse[k + 2], this.calm ? 0 : this.mouse[k], 1.8, dt);
    this.camera.position.set(
      c.x + Math.sin(t * 0.23) * 0.07 + this.mouse[2] * 0.2,
      c.y + Math.sin(t * 0.31 + 1) * 0.028 - this.mouse[3] * 0.07,
      this.lens[0] + Math.sin(t * 0.17 + 2) * 0.09,
    );
    this.camera.lookAt(
      c.aim[0] + this.mouse[2] * 0.05,
      c.aim[1] + Math.sin(t * 0.27) * 0.008,
      c.aim[2],
    );
    this.camera.updateMatrixWorld();

    let comer: Body | undefined;
    for (const b of this.bodies.values()) if (b.actor && (b.wait > 0 || b.walking)) comer = b;
    const shades: { x: number; z: number; size: number }[] = [];
    let hold = false;
    for (const b of this.bodies.values()) {
      if (!b.actor) continue;
      if (b.wait > 0) {
        hold = true;
        b.wait -= dt;
        if (b.wait <= 0) {
          b.walking = true;
          b.entering = false;
          b.actor.play(this.library.clips.get(roles[b.who].walk), { fade: 0.35, loop: true, rate: HASTE });
        }
      }
      if (b.walking) {
        if (b.actor.place.position.z < SILL + 0.9) hold = true;
        this.walk(b, dt);
      } else if (b.wait <= 0) this.live(b, dt);
      this.look(b, comer, dt);
      this.show(b, dt);
      b.actor.step(this.calm ? dt * 0.55 : dt, this.calm);
      this.shadow(b, shades);
    }
    this.leaving = this.leaving.filter((b) => {
      this.show(b, dt);
      b.actor!.step(dt, this.calm);
      this.shadow(b, shades);
      if (b.gone < 1) return true;
      b.actor!.dispose();
      return false;
    });
    this.gateHold = hold ? 0.5 : this.gateHold - dt;
    this.set.gateWant = this.gateHold > 0 ? 1 : 0;
    this.set.shade(shades);
    this.set.step(dt, this.time, this.calm);
    this.haunt(dt);
    this.set.reflect(this.renderer, this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.pin();
  }

  /** Caminha do elevador até o lugar e vira para a frente. */
  private walk(b: Body, dt: number) {
    const a = b.actor!,
      p = a.place.position,
      s = this.spot(b),
      clip = this.library.clips.get(roles[b.who].walk);
    if (!clip) {
      b.walking = false;
      return this.stand(b);
    }
    const speed = (clip.travel / clip.length) * HASTE,
      // Sai reto pela porta e só então toma o rumo do lugar.
      aim = p.z < SILL ? { x: p.x * 0.7, z: SILL + 0.4 } : s,
      dx = aim.x - p.x,
      dz = aim.z - p.z,
      left = Math.hypot(s.x - p.x, s.z - p.z),
      stopping = a.player.clip !== clip,
      go = speed * a.player.stride * dt;
    if (!stopping) {
      const head = Math.atan2(dx, dz);
      a.place.rotation.y += turned(head - a.place.rotation.y) * (1 - Math.exp(-4 * dt));
      // O fim da caminhada gasta meia passagem de distância.
      if (left < speed * 0.34 + 0.03) a.play(this.library.clips.get(this.agenda.rest(b.id)), { fade: 0.66, loop: true });
    } else {
      a.place.rotation.y += turned(s.turn - a.place.rotation.y) * (1 - Math.exp(-4.5 * dt));
    }
    const d = Math.hypot(dx, dz) || 1;
    if (!stopping || left > 0.01) {
      p.x += (dx / d) * Math.min(go, d);
      p.z += (dz / d) * Math.min(go, d);
    }
    if (stopping && a.player.stride < 0.01) {
      b.walking = false;
      b.turn = a.place.rotation.y;
      this.agenda.landed(b.id);
    }
  }
  /** No lugar: volta ao repouso e vira de leve para quem conversa. */
  private live(b: Body, dt: number) {
    const a = b.actor!,
      s = this.spot(b);
    if (b.act && (b.actLeft -= dt) < 0.5) {
      b.act = undefined;
      a.mood = "calmo";
      a.play(this.library.clips.get(this.agenda.rest(b.id)), { fade: 0.75, loop: true, from: Math.random() * 5 });
    }
    let turn = s.turn;
    const g = b.act?.gaze;
    if (typeof g === "object") {
      const o = this.bodies.get(g.at);
      if (o?.actor && !o.walking) {
        const q = o.actor.place.position;
        turn += clamp(turned(Math.atan2(q.x - s.x, q.z - s.z) - s.turn) * 0.36, -0.5, 0.5);
      }
    }
    b.turn += turned(turn - b.turn) * (1 - Math.exp(-2.4 * dt));
    a.place.rotation.y = b.turn;
    a.place.position.x = near(a.place.position.x, s.x, 3, dt);
    a.place.position.z = near(a.place.position.z, s.z, 3, dt);
  }
  private look(b: Body, comer: Body | undefined, dt: number) {
    const a = b.actor!,
      g = b.act?.gaze ?? "livre";
    a.gaze = g;
    const person = (id: string | null) => {
      const o = id ? this.bodies.get(id) : undefined;
      if (!o?.actor || o === b) return false;
      o.actor.eyesAt(a.target);
      // Para trás, o pescoço vira até onde dá; bem às costas, ninguém olha.
      const at = Math.atan2(a.target.x - a.place.position.x, a.target.z - a.place.position.z);
      return Math.abs(turned(at - a.place.rotation.y)) < 2.6;
    };
    if (b.walking || b.wait > 0) {
      a.gaze = "camera";
      a.target.copy(this.camera.position);
      return;
    }
    if (typeof g === "object" && person(g.at)) return;
    if (comer && comer !== b && g !== "camera" && !b.away && person(comer.id)) {
      a.gaze = { at: comer.id };
      return;
    }
    if (g !== "camera") {
      b.glance -= dt;
      if (b.glance < 0) {
        const roll = Math.random(),
          others = [...this.bodies.keys()].filter((id) => id !== b.id);
        b.glance = 1.6 + Math.random() * 3.4;
        b.glanceAt = roll < 0.24 && others.length ? others[Math.floor(Math.random() * others.length)] : null;
        b.seen = roll > (b.me ? 0.32 : 0.46);
        if (b.seen) b.wander.copy(this.camera.position);
        else {
          const at = a.place.rotation.y + (Math.random() - 0.5) * 1.5;
          b.wander.set(
            a.place.position.x + Math.sin(at) * 5,
            0.9 + Math.random() * 1.1,
            a.place.position.z + Math.cos(at) * 5,
          );
        }
      }
      if (person(b.glanceAt)) return;
      if (b.seen && !b.away && g === "livre") a.gaze = "camera";
      a.target.copy(b.wander);
      return;
    }
    a.target.copy(this.camera.position);
  }
  private show(b: Body, dt: number) {
    const a = b.actor!;
    b.gone = clamp(b.gone + Math.sign(b.goneWant - b.gone) * dt * b.speed, 0, 1);
    if (Math.abs(b.goneWant - b.gone) < 0.005) b.gone = b.goneWant;
    b.veil = clamp(b.veil + (b.next ? dt * 4.5 : -dt * 1.5), 0, 1);
    a.look.veil.value = ease(b.veil);
    if (b.next && b.veil >= 1 && this.bodies.get(b.id) === b) {
      const next = b.next;
      b.next = undefined;
      a.dispose();
      return this.enter(b, next, true);
    }
    a.look.gone.value = b.gone;
    a.look.dim.value = near(a.look.dim.value, b.away ? 1 : 0, 2.5, dt);
    const body = b.gone < 0.6;
    a.cast(body);
    a.phone.visible = b.act?.clip === roles[b.who].phone && b.gone < 0.5 && b.actor!.player.time > 0.3;
  }
  private shadow(b: Body, out: { x: number; z: number; size: number }[]) {
    const k = 1 - ease(b.gone);
    if (k < 0.05 || b.wait > 0) return;
    const [l, r] = b.actor!.feet;
    for (const f of [l, r]) out.push({ x: f.x, z: f.z + 0.05, size: k * 0.42 * (1 - clamp(f.y * 5, 0, 0.6)) });
    out.push({ x: (l.x + r.x) / 2, z: (l.z + r.z) / 2, size: 1.05 * k });
  }
  /** Silhuetas no lugar de quem ainda não chegou. */
  private haunt(dt: number) {
    this.ghosts.forEach((m, slot) => {
      const b = [...this.bodies.values()].find((o) => o.slot === slot),
        on = !!b && !b.actor && (!b.entering || b.lost);
      m.material.opacity = near(m.material.opacity, on ? 0.78 : 0, on ? 3 : 5, dt);
      m.visible = m.material.opacity > 0.01;
      if (!b) return;
      const s = this.spot(b);
      m.position.set(s.x, 0, s.z);
      m.scale.set(1, 1 + Math.sin(this.time * 1.6 + slot) * 0.004, 1);
    });
  }

  /** Leva nomes e botões para junto de cada pessoa. */
  private pin() {
    if (!this.tags.size) return;
    const [w, h] = this.size,
      p = new T.Vector3(),
      put = (el: HTMLElement | undefined, x: number, y: number, z: number, alpha = 1) => {
        if (!el) return 0;
        p.set(x, y, z).project(this.camera);
        const half = el.offsetWidth / 2 + 4,
          left = clamp(((p.x + 1) / 2) * w, half, Math.max(half, w - half));
        el.style.transform = `translate3d(${left.toFixed(1)}px,${(((1 - p.y) / 2) * h).toFixed(1)}px,0)`;
        el.style.opacity = alpha.toFixed(2);
        return left;
      };
    const names: { el: HTMLElement; x: number; y: number; z: number; alpha: number }[] = [];
    for (const b of this.bodies.values()) {
      const s = this.spot(b),
        el = this.tags.get(b.id),
        name = (x: number, y: number, z: number, alpha = 1) => el && names.push({ el, x, y, z, alpha });
      if (b.actor) {
        b.actor.crown(p);
        name(p.x, p.y + 0.06, p.z, b.wait > 0 ? 0 : clamp((b.actor.place.position.z + 2.4) * 1.4, 0, 1));
      } else name(s.x, 1.9, s.z);
      const hit = this.tags.get("toque-" + b.id);
      if (hit) {
        const tall = (1.8 / (2 * Math.tan((this.plan.fov * Math.PI) / 360) * (this.camera.position.z - s.z))) * h;
        hit.style.height = `${tall.toFixed(0)}px`;
        hit.style.width = `${(tall * 0.38).toFixed(0)}px`;
        put(hit, s.x, 0.92, s.z);
      }
    }
    // Nomes vizinhos que se tocam: o de trás sobe um degrau.
    const set: number[][] = [];
    for (const n of names.sort((a, b) => b.z - a.z)) {
      p.set(n.x, n.y, n.z).project(this.camera);
      const box = n.el.firstElementChild as HTMLElement,
        half = n.el.offsetWidth / 2 + 4,
        tall = box.offsetHeight,
        x = clamp(((p.x + 1) / 2) * w, half, Math.max(half, w - half)),
        y = ((1 - p.y) / 2) * h;
      let up = 0;
      if (n.alpha > 0.05)
        for (const [ox, oy, oh, ot] of [...set].sort((a, b) => b[1] - a[1]))
          if (Math.abs(x - ox) < half + oh && y - up > oy - ot - 5 && y - up - tall < oy + 5)
            up = y - (oy - ot - 5);
      const was = this.lifts.get(n.el) ?? up,
        now = was + (up - was) * 0.14;
      this.lifts.set(n.el, now);
      if (n.alpha > 0.05) set.push([x, y - up, half, tall]);
      n.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y - now).toFixed(1)}px,0)`;
      n.el.style.opacity = n.alpha.toFixed(2);
    }
    for (const i of this.empty()) {
      const s = this.plan.spots[i];
      // Em pé e com pouca gente, os lugares do fundo ficam na beirada, à altura da cabeça.
      const aside = w < h && i > 1 && this.plan.camera.z < 11;
      if (s) put(this.tags.get("vazio-" + i), s.x, aside ? 1.6 : 1.02, s.z);
    }
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    removeEventListener("pointermove", this.point);
    document.removeEventListener("visibilitychange", this.wake);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    for (const b of [...this.bodies.values(), ...this.leaving]) {
      b.actor?.dispose();
      b.next?.dispose();
    }
    this.bodies.clear();
    this.made.forEach((m) => m.dispose());
    this.ghosts.forEach((g) => g.material.dispose());
    this.ghostShape.dispose();
    this.ghostMap.dispose();
    this.set.dispose();
    this.air.dispose();
    this.renderer.dispose();
    // Devolve o contexto na hora: o jogo vai precisar do dele.
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
