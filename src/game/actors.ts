import * as T from "three";
import type { Vec } from "./cast";
import { flesh } from "./flesh";
import {
  bound,
  fingers,
  first,
  clench,
  fold,
  jointsOf,
  LOOSE,
  mold,
  rest,
  skeleton,
  strike,
  type Role,
  type Sleeve,
  type Curl,
} from "./troupe";

/** Registra o que precisa ser solto quando a cena acaba. */
type Own = <V extends { dispose(): void }>(v: V) => V;

export interface Look {
  who: Role;
  /** Íris acesas: cor do olho direito e do esquerdo dela. */
  lit?: { right?: number; left?: number };
  /** Multiplica a pele; quem dormiu demais ou morreu perde a cor. */
  pallor?: number;
  /** Força da fresta do capacete. */
  lamp?: number;
  /** Dedos: 0 abertos, 1 fechados. */
  curl?: number;
  scale?: number;
  /** Só é visto através de água ou vidro sujo: dispensa poro e trama. */
  murky?: boolean;
}
/** Fechados por fora, sem cabelo solto nem barra de casaco: o avesso não aparece. */
const CLOSED: readonly Role[] = ["guard", "tankman", "tankwoman"];
/** O olho de vidro da Kai, no lado esquerdo dela. */
const GLASS = 0x3fe8ff;
const lamp = (to: T.Vector4, color?: number) => {
  if (color === undefined) return void to.set(0, 0, 0, 0);
  const c = new T.Color(color);
  to.set(c.r, c.g, c.b, 1);
};
function skinOf(own: Own, look: Pick<Look, "who" | "lit" | "pallor" | "lamp" | "murky">) {
  const { material, mood } = flesh(undefined, look.murky, look.who);
  // Pintar o avesso de um corpo fechado só gastaria a placa à toa. Cabelo e barra
  // de casaco são folhas soltas, vistas dos dois lados.
  material.side = CLOSED.includes(look.who) ? T.FrontSide : T.DoubleSide;
  own(material);
  lamp(mood.right, look.lit?.right);
  lamp(mood.left, look.lit?.left ?? (look.who === "kai" ? GLASS : undefined));
  if (look.pallor !== undefined) mood.skin.setHex(look.pallor);
  mood.lamp.setScalar(look.lamp ?? 1);
  return { material, mood };
}
/** Veste a malha no esqueleto, que precisa estar na pose de montagem. */
function dress(
  own: Own,
  root: T.Object3D,
  bones: T.Bone[],
  geo: T.BufferGeometry,
  material: T.Material,
  /** Da malha para cada osso, quando a pessoa já traz isso pronto. */
  ready?: T.Matrix4[],
) {
  root.updateMatrixWorld(true);
  const mesh = new T.SkinnedMesh(geo, material),
    back = root.matrixWorld.clone().invert(),
    inverses =
      ready ??
      bones.map((b) =>
        new T.Matrix4().multiplyMatrices(back, b.matrixWorld).invert(),
      );
  mesh.bind(own(new T.Skeleton(bones, inverses)), new T.Matrix4());
  mesh.castShadow = mesh.receiveShadow = !material.transparent;
  // A pose muda sempre: a esfera de recorte da pose de montagem não serve.
  mesh.frustumCulled = false;
  root.add(mesh);
  return mesh;
}

/** Abertura do braço solto: sem ela a mão entra no quadril e no jaleco. */
const SPREAD = 0.2;
export type Person = ReturnType<typeof person>;
/**
 * Uma pessoa inteira. Braço e perna 0 são os DIREITOS dela (-X, porque ela olha
 * para +Z) e 1 são os ESQUERDOS (+X).
 */
export function person(own: Own, look: Look) {
  const root = new T.Group(),
    joints = jointsOf(look.who),
    rig = skeleton(root, joints),
    { hips, torso, neck, head, arms, legs } = rig,
    [a, b] = rig.reach;
  const { material, mood } = skinOf(own, look);
  strike(rig, joints);
  const mesh = dress(own, root, rig.bones, mold(look.who), material, bound(look.who));
  rest(rig);
  root.scale.setScalar(look.scale ?? 1);
  // Os meios-ossos seguem os ossos inteiros toda vez que a pose é lida.
  const update = root.updateMatrixWorld;
  root.updateMatrixWorld = function (force) {
    rig.follow();
    update.call(this, force);
  };
  const whole = mesh.geometry,
    light = mold(look.who, true);
  const grab = (i: number, amount: Curl, index = first(amount), thumb = first(amount)) =>
    fold(arms[i].digits, amount, index, thumb);
  if (look.curl !== undefined) for (const i of [0, 1]) grab(i, look.curl);
  const { hips: waist, knee, hip, ankle } = rig.body,
    thighLong = hip[1] - knee[1],
    shinLong = knee[1] - ankle[1];
  /** Assenta o quadril para o pé mais baixo tocar o chão. */
  const ground = () => {
    const down = legs.map(({ thigh, shin }) => {
      const t = thigh.rotation.x,
        k = t + shin.rotation.x;
      return thighLong * Math.cos(t) + shinLong * Math.cos(k);
    });
    hips.position.y =
      waist - (thighLong + shinLong) + Math.max(...down);
  };
  return {
    root,
    mesh,
    mood,
    hips,
    torso,
    neck,
    head,
    arms,
    legs,
    grab,
    ground,
    /** Altura do quadril em pé, da qual saem as outras poses. */
    waist,
    /** Malha leve para quem está longe; as duas dividem os mesmos vértices. */
    lighten(on: boolean) {
      mesh.geometry = on ? light : whole;
    },
    /** Enche o peito sem inchar a cabeça nem os braços. */
    breathe(x: number, y = x, z = x) {
      torso.scale.set(x, y, z);
      for (const o of torso.children) o.scale.set(1 / x, 1 / y, 1 / z);
    },
    /** Braço 0 (direito) ou 1: levantar para a frente, abrir, dobrar, cruzar. */
    reach(i: number, up: number, out = 0.08, bend = 0.15, twist = 0) {
      const { upper, fore, hand } = arms[i],
        side = i ? 1 : -1,
        // Quanto mais o braço sobe, menos o corpo atrapalha.
        hang = Math.max(0, Math.cos(up));
      upper.rotation.set(-up, -side * twist, side * (out + SPREAD * hang));
      fore.rotation.set(-bend, 0, -side * 0.1 * hang * Math.exp(-bend));
      hand.rotation.set(0, -side * LOOSE, 0);
    },
    /**
     * Leva a palma até `at` (no mundo), dobrando o cotovelo, com a mão aberta
     * virada para a frente do corpo e os dedos para cima. `k` mistura com a
     * pose que o braço já tinha.
     */
    palm(i: number, at: T.Vector3, k = 1) {
      const { upper, fore, hand } = arms[i],
        side = i ? 1 : -1;
      if (k <= 0) return;
      root.updateMatrixWorld(true);
      // O punho fica atrás e abaixo da palma.
      const wrist = new T.Vector3(0, -0.06, -0.021)
          .applyQuaternion(root.quaternion)
          .add(at),
        to = torso.worldToLocal(wrist).sub(upper.position),
        far = Math.min(a + b - 0.004, Math.max(0.08, to.length())),
        bend =
          Math.PI - Math.acos((a * a + b * b - far * far) / (2 * a * b)),
        rest = new T.Vector3(0, -a - b * Math.cos(bend), b * Math.sin(bend)),
        was = upper.quaternion.clone(),
        aim = new T.Quaternion().setFromUnitVectors(
          rest.normalize(),
          to.normalize(),
        );
      upper.quaternion.copy(was.slerp(aim, k));
      fore.rotation.x += (-bend - fore.rotation.x) * k;
      fore.rotation.z *= 1 - k;
      upper.updateMatrixWorld(true);
      // Dorso para trás, dedos para cima, polegar para o meio do corpo.
      const flat = new T.Matrix4().makeBasis(
          new T.Vector3(0, 0, -side),
          new T.Vector3(0, -1, 0),
          new T.Vector3(-side, 0, 0),
        ),
        want = new T.Quaternion().setFromRotationMatrix(flat),
        base = new T.Quaternion();
      // Contado do corpo, não do mundo: assim vale também para um reflexo.
      for (let o: T.Object3D = fore; o !== root; o = o.parent!)
        base.premultiply(o.quaternion);
      hand.quaternion.slerp(base.invert().multiply(want), k);
      grab(i, 0.26 * (1 - k) + 0.03 * k);
    },
    /**
     * Leva o punho até `wrist` com o cotovelo para o lado de `elbow` (os dois
     * no mundo) e a mão em linha com o antebraço: é como um golpe gravado chega.
     */
    bend(i: number, wrist: T.Vector3, elbow: T.Vector3, k = 1) {
      if (k <= 0) return;
      const { upper, fore, hand } = arms[i];
      root.updateMatrixWorld(true);
      const to = torso.worldToLocal(wrist.clone()).sub(upper.position),
        pole = torso.worldToLocal(elbow.clone()).sub(upper.position),
        far = Math.min(a + b - 0.004, Math.max(0.12, to.length())),
        open = (a * a + far * far - b * b) / (2 * a * far);
      to.normalize();
      const out = pole.addScaledVector(to, -pole.dot(to)).normalize(),
        up = to
          .clone()
          .multiplyScalar(-open)
          .addScaledVector(out, -Math.sqrt(1 - open * open)),
        front = to.addScaledVector(up, -to.dot(up)).normalize();
      upper.quaternion.slerp(
        new T.Quaternion().setFromRotationMatrix(
          new T.Matrix4().makeBasis(new T.Vector3().crossVectors(up, front), up, front),
        ),
        k,
      );
      fore.quaternion.slerp(
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(1, 0, 0),
          Math.acos((a * a + b * b - far * far) / (2 * a * b)) - Math.PI,
        ),
        k,
      );
      hand.quaternion.slerp(new T.Quaternion(), k);
    },
    /**
     * Fecha a mão em volta de algo: o vão do punho vai até `at` e o que ela
     * segura corre por `along` (os dois no mundo), saindo pelo lado do polegar.
     * `elbow` diz para onde o cotovelo pende, no espaço do tronco; `how`, por
     * onde e com que viés o que ela segura cruza a palma (FIST.torch).
     */
    grasp(
      i: number,
      at: T.Vector3,
      along: T.Vector3,
      k = 1,
      elbow: Vec = [i ? 0.5 : -0.5, -1, -0.15],
      how: { slant: number; seat: Readonly<Vec> } = { slant: 0, seat: HOLLOW },
    ) {
      if (k <= 0) return;
      const { upper, fore, hand, palm } = arms[i],
        side = i ? 1 : -1;
      root.updateMatrixWorld(true);
      const goal = torso.worldToLocal(at.clone()),
        axis = torso
          .worldToLocal(at.clone().add(along))
          .sub(goal)
          .normalize()
          .multiplyScalar(side),
        pole = new T.Vector3(...elbow),
        frame = new T.Matrix4(),
        turn = new T.Quaternion(),
        wrist = new T.Vector3(),
        bent = new T.Vector3(),
        fingers = goal.clone().sub(upper.position),
        oblique = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -side * how.slant);
      let bend = 0;
      // Os dedos seguem o antebraço até onde o que ela segura deixa.
      for (let n = 0; n < 4; n++) {
        const back = fingers.addScaledVector(axis, -fingers.dot(axis)).normalize().negate();
        frame.makeBasis(axis, new T.Vector3().crossVectors(back, axis), back);
        turn.setFromRotationMatrix(frame);
        turn.multiply(oblique);
        wrist.set(...how.seat).applyQuaternion(turn).negate().add(goal);
        const to = wrist.clone().sub(upper.position),
          far = Math.min(a + b - 0.004, Math.max(0.08, to.length())),
          open = (a * a + far * far - b * b) / (2 * a * far);
        to.normalize();
        bend = Math.PI - Math.acos((a * a + b * b - far * far) / (2 * a * b));
        const out = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
        bent
          .copy(upper.position)
          .addScaledVector(to, a * open)
          .addScaledVector(out, a * Math.sqrt(1 - open * open));
        wrist.copy(upper.position).addScaledVector(to, far);
        fingers.copy(wrist).sub(bent);
      }
      const down = bent.sub(upper.position).normalize(),
        front = wrist.sub(upper.position).addScaledVector(down, -a),
        up = down.negate();
      front.addScaledVector(up, -front.dot(up)).normalize();
      upper.quaternion.slerp(
        new T.Quaternion().setFromRotationMatrix(
          frame.makeBasis(new T.Vector3().crossVectors(up, front), up, front),
        ),
        k,
      );
      fore.quaternion.slerp(
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -bend),
        k,
      );
      const base = upper.quaternion.clone().multiply(fore.quaternion);
      hand.quaternion.slerp(
        base.invert().multiply(turn).multiply(palm.quaternion.clone().invert()),
        k,
      );
    },
    /** Passada, em radianos do ciclo; `k` é a amplitude. */
    walk(phase: number, k = 1) {
      legs.forEach(({ thigh, shin, foot }, i) => {
        const w = Math.sin(phase + i * Math.PI),
          swing = Math.max(0, Math.cos(phase + i * Math.PI));
        thigh.rotation.x = (-w * 0.44 - 0.05) * k;
        shin.rotation.x = (swing * 0.78 + 0.09) * k;
        // O pé fica paralelo ao chão enquanto pisa e solta a ponta ao sair.
        foot.rotation.x =
          -(thigh.rotation.x + shin.rotation.x) * (1 - 0.45 * swing) +
          0.22 * Math.max(0, -w) * k;
      });
      ground();
    },
    /** De costas em um leito: pés caídos e a camisola assentada nas pernas. */
    lie() {
      mesh.userData.lying = true;
      rig.drape.z = 0.5;
      for (const { foot } of legs) foot.rotation.x = 0.5;
    },
    sit() {
      for (const { thigh, shin, foot } of legs) {
        thigh.rotation.x = -1.5;
        shin.rotation.x = 1.45;
        foot.rotation.x = 0.05;
      }
      hips.position.y = 0.52 * (waist / 0.9);
    },
  };
}

// ------------------------------------------------------- Braço em primeira pessoa
export interface ArmLook {
  who: Sleeve;
  right?: boolean;
  /** Escurece o braço sob uma luz colada nele; 1 é a cor de sempre. */
  shade?: number;
  also?: Parameters<typeof flesh>[0];
}
export type Arm = ReturnType<typeof arm>;
/**
 * Braço visto pelos olhos de quem o tem. Origem no punho, dedos para -Z, palma
 * para -Y; o polegar da esquerda aponta para +X e o da direita, para -X.
 */
/**
 * Vão do punho fechado, no espaço da mão, e a dobra que abraça um cabo roliço
 * sem que os dedos entrem nele. Medido no modelo (tests/pinch.test.mjs).
 */
export const HOLLOW: Vec = [0, -0.032, -0.076];
export const FIST = {
  /** Alavanca ou fone, de 25 mm. */
  thick: { radius: 0.0125, curl: [0.78, 0.78, 0.74, 0.54], thumb: 1.1 },
  /** Puxador, de 19 mm. */
  thin: { radius: 0.0095, curl: [0.82, 0.8, 0.78, 0.6], thumb: 0.9 },
  /** Polegar esticado ao longo do cabo, em vez de fechado por cima. */
  along: -0.13,
  /**
   * Lanterna: o cabo cruza a palma de viés, da base do mindinho à raiz do
   * indicador, os dedos fecham por baixo e o polegar, por cima. É o que deixa a
   * mão apontar para a frente sem torcer o punho além do que um punho torce.
   */
  torch: {
    radius: 0.0125,
    curl: [0.47, 0.78, 0.77, 0.74],
    thumb: 0.7,
    /** Viés do cabo na palma, em radianos, e o ponto dela por onde ele passa. */
    slant: 0.65,
    seat: [0, -0.032, -0.066],
  },
} as const;
export function arm(own: Own, look: ArmLook) {
  const root = new T.Group(),
    side = look.right ? -1 : 1,
    base = new T.Bone();
  root.rotation.order = "YXZ";
  root.add(base);
  const digits = fingers(base, side),
    { chain } = digits;
  const { material } = flesh(look.also, false, look.who),
    piece = `${look.who}-arm` as const,
    wrist = new T.Bone();
  base.add(wrist);
  material.color.setScalar(look.shade ?? 1);
  own(material);
  // A mão dela está na frente de tudo: pintada primeiro, poupa o que ela cobre.
  dress(
    own,
    root,
    [base, ...chain, wrist],
    mold(piece, false, look.right),
    material,
  ).renderOrder = -200;
  const spot = (parent: T.Object3D, at: Vec) => {
    const o = new T.Object3D();
    o.position.set(...at);
    parent.add(o);
    return o;
  };
  // Pontos que encostam nas coisas: ponta do indicador e do polegar, meio da
  // palma e o vão do punho, por onde passa o que ela segura.
  const point = spot(chain[2], [0, -0.005, -0.0165]),
    press = spot(chain[14], [0, -0.0075, -0.0185]),
    pad = spot(base, [0, -0.0205, -0.055]),
    grip = spot(base, HOLLOW);
  fold(digits, 0.2);
  return {
    root,
    /** 0 aberta, 1 punho. `index` dobra só o indicador; `thumbs`, o polegar. */
    curl(amount: Curl, index = first(amount), thumbs = first(amount)) {
      fold(digits, amount, index, thumbs);
    },
    /** Cruza o polegar sobre os dedos fechados, depois de `curl`. */
    clench(k: number) {
      clench(digits, k);
    },
    /** Dobra o punho, em radianos: para o lado do mindinho e para o dorso. */
    cock(angle: number, back = 0) {
      wrist.rotation.set(-back, -side * angle, 0, "YXZ");
    },
    /** O antebraço, que segue a mão até onde `cock` manda. */
    fore: wrist,
    point,
    press,
    pad,
    grip,
    place(at: Vec, pitch = 0, yaw = 0, roll = 0) {
      root.position.set(...at);
      root.rotation.set(pitch, yaw, roll);
    },
    /**
     * Encosta um ponto da mão em `at` (no espaço de quem segura o braço). Com
     * vários pontos vale o meio deles: a pinça é ponta de indicador e polegar.
     */
    touch(marks: T.Object3D[], at: Vec, pitch = 0, yaw = 0, roll = 0) {
      root.position.set(0, 0, 0);
      root.rotation.set(pitch, yaw, roll);
      root.updateMatrix();
      const sum = new T.Vector3(),
        one = new T.Vector3();
      for (const mark of marks) {
        one.set(0, 0, 0);
        for (let o: T.Object3D | null = mark; o; o = o === root ? null : o.parent) {
          o.updateMatrix();
          one.applyMatrix4(o.matrix);
        }
        sum.add(one);
      }
      root.position.set(...at).addScaledVector(sum, -1 / marks.length);
    },
  };
}
