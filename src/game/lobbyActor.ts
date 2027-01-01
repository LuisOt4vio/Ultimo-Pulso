import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Member } from "./troupe";
import { roles, type Gaze, type Mood } from "./lobbyAgenda";
import { Foot, Player, ease, type Clip, type Library } from "./lobbyMotion";

/** Uma pessoa pronta para o palco, com as medidas do esqueleto em repouso. */
export interface Model {
  root: T.Object3D;
  dispose(): void;
}
const V = () => new T.Vector3();
const Q = () => new T.Quaternion();
const Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1);
const clamp = T.MathUtils.clamp;
/** Aproxima sem depender da taxa de quadros. */
const near = (a: number, b: number, speed: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-speed * dt));

interface Leg {
  thigh: T.Object3D;
  calf: T.Object3D;
  foot: T.Object3D;
  /** Altura do tornozelo com a sola no chão (m). */
  floor: number;
  /** Giro do pé em repouso, no mundo, e comprimentos da perna (m). */
  rest: T.Quaternion;
  long: [number, number];
  mark: Foot;
}
/**
 * O desenho de quem aparece ou some: a pessoa se desfaz em pó, sem placa
 * transparente nem troca de material. Quem saiu da tela fica apagado.
 */
function dusty(m: T.MeshStandardMaterial, look: Actor["look"]) {
  const hair = m.alphaToCoverage;
  m.onBeforeCompile = (shader) => {
    // Fio de cabelo não brilha como placa: sem isto, a luz de trás o deixa cinza.
    if (hair)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_physical_fragment>",
        "#include <lights_physical_fragment>\nmaterial.specularColor *= .3; material.specularF90 = .16;",
      );
    Object.assign(shader.uniforms, look);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDust;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvDust = (modelMatrix * vec4(transformed, 1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vDust;
uniform float gone, dim, veil;
float grain(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float cloud(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),f.x),mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),f.x),mix(grain(i+vec3(0,1,1)),grain(i+vec3(1,1,1)),f.x),f.y),f.z); }
float burn;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
burn = 0.;
if (gone > 0.) {
  float n = cloud(vDust * 48.) * .5 + cloud(vDust * 170.) * .5;
  float edge = gone * 1.5 - .25 + (vDust.y - .9) * .22 - n;
  if (edge > 0.) discard;
  burn = smoothstep(-.16, 0., edge);
}`,
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3,.6,.1))) * vec3(.8,.9,1.), dim * .55) * (1. - dim * .52);
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.05,.036,.022), burn * .85);
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.03,.0225,.0145), veil);`,
      );
  };
  m.customProgramCacheKey = () => (hair ? "palco-fio" : "palco");
}

export class Actor {
  /** Onde a pessoa está e para onde o corpo aponta. */
  readonly place = new T.Group();
  readonly look = { gone: { value: 1 }, dim: { value: 0 }, veil: { value: 0 } };
  readonly player: Player;
  /** Onde os pés estão, para a sombra de contato. */
  readonly feet: T.Vector3[] = [V(), V()];
  readonly phone: T.Mesh;
  mood: Mood = "calmo";
  gaze: Gaze = "livre";
  /** Ponto do mundo para onde olhar, dado pelo palco a cada quadro. */
  readonly target = V();
  /** De 0 a 1: quanto a cabeça segue o olhar em vez do gesto. */
  private follow = 0;
  private yaw = 0;
  private pitch = 0;
  private eyeYaw = 0;
  private eyePitch = 0;
  private dart = [0, 0, 0];
  private blink = 2;
  private closed = 0;
  private drop = 0;
  private time = Math.random() * 50;
  private face: Record<string, number> = {};
  private skins: T.Mesh[] = [];
  private own: { dispose(): void }[] = [];
  private bones: (T.Object3D | undefined)[];
  private hip: T.Object3D;
  private neck: T.Object3D;
  private head: T.Object3D;
  private eyes: { bone: T.Object3D; rest: T.Quaternion }[] = [];
  private headRest = Q();
  private legs: Leg[];
  private size: number;
  private tall: number;
  private grip: T.Object3D[];

  constructor(
    readonly who: Member,
    model: Model,
    library: Library,
  ) {
    const body = clone(model.root);
    this.place.add(body);
    const bone = new Map<string, T.Object3D>();
    body.traverse((o) => {
      if (o.name.startsWith("Bip01")) bone.set(o.name, o);
      if (!(o as T.Mesh).isMesh) return;
      const mesh = o as T.Mesh;
      // A caixa da malha é a da pose em T: fora dela a pessoa sumiria.
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const copy = (m: T.Material) => {
        const c = m.clone() as T.MeshStandardMaterial;
        dusty(c, this.look);
        this.own.push(c);
        return c;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(copy)
        : copy(mesh.material);
      this.skins.push(mesh);
    });
    // As partes do corpo dividem um só esqueleto: uma conta por quadro, não sete.
    const [lead, ...rest] = this.skins as T.SkinnedMesh[];
    for (const m of rest) {
      if (!m.skeleton || m.skeleton.bones.length !== lead.skeleton.bones.length) continue;
      if (m.skeleton.boneInverses.some((x, i) => !x.equals(lead.skeleton.boneInverses[i]))) continue;
      m.skeleton.dispose();
      m.skeleton = lead.skeleton;
    }
    const must = (name: string) => {
      const b = bone.get("Bip01" + name);
      if (!b) throw new Error(`${who}: sem o osso Bip01${name}`);
      return b;
    };
    this.bones = library.bones.map((n) => bone.get(n));
    this.hip = must("");
    this.neck = must("_Neck");
    this.head = must("_Head");
    body.updateMatrixWorld(true);
    this.head.getWorldQuaternion(this.headRest);
    for (const s of ["_LEye", "_REye"]) {
      const b = bone.get("Bip01" + s);
      if (b) this.eyes.push({ bone: b, rest: b.getWorldQuaternion(Q()) });
    }
    this.size = this.hip.parent!.getWorldScale(V()).y;
    this.tall = this.hip.position.y;
    this.legs = ["L", "R"].map((s) => {
      const thigh = must(`_${s}_Thigh`),
        calf = must(`_${s}_Calf`),
        foot = must(`_${s}_Foot`),
        [a, b, c] = [thigh, calf, foot].map((o) => o.getWorldPosition(V()));
      return {
        thigh,
        calf,
        foot,
        floor: c.y,
        rest: foot.getWorldQuaternion(Q()),
        long: [a.distanceTo(b), b.distanceTo(c)],
        mark: new Foot(),
      };
    });
    this.player = new Player(library.bones.length);

    // O celular de quem saiu da tela: entre o polegar e os dedos, virado para o rosto.
    const shell = new T.MeshStandardMaterial({ color: 0x17181a, roughness: 0.35 }),
      screen = new T.MeshBasicMaterial({ color: 0x6f7c84 }),
      shape = new T.BoxGeometry(0.071, 0.146, 0.008);
    this.phone = new T.Mesh(shape, [shell, shell, shell, shell, screen, shell]);
    this.own.push(shell, screen, shape);
    this.phone.visible = false;
    this.place.add(this.phone);
    this.grip = ["", "_Finger02", "_Finger11", "_Finger21", "_Finger31"].map((n) =>
      must("_R" + (n || "_Hand")),
    );
  }
  private hold() {
    const [hand, thumb, ...fingers] = this.grip.map((b) => b.getWorldPosition(V())),
      mid = V();
    for (const f of fingers) mid.addScaledVector(f, 1 / fingers.length);
    const long = mid.clone().sub(hand).normalize(),
      face = this.eyesAt(V()).sub(mid).normalize(),
      side = long.clone().cross(face).normalize();
    long.copy(face).cross(side);
    this.phone.quaternion
      .setFromRotationMatrix(new T.Matrix4().makeBasis(side, long, face))
      .premultiply(this.place.getWorldQuaternion(Q()).invert());
    this.place.worldToLocal(
      this.phone.position.copy(mid).lerp(thumb, 0.4).addScaledVector(long, 0.018),
    );
  }

  play(clip: Clip | undefined, options?: Parameters<Player["play"]>[1]) {
    if (clip) this.player.play(clip, options);
  }
  cast(on: boolean) {
    for (const m of this.skins) m.castShadow = on;
  }
  /** O alto da cabeça, no mundo. */
  crown(out: T.Vector3) {
    return this.head.getWorldPosition(out).add(new T.Vector3(0, this.who === "bento" ? 0.27 : 0.21, 0));
  }
  eyesAt(out: T.Vector3) {
    return this.head.getWorldPosition(out).add(new T.Vector3(0, 0.1, 0));
  }
  /** Mudou de lugar de uma vez (apareceu aqui): os pés começam do zero. */
  settle() {
    for (const l of this.legs) l.mark.reset();
    this.drop = 0;
  }

  step(dt: number, calm: boolean) {
    this.time += dt;
    const pose = this.player.step(dt);
    this.bones.forEach((b, i) => b?.quaternion.fromArray(pose, i * 4));
    const at = pose.length - 3,
      // O gesto foi gravado por atores de outra altura.
      scale = this.tall / (roles[this.who].rest[0].startsWith("m") ? 89.52 : 92.3);
    this.hip.position.set(
      pose[at] * scale,
      pose[at + 1] * scale - this.drop / this.size,
      pose[at + 2] * scale,
    );
    this.place.updateMatrixWorld(true);
    this.walkOn(dt);
    this.watch(dt, calm);
    this.express(dt);
    if (this.phone.visible) this.hold();
  }

  private walkOn(dt: number) {
    const wish = this.legs.map((l, i) => {
      const p = l.foot.getWorldPosition(V()),
        q = l.foot.getWorldQuaternion(Q()),
        ahead = Z.clone().applyQuaternion(q.clone().multiply(l.rest.clone().invert())),
        yaw = Math.atan2(ahead.x, ahead.z);
      l.mark.step(
        dt,
        [p.x, p.y, p.z],
        yaw,
        this.player.footing(i as 0 | 1),
        l.floor,
        this.legs[1 - i].mark.stepping,
      );
      return { q, yaw };
    });
    // Se alguma perna não alcança o pé, o quadril desce um pouco.
    let need = 0;
    const hips = this.legs.map((l) => l.thigh.getWorldPosition(V()));
    this.legs.forEach((l, i) => {
      const reach = (l.long[0] + l.long[1]) * 0.9985,
        flat = Math.hypot(hips[i].x - l.mark.at[0], hips[i].z - l.mark.at[2]),
        high = hips[i].y + this.drop - l.mark.at[1];
      need = Math.max(need, high - Math.sqrt(Math.max(0, reach * reach - flat * flat)));
    });
    this.drop = near(this.drop, clamp(need, 0, 0.12), 12, dt);
    this.legs.forEach((l, i) => {
      const { q, yaw } = wish[i],
        goal = new T.Vector3().fromArray(l.mark.at);
      q.premultiply(Q().setFromAxisAngle(Y, l.mark.yaw - yaw));
      // Sola chapada no chão enquanto apoia.
      reach(l, goal, q);
      this.feet[i].copy(goal).setY(goal.y - l.floor);
    });
  }

  private watch(dt: number, calm: boolean) {
    const own = this.gaze === "gesto" || this.player.stride > 0.5;
    this.follow = near(this.follow, own ? 0.18 : this.gaze === "livre" ? 0.55 : 0.85, 3.2, dt);
    this.head.updateWorldMatrix(true, false);
    const eye = this.eyesAt(V()),
      dir = this.target.clone().sub(eye).normalize(),
      // No referencial do corpo.
      local = dir.clone().applyQuaternion(this.place.getWorldQuaternion(Q()).invert()),
      wantYaw = clamp(Math.atan2(local.x, local.z), -1.15, 1.15),
      wantPitch = clamp(-Math.asin(clamp(local.y, -1, 1)), -0.4, 0.5);
    this.yaw = near(this.yaw, wantYaw, 3.4, dt);
    this.pitch = near(this.pitch, wantPitch, 3.4, dt);
    // Para onde a cabeça já aponta por causa do gesto.
    const now = Z.clone()
        .applyQuaternion(this.head.getWorldQuaternion(Q()).multiply(this.headRest.clone().invert()))
        .applyQuaternion(this.place.getWorldQuaternion(Q()).invert()),
      is = Math.atan2(now.x, now.z),
      up = -Math.asin(clamp(now.y, -1, 1)),
      dy = clamp((this.yaw - is) * this.follow, -0.95, 0.95),
      dp = clamp((this.pitch - up) * this.follow * 0.8, -0.4, 0.4),
      base = this.place.getWorldQuaternion(Q());
    for (const [b, share] of [
      [this.neck, 0.45],
      [this.head, 0.55],
    ] as const) {
      const spin = base
        .clone()
        .multiply(Q().setFromEuler(new T.Euler(dp * share, dy * share, 0, "YXZ")))
        .multiply(base.clone().invert());
      turnWorld(b, spin);
    }
    // Os olhos chegam antes da cabeça e dão os pulinhos de quem está vivo.
    this.dart[2] -= dt;
    if (this.dart[2] < 0) {
      const wide = this.gaze === "livre" || this.gaze === "gesto" ? 0.16 : 0.035;
      this.dart = calm
        ? [0, 0, 3]
        : [
            (Math.random() - 0.5) * 2 * wide,
            (Math.random() - 0.5) * wide,
            0.35 + Math.random() * 1.9,
          ];
      if (Math.abs(this.dart[0]) > 0.1 && Math.random() < 0.4) this.blink = Math.min(this.blink, 0.02);
    }
    this.head.updateWorldMatrix(true, false);
    const delta = this.head.getWorldQuaternion(Q()).multiply(this.headRest.clone().invert()),
      view = dir.applyQuaternion(delta.clone().invert()),
      free = this.gaze === "gesto" || this.gaze === "livre" ? 0.35 : 1,
      ey = clamp(Math.atan2(view.x, view.z) * free + this.dart[0], -0.42, 0.42),
      ep = clamp(-Math.asin(clamp(view.y, -1, 1)) * free + this.dart[1], -0.22, 0.3);
    this.eyeYaw = near(this.eyeYaw, ey, 26, dt);
    this.eyePitch = near(this.eyePitch, ep, 26, dt);
    const roll = Q().setFromEuler(new T.Euler(this.eyePitch, this.eyeYaw, 0, "YXZ"));
    for (const e of this.eyes)
      e.bone.quaternion
        .copy(this.headRest)
        .invert()
        .multiply(roll)
        .multiply(e.rest);
  }

  private express(dt: number) {
    const t = this.time,
      want: Record<string, number> = {},
      clip = this.player.clip,
      near01 = clip ? this.player.time / clip.length : 0;
    this.blink -= dt;
    if (this.blink < 0) {
      this.closed = 1;
      this.blink = Math.random() < 0.14 ? 0.24 : 1.8 + Math.random() * 3.8;
    }
    this.closed = Math.max(0, this.closed - dt / 0.17);
    const lid = Math.sin(Math.PI * Math.min(1, this.closed)),
      droop = clamp(this.eyePitch * 0.9, 0, 0.22);
    let shut = Math.max(lid, droop);
    if (this.mood === "ri") {
      const gust = 0.5 + 0.5 * Math.sin(t * 2.1 + Math.sin(t * 0.9) * 2);
      want.sorriE = want.sorriD = 0.62 + 0.2 * gust;
      want.apertaE = want.apertaD = 0.32 + 0.2 * gust;
      want.boca = /\.(ri|vibra)/.test(clip?.name ?? "") ? 0.16 + 0.2 * gust * Math.abs(Math.sin(t * 11)) : 0.03;
    } else if (this.mood === "fala") {
      // Frases com pausas; sílabas de tamanhos diferentes.
      const phrase = ease(clamp(Math.sin(t * 1.25 + Math.sin(t * 0.43) * 1.7) * 2.6 + 1.5, 0, 1)),
        beat = Math.abs(Math.sin(t * 8.3 + Math.sin(t * 3.1) * 1.3)),
        kind = Math.sin(t * 5.3) + Math.sin(t * 3.7);
      want.falaA = phrase * beat * (kind > 0.4 ? 0.62 : 0.16);
      want.falaE = phrase * beat * (kind < -0.4 ? 0.55 : 0.12);
      want.falaO = phrase * beat * (Math.abs(kind) <= 0.4 ? 0.6 : 0.08);
      want.boca = phrase * beat * 0.14;
      want.testaSobe = 0.28 * ease(Math.sin(t * 0.9) * 1.5);
      want.sorriE = want.sorriD = 0.14;
    } else if (this.mood === "sono") {
      shut = Math.max(shut, 0.22);
      if (/boceja/.test(clip?.name ?? "")) {
        const yawn = ease(clamp(1.9 - Math.abs(near01 - 0.5) * 6.4, 0, 1));
        want.boca = yawn * 0.85;
        want.testaSobe = yawn * 0.5;
        shut = Math.max(shut, yawn * 0.9);
      }
    } else if (this.mood === "esforco") {
      want.apertaE = want.apertaD = 0.35;
      want.testaBaixaE = want.testaBaixaD = 0.25;
      want.bico = 0.12;
    } else if (this.mood === "atento") {
      want.testaSobe = 0.18 + 0.14 * Math.sin(t * 0.7);
      want.sorriE = 0.1;
      want.sorriD = 0.06;
    } else {
      want.sorriE = 0.1 + 0.06 * Math.sin(t * 0.31);
      want.sorriD = 0.08 + 0.06 * Math.sin(t * 0.27 + 1);
      want.testaBaixaD = 0.05 + 0.05 * Math.sin(t * 0.4);
    }
    for (const k of new Set([...Object.keys(this.face), ...Object.keys(want)]))
      this.face[k] = near(this.face[k] ?? 0, want[k] ?? 0, /fala|boca/.test(k) ? 20 : 5, dt);
    this.face.piscaE = this.face.piscaD = shut;
    for (const m of this.skins) {
      const names = m.morphTargetDictionary,
        power = m.morphTargetInfluences;
      if (names && power)
        for (const k in this.face)
          if (k in names) power[names[k]] = this.face[k];
    }
  }
  dispose() {
    this.place.removeFromParent();
    this.own.forEach((o) => o.dispose());
    this.place.traverse((o) => (o as T.SkinnedMesh).skeleton?.dispose());
  }
}

/** Gira um osso no mundo, sem mexer nos outros eixos da pose. */
function turnWorld(b: T.Object3D, spin: T.Quaternion) {
  b.parent!.updateWorldMatrix(true, false);
  const up = b.parent!.getWorldQuaternion(Q());
  b.quaternion.copy(up.clone().invert().multiply(spin).multiply(up).multiply(b.quaternion));
  b.updateMatrixWorld(true);
}
/** Dobra a perna para o tornozelo chegar em `goal`, com o pé virado como `turn`. */
function reach(l: Leg, goal: T.Vector3, turn: T.Quaternion) {
  const hip = l.thigh.getWorldPosition(V()),
    knee = l.calf.getWorldPosition(V()),
    foot = l.foot.getWorldPosition(V()),
    [a, b] = l.long,
    d = clamp(hip.distanceTo(goal), Math.abs(a - b) + 0.01, (a + b) * 0.9995),
    up = hip.clone().sub(knee).normalize(),
    down = foot.clone().sub(knee).normalize(),
    is = Math.acos(clamp(up.dot(down), -1, 1)),
    be = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)),
    calf = l.calf.getWorldQuaternion(Q()),
    thigh = l.thigh.getWorldQuaternion(Q()),
    root = l.thigh.parent!.getWorldQuaternion(Q()),
    // O joelho só dobra em torno do próprio eixo.
    hinge = Z.clone().applyQuaternion(calf),
    bend = Q().setFromAxisAngle(hinge, be - is),
    lower = foot.sub(knee).applyQuaternion(bend).add(knee),
    swing = Q().setFromUnitVectors(
      lower.sub(hip).normalize(),
      goal.clone().sub(hip).normalize(),
    ),
    newThigh = swing.clone().multiply(thigh),
    newCalf = swing.clone().multiply(bend).multiply(calf);
  l.thigh.quaternion.copy(root.invert().multiply(newThigh));
  l.calf.quaternion.copy(newThigh.invert().multiply(newCalf));
  l.foot.quaternion.copy(newCalf.invert().multiply(turn));
  l.thigh.updateMatrixWorld(true);
}
