import * as T from "three";
import { FIST, person, type Person } from "./actors";
import { CARD, type Badges } from "./badges";
import { crew, type Hand } from "./crew";
import { flashlight, GLASS, LENS } from "./flashlight";
import { cell, index, open } from "./maze";
import { EYES, rehearse } from "./troupe";
import { torchOptics, type MateBeam } from "./visuals";
import type { Life } from "../net/packet";

/** O que se vê de um amigo agora, já alisado. */
export interface MatePose {
  id: string;
  nick: string;
  face: number;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  torch: boolean;
  quiet: boolean;
  running: boolean;
  busy: boolean;
  life: Life;
  away: boolean;
  /** Ajoelhado levantando alguém. */
  raising: boolean;
}
/** De onde a cena é vista, para não desenhar quem ninguém vê. */
export interface Eye {
  x: number;
  z: number;
  yaw: number;
  seen(dx: number, dz: number, r: number): boolean;
}

/** Radianos de passada por metro: a pé e correndo. */
const STRIDE = [2.5, 2] as const;
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const FORWARD = new T.Vector3();
const HANDLE = new T.Vector3();
const WORK = new T.Vector3();
const ELBOW = new T.Vector3();
/** Quanto o antebraço desce em relação à lanterna: o punho não dobra mais que isso. */
const SLOPE = 0.42;
const AT = new T.Vector3();
const UP = new T.Vector3(0, 1, 0);
const TURN = new T.Quaternion();
const smooth = T.MathUtils.smoothstep;
/** O cartão na mão: o tamanho volta ao de um crachá de verdade. */
const SMALL = 0.72;
/** Pegar um crachá, visto de fora: estica, puxa, olha e guarda no bolso. */
const PLUCK = { grip: 0.3, show: 0.42, look: 1.15, end: 1.6 };
/** A pinça da mão esquerda, no espaço da palma, e o canto do cartão que ela prende. */
const PINCH = [0.026, -0.036, -0.104] as const;
const CORNER = [-CARD.w / 2 + 0.016, CARD.middle - CARD.h / 2 + 0.045, 0] as const;
const mix = {
  p: [new T.Vector3(), new T.Vector3()],
  q: [new T.Quaternion(), new T.Quaternion()],
  s: [new T.Vector3(), new T.Vector3()],
  m: new T.Matrix4(),
  x: new T.Vector3(),
  y: new T.Vector3(),
  z: new T.Vector3(),
};

/** O nome escrito na cor da pessoa, para flutuar sobre a cabeça dela. */
function tag() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const map = new T.CanvasTexture(canvas),
    sprite = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    );
  map.colorSpace = T.SRGBColorSpace;
  let text = "";
  return {
    sprite,
    write(name: string, color: string) {
      if (text === name + color) return;
      text = name + color;
      const c = canvas.getContext("2d")!;
      c.clearRect(0, 0, 512, 128);
      c.font = '600 64px "Special Gothic", sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = 14;
      c.strokeStyle = "#000000b0";
      c.strokeText(name, 256, 66);
      c.fillStyle = color;
      c.fillText(name, 256, 66);
      map.needsUpdate = true;
    },
  };
}
/**
 * Clarão da lâmpada, visto de frente. Ele soma em luz linear, onde o fraco
 * aparece muito: a queda é bem íngreme, senão vira uma bola com borda.
 */
function flare() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!,
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let r = 0; r <= 1; r += 0.05) {
    const force = Math.min(1, 1.25 * Math.exp(-r * 13) + 0.05 * (1 - r) ** 4);
    g.addColorStop(r, `rgba(255, 243, 214, ${force})`);
  }
  g.addColorStop(1, "#fff3d600");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

/** A lanterna na mão de um amigo; aponta ao longo de +Z. */
function lantern(color: string) {
  const group = new T.Group(),
    { body, glass } = flashlight(color),
    lens = new T.MeshBasicMaterial({ color: GLASS.on, toneMapped: false });
  group.add(
    new T.Mesh(
      body,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.55,
        metalness: 0.4,
      }),
    ),
    new T.Mesh(glass, lens),
  );
  return { group, lens };
}

class Mate {
  readonly root = new T.Group();
  readonly body: Person;
  readonly hand: Hand;
  readonly tag = tag();
  readonly torch: ReturnType<typeof lantern>;
  /** Do molde para o tamanho desta pessoa. */
  readonly scale: number;
  /** O crachá que ela está pegando e onde ele estava. */
  private grab?: { at: number; face: number; from: T.Matrix4 };
  /** O cartão neste quadro, para quem desenha os crachás. */
  readonly card = { shown: false, taken: false, face: 0, at: new T.Matrix4() };
  readonly glow: T.Sprite;
  private owned: { dispose(): void }[] = [];
  private phase = Math.random() * 6;
  private pace = 0;
  /** De 0, em pé, a 1, agachada. */
  private crouch = 0;
  private kneel = 0;
  private fallen = 0;
  private work = 0;
  private far = false;
  private turn = 0;
  private x = NaN;
  private z = NaN;
  face: number;

  constructor(face: number, halo: T.Texture) {
    this.face = face;
    this.hand = crew[face];
    this.scale = this.hand.eyes / EYES;
    this.torch = lantern(this.hand.color);
    this.body = person((v) => (this.owned.push(v), v), {
      who: this.hand.id,
      curl: 0.3,
      scale: this.scale,
    });
    this.glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
        toneMapped: false,
      }),
    );
    this.root.add(this.body.root, this.torch.group, this.glow, this.tag.sprite);
  }

  /** Quanto ele andou desde o último quadro, em passos; o som usa a volta. */
  step(p: MatePose, dt: number) {
    const moved = Math.hypot(p.x - this.x, p.z - this.z),
      jump = !(moved < 3);
    this.x = p.x;
    this.z = p.z;
    const speed = jump || dt <= 0 ? 0 : moved / dt,
      standing = p.life === "up" && !p.raising;
    this.pace += ((standing ? speed : 0) - this.pace) * ease(dt, 9);
    if (this.pace < 0.05) this.pace = 0;
    const before = Math.floor(this.phase / Math.PI);
    if (standing && !jump)
      this.phase += moved * STRIDE[+(this.pace > 6)];
    this.crouch += (+(p.quiet && standing) - this.crouch) * ease(dt, 8);
    this.kneel += (+(p.raising && p.life === "up") - this.kneel) * ease(dt, 7);
    this.fallen += (+(p.life !== "up") - this.fallen) * ease(dt, p.life === "up" ? 4 : 6);
    this.work += (+(p.busy && standing) - this.work) * ease(dt, 7);
    return Math.floor(this.phase / Math.PI) !== before;
  }

  /** Pega o crachá que estava em `from`. */
  take(from: T.Matrix4, face: number) {
    this.grab = { at: NaN, face, from };
  }

  pose(p: MatePose, t: number, distance: number) {
    const { body, fallen, kneel, crouch, work } = this,
      { hips, torso, neck, head, legs } = body,
      up = 1 - fallen,
      run = Math.min(1, Math.max(0, (this.pace - 4.4) / 3.2)),
      walk = Math.min(1, this.pace / 3.6),
      swing = Math.sin(this.phase),
      // Quem leva a caixa nas costas cai de lado.
      flank = this.hand.id === "nino" ? 1 : 0,
      breath = Math.sin(t * (1.5 + run * 2) + this.phase * 0.1);
    const far = distance > 8;
    if (far !== this.far) body.lighten((this.far = far));

    const { root } = body,
      heading = p.yaw + Math.PI,
      pluck = this.plucking(p, t, heading);
    body.walk(this.phase, walk * (1 + 0.45 * run) * up);
    for (const [i, { thigh, shin, foot }] of legs.entries()) {
      // Agachado, ajoelhado num joelho só, ou largado no chão.
      thigh.rotation.x += -1.06 * crouch - (i ? 0.05 : 1.45) * kneel;
      shin.rotation.x += 1.86 * crouch + (i ? 1.5 : 1.45) * kneel;
      foot.rotation.x += -0.8 * crouch + (i ? 0.7 : 0) * kneel + 0.45 * fallen;
      thigh.rotation.z = (flank ? (i ? 0.02 : 0.26) : i ? 0.1 : -0.1) * fallen;
      thigh.rotation.x -= (i ? 0.12 : 0.5) * fallen;
      shin.rotation.x += (i ? 0.2 : 0.95) * fallen;
    }
    body.ground();
    if (kneel > 0) hips.position.y += (0.55 * body.waist - hips.position.y) * kneel;
    hips.rotation.y = 0.1 * swing * walk * up;
    torso.rotation.set(
      0.05 * walk + 0.13 * run + 0.42 * crouch + 0.55 * kneel + 0.12 * work,
      -0.16 * swing * walk * up + 0.75 * this.turn,
      0.02 * swing * walk,
    );
    body.breathe(1 + 0.012 * breath);
    neck.rotation.x = 0;
    head.rotation.set(
      T.MathUtils.clamp(-p.pitch * 0.55, -0.45, 0.45) * up -
        torso.rotation.x * 0.7 +
        0.12 * work +
        0.42 * pluck.show,
      0.1 * swing * walk * up + 0.35 * fallen + 0.5 * this.turn - 0.2 * pluck.show,
      0.02 * Math.sin(t * 0.6 + this.phase) - 0.3 * fallen * flank,
    );

    // Esquerdo solto; os dois sobem no painel e descem até quem caiu. No chão, a mão
    // esquerda fica sobre a barriga e a outra, com a lanterna, largada ao lado.
    const type = Math.sin(t * 7.3 + this.phase) * 0.16;
    body.reach(
      1,
      0.08 - swing * 0.55 * walk + (0.52 + 0.7 * type) * work + 0.8 * kneel + 0.2 * fallen,
      0.08 + 0.1 * fallen,
      0.25 + 0.95 * run + 1.2 * work + 0.2 * kneel + 1.3 * fallen,
      0.25 * work + 1.3 * fallen * (1 - flank),
    );
    body.reach(
      0,
      0.62 + swing * 0.12 * walk + (0.45 - type) * work + 0.3 * kneel + (0.5 * flank - 0.66) * fallen,
      0.1 + (0.5 - 1.25 * flank) * fallen,
      1.05 - 0.2 * work - 0.6 * kneel - 0.85 * fallen,
      0.18,
    );

    root.position.set(p.x, (0.13 + 0.1 * flank) * fallen, p.z);
    // De costas no chão: a frente do corpo vira para cima.
    root.rotation.set(-1.52 * fallen, heading, 0, "YXZ");
    if (flank * fallen > 0) root.quaternion.multiply(TURN.setFromAxisAngle(UP, 1.42 * fallen));
    this.root.updateMatrixWorld(true);
    this.hold(p, fallen, swing * walk);
    this.pluck(pluck);

    // O nome, do mesmo tamanho na tela a média distância.
    const label = this.tag.sprite,
      size = T.MathUtils.clamp(distance * 0.085, 0.26, 0.95);
    label.scale.set(size * 4 * 0.62, size * 0.62, 1);
    const tall = 1.92 * this.scale * (1 - 0.23 * crouch - 0.3 * kneel);
    label.position.set(p.x, (tall + size * 0.32) * up + 0.75 * fallen, p.z);
    label.material.opacity = p.away ? 0.45 : 1;
  }

  /** Em que ponto do gesto ele está, e quanto o corpo vira para o crachá. */
  private plucking(p: MatePose, t: number, heading: number) {
    const { grab, card } = this,
      k = { arm: 0, held: 0, show: 0, stow: 0 };
    card.shown = false;
    let aim = 0;
    if (grab) {
      if (Number.isNaN(grab.at)) grab.at = t;
      const age = t - grab.at,
        { grip, show, look, end } = PLUCK;
      if (age < 0 || age > end || p.life !== "up") this.grab = undefined;
      else {
        k.arm = smooth(age, 0, 0.2) * (1 - smooth(age, end - 0.2, end));
        k.held = smooth(age, grip - 0.04, grip + 0.1);
        k.show = smooth(age, show - 0.1, show + 0.2) * (1 - smooth(age, look, look + 0.2));
        k.stow = smooth(age, look, look + 0.25);
        // Vira para onde ele estava, sem torcer mais do que a cintura deixa.
        const e = grab.from.elements,
          to = Math.atan2(e[12] - p.x, e[14] - p.z) - heading;
        aim =
          T.MathUtils.clamp(Math.atan2(Math.sin(to), Math.cos(to)), -0.8, 0.8) *
          (1 - smooth(age, show - 0.1, show + 0.25));
        card.shown = age < look + 0.2;
        card.taken = age >= grip;
        card.face = grab.face;
      }
    }
    this.turn = aim * k.arm;
    return k;
  }
  /** A mão esquerda vai até o crachá, traz para perto do rosto e guarda. */
  private pluck(k: ReturnType<Mate["plucking"]>) {
    const { body, grab, card, scale } = this;
    if (!grab || k.arm <= 0) return;
    const { torso, arms } = body;
    // O braço tem o seu alcance: mais longe que isso, o cartão vem até a mão.
    AT.set(0, CARD.middle, 0).applyMatrix4(grab.from);
    WORK.copy(arms[1].upper.position);
    torso.localToWorld(WORK);
    AT.sub(WORK).clampLength(0.2, 0.47 * scale).add(WORK);
    AT.lerp(torso.localToWorld(WORK.set(0.05, 0.4, 0.31)), k.show * (1 - k.stow));
    AT.lerp(torso.localToWorld(WORK.set(0.2, 0.08, 0.1)), k.stow);
    body.grasp(1, AT, UP, k.arm, [0.45, -1, 0.05]);
    // Aberta até chegar; depois, uma pinça: dedos atrás do cartão, polegar na frente.
    const curl = 0.1 + 0.16 * k.held;
    body.grab(1, 0.26 + (curl - 0.26) * k.arm, curl, 0.3 + 0.55 * k.held);
    if (!card.shown) return;
    card.at.copy(grab.from);
    if (!card.taken) return;
    body.root.updateMatrixWorld(true);
    const { p, q, s, m, x, y, z } = mix;
    grab.from.decompose(p[0], q[0], s[0]);
    // Preso pelo canto de baixo, com a foto virada para o rosto de quem pegou.
    arms[1].palm.localToWorld(AT.set(...PINCH));
    body.head.localToWorld(z.set(0, 0.02, 0.06)).sub(AT).normalize();
    x.crossVectors(UP, z).normalize();
    y.crossVectors(z, x);
    q[1].setFromRotationMatrix(m.makeBasis(x, y, z));
    // Some no bolso: encolhe só no fim, já atrás da mão.
    s[1].setScalar(SMALL * (1 - 0.9 * smooth(k.stow, 0.5, 1)));
    p[1].set(...CORNER).multiply(s[1]).applyQuaternion(q[1]);
    m.compose(p[1].subVectors(AT, p[1]), q[1], s[1]);
    // O caminho é o do meio do cartão, não o do gancho lá em cima.
    AT.set(0, CARD.middle, 0).applyMatrix4(grab.from);
    WORK.set(0, CARD.middle, 0).applyMatrix4(m);
    AT.lerp(WORK, k.held);
    q[0].slerp(q[1], k.held);
    s[0].lerp(s[1], k.held);
    p[0].set(0, CARD.middle, 0).multiply(s[0]).applyQuaternion(q[0]);
    card.at.compose(p[1].copy(AT).sub(p[0]), q[0], s[0]);
  }

  /** A mão direita fecha no cabo e a lanterna vai para onde ele olha. */
  private hold(p: MatePose, fallen: number, swing: number) {
    const { body, torch, scale } = this,
      { palm, upper, fore, hand } = body.arms[0],
      { curl, thumb, seat } = FIST.torch,
      tilt = p.pitch * (1 - fallen);
    FORWARD.set(
      -Math.sin(p.yaw) * Math.cos(tilt),
      Math.sin(tilt) + 0.12 * fallen,
      -Math.cos(p.yaw) * Math.cos(tilt),
    ).normalize();
    // O braço pende do ombro e o antebraço desce para a frente, abaixo da mira:
    // é assim que a palma fica para dentro e o polegar, para a frente.
    // No chão, a mão fica onde o braço caiu.
    palm.localToWorld(HANDLE.set(...seat));
    const ahead = 0.05 * swing - 0.12,
      out = 0.24 + 0.16 * Math.max(this.kneel, this.crouch),
      drop = Math.max(-1.45, tilt - SLOPE),
      sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw);
    body.torso.localToWorld(ELBOW.copy(upper.position));
    WORK.set(out * cos - ahead * sin, -1, -out * sin - ahead * cos)
      .normalize()
      .multiplyScalar(-fore.position.y * scale);
    ELBOW.add(WORK);
    // Do cotovelo ao vão do punho: o antebraço e meia mão, que já vai virando.
    AT.set(-sin * Math.cos(drop), Math.sin(drop), -cos * Math.cos(drop))
      .multiplyScalar((0.066 - hand.position.y) * scale)
      .add(ELBOW);
    HANDLE.lerp(AT, 1 - fallen);
    body.torso.worldToLocal(ELBOW).sub(upper.position);
    body.grasp(0, HANDLE, FORWARD, 1, [ELBOW.x, ELBOW.y, ELBOW.z], FIST.torch);
    body.grab(0, curl, curl[0], thumb);
    torch.group.position.copy(HANDLE);
    torch.group.scale.setScalar(this.scale);
    torch.group.quaternion.setFromUnitVectors(WORK.set(0, 0, 1), FORWARD);
    torch.lens.color.setHex(p.torch ? GLASS.on : GLASS.off);
    const { glow } = this;
    glow.position.copy(HANDLE).addScaledVector(FORWARD, (LENS + 0.012) * this.scale);
    glow.visible = p.torch;
  }
  /** Quanto o vidro da lanterna está virado para quem olha. */
  shine(eye: T.Vector3, power: number) {
    if (!this.glow.visible) return;
    WORK.copy(eye).sub(this.glow.position);
    FORWARD.set(0, 0, 1).applyQuaternion(this.torch.group.quaternion);
    const d = WORK.length(),
      facing = Math.max(0, WORK.dot(FORWARD) / d);
    this.glow.scale.setScalar(0.12 + 0.62 * facing ** 3 * Math.min(1.4, 0.5 + d * 0.08));
    this.glow.material.opacity = power * (0.25 + 0.75 * facing);
  }
  dispose() {
    this.owned.forEach((v) => v.dispose());
    this.tag.sprite.material.map?.dispose();
    this.tag.sprite.material.dispose();
    this.glow.material.dispose();
    this.torch.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
    this.root.removeFromParent();
  }
}

/** Os amigos no andar: corpos, nomes e a lanterna deles no corredor. */
export class Mates {
  readonly group = new T.Group();
  /** Ilumina os corpos; o corredor lê `beam` no próprio desenho dele. */
  readonly lamp = new T.SpotLight(
    0xd6dfd2,
    0,
    torchOptics.range,
    torchOptics.angle * 1.25,
    0.8,
    1.5,
  );
  /** O halo fraco da minha lanterna, que o chão já tem e os corpos não. */
  readonly spill = new T.SpotLight(
    0xd6dfd2,
    0,
    torchOptics.range,
    torchOptics.spill,
    1,
    1.5,
  );
  readonly beam: MateBeam = { at: new T.Vector4(), to: new T.Vector4(0, 0, -1, 1) };
  private halo = flare();
  private bodies = new Map<string, Mate>();
  private power = 0;
  private holder = "";

  constructor() {
    this.group.add(this.lamp, this.lamp.target, this.spill, this.spill.target);
  }
  /** O halo acompanha a lanterna que está na minha mão. */
  follow(torch: T.SpotLight) {
    const { spill } = this;
    spill.intensity = torch.intensity * 0.1;
    spill.position.copy(torch.position);
    spill.target.position.copy(torch.target.position);
    spill.target.updateMatrixWorld();
  }
  /** Todos em fila na frente da câmera, para a placa de vídeo conhecê-los. */
  parade(eye: Eye, away: number): MatePose[] {
    const x = eye.x - Math.sin(eye.yaw) * away,
      z = eye.z - Math.cos(eye.yaw) * away;
    return [...this.bodies].map(([id, { face }], i) => ({
      id,
      nick: "…",
      face,
      x: x + (i - 1) * 0.7 * Math.cos(eye.yaw),
      z: z - (i - 1) * 0.7 * Math.sin(eye.yaw),
      yaw: eye.yaw + Math.PI,
      pitch: 0,
      torch: true,
      quiet: false,
      running: false,
      busy: false,
      life: "up",
      away: false,
      raising: false,
    }));
  }
  /** Um amigo pegou o crachá que estava em `from`. */
  take(id: string, from: T.Matrix4, face: number) {
    this.bodies.get(id)?.take(from, face);
  }
  /** Os cartões que estão na mão de alguém agora. */
  cards(badges: Badges) {
    for (const { root, card } of this.bodies.values())
      if (root.visible && card.shown) badges.carry(card.at, card.face, card.taken);
  }
  /** Quem está na sala agora; troca o corpo de quem mudou de personagem. */
  cast(list: readonly { id: string; face: number }[]) {
    void rehearse(list.map(({ face }) => crew[face].id));
    let changed = false;
    for (const [id, mate] of this.bodies) {
      if (list.some((p) => p.id === id && p.face === mate.face)) continue;
      mate.dispose();
      this.bodies.delete(id);
      changed = true;
    }
    for (const { id, face } of list) {
      if (this.bodies.has(id)) continue;
      const mate = new Mate(face, this.halo);
      mate.root.visible = false;
      this.bodies.set(id, mate);
      this.group.add(mate.root);
      changed = true;
    }
    return changed;
  }
  /**
   * Um quadro. `hide` é de quem eu vejo pelos olhos; `power`, quanto as
   * lanternas acendem agora. Avisa `steps` quando alguém pisa.
   */
  update(
    list: readonly MatePose[],
    t: number,
    dt: number,
    eye: Eye,
    camera: T.Camera,
    power: number,
    hide: string,
    steps: (p: MatePose, distance: number) => void,
  ) {
    const sin = Math.sin(eye.yaw),
      cos = Math.cos(eye.yaw);
    let best: MatePose | undefined,
      near = Infinity;
    for (const [id, mate] of this.bodies) {
      const p = list.find((m) => m.id === id);
      if (!p || p.life === "out" || id === hide) {
        mate.root.visible = false;
        if (p) mate.step(p, dt);
        continue;
      }
      const dx = p.x - eye.x,
        dz = p.z - eye.z,
        d = Math.hypot(dx, dz);
      if (mate.step(p, dt)) steps(p, d);
      const depth = -dx * sin - dz * cos,
        clear = d < 34 && eye.seen(dx, dz, 0.6);
      if (p.torch && p.life !== "dying" && clear && d < near) {
        near = d;
        best = p;
      }
      // Quase dentro da câmera ele só taparia a tela até um dos dois se afastar.
      mate.root.visible = clear && depth > -1.6 && (d > 0.42 || p.life !== "up");
      if (!mate.root.visible) continue;
      mate.tag.write(p.nick, mate.hand.color);
      // De quem está no chão, o nome já vem no aviso de levantar.
      mate.tag.sprite.visible = d < 18 && p.life === "up";
      mate.pose(p, t, d);
      mate.shine(camera.position, power);
    }
    this.light(best, dt, power);
  }
  /** Só a lanterna do amigo mais perto ilumina: uma luz a mais, não três. */
  private light(p: MatePose | undefined, dt: number, power: number) {
    const mate = p && this.bodies.get(p.id);
    // Ao trocar de dono ela apaga e acende, em vez de saltar pelo corredor.
    const same = !!p && p.id === this.holder;
    if (!same && this.power < 0.04) this.holder = p?.id ?? "";
    this.power += (+same - this.power) * ease(dt, same ? 9 : 14);
    if (!p || !mate || !same) {
      this.beam.at.w = this.lamp.intensity = this.power < 0.04 ? 0 : this.lamp.intensity * (1 - ease(dt, 14));
      return;
    }
    const pitch = p.life === "up" ? p.pitch : 0.05,
      x = -Math.sin(p.yaw) * Math.cos(pitch),
      z = -Math.cos(p.yaw) * Math.cos(pitch),
      y = Math.sin(pitch),
      // A altura é a da lanterna dele; antes de aparecer, a de quem está em pé.
      high = mate.torch.group.position.y || 0.97 * mate.scale;
    // Da mão direita dele, um pouco à frente do corpo.
    const ax = p.x - Math.cos(p.yaw) * -0.22 + x * 0.5,
      az = p.z - Math.sin(p.yaw) * 0.22 + z * 0.5;
    let reach = 0.5;
    while (reach < torchOptics.range && open(index(ax + x * reach, az + z * reach)))
      reach += cell * 0.12;
    const force = this.power * power;
    this.beam.at.set(ax, high, az, (torchOptics.intensity / Math.PI) * 0.8 * force);
    this.beam.to.set(x, y, z, reach);
    this.lamp.position.set(ax, high, az);
    this.lamp.target.position.set(ax + x, high + y, az + z);
    this.lamp.target.updateMatrixWorld();
    this.lamp.intensity = torchOptics.intensity * 0.7 * force;
  }
  dispose() {
    for (const mate of this.bodies.values()) mate.dispose();
    this.bodies.clear();
    this.halo.dispose();
    this.lamp.dispose();
    this.spill.dispose();
    this.group.removeFromParent();
  }
}
