import { FrameClarity } from "./frameClarity";
import { KeyboardCapture } from "./keyboardCapture";
import { ember, hit } from "./gleam";
import {
  beat,
  cutoff,
  feint,
  glance,
  pull,
  rumor,
  searchPlan,
} from "./stalker";
import {
  callKey,
  command,
  prefs,
  resolutions,
  save,
  shadowSizes,
  subscribe,
} from "./settings";
import { FramePacer } from "./framePacer";
import { memories, unlocked, remember } from "./memories";
import { narrator, reels, type RecallClock } from "./recall";
import { Theatre } from "./theatre";
import { billing, rehearse, seated, type Painted } from "./troupe";
import { unload } from "./flesh";
import { senses, mind, detect, HINT } from "./perception";
import { Dialogue } from "./dialogue";
import { poseAt, shots, type IntroClock } from "./prologue";
import { prowl } from "./prowl";
import { MenuScore } from "./menuScore";
import {
  chaseTrack,
  cue as story,
  gates,
  onTrack,
  type FilmPose,
  type Gate,
  type Track,
} from "./coldOpen";
import { filmSet, type FilmSet } from "./filmSet";
import { panel } from "./records";
import { protocol, Probes } from "./protocols";
import {
  outcome,
  firstFragment,
  trust,
  checkpoint,
  history,
  empty,
  persist,
  crossing,
  arrivalLines,
  beats,
  ownFace,
  files,
  count,
  type Line,
} from "./story";
import { AHEAD, pace } from "./sync";
import { dealFaces, inReach, isKai, nextFace } from "./badgePlan";
import { Badges, KEEN } from "./badges";
import * as T from "three";
import { access } from "./access";
import { arrival } from "./arrival";
import { taskStation, type StationState } from "./taskStation";
import {
  codeNotes,
  powerAt,
  powerLine,
  TaskRun,
  type TaskEvent,
  type TaskKind,
} from "./taskRun";
import { taskSites } from "./taskSites";
import { tuner, tune, nudge, match, type Tuner } from "./tuner";
import { liftCode, keypadPress } from "./keypad";
import { firstVoiceAt, nextVoiceAt } from "./audioAssets";
import { maul, type Maul } from "./maul";
import { onStage, type Stage } from "./mauler";
import { firewall, warden } from "./Firewall";
import {
  at,
  cells,
  neighbors,
  passages,
  seals,
  mid,
  index,
  orbs,
  spawnNode,
  hunterStart,
  records,
  start,
  path,
  center,
  levels,
  lift,
  loadFloor,
  slide,
  jostle,
  clueSite,
  reinforcement,
  distance,
  nextStep,
  open,
  cell,
  N,
} from "./maze";
import { AudioEngine, type RoomSound } from "./AudioEngine";
import { holdPointer, Steady } from "./aim";
import {
  CAPTURE,
  captureFov,
  captureLead,
  capturePulse,
  captureShake,
} from "./capture";
import { disposeSurfaces } from "./textures";
import {
  peripheral,
  architecture,
  haloTexture,
  torchOptics,
  torchSpace,
} from "./visuals";
import { initial, signals, type HUD } from "./hud";
import { cut } from "./creatures";
import { ahead, carved, quarry } from "./quarry";
import { Haunting, HUSH, type Sight } from "./haunting";
import { lane } from "./haunts";
import {
  DUSK,
  DUSK_END,
  dusk,
  RARES,
  surveil,
  Unease,
  type Omen,
  type Rare,
} from "./unease";
import { Cameras } from "./cctv";
import { Screens, type Dossier } from "./screens";
import {
  MIN_HORROR_GAP,
  SCARE_PRELUDE,
  apparitionAllowed,
  nextApparitionDelay,
  nextScareDelay,
  scareAllowed,
  scareMoment,
} from "./horror";
import { canSprint, stepStamina } from "./stamina";
import { Torches } from "./torches";
import { Viewhand } from "./viewhand";
import { crew, CROUCH } from "./crew";
import { mixSeed, seeded } from "./variation";
import { Coop, type News, type Prey, type Signpost } from "./coop";
import { running as inMatch, RIDE, type Session } from "../net/session";
import type { FoeShot, Stage as CrewStage } from "../net/packet";
const captureRadius = 1.52;
const boardingDuration = 1;
/** Multiplayer: segundos para todos chegarem ao elevador do último andar. */
const LAST_CALL = 45;
/** Quanto a tela entre os andares fica, para dar tempo de ler. */
const INTERLUDE = { start: 2.4, next: 4, again: 2.6 } as const;
/** De quanto em quanto tempo sai o anel do Warden e o do Arconte. */
const RING = { 2: 11, 6: 15 } as const;
const palette = [0x00f0ff, 0xff00aa, 0x21ff81, 0xffdc00, 0xff1539].map(
  (n) => new T.Color(n),
);
function readFloor() {
  try {
    const raw = localStorage.getItem(checkpoint);
    const n = Number(raw);
    if (raw !== null && Number.isInteger(n) && levels[n]) return n;
  } catch {
    return undefined;
  }
}
// Semente da planta desta campanha. Fica fora dos saves antigos: quem já
// tinha uma partida guardada só ganha uma planta nova.
const mapKey = "neon-pulse-map";
/** Peso da malha dos Firewalls em cada nível de texturas. */
const weights = { low: 0, medium: 1, high: 2 } as const;
/**
 * De quão longe e de que altura o menu vê cada Firewall, e quanta luz ele pede.
 * O Sentinel, de perto e na altura do rosto: ele não cabe no quadro. O Vigia
 * abre os braços: de longe, ou a mão cai em cima dos botões.
 */
const framing = [
  [0.84, 0.68, 1.1],
  [1, 0.51, 1.15],
  [1.12, 0.47, 1.25],
  [0.84, 0.54, 1],
  [1.44, 0.2, 2.6],
  [1, 0.51, 1.7],
  [1, 0.51, 2.1],
] as const;
/** Solta uma peça da placa de vídeo; algumas têm um material para cada lado. */
function discard(o: T.Object3D) {
  if (!(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Sprite))
    return;
  if (o instanceof T.InstancedMesh) o.dispose();
  if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
  o.geometry.dispose();
  for (const material of [o.material].flat()) {
    material.map?.dispose();
    material.dispose();
  }
}
/** Segundos que as câmeras passam seguindo o que ela não vê. */
const STARE = 5;
/** Para o Téo, os passos do Firewall soam a esta fração da distância. */
const EAR = 0.5;
const rareKey = "np-rare-v1";
/** O último evento raro que esta pessoa viu: o próximo é outro. */
function readRare() {
  try {
    return localStorage.getItem(rareKey) ?? undefined;
  } catch {}
}
function writeRare(kind: string) {
  try {
    localStorage.setItem(rareKey, kind);
  } catch {}
}
const newSeed = () => Math.floor(Math.random() * 0xffffffff) + 1;
/** Os crachás da Kai são da história dela: em grupo viram os de outra gente. */
function strangers(deck: number[]) {
  const free = Array.from({ length: 20 }, (_, i) => i).filter(
    (face) => !deck.includes(face),
  );
  return deck.map((face) => (isKai(face) ? (free.pop() ?? 12) : face));
}
function writeSeed(seed: number) {
  try {
    localStorage.setItem(mapKey, String(seed));
  } catch {}
  return seed;
}
function readSeed() {
  try {
    const n = Number(localStorage.getItem(mapKey));
    if (readFloor() !== undefined && Number.isInteger(n) && n > 0) return n;
  } catch {}
  return writeSeed(newSeed());
}
type TaskControl = "pump" | "a-" | "a+" | "b-" | "b+";
/** Tecla física → controle de segurar do painel aberto. */
function taskControl(code: string, key: string): TaskControl | "" {
  if (code === "Space") return "pump";
  if (code === "ArrowLeft" || key === "KeyA") return "a-";
  if (code === "ArrowRight" || key === "KeyD") return "a+";
  if (code === "ArrowUp" || key === "KeyW") return "b+";
  if (code === "ArrowDown" || key === "KeyS") return "b-";
  return "";
}

export class GameScene {
  private view = new T.PerspectiveCamera(CAPTURE.fov, 1, 0.045, 62);
  private scene = new T.Scene();
  private fog = new T.FogExp2(0x000405, 0.105);
  private haze = new T.Color().setRGB(0.0006, 0.0008, 0.0011);
  /** 0–1: o quanto as faixas dos corredores estão acesas por conta própria. */
  private strips = 0;
  /** Quando a última caçada abriu: as faixas gritam e a lanterna engasga. */
  private flaredAt = -99;
  private litAt = 0;
  private corridorLight = new T.AmbientLight(0x9ea9c8, 0.0012);
  private neon = palette[0].clone();
  private renderer: T.WebGLRenderer;
  readonly dialogue = new Dialogue();
  private audio?: AudioEngine;
  private light = new T.SpotLight(
    0xd6dfd2,
    torchOptics.intensity,
    torchOptics.range,
    torchOptics.angle,
    torchOptics.penumbra,
    1.5,
  );
  // Luzes só da camada 1, a do menu: o jogo não as vê.
  // Só o contorno do Firewall no menu: quem o ilumina são as lanternas.
  private studioKey = new T.DirectionalLight(0xd6e6ff, 0.28);
  private studioFill = new T.DirectionalLight(0x8098d0, 0.3);
  private studioRim = new T.DirectionalLight(0xffffff, 1.7);
  private torches = new Torches();
  private map = haloTexture();
  private edge = peripheral();
  /** Crachás de quem morreu ali; +1 para a isca do Mímico. */
  private viewhand = new Viewhand();
  private badges = new Badges(Math.max(...levels.map((l) => l.quota)) + 1);
  /** De quem é cada um, na ordem em que a Kai os encontra. */
  private faces: number[] = [];
  private lastHud?: HUD;
  private pressure = 0;
  private motionPref = matchMedia("(prefers-reduced-motion: reduce)");
  private get reduceMotion() {
    return this.motionPref.matches || this.video.calm;
  }
  private recoverAt = 0;
  private reinforcementAt = 0;
  private surgeAt = 0;
  private remaining = new Set(orbs);
  private routePoints = new T.BufferAttribute(
    new Float32Array((N * N + 2) * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  private guide = new T.Line(
    new T.BufferGeometry().setAttribute("position", this.routePoints),
    new T.LineBasicMaterial({ color: 0xcdffff }),
  );
  private access = access(this.map);
  private entry = arrival();
  /** Caixas do andar: apagadas até a Kai ter crachás suficientes. */
  private stations = Array.from({ length: 4 }, taskStation);
  private run = new TaskRun(0, 0);
  /** Código do elevador; o HUD só mostra o que as caixas já entregaram. */
  private code = "";
  private runVersion = -1;
  private tuner: Tuner | null = null;
  private deniedUntil = 0;
  /** Controles segurados no painel aberto (bomba e giros). */
  private taskKeys = new Set<string>();
  private seenTasks = new Set<string>();
  private nearStation = -1;
  private taskCloseAt = 0;
  private live = { a: 0, b: 0, ta: 0, tb: 0, match: 0, lock: 0 };
  private padResetAt = 0;
  private walls = new T.Group();
  private built = -1;

  private sprint = false;
  private savedFloor = readFloor();
  private mapSeed = readSeed();
  private builtSeed = 0;
  private builtCrew = false;
  /** A planta atual já foi jogada; a próxima campanha sorteia outra. */
  private mapUsed = false;
  private floor = this.savedFloor ?? 0;
  private log = history();
  get campaign() {
    return this.log;
  }
  private detected = false;
  private quietFor = 0;
  private ignoredAlert = 0;
  private exposedFor = 0;
  private track(
    event: "detections" | "ignoredIrisWarnings" | "deaths" | "echoWhispersSeen",
  ) {
    this.log.metrics[event]++;
    this.keep();
  }
  /** Guarda a campanha; a partida em grupo não mexe nela. */
  private keep() {
    if (!this.coop) persist(this.log);
  }
  private trackPursuit(dt: number) {
    if (this.ui.trace === "detected") {
      if (!this.detected) this.track("detections");
      this.detected = true;
      this.quietFor = 0;
    } else if ((this.quietFor += dt) >= 1) this.detected = false;
    // Um aviso, no máximo uma infração. Dá tempo de soltar Shift ou apagar a luz.
    if (
      this.time < this.warningUntil &&
      this.ui.torch &&
      this.sprint &&
      this.ignoredAlert !== this.warningUntil
    ) {
      if ((this.exposedFor += dt) >= 0.55) {
        this.ignoredAlert = this.warningUntil;
        this.track("ignoredIrisWarnings");
      }
    } else this.exposedFor = 0;
  }
  private probes = new Probes();
  private lines: Line[] = [];
  private drainUntil = 0;

  private lastNode = -1;
  private lastAcousticCell = -1;

  private rack = panel();
  private clueId = -1;
  private hackUntil = 0;
  private walking = false;
  private gleamAt = new T.Vector3();
  private gleamAim = new T.Vector3();
  private wave = new T.Mesh(
    new T.RingGeometry(0.976, 1, 72).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xbd4aff,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  private nextBait = 0;
  private decoy = -1;
  private unsubscribe: () => void;
  private configure = () => {
    const p = prefs();
    const old = this.video;
    this.video = p;
    if (old.textures !== p.textures) {
      disposeSurfaces();
      this.scenery?.textures(p.textures);
      for (const f of this.hunters) f?.refine(weights[p.textures]);
    }
    if (old.reach !== p.reach) this.scenery?.reach(p.reach);
    const shadow = this.light.shadow;
    const size = shadowSizes[p.shadows];
    if (
      old.shadows !== p.shadows ||
      this.renderer.shadowMap.enabled !== !!size
    ) {
      const shadowsWereEnabled = this.renderer.shadowMap.enabled;
      shadow.dispose();
      shadow.map = null;
      shadow.mapSize.set(size || 512, size || 512);
      shadow.bias = -0.0008;
      shadow.normalBias = 0.025;
      this.renderer.shadowMap.type = T.PCFShadowMap;
      this.renderer.shadowMap.enabled = this.light.castShadow = size > 0;
      this.theatre?.shadows(size > 0);
      this.walls.traverse((o) => {
        if (o instanceof T.Mesh) o.material.needsUpdate = true;
      });
      if (this.scenery) this.warmScenery();
      // Ligar sombras depois do setup muda o programa PBR dos Firewalls;
      // aquece a variante com sombra para evitar engasgo na primeira aparição.
      if (!shadowsWereEnabled && this.renderer.shadowMap.enabled)
        for (const f of this.hunters) if (f) this.warmHunter(f);
    }
    if (
      old.resolution !== p.resolution ||
      old.adaptive !== p.adaptive ||
      old.textures !== p.textures ||
      old.reach !== p.reach ||
      old.shadows !== p.shadows ||
      old.smoothing !== p.smoothing ||
      old.vsync !== p.vsync ||
      old.frameLimit !== p.frameLimit
    ) {
      this.filterPatience = 1;
      this.filterBudget = true;
      this.slowFilter = 0;
      this.measureAfter = performance.now() + 1400;
      this.quality = 1;
      this.renderTier = 0;
      this.stalls = this.frames = this.sample = this.stable = 0;
      this.resize();
    }
    this.ui.muted = p.muted;
    this.audio?.apply(p);
    this.score?.apply(p);
    this.renderer.toneMappingExposure = p.brightness * 1.13;
    this.pacer.vsync = p.vsync;
    this.pacer.limit.fps = p.frameLimit;
    if (!p.showFps) this.ui.performance = "";
    else this.ui.performance ||= "FPS …";
    // Pausado, a cena atrás dos Ajustes já mostra a mudança.
    this.hidden = false;
    this.send();
  };
  private scenery?: ReturnType<typeof architecture>;
  private prompted041 = false;
  private readingUntil = 0;
  private deferred = "";
  private target = -1;
  private makeHunter(i: number) {
    const detail = weights[this.video.textures],
      model = i >= 3 ? protocol(i, detail) : i === 2 ? warden(detail) : firewall(i === 1, detail);
    model.root.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) o.castShadow = true;
    });
    return {
      ...model,
      tracking: false,
      brain: mind(),
      trail: -1,
      next: -1,
      wait: 0,
      turn: 0,
      burst: 0,
      recharge: 0,
      // Curva fluida: direção real de marcha (gira com limite, faz arco) e a
      // última célula em que a próxima decisão já foi tomada antes do centro.
      heading: 0,
      cut: -1,
      // Ponto de partida do trecho atual (centro da última decisão).
      corner: { x: 0, z: 0, on: false },
      // Próximo grunhido/rosnado e quando pode rugir de novo ao descobrir a Kai.
      voiceAt: 0,
      roarAt: 0,
      // Último quadro em que os olhos dele foram medidos contra a lanterna.
      shone: 0,
      // Voz tocando agora: início, fim e força (move a boca no ritmo).
      voiceFrom: 0,
      voiceTo: 0,
      voicePower: 0,
      // Meia respiração em que ele está: par puxa o ar, ímpar solta.
      gasp: 0,
      // Multiplayer: quem ele persegue e quem o anel ou o barulho denunciou.
      prey: "",
      marker: "",
    };
  }
  // Cada andar monta só o seu Firewall; os anteriores são descartados ao trocar
  // de andar, e a ala auxiliar é recriada no mesmo lugar (sem custo no boot).
  private foes: (ReturnType<GameScene["makeHunter"]> | undefined)[] = [];
  /** A malha do Firewall deste andar no peso do ajuste gráfico. */
  private get body() {
    return cut(this.floor, weights[this.video.textures]);
  }
  private disposeHunter(hunter: GameScene["hunters"][number]) {
    const { root } = hunter;
    this.scene.remove(root);
    root.traverse(discard);
  }
  private hunters: ReturnType<GameScene["makeHunter"]>[] = [];
  /** A última pisada que o piso passou para a câmera: quando e com que força. */
  private thud = { at: -9, power: 0 };
  // Passos e fôlego, cada Firewall com os seus: o som sai no quadro em que o
  // pé toca o chão, esteja ele à vista ou atrás da parede.
  private footfalls(
    f: GameScene["hunters"][number],
    dt: number,
    distance: number,
    pan: number,
    blocked: boolean,
    audio = this.audio,
  ) {
    void audio?.tune(f.k);
    const hits = f.march(dt),
      { gait, state } = f;
    if (!gait) return;
    if (hits) {
      // O Téo escuta de longe, e a parede não abafa.
      const ear = !this.kill && !!this.coop?.is("teo");
      audio?.stomp(
        f.k,
        gait.last,
        gait.force,
        gait.run,
        ear ? distance * EAR : distance,
        pan,
        blocked && !ear,
        !!this.kill,
      );
      const power =
        gait.force * Math.max(0, 1 - distance / 10) ** 1.5 * (blocked ? 0.5 : 1);
      if (power > 0.03) this.thud = { at: this.time, power };
    }
    const half = Math.floor(state.air / Math.PI + 0.5);
    if (half === f.gasp) return;
    f.gasp = half;
    if (!this.kill) audio?.gasp(f.k, half % 2 ? "out" : "in", gait.run, distance, pan, blocked);
  }
  private warmTarget?: T.WebGLRenderTarget;
  private warmView = new T.PerspectiveCamera(62, 1, 0.045, 16);
  // O corredor é desenhado num alvo linear (FrameClarity) e, sem o filtro,
  // direto no canvas: são programas diferentes. Compila os dois e espera o
  // link aqui, atrás do menu, e não no primeiro quadro depois da abertura.
  private warmScenery() {
    this.compile();
    for (const program of this.renderer.info.programs ?? [])
      program.getUniforms();
  }
  /** Só pede a compilação; `compiled` diz quando a placa terminou. */
  private compile() {
    const target = (this.warmTarget ??= new T.WebGLRenderTarget(8, 8)),
      previous = this.renderer.getRenderTarget();
    for (const output of [target, null]) {
      this.renderer.setRenderTarget(output);
      this.renderer.compile(this.scene, this.view);
    }
    this.renderer.setRenderTarget(previous);
  }
  private get compiled() {
    return (
      seated() &&
      (this.renderer.info.programs ?? []).every((p) =>
        (p as unknown as { isReady(): boolean }).isReady(),
      )
    );
  }
  // Um desenho mínimo com o modelo visível força upload de geometria,
  // instâncias e variantes de shader/sombra antes de entrar em cena.
  private warmHunter(hunter: GameScene["hunters"][number]) {
    const { root } = hunter;
    const scene = this.scene;
    // A mão da Kai e as assombrações vão junto: também aparecem de surpresa.
    this.badges.rig.visible = true;
    this.viewhand.rig.visible = true;
    const ghosts = this.haunting.roots.map((body) => ({
      body,
      visible: body.visible,
      at: body.position.clone(),
    }));
    const saved: [T.Object3D, boolean][] = [];
    for (const child of scene.children) {
      if (
        child === root ||
        ghosts.some(({ body }) => body === child) ||
        // As lanternas dos amigos mudam o programa de tudo o que recebe luz.
        child === this.coop?.mates.group ||
        (child as T.Light).isLight ||
        (child as T.Camera).isCamera ||
        child === this.light.target ||
        child === this.torches.group ||
        child === this.studioKey.target ||
        child === this.studioFill.target ||
        child === this.studioRim.target
      )
        continue;
      saved.push([child, child.visible]);
      child.visible = false;
    }
    const rootVisible = root.visible,
      position = root.position.clone(),
      rotation = root.rotation.clone(),
      lightPosition = this.light.position.clone(),
      targetPosition = this.light.target.position.clone(),
      lightIntensity = this.light.intensity,
      autoUpdate = this.light.shadow.autoUpdate;
    const p = at(start);
    root.position.set(p.x, 1.52, p.z);
    root.rotation.set(0, 0, 0);
    root.visible = true;
    hunter.animate(0, 0, 2, 0);
    ghosts.forEach(({ body }, i) => {
      body.position.set(p.x - 0.8 + i * 0.5, 0, p.z + 1);
      body.visible = true;
    });
    const camera = this.warmView;
    camera.layers.set(0);
    camera.position.set(p.x + 0.55, 1.9, p.z + 3.3);
    camera.lookAt(p.x, 1.5, p.z);
    camera.updateMatrixWorld();
    this.light.position.set(p.x + 0.55, 1.9, p.z + 3.3);
    this.light.target.position.set(p.x, 1.35, p.z);
    this.light.target.updateMatrixWorld();
    this.light.intensity = torchOptics.intensity;
    this.light.shadow.autoUpdate = true;
    // O jogo renderiza a cena para um alvo linear (FrameClarity) ou direto no
    // canvas (sRGB + tone mapping); aquece as duas variantes de programa.
    const target = (this.warmTarget ??= new T.WebGLRenderTarget(8, 8)),
      previousTarget = this.renderer.getRenderTarget(),
      viewport = this.renderer.getViewport(new T.Vector4()),
      scissor = this.renderer.getScissorTest();
    this.renderer.setRenderTarget(target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, 8, 8);
    this.renderer.render(scene, camera);
    this.renderer.setViewport(viewport);
    this.renderer.setScissorTest(scissor);
    this.renderer.setRenderTarget(previousTarget);
    if (!previousTarget) this.renderer.clear();
    // Mantém o mapa de sombra já alocado; o próximo quadro real o atualiza.
    if (!autoUpdate) this.light.shadow.needsUpdate = true;
    this.light.shadow.autoUpdate = autoUpdate;
    this.light.intensity = lightIntensity;
    this.light.position.copy(lightPosition);
    this.light.target.position.copy(targetPosition);
    this.badges.rig.visible = this.viewhand.rig.visible = false;
    for (const { body, visible, at } of ghosts) {
      body.position.copy(at);
      body.visible = visible;
    }
    root.position.copy(position);
    root.rotation.copy(rotation);
    root.visible = rootVisible;
    for (const [object, visible] of saved) object.visible = visible;
  }

  private keys = new Set<string>();
  private pos = { ...at(start) };
  private yaw = 0;
  private pitch = 0;
  private stride = 0;
  private tired = false;
  private ui = { ...initial };
  private last = 0;
  private time = 0;
  private boardingAt = 0;
  // Diretor dos sustos: horários absolutos em this.time e uma assombração por vez.
  private scareAt = Infinity;
  private apparitionAt = Infinity;
  private nextHorror = 0;
  // Prenúncio curto (luzes + som) antes do bote; 0 = nenhum em andamento.
  private preScareUntil = 0;
  private scareStrikeAt = 0;
  private haunting = new Haunting(() => this.audio);
  // O medo sem inimigo (unease.ts): avisos leves entre um susto e outro.
  private unease = new Unease();
  private cctv = new Cameras();
  private screens = new Screens();
  /** As luzes se apagando até ela: desde quando, de onde se mede, e o que vem. */
  private dusk?: { since: number; rows: number; back: boolean; visit: boolean };
  /** O que as câmeras seguem no lugar dela, e até quando; `side`: de que lado vem. */
  private stare = { until: 0, side: 1, x: 0, z: 0 };
  /** O que os monitores sabem dela. Fica só na tela. */
  private dossier: Dossier = {
    name: "KAI",
    floor: 0,
    x: 0,
    z: 0,
    yaw: 0,
    steps: 0,
    backs: 0,
    deaths: 0,
    here: 0,
    bpm: 72,
    still: 0,
    torch: false,
    watching: 0,
  };
  private turnedBack = false;
  private falls = 0;
  private sight: Sight = {
    dt: 0,
    calm: false,
    torch: false,
    x: 0,
    z: 0,
    yaw: 0,
    walking: false,
    steps: 0,
    seen: (dx, dz, r) => this.visible(dx, dz, r),
  };
  // Deixas do diretor: fim da última caçada, último crachá, tempo parado e o
  // rumo recente (para saber quando o jogador olhou para trás).
  private lastChaseAt = -Infinity;
  private lastCollectAt = -Infinity;
  private stillFor = 0;
  private yawRef = 0;
  private horrorTick = 0;
  private until = 0;
  private stamp = 0;
  /** Quanto a abertura já esperou, no escuro, pelo corpo do Firewall. */
  private introWait = 0;
  private rehearsed = false;
  private darkDrawn = false;
  readonly intro: IntroClock = {
    elapsed: 0,
    shot: -1,
    hold: 0,
    black: 1,
    lids: 0,
  };
  readonly recall: RecallClock = {
    floor: 0,
    elapsed: 0,
    shot: -1,
    hold: 0,
    black: 1,
    flash: 0,
  };
  /** Palco das memórias e da cabine; só existe durante a viagem. */
  private theatre?: Theatre;
  private rideTime = 0;
  /** Falso enquanto os materiais da cena ainda compilam, com a tela preta. */
  private stageReady = false;
  private track06?: Track;
  private gates06: Gate[] = [];
  private set06?: FilmSet;
  private film?: Pick<
    FilmPose,
    | "x"
    | "y"
    | "z"
    | "yaw"
    | "pitch"
    | "roll"
    | "torch"
    | "lamp"
    | "strike"
    | "slam"
    | "mark"
  >;
  private filmAt = 0;
  private nextHint = 0;
  private guideUntil = 0;
  private waypoint = -1;
  private quality = 1;
  private minimumScale = 0.5;
  /** Falta aplicar a nova escala: mudar o tamanho limpa a tela, então só ao desenhar. */
  private rescale = false;
  private renderTier = 0;
  private clarity = new FrameClarity();
  private filterBudget = true;
  /** Dobra a cada vez que a suavização pesou, para não ficar indo e voltando. */
  private filterPatience = 1;
  private pacer: FramePacer;
  private filterActive = false;
  private filterSupported = false;
  private slowFilter = 0;
  private measureAfter = 0;
  private video = prefs();
  private stalls = 0;
  private stable = 0;
  private sample = 0;
  private frames = 0;
  private hidden = false;
  private warningUntil = 0;
  constructor(
    private canvas: HTMLCanvasElement,
    private publish: (hud: HUD) => void,
    /** Número da sessão de agora; com `true`, volta para a primeira. */
    private session: (reset?: boolean) => number,
    private openVideo: () => void,
    /** A sala do multiplayer, quando a página tem uma. */
    private room?: Session,
  ) {
    remember(this.log.saved);
    this.scene.add(this.rack.mesh);
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.pacer = new FramePacer(
      this.loop,
      () => this.ui.status === "play",
      this.renderer.getContext() as WebGL2RenderingContext,
    );
    this.renderer.toneMapping = T.ReinhardToneMapping;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.filterSupported = this.renderer.extensions.has(
      "EXT_color_buffer_float",
    );
    this.unsubscribe = subscribe(this.configure);
    this.scene.fog = this.fog;
    this.scene.background = this.fog.color;
    this.scene.add(
      this.view,
      this.corridorLight,
      this.light,
      this.light.target,
    );
    const studio: [T.DirectionalLight, number, number, number][] = [
      [this.studioKey, 2.4, 3.2, 3.6],
      [this.studioFill, -3.2, 1.1, 2.4],
      [this.studioRim, -1.8, 2.7, -3.4],
    ];
    for (const [light, x, y, z] of studio) {
      light.position.set(x, y, z);
      light.target.position.set(0, 0.35, 0);
      light.layers.set(1);
      this.scene.add(light, light.target);
    }
    this.scene.add(this.torches.group);
    this.guide.frustumCulled = false;
    this.scene.add(
      this.walls,
      this.access.gate,
      this.entry.group,
      ...this.stations.map((box) => box.group),
      this.guide,
    );
    this.scene.add(this.wave);
    this.view.add(this.badges.rig, this.viewhand.rig);
    this.scene.add(this.badges.group, this.probes.mesh, this.edge.mesh);
    this.scene.add(...this.haunting.roots);
    this.scene.add(this.cctv.group, this.screens.group);
    this.resize();
    this.setup();
    this.configure();
    this.yaw = 0.46;
    this.pitch = -0.095;
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.pause);
    document.addEventListener("mousemove", this.mouse);
    document.addEventListener("pointerlockchange", this.lockChange);
    document.addEventListener("fullscreenchange", this.fullscreenChange);
    canvas.addEventListener("click", this.clickCanvas);
    canvas.addEventListener("contextmenu", this.context);
    canvas.addEventListener("mousedown", this.gameMouse);
    canvas.addEventListener("auxclick", this.gameMouse);
    canvas.addEventListener("dragstart", this.gameMouse);
    canvas.addEventListener("wheel", this.gameWheel, { passive: false });
    window.addEventListener("mouseup", this.gameMouse);
    room?.attach({
      deal: this.dealCrew,
      play: this.crewStage,
      over: this.leaveCrew,
    });
    this.pacer.start();
  }
  private resize = () => {
    this.hidden = this.rescale = false;
    const w = innerWidth,
      h = innerHeight,
      base = Math.min(
        devicePixelRatio,
        resolutions[this.video.resolution].width / w,
        resolutions[this.video.resolution].height / h,
      );
    const scaleFloor = [0.34, 0.28, 0.23, 0.18][this.renderTier];
    const pixelFloor = [400, 320, 256, 208][this.renderTier];
    this.minimumScale = Math.min(
      1,
      Math.max(scaleFloor, pixelFloor / (base * w)),
    );
    this.quality = Math.max(this.minimumScale, this.quality);
    const s = base * this.quality;
    const width = Math.max(1, Math.floor(w * s)),
      height = Math.max(1, Math.floor(h * s));
    if (this.canvas.width !== width || this.canvas.height !== height)
      this.renderer.setSize(width, height, false);
    this.view.aspect = w / h;
    this.view.updateProjectionMatrix();
  };
  private setup() {
    // O elenco da memória deste andar chega enquanto ela joga.
    const c = this.coop;
    if (!c) {
      void rehearse(["kai-arm", ...billing[this.floor], "copy"]);
      this.viewhand.wear("kai");
      // As pinturas de quem não é deste andar saem da placa de vídeo.
      unload(["kai", "copy", ...billing[this.floor].map((p) => p.replace("-arm", "") as Painted)]);
    }
    this.film = this.kill = undefined;
    for (const f of this.foes) if (f) f.state.maul = undefined;
    this.strike06();
    this.audio?.voice();
    this.audio?.resetRoomAudio();
    this.access.setFloor(this.floor);
    this.entry.setFloor(this.floor);
    this.run = new TaskRun(this.floor, this.time);
    this.code = liftCode(
      c && seeded(mixSeed(this.mapSeed, this.floor, 977)),
    );
    this.runVersion = -1;
    this.tuner = null;
    this.taskKeys.clear();
    this.taskCloseAt = 0;
    this.ui.task = "";
    this.ui.panel = null;
    this.ui.tune = null;
    this.padResetAt = 0;
    this.lastAcousticCell = -1;
    this.decoy = -1;
    this.prompted041 = false;
    this.studioRim.color
      .setHex(levels[this.floor].tint)
      .lerp(new T.Color(0xeaf2ff), 0.3);
    if (
      this.floor !== this.built ||
      this.mapSeed !== this.builtSeed ||
      !!c !== this.builtCrew
    ) {
      loadFloor(this.floor, this.mapSeed);
      void quarry(this.floor, weights[prefs().textures]);
      if (this.built >= 0) {
        const old = this.foes[this.built];
        if (old) this.disposeHunter(old);
        this.foes[this.built] = undefined;
      }
      const oldWing = this.hunters[1];
      if (oldWing) this.disposeHunter(oldWing);
      const active = (this.foes[this.floor] ??= this.makeHunter(this.floor));
      // Camada 1: luzes de estúdio e câmera de captura/menu.
      active.root.traverse((o) => o.layers.enable(1));
      const wing = this.makeHunter(this.floor);
      wing.root.visible = false;
      this.hunters = [active, wing];
      this.scene.add(wing.root);
      this.scene.add(active.root);
      for (const o of this.walls.children)
        if (o instanceof T.Mesh || o instanceof T.Line) {
          if (o instanceof T.InstancedMesh) o.dispose();
          o.geometry.dispose();
          o.material.dispose();
        }
      this.walls.clear();
      this.scenery?.dispose();
      this.scenery = architecture(
        this.walls,
        this.neon,
        this.floor,
        Math.max(1, this.renderer.capabilities.getMaxAnisotropy()),
        this.video.textures,
        this.video.reach,
        this.mapSeed,
        c?.mates.beam,
      );
      this.badges.load(this.scenery.badges);
      const { cameras, screens } = surveil(
        this.floor,
        this.mapSeed,
        this.scenery.busy,
      );
      this.cctv.load(cameras, this.scenery.metal());
      this.screens.load(screens, this.scenery.metal());
      this.built = this.floor;
      this.builtSeed = this.mapSeed;
      this.builtCrew = !!c;
      this.warmScenery();
      // Prepara ambos os Firewalls (ativo e reforço) fora do quadro de jogo.
      for (const f of this.hunters) this.warmHunter(f);
    }
    this.placeStations();
    this.closeTheatre();
    this.detected = false;
    this.boardingAt = 0;
    this.quietFor = this.ignoredAlert = this.exposedFor = 0;
    this.readingUntil = 0;
    this.deferred = "";
    this.wave.visible = false;
    this.nextBait = 6;
    this.walking = false;
    this.hackUntil = 0;
    this.clueId = clueSite(this.floor);
    this.rack.show(
      this.floor,
      !!(this.log.saved & (1 << this.floor)),
      !!(this.log.burned & (1 << this.floor)),
      c && `RACK 0${this.floor + 1}`,
    );
    this.probes.reset(this.floor);
    this.lines = [];
    this.lastNode = -1;
    this.guideUntil = 0;
    this.drainUntil = this.recoverAt = 0;
    this.access.reset();
    this.badges.reset();
    this.faces = dealFaces(this.floor, this.mapSeed);
    if (c) this.faces = strangers(this.faces);
    this.warningUntil = this.pressure = this.surgeAt = 0;
    this.flaredAt = -99;
    this.strips = this.litAt = 0;
    this.resetHorror();
    this.time =
      this.yaw =
      this.pitch =
      this.stride =
      this.until =
      this.nextHint =
        0;
    this.tired = this.sprint = false;
    this.keys.clear();
    this.pos = { ...at(start) };
    if (c) {
      // Cada um num canto da cabine de chegada, para ninguém nascer dentro do outro.
      this.pos.x += c.order % 2 ? 0.62 : -0.62;
      this.pos.z += c.order > 1 ? 0.62 : -0.62;
    }
    this.frames = this.sample = this.stalls = this.stable = 0;
    this.slowFilter = 0;
    this.measureAfter = performance.now() + 1400;
    this.ui = {
      ...initial,
      floor: this.floor,
      canContinue:
        this.savedFloor !== undefined || !!(this.log.saved | this.log.burned),
      evidence: this.log.saved,
      burned: this.log.burned,
      shared: this.log.shared,
      muted: this.ui.muted,
      locked: document.pointerLockElement === this.canvas,
      tasks: { ready: 0, total: this.run.plan.length, lit: [] },
      coop: c?.view ?? null,
    };
    this.remaining = new Set(orbs);

    this.target = -1;

    this.previousHunterStart = hunterStart(
      this.floor,
      this.previousHunterStart,
    );
    this.spawn(this.hunters[0], this.previousHunterStart);
    this.hunters[1].next = -1;
    this.hunters[1].root.visible = false;
    this.route();
  }
  private previousHunterStart = -1;
  private spawn(f: GameScene["hunters"][number], i: number) {
    const p = at(i);
    f.root.position.set(p.x, 1.52, p.z);
    f.state.travel = f.state.drive = f.turn = f.burst = f.recharge = 0;
    f.heading = 0;
    f.cut = -1;
    f.corner.on = false;
    // Quem já estava no andar fica quieto até a Kai sair andando; o rugido de
    // descoberta não espera. O reforço chega no meio da partida e se anuncia.
    f.voiceAt = firstVoiceAt(this.time, f === this.hunters[0], Math.random());
    f.roarAt = 0;
    f.voiceTo = 0;
    f.state.voice = f.state.omen = 0;
    f.root.rotation.set(0, 0, 0);
    f.brain = mind();
    // Quem já estava no andar dá um tempo; o reforço já vem procurando.
    f.brain.contact = this.time + (f === this.hunters[0] ? 10 : -20);
    if (this.floor === 6) f.brain.nextPing = 2;
    f.trail = -1;
    f.tracking = false;
    f.next = i;
    f.wait = 0;
  }
  private route() {
    const from = index(this.pos.x, this.pos.z);
    const points =
      this.ui.objective === "gate"
        ? path(from, this.target)
        : path(from, this.errands()).slice(
            0,
            this.ui.objective === "key" ? N * N : this.floor === 0 ? 5 : 3,
          );
    this.waypoint = points[1] ?? points[0];
    if (this.ui.objective === "gate" && from === center)
      this.waypoint = center + 1;
    let n = 0;
    if (points.length === 1)
      this.routePoints.setXYZ(n++, this.pos.x, 0.035, this.pos.z);
    for (const i of points) {
      const p = at(i);
      this.routePoints.setXYZ(n++, p.x, 0.035, p.z);
    }
    if (this.ui.objective === "gate") {
      const gate = at(center);
      this.routePoints.setXYZ(n++, gate.x + 1.76, 0.035, gate.z);
    }
    this.guide.geometry.setDrawRange(0, n);
    this.routePoints.clearUpdateRanges();
    this.routePoints.addUpdateRange(0, n * 3);
    this.routePoints.needsUpdate = true;
  }
  private resetHorror() {
    this.preScareUntil = 0;
    this.scareStrikeAt = 0;
    this.haunting.reset();
    this.scareAt = nextScareDelay(this.floor, true);
    this.apparitionAt = nextApparitionDelay(this.floor, true);
    this.nextHorror = 0;
    this.lastChaseAt = this.lastCollectAt = -Infinity;
    this.stillFor = 0;
    this.yawRef = this.yaw;
    this.horrorTick = this.time;
    this.unease.reset(this.floor, readRare());
    this.stare.until = 0;
    this.lightUp();
    this.audio?.unsilence();
  }
  // Interrompe o que estiver na tela sem reagendar: terminal, captura ou saída.
  private cancelSusto() {
    this.preScareUntil = 0;
    this.scareStrikeAt = 0;
    this.haunting.dismiss();
    this.lightUp();
    this.audio?.unsilence();
  }
  /** As luzes voltam na hora, sem cerimônia. */
  private lightUp() {
    this.dusk = undefined;
    this.scenery?.gone.set(0, 0, 0, 0);
    if (this.scenery) this.scenery.surge.value = 0;
  }
  /** Um aviso leve. Falso: aqui não dá, tente outro lugar ou outro aviso. */
  private omen = (kind: Omen | Rare): boolean => {
    const { sight: s, audio } = this,
      t = this.time;
    switch (kind) {
      case "steps":
      case "shade":
        return this.haunting.omen(kind, s);
      case "hush":
        // Sem som não há silêncio, e no meio de uma fala ele não se nota.
        if (!audio || this.ui.muted || this.ui.msg) return false;
        audio.silence(HUSH);
        return this.haunting.omen("hush", s);
      case "blackout":
      case "visit": {
        const l = lane(s.x, s.z, s.yaw, 7, 0.5);
        // Precisa de corredor à frente para se ver a escuridão vindo.
        if (!l || l.cells.length < 5) return false;
        audio?.swell();
        this.scenery!.gone.set(s.x, s.z, DUSK.far, 1);
        this.dusk = { since: t, rows: 0, back: false, visit: kind === "visit" };
        break;
      }
      case "stare":
        if (!this.cctv.noticed(s.x, s.z, s.yaw)) return false;
        this.stare.until = t + STARE;
        this.stare.side = Math.random() < 0.5 ? -1 : 1;
        break;
      case "crowd":
        if (!this.haunting.omen("crowd", s, !!this.coop)) return false;
        break;
      case "verdict": {
        const near = this.screens.nearest(s.x, s.z, this.unwalled);
        if (!near || near.d > 9 || this.ui.msg) return false;
        const dx = near.mount.x - s.x,
          dz = near.mount.z - s.z;
        if (-dx * Math.sin(s.yaw) - dz * Math.cos(s.yaw) < near.d * 0.7)
          return false;
        this.screens.accuse(t, HUSH + 1);
        audio?.silence(HUSH);
        this.haunting.omen("hush", s);
        break;
      }
      case "knock": {
        // Uma parede de verdade ao alcance do braço, de um lado ou do outro.
        const side = [1, -1].find(
          (k) =>
            !open(
              index(
                s.x + Math.cos(s.yaw) * 2.6 * k,
                s.z - Math.sin(s.yaw) * 2.6 * k,
              ),
            ),
        );
        if (!side || !audio || this.ui.msg) return false;
        audio.knock(side * 0.85);
        break;
      }
    }
    if ((RARES as readonly string[]).includes(kind)) writeRare(kind);
    return true;
  };
  private unwalled = (dx: number, dz: number) => this.visible(dx, dz, 0);
  private camSees = (
    dx: number,
    dz: number,
    from: { x: number; z: number },
  ) => this.visible(dx, dz, 0, from);
  /** De que lado e a que distância um ponto está dos ouvidos dela. */
  private bearingOf(x: number, z: number) {
    const dx = x - this.pos.x,
      dz = z - this.pos.z,
      d = Math.max(0.6, Math.hypot(dx, dz));
    return {
      d,
      pan: ((dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) / d) * 0.9,
    };
  }
  /** As luzes se apagando do fundo até ela, o escuro, e a volta. */
  private tickDusk() {
    const { dusk: d } = this;
    if (!d) return;
    const { gone } = this.scenery!,
      age = this.time - d.since,
      now = dusk(age, this.reduceMotion);
    if (now.rows > d.rows) {
      d.rows = now.rows;
      // Cada fileira desarma onde ela está: à frente, e cada vez mais perto.
      const far = now.radius + cell / 2,
        { pan, d: away } = this.bearingOf(
          gone.x - Math.sin(this.yaw) * far,
          gone.y - Math.cos(this.yaw) * far,
        );
      this.audio?.lampOut(away, pan);
      if (now.radius < 0.1) this.audio?.silence(DUSK.hold);
    }
    gone.z = now.radius;
    gone.w = now.dark;
    this.scenery!.surge.value = now.surge;
    if (!d.back && age >= DUSK.fall + DUSK.hold) {
      d.back = true;
      this.audio?.relight();
      // Às vezes a luz volta e há alguém.
      if (d.visit) this.haunting.omen("visit", this.sight);
      else if (Math.random() < 0.5) this.haunting.omen("glimpse", this.sight);
    }
    if (age >= DUSK_END) this.lightUp();
  }
  /** Câmeras e monitores, uma vez por quadro. */
  private tickWatchers() {
    const { dossier: d, stare, pos, ui } = this,
      t = this.time,
      calm = this.reduceMotion;
    if (t < stare.until) {
      // Largam dela e seguem algo que chega de lado e para bem às costas.
      const across = stare.side * 5.5 * Math.max(0, (stare.until - t - 1.3) / (STARE - 1.3)),
        sin = Math.sin(this.yaw),
        cos = Math.cos(this.yaw);
      stare.x = pos.x + sin * 1.8 + cos * across;
      stare.z = pos.z + cos * 1.8 - sin * across;
    }
    const whirr = this.cctv.tick(
        t,
        pos,
        this.camSees,
        calm,
        t < stare.until ? stare : undefined,
      );
    if (whirr) {
      const { pan, d: away } = this.bearingOf(whirr.x, whirr.z);
      this.audio?.servo(away, pan);
    }
    d.name = this.coop ? (this.coop.word.nick || "JOGADOR").toLocaleUpperCase("pt-BR") : "KAI";
    d.floor = this.floor;
    d.x = pos.x;
    d.z = pos.z;
    d.yaw = this.yaw;
    d.torch = ui.torch;
    d.still = this.stillFor;
    d.deaths = this.coop ? this.falls : this.log.metrics.deaths;
    d.here = performance.now() / 1000;
    d.watching = this.cctv.watching;
    // O mesmo medo que o peito dela sente, sem pular de um número a outro.
    const fear =
      70 +
      62 * Math.max(0, Math.min(1, this.pressure)) +
      (this.sprint ? 22 : 0) +
      (this.haunting.busy ? 14 : 0) +
      (this.dusk ? 18 : 0);
    d.bpm += (fear - d.bpm) * 0.02;
    this.screens.tick(t, d, this.unwalled, calm);
  }
  // Diretor dos sustos: um evento por vez, com folga mínima e portões de tensão.
  // As assombrações do corredor (haunting.ts) só vêm em exploração calma; o bote
  // é armado com um breve prenúncio e só cai se o jogador não estiver sendo
  // caçado nem com a pressão alta. Se a caçada começar no meio, o prenúncio é
  // cancelado e o bote espera.
  private tickHorror() {
    const t = this.time,
      u = this.ui;
    if (u.scene || u.opening || this.boardingAt) {
      // Diálogo ou viagem no meio do prenúncio: cancela e tenta mais tarde,
      // para o bote não cair colado no fim da fala.
      if (this.scareStrikeAt) {
        this.preScareUntil = 0;
        this.scareStrikeAt = 0;
        this.scareAt = Math.max(this.scareAt, t + 3.5);
      }
      return;
    }
    const detected = u.trace === "detected";
    const dt = Math.min(0.25, Math.max(0, t - this.horrorTick));
    this.horrorTick = t;
    if (detected || this.pressure > 0.4) this.lastChaseAt = t;
    this.stillFor = this.walking ? 0 : this.stillFor + dt;
    const turn = Math.atan2(
      Math.sin(this.yaw - this.yawRef),
      Math.cos(this.yaw - this.yawRef),
    );
    this.yawRef += turn * (1 - Math.exp(-dt / 0.45));
    // Meia-volta: os monitores contam quantas vezes ela olhou para trás.
    if (Math.abs(turn) > 2) {
      if (!this.turnedBack) this.dossier.backs++;
      this.turnedBack = true;
    } else if (Math.abs(turn) < 0.6) this.turnedBack = false;
    // Com o Firewall em cima, a assombração some: um medo de cada vez.
    if (detected || this.pressure > 0.5) {
      this.haunting.douse();
      if (this.dusk) this.lightUp();
      this.audio?.unsilence();
    }
    this.tickDusk();
    const steps = Math.floor(this.stride / Math.PI);
    if (steps > this.sight.steps) this.dossier.steps += steps - this.sight.steps;
    Object.assign(this.sight, {
      dt,
      calm: this.reduceMotion,
      torch: u.torch,
      x: this.pos.x,
      z: this.pos.z,
      yaw: this.yaw,
      walking: this.walking,
      steps,
    });
    const { haunted } = this;
    if (this.haunting.tick(haunted, this.sight)) {
      // Ela mesma deu o bote: conta como o susto grande.
      this.scareAt = t + nextScareDelay(this.floor, false);
      this.nextHorror = t + MIN_HORROR_GAP;
    }
    const calm = {
      sprinting: this.sprint,
      sinceChase: t - this.lastChaseAt,
    };
    // Se o prenúncio já estava armado, ele manda: ou vira susto, ou é adiado.
    if (this.scareStrikeAt) {
      if (!scareAllowed(this.pressure, detected, calm)) {
        this.scareStrikeAt = 0;
        this.preScareUntil = 0;
        // A caçada passou por cima: o bote espera o jogador respirar de novo.
        this.scareAt = Math.max(this.scareAt, t + 3.5);
        return;
      }
      if (t < this.scareStrikeAt) return;
      this.fireScare();
      return;
    }
    if (this.dusk) return;
    // Os avisos leves esperam a mesma folga dos sustos grandes.
    if (
      t >= this.nextHorror &&
      !this.haunting.busy &&
      t >= this.stare.until &&
      apparitionAllowed(this.pressure, detected, calm) &&
      this.unease.tick(t, this.omen)
    ) {
      // E o susto grande não cai em cima deles.
      this.nextHorror = t + MIN_HORROR_GAP;
      return;
    }
    if (t < this.nextHorror) return;
    if (
      t >= this.apparitionAt &&
      !this.haunting.busy &&
      apparitionAllowed(this.pressure, detected, calm)
    ) {
      if (this.haunting.begin(haunted, this.sight)) {
        this.apparitionAt = t + nextApparitionDelay(this.floor, false);
        this.nextHorror = t + MIN_HORROR_GAP;
        return;
      }
      this.apparitionAt = t + 1.2;
    }
    if (this.haunting.busy) return;
    // O bote espera uma deixa (olhar para trás, crachá, ficar parado).
    const moment = scareMoment({
      ...calm,
      pressure: this.pressure,
      detected,
      armedFor: t - this.scareAt,
      turn,
      sinceCollect: t - this.lastCollectAt,
      still: this.stillFor,
    });
    if (moment === "now") {
      this.yawRef = this.yaw;
      this.fireScare();
    } else if (moment === "prelude") {
      // Prenúncio: as luzes falham antes do corte.
      this.preScareUntil = t + SCARE_PRELUDE;
      this.scareStrikeAt = this.preScareUntil;
    }
  }
  /** No último andar a assombração é uma cópia da Kai: a turma vê a de baixo. */
  private get haunted() {
    return this.coop ? Math.min(5, this.floor) : this.floor;
  }
  private fireScare() {
    const t = this.time;
    this.preScareUntil = 0;
    this.scareStrikeAt = 0;
    this.scareAt = t + nextScareDelay(this.floor, false);
    this.nextHorror = t + MIN_HORROR_GAP;
    this.haunting.strike(this.haunted, this.reduceMotion);
  }
  // O React só redesenha a interface quando algo visível muda. Valores
  // contínuos vão arredondados à precisão que a tela mostra: parada, com
  // fôlego cheio, a interface não é redesenhada nenhuma vez.
  private send() {
    this.ui.startled = this.haunting.close;
    this.ui.bond = trust(this.log);
    const next = { ...this.ui };
    next.energy = Math.ceil(next.energy);
    next.timer = Math.round(next.timer * 100) / 100;
    next.flash = Math.round(next.flash * 40) / 40;
    next.threat = Math.round(next.threat * 20) / 20;
    next.boarding = Math.round(next.boarding * 50) / 50;
    next.transfer = Math.round(next.transfer * 100) / 100;
    if (next.scan >= 0) next.scan = Math.round(next.scan * 100) / 100;
    if (next.bearing !== null)
      next.bearing = Math.round(next.bearing * 40) / 40;
    const prev = this.lastHud;
    if (
      prev &&
      (Object.keys(next) as (keyof HUD)[]).every((k) => prev[k] === next[k])
    )
      return;
    this.lastHud = next;
    this.publish(next);
  }
  private say(msg: string) {
    if (this.coop) return;
    if (this.time < this.readingUntil) {
      this.deferred = msg;
      return;
    }
    this.present("ÍRIS", msg);
  }
  private present(speaker: string, msg: string) {
    if (speaker === "THE ECHO") this.track("echoWhispersSeen");
    this.ui.speaker = speaker;
    this.ui.msg = msg;
    const tense = trust(this.log) < 0 || (!this.ui.scene && this.ui.act >= 1);
    const speech = this.audio?.line(speaker, msg) ?? 0;
    const duration = this.dialogue.start(
      speaker,
      msg,
      this.time,
      tense,
      speech,
    );
    this.until =
      this.time +
      Math.max(2.5, 0.9 + msg.length * 0.048, duration + 1.3, speech + 0.25);
  }
  private advanceText() {
    if (this.ui.opening) {
      const i = this.intro.shot;
      if (i >= 0 && (!this.dialogue.finish() || this.reduceMotion))
        this.intro.elapsed = shots[i].end;
    } else if (this.ui.recall) {
      const { floor, shot } = this.recall;
      if (shot >= 0 && (!this.dialogue.finish() || this.reduceMotion))
        this.recall.elapsed = reels[floor].shots[shot].end;
    } else if (this.ui.msg && (!this.dialogue.finish() || this.reduceMotion)) {
      this.until = this.readingUntil = 0;
    }
  }
  private clickCanvas = () => {
    if (this.coop) this.coop.touched = true;
    if (this.ui.status !== "play" || this.ui.terminal || this.ui.task) return;
    this.advanceText();
    if (!this.ui.locked) this.lock();
  };
  private lock = () => {
    if (this.ui.status === "play") {
      if (
        !this.coop &&
        command("ControlLeft") &&
        !this.keyboardCapture.active
      ) {
        this.pause();
        this.ui.controlGate = "blocked";
        this.send();
        return;
      }
      void holdPointer(this.canvas, prefs().directMouse);
    }
  };
  private keyboardCapture = new KeyboardCapture();
  private fullscreenChange = () => {
    if (!document.fullscreenElement) {
      this.keyboardCapture.release();
      this.pause();
    }
  };
  private resumeOnEscUp = false;
  private unlockGuardUntil = 0;
  private lockChange = () => {
    const was = this.ui.locked;
    this.aim.reset();
    this.ui.locked = document.pointerLockElement === this.canvas;
    if (
      was &&
      !this.ui.locked &&
      this.ui.status === "play" &&
      !this.ui.terminal &&
      !this.ui.task
    ) {
      // O navegador pode soltar o mouse antes de entregar o mesmo Esc.
      // O keyup encerra a proteção. Alguns navegadores consomem a tecla inteira.
      this.unlockGuardUntil = performance.now() + 180;
      this.pause();
      return;
    }
    if (
      this.ui.locked &&
      (this.ui.status !== "play" || this.ui.terminal || this.ui.task)
    )
      document.exitPointerLock();
    this.send();
  };
  private aim = new Steady();
  private mouse = (e: MouseEvent) => {
    if (this.ui.status === "menu")
      this.gazeAt.set(
        T.MathUtils.clamp((e.clientX / innerWidth - 0.72) * 0.75, -0.5, 0.3),
        T.MathUtils.clamp((e.clientY / innerHeight - 0.42) * 0.5, -0.2, 0.25),
      );
    if (
      this.ui.status !== "play" ||
      this.ui.opening ||
      this.ui.terminal ||
      this.ui.task ||
      this.ui.scene ||
      !this.ui.locked
    )
      return;
    const p = prefs(),
      [dx, dy] = this.aim.read(
        e.movementX,
        e.movementY,
        e.timeStamp,
        performance.now() - this.last,
      );
    this.yaw -= dx * 0.0023 * p.sensitivity;
    this.pitch = T.MathUtils.clamp(
      this.pitch - dy * 0.0021 * p.sensitivity * (p.invert ? -1 : 1),
      -1.18,
      1.18,
    );
  };
  private resetCampaign() {
    this.ui.suspended = false;
    this.floor = 0;
    // Cada campanha tem a sua planta. A que está pronta atrás do menu serve
    // para a primeira; depois de jogada, a próxima sorteia outra.
    if (this.mapUsed) this.mapSeed = writeSeed(newSeed());
    // A abertura corre até o elevador: sorteia de novo se a reta foi lacrada.
    for (let i = 0; i < 12; i++) {
      loadFloor(0, this.mapSeed);
      if (chaseTrack()) break;
      this.mapSeed = writeSeed(newSeed());
    }
    this.mapUsed = false;
    this.savedFloor = undefined;
    try {
      localStorage.removeItem(checkpoint);
    } catch {}
    this.log = empty();
    persist(this.log);
    this.session(true);
  }
  newCampaign = () => {
    this.resetCampaign();
    this.startGame(true);
  };
  private gateFresh = false;
  private startRequest = 0;
  retryControls = () => this.startGame(this.gateFresh);
  safeControls = () => {
    const keys = { ...prefs().keys };
    const alternative = ["KeyC", "Mouse2", "KeyV", "KeyB", "KeyZ"].find(
      (code) => !Object.values(keys).includes(code),
    )!;
    for (const action of Object.keys(keys) as (keyof typeof keys)[])
      if (keys[action] === "ControlLeft") keys[action] = alternative;
    save({ keys });
    this.retryControls();
  };
  startGame = async (fresh = false) => {
    if (this.ui.controlGate === "waiting") return;
    this.gateFresh = fresh;
    const request = ++this.startRequest;
    if (command("ControlLeft")) {
      this.ui.controlGate = "waiting";
      this.send();
      const captured = await this.keyboardCapture.acquire();
      if (request !== this.startRequest) return;
      if (!captured) {
        this.ui.controlGate = "blocked";
        this.send();
        return;
      }
    }
    this.ui.controlGate = "";
    this.beginGame(fresh);
  };
  private beginGame = (fresh = false) => {
    this.resumeOnEscUp = false;
    this.unlockGuardUntil = 0;
    const paused = this.ui.status === "pause" || this.ui.suspended;
    this.ui.suspended = false;
    if (this.ui.status === "win") {
      this.resetCampaign();
      fresh = true;
    }
    const retry = this.ui.status === "dead";
    if (!paused) {
      this.saveFloor(this.floor);
      this.setup();
      this.mapUsed = true;
    }
    if (
      !this.audio &&
      typeof AudioContext !== "undefined" &&
      navigator.userActivation?.hasBeenActive !== false
    )
      this.audio = new AudioEngine();
    this.audio?.apply(prefs());
    this.audio?.resume();
    this.ui.status = "play";
    if (paused && this.ui.scene) this.render();
    this.last = performance.now();
    if (!paused) {
      if (retry) {
        this.entry.open(this.time);
        this.say("Você voltou. " + levels[this.floor].intro);
      } else if (fresh && (this.track06 = chaseTrack())) this.openFilm(this.track06);
      else this.arrive();
    }
    this.send();
    this.lock();
  };
  /** Monta a abertura e deixa o relógio dela no zero, com a tela preta. */
  private openFilm(track: Track) {
    this.ui.opening = true;
    Object.assign(this.intro, {
      elapsed: 0,
      shot: -1,
      hold: 0,
      black: 1,
      lids: 0,
    });
    this.introWait = 0;
    this.rehearsed = this.darkDrawn = false;
    this.gates06 = gates(track);
    this.strike06();
    this.set06 = filmSet(track);
    this.scene.add(this.set06.group);
    // Os materiais do filme compilam enquanto a tela ainda está preta.
    this.compile();
    this.filmAt = -1;
    this.ui.torch = false;
  }
  pause = () => {
    this.resumeOnEscUp = false;
    this.taskKeys.clear();
    // Em grupo o mundo não para: só solto as teclas e o mouse.
    if (this.coop) {
      this.keys.clear();
      if (document.pointerLockElement === this.canvas)
        document.exitPointerLock();
      this.ui.locked = false;
      this.coop.aside = this.ui.status === "play";
      return this.send();
    }
    if (this.ui.status !== "play") return;
    this.keyboardCapture.release();
    // As assombrações congelam com o tempo e retomam de onde pararam.
    this.ui.locked = false;
    this.ui.status = "pause";
    this.keys.clear();
    this.intro.hold = this.recall.hold = 0;
    this.audio?.pause();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.send();
  };
  /** Fecha o menu que abriu por cima da partida em grupo. */
  crewResume = () => {
    const c = this.coop;
    if (!c) return;
    c.aside = false;
    c.touched = true;
    this.audio?.resume();
    if (!this.ui.task && !this.ui.terminal) this.lock();
  };
  menu = () => {
    if (this.coop) return this.room!.leave();
    this.startRequest++;
    this.ui.controlGate = "";
    this.keyboardCapture.release();
    if (this.ui.status === "win") this.resetCampaign();
    this.audio?.pause();
    this.hidden = false;
    this.ui.suspended = this.ui.status === "pause";
    if (this.ui.suspended) this.ui.status = "menu";
    else this.setup();
    this.send();
  };
  mute = () => {
    save({ muted: !prefs().muted });
  };
  private context = (e: MouseEvent) => e.preventDefault();
  private gameWheel = (e: WheelEvent) => {
    if (this.ui.status === "play" && this.ui.locked && e.ctrlKey)
      e.preventDefault();
  };
  private gameMouse = (e: MouseEvent) => {
    if (this.ui.status !== "play" || this.ui.terminal || this.ui.task) return;
    if (e.type === "dragstart" || e.type === "auxclick" || e.button !== 0) {
      if (e.currentTarget === this.canvas || this.ui.locked) e.preventDefault();
    }
    if (e.button !== 2) return;
    const action = command("Mouse2");
    if (!action) return;
    if (e.type === "mouseup") this.keys.delete(action);
    if (e.type === "mousedown")
      this.down(new KeyboardEvent("keydown", { code: "Mouse2" }));
  };
  /** Tecla 1–N ou clique num painel de task. */
  taskInput = (i: number, side?: "left" | "right") =>
    this.work((run) => run.press(i, this.time, side));
  /** Fusível arrastado até um encaixe. */
  taskSeat = (line: number, slot: number) =>
    this.work((run) => run.seat(line, slot));
  /** Soltar o que está na mão fora de lugar. */
  taskDrop = () => this.work((run) => run.drop());
  /** Peça do triturador seguindo o ponteiro. */
  taskDrag = (x: number, y: number) => this.work((run) => run.drag(x, y));
  /** Mão na manivela. */
  taskGrip = (on: boolean) => this.run.grip(on);
  taskTurn = (radians: number) => this.run.turn(radians);
  /** Estado vivo da caixa aberta; o painel desenha a partir dele. */
  taskBoard = () => ({ board: this.run.board, now: this.time });
  private work(act: (run: TaskRun) => TaskEvent[]) {
    const u = this.ui;
    if (u.status !== "play" || u.task !== "board") return;
    const events = act(this.run);
    if (!events.length) return;
    u.denied = false;
    this.taskEvents(events);
    this.syncPanel();
    this.send();
  }
  /** Botões de segurar na tela: bomba da válvula e giros da sintonia. */
  taskHold = (control: TaskControl, on: boolean) => {
    if (on && this.ui.status === "play" && this.ui.task)
      this.taskKeys.add(control);
    else this.taskKeys.delete(control);
  };
  /** Roda do mouse sobre um botão giratório da sintonia. */
  taskNudge = (control: "a" | "b", steps: number) => {
    if (this.ui.task !== "tune" || !this.tuner) return;
    nudge(this.tuner, control, steps);
  };
  /** Valores contínuos do painel aberto; o painel lê por requestAnimationFrame. */
  taskLive = () => {
    const l = this.live,
      t = this.tuner;
    if (t) {
      l.a = t.a;
      l.b = t.b;
      l.ta = t.ta;
      l.tb = t.tb;
      l.match = match(t);
      l.lock = t.lock;
    }
    return l;
  };
  /** O HUD só recebe um painel novo quando algo discreto mudou. */
  private syncPanel() {
    const run = this.run;
    if (run.version === this.runVersion) return;
    this.runVersion = run.version;
    this.ui.panel = run.view();
  }
  private taskEvents(events: TaskEvent[]) {
    const a = this.audio;
    for (const e of events) {
      if (e.type === "click") a?.click();
      else if (e.type === "spark") this.taskSpark();
      else if (e.type === "tick") a?.pressure(e.level);
      else if (e.type === "lock") a?.keypad(true);
      else if (e.type === "seat") a?.plug();
      else if (e.type === "pipe") a?.wrench();
      else if (e.type === "ratchet") a?.ratchet(e.speed);
      else if (e.type === "shift") a?.gearShift();
      else if (e.type === "pull") a?.squelch();
      else if (e.type === "pulse") a?.heartbeat(false);
      else if (e.type === "beat") a?.heartbeat(true);
      else if (e.type === "skip") a?.flatline();
      else if (e.type === "warn") a?.surge();
      else this.taskSolved();
    }
  }
  private taskSpark() {
    this.ui.denied = true;
    this.deniedUntil = this.time + 0.9;
    this.audio?.spark();
    this.alertNear();
  }
  /** Barulho de painel: todo Firewall a até 24 m vem conferir por 2,5 s. */
  private alertNear() {
    const c = this.coop;
    if (c) {
      // O Bento conhece fiação: o erro dele não estala.
      if (c.is("bento")) return;
      if (!c.driving) return void c.noise();
      for (const f of this.hunters) f.marker = this.self.id;
    }
    for (const f of this.hunters) {
      if (!f.root.visible || f.next < 0) continue;
      const p = f.root.position;
      if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) <= 24)
        f.brain.marked = Math.max(f.brain.marked, this.time + 2.5);
    }
  }
  private powered(i: number) {
    return (
      this.ui.count >=
      powerAt(levels[this.floor].quota, this.run.plan.length, i)
    );
  }
  private stationState(i: number): StationState {
    return this.run.done[i] ? "done" : this.powered(i) ? "active" : "idle";
  }
  private placeStations() {
    const { plan } = this.run,
      sites = taskSites(this.floor, this.mapSeed, plan.length);
    this.stations.forEach((box, i) => {
      if (plan[i]) box.place(sites[i].cell, plan[i].kind, sites[i].step);
      else box.hide();
    });
  }
  /** O que falta fazer agora: crachás soltos e caixas acesas. */
  private errands() {
    const to = new Set(this.remaining);
    this.run.plan.forEach((_, i) => {
      if (this.stationState(i) === "active") to.add(this.stations[i].cell);
    });
    return to;
  }
  /** Conta para o HUD quais caixas estão prontas e quais esperam. */
  private countTasks() {
    const { done, plan } = this.run,
      ready = done.filter(Boolean).length;
    this.ui.tasks = {
      ready,
      total: plan.length,
      lit: plan
        .filter((_, i) => this.stationState(i) === "active")
        .map(({ kind }) => kind),
    };
    this.ui.codeNotes = ready ? codeNotes(this.code, done) : "";
  }
  /** Um crachá a mais ligou uma caixa: ela estala, e a Íris explica. */
  private powerUp(kind: TaskKind) {
    this.audio?.powerUp();
    this.lines.push(["ÍRIS", powerLine(kind, this.seenTasks)]);
    if (!this.ui.msg) this.nextLine();
  }
  private taskSolved() {
    const { run } = this;
    this.countTasks();
    this.taskCloseAt = this.time + 2.2;
    this.audio?.collect();
    this.coop?.lit(run.current);
    if (!run.solved) {
      this.route();
      return;
    }
    this.openWay();
  }
  /** Tudo ligado: o código sai inteiro e o objetivo vira o elevador. */
  private openWay() {
    const u = this.ui;
    u.liftCode = this.code;
    u.objective = "gate";
    this.access.keypad.setState("idle", 0);
    this.target = center;
    this.route();
    this.coop?.say(
      "Tudo ligado. O código abre o elevador do centro.",
      this.clock,
      false,
      5,
    );
    if (this.floor === levels.length - 1) {
      u.act = 2;
      if (this.coop) u.timer = LAST_CALL;
      this.audio?.transition();
      this.say("Trinta segundos. Vai pro elevador central!");
    } else
      this.say("Tudo ligado. Leva esse código pro elevador do centro.");
  }
  /** Memória sintonizada: o mesmo que o código fazia (salva e conta como resolvido). */
  private memoryTuned() {
    const u = this.ui;
    this.hackUntil = this.time + 25;
    this.log.hacked |= 1 << this.floor;
    this.resolvePanel(false, false);
    this.audio?.collect();
    if (u.tune) u.tune = { ...u.tune, done: true };
    this.taskCloseAt = this.time + 1.6;
  }
  /** Painéis abertos andam com o relógio do jogo. */
  private taskTick(dt: number) {
    const u = this.ui;
    // Faísca, estouro e chiado ficam vermelhos só um instante.
    if (u.task && u.denied && this.time >= this.deniedUntil) u.denied = false;
    if (u.task === "board") {
      const k = this.taskKeys;
      this.taskEvents(
        this.run.tick(this.time, dt, {
          hold: k.has("pump"),
          x: Number(k.has("a+")) - Number(k.has("a-")),
          y: Number(k.has("b-")) - Number(k.has("b+")),
        }),
      );
      this.syncPanel();
    } else if (u.task === "tune" && this.tuner && !this.tuner.done) {
      const k = this.taskKeys,
        t = this.tuner;
      const da = ((k.has("a+") ? 1 : 0) - (k.has("a-") ? 1 : 0)) as -1 | 0 | 1,
        db = ((k.has("b+") ? 1 : 0) - (k.has("b-") ? 1 : 0)) as -1 | 0 | 1;
      const before = t.lock;
      const e = tune(t, dt, this.time, da, db);
      if (Math.floor(t.lock * 2) > Math.floor(before * 2))
        this.audio?.lockPulse();
      if (e === "static") {
        u.denied = true;
        this.deniedUntil = this.time + 0.7;
        this.audio?.staticBurst();
        this.alertNear();
      } else if (e === "locked") this.memoryTuned();
    }
  }
  private openTask() {
    const u = this.ui;
    this.keys.clear();
    this.taskKeys.clear();
    this.run.open(this.nearStation, this.time);
    u.task = "board";
    u.denied = false;
    this.syncPanel();
    this.audio?.codec();
    if (u.locked) document.exitPointerLock();
    this.send();
  }
  private openTuner() {
    const u = this.ui;
    this.keys.clear();
    this.taskKeys.clear();
    this.tuner ??= tuner(this.floor);
    this.tuner.lock = 0;
    const [speaker, text] = files[this.floor];
    u.tune = { speaker, text, done: false };
    u.task = "tune";
    u.denied = false;
    this.audio?.codec();
    if (u.locked) document.exitPointerLock();
    this.send();
  }
  private closeTask(relock = true) {
    if (!this.ui.task) return;
    if (this.tuner && !this.tuner.done) this.tuner.lock = 0;
    this.run.close();
    this.ui.task = "";
    this.ui.denied = false;
    this.taskCloseAt = 0;
    this.keys.clear();
    this.taskKeys.clear();
    if (relock) this.lock();
    this.send();
  }
  terminalPress = (key: string) => {
    if (this.ui.status !== "play" || !this.ui.terminal) return;
    this.terminalKey(key);
  };
  private terminalKey(key: string) {
    const u = this.ui;
    if (key === "Escape") {
      u.terminal = "";
      this.lock();
    } else if (u.terminal === "lift") {
      const result = keypadPress(u.liftCode, u.pin, key);
      const pad = this.access.keypad;
      if (result.action === "accept") {
        u.pin = result.pin;
        u.denied = false;
        u.terminal = "";
        pad.setState("granted", 4);
        this.padResetAt = 0;
        this.audio?.keypad(true);
        if (this.access.unlock(this.time)) this.audio?.door();
        this.coop?.unlocked();
        this.lock();
      } else if (result.action === "deny") {
        u.pin = "";
        u.denied = true;
        pad.setState("denied", 0);
        this.padResetAt = this.time + 0.9;
        this.audio?.keypad(false);
        this.alertNear();
      } else if (result.action !== "none") {
        if (result.action !== "digit" || result.pin !== u.pin)
          this.audio?.key();
        u.pin = result.pin;
        u.denied = false;
        pad.setState("typing", u.pin.length);
      }
    }
    this.send();
  }
  private down = (e: KeyboardEvent) => {
    if (e.defaultPrevented || document.querySelector("dialog[open]")) return;
    const playing = this.ui.status === "play";
    if (
      playing &&
      this.ui.locked &&
      e.altKey &&
      (e.code === "ArrowLeft" || e.code === "ArrowRight")
    )
      e.preventDefault();
    if (e.metaKey || e.altKey) return;
    // Cancele o atalho antes do remapeamento, inclusive em teclas sem vínculo.
    if (playing && e.ctrlKey) e.preventDefault();
    if (playing && this.coop?.aside) {
      if (e.code === "Escape") {
        e.preventDefault();
        this.resumeOnEscUp = performance.now() >= this.unlockGuardUntil;
      } else if (command(e.code) === "KeyP" && !e.repeat) this.crewResume();
      return;
    }
    if (this.ui.status === "play" && this.ui.terminal) {
      if (e.ctrlKey) return;
      if (e.code === "Tab") {
        e.preventDefault();
        const keys = Array.from(
          document.querySelectorAll<HTMLButtonElement>(".keypad-keys button"),
        );
        const i = keys.findIndex((button) => button === document.activeElement);
        const next = e.shiftKey ? (i <= 0 ? keys.length - 1 : i - 1) : i + 1;
        (keys[next] ?? keys[0])?.focus();
        return;
      }
      // Deixe o navegador acionar o botão selecionado pelo teclado.
      if (
        !e.repeat &&
        (e.code === "Space" || e.code === "Enter") &&
        e.target instanceof HTMLButtonElement &&
        e.target.closest(".keypad-keys")
      )
        return;
      e.preventDefault();
      if (!e.repeat) this.terminalKey(e.code);
      return;
    }
    if (playing && this.coop && !e.repeat && this.crewKey(e)) return;
    if (playing && this.ui.task) {
      if (e.ctrlKey || e.repeat) return;
      const key = command(e.code);
      e.preventDefault();
      if (e.code === "Escape" || key === "KeyE") return this.closeTask();
      if (key === "KeyM") return this.mute();
      const control = taskControl(e.code, key),
        board = this.ui.task === "board" ? this.run.board : null;
      if (board?.kind === "heart" && control === "pump")
        return this.taskInput(0);
      if (board?.kind === "pipes") {
        if (control === "pump" || e.code === "Enter")
          return this.taskInput(board.pipes.cursor);
        if (control)
          return this.work((run) =>
            run.step(
              control === "a+" ? 1 : control === "a-" ? -1 : 0,
              control === "b-" ? 1 : control === "b+" ? -1 : 0,
            ),
          );
      }
      if (control) {
        this.taskKeys.add(control);
        return;
      }
      if (e.code === "Backspace" && board) return this.taskDrop();
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (digit && this.ui.task === "board") this.taskInput(+digit[1] - 1);
      return;
    }
    if (
      playing &&
      (this.ui.opening || this.ui.recall) &&
      e.code === "Space" &&
      !e.ctrlKey
    ) {
      e.preventDefault();
      if (!e.repeat) {
        this.keys.add("Space");
        this.advanceText();
      }
      return;
    }
    if (
      playing &&
      this.boardingAt &&
      e.code !== "Escape" &&
      e.code !== "KeyP" &&
      e.code !== "KeyM"
    )
      return;
    if (
      playing &&
      !this.ui.scene &&
      !this.ui.opening &&
      !e.ctrlKey &&
      e.code === "Tab"
    ) {
      // Sem função no jogo, mas não pode levar o foco para fora dele.
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    const key = command(e.code);
    if (!key) return;
    if (e.ctrlKey && key !== "Escape") {
      if (!playing) return;
      const control = e.code === "ControlLeft" || e.code === "ControlRight";
      if (
        !control &&
        !command("ControlLeft") &&
        !/^(Key[WASDCQ]|Arrow(Up|Down|Left|Right)|ShiftLeft)$/.test(key)
      )
        return;
    }
    if (
      key === "F2" &&
      (this.ui.status === "play" || this.ui.status === "pause")
    ) {
      e.preventDefault();
      this.pause();
      this.openVideo();
      return;
    }
    if (this.ui.status !== "play") {
      if (this.ui.status === "capture") {
        if (key === "KeyM") this.mute();
        return;
      }
      if (this.ui.status === "win" || this.ui.status === "menu") return;
      if (this.ui.status === "pause" && e.code === "Escape") {
        e.preventDefault();
        // Pedir o mouse enquanto Esc está pressionado pode soltá-lo de novo.
        this.resumeOnEscUp = performance.now() >= this.unlockGuardUntil;
        return;
      }
      const resume =
        this.ui.status === "pause" && (key === "Escape" || key === "KeyP");
      const retry =
        this.ui.status === "dead" &&
        (key === "KeyR" ||
          (key === "Enter" && !(e.target instanceof HTMLButtonElement)));
      if (resume || retry) {
        e.preventDefault();
        this.startGame();
      }
      return;
    }
    if (
      (this.ui.opening || this.ui.recall) &&
      key !== "KeyM" &&
      key !== "Escape" &&
      key !== "KeyP"
    )
      return;
    if (this.ui.msg && key === "Space") {
      e.preventDefault();
      this.advanceText();
      return;
    }
    if (key.startsWith("Arrow") || key === "Space") e.preventDefault();
    if (key === "KeyE" && this.ui.nearKeypad && !this.ui.scene) {
      this.keys.clear();
      this.ui.terminal = "lift";
      this.ui.pin = "";
      this.ui.denied = false;
      this.audio?.codec();
      if (this.ui.locked) document.exitPointerLock();
      this.send();
      return;
    }
    if (key === "KeyE" && this.ui.nearBadge && !this.ui.scene) {
      this.grabBadge();
      this.send();
      return;
    }
    if (key === "KeyE" && this.ui.nearTask && !this.ui.scene) {
      this.openTask();
      return;
    }
    if (
      key === "KeyE" &&
      this.ui.nearGate &&
      this.ui.objective === "gate" &&
      !this.ui.scene &&
      !this.boardingAt &&
      this.access.isOpen(this.time)
    ) {
      this.board();
      return;
    }
    if (
      key === "KeyE" &&
      !this.ui.scene &&
      this.ui.scan >= 0 &&
      !((this.log.saved | this.log.burned) & (1 << this.floor))
    ) {
      this.cancelSusto();
      this.openTuner();
      return;
    }
    this.keys.add(key);
    if (key === "Escape" || key === "KeyP") {
      e.preventDefault();
      this.pause();
      return;
    }
    if (key === "KeyM") this.mute();
    if (key === "F3") {
      e.preventDefault();
      save({ showFps: !prefs().showFps });
    }
    if (key === "KeyF" && !this.ui.scene) {
      this.ui.torch = !this.ui.torch;
      this.audio?.click();
    }
    if (!this.ui.scene && key === "KeyT" && this.time > this.nextHint) {
      this.route();
      this.guideUntil = this.time + (this.floor === 0 ? 3 : 1.75);
      this.nextHint = this.time + (this.floor === 0 ? 3 : 5);
      this.audio?.codec();
    }
  };
  private up = (e: KeyboardEvent) => {
    if (e.code === "Escape") {
      const resume = this.resumeOnEscUp;
      this.resumeOnEscUp = false;
      this.unlockGuardUntil = 0;
      if (
        resume &&
        this.ui.status === "pause" &&
        !document.querySelector("dialog[open]")
      )
        this.startGame();
      if (
        resume &&
        this.coop?.aside &&
        !document.querySelector("dialog[open]")
      )
        this.crewResume();
    }
    const control = taskControl(e.code, command(e.code));
    if (control) this.taskKeys.delete(control);
    this.keys.delete(command(e.code));
  };
  private capturedAt = 0;
  /** A cena da morte: idade, último quadro e o zero dela no relógio do som. */
  private dying: { age: number; now: number; zero?: number } = { age: 0, now: 0 };
  /** Segundos desde que ele a pegou, pelo que já se ouviu. */
  get sinceCaught() {
    return this.dying.age;
  }
  private die(now: number) {
    const d = this.dying,
      step = Math.max(0, (now - d.now) * 0.001),
      heard = d.zero === undefined ? undefined : this.audio?.heard(d.zero);
    d.now = now;
    return (d.age += pace(
      step,
      heard === undefined ? undefined : heard + AHEAD - d.age - step,
    ));
  }
  // A morte em cena: o reto escolhido, a pose do quadro e o que devolver depois.
  private kill?: {
    stage: Stage;
    pose: Maul;
    since: number;
    walked: number;
    pos: { x: number; z: number };
    yaw: number;
    pitch: number;
  };
  /** O reto mais perto da Kai, com espaço à frente para ele chegar. */
  private killStage(): Stage {
    const need = Math.ceil(this.floor === 1 ? 2 : this.floor === 6 ? 1.6 : 1);
    let best: Stage = { ...this.pos, dx: 0, dz: -1 },
      score = Infinity;
    for (const id of cells) {
      if (id === center || id === start) continue;
      const p = at(id),
        far = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      for (const step of [1, -1, N, -N]) {
        let clear = 0;
        while (clear < need + 1 && open(id + step * (clear + 1))) clear++;
        const side = Math.abs(step) === 1 ? N : 1,
          // Corredor fechado dos lados pesa mais que a distância.
          cost =
            far +
            60 * Math.max(0, need - clear) +
            9 * (Number(open(id + side)) + Number(open(id - side))) +
            (id + step === center ? 40 : 0);
        if (cost >= score) continue;
        score = cost;
        best = {
          ...p,
          dx: step === 1 ? 1 : step === -1 ? -1 : 0,
          dz: step === N ? 1 : step === -N ? -1 : 0,
        };
      }
    }
    return best;
  }
  private capture() {
    this.falls++;
    this.coop?.startFall();
    this.audio?.voice();
    this.ui.task = "";
    this.taskKeys.clear();
    if (this.ui.terminal === "lift") this.ui.terminal = "";
    this.cancelSusto();
    this.ui.status = "capture";
    this.capturedAt = performance.now();
    this.ui.captureLead = captureLead();
    this.keys.clear();
    this.kill = {
      stage: this.killStage(),
      pose: maul(this.floor, 0, this.reduceMotion),
      since: this.time,
      walked: 0,
      pos: { ...this.pos },
      yaw: this.yaw,
      pitch: this.pitch,
    };
    // O som sai no fim, com o trabalho pesado já feito, e a imagem o acompanha.
    this.send();
    this.dying = {
      age: 0,
      zero: this.audio?.capture(this.floor, this.ui.captureLead),
      now: performance.now(),
    };
    this.renderCapture(0);
  }
  private renderCapture(elapsed: number) {
    const t = elapsed - this.ui.captureLead;
    const f = this.foes[this.floor]!,
      kill = this.kill!;
    if (t >= CAPTURE.end) {
      Object.assign(this.pos, kill.pos);
      this.yaw = kill.yaw;
      this.pitch = kill.pitch;
      this.kill = this.film = f.state.maul = undefined;
      this.torchAt = -1;
      this.resetCaptureCamera();
      f.root.rotation.set(0, 0, 0);
      if (this.coop) return this.crewFell();
      this.spawn(this.hunters[0], spawnNode(this.floor));
      this.hunters[1].next = -1;
      this.hunters[1].root.visible = false;
      return this.end(
        false,
        levels[this.floor].name + " / " + levels[this.floor].caught,
      );
    }
    // A lanterna falha sobre a última imagem do jogo. Com a tela já preta, a
    // cena é desenhada parada, para o primeiro quadro não custar uma travada.
    if (elapsed < 0.15 || t >= CAPTURE.cut) return;
    const calm = this.reduceMotion,
      clock = Math.max(CAPTURE.start, t),
      pose = maul(this.floor, clock, calm),
      { stage } = kill,
      { cam, foe } = pose,
      place = onStage(stage, cam, this.killEye),
      ahead = Math.atan2(-stage.dx, -stage.dz),
      dt = T.MathUtils.clamp(kill.since + elapsed - this.time, 0, 0.1);
    this.time = kill.since + elapsed;
    this.pressure = this.ui.threat = 0;
    this.ui.torch = true;
    kill.pose = pose;
    this.pos.x = place.x;
    this.pos.z = place.z;
    this.film = {
      x: place.x,
      y: place.y,
      z: place.z,
      yaw: ahead + cam.yaw,
      pitch: cam.pitch,
      roll: cam.roll,
      torch: pose.torch,
      strike: -1,
    };
    this.yaw = this.film.yaw;
    this.pitch = cam.pitch;
    const spot = onStage(stage, foe, f.root.position);
    spot.y += 1.52;
    f.root.rotation.set(0, Math.atan2(-stage.dx, -stage.dz), foe.roll);
    f.next = index(kill.pos.x, kill.pos.z);
    f.wait = f.turn = 0;
    this.hunters[1].next = -1;
    this.hunters[1].root.visible = false;
    // A passada acompanha o chão percorrido.
    const walked = -foe.z;
    f.state.travel += Math.max(
      0,
      Math.min(0.6, walked - (kill.walked || walked)),
    );
    kill.walked = walked;
    f.state.drive = foe.drive;
    this.footfalls(f, dt, Math.hypot(foe.x - cam.x, foe.z - cam.z), 0, false);
    this.lens(calm ? CAPTURE.fov : captureFov(this.floor, clock));
    this.render();
  }
  private lens(fov: number) {
    if (this.view.fov === fov) return;
    this.view.fov = fov;
    this.view.updateProjectionMatrix();
  }
  private killEye = new T.Vector3();
  private killFace = new T.Vector3();
  private killClose = 0;
  /** Fecha o quadro da morte: olhar no rosto, lanterna caída e tranco. */
  private frameKill(film: NonNullable<GameScene["film"]>) {
    const kill = this.kill!,
      { cam, lamp } = kill.pose,
      face = this.killFace;
    this.foes[this.floor]!.head.getWorldPosition(face);
    const aim = (x: number, y: number, z: number) => ({
      yaw: Math.atan2(x - face.x, z - face.z),
      pitch: Math.atan2(face.y - y, Math.hypot(face.x - x, face.z - z)),
    });
    if (kill.pose.foe.seen && cam.look > 0) {
      const to = aim(film.x, film.y, film.z),
        turn = to.yaw - film.yaw + cam.yaw;
      film.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * cam.look;
      film.pitch += to.pitch * cam.look;
    }
    // De perto o facho abre e enfraquece: o rosto inteiro aparece, sem estourar
    // nem virar uma bola de luz. A sombra dura some junto.
    const source = lamp
        ? onStage(kill.stage, lamp, this.killEye)
        : onStage(
            kill.stage,
            {
              x: cam.x + 0.3,
              y: Math.max(0.12, cam.y - 0.75),
              z: cam.z + 0.05,
            },
            this.killEye,
          ),
      gap = source.distanceTo(face);
    this.killClose = kill.pose.foe.seen
      ? 1 - T.MathUtils.smoothstep(gap, 1.6, 4.2)
      : 0;
    if (lamp || this.killClose > 0.02) {
      film.lamp = {
        x: source.x,
        y: source.y,
        z: source.z,
        ...aim(source.x, source.y, source.z),
      };
      film.torch *= Math.min(1, 0.06 + (gap / 2.75) ** 2);
    }
    if (this.reduceMotion) return;
    const t = this.time - kill.since - this.ui.captureLead,
      pulse = capturePulse(this.floor),
      shake = (captureShake(this.floor, t) * this.video.shake) / 100,
      rate = pulse.rate;
    film.x += 0.045 * shake * Math.sin(97 * rate * t);
    film.y += 0.04 * shake * Math.cos(79 * rate * t);
    film.pitch += 0.032 * shake * Math.sin(84 * rate * t);
    film.yaw += 0.045 * shake * Math.cos(67 * rate * t);
    film.roll += 0.085 * pulse.roll * shake * Math.sin(43 * rate * t);
  }
  private resetCaptureCamera() {
    this.lens(CAPTURE.fov);
  }
  private end(win: boolean, reason: string) {
    this.keyboardCapture.release();
    this.ui.task = "";
    this.taskKeys.clear();
    if (this.ui.terminal === "lift") this.ui.terminal = "";
    this.cancelSusto();
    this.audio?.voice();
    if (!win) this.track("deaths");
    this.ui.status = win ? "win" : "dead";
    this.ui.reason = reason;
    this.ui.flash = 1;
    if (!this.capturedAt) this.audio?.end(win);
    this.capturedAt = 0;
    this.keys.clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.send();
  }
  private saveFloor(n: number) {
    this.floor = n;
    this.savedFloor = n;
    try {
      localStorage.setItem(checkpoint, String(n));
    } catch {}
  }
  /** `hand`: a Kai arranca o crachá; sem isso ele só deixa de valer. */
  private collect(i: number, hand = false) {
    const u = this.ui,
      level = levels[this.floor];
    if (!this.remaining.delete(i)) return;
    this.lastCollectAt = this.time;

    if (!hand && isKai(nextFace(this.faces, u.count))) {
      // Um rosto igual ao dela não se perde na sobrecarga: fica para o próximo.
      const f = this.faces,
        j = f.findIndex((face, n) => n > u.count && !isKai(face));
      if (j > 0) [f[u.count], f[j]] = [f[j], f[u.count]];
    }
    const face = nextFace(this.faces, u.count),
      kin = isKai(face),
      seen = hand && !this.coop ? ownFace[face] : undefined;
    if (hand) {
      // Arrancar um crachá estala: em silêncio (C), não.
      if (!u.quiet) this.rattle(this.pos.x, this.pos.z, 13);
      this.badges.take(i, face, this.time);
      const kind = this.badges.spot(i)?.kind;
      this.audio?.badge(kin);
      // O dono ainda está ali. Ou é ela mesma.
      if (kin || kind === "corpse" || kind === "arm")
        this.audio?.whisper("shadow", this.sideOf(i));
    }
    const dark = this.run.plan.map((_, k) => !this.powered(k));
    this.lastBadge = i;
    this.coop?.took(i, hand);
    u.count++;
    // Antes dos avisos de Íris, que esperam a Kai terminar de falar.
    if (seen) this.react(seen);
    if (this.floor === 0 && u.count === 1) {
      // Não cortar a fala atual nem pedir um crachá que Kai já encontrou.
      this.lines = this.lines.filter((line) => line !== beats[0].at(-1));
      this.lines.push(firstFragment);
      if (!u.msg) this.nextLine();
    }
    this.guideUntil = 0;
    if (u.count === Math.ceil(level.quota / 2)) {
      u.act = 1;
      this.warningUntil = this.time + 1.65;
      u.flash = 0.56;
      this.audio?.transition();
      this.say(
        this.floor === 0
          ? "Eles te acharam! Não olha pra trás, corre!"
          : levels[this.floor].intro,
      );
    }
    // Do último crachá no Despertar a 65% deles no núcleo. Se o
    // reforço não achar um ponto livre, tenta de novo na próxima coleta.
    if (u.count >= level.reinforcementAt && !u.reinforced && !this.coop)
      this.callWing(i);
    if (u.count === level.quota) {
      u.objective = "key";

      this.remaining.clear();
    } else if (u.count === 2 && this.floor === 0)
      this.say(
        "T procura o próximo crachá. O que eles lembravam ficou nos racks âmbar.",
      );
    dark.forEach((was, k) => {
      if (was && this.powered(k)) this.powerUp(this.run.plan[k].kind);
    });
    this.countTasks();
    if (u.objective === "key") this.route();
  }

  /** O segundo Firewall entra longe de quem joga. */
  private callWing(i: number) {
    const [lead] = this.hunters;
    const p = lead.root.position;
    const site = reinforcement(this.floor, i, index(p.x, p.z), (q) => {
      const pos = at(q);
      return !this.visible(pos.x - this.pos.x, pos.z - this.pos.z, 1.65);
    });
    if (site !== undefined) this.enterWing(site, Math.max(lead.wait, 0.85));
  }
  private enterWing(site: number, wait = 0) {
    const wing = this.hunters[1];
    this.reinforcementAt = this.time;
    this.spawn(wing, site);
    wing.wait = wait;
    if (this.ui.reinforced) return;
    this.ui.reinforced = true;
    this.exposedFor = 0;
    this.warningUntil = this.time + 1.9;
    this.audio?.codec();
  }

  /** Crachá ao alcance da mão: aparece o aviso, e E pega. */
  private seekBadge(here: number) {
    const spot = this.remaining.has(here) ? this.badges.spot(here) : undefined;
    this.ui.nearBadge =
      !!spot && inReach(spot.x - this.pos.x, spot.z - this.pos.z, this.yaw);
    // Com E segurado, ela pega assim que alcança: ajuda quem está fugindo.
    if (this.ui.nearBadge && this.keys.has("KeyE")) this.grabBadge();
  }
  private grabBadge() {
    this.ui.nearBadge = false;
    this.collect(index(this.pos.x, this.pos.z), true);
  }
  /**
   * A Kai fala na hora em que olha. A fala da fila que foi cortada volta em
   * seguida; aviso de Íris e o Eco (que conta para o final) ela não corta.
   */
  private react(lines: Line[]) {
    const { speaker, msg } = this.ui,
      reading = this.time < this.readingUntil;
    if (msg && (!reading || speaker === "THE ECHO")) {
      this.lines.unshift(...lines);
      return;
    }
    const cut: Line[] = msg ? [[speaker, msg]] : [];
    this.lines.unshift(...lines, ...cut);
    this.nextLine();
  }
  private sideOf(cell: number) {
    const p = at(cell),
      dx = p.x - this.pos.x,
      dz = p.z - this.pos.z;
    return (
      (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) /
      Math.max(1, Math.hypot(dx, dz))
    );
  }

  private arrive(seenIntro = false) {
    this.entry.open(this.time);
    ahead(this.floor + 1, weights[prefs().textures]);
    this.lines = arrivalLines(this.floor, this.session()).slice(
      seenIntro ? 1 : 0,
    );

    if (this.floor !== 0) this.lines.push(["ÍRIS", levels[this.floor].intro]);
    if (this.floor === 2 && this.log.saved & 2)
      this.lines.unshift([
        "SINAL 041",
        "Prometi segurar o canal. Agora é a sua vez.",
      ]);
    if (this.floor === 4 && this.log.shared)
      this.lines.unshift([
        "ÍRIS",
        "Eu revi o final da fita. Vou ficar com você quando abrir aquele arquivo.",
      ]);
    this.nextLine();
  }
  private crossingLength = 0;
  private nextLine() {
    if (this.coop) {
      this.lines.length = 0;
      this.ui.msg = "";
      return;
    }
    if (this.ui.recall) return this.leaveRecall();
    const line = this.lines.shift();
    if (!line) {
      if (this.ui.scene) this.completeFloor();
      else this.ui.msg = "";
      return;
    }
    if (this.ui.scene)
      this.ui.transfer = 1 - this.lines.length / this.crossingLength;
    this.present(...line);
    this.readingUntil = this.until;
    if (this.ui.scene) this.send();
  }
  private board() {
    const u = this.ui,
      c = at(center),
      wallX = c.x + cell / 2,
      front = this.pos.x - wallX,
      offset = Math.abs(this.pos.z - c.z);
    if (
      this.boardingAt ||
      u.scene ||
      u.objective !== "gate" ||
      !this.access.isOpen(this.time)
    )
      return false;
    if (this.coop) {
      // Em grupo a porta espera todo mundo: E só leva para dentro.
      this.pos.x = wallX + 0.95;
      this.pos.z = c.z;
      return true;
    }
    // O jogador entra fisicamente pelo vão; E em qualquer ponto da célula
    // central encaminha para dentro da cabine.
    const inside = front > 0.35 && offset < lift.halfWidth - 0.05;
    if (!inside) {
      this.pos.x = wallX + 0.55;
      this.pos.z = c.z;
    }
    this.boardingAt = Math.max(0.0001, this.time);
    this.cancelSusto();
    this.ui.boarding = 0;
    this.keys.clear();
    this.access.close(this.time);
    this.audio?.door();
    this.send();
    return true;
  }
  private advance() {
    if (this.ui.scene) return;
    this.cancelSusto();
    this.boardingAt = 0;
    this.ui.boarding = 0;
    this.ui.scene = true;
    this.keys.clear();
    this.ui.warning = false;
    this.ui.flash = 0;
    this.ui.threat = 0;
    this.deferred = "";
    this.audio?.lift();
    // A última fala do epílogo também pode vir do Echo. Fechar a rota antes dela.
    if (this.floor === levels.length - 1) this.ui.ending = outcome(this.log);
    this.lines = crossing(this.floor, this.log, this.session());
    this.crossingLength = this.lines.length;
    this.ui.transfer = 0;
    this.theatre = new Theatre(this.light.castShadow);
    this.stageReady = true;
    if (unlocked(memories[this.floor], this.log.saved)) {
      // Memória recuperada: Kai a vê durante a descida, antes das vozes.
      Object.assign(this.recall, {
        floor: this.floor,
        elapsed: 0,
        shot: -1,
        hold: 0,
        black: 1,
        flash: 0,
      });
      this.ui.recall = true;
      this.darkDrawn = false;
      this.ui.msg = "";
      this.theatre.playMemory(this.floor);
      this.warmTheatre();
      this.audio?.recallBed(this.floor);
    } else {
      this.audio?.interference();
      this.ride();
    }
    this.send();
  }
  private ride() {
    this.settleTheatre();
    this.rideTime = 0;
    this.theatre!.playRide();
    this.warmTheatre();
    this.nextLine();
  }
  // Compila em segundo plano: o filme só começa a andar com tudo pronto.
  private warmTheatre() {
    const stage = this.theatre!,
      renderer = this.renderer,
      previous = renderer.getRenderTarget();
    this.stageReady = false;
    stage.size(this.canvas.width / this.canvas.height);
    renderer.setRenderTarget(
      this.filterActive
        ? (this.warmTarget ??= new T.WebGLRenderTarget(8, 8))
        : null,
    );
    renderer.compile(stage.scene, stage.camera);
    // Sem isto o labirinto (ou o fim do filme) ficaria parado na tela.
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.setRenderTarget(previous);
  }
  private leaveRecall() {
    this.ui.recall = false;
    this.keys.clear();
    this.audio?.voice();
    this.audio?.recallBed(-1);
    this.audio?.lift();
    this.ride();
    this.send();
  }
  /**
   * O ajuste automático da partida, para as memórias: se a placa não acompanha,
   * a imagem encolhe um pouco. O filtro não muda no meio da cena, porque trocar
   * de programa ali travaria. Vem antes do desenho: mudar o tamanho limpa a tela.
   */
  private easeRecall(elapsed: number) {
    if (!this.video.adaptive || this.recall.black >= 0.999 || elapsed > 0.25)
      return;
    this.frames++;
    this.sample += elapsed;
    if (this.sample < 0.65) return;
    const fps = this.frames / this.sample,
      goal = Math.min(50, (this.pacer.limit.fps || Infinity) * 0.9),
      floor = Math.max(this.minimumScale, 0.75);
    this.stalls = this.sample = this.frames = 0;
    if (fps >= goal || this.quality <= floor) return;
    this.quality = Math.max(floor, this.quality * (fps < 30 ? 0.8 : 0.9));
    this.resize();
  }
  /** Um passo do filme; os sons tocam no quadro em que o relógio os cruza. */
  private tickRecall(step: number) {
    const clock = this.recall,
      reel = reels[clock.floor],
      before = clock.elapsed || -1;
    clock.elapsed += step;
    clock.hold = this.keys.has("Space") ? clock.hold + step / 0.65 : 0;
    const shot = reel.shots.findIndex((s) => clock.elapsed < s.end);
    if (shot < 0 || clock.hold >= 1) return this.leaveRecall();
    if (shot !== clock.shot) {
      clock.shot = shot;
      const { line, start, end } = reel.shots[shot];
      this.audio?.voice();
      this.dialogue.start(
        narrator(reel),
        line,
        start + 0.25,
        false,
        end - start,
      );
    }
    this.dialogue.tick(clock.elapsed, this.ui.muted ? undefined : this.audio);
    // Um salto de tomada não despeja de uma vez os sons que ficaram para trás.
    // Cada um é pedido um pouco antes, o tempo que leva para sair na caixa.
    const early = this.audio?.delay() ?? 0,
      since = before && before + early;
    if (clock.elapsed - before < 1.2)
      for (const [at, noise, note] of reel.noises)
        if (since < at && clock.elapsed + early >= at)
          this.audio?.filmHit(noise, note);
    this.drawTheatre();
  }
  private drawTheatre() {
    const stage = this.theatre;
    if (!stage) return;
    stage.size(this.canvas.width / this.canvas.height);
    if (this.ui.recall) {
      const pose = stage.memory(this.recall.elapsed, this.reduceMotion);
      this.recall.black = pose.black;
      this.recall.flash = this.reduceMotion ? 0 : (pose.flash ?? 0);
      if (this.unseen(pose.black)) return;
    } else
      stage.descend(
        this.rideTime,
        {
          floor: this.floor,
          speaker: this.ui.speaker,
          progress: this.ui.transfer,
          talking: this.dialogue.snapshot() < this.ui.msg.length,
          lost: !unlocked(memories[this.floor], this.log.saved),
          signals: signals(this.ui),
        },
        this.reduceMotion,
      );
    this.drawFrame(stage.camera, stage.scene);
  }
  // Apagar um programa que o navegador ainda está ligando gera erro de WebGL;
  // quem pula cedo demais espera a ligação terminar antes da troca de cena.
  private settlePrograms() {
    for (const program of this.renderer.info.programs ?? [])
      program.getUniforms();
  }
  private settleTheatre() {
    if (!this.theatre || this.stageReady) return;
    this.settlePrograms();
    this.stageReady = true;
  }
  private closeTheatre() {
    this.settleTheatre();
    this.theatre?.dispose();
    this.theatre = undefined;
  }
  private completeFloor() {
    if (this.floor === levels.length - 1) {
      persist(empty());
      try {
        localStorage.removeItem(checkpoint);
      } catch {}
      this.ui.scene = false;
      this.closeTheatre();
      return this.end(true, "Sincronia concluída");
    }
    this.saveFloor(this.floor + 1);
    this.setup();
    this.ui.status = "play";
    this.ui.flash = 0.24;
    this.arrive();
    this.send();
  }
  private investigate(dt: number, here: number, delta: number) {
    const u = this.ui,
      record = records[this.floor],
      bit = 1 << this.floor;
    const canShare =
      this.floor === 3 && !!(this.log.saved & bit) && !this.log.shared;
    if (
      here !== record.id ||
      (!canShare && (this.log.saved | this.log.burned) & bit)
    ) {
      u.scan = -1;
      return;
    }
    if (u.scan < 0 && this.floor === 1 && !this.prompted041) {
      this.prompted041 = true;
      this.lines.unshift([
        "SINAL 041",
        "Eu lembro de uma porta. Por que continuo aqui?",
      ]);
      if (this.time >= this.until) this.nextLine();
    }
    const erase = this.keys.has("KeyX") && !canShare;
    if (u.purging !== erase) {
      u.scan = 0;
      u.purging = erase;
    }
    u.scan =
      (erase || (canShare && this.keys.has("KeyR"))) && delta < 0.0001
        ? Math.max(0, u.scan) + dt / (erase ? 1.15 : canShare ? 1.25 : 2)
        : 0;
    if (u.scan < 1) return;
    this.resolvePanel(erase, canShare);
  }
  private resolvePanel(erase: boolean, canShare: boolean) {
    const u = this.ui,
      bit = 1 << this.floor;
    u.scan = -1;
    let line: Line;
    if (erase) {
      this.log.burned |= bit;
      u.burned = this.log.burned;
      for (const f of this.hunters) {
        f.wait = 1;
        this.rest(f);
        this.sendTo(f, records[this.floor].id);
      }
      for (let n = 0; n < 2 && this.remaining.size; n++)
        this.collect(this.remaining.values().next().value!);
      this.drainUntil = 0;
      this.tired = false;
      this.recoverAt = 0;
      u.energy = 100;
      line = [
        "PULSE",
        count(u.burned) >= 2
          ? "Falha em cascata. O núcleo não sobreviverá à extração."
          : "Registro perdido. Mais uma sobrecarga derruba o núcleo.",
      ];
      this.audio?.strain();
    } else if (canShare) {
      this.log.shared = u.shared = true;
      line = ["ÍRIS", "Recebi. Kai, aquela voz dando as ordens… é sua."];
    } else {
      this.log.saved |= bit;
      u.evidence = this.log.saved;
      remember(this.log.saved);
      line = files[this.floor];
      if (this.floor === 3) this.keys.delete("KeyR");
      if (this.floor === 1) for (const f of this.hunters) f.wait = 4;
    }
    this.keep();
    this.rack.show(this.floor, !erase, erase);
    if (this.time < this.until) {
      // A resposta do painel vem logo depois da pergunta, mesmo com leitura em curso.
      this.lines.splice(this.lines[0]?.[0] === "SINAL 041" ? 1 : 0, 0, line);
    } else {
      this.lines.unshift(line);
      this.nextLine();
    }
  }
  private move(dt: number) {
    if (this.ui.scene) return;
    // Com o painel aberto o mundo segue, mas Kai fica parada nele.
    if (this.ui.task) this.keys.clear();
    this.taskTick(dt);
    if (this.coop && this.crewStep(dt)) return;
    if (this.boardingAt) {
      const elapsed = this.time - this.boardingAt;
      this.ui.boarding = T.MathUtils.clamp((elapsed - 0.45) / 0.48, 0, 1);
      if (elapsed >= boardingDuration) this.advance();
      return;
    }

    const u = this.ui,
      keys = this.keys;
    this.yaw +=
      dt *
      2.32 *
      (Number(keys.has("KeyQ") || keys.has("ArrowLeft")) -
        Number(keys.has("ArrowRight")));
    const f =
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
      Number(keys.has("KeyS") || keys.has("ArrowDown"));
    const s = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
    u.quiet = keys.has("KeyC");
    // Recuar é mais lento e não permite corrida: o fôlego só rende olhando
    // (e seguindo) para a frente, então recuar de costas é última saída.
    const back = f < 0;
    const wantsRun =
      !u.quiet &&
      (keys.has("ShiftLeft") || keys.has("ShiftRight")) &&
      !back &&
      (f || s);
    const run = !!wantsRun && canSprint(u.energy, this.tired, this.sprint);
    const vx = s * Math.cos(this.yaw) - f * Math.sin(this.yaw),
      vz = -f * Math.cos(this.yaw) - s * Math.sin(this.yaw);
    const speed = run
      ? u.act
        ? 8.05
        : 7.9
      : u.quiet
        ? 2.35
        : back
          ? 2.85
          : 4.65;
    const vel = (dt * speed) / Math.max(1, Math.hypot(f, s));
    const { x, z } = this.pos;
    slide(this.pos, vx * vel, vz * vel, this.access.isOpen(this.time));
    const delta = Math.hypot(x - this.pos.x, z - this.pos.z),
      prev = this.stride;
    this.stride += delta * 1.91;
    this.walking = delta > 0.0001;
    this.sprint = !!run && delta > 0.001;
    if (
      this.walking &&
      Math.floor(prev / Math.PI) !== Math.floor(this.stride / Math.PI)
    )
      this.audio?.step(u.quiet ? "sneak" : this.sprint ? "run" : "walk");
    const stamina = stepStamina(
      { energy: u.energy, tired: this.tired, recoverAt: this.recoverAt },
      this.sprint,
      this.walking,
      this.time,
      // O Nino vive de correr: gasta quase a metade.
      this.sprint && this.coop?.is("nino") ? dt * 0.55 : dt,
    );
    u.energy = stamina.energy;
    this.tired = stamina.tired;
    this.recoverAt = stamina.recoverAt;
    // Respiro pesado acompanha a corrida e continua enquanto o fôlego volta.
    this.audio?.breathing(this.sprint, 1 - u.energy / 100, dt);
    const here = index(this.pos.x, this.pos.z);
    this.seekBadge(here);
    u.hack = Math.ceil(Math.max(0, this.hackUntil - this.time));
    if (this.coop) {
      this.crewHands(dt, here, delta);
      this.crewApart(dt);
    } else this.investigate(dt, here, delta);

    const gate = at(center),
      front = this.pos.x - gate.x,
      offset = Math.abs(this.pos.z - gate.z);
    u.nearGate =
      here === center &&
      (u.objective !== "gate" || this.access.isOpen(this.time));
    // Caixa ao alcance; apagada, ela diz quantos crachás faltam para ligar.
    const box = this.run.plan.findIndex(
        (_, i) =>
          !this.run.done[i] &&
          Math.hypot(
            this.pos.x - this.stations[i].spot.x,
            this.pos.z - this.stations[i].spot.z,
          ) < 1.6,
      ),
      lit = box >= 0 && this.powered(box);
    if (!u.task) this.nearStation = box;
    u.nearTask = lit && !u.task;
    u.taskNeeds =
      box < 0 || lit
        ? 0
        : powerAt(levels[this.floor].quota, this.run.plan.length, box) -
          u.count;
    if (u.task && this.taskCloseAt && this.time >= this.taskCloseAt)
      this.closeTask();
    // O elevador não abre mais sozinho: o código vai no painel ao lado da porta.
    const pad = this.access.keypad.spot;
    u.nearKeypad =
      u.objective === "gate" &&
      !!u.liftCode &&
      !u.terminal &&
      !this.access.isOpen(this.time) &&
      Math.hypot(this.pos.x - pad.x, this.pos.z - pad.z) < 1.6;
    if (this.padResetAt && this.time >= this.padResetAt) {
      this.padResetAt = 0;
      this.access.keypad.setState(u.pin ? "typing" : "idle", u.pin.length);
    }
    if (u.act === 2) {
      u.timer = Math.max(0, u.timer - dt);
      if (!u.timer) {
        if (this.coop) return this.crewLate();
        return this.end(false, "Tempo de sincronia esgotado");
      }
    }
    const aboard =
      u.objective === "gate" &&
      this.access.isOpen(this.time) &&
      front > cell / 2 + 0.35 &&
      offset < lift.halfWidth - 0.05;
    if (this.coop) this.coop.word.inside = aboard;
    else if (aboard) return void this.board();
    if ((u.act === 2 || this.time < this.guideUntil) && index(x, z) !== here)
      this.route();
    if (this.probes.step(dt, this.time, this.pos.x, this.pos.z, u.act > 0)) {
      u.energy = Math.max(0, u.energy - 24);
      if (u.energy === 0) this.tired = true;
      this.recoverAt = Math.max(this.recoverAt, this.time + 0.45);
      this.drainUntil = this.time + 1.6;
      this.audio?.click();
    }
    u.drained = this.time < this.drainUntil;
    if (here !== this.lastNode) {
      this.lastNode = here;
    }
    this.chase(
      dt,
      here,
      f || s ? vx : -Math.sin(this.yaw),
      f || s ? vz : -Math.cos(this.yaw),
    );
  }
  // ── Multiplayer ──────────────────────────────────────────────────────────
  private coop?: Coop;
  /** A partida de quem joga sozinho, guardada enquanto a sala usa o andar. */
  private solo?: { log: GameScene["log"]; seed: number; floor: number };
  /** Relógio da página, em segundos: é nele que os amigos chegam. */
  private clock = 0;
  private crewAt = 0;
  private crewPhase: "load" | "warm" | "wait" | "done" = "done";
  private crewReady = 0;
  private crewHigh = 1.66;
  private crewStride = 0;
  private crewTilt = 0;
  private crewDrawn = 0;
  private lastBadge = -1;

  /** Uma semente em que os sete andares saem iguais em todo computador. */
  private dealCrew = () => {
    let seed = newSeed();
    for (let i = 0; i < 12; i++, seed = newSeed())
      if (
        levels.every((_, k) => {
          loadFloor(k, seed);
          // Vazio é a planta de reserva, que sorteia sem semente.
          return seals.length + passages.length > 0;
        })
      )
        break;
    loadFloor(this.floor, this.mapSeed);
    return seed;
  };
  /** A sala mudou de andar, acabou a descida ou voltou para a escolha. */
  private crewStage = (stage: CrewStage) => {
    if (stage.how === "lobby") return this.leaveCrew();
    this.startRequest++;
    if (this.coop) this.coop.enter(stage);
    else {
      this.coop = new Coop(this.room!, stage);
      this.scene.add(this.coop.mates.group);
      this.solo = { log: this.log, seed: this.mapSeed, floor: this.floor };
      this.log = empty();
    }
    this.cancelSusto();
    this.closeTheatre();
    this.audio?.voice();
    this.audio?.pause();
    this.keys.clear();
    this.taskKeys.clear();
    this.coop.update(performance.now() * 0.001);
    // As mãos que ela vê são as da pessoa que escolheu.
    const { id } = crew[this.coop.face];
    this.badges.wear(id);
    this.viewhand.wear(id);
    Object.assign(this.ui, {
      status: "crew",
      controlGate: "",
      suspended: false,
      opening: false,
      scene: false,
      recall: false,
      task: "",
      terminal: "",
      boarding: 0,
      flash: 0,
      floor: stage.floor,
      coop: this.coop.view,
    });
    this.boardingAt = this.capturedAt = 0;
    this.kill = undefined;
    // Entre os andares o mouse fica preso; no fim há botões para clicar.
    if (!inMatch(stage.how) && document.pointerLockElement === this.canvas)
      document.exitPointerLock();
    this.crewAt = performance.now();
    this.crewPhase = inMatch(stage.how) ? "load" : "done";
    this.send();
  };
  /** Entre os andares: monta o próximo e espera a turma terminar de montar. */
  private crewWait(now: number) {
    const c = this.coop!,
      { word, stage } = c,
      age = (now - this.crewAt) * 0.001;
    c.update(now * 0.001);
    this.ui.coop = c.view;
    this.send();
    if (this.crewPhase === "load") {
      // Um instante para a tela e o aviso aos outros saírem antes do trabalho.
      if (age < 0.2) return;
      this.floor = stage.floor;
      this.mapSeed = stage.seed;
      this.setup();
      this.ui.status = "crew";
      this.crewPhase = "warm";
    } else if (this.crewPhase === "warm") {
      const least = INTERLUDE[stage.how as keyof typeof INTERLUDE] ?? 0;
      if (age < least || (age < 14 && !(this.compiled && carved(this.body))))
        return;
      this.crewSound();
      this.crewRehearse();
      word.loading = false;
      this.room!.touch();
      this.crewReady = performance.now();
      this.crewPhase = "wait";
    } else if (this.crewPhase === "wait") {
      const late = this.room!.seats.some(
        (w) => !w.away && w.stage && (w.stage.n < stage.n || w.loading),
      );
      // Um respiro mesmo sem atraso: a placa ainda digere o ensaio.
      if (now - this.crewReady < (late ? 9000 : 450)) return;
      this.crewPhase = "done";
      this.crewBegin();
    }
  }
  /**
   * O primeiro desenho é o mais pesado: a placa conhece tudo ali. Ele acontece
   * atrás da tela do andar, com a turma toda à vista, de perto e de longe.
   */
  private crewRehearse() {
    for (const away of [9, 2.6]) {
      this.crewParade = away;
      this.render();
    }
    this.crewParade = 0;
  }
  private crewParade = 0;
  private crewSound() {
    if (
      !this.audio &&
      typeof AudioContext !== "undefined" &&
      navigator.userActivation?.hasBeenActive !== false
    )
      this.audio = new AudioEngine();
  }
  private crewBegin() {
    this.crewSound();
    this.audio?.apply(prefs());
    this.audio?.resume();
    this.ui.status = "play";
    this.coop!.aside = false;
    this.last = performance.now();
    this.crewHigh = this.coop!.eyes;
    this.crewTilt = 0;
    this.entry.open(this.time);
    ahead(this.floor + 1, weights[prefs().textures]);
    this.send();
    this.lock();
  }
  /** Saí da sala: o prédio volta a ser o de quem joga sozinho. */
  private leaveCrew = () => {
    const c = this.coop,
      solo = this.solo;
    if (!c || !solo) return;
    this.coop = this.solo = undefined;
    c.dispose();
    this.badges.wear("kai");
    this.viewhand.rig.visible = false;
    this.log = solo.log;
    this.floor = this.savedFloor ?? solo.floor;
    this.mapSeed = solo.seed;
    this.capturedAt = 0;
    this.ui.coop = null;
    this.self.fair = true;
    this.self.id = "";
    this.audio?.pause();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.hidden = false;
    this.setup();
    this.send();
  };

  /** Um quadro da sala: o que os outros fizeram e o que eu conto a eles. */
  private crewTick(now: number) {
    const c = this.coop!,
      { word } = c;
    this.clock = now * 0.001;
    this.crewNews(c.tick(this.clock, index));
    // Durante o susto a câmera sai do lugar; o corpo dela, não.
    const { kill } = this,
      pos = kill?.pos ?? this.pos;
    if (word.life !== "out")
      word.pose = {
        t: this.clock,
        x: pos.x,
        z: pos.z,
        yaw: kill?.yaw ?? this.yaw,
        pitch: kill?.pitch ?? this.pitch,
        torch: this.ui.torch,
        quiet: this.ui.quiet && word.life === "up",
        running: this.sprint,
        walking: this.walking,
        busy: !!this.ui.task || !!this.ui.terminal,
      };
    word.safe = this.clock < c.graceUntil;
    word.foes = c.driving
      ? { t: this.clock, list: this.hunters.filter((f) => f.next >= 0).map(this.foeShot) }
      : null;
    this.crewRide(c);
    if (c.update(this.clock)) this.compile();
    this.ui.coop = c.view;
  }
  private foeShot = (f: GameScene["hunters"][number]): FoeShot => {
    const { x, z } = f.root.position,
      b = f.brain,
      age = this.time - b.ping,
      dash = b.dashAt > 0 && this.time >= b.dashAt - 0.32 && this.time - b.dashAt < 1.5;
    return {
      x,
      z,
      yaw: f.root.rotation.y,
      tracking: f.tracking,
      stunned: f.wait > 0,
      dashing: dash || f.burst > this.time,
      omen: f.state.omen > 0.02 && b.nextPing - this.time < 1.4,
      prey: (f.tracking || f.trail >= 0) && f.prey !== "-" ? f.prey : "",
      ring:
        b.ping > 0 && age < 3 && f === this.hunters[0]
          ? { x: b.px, z: b.pz, age }
          : undefined,
    };
  };
  /** Todos na cabine: a porta fecha e a tela escurece no fim da espera. */
  private crewRide(c: Coop) {
    if (this.ui.status !== "play") return;
    if (this.room!.verdict === "ride") {
      if (!this.boardingAt) {
        this.boardingAt = Math.max(0.0001, this.time);
        this.cancelSusto();
        this.closeTask(false);
        this.keys.clear();
        this.access.close(this.time);
        this.audio?.door();
        this.audio?.lift();
      }
      this.ui.boarding = T.MathUtils.clamp(
        (this.time - this.boardingAt - RIDE + 0.7) / 0.6,
        0,
        1,
      );
    } else if (this.boardingAt) {
      // Alguém voltou para a tela e ficou de fora: a porta abre de novo.
      this.boardingAt = this.ui.boarding = 0;
      this.access.reset();
      this.access.unlock(this.time - 9);
    }
    // Mais gente, reforço mais cedo; quem manda nos Firewalls decide onde.
    const { quota, reinforcementAt } = levels[this.floor],
      early = Math.ceil(quota * 0.16) * Math.max(0, c.headcount - 2);
    if (
      c.driving &&
      this.hunters[1].next < 0 &&
      this.ui.count >= Math.max(Math.ceil(quota * 0.4), reinforcementAt - early) &&
      this.lastBadge >= 0
    )
      this.callWing(this.lastBadge);
  }
  private crewNews(news: News) {
    const c = this.coop!,
      u = this.ui,
      a = this.audio,
      now = this.clock;
    for (const { cell, id } of news.badges) {
      if (!this.remaining.has(cell)) continue;
      // Ele sai do gancho na mão de quem pegou, não sozinho.
      const from = this.badges.hanging(cell, this.time);
      if (from) c.mates.take(id, from, nextFace(this.faces, u.count));
      this.collect(cell);
    }
    for (const { i, by } of news.boards) {
      const { run } = this;
      if (!run.plan[i] || run.done[i]) continue;
      if (u.task === "board" && run.current === i) this.closeTask();
      run.done[i] = true;
      run.version++;
      this.countTasks();
      a?.powerUp();
      c.say(`${by} ligou um painel.`, now);
      if (run.solved) this.openWay();
      else this.route();
    }
    if (news.lift) {
      this.access.keypad.setState("granted", 4);
      if (u.terminal) this.terminalKey("Escape");
      if (this.access.unlock(this.time)) a?.door();
      c.say(`${news.lift} abriu o elevador. Todo mundo para lá!`, now, false, 5);
    }
    if (news.rack) this.overload(news.rack);
    for (const { nick } of news.calls) {
      a?.codec();
      c.say(`${nick} está chamando.`, now);
    }
    if (c.driving)
      for (const n of news.noises)
        for (const f of this.hunters) {
          const p = f.root.position;
          if (f.next < 0 || Math.hypot(p.x - n.x, p.z - n.z) > 24) continue;
          f.brain.marked = Math.max(f.brain.marked, this.time + 2.5);
          f.marker = n.id;
        }
    for (const n of news.fell) {
      a?.codec();
      c.say(`${n.nick} caiu! Vá levantar.`, now, true, 5);
      // Ele termina com quem pegou antes de virar para os outros.
      if (!c.driving) continue;
      for (const f of this.hunters) {
        const p = f.root.position;
        if (Math.hypot(p.x - n.x, p.z - n.z) < 5) {
          f.wait = Math.max(f.wait, 3.4);
          this.rest(f);
        }
      }
    }
    for (const nick of news.rose) c.say(`${nick} está de pé.`, now);
  }
  /** O rack âmbar sobrecarregado deixa os Firewalls lentos para todos. */
  private overload(by = "") {
    this.hackUntil = this.time + 25;
    this.rack.show(this.floor, true, false, `RACK 0${this.floor + 1}`);
    this.audio?.strain();
    if (by) this.coop!.say(`${by} sobrecarregou o rack.`, this.clock);
  }

  /** Teclas que só valem em grupo. Verdadeiro se ninguém mais deve ouvir. */
  private crewKey(e: KeyboardEvent) {
    const c = this.coop!,
      key = command(e.code),
      { life } = c.word;
    if (e.code === callKey() && !e.ctrlKey && life !== "out") {
      e.preventDefault();
      if (c.call(this.clock, this.pos.x, this.pos.z)) {
        this.audio?.codec();
        for (const f of c.driving ? this.hunters : []) {
          const p = f.root.position;
          if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 24) continue;
          f.brain.marked = Math.max(f.brain.marked, this.time + 2.5);
          f.marker = c.me;
        }
      }
      return true;
    }
    if (life === "up") {
      // Levantar alguém passa na frente do resto que a tecla faz.
      if (key !== "KeyE" || !c.raise || this.ui.task) return false;
      this.keys.add(key);
      return true;
    }
    if (life === "out") {
      const step =
        Number(key === "KeyD" || e.code === "ArrowRight") -
        Number(key === "KeyA" || e.code === "ArrowLeft");
      if (step) c.scene(step);
    }
    // No chão sobram a lanterna, o som e a tela de saída.
    return !(
      e.code === "Tab" ||
      key === "KeyM" ||
      key === "F2" ||
      key === "F3" ||
      key === "Escape" ||
      key === "KeyP" ||
      (key === "KeyF" && life === "down")
    );
  }
  /** Levantar um amigo e o rack âmbar: as duas coisas que se segura para fazer. */
  private crewHands(dt: number, here: number, delta: number) {
    const c = this.coop!,
      still = delta < 0.0001,
      hold = this.keys.has("KeyE") && !this.ui.task && !this.ui.terminal;
    if (this.sprint) c.word.stats.metres += delta;
    this.ui.scan = -1;
    if (c.help(this.pos.x, this.pos.z, hold, still, dt)) {
      this.keys.delete("KeyE");
      this.audio?.collect();
    }
    if (c.raise) {
      this.ui.nearBadge = false;
      c.rack = -1;
      return;
    }
    if (here !== records[this.floor].id || c.word.work?.rack) {
      c.rack = -1;
      return;
    }
    c.rack = hold && still ? Math.max(0, c.rack) + dt / 2.2 : 0;
    if (c.rack < 1) return;
    c.rack = -1;
    c.word.work!.rack = true;
    this.room!.touch();
    this.overload();
    c.say("Rack sobrecarregado. Ele fica lento por 25 segundos.", this.clock);
  }
  /** Encostou num amigo: dá licença, sem atravessar parede nem sair da cabine. */
  private crewApart(dt: number) {
    const push = this.coop!.apart(this.pos, dt);
    if (push.x || push.z)
      jostle(this.pos, push, this.access.isOpen(this.time));
  }
  /**
   * O passo de quem não anda: na cabine que desce, no chão ou assistindo.
   * Verdadeiro se o passo comum não deve acontecer.
   */
  private crewStep(dt: number) {
    const c = this.coop!,
      u = this.ui;
    if (this.boardingAt) return true;
    if (c.word.life === "up") return false;
    this.walking = this.sprint = u.quiet = false;
    u.nearBadge = u.nearGate = u.nearKeypad = u.nearTask = false;
    u.taskNeeds = 0;
    c.raise = null;
    c.rack = -1;
    u.energy = 100;
    this.audio?.breathing(false, 0, dt);
    if (u.act === 2) {
      u.timer = Math.max(0, u.timer - dt);
      if (!u.timer) this.crewLate();
    }
    const change = c.pulse(this.clock, dt);
    if (change === "up") {
      this.audio?.collect();
      this.tired = false;
      return true;
    }
    if (c.word.life === "out") {
      const p = c.scene();
      if (p) {
        this.pos.x = p.x;
        this.pos.z = p.z;
        const turn = p.yaw - this.yaw;
        this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 12));
        this.pitch += (p.pitch - this.pitch) * (1 - Math.exp(-dt * 12));
        u.torch = p.torch;
      }
    } else this.pitch = T.MathUtils.clamp(this.pitch, -0.5, 1);
    this.chase(
      dt,
      index(this.pos.x, this.pos.z),
      -Math.sin(this.yaw),
      -Math.cos(this.yaw),
    );
    return true;
  }
  /** O susto acabou: em grupo ela fica no chão, esperando alguém. */
  private crewFell() {
    const c = this.coop!;
    c.land(performance.now() * 0.001);
    this.ui.status = "play";
    this.ui.flash = 1;
    this.ui.torch = true;
    this.capturedAt = 0;
    this.pressure = 0;
    this.last = performance.now();
    this.measureAfter = this.last + 1400;
    this.crewHigh = 0.5;
    this.audio?.resetRoomAudio();
    this.send();
  }
  /** O elevador do último andar foi embora sem quem estava fora dele. */
  private crewLate() {
    const c = this.coop!;
    if (c.word.inside || c.word.life === "out" || c.word.life === "dying") return;
    c.drop();
    c.say("O tempo acabou e você ficou para trás.", this.clock, true, 6);
  }

  private crewPreys(c: Coop, mine: boolean) {
    const me = this.self,
      { word } = c;
    me.id = c.me;
    me.running &&= !c.is("jade");
    me.fair = word.life === "up" && !word.inside && this.clock >= c.graceUntil;
    c.prey = "";
    if (mine) {
      c.takeWheel();
      return [me, ...c.preys()];
    }
    // O reforço que quem manda chamou entra aqui também.
    const wing = this.hunters[1],
      count = c.hearFoes(
        this.clock,
        this.hunters.map((f) => f.root.position),
      ),
      shot = count > 1 && wing.next < 0 && c.foe(1, this.clock, 0, wing.root.position);
    if (shot) {
      this.enterWing(index(shot.x, shot.z));
      wing.root.position.set(shot.x, 1.52, shot.z);
    } else if (count === 1 && wing.next >= 0) {
      wing.next = -1;
      wing.root.visible = false;
    }
    return [me];
  }
  /** De quem ele vai atrás: quem ele percebe mais perto, sem ficar trocando. */
  private pickPrey(f: GameScene["hunters"][number], preys: readonly Prey[]) {
    const p = f.root.position,
      t = this.time;
    let best = this.nobody,
      score = Infinity;
    for (const q of preys) {
      if (!q.fair) continue;
      const ex = p.x - q.x,
        ez = p.z - q.z,
        range = Math.hypot(ex, ez),
        facing =
          -(ex * Math.sin(f.root.rotation.y) + ez * Math.cos(f.root.rotation.y)) /
          Math.max(0.01, range),
        { heard, seen } = detect(
          this.floor,
          range,
          facing,
          range < 36 && this.visible(ex, ez, 0.08, q),
          q.torch,
          q.walking,
          q.running,
          q.quiet,
          !!this.ui.act,
        ),
        marked = f.brain.marked > t && f.marker === q.id,
        caught = heard || seen || marked,
        cost =
          range +
          (caught ? 0 : 100) -
          (marked ? 6 : 0) -
          (q.id === f.prey ? (caught ? 4 : 60) : 0);
      if (cost < score) {
        score = cost;
        best = q;
      }
    }
    f.prey = best.id;
    if (f === this.hunters[0] && this.coop && (f.tracking || f.trail >= 0))
      this.coop.prey = best.id === "-" ? "" : best.id;
    return best;
  }
  /** O Firewall como quem manda nele o vê: só anda por onde contaram. */
  private mirror(f: GameScene["hunters"][number], i: number, dt: number) {
    const c = this.coop!,
      p = f.root.position,
      t = this.time,
      k = this.floor,
      b = f.brain,
      now = c.foe(i, this.clock, dt, p);
    if (!now) {
      f.wait = 0.1;
      f.tracking = false;
      return 0;
    }
    const { shot } = now;
    f.wait = shot.stunned ? 0.1 : 0;
    if (!shot.stunned) this.ui.stunned = false;
    f.state.omen = T.MathUtils.clamp(
      f.state.omen + dt * (shot.omen ? 0.75 : -1.3),
      0,
      1,
    );
    if (shot.dashing && f.burst <= t && (k === 1 || k === 6))
      this.audio?.warning();
    f.burst = shot.dashing ? t + 0.15 : 0;
    if (shot.ring && !i && Math.abs(t - shot.ring.age - b.ping) > 1.5) {
      b.ping = t - shot.ring.age;
      b.nextPing = b.ping + (RING[k as 2 | 6] ?? 11);
      b.px = shot.ring.x;
      b.pz = shot.ring.z;
      b.hit = false;
      this.audio?.warning();
    }
    if (!i && !shot.stunned) {
      if (k === 2 || k === 6) {
        this.wavefront(f);
        this.ui.marked = b.marked > t && f.marker === this.self.id;
      }
      this.bait(p);
    }
    f.tracking = shot.tracking;
    f.prey = shot.prey;
    if (!i) c.prey = shot.prey;
    if (shot.tracking) this.chased(shot.prey === c.me);
    else if (shot.prey === c.me && this.ui.trace === "hidden")
      this.ui.trace = "search";
    const moved = Math.hypot(now.x - p.x, now.z - p.z),
      step = moved < 2 ? moved : 0;
    p.x = now.x;
    p.z = now.z;
    f.heading = now.yaw;
    f.next = Math.max(0, index(p.x, p.z));
    f.cut = f.trail = -1;
    f.corner.on = false;
    if (b.mood !== "patrol") this.rest(f);
    f.state.travel += step;
    return step;
  }

  /** Altura do olho: em pé, agachada, no chão ou nos olhos de um amigo. */
  private crewEye(t: number) {
    const { life } = this.coop!.word,
      floored = life === "down" || life === "dying",
      want = floored ? 0.42 : this.coop!.eyes * (this.ui.quiet ? CROUCH : 1),
      k = 1 - Math.exp(-T.MathUtils.clamp(t - this.crewDrawn, 0, 0.1) * 7);
    this.crewDrawn = t;
    this.crewHigh += (want - this.crewHigh) * k;
    this.crewTilt += ((floored ? 0.42 : 0) - this.crewTilt) * k;
    return this.crewHigh;
  }
  private crewSight = {
    x: 0,
    z: 0,
    yaw: 0,
    seen: (dx: number, dz: number, r: number) =>
      this.crewParade > 0 || this.visible(dx, dz, r),
  };
  private crewStamp = 0;
  private drawCrew(t: number, power: number, cut: boolean) {
    const c = this.coop!,
      now = performance.now() * 0.001,
      dt = T.MathUtils.clamp(now - this.crewStamp, 0, 0.1);
    this.crewStamp = now;
    this.crewSight.x = this.pos.x;
    this.crewSight.z = this.pos.z;
    this.crewSight.yaw = this.yaw;
    c.mates.follow(this.light);
    const { crewParade } = this;
    c.mates.update(
      crewParade ? c.mates.parade(this.crewSight, crewParade) : c.poses(),
      t,
      dt,
      this.crewSight,
      this.view,
      cut ? 0 : Math.min(1, power),
      c.word.life === "out" ? c.watch : "",
      (p, d) => {
        const x = p.x - this.pos.x,
          z = p.z - this.pos.z;
        this.audio?.mateStep(
          p.quiet ? "sneak" : p.running ? "run" : "walk",
          d,
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) / Math.max(0.5, d),
          !this.visible(x, z, 0.05),
        );
      },
    );
  }
  private signAt = new T.Vector3();
  /**
   * Onde desenhar as placas de quem caiu ou chamou: de 0 a 1 na tela. Fora do
   * quadro elas ficam na borda, do lado certo.
   */
  crewSigns = () => {
    const c = this.coop;
    if (!c || this.ui.status !== "play") return [];
    return c.signposts(this.clock, this.pos).map((s: Signpost) => {
      const p = this.signAt.set(s.x, s.kind === "down" ? 0.9 : 1.9, s.z),
        far = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
      p.applyMatrix4(this.view.matrixWorldInverse);
      const behind = p.z > -0.05;
      p.applyMatrix4(this.view.projectionMatrix);
      let x = behind ? -p.x : p.x,
        y = behind ? -p.y : p.y;
      const out = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.86;
      if (out) {
        const k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.86, 0.001);
        x /= k;
        y /= k;
      }
      return {
        id: s.id,
        kind: s.kind,
        nick: s.nick,
        color: s.color,
        left: s.left,
        far: Math.round(far),
        x: (x + 1) / 2,
        y: (1 - y) / 2,
        out,
      };
    });
  };

  // ── Perseguição ──────────────────────────────────────────────────────────
  private self: Prey = {
    id: "",
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    torch: true,
    quiet: false,
    running: false,
    walking: false,
    here: -1,
    vx: 0,
    vz: 0,
    fair: true,
  };
  /** Ninguém ao alcance dele: todos caídos ou na cabine. */
  private nobody: Prey = { ...this.self, id: "-", x: 1e4, fair: false };
  /** Quem o anel de agora já tocou. */
  private ringed = new Set<string>();
  /** Alguém com a luz no rosto dele? */
  private blinds(q: Prey, p: T.Vector3) {
    const ex = p.x - q.x,
      ez = p.z - q.z,
      range = Math.hypot(ex, ez);
    return (
      q.torch &&
      range < 10 &&
      Math.abs(q.pitch - Math.atan2(-0.14, range)) < 0.2 &&
      -ex * Math.sin(q.yaw) - ez * Math.cos(q.yaw) > range * 0.986 &&
      this.visible(ex, ez, 0.1, q)
    );
  }
  /** Ele está caçando alguém: eu ou um amigo. */
  private chased(mine: boolean) {
    const { ui } = this;
    if (mine) ui.trace = "detected";
    else if (ui.trace !== "detected") ui.trace = "mate";
  }
  private ringSize(b: GameScene["hunters"][number]["brain"], t: number) {
    return (t - b.ping) * (this.floor === 2 ? 8 : 12);
  }
  /** O anel no chão, e se ele me pegou andando. */
  private wavefront(f: GameScene["hunters"][number]) {
    const k = this.floor,
      t = this.time,
      b = f.brain,
      r = this.ringSize(b, t);
    if (!(b.ping > 0 && r < (k === 2 ? 21 : 16))) return;
    this.wave.visible = true;
    this.wave.material.color.setHex(k === 2 ? 0xc567ff : 0xffcf59);
    this.wave.position.set(b.px, 0.06, b.pz);
    this.wave.scale.setScalar(r);
    const radius = Math.hypot(this.pos.x - b.px, this.pos.z - b.pz);
    this.ui.pulse = radius < 22 && !b.hit && this.self.fair;
    if (!b.hit && r >= radius) {
      b.hit = true;
      if (this.walking) {
        b.marked = t + 2;
        f.marker = this.self.id;
      }
    }
  }
  /** O Mímico pendura um crachá sem rosto onde eu estou olhando. */
  private bait(p: T.Vector3) {
    const k = this.floor,
      t = this.time;
    if (
      k !== 3 ||
      Math.hypot(p.x - this.pos.x, p.z - this.pos.z) >= 18 ||
      t < this.nextBait ||
      this.ui.objective !== "memory"
    )
      return false;
    // Crachá falso, só no desenho. Nunca entra na coleta ou na rota.
    let best = 0;
    this.decoy = -1;
    for (const id of cells) {
      if (
        this.remaining.has(id) ||
        id === center ||
        id === this.clueId ||
        id === records[k].id
      )
        continue;
      const x = at(id).x - this.pos.x,
        z = at(id).z - this.pos.z;
      const d = Math.hypot(x, z);
      if (d < 6 || d > 16) continue;
      const score =
        -(x * Math.sin(this.yaw) + z * Math.cos(this.yaw)) / d;
      if (score > best && this.visible(x, z, 0.55)) {
        best = score;
        this.decoy = id;
      }
    }
    if (this.decoy >= 0) {
      const q = at(this.decoy);
      this.badges.dangleBait(
        q.x,
        q.z,
        Math.atan2(this.pos.x - q.x, this.pos.z - q.z),
      );
    } else this.badges.dropBait();
    this.audio?.decoy();
    this.nextBait = t + 9;
    return true;
  }
  /** O quanto ele anda, conforme o que quer agora. */
  private pace(f: GameScene["hunters"][number], prey: Prey, range: number) {
    const { act } = this.ui,
      { patrol } = senses[this.floor],
      chase = levels[this.floor].speed * (act ? 1.04 : 0.92),
      { mood, plan, lost, since } = f.brain;
    // Caçada comprida esquenta o motor: ele perde força, e dá para abrir distância.
    if (mood === "hunt")
      return (
        chase *
        (1 - 0.24 * T.MathUtils.smoothstep(this.time - since, 7 + this.floor, 13 + this.floor))
      );
    // De mansinho; se ela anda, no passo dela, um pouco mais depressa.
    if (mood === "stalk") return prey.walking ? 5 : patrol * 0.8;
    // Até onde viu a presa sumir ele ainda corre; depois vasculha andando.
    if (mood === "search")
      return plan[0] === lost.cell ? chase * 0.94 : patrol * 1.4;
    if (mood === "check") return patrol * 1.32;
    // Longe de todos a ronda aperta o passo: ninguém ouve, e ele não some.
    return patrol * (act ? 1.15 : 1) * (prey.fair && range > 27 ? 1.55 : 1);
  }
  /**
   * O que ele sabe e o que quer fazer. Verdadeiro na caçada aberta; espreitar,
   * encarar, conferir um barulho e vasculhar ainda não são caçada.
   */
  private think(
    f: GameScene["hunters"][number],
    prey: Prey,
    now: { heard: boolean; seen: boolean; clear: boolean; range: number },
    dt: number,
  ) {
    const b = f.brain,
      t = this.time,
      k = this.floor,
      { act } = this.ui,
      p = f.root.position,
      { heard, seen, clear, range } = now,
      marked = b.marked > t,
      // Ouvir através da parede leva até ela, mas só colado entrega o lugar.
      beside = heard && (clear || range < (prey.running ? 6.5 : 3.4));
    b.heat = Math.max(0, b.heat + dt * (b.mood === "hunt" ? 1 : -0.45));
    if (f.wait > 0) return false;
    if (!prey.fair) {
      if (b.mood === "hunt" || b.mood === "stalk") this.lose(f, prey);
      return false;
    }
    const ex = p.x - prey.x,
      ez = p.z - prey.z,
      // Quem joga está olhando para ele, e a luz dela bate nele?
      faced =
        clear &&
        -ex * Math.sin(prey.yaw) - ez * Math.cos(prey.yaw) > range * 0.62,
      flat = Math.cos(prey.pitch),
      lit =
        prey.torch &&
        clear &&
        hit(
          { x: prey.x, y: 1.4, z: prey.z },
          {
            x: -Math.sin(prey.yaw) * flat,
            y: Math.sin(prey.pitch),
            z: -Math.cos(prey.yaw) * flat,
          },
          { x: p.x, y: 1.3, z: p.z },
        ) > 0.25;
    if (b.mood === "stalk") {
      if (seen || (clear && range < 14)) {
        b.contact = t;
        b.lost.cell = prey.here;
        b.lost.vx = prey.vx;
        b.lost.vz = prey.vz;
      }
      b.stare = faced ? b.stare + dt * (lit ? 1.25 : 0.62) : Math.max(0, b.stare - dt);
      // Descoberto, ele para e encara. Um instante depois, corre.
      if (faced) b.pause = Math.max(b.pause, t + 0.12);
      if (prey === this.self) {
        // Nada mais assusta enquanto ele espreita: o medo é um só.
        this.nextHorror = Math.max(this.nextHorror, t + 5);
        // A luz achou os olhos dele: o prédio cala até ele correr.
        if (faced && lit && !b.met) {
          b.met = true;
          this.audio?.silence(1.4);
        }
      }
      if (
        marked ||
        b.stare > 1 ||
        (range < 5.4 && clear) ||
        (heard && prey.running) ||
        t - b.since > 13
      )
        return this.strike(f, prey);
      if (t - b.contact > 1.6) this.lose(f, prey);
      return false;
    }
    if (b.mood === "hunt") {
      // Correu demais: o motor engasga, ele para, e quem fugiu até aqui escapou.
      if (act < 2 && range > 4 && t - b.since > 19 + 2 * k) {
        this.rest(f);
        b.heat = 4;
        b.contact = t + 10;
        b.dull = t + 5;
        b.pause = t + 1.8;
        return false;
      }
      if (seen || marked || beside) b.grip = t + 0.8 + 0.12 * k;
      else if (t >= b.grip) {
        this.lose(f, prey);
        return false;
      }
      return this.strike(f, prey);
    }
    if (t < b.dull && range > 4) return false;
    if (seen || marked || beside) {
      const calm = b.mood === "patrol" || b.mood === "check";
      if (seen && calm && !marked && act < 2 && range > 7 && t >= b.stalkAt) {
        b.mood = "stalk";
        b.since = b.contact = t;
        b.stare = 0;
        b.met = false;
        b.plan = [];
        return false;
      }
      return this.strike(f, prey);
    }
    // O outro o encontrou: o reforço fecha a saída.
    const lead = this.hunters[0];
    if (f !== lead && lead.tracking && k > 1 && b.mood === "patrol") {
      this.sendTo(f, cutoff(f.next, prey.here, prey.vx, prey.vz, 5));
      return false;
    }
    const { run, walk } = senses[k],
      noisy =
        prey.walking &&
        !prey.quiet &&
        range < (prey.running ? run * HINT.run : walk * HINT.walk),
      rate =
        (heard ? 2.4 : noisy ? (prey.running ? 1.1 : 0.55) : 0) +
        (lit ? 1.3 : this.glimpses(f, prey) ? 0.8 : 0);
    b.doubt = T.MathUtils.clamp(b.doubt + dt * (rate || -0.22), 0, 1);
    if (b.doubt >= 1 && b.mood !== "search") {
      b.doubt = 0;
      b.contact = t;
      this.sendTo(f, rumor(prey.here, heard || lit ? 0 : prey.running ? 1 : 2, Math.random));
    } else if (b.doubt >= 1 && b.plan[0] !== prey.here) {
      // No meio da busca, o barulho novo passa na frente do resto.
      b.doubt = 0;
      b.plan.unshift(rumor(prey.here, 1, Math.random));
      b.pause = 0;
    }
    return false;
  }
  /** A mancha da lanterna numa parede que ele enxerga: alguém está ali. */
  private glimpses(f: GameScene["hunters"][number], prey: Prey) {
    if (!prey.torch) return false;
    const p = f.root.position,
      sx = -Math.sin(prey.yaw),
      sz = -Math.cos(prey.yaw);
    let reach = 1;
    while (
      reach < 16 &&
      open(index(prey.x + sx * (reach + 1), prey.z + sz * (reach + 1)))
    )
      reach++;
    const x = prey.x + sx * reach,
      z = prey.z + sz * reach,
      d = Math.hypot(x - p.x, z - p.z);
    return (
      d < HINT.beam &&
      ((x - p.x) * Math.sin(f.root.rotation.y) +
        (z - p.z) * Math.cos(f.root.rotation.y)) >
        d * 0.4 &&
      this.visible(x - p.x, z - p.z, 0.1, p)
    );
  }
  /** Caçada aberta: esquece o resto e guarda por onde a presa vai. */
  private strike(f: GameScene["hunters"][number], prey: Prey) {
    const b = f.brain,
      t = this.time;
    if (b.mood !== "hunt") {
      // Perto demais, ele ruge parado antes de correr: é a chance de reagir.
      const p = f.root.position,
        near = Math.hypot(p.x - prey.x, p.z - prey.z) < 9;
      b.pause = near && b.mood !== "search" ? t + 0.75 - 0.04 * this.floor : 0;
      b.mood = "hunt";
      b.since = t;
      b.grip = t + 1.4;
      b.plan = [];
      b.doubt = 0;
      b.goal = f.cut = -1;
      b.feinted = false;
    }
    b.contact = t;
    b.stalkAt = t + 26;
    b.lost.cell = prey.here;
    b.lost.vx = prey.vx;
    b.lost.vz = prey.vz;
    return true;
  }
  /** Perdeu de vista: vai até onde ela sumiu e segue a fuga provável. */
  private lose(f: GameScene["hunters"][number], prey: Prey) {
    const b = f.brain,
      { cell: last, vx, vz } = b.lost;
    b.pause = b.stare = 0;
    b.goal = f.cut = -1;
    if (!prey.fair || last < 0) return this.rest(f);
    // Medo sem pausa cansa: depois de muita caçada ele se recolhe, e a ronda
    // passa longe por um tempo. No alarme não há trégua.
    if (b.heat > 20 && this.ui.act < 2) {
      b.heat = 6;
      this.rest(f);
      b.contact = this.time + 12;
      return;
    }
    b.mood = "search";
    b.until = this.time + 6 * senses[this.floor].search;
    b.plan = searchPlan(last, vx, vz, this.floor, Math.random);
    if (f.next !== last) b.plan.unshift(last);
  }
  /** De volta à ronda, como se nada tivesse acontecido. */
  private rest(f: GameScene["hunters"][number]) {
    const b = f.brain;
    b.mood = "patrol";
    b.plan = [];
    b.pause = b.doubt = b.stare = 0;
    b.goal = -1;
  }
  /** Alguma coisa ali: ele vai ver o que é. */
  private sendTo(f: GameScene["hunters"][number], id: number) {
    const b = f.brain;
    if (b.mood === "hunt" || b.mood === "stalk") return;
    b.mood = "check";
    b.plan = [id];
    b.pause = 0;
    f.cut = -1;
  }
  /** Um estalo que não entrega o lugar: quem está perto vem conferir. */
  private rattle(x: number, z: number, reach: number) {
    if (this.coop && !this.coop.driving) return;
    for (const f of this.hunters) {
      const p = f.root.position;
      if (f.next >= 0 && f.wait <= 0 && Math.hypot(p.x - x, p.z - z) < reach)
        this.sendTo(f, index(x, z));
    }
  }
  /** Na caçada: direto nela, ou cortando o caminho dela. */
  private pursue(
    f: GameScene["hunters"][number],
    prey: Prey,
    gap: number,
    regroup: boolean,
  ) {
    const k = this.floor,
      flank = f !== this.hunters[0],
      { here, vx, vz } = prey;
    // O reforço afrouxa de tempos em tempos: sempre sobra uma saída.
    if (flank && regroup) return beat(f.next, here, "away", [], Math.random);
    // O Sentinel só segue o rastro; dali em diante eles pensam na esquina.
    if (gap > 2 && prey.walking && (k > 0 || flank))
      return cutoff(f.next, here, vx, vz, flank ? 5 : 2 + Math.ceil(k / 2));
    return here;
  }
  /** Fora da caçada: a próxima casa a olhar, ou o próximo ponto da ronda. */
  private errand(
    f: GameScene["hunters"][number],
    prey: Prey,
    early: boolean,
  ) {
    const b = f.brain,
      t = this.time,
      k = this.floor,
      done = f.next === (b.plan.length ? b.plan[0] : b.goal);
    // Chega até o meio da casa, escuta, e só então decide.
    if (done && early) return f.next;
    if (done && !b.pause) {
      const calm = b.mood === "patrol";
      b.turns = Math.floor(Math.random() * 4);
      b.pause =
        t + (calm ? 0.7 + 1.1 * Math.random() : 1 + 0.9 * Math.random());
      return f.next;
    }
    if (done && t < b.pause) return f.next;
    b.pause = 0;
    if (b.plan.length) {
      if (done) b.plan.shift();
      if (b.mood === "search" && t > b.until) b.plan = [];
      if (b.plan.length) return b.plan[0];
      // Nada aqui. Às vezes ele só finge que foi embora.
      if (
        b.mood === "search" &&
        !b.feinted &&
        k > 0 &&
        Math.random() < 0.28 + 0.06 * k
      ) {
        b.feinted = true;
        b.plan = feint(b.lost.cell, f.next, Math.random);
        b.until = t + 24;
        if (b.plan.length) return b.plan[0];
      }
      if (b.mood === "search") b.contact = t;
      this.rest(f);
    }
    b.mood = "patrol";
    if (b.goal < 0 || done) {
      if (b.goal >= 0) {
        b.recent.push(b.goal);
        if (b.recent.length > 4) b.recent.shift();
      }
      const want = pull(t - b.contact, k, !!this.ui.act);
      b.goal = beat(
        f.next,
        prey.fair ? prey.here : -1,
        want,
        b.recent,
        Math.random,
      );
    }
    return b.goal;
  }
  /** Parado, o corpo vira devagar para cada saída; descoberto, encara. */
  private lookAround(
    f: GameScene["hunters"][number],
    prey: Prey,
    dt: number,
  ) {
    const b = f.brain,
      p = f.root.position,
      left = b.pause - this.time,
      facing = b.mood === "stalk" || b.mood === "hunt",
      want =
        facing
          ? Math.atan2(prey.x - p.x, prey.z - p.z)
          : glance(f.next, b.turns + Number(left < 0.8)),
      off = want - f.root.rotation.y,
      turn = Math.atan2(Math.sin(off), Math.cos(off)),
      most = dt * (facing ? 5 : 3.1);
    f.root.rotation.y += T.MathUtils.clamp(turn, -most, most);
  }
  /**
   * Um passo da caça a `prey`. Devolve quanto ele andou, ou -1 se pegou quem
   * joga aqui. Sozinho, a presa é sempre a mesma.
   */
  private hunt(
    f: GameScene["hunters"][number],
    regroup: boolean,
    dt: number,
    prey: Prey,
    preys?: readonly Prey[],
  ) {
    const p = f.root.position,
      me = this.self,
      act = this.ui.act,
      k = this.floor,
      lead = this.hunters[0],
      flank = f !== lead,
      t = this.time,
      silent = k === 6 && t % 15 < 5,
      { here } = prey;
    f.wait -= dt;
    const ex = p.x - prey.x,
      ez = p.z - prey.z,
      range = Math.hypot(ex, ez);
    if (
      k === 4 &&
      this.time >= f.recharge &&
      (preys ? preys.some((q) => this.blinds(q, p)) : this.blinds(prey, p))
    ) {
      f.wait = Math.max(f.wait, 2.3);
      f.recharge = this.time + 6.5;
      this.audio?.click();
    }
    if (f.wait <= 0) this.ui.stunned = false;
    const stealth = !prey.torch;
    const b = f.brain,
      clear = range < 36 && this.visible(ex, ez, 0.08, prey);
    if (me.fair && prey === me && range < captureRadius && f.wait <= 0 && clear)
      return -1;
    const facing =
      -(ex * Math.sin(f.root.rotation.y) + ez * Math.cos(f.root.rotation.y)) /
      Math.max(0.01, range);
    const { heard, seen } = detect(
      k,
      range,
      facing,
      clear,
      !stealth,
      prey.walking,
      prey.running,
      prey.quiet,
      !!act,
    );
    // Antes do pulso o corpo avisa: o peito do Warden se abre, a auréola do
    // Arconte dispara. Depois assenta.
    const warns =
      (k === 2 || k === 6) && !flank && f.wait <= 0 && b.nextPing - t < 1.4;
    f.state.omen = T.MathUtils.clamp(
      f.state.omen + dt * (warns ? 0.75 : -1.3),
      0,
      1,
    );
    if (!flank && f.wait <= 0) {
      if (k === 2 || k === 6) {
        if (t >= b.nextPing) {
          b.px = p.x;
          b.pz = p.z;
          b.hit = false;
          b.ping = t;
          b.nextPing = t + RING[k as 2 | 6];
          this.audio?.warning();
          this.ringed.clear();
        }
        this.wavefront(f);
        // Cada amigo é tocado pelo anel na hora dele, onde ele está.
        if (preys)
          for (const q of preys) {
            if (q === me || !q.fair || this.ringed.has(q.id)) continue;
            const r = Math.hypot(q.x - b.px, q.z - b.pz);
            if (!(b.ping > 0 && this.ringSize(b, t) >= r)) continue;
            this.ringed.add(q.id);
            if (!q.walking || t - b.ping > 3) continue;
            b.marked = t + 2;
            f.marker = q.id;
          }
        this.ui.marked = b.marked > t && f.marker === me.id;
      }
      if (this.bait(p) && !clear) f.wait = 1.3;
    }
    const tracking = this.think(f, prey, { heard, seen, clear, range }, dt);
    f.tracking = tracking;
    if (tracking) {
      if (
        (k === 1 || (k === 6 && !silent && t % 15 >= 7)) &&
        ((prey.running && heard) || (!stealth && seen)) &&
        t > b.dashReady &&
        range > 3
      ) {
        this.audio?.warning();
        b.dashAt = t + 0.32;
        b.dashReady = t + (act ? 5.4 : 7.1);
      }
      f.trail = here;
      this.chased(prey === me);
    } else {
      f.burst = 0;
      f.trail = b.plan[0] ?? -1;
      if (f.trail >= 0 && prey === me && this.ui.trace === "hidden")
        this.ui.trace = "search";
    }
    // Perto da Kai, siga a posição dela em vez do centro da próxima célula.
    const current = index(p.x, p.z);
    const gapCells = Math.abs(current - here);
    const contact =
      tracking &&
      clear &&
      (current === here ||
        (range < 2.2 && (gapCells === 1 || gapCells === N)));
    if (contact) f.next = here;
    let q = contact ? prey : at(f.next),
      dx = q.x - p.x,
      dz = q.z - p.z,
      d = Math.hypot(dx, dz);
    let moved = 0;
    // Decide o próximo trecho 1,7 m antes do centro da célula (uma vez por
    // célula): ele entra na curva em arco em vez de ir até o meio e girar.
    const early = !contact && d >= 0.035 && d < 1.7 && f.cut !== f.next;
    if ((d < 0.035 || early) && !contact) {
      if (!early) {
        p.x = q.x;
        p.z = q.z;
      }
      f.cut = f.next;
      const fromX = q.x,
        fromZ = q.z,
        fromCell = f.next;

      const gap = tracking ? distance(f.next, here) : 0;
      const goal = tracking
        ? this.pursue(f, prey, gap, regroup)
        : b.mood === "stalk"
          ? here
          : this.errand(f, prey, early);
      // O reforço tenta cortar a próxima curva sem repetir a rota do líder.
      if (goal !== f.next) {
        const ahead = flank ? nextStep(f.next, goal, lead.next) : -1;
        const step = ahead >= 0 ? ahead : nextStep(f.next, goal);
        if (step >= 0) f.next = step;
      }
      if (f.next !== fromCell) {
        f.corner.x = fromX;
        f.corner.z = fromZ;
        f.corner.on = true;
      }
      if (early) {
        q = at(f.next);
        dx = q.x - p.x;
        dz = q.z - p.z;
        d = Math.hypot(dx, dz);
      }
    }
    // Parado para escutar, ou encarando quem o encara.
    const still = t < b.pause;
    if (still && f.wait <= 0) this.lookAround(f, prey, dt);
    if ((d >= 0.035 || contact) && d > 0 && f.wait <= 0 && !still) {
      const pulse =
        f.burst > this.time
          ? Math.sin((Math.PI * (f.burst - this.time)) / 0.85)
          : 0;
      // Perseguição mais rápida que a caminhada (4,65), porém abaixo do
      // sprint (7,9): correr resolve a distância, mas gasta fôlego e obriga
      // a dosar as arrancadas em vez de disparar para sempre.
      const speed =
        this.pace(f, prey, range) +
        (b.dashAt > 0 && t >= b.dashAt && t - b.dashAt < 1.5 ? 2.5 : 0) +
        pulse * (k === 5 ? 2.9 : 1.45) +
        (tracking && k === 2 && prey.running ? 1.18 : 0);
      const pace =
        (this.ui.hack > 0 ? 0.62 : 1) *
        (stealth && tracking && range > 5 ? 0.92 : 1) *
        (flank ? 0.665 + 0.019 * k : 1);
      // Dá espaço ao líder se os dois entrarem na mesma fila.
      const gapX = lead.root.position.x - p.x,
        gapZ = lead.root.position.z - p.z;
      const following =
        flank &&
        gapX * gapX + gapZ * gapZ < 6.25 &&
        gapX * dx + gapZ * dz > 0 &&
        lead.wait <= 0 &&
        lead.next === f.next;
      const stride = Math.min(d, dt * speed * pace * (following ? 0.4 : 1));
      // Direção de marcha com giro limitado: faz arco nas curvas. Perto do
      // alvo ou colado na Kai, vai direto; meia-volta (beco) vira na hora.
      let hx = dx / d,
        hz = dz / d;
      if (contact) f.corner.on = false;
      if (!contact && d > 0.6) {
        // Persegue um ponto 2,4 m à frente ao longo do trecho atual (do
        // centro da última decisão até o alvo): curva em arco largo.
        let tx = q.x,
          tz = q.z;
        if (f.corner.on) {
          const cx = f.corner.x,
            cz = f.corner.z,
            len = Math.hypot(q.x - cx, q.z - cz) || 1;
          const ux = (q.x - cx) / len,
            uz = (q.z - cz) / len,
            wx = cx - p.x,
            wz = cz - p.z;
          const wu = wx * ux + wz * uz,
            disc = wu * wu - (wx * wx + wz * wz) + 2.4 * 2.4;
          const along = Math.min(
            len,
            disc > 0 ? -wu + Math.sqrt(disc) : Math.max(0, -wu),
          );
          tx = cx + ux * along;
          tz = cz + uz * along;
        }
        const want = Math.atan2(tx - p.x, tz - p.z),
          diff = Math.atan2(
            Math.sin(want - f.heading),
            Math.cos(want - f.heading),
          );
        const limit = dt * (3 + speed * 0.6);
        f.heading =
          Math.abs(diff) > 2.4
            ? want
            : f.heading + Math.max(-limit, Math.min(limit, diff));
        hx = Math.sin(f.heading);
        hz = Math.cos(f.heading);
      } else f.heading = Math.atan2(hx, hz);
      moved = stride;
      f.state.travel += moved;
      p.x += hx * stride;
      p.z += hz * stride;
    }
    if (!moved) f.heading = f.root.rotation.y;
    return moved;
  }
  private chase(dt: number, here: number, vx: number, vz: number) {
    let blocked = false;
    let closest = Infinity,
      pan = 0;
    // Som da marreta arrastando (só quem carrega uma).
    let dragLevel = 0,
      dragDistance = 99,
      dragPan = 0,
      dragBlocked = false;
    const act = this.ui.act,
      k = this.floor,
      lead = this.hunters[0];
    const t = this.time,
      silent = k === 6 && t % 15 < 5;
    const c = this.coop,
      me = Object.assign(this.self, {
        x: this.pos.x,
        z: this.pos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        torch: this.ui.torch,
        quiet: this.ui.quiet,
        running: this.sprint,
        walking: this.walking,
        here,
        vx,
        vz,
      }),
      mine = !c || c.driving,
      preys = c && this.crewPreys(c, mine);
    this.ui.pulse = this.ui.marked = this.ui.scramble = false;
    this.wave.visible = false;
    this.ui.trace = "hidden";
    this.ui.stunned = true;
    for (const f of this.hunters) {
      if (f.next < 0) continue;
      const flank = f !== lead,
        p = f.root.position;
      const regroup =
        flank && (this.time - this.reinforcementAt) % 15 > 7 + k * 0.56;
      const prey = preys ? this.pickPrey(f, preys) : me,
        wasTracking = f.tracking,
        moved = mine
          ? this.hunt(f, regroup, dt, prey, preys)
          : this.mirror(f, +flank, dt);
      if (moved < 0) return this.capture();
      const { tracking } = f,
        stealth = !prey.torch;
      if (
        tracking &&
        !wasTracking &&
        (this.ui.trace as HUD["trace"]) === "detected" &&
        t - this.flaredAt > 14 &&
        Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 22
      ) {
        this.flaredAt = t;
        this.strips = this.reduceMotion ? 0.3 : 1;
      }
      const x = p.x - this.pos.x,
        z = p.z - this.pos.z,
        dist = Math.hypot(x, z);
      if (k === 5 && dist < 6) this.ui.scramble = true;
      if (
        me.fair &&
        dist < captureRadius &&
        f.wait <= 0 &&
        this.visible(x, z, 0.1)
      )
        return this.capture();
      const occluded = !this.visible(x, z, 0.04);
      // O ferro corre mais quando o corpo se joga na perna da frente.
      const scrape =
        (f.state.scrape ?? 0) *
        (f.gait
          ? 0.72 + 0.28 * Math.cos(4 * Math.PI * (f.gait.phase - 0.2))
          : 1);
      if (scrape > 0 && dist < dragDistance) {
        dragLevel = scrape * (f.brain.mood === "stalk" ? 0.3 : 1);
        dragDistance = dist;
        dragBlocked = occluded;
        dragPan =
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist);
      }
      // Voz: ruge ao descobrir a Kai, rosna na caça e grunhe patrulhando.
      const slot = f === lead ? 0 : 1,
        creeping = f.brain.mood === "stalk";
      if (!silent && !creeping && f.wait <= 0 && this.audio) {
        const side =
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist);
        let said = 0,
          power = 0;
        if (tracking && !wasTracking && t >= f.roarAt) {
          said = this.audio.monster(slot, k, "roar", dist, side, occluded);
          power = 1;
          f.roarAt = t + 12;
          f.voiceAt = nextVoiceAt(t, said, true, Math.random());
        } else if (t >= f.voiceAt) {
          said = this.audio.monster(
            slot,
            k,
            tracking ? "growl" : "grunt",
            dist,
            side,
            occluded,
          );
          power = tracking ? 0.8 : 0.5;
          f.voiceAt = nextVoiceAt(t, said, tracking, Math.random());
        }
        if (said > 0) {
          f.voiceFrom = t;
          f.voiceTo = t + said;
          f.voicePower = power;
        } else if (t < f.voiceTo)
          // A fala em andamento acompanha o Firewall (lado, distância, parede).
          this.audio.follow(slot, dist, side, occluded);
      } else if (t < f.voiceTo) {
        // Silêncio do Arconte ou Firewall parado: a fala some na hora.
        this.audio?.hush(slot);
        f.voiceTo = t;
      }
      // Envelope da boca: abre rápido, segura enquanto o som toca e fecha.
      f.state.voice =
        t < f.voiceTo && f.wait <= 0
          ? f.voicePower *
            Math.min(1, (t - f.voiceFrom) / 0.12, (f.voiceTo - t) / 0.3)
          : 0;
      if (f.wait <= 0 && dist < closest) {
        blocked = occluded;
        // De mansinho, o coração dela demora mais para avisar.
        closest = creeping ? Math.min(14, dist * 1.7) : dist;
        pan =
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist);
      }
      const moving = moved > 0;
      const blend = 1 - Math.exp(-dt * 14);
      const drive = moving ? Math.min(1, moved / (dt * 4)) : 0;
      f.state.drive +=
        (drive - f.state.drive) * (1 - Math.exp(-dt * (moving ? 10 : 8)));
      // Do Firewall até a presa dele: sozinho, é a mesma conta de cima.
      const gap =
        prey === me ? dist : Math.hypot(p.x - prey.x, p.z - prey.z);
      const heading =
        mine && k === 4 && moving && !tracking
          ? f.heading + Math.sin(t * 5.2) * 0.81
          : mine && tracking && (!moving || gap <= 2.6)
            ? Math.atan2(prey.x - p.x, prey.z - p.z)
            : moving
              ? f.heading
              : f.root.rotation.y;
      const delta = heading - f.root.rotation.y;
      const yaw = Math.atan2(Math.sin(delta), Math.cos(delta));
      f.root.rotation.y += yaw * blend;
      this.footfalls(
        f,
        dt,
        creeping ? dist * 1.9 : dist,
        (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist),
        occluded,
      );

      if (
        mine &&
        k !== 1 &&
        k !== 6 &&
        !!act &&
        tracking &&
        !regroup &&
        gap < (stealth ? 8.5 : 13) &&
        gap > 6 &&
        f.wait <= 0 &&
        this.time > this.surgeAt &&
        !(prey === me
          ? occluded
          : !this.visible(p.x - prey.x, p.z - prey.z, 0.04, prey))
      ) {
        f.burst = this.time + 0.85;
        this.surgeAt = this.time + 4.15 - Math.min(k * 0.22, 1.15);
        if (prey === me)
          this.audio?.rush(
            (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) / dist,
          );
      }
      f.turn += (T.MathUtils.clamp(yaw, -1, 1) - f.turn) * blend;
    }
    this.trackPursuit(dt);
    if (this.ui.stunned) closest = 30;
    const proximity = Math.max(0, 1 - closest / 16) * (blocked ? 0.19 : 1);
    this.pressure +=
      (proximity - this.pressure) *
      (1 - Math.exp(-dt * (proximity > this.pressure ? 8 : 3.6)));
    if (this.ui.stunned) this.pressure *= Math.exp(-dt * 6);
    this.ui.threat = Math.round(32 * this.pressure) / 32;
    this.audio?.drag(
      this.ui.stunned ? 0 : dragLevel,
      dragDistance,
      dragPan,
      dragBlocked,
    );
    const trace = this.ui.trace as HUD["trace"],
      { stunned } = this.ui;
    this.audio?.update(
      act,
      silent && trace === "hidden" ? 40 : closest,
      pan,
      blocked || stunned,
      trace === "detected" && !stunned,
      this.roomSound,
      closest,
    );
  }

  private roomSound = (activeCell?: number): RoomSound | undefined => {
    let origin = activeCell;
    if (origin === undefined) {
      const here = index(this.pos.x, this.pos.z);
      if (!this.walking || this.time < 9 || here === this.lastAcousticCell)
        return;
      this.lastAcousticCell = here;
      // A travessia de uma junção ou a aproximação do elevador revela o ruído do setor.
      if (here === center || neighbors[here]?.includes(center)) origin = center;
      else if (neighbors[here]?.length >= 3) origin = here;
      else return;
    }
    const point = at(origin);
    // Na junção, a origem fica no rack ao lado da passagem.
    const wall = [1, -1, N, -N].find((step) => !open(origin + step));
    const ox = wall === 1 || wall === -1 ? wall * cell * 0.36 : 0;
    const oz = wall === N || wall === -N ? Math.sign(wall) * cell * 0.36 : 0;
    const dx = point.x + ox - this.pos.x;
    const dz = point.z + oz - this.pos.z;
    const distance = Math.hypot(dx, dz);
    const zone =
      origin === center
        ? 4
        : Number(origin % N >= mid) + 2 * Number(Math.floor(origin / N) >= mid);
    return {
      cell: origin,
      zone,
      variant: zone === 4 ? 2 : zone % 2,
      distance,
      pan:
        (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) /
        Math.max(0.1, distance),
      blocked: !this.visible(dx, dz, 0.05),
    };
  };

  // Testa se um bloco cobre toda a largura do objeto antes de enviá-lo à GPU.
  private visible(
    dx: number,
    dz: number,
    r: number,
    from: { x: number; z: number } = this.pos,
  ) {
    const length = Math.max(Math.abs(dx), Math.abs(dz));
    if (length < cell) {
      // A curta distância só há uma fronteira por eixo. Verifique qual foi cruzada primeiro.
      const { x, z } = from;
      const first = index(x, z),
        to = index(x + dx, z + dz);
      if (first === to) return true;
      if (!open(to)) return false;
      if (first % N === to % N || Math.floor(first / N) === Math.floor(to / N))
        return true;
      const sx = Math.sign(dx),
        sz = Math.sign(dz);
      const tx = ((Math.round(x / cell) + sx / 2) * cell - x) / dx;
      const tz = ((Math.round(z / cell) + sz / 2) * cell - z) / dz;
      return open(first + (tx < tz ? sx : sz * N));
    }
    if (dx * dx + dz * dz > 39 * 39) return false;
    const steps = Math.ceil(length / (cell * 0.42));
    for (let j = 1; j < steps; j++) {
      const t = j / steps,
        x = from.x + dx * t,
        z = from.z + dz * t;
      if (open(index(x, z))) continue;
      const margin = cell * 0.5 - r * t;
      if (
        Math.abs(x - Math.round(x / cell) * cell) < margin &&
        Math.abs(z - Math.round(z / cell) * cell) < margin
      )
        return false;
    }
    return true;
  }
  // A câmera do menu é independente da posição e da mira de Kai.
  private portrait = new T.PerspectiveCamera(74, 1, 0.045, 12);
  private score?: MenuScore;
  private portraitAt = 0;
  private portraitPlace = new T.Vector3();
  /** Olhar do monstro no menu: onde o ponteiro está e onde a cabeça já chegou. */
  private gazeAt = new T.Vector2();
  private gaze = new T.Vector2();
  private portraitRotation = new T.Euler();
  /** Chegou mais perto dele: 0 na entrada, 1 na tela do Singleplayer. */
  private close = 0;
  private closeTo = 0;
  private chest = new T.Vector3();
  /** O multiplayer tem palco próprio por cima: o monstro do menu descansa. */
  private covered = false;
  /** O que o menu mostra: quantas lanternas, se a câmera chega perto e se algo o cobre. */
  stageMenu(torches: number, close: boolean, covered = false) {
    this.covered = covered;
    if (this.torches.light(torches)) this.score?.click(torches);
    this.closeTo = +close;
    // Com movimento reduzido o menu só é redesenhado quando muda.
    if (this.ui.status === "menu") this.hidden = false;
  }
  private renderMenu(now: number) {
    // Movimento reduzido: um retrato parado.
    const calm = this.reduceMotion;
    const f = this.foes[this.floor]!,
      root = f.root;
    const rotation = this.portraitRotation.copy(root.rotation),
      place = this.portraitPlace.copy(root.position),
      visible = root.visible;
    const time = now * 0.001,
      dt = T.MathUtils.clamp(time - this.portraitAt, 0, 0.1);
    this.portraitAt = time;
    const act = prowl(this.floor, calm ? 0 : time, f.cycle);
    const ease = 1 - Math.exp(-dt * 5);
    this.gaze.x += (this.gazeAt.x - this.gaze.x) * ease;
    this.gaze.y += (this.gazeAt.y - this.gaze.y) * ease;
    const camera = this.portrait;
    camera.layers.set(1);
    const jolt = calm ? 0 : (act.shake * this.video.shake) / 100;
    camera.rotation.set(
      0.006 * jolt * Math.sin(time * 47),
      0.006 * jolt * Math.sin(time * 39 + 1),
      0.01 * jolt * Math.sin(time * 33 + 2),
    );
    camera.position.copy(root.position);
    const aspect = this.view.aspect;
    const [far, high, bright] = framing[this.floor];
    this.close = calm
      ? this.closeTo
      : this.close + (this.closeTo - this.close) * (1 - Math.exp(-dt * 2.6));
    camera.position.z += (aspect < 1 ? 3.85 : 2.84) * far * (1 - 0.1 * this.close);
    camera.position.y += f.eyeY * high + (calm ? 0 : 0.02 * Math.cos(time * 0.6));
    camera.setViewOffset(1000, 1000, aspect < 1 ? -180 : -246, 0, 1000, 1000);
    camera.aspect = this.view.aspect;
    camera.updateProjectionMatrix();
    root.visible = true;
    const yaw = -0.32 + act.yaw,
      // No corredor o cão corre com o corpo recuado; aqui ele volta ao centro.
      ahead = act.z + (this.floor === 1 && !calm ? 0.47 : 0);
    root.rotation.set(-0.06, yaw, -0.034 + act.roll);
    root.position.x += Math.sin(yaw) * ahead;
    root.position.z += Math.cos(yaw) * ahead;
    const s = f.state;
    s.stunned = s.burst = s.sprint = false;
    s.omen = 0;
    s.calm = calm;
    s.corridor = !calm;
    s.attack = calm ? -1 : act.attack;
    s.voice = calm ? 0 : act.voice;
    s.drive = act.drive;
    s.travel = act.travel;
    // A cabeça segue o ponteiro, com atraso, menos quando ele ataca.
    const watch = 1 - act.voice;
    s.look.x = calm ? 0 : act.look.x * 0.7 + this.gaze.x * watch;
    s.look.y = calm ? 0 : act.look.y + this.gaze.y * watch;
    f.beam.z = -1;
    this.fog.density = 0.07;
    f.animate(calm ? 0.8 : time, calm ? 0 : act.act, 2, 0);
    camera.updateMatrixWorld();
    this.torches.update({
      t: time,
      dt,
      camera,
      chest: this.chest.copy(place).setY(place.y + f.eyeY * 0.3),
      head: f.eyeY,
      look: this.gaze,
      bright,
      // No bote as lanternas falham junto com o tranco.
      fail: calm ? 0 : act.shake,
      calm,
    });
    s.corridor = false;
    s.attack = -1;
    s.voice = s.drive = s.look.x = s.look.y = 0;
    this.drawFrame(camera);
    root.visible = visible;
    root.rotation.copy(rotation);
    root.position.copy(place);
  }
  private render() {
    if (this.theatre) return this.drawTheatre();
    const u = this.ui,
      t = this.time;
    const calm = this.reduceMotion;
    const pressure = u.act === 1 ? this.pressure : 0;
    // Falhas curtas e espaçadas. O painel e a chave permanecem legíveis.
    const cut = !calm && pressure > 0.65 && t % 2.37 < 0.084;
    const dip = !calm && t % 0.69 < 0.088 ? pressure * 0.76 : 0;
    let power = calm ? 1 : 1 - dip + pressure * 0.14 * Math.sin(t * 21);
    // Assombração: a luz falha quando uma some e cai antes do bote.
    power *= 1 - this.haunting.dark;
    // O apagão chegou nela: até a lanterna quase morre, e volta junto com a luz.
    const drowned =
      this.dusk && t - this.dusk.since >= DUSK.fall
        ? 1 - 0.72 * this.scenery!.gone.w
        : 1;
    // Prenúncio do bote: as luzes falham em disparos cada vez mais próximos.
    const omen =
      !calm && this.preScareUntil > t
        ? 1 - Math.max(0, (this.preScareUntil - t) / SCARE_PRELUDE)
        : 0;
    if (omen > 0) {
      const blink = Math.sin(t * (38 + 34 * omen) + Math.sin(t * 17) * 2);
      power *= 1 - (0.2 + 0.34 * omen) * (0.5 + 0.5 * blink);
    }
    if (u.act === 2) {
      const phase = t * (calm ? 0.72 : 5.25),
        i = Math.floor(phase) % 5;
      this.neon.copy(palette[i]).lerp(palette[(i + 1) % 5], phase % 1);
      if (!calm)
        power = 0.81 + 0.56 * Math.pow(Math.max(0, Math.cos(t * 12)), 6);
    } else this.neon.setHex(levels[this.floor].tint);
    this.neon.multiplyScalar(
      cut ? 0.012 : power * (0.51 + 0.036 * Math.sin(t * 3)),
    );
    const threatNear = Math.max(0, Math.min(1, this.pressure));
    this.scenery!.alarm.set(
      cut ? 0.025 : power,
      calm
        ? 0.22 * Math.max(threatNear, u.act === 2 ? 1 : 0)
        : u.act === 2
          ? 1
          : Math.max(pressure, threatNear),
    );
    this.fog.density = u.torch ? 0.05 : 0.12;
    // Um resto de brilho na névoa: de perto o Firewall ainda é uma silhueta
    // contra ela; o fundo do corredor é breu. Sem lanterna não sobra nem isso.
    this.fog.color
      .copy(this.neon)
      .multiplyScalar(0.0007)
      .add(this.haze)
      .multiplyScalar(u.torch ? 1 : 0.12);
    this.dimStrips(t, calm);
    this.scenery!.clock.value = calm ? t * 0.23 : t;
    this.scenery!.calm.value = calm ? 1 : 0;
    // Abertura e morte têm enquadramento próprio; o resto usa o do jogador.
    if (!this.kill) this.lens(this.film ? CAPTURE.fov : this.video.fov);
    const lean = this.video.reach === "low";
    this.scenery!.cull(index(this.pos.x, this.pos.z), lean);
    this.scenery!.detail(
      this.pos,
      this.yaw,
      (this.view.aspect * Math.tan((this.view.fov * Math.PI) / 360)) /
        Math.tan((CAPTURE.fov * Math.PI) / 360),
      this.pitch,
      this.quality,
    );
    this.scenery!.sway(t);
    if (!this.film) this.tickWatchers();
    // A arquitetura oclusa a porta. As malhas individuais usam o frustum da câmera.
    this.access.animate(t, u.objective === "gate", threatNear, calm);
    if (this.entry.animate(t)) this.audio?.door();
    this.stations.forEach((box, i) => box.animate(t, this.stationState(i)));
    const rackAt = at(records[this.floor].id);
    this.rack.tick(t, Math.hypot(this.pos.x - rackAt.x, this.pos.z - rackAt.z));
    this.guide.visible = u.act === 2 || this.time < this.guideUntil;
    if (this.guide.visible && this.waypoint >= 0 && u.count > 0) {
      const q = at(this.waypoint);
      u.bearing = Math.atan2(q.x - this.pos.x, this.pos.z - q.z) + this.yaw;
    } else u.bearing = null;
    this.drawBadges(t, power, cut);
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    const halfWidth = this.view.aspect * 0.91;
    const margin = 3.5 + halfWidth * (2.5 + 3 * Math.abs(Math.sin(this.pitch)));
    for (const f of this.hunters) {
      if (f.next < 0) continue;
      if (this.kill) {
        const { pose, stage } = this.kill;
        f.root.visible = pose.foe.seen;
        Object.assign(f.state, {
          attack: -1,
          corridor: true,
          stunned: false,
          burst: false,
          sprint: false,
          voice: 0,
          calm,
        });
        f.state.maul = { pose, stage };
        f.animate(t, 2, 2, 0);
        continue;
      }
      const p = f.root.position;
      const dx = p.x - this.pos.x,
        dz = p.z - this.pos.z,
        d2 = dx * dx + dz * dz;
      const depth = -dx * sin - dz * cos;
      f.root.visible =
        depth > -2.4 &&
        d2 < 36 * 36 &&
        Math.abs(dx * cos - dz * sin) <=
          Math.max(0, depth) * halfWidth + margin &&
        this.visible(dx, dz, 1.65);
      if (f.root.visible) {
        f.state.attack = this.film?.strike ?? -1;
        f.state.slam = this.film?.slam ?? 0;
        f.state.mark = this.film?.mark;
        f.state.corridor = true;
        f.state.stunned = f.wait > 0;
        f.state.sprint = this.sprint;
        f.state.burst =
          f.burst > this.time ||
          (f.brain.dashAt > 0 &&
            t >= f.brain.dashAt &&
            t - f.brain.dashAt < 1.5);
        f.state.calm = this.reduceMotion;
        this.shine(f, t);
        f.animate(
          t + (f === this.hunters[0] ? 0 : 0.32),
          u.act,
          Math.sqrt(d2),
          f.turn,
        );
        f.root.rotation.z = f.state.stunned && !f.rooted ? 0.46 : 0;
      }
    }

    // Batimento cardíaco: dois golpes (sístole/diástole) que ficam mais fortes
    // e rápidos com a proximidade do Firewall e alimentam vinheta, tremor e luz.
    const beatCycle = 1.08 - 0.56 * threatNear,
      beat = (((t % beatCycle) + beatCycle) % beatCycle) / beatCycle;
    const heart = Math.min(
      1.5,
      Math.exp(-(((beat - 0.14) / 0.05) ** 2)) +
        0.66 * Math.exp(-(((beat - 0.32) / 0.07) ** 2)),
    );
    const heartBeat = heart * (0.35 + 0.65 * threatNear);
    const shake = this.reduceMotion ? 0 : this.video.shake / 100;
    const j = 0.041 * u.flash * u.flash * shake;
    // Tremor curto do bote: só câmera, nunca posição ou regras.
    const jolt = shake * this.haunting.shake;
    const stress = shake * threatNear ** 1.4;
    const tension = shake * threatNear * (0.34 + 0.8 * heart);
    const tremor = stress * (0.42 + 0.3 * Math.sin(t * 11) + 0.56 * heart);
    const pulseShake =
      omen > 0 ? 0.0035 * shake * omen * Math.sin(t * 57) : 0;
    const gait = this.reduceMotion ? 0 : this.video.bob / 100;
    const bob = gait * (0.026 + (this.sprint ? 0.014 : 0) + 0.012 * stress);
    this.view.position.set(
      this.pos.x + jolt * 0.034 * Math.sin(107 * t),
      (this.coop ? this.crewEye(t) : u.quiet ? 1.26 : 1.66) +
        Math.sin(this.stride * 2) * bob +
        j * Math.cos(84 * t) +
        jolt * 0.024 * Math.cos(93 * t) +
        tremor * 0.05 * Math.sin(32 * t) +
        tension * 0.012 * Math.sin(17 * t),
      this.pos.z,
    );
    this.view.rotation.set(
      this.pitch +
        j * Math.sin(118 * t) +
        jolt * 0.018 * Math.sin(119 * t) +
        0.014 * tremor * Math.sin(35 * t) +
        0.006 * tension * Math.sin(19 * t),
      this.yaw +
        j * Math.cos(94 * t) +
        jolt * 0.022 * Math.cos(101 * t) +
        0.009 * tremor * Math.sin(27 * t) +
        0.004 * tension * Math.sin(23 * t) +
        pulseShake,
      this.reduceMotion
        ? 0
        : Math.sin(this.stride) * 0.006 * gait +
            jolt * 0.016 * Math.sin(89 * t + 0.5) +
            stress * 0.029 * Math.sin(t * 8.7) +
            tension * 0.007 * Math.sin(21 * t),
      "YXZ",
    );
    // Posição do Firewall mais próximo modula as placas/luzes de emergência.
    let nearX = this.pos.x,
      nearZ = this.pos.z,
      nearD = Infinity;
    for (const f of this.hunters) {
      if (f.next < 0) continue;
      const p = f.root.position,
        d = (p.x - this.pos.x) ** 2 + (p.z - this.pos.z) ** 2;
      if (d < nearD) {
        nearD = d;
        nearX = p.x;
        nearZ = p.z;
      }
    }
    this.scenery!.threat.set(nearX, nearZ, threatNear);
    if (this.boardingAt && !this.reduceMotion) {
      const age = t - this.boardingAt;
      const quake =
        shake *
        Math.min(1, Math.max(0, age / 0.12)) *
        Math.max(0, 1 - Math.max(0, age - 0.48) / 0.46);
      this.view.position.y += Math.sin(t * 63) * 0.018 * quake;
      this.view.position.x += Math.sin(t * 47 + 1.3) * 0.015 * quake;
      this.view.rotation.z += Math.sin(t * 41 + 0.4) * 0.008 * quake;
      const k = (age - (boardingDuration - 0.3)) / 0.3;
      if (k > 0 && k < 1) {
        const drop = Math.sin(k * Math.PI);
        this.view.position.y -= 0.06 * drop;
        this.view.rotation.x += 0.025 * Math.sin(k * Math.PI * 3) * (1 - k);
        this.view.rotation.z += 0.012 * drop;
      }
    }

    const film = this.film;
    if (film) {
      if (this.kill) this.frameKill(film);
      this.view.position.set(film.x, film.y, film.z);
      this.view.rotation.set(film.pitch, film.yaw, film.roll, "YXZ");
    }
    // No chão, a cabeça pende para o lado.
    if (this.coop && !film) this.view.rotation.z += this.crewTilt;
    // Cada pisada do Sentinel empurra o chão debaixo dela.
    const sunk = t - this.thud.at;
    // Relógio reiniciado (fim da abertura, andar novo): a pisada ficou para trás.
    if (sunk < 0) this.thud.power = 0;
    else if (sunk < 0.5)
      this.view.position.y -=
        0.03 * shake * this.thud.power * Math.exp(-9 * sunk) * Math.sin(36 * sunk);

    this.haunting.frame(this.view, calm);
    const { close } = this.haunting;
    this.light.intensity = close
      ? // A um palmo do rosto a lanterna cheia estouraria: fica só um clarão.
        torchOptics.intensity * 0.1
      : u.torch && !cut && (calm || t - this.flaredAt > 0.34)
        ? torchOptics.intensity *
          power *
          drowned *
          (1 - 0.18 * pressure) *
          (film?.torch ?? 1)
        : 0;
    this.edge.danger.value = this.film
      ? 0
      : Math.sqrt(Math.max(u.threat, threatNear)) *
        (this.reduceMotion ? 0.7 : 1);
    this.edge.pulse.value = this.reduceMotion ? 0 : heartBeat;
    const beam = this.scenery!.beam.set(0, 0, this.light.intensity / Math.PI);
    for (const f of this.hunters) if (f.root.visible) f.beam.copy(beam);
    this.aimTorch(t);
    if (close) {
      // De baixo para cima, da mão dela para o rosto que chegou.
      this.light.position
        .set(0.13, -0.24, 0.1)
        .applyQuaternion(this.view.quaternion)
        .add(this.view.position);
      this.light.target.position.copy(this.haunting.lens);
      this.light.target.updateMatrixWorld();
    }
    if (this.light.castShadow) {
      this.light.shadow.autoUpdate =
        this.light.intensity > 0 || !this.light.shadow.map;
    }
    if (this.coop) {
      this.drawCrew(t, power, cut);
      this.coop.mates.cards(this.badges);
      this.drawHand(t, power, cut);
      this.finishBadges(t);
    } else this.drawHand(t, power, cut);
    this.drawFrame(this.view);
  }
  /**
   * O escuro do andar: as faixas só acendem sozinhas em volta do apagão e nas
   * batidas da fuga.
   */
  private dimStrips(t: number, calm: boolean) {
    const dt = T.MathUtils.clamp(t - this.litAt, 0, 0.1),
      back = this.dusk?.back ? 0.2 * (1 - this.scenery!.gone.w) : 0,
      beat = (t * 0.92) % 1,
      alarm =
        this.ui.act !== 2
          ? 0
          : calm
            ? 0.18
            : 0.8 * Math.exp(-5 * beat) +
              (beat > 0.24 ? 0.4 * Math.exp(-6 * (beat - 0.24)) : 0);
    this.litAt = t;
    this.strips = Math.max(back, alarm, this.strips * Math.exp(-2.2 * dt));
    this.scenery!.live.value = this.strips;
  }
  /**
   * Os olhos dele só brilham com uma lanterna em cima: a minha ou a do amigo
   * mais perto. O peito, os fios e o resto respondem à luz no tronco.
   */
  private shine(f: GameScene["hunters"][number], t: number) {
    const { gleam } = f.state,
      dt = T.MathUtils.clamp(t - f.shone, 0, 0.1);
    f.shone = t;
    if (this.film) {
      gleam.eyes = gleam.body = 1;
      return;
    }
    const at = this.gleamAt,
      aim = this.gleamAim;
    let eyes = 0,
      body = 0;
    const by = (from: T.Vector3 | T.Vector4, power: number) => {
      f.opticalOrigin(at);
      eyes = Math.max(eyes, power * hit(from, aim, at));
      at.set(f.root.position.x, 1.15, f.root.position.z);
      body = Math.max(body, power * hit(from, aim, at));
    };
    const { light } = this;
    if (light.intensity > 0) {
      aim.copy(light.target.position).sub(light.position).normalize();
      by(light.position, Math.min(1.2, light.intensity / torchOptics.intensity));
    }
    const mate = this.coop?.mates.beam;
    if (mate && mate.at.w > 0) {
      aim.set(mate.to.x, mate.to.y, mate.to.z);
      const p = f.root.position;
      if (this.visible(p.x - mate.at.x, p.z - mate.at.z, 0.2, mate.at))
        by(mate.at, (0.8 * mate.at.w * Math.PI) / torchOptics.intensity);
    }
    gleam.eyes = ember(gleam.eyes, eyes, dt);
    gleam.body = ember(gleam.body, body, dt);
  }
  // A lanterna fica na mão de Kai, abaixo e à direita do olho, e segue a mira
  // com um pequeno atraso. Como a luz não sai mais do ponto de vista, as
  // sombras dos racks e dos Firewalls ficam visíveis e se mexem ao virar.
  private torchRig = new T.Object3D();
  private torchYaw = 0;
  private torchPitch = 0;
  private torchAt = -1;
  private aimTorch(t: number) {
    const rig = this.torchRig,
      dt = t - this.torchAt;
    this.torchAt = t;
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    if (dt <= 0 || dt > 0.4 || this.reduceMotion) {
      this.torchYaw = this.yaw;
      this.torchPitch = this.pitch;
    } else {
      const k = 1 - Math.exp(-dt * 11);
      this.torchYaw += wrap(this.yaw - this.torchYaw) * k;
      this.torchPitch += (this.pitch - this.torchPitch) * k;
    }
    const sway = this.reduceMotion ? 0 : 1;
    rig.rotation.set(
      this.torchPitch + sway * 0.012 * Math.sin(this.stride * 2 + 0.6),
      this.torchYaw + sway * 0.016 * Math.sin(this.stride),
      0,
      "YXZ",
    );
    rig.position
      .set(0.19, -0.23, -0.06)
      .applyEuler(this.view.rotation)
      .add(this.view.position);
    const lamp = this.film?.lamp;
    // Fora da mão a luz abre: ilumina a cela ou o Sentinel inteiro.
    const open = !lamp
      ? 0
      : this.kill
        ? Math.max(0.25, this.killClose)
        : (lamp.open ?? 1);
    this.light.angle = T.MathUtils.lerp(torchOptics.angle, 0.95, open);
    this.light.penumbra = T.MathUtils.lerp(torchOptics.penumbra, 1, open);
    this.light.shadow.intensity = this.kill ? 1 - 0.65 * this.killClose : 1;
    if (lamp) {
      rig.position.set(lamp.x, lamp.y, lamp.z);
      rig.rotation.set(lamp.pitch, lamp.yaw, 0, "YXZ");
    }
    rig.updateMatrixWorld();
    this.view.updateMatrixWorld();
    torchSpace.value
      .copy(rig.matrixWorld)
      .invert()
      .multiply(this.view.matrixWorld);
    this.light.position.copy(rig.position);
    this.light.target.position
      .set(0, 0, -2)
      .applyQuaternion(rig.quaternion)
      .add(rig.position);
  }
  /** Crachás à vista, a isca do Mímico e a mão da Kai. */
  private drawBadges(t: number, power: number, cut: boolean) {
    const u = this.ui,
      sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw),
      face = nextFace(this.faces, u.count);
    this.badges.begin({
      t,
      torch: u.torch && !cut ? power : 0,
      calm: this.reduceMotion,
      tall: this.canvas.height,
      sight: this.coop?.is("cida") ? KEEN : 1,
      x: this.pos.x,
      z: this.pos.z,
    });
    for (const i of this.remaining) {
      const s = this.badges.spot(i);
      if (!s) continue;
      const dx = s.x - this.pos.x,
        dz = s.z - this.pos.z,
        depth = -dx * sin - dz * cos;
      if (
        depth < -1 ||
        Math.abs(dx * cos - dz * sin) >
          Math.max(0, depth) * this.view.aspect * 1.02 +
            Math.abs(this.pitch) * 2 * this.view.aspect +
            1.5 ||
        dx * dx + dz * dz > 36 * 36 ||
        !this.visible(dx, dz, 0.3)
      )
        continue;
      this.badges.show(i, face, t);
    }
    if (this.decoy >= 0) {
      const p = at(this.decoy),
        d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      // Perto o bastante para ver que a foto não tem rosto: alguém puxa o fio.
      if (u.objective !== "memory" || t > this.nextBait - 4 || d < 2.9) {
        this.decoy = -1;
        if (this.badges.yank(t) && d < 9) this.audio?.yank();
      }
    }
    // Em grupo faltam os que os amigos têm na mão: fecha depois deles.
    if (!this.coop) this.finishBadges(t);
  }
  private finishBadges(t: number) {
    this.badges.end(
      t,
      this.view,
      !!this.film ||
        this.ui.status !== "play" ||
        (!!this.coop && this.coop.word.life !== "up"),
    );
  }
  private handLag = new T.Quaternion();
  /** A mão com a lanterna, enquanto quem joga está em pé e no comando. */
  private drawHand(t: number, power: number, cut: boolean) {
    const u = this.ui,
      word = this.coop?.word,
      dt = T.MathUtils.clamp(t - this.crewStride, 0, 0.1);
    this.crewStride = t;
    this.view.updateMatrixWorld();
    this.handLag
      .copy(this.view.quaternion)
      .invert()
      .multiply(this.torchRig.quaternion);
    this.viewhand.frame({
      dt,
      stride: this.stride,
      walk: +this.walking,
      run: this.sprint,
      lag: this.handLag,
      lit: u.torch && !cut,
      power: u.torch && !cut ? power : 0,
      lowered: !!u.task || !!u.terminal || !!word?.raising || !!this.boardingAt,
      aspect: this.view.aspect,
      hidden:
        !this.crewParade &&
        (!!this.film ||
          !!this.haunting.close ||
          u.status !== "play" ||
          u.opening ||
          u.scene ||
          u.recall ||
          (!!word && word.life !== "up")),
      calm: this.reduceMotion,
    });
  }
  private drawFrame(camera: T.Camera, scene: T.Scene = this.scene) {
    if (this.rescale) this.resize();
    const { width, height } = this.canvas;
    const low = this.video.resolution === "low",
      { smoothing, sharpness, grain } = this.video;
    this.filterActive =
      this.filterSupported &&
      (smoothing !== "off" || sharpness + grain > 0) &&
      this.filterBudget &&
      height >= (low ? 380 : 300) &&
      width >= 540;
    this.clarity.grain = grain / 1000;
    this.clarity.smooth = smoothing !== "off";
    this.clarity.samples = smoothing === "high" ? 4 : 0;
    this.clarity.seed = this.reduceMotion
      ? 0
      : (performance.now() * 0.06) % 997;
    if (this.filterActive)
      this.clarity.render(
        this.renderer,
        scene,
        camera,
        width,
        height,
        (sharpness / 50) * (low ? 0.18 : 0.25),
      );
    else {
      this.clarity.release();
      this.renderer.render(scene, camera);
    }
  }
  // Abertura em cena: a câmera segue o roteiro de coldOpen.ts, com o Sentinel,
  // as lâmpadas e a cela do próprio andar. Nada aqui mexe em regras da partida.
  private playFilm(elapsed: number, dt: number, mute = this.ui.muted) {
    const f = this.hunters[0],
      track = this.track06!,
      pose = poseAt(track, elapsed, this.reduceMotion),
      before = this.filmAt,
      /** Verdadeiro no quadro em que o relógio cruza o instante. */
      cue = (at: number) => before < at && elapsed >= at;
    this.film = pose;
    this.filmAt = elapsed;
    this.time = elapsed;
    this.intro.black = pose.black;
    this.intro.lids = pose.lids;
    const inside = open(index(pose.x, pose.z));
    const home = at(start);
    this.pos.x = inside ? pose.x : home.x;
    this.pos.z = inside ? pose.z : home.z;
    this.yaw = pose.yaw;
    this.pitch = pose.pitch;
    this.pressure = pose.dread;
    this.ui.act = pose.dread > 0 ? 1 : 0;
    this.ui.torch = pose.torch > 0.02;
    this.entry.hold(pose.door);
    this.set06?.pose(elapsed, pose);
    f.next = -1;
    if (Number.isFinite(pose.foe)) {
      const p = f.root.position,
        to = onTrack(track, pose.foeAt),
        chase = onTrack(track, 0);
      const moved = Math.hypot(to.x - p.x, to.z - p.z);
      p.set(to.x, 1.52, to.z);
      f.next = index(to.x, to.z);
      f.wait = f.turn = 0;
      f.root.rotation.y = Math.atan2(chase.dx, chase.dz);
      const step = moved < 1 ? moved : 0;
      f.state.travel += step;
      const drive = dt > 0 ? Math.min(1, step / (dt * 4)) : 0;
      f.state.drive += (drive - f.state.drive) * (1 - Math.exp(-dt * 9));
      f.state.voice =
        (elapsed > 1 && elapsed < 2.4) ||
        (elapsed > story.dash && elapsed < story.blow + 0.5) ||
        (elapsed > story.lit && elapsed < story.lit + 2.2)
          ? 0.6 + 0.4 * Math.abs(Math.sin(elapsed * 9))
          : 0;
    }
    // O painel do elevador reage ao código que ela chuta.
    const typed = story.type.filter((k) => elapsed >= k).length;
    this.access.keypad.setState(
      elapsed >= story.denied && elapsed < story.dash
        ? "denied"
        : typed && elapsed < story.denied
          ? "typing"
          : "idle",
      elapsed < story.denied ? typed : 0,
    );
    const audio = mute ? undefined : this.audio;
    if (Number.isFinite(pose.foe))
      this.footfalls(f, dt, Math.min(pose.foe, 20), 0, false, audio);
    if (audio) {
      if (pose.running) {
        const beat = Math.PI / 9.4;
        if (Math.floor(elapsed / beat) !== Math.floor(before / beat))
          audio.step("run");
      }
      // Da corrida até a lanterna apagar ela ofega; depois prende o ar.
      const panting = elapsed < story.dark;
      audio.breathing(panting, elapsed < story.start[4] ? 0.95 : 0, dt, 4);
      if (elapsed < story.swap)
        audio.pulse(
          0.62 + 0.38 * T.MathUtils.clamp(1.25 - Math.min(pose.foe, 20) / 14, 0, 1),
        );
      audio.drag(
        Number.isFinite(pose.foe) ? (f.state.scrape ?? 0) : 0,
        Math.min(pose.foe, 20),
        0,
        false,
      );
      if (cue(1)) audio.monster(0, 0, "roar", 5, 0, false);
      for (const g of this.gates06)
        if (cue(g.at + g.fall)) audio.filmHit("slam");
      if (cue(story.trip + 0.38)) audio.filmHit("fall");
      for (const at of story.type) if (cue(at)) audio.key();
      if (cue(story.denied)) audio.keypad(false);
      for (const [at] of story.pound) if (cue(at)) audio.filmHit("wall");
      // Ruge ao armar o golpe; aço no piso; o corpo dela no chão.
      if (cue(story.dash)) audio.monster(0, 0, "roar", 4, 0, false);
      if (cue(story.blow)) {
        audio.filmHit("blow");
        audio.filmHit("slam");
      }
      if (cue(story.land)) audio.filmHit("fall");
      for (let at = story.crawl[0] + 0.08; at < story.crawl[1]; at += 0.6)
        if (cue(at)) audio.filmHit("scuff");
      if (cue(story.crawl[1])) audio.filmHit("wall");
      if (cue(story.dark - 0.6) || cue(story.dark - 0.3)) audio.click();
      if (cue(story.lit)) {
        audio.monster(0, 0, "roar", 1.6, 0, false);
        audio.spark();
      }
      if (cue(story.start[4] + 0.1)) audio.filmHit("scuff");
      if (cue(story.start[4] + 2.8)) audio.filmHit("blow");
      // No escuro, um coração que para e outro que começa.
      for (const at of [0.4, 1.5]) if (cue(story.swap + at)) audio.filmHit("heart");
      if (cue(story.swap + 2.3)) audio.filmHit("flat");
      for (const at of [3.5, 4.3, 5.1, 5.9, 6.7])
        if (cue(story.swap + at)) audio.filmHit("heart");
      if (cue(story.wake + 4.1)) audio.door();
      for (const at of [5.5, 6.2, 6.9, 7.6])
        if (cue(story.wake + at)) audio.step("sneak");
    }
    this.hidden = false;
    if (!this.unseen(pose.black)) this.render();
  }
  /**
   * Com a tela toda preta por cima, desenhar o andar só entope a placa e trava
   * a volta da imagem. Cada trecho preto desenha um quadro, para ter o que abrir.
   */
  private unseen(black: number) {
    const dark = black >= 0.999,
      skip = dark && this.darkDrawn;
    this.darkDrawn = dark;
    return skip;
  }
  private strike06() {
    if (!this.set06) return;
    // O cenário da abertura compila em segundo plano: quem pula na hora espera.
    this.settlePrograms();
    this.set06.dispose();
    this.set06 = undefined;
  }
  private leaveFilm() {
    this.film = undefined;
    this.strike06();
    this.time = this.yaw = this.pitch = this.stride = this.pressure = 0;
    this.torchAt = -1;
    this.pos = { ...at(start) };
    this.ui.act = 0;
    this.entry.hold(0);
    this.access.keypad.setState("off", 0);
    this.audio?.drag(0, 20, 0, false);
    const f = this.hunters[0];
    f.root.rotation.set(0, 0, 0);
    this.spawn(f, this.previousHunterStart);
  }
  private loop = (now: number) => {
    const elapsed = (now - this.last) * 0.001;
    this.last = now;
    if (this.ui.status !== "menu") this.score?.leave();
    if (this.coop) {
      if (this.ui.status === "crew") return this.crewWait(now);
      this.crewTick(now);
    }
    if (this.ui.status === "capture")
      return this.renderCapture(this.die(now));
    if (this.ui.status === "menu") {
      if (!this.score && typeof AudioContext !== "undefined")
        this.score = new MenuScore(prefs());
      this.score?.tick(this.floor, now * 0.001, this.reduceMotion);
      if (
        !this.covered &&
        (!this.hidden || (!this.reduceMotion && !document.hidden))
      ) {
        // O retrato parado só vale depois que o corpo dele ficou pronto.
        const ready = carved(this.body);
        this.renderMenu(now);
        this.hidden = ready;
      }
      return;
    }
    if (this.ui.status !== "play") {
      if (!this.hidden) {
        this.render();
        this.hidden = true;
      }
      return;
    }
    if (this.ui.opening) {
      const clock = this.intro,
        step = T.MathUtils.clamp(elapsed, 0, 0.1);
      // Quem clica rápido demais não pode ver a perseguição sem o monstro: a
      // tela segue preta até o corpo dele ficar pronto, com limite.
      // O primeiro desenho é o mais pesado (a placa conhece tudo ali): ele é
      // ensaiado neste preto, mudo, para som e imagem começarem juntos.
      const rehearse =
        clock.shot < 0 && !this.rehearsed && !clock.hold && this.compiled;
      if (rehearse) {
        this.rehearsed = true;
        this.playFilm(0, 0, true);
        this.filmAt = -1;
        this.intro.black = 1;
        this.introWait += step;
        return;
      }
      const late =
        clock.shot < 0 &&
        this.introWait < 8 &&
        (!carved(this.body) || !this.compiled);
      if (late) this.introWait += step;
      else clock.elapsed += step;
      clock.hold = this.keys.has("Space") ? clock.hold + step / 0.65 : 0;
      if (late && clock.hold < 1) return;
      const shot = shots.findIndex((s) => clock.elapsed < s.end);
      if (shot >= 0 && clock.hold < 1) {
        if (shot !== clock.shot) {
          clock.shot = shot;
          this.audio?.introCue(shot);
          const frame = shots[shot];
          this.audio?.voice();
          this.dialogue.start(
            frame.voice,
            frame.line,
            frame.start + 0.08,
            false,
            frame.end - frame.start,
          );
        }
        this.dialogue.tick(
          clock.elapsed,
          this.ui.muted ? undefined : this.audio,
        );
        this.playFilm(clock.elapsed, step);
        return;
      }
      this.leaveFilm();
      this.keys.clear();
      this.audio?.introCue(-1);
      this.audio?.voice();
      this.ui.opening = false;
      this.ui.torch = true;
      this.arrive(shot === -1);
      this.audio?.click();
      this.render();
      this.send();
      return;
    }
    this.hidden = false;
    if (this.theatre && !this.stageReady) {
      this.stageReady = this.compiled;
      return;
    }
    if (this.ui.recall) {
      this.easeRecall(elapsed);
      return this.tickRecall(T.MathUtils.clamp(elapsed, 0, 0.1));
    }
    const dt = Math.min(0.2, elapsed);
    if (dt < 0) return;
    this.time += dt;
    this.ui.warning =
      !this.ui.scene && this.ui.act === 1 && this.time < this.warningUntil;
    this.ui.flash = Math.max(0, this.ui.flash - dt * 1.7);
    if (this.time > this.until) {
      if (this.ui.scene || this.lines.length) this.nextLine();
      else {
        this.ui.msg = "";
        if (this.deferred) {
          this.say(this.deferred);
          this.deferred = "";
        }
      }
    }
    if (this.ui.msg)
      this.dialogue.tick(this.time, this.ui.muted ? undefined : this.audio);
    if (this.ui.scene) {
      this.rideTime += dt;
      return this.drawTheatre();
    }
    if (this.ui.status !== "play") return;
    for (let rest = dt; rest > 0 && this.ui.status === "play"; rest -= 1 / 60)
      this.move(Math.min(rest, 1 / 60));
    if (this.capturedAt) return;
    if (!this.coop || this.coop.word.life === "up") this.tickHorror();
    this.render();
    if (now - this.stamp > 32) {
      this.stamp = now;
      this.send();
    }
    // Compilação de materiais e decodificação inicial não medem o custo contínuo.
    if (now < this.measureAfter || elapsed > 0.25) return;
    this.frames++;
    // Com limite de FPS, um quadro que esperou a vez não é engasgo.
    const { limit, interval } = this.pacer;
    const slow = limit.fps ? (1000 / limit.fps + interval * 1.1) / 1000 : 0;
    if (elapsed > Math.max(0.021, slow)) this.stalls++;
    this.sample += elapsed;
    if (
      this.sample >= 0.65 ||
      (this.sample >= 0.32 &&
        this.frames >= 4 &&
        this.frames < this.sample * 36)
    ) {
      const fps = this.frames / this.sample;
      if (this.video.showFps)
        this.ui.performance =
          Math.round(fps) +
          " FPS  /  " +
          this.canvas.width +
          " × " +
          this.canvas.height +
          (this.filterActive && this.clarity.smooth ? "  /  AA" : "");
      const stallRate = this.stalls / this.frames;
      const lowProfile =
        this.video.resolution === "low" && this.video.textures === "low";
      const roof = limit.fps || Infinity;
      this.stable = fps >= 58 && stallRate < 0.08 ? this.stable + 1 : 0;
      this.slowFilter = this.filterActive && fps < 56 ? this.slowFilter + 1 : 0;
      if (this.video.adaptive && this.slowFilter >= (fps < 35 ? 1 : 2)) {
        // Preserva o tamanho da imagem primeiro. O filtro volta com folga sustentada.
        this.filterBudget = false;
        this.filterPatience *= 2;
        this.stable = 0;
      } else if (
        this.video.adaptive &&
        this.slowFilter === 0 &&
        (fps < 54 || (fps < 60 && stallRate >= 0.21)) &&
        this.quality > this.minimumScale
      ) {
        this.stable = 0;
        this.quality = Math.max(
          this.minimumScale,
          this.quality * (fps < 25 ? 0.6 : fps < 43 ? 0.8 : 0.91),
        );
        this.rescale = true;
      } else if (
        this.video.adaptive &&
        fps < (lowProfile ? [56, 47, 36][this.renderTier] : 41) &&
        this.renderTier < (lowProfile ? 3 : 1) &&
        this.quality <= this.minimumScale
      ) {
        // O limite normal já foi atingido. Permite um passo extra em GPUs muito lentas.
        this.renderTier++;
        this.quality *= 0.79;
        this.rescale = true;
      } else if (
        this.video.adaptive &&
        this.stable >= (fps >= 65 ? 2 : 6) &&
        this.quality < 1
      ) {
        this.stable = 0;
        this.quality = Math.min(1, this.quality + (fps >= 65 ? 0.14 : 0.05));
        this.rescale = true;
      } else if (
        this.video.adaptive &&
        !this.filterBudget &&
        this.quality >= 0.98 &&
        fps >= Math.min(70, roof * 0.97) &&
        this.stable >= 10 * this.filterPatience
      ) {
        this.filterBudget = true;
        this.stable = 0;
      }
      this.stalls = this.sample = this.frames = 0;
    }
  };
  dispose() {
    this.startRequest++;
    this.keyboardCapture.release();
    this.pacer.stop();
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.down);
    window.removeEventListener("keyup", this.up);
    window.removeEventListener("blur", this.pause);
    document.removeEventListener("mousemove", this.mouse);
    document.removeEventListener("pointerlockchange", this.lockChange);
    document.removeEventListener("fullscreenchange", this.fullscreenChange);
    this.canvas.removeEventListener("click", this.clickCanvas);
    this.canvas.removeEventListener("contextmenu", this.context);
    this.canvas.removeEventListener("mousedown", this.gameMouse);
    this.canvas.removeEventListener("auxclick", this.gameMouse);
    this.canvas.removeEventListener("dragstart", this.gameMouse);
    this.canvas.removeEventListener("wheel", this.gameWheel);
    window.removeEventListener("mouseup", this.gameMouse);
    this.unsubscribe();
    this.coop?.dispose();
    this.score?.dispose();
    this.audio?.dispose();
    for (const f of this.foes) if (f && !f.root.parent) this.scene.add(f.root);
    this.scene.traverse(discard);
    disposeSurfaces();
    this.closeTheatre();
    this.light.shadow.dispose();
    this.clarity.dispose();
    this.renderer.dispose();
  }
}
