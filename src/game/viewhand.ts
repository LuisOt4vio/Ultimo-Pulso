import * as T from "three";
import { arm, FIST, type Arm } from "./actors";
import { nearView } from "./badges";
import { flashlight, GLASS } from "./flashlight";
import { crew } from "./crew";
import type { Member } from "./troupe";

/** Quem segura a lanterna: a Kai, na história, ou alguém da turma. */
type Bearer = Member | "kai";
/** O anel da lanterna dela é de latão velho; o da turma tem a cor da pessoa. */
const BRASS = "#6f5a34";

/** O que a mão precisa saber neste quadro. */
export interface Grip {
  dt: number;
  /** Radianos da passada e o quanto ela anda (0 a 1) ou corre. */
  stride: number;
  walk: number;
  run: boolean;
  /** Para onde a lanterna aponta, visto da câmera: ela chega um pouco depois. */
  lag: T.Quaternion;
  lit: boolean;
  /** Luz que o corredor devolve. */
  power: number;
  /** Ocupada com um painel ou ajoelhada: a mão desce para fora da tela. */
  lowered: boolean;
  aspect: number;
  hidden: boolean;
  calm: boolean;
}
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/**
 * A mão direita de quem joga, com a lanterna. A luz já saía dali; agora se vê de
 * onde. O braço é o da Kai ou o da pessoa escolhida, com a manga e a luva dela.
 */
export class Viewhand {
  /** Filho da câmera. */
  readonly rig = new T.Group();
  private uniforms = { spill: { value: 0 } };
  private who?: Bearer;
  private hand?: Arm;
  private lamp?: { group: T.Group; lens: T.MeshBasicMaterial };
  private owned: { dispose(): void }[] = [];
  private down = 1;
  private hurry = 0;
  private press = 0;
  private lit = true;

  constructor() {
    this.rig.visible = false;
  }
  /** Troca de pessoa. Devolve verdadeiro se há algo novo para a placa. */
  wear(who: Bearer) {
    if (who === this.who) return false;
    this.drop();
    this.who = who;
    const own = <V extends { dispose(): void }>(v: V) => (this.owned.push(v), v),
      patch = (s: T.WebGLProgramParametersWithUniforms) => {
        s.uniforms.spill = this.uniforms.spill;
        nearView(s);
        behind(s);
      },
      hand = arm(own, { who, right: true, also: { key: "torch-hand", patch } }),
      { body, glass } = flashlight(crew.find((c) => c.id === who)?.color ?? BRASS),
      shell = own(new T.MeshLambertMaterial({ vertexColors: true })),
      lens = own(new T.MeshBasicMaterial({ color: GLASS.on, toneMapped: false })),
      group = new T.Group();
    shell.customProgramCacheKey = () => "torch-shell";
    shell.onBeforeCompile = patch;
    lens.customProgramCacheKey = () => "torch-lens";
    lens.onBeforeCompile = squeeze;
    group.add(new T.Mesh(own(body), shell), new T.Mesh(own(glass), lens));
    // Ela aponta para +Z; a câmera olha para -Z.
    group.rotation.y = Math.PI;
    group.position.z = -0.016;
    this.hand = hand;
    this.lamp = { group, lens };
    const [side, back] = who === "kai" ? CUFF : COCK;
    this.hold(ROLL, side, back);
    this.rig.add(hand.root, group);
    this.rig.traverse((o) => {
      o.castShadow = o.receiveShadow = false;
      o.frustumCulled = false;
    });
    return true;
  }
  /**
   * A pega da mão direita: palma para dentro, dedos fechando por baixo e o
   * polegar, por cima. `roll` gira a mão em volta do cabo.
   */
  private hold(roll: number, side: number, back: number) {
    const { root } = this.hand!,
      { curl, thumb, slant, seat } = FIST.torch,
      // O punho fica por cima e os nós dos dedos, embaixo: palma para a esquerda.
      heel = new T.Vector3(Math.sin(roll), Math.cos(roll), 0),
      behind = new T.Vector3(0, 0, 1);
    root.quaternion
      .setFromRotationMatrix(
        new T.Matrix4().makeBasis(behind, new T.Vector3().crossVectors(heel, behind), heel),
      )
      .multiply(TILT.setFromAxisAngle(new T.Vector3(0, 1, 0), slant));
    root.position.set(...seat).applyQuaternion(root.quaternion).negate();
    this.hand!.curl(curl, curl[0], thumb);
    this.hand!.cock(side, back);
  }
  private drop() {
    this.rig.clear();
    for (const v of this.owned) v.dispose();
    this.owned = [];
    this.hand = this.lamp = this.who = undefined;
  }
  frame(g: Grip) {
    const { rig, hand, lamp } = this;
    if (!hand || !lamp) return;
    this.down += (+g.lowered - this.down) * ease(g.dt, g.lowered ? 9 : 7);
    this.hurry += (+g.run - this.hurry) * ease(g.dt, 6);
    rig.visible = !g.hidden && this.down < 0.97;
    if (g.lit !== this.lit) {
      this.lit = g.lit;
      this.press = 1;
      lamp.lens.color.setHex(g.lit ? GLASS.on : GLASS.off);
    }
    this.press *= 1 - ease(g.dt, 13);
    if (!rig.visible) return;
    this.uniforms.spill.value = 0.007 + 0.34 * g.power;
    // O polegar levanta e aperta o botão quando a luz acende ou apaga.
    const { curl, thumb } = FIST.torch;
    hand.curl(
      curl,
      curl[0],
      thumb + 0.3 * Math.sin(Math.PI * Math.min(1, this.press)),
    );
    const sway = g.calm ? 0 : g.walk * (1 + 0.9 * this.hurry),
      s = Math.sin(g.stride),
      c = Math.cos(g.stride);
    rig.position.set(
      // Tela estreita: a mão chega para dentro, senão ficaria fora do quadro.
      Math.min(AT.x, AT.x * 0.35 + g.aspect * 0.13) + 0.008 * s * sway,
      AT.y - 0.007 * c * c * sway - 0.018 * this.hurry - 0.34 * this.down,
      AT.z + 0.03 * this.hurry,
    );
    rig.quaternion
      .copy(g.lag)
      .multiply(
        TILT.setFromEuler(
          BEND.set(
            0.11 - 0.75 * this.down - 0.05 * this.hurry + 0.012 * c * sway,
            0.045 + 0.02 * s * sway,
            0.03 * s * sway,
          ),
        ),
      );
  }
  dispose() {
    this.drop();
    this.rig.removeFromParent();
  }
}
/** Onde o punho fica, a partir dos olhos. */
const AT = new T.Vector3(0.235, -0.215, -0.42),
  /** Giro da mão em volta do cabo: a palma olha para a esquerda e um pouco para cima. */
  ROLL = 1.03,
  /**
   * O punho cede para o lado do mindinho, para a lanterna apontar em frente, e
   * um pouco para o dorso: o braço entra pelo canto de baixo, à direita.
   */
  COCK = [0.63, 0.62] as const,
  /** A manga grossa da jaqueta da Kai faria um joelho no punho: ela dobra menos. */
  CUFF = [0.45, 0.45] as const,
  TILT = new T.Quaternion(),
  BEND = new T.Euler();

/** O vidro fica na mesma faixa de profundidade da mão que o segura. */
function squeeze(s: { vertexShader: string }) {
  s.vertexShader = s.vertexShader.replace(
    "#include <project_vertex>",
    "#include <project_vertex>\n gl_Position.z=gl_Position.z*.08-gl_Position.w*.92;",
  );
}
/** A mão está atrás do vidro: nenhum facho a ilumina, só o que volta do corredor. */
function behind(s: { fragmentShader: string }) {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <lights_fragment_begin>",
    T.ShaderChunk.lights_fragment_begin.replace("NUM_SPOT_LIGHTS > 0", "0 > 1"),
  );
}
