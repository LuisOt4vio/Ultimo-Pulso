import * as T from "three";

// O esqueleto Bip01 de uma assombração, visto do espaço do corpo: metros, pés em
// y = 0, olhando para +Z. Aqui ficam as contas de giro e de alcance; quem decide
// a pose é apparition.ts.

/** Um osso e a cadeia até a raiz, para achar onde ele está sem matrizes. */
type Joint = { bone: T.Object3D; up: T.Object3D[]; rest: T.Quaternion };
export type Side = "L" | "R";

const q1 = new T.Quaternion(),
  q2 = new T.Quaternion(),
  q3 = new T.Quaternion(),
  v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  v3 = new T.Vector3(),
  v4 = new T.Vector3(),
  v5 = new T.Vector3(),
  basis = new T.Matrix4(),
  bx = new T.Vector3(),
  by = new T.Vector3(),
  bz = new T.Vector3();

export class Rig {
  private readonly joints = new Map<string, Joint>();
  /** Como cada osso veio montado. */
  private readonly spots = new Map<T.Object3D, T.Vector3>();
  private readonly turns = new Map<T.Object3D, T.Quaternion>();
  /** Coxa e canela somadas, em metros. */
  readonly leg: number;
  readonly arm: number;
  /** Altura do tornozelo com a sola no chão. */
  readonly ankle: number;
  /** Altura da raiz na pose de montagem, em metros. */
  readonly hips: number;
  /** Para onde os dedos apontam e para onde a palma olha, na montagem. */
  private readonly palms: Record<Side, T.Quaternion>;

  constructor(readonly person: T.Object3D) {
    person.traverse((bone) => {
      if (!bone.name.startsWith("Bip01")) return;
      const up: T.Object3D[] = [];
      for (let p = bone.parent; p; p = p.parent) {
        up.push(p);
        if (p === person) break;
      }
      const joint = { bone, up, rest: new T.Quaternion() };
      this.joints.set(bone.name.replace(/^Bip01_?/, ""), joint);
      this.spots.set(bone, bone.position.clone());
      this.turns.set(bone, bone.quaternion.clone());
    });
    for (const [name, joint] of this.joints) this.turn(name, joint.rest);
    const long = (name: string) =>
      this.get(name).position.length() * person.scale.x;
    this.leg = long("L_Calf") + long("L_Foot");
    this.arm = long("L_Forearm") + long("L_Hand");
    this.ankle = this.at("L_Foot", new T.Vector3()).y;
    this.hips = this.at("", new T.Vector3()).y;
    const palm = (side: Side) => {
      const hand = this.at(`${side}_Hand`, new T.Vector3()),
        base = this.at(`${side}_Finger2`, new T.Vector3()),
        mid = this.at(`${side}_Finger21`, new T.Vector3()),
        tip = this.at(`${side}_Finger22`, new T.Vector3()),
        reach = base.clone().sub(hand).normalize(),
        // Os dedos vêm um pouco dobrados: o lado da dobra é o da palma.
        curl = tip.sub(mid).normalize().sub(mid.sub(base).normalize());
      return look(reach, curl, new T.Quaternion()).invert();
    };
    this.palms = { L: palm("L"), R: palm("R") };
  }
  private joint(name: string) {
    const joint = this.joints.get(name);
    if (!joint) throw new Error("Osso que falta: " + name);
    return joint;
  }
  has(name: string) {
    return this.joints.has(name);
  }
  get(name: string) {
    return this.joint(name).bone;
  }
  /** Giro com que o osso foi montado, no espaço do corpo. */
  rest(name: string) {
    return this.joint(name).rest;
  }
  /** Tudo de volta à pose de montagem. */
  reset() {
    for (const [bone, at] of this.spots) bone.position.copy(at);
    for (const [bone, turn] of this.turns) bone.quaternion.copy(turn);
  }
  /** Só os ossos do rosto: a boca e os olhos partem sempre do mesmo lugar. */
  relax(name: string) {
    const { bone } = this.joint(name);
    bone.quaternion.copy(this.turns.get(bone)!);
    bone.position.copy(this.spots.get(bone)!);
    return bone;
  }
  /** Só o lugar do osso de volta ao da montagem. */
  home(name: string) {
    const { bone } = this.joint(name);
    bone.position.copy(this.spots.get(bone)!);
  }
  /** Giro do osso no espaço do corpo. */
  turn(name: string, out: T.Quaternion) {
    return this.above(name, out).multiply(this.joint(name).bone.quaternion);
  }
  /** Giro de tudo que vem antes dele. */
  private above(name: string, out: T.Quaternion) {
    out.identity();
    const { up } = this.joint(name);
    for (let i = up.length - 1; i >= 0; i--) out.multiply(up[i].quaternion);
    return out;
  }
  /** Onde o osso está, no espaço do corpo. */
  at(name: string, out: T.Vector3) {
    const { bone, up } = this.joint(name);
    out.copy(bone.position);
    for (const p of up)
      out.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position);
    return out;
  }
  /** Um ponto preso ao osso (em metros, nos eixos do corpo montado). */
  point(name: string, offset: T.Vector3, out: T.Vector3) {
    this.turn(name, q1).multiply(q2.copy(this.rest(name)).invert());
    return this.at(name, out).add(v1.copy(offset).applyQuaternion(q1));
  }
  /** Gira o osso onde ele está, em torno de eixos do corpo. */
  push(name: string, by: T.Quaternion) {
    const { bone } = this.joint(name);
    this.above(name, q1);
    bone.quaternion
      .premultiply(q1)
      .premultiply(by)
      .premultiply(q1.invert())
      .normalize();
  }
  /** O mesmo, em ângulos: inclinar para a frente, virar e tombar. */
  nudge(name: string, x: number, y: number, z: number) {
    if (x || y || z) this.push(name, q3.setFromEuler(euler.set(x, y, z, "YXZ")));
  }
  /** Põe o osso num giro do espaço do corpo, inteiro ou em parte. */
  set(name: string, to: T.Quaternion, weight = 1) {
    const { bone } = this.joint(name);
    this.above(name, q1).invert().multiply(to);
    if (weight >= 1) bone.quaternion.copy(q1);
    else bone.quaternion.slerp(q1, weight);
  }
  /** Põe o osso num lugar do espaço do corpo, sem mudar o giro. */
  move(name: string, to: T.Vector3) {
    const { bone, up } = this.joint(name);
    v1.copy(to);
    for (let i = up.length - 1; i >= 0; i--)
      v1.sub(up[i].position)
        .applyQuaternion(q1.copy(up[i].quaternion).invert())
        .divide(up[i].scale);
    bone.position.copy(v1);
  }
  /**
   * Dobra um braço ou uma perna até a ponta tocar o alvo. `pole` é para onde o
   * cotovelo (ou o joelho) aponta. Tudo no espaço do corpo.
   */
  reach(
    [upper, lower, tip]: readonly [string, string, string],
    goal: T.Vector3,
    pole: T.Vector3,
  ) {
    const a = this.at(upper, v2),
      b = this.at(lower, v3),
      c = this.at(tip, v4),
      la = a.distanceTo(b),
      lb = b.distanceTo(c),
      aim = v5.copy(goal).sub(a),
      d = Math.min((la + lb) * 0.998, Math.max(Math.abs(la - lb) * 1.05 + 1e-4, aim.length()));
    aim.normalize();
    const side = bx.copy(pole).addScaledVector(aim, -pole.dot(aim));
    if (side.lengthSq() < 1e-8) side.set(aim.y, -aim.x, 0.01);
    side.normalize();
    const cos = (la * la + d * d - lb * lb) / (2 * la * d),
      to = by
        .copy(aim)
        .multiplyScalar(cos)
        .addScaledVector(side, Math.sqrt(Math.max(0, 1 - cos * cos)));
    this.push(upper, q2.setFromUnitVectors(b.sub(a).normalize(), to));
    const elbow = this.at(lower, v3),
      end = bz.copy(a).addScaledVector(aim, d);
    this.push(
      lower,
      q2.setFromUnitVectors(
        this.at(tip, v4).sub(elbow).normalize(),
        end.sub(elbow).normalize(),
      ),
    );
  }
  /** Aponta a mão: para onde vão os dedos e para onde olha a palma. */
  palm(side: Side, fingers: T.Vector3, facing: T.Vector3, weight = 1) {
    this.set(
      `${side}_Hand`,
      look(fingers, facing, q2).multiply(this.palms[side]).multiply(this.rest(`${side}_Hand`)),
      weight,
    );
  }
  /** Fecha os dedos: 0 como foram montados, 1 garra; `spread` afasta um do outro. */
  curl(side: Side, amount: number, spread = 0, twitch = 0) {
    for (let f = 1; f < 5; f++) {
      const k = amount * (0.85 + 0.1 * f) + (f === 2 ? twitch : f === 4 ? twitch * 0.6 : 0);
      for (const [name, by] of [
        ["", 0.55],
        ["1", 1.05],
        ["2", 0.8],
      ] as const) {
        const bone = this.relax(`${side}_Finger${f}${name}`);
        bone.quaternion.multiply(
          q1.setFromEuler(
            euler.set(0, name ? 0 : (side === "L" ? 1 : -1) * spread * (f - 2.4) * -0.14, by * k, "XYZ"),
          ),
        );
      }
    }
    for (const name of ["Finger0", "Finger01", "Finger02"])
      this.relax(`${side}_${name}`).quaternion.multiply(
        q1.setFromAxisAngle(FRONT, amount * 0.35),
      );
  }
}
const euler = new T.Euler(),
  FRONT = new T.Vector3(0, 0, 1);
/** O giro cujo Y vai para `reach` e cujo Z fica o mais perto possível de `facing`. */
function look(reach: T.Vector3, facing: T.Vector3, out: T.Quaternion) {
  by.copy(reach).normalize();
  bz.copy(facing).addScaledVector(by, -facing.dot(by)).normalize();
  bx.crossVectors(by, bz);
  return out.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
}
