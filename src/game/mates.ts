import * as T from "three";
import { FIST, HOLLOW, person, type Person } from "./actors";
import { crew, type Hand } from "./crew";
import { cell, index, open } from "./maze";
import { rehearse } from "./troupe";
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

/** A lanterna de mão: cabo que cabe no punho, cabeça mais larga e o vidro. */
function lantern() {
  const group = new T.Group(),
    grip = new T.CylinderGeometry(FIST.thick.radius, FIST.thick.radius, 0.17, 10),
    head = new T.CylinderGeometry(0.027, 0.016, 0.06, 14),
    glass = new T.CircleGeometry(0.023, 14),
    dark = new T.MeshStandardMaterial({
      color: 0x24272a,
      roughness: 0.55,
      metalness: 0.5,
    }),
    lens = new T.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false }),
    // Ao longo de +Z: é para lá que ela aponta.
    body = new T.Mesh(grip.rotateX(Math.PI / 2), dark),
    cap = new T.Mesh(head.rotateX(Math.PI / 2).translate(0, 0, 0.11), dark),
    eye = new T.Mesh(glass.translate(0, 0, 0.1405), lens);
  group.add(body, cap, eye);
  return { group, lens };
}

class Mate {
  readonly root = new T.Group();
  readonly body: Person;
  readonly hand: Hand;
  readonly tag = tag();
  readonly torch = lantern();
  readonly glow: T.Sprite;
  private owned: { dispose(): void }[] = [];
  private phase = Math.random() * 6;
  private pace = 0;
  private crouch = 0;
  private kneel = 0;
  private fallen = 0;
  private work = 0;
  private far = false;
  private x = NaN;
  private z = NaN;
  face: number;

  constructor(face: number, halo: T.Texture) {
    this.face = face;
    this.hand = crew[face];
    this.body = person((v) => (this.owned.push(v), v), {
      who: this.hand.id,
      curl: 0.3,
      scale: this.hand.scale,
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

  pose(p: MatePose, t: number, distance: number) {
    const { body, fallen, kneel, crouch, work } = this,
      { hips, torso, neck, head, legs } = body,
      up = 1 - fallen,
      run = Math.min(1, Math.max(0, (this.pace - 4.4) / 3.2)),
      walk = Math.min(1, this.pace / 3.6),
      swing = Math.sin(this.phase),
      breath = Math.sin(t * (1.5 + run * 2) + this.phase * 0.1);
    const far = distance > 8;
    if (far !== this.far) body.lighten((this.far = far));

    body.walk(this.phase, walk * (1 + 0.45 * run) * up);
    for (const [i, { thigh, shin, foot }] of legs.entries()) {
      // Agachado, ajoelhado num joelho só, ou largado no chão.
      thigh.rotation.x += -0.62 * crouch - (i ? 0.05 : 1.45) * kneel;
      shin.rotation.x += 1.12 * crouch + (i ? 1.5 : 1.45) * kneel;
      foot.rotation.x += -0.5 * crouch + (i ? 0.7 : 0) * kneel + 0.45 * fallen;
      thigh.rotation.z = (i ? 1 : -1) * 0.1 * fallen;
      thigh.rotation.x -= (i ? 0.12 : 0.5) * fallen;
      shin.rotation.x += (i ? 0.2 : 0.95) * fallen;
    }
    body.ground();
    if (kneel > 0) hips.position.y += (0.5 - hips.position.y) * kneel;
    hips.rotation.y = 0.1 * swing * walk * up;
    torso.rotation.set(
      0.05 * walk + 0.13 * run + 0.42 * crouch + 0.55 * kneel + 0.12 * work,
      -0.16 * swing * walk * up,
      0.02 * swing * walk,
    );
    body.breathe(1 + 0.012 * breath);
    neck.rotation.x = 0;
    head.rotation.set(
      T.MathUtils.clamp(-p.pitch * 0.55, -0.45, 0.45) * up -
        torso.rotation.x * 0.7 +
        0.12 * work,
      0.1 * swing * walk * up + 0.35 * fallen,
      0.02 * Math.sin(t * 0.6 + this.phase),
    );

    // Esquerdo solto; os dois sobem no painel e descem até quem caiu.
    const type = Math.sin(t * 7.3 + this.phase) * 0.16;
    body.reach(
      1,
      0.08 - swing * 0.55 * walk + (1.02 + type) * work + 0.95 * kneel - 0.1 * fallen,
      0.08 + 0.35 * fallen,
      0.25 + 0.95 * run + 0.75 * work + 0.2 * kneel + 0.5 * fallen,
      0.25 * work,
    );
    body.reach(
      0,
      0.62 + swing * 0.12 * walk + (0.45 - type) * work + 0.3 * kneel - 0.4 * fallen,
      0.1 + 0.5 * fallen,
      1.05 - 0.2 * work - 0.6 * kneel - 0.5 * fallen,
      0.18,
    );

    const { root } = body;
    root.position.set(p.x, 0.13 * fallen, p.z);
    // De costas no chão: a frente do corpo vira para cima.
    root.rotation.set(-1.52 * fallen, p.yaw + Math.PI, 0, "YXZ");
    this.root.updateMatrixWorld(true);
    this.hold(p, fallen);

    // O nome, do mesmo tamanho na tela a média distância.
    const label = this.tag.sprite,
      size = T.MathUtils.clamp(distance * 0.085, 0.26, 0.95);
    label.scale.set(size * 4 * 0.62, size * 0.62, 1);
    label.position.set(p.x, (2.12 * this.hand.scale + size * 0.2) * up + 0.75 * fallen, p.z);
    label.material.opacity = p.away ? 0.45 : 1;
  }

  /** A mão direita fecha no cabo e a lanterna vai para onde ele olha. */
  private hold(p: MatePose, fallen: number) {
    const { body, torch } = this,
      { palm } = body.arms[0],
      tilt = p.pitch * (1 - fallen);
    FORWARD.set(
      -Math.sin(p.yaw) * Math.cos(tilt),
      Math.sin(tilt) + 0.12 * fallen,
      -Math.cos(p.yaw) * Math.cos(tilt),
    ).normalize();
    // Onde a mão já está, pela pose do braço; o punho só gira para o cabo.
    palm.localToWorld(HANDLE.set(...HOLLOW));
    if (this.far) {
      body.grab(0, FIST.thick.curl, FIST.thick.curl, FIST.thick.thumb);
    } else {
      body.grasp(0, HANDLE, FORWARD);
      body.grab(0, FIST.thick.curl, FIST.thick.curl, FIST.thick.thumb);
    }
    torch.group.position.copy(HANDLE).addScaledVector(FORWARD, 0.012);
    torch.group.quaternion.setFromUnitVectors(WORK.set(0, 0, 1), FORWARD);
    torch.lens.color.setHex(p.torch ? 0xfff4d6 : 0x20231f);
    const { glow } = this;
    glow.position.copy(torch.group.position).addScaledVector(FORWARD, 0.17);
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
      // De quem está no chão aqui do lado, o nome já vem no aviso de levantar.
      mate.tag.sprite.visible = d < 18 && (p.life === "up" || d > 2.4);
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
      high = p.life === "up" ? (p.quiet ? 0.95 : 1.24) : 0.16;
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
