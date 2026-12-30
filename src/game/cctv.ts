import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Mount } from "./unease";
import { haloTexture } from "./visuals";

// As câmeras de segurança: varrem o corredor sozinhas e, quando a veem, param
// de varrer. Quatro malhas para o andar inteiro.
const MOST = 6,
  /** Eixo da cabeça: altura e distância da parede. */
  HIGH = 3.2,
  OUT = 0.62,
  SIZE = 1.45,
  SIDE = 1.3,
  /** Até onde enxergam, e o quanto viram para cada lado da parede. */
  REACH = 17,
  TURN = 1.42;

type Eye = Mount & {
  px: number;
  pz: number;
  yaw: number;
  pitch: number;
  speed: number;
  /** Segundos com ela à vista (negativo: há quanto tempo a perdeu). */
  seen: number;
  heard: number;
  phase: number;
};
/** Um motor que começou a girar: a que distância e de onde. */
export type Whirr = { x: number; z: number; d: number };

const paint = (g: T.BufferGeometry, hex: number, wear = 0.18) => {
  const c = new T.Color(hex),
    n = g.attributes.position.count,
    colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 - wear * Math.abs(Math.sin(i * 12.9898) % 1);
    colors.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.deleteAttribute("uv");
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) =>
  paint(new T.BoxGeometry(w, h, d).translate(x, y, z), hex);
const rod = (r: number, long: number, n: number, z: number, hex: number, r2 = r) =>
  paint(new T.CylinderGeometry(r2, r, long, n).rotateX(Math.PI / 2).translate(0, 0, z), hex);

/** Chapa na parede e o braço; origem no eixo da cabeça, parede atrás. */
const bracket = () =>
  mergeGeometries([
    box(0.24, 0.3, 0.05, 0, 0.02, -OUT / SIZE + 0.05, 0x3c4247),
    paint(
      new T.CylinderGeometry(0.03, 0.036, 0.36, 7)
        .rotateX(Math.PI / 2 - 0.35)
        .translate(0, 0.13, -0.17),
      0x30363b,
    ),
    paint(new T.CylinderGeometry(0.055, 0.055, 0.07, 10).translate(0, 0.115, 0), 0x23282c),
  ])!;
/** Corpo comprido, pala por cima e a lente funda. */
const head = () =>
  mergeGeometries([
    box(0.17, 0.16, 0.42, 0, 0, 0.05, 0x8a8f8c),
    box(0.21, 0.016, 0.54, 0, 0.094, 0.09, 0x767b78),
    box(0.012, 0.06, 0.5, 0.1, 0.066, 0.09, 0x767b78),
    box(0.012, 0.06, 0.5, -0.1, 0.066, 0.09, 0x767b78),
    box(0.15, 0.14, 0.02, 0, 0, 0.268, 0x14171a),
    rod(0.056, 0.07, 14, 0.3, 0x0c0e10, 0.06),
    rod(0.04, 0.012, 14, 0.337, 0x1d3a44),
    box(0.09, 0.05, 0.05, 0, -0.03, -0.18, 0x23282c),
  ])!;

export class Cameras {
  readonly group = new T.Group();
  private eyes: Eye[] = [];
  private base = new T.InstancedMesh<T.BufferGeometry, T.Material>(
    bracket(),
    new T.MeshBasicMaterial(),
    MOST,
  );
  private body = new T.InstancedMesh<T.BufferGeometry, T.Material>(
    head(),
    this.base.material,
    MOST,
  );
  private led = new T.InstancedMesh(
    new T.CircleGeometry(0.013, 10).translate(0.056, 0.05, 0.28),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    MOST,
  );
  private glow = new T.InstancedMesh(
    new T.PlaneGeometry(0.24, 0.24).translate(0.056, 0.05, 0.345),
    new T.MeshBasicMaterial({
      map: haloTexture(),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
    MOST,
  );
  private spot = new T.Object3D();
  private light = new T.Color();
  private last = -1;

  constructor() {
    this.group.name = "cameras";
    for (const mesh of [this.base, this.body, this.led, this.glow]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
    }
    for (const mesh of [this.led, this.glow]) mesh.setColorAt(0, this.light);
    this.glow.renderOrder = 3;
  }
  /** `metal`: o material do andar, com a luz das paredes. */
  load(mounts: readonly Mount[], metal: T.Material) {
    this.base.material.dispose();
    this.base.material = this.body.material = metal;
    this.last = -1;
    this.eyes = mounts.slice(0, MOST).map((m, i) => {
      const sin = Math.sin(m.angle),
        cos = Math.cos(m.angle),
        along = m.side * SIDE;
      return {
        ...m,
        px: m.x + sin * OUT + cos * along,
        pz: m.z + cos * OUT - sin * along,
        yaw: m.angle,
        pitch: 0.3,
        speed: 0,
        seen: -9,
        heard: -9,
        phase: i * 2.4 + m.cell,
      };
    });
  }
  /**
   * Um quadro. `prey`: onde ela está; `stare`: para onde todas olham agora, em
   * vez dela. Devolve o motor que se ouve começar, se houver.
   */
  tick(
    t: number,
    prey: { x: number; z: number },
    sees: (dx: number, dz: number, from: { x: number; z: number }) => boolean,
    calm: boolean,
    stare?: { x: number; z: number },
  ): Whirr | undefined {
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.last));
    this.last = t;
    let n = 0,
      whirr: Whirr | undefined;
    for (const e of this.eyes) {
      const dx = prey.x - e.px,
        dz = prey.z - e.pz,
        d = Math.hypot(dx, dz);
      // Longe de tudo, ela nem é desenhada: retoma de onde a varredura estaria.
      if (d > 26) continue;
      const hit = d < REACH && sees(dx, dz, { x: e.px, z: e.pz });
      e.seen = hit ? Math.max(0, e.seen) + dt : Math.min(0, e.seen) - dt;
      // Demora meio segundo para notar, e ainda olha onde ela sumiu.
      const locked = !!stare || e.seen > 0.5 || (e.seen < 0 && e.seen > -1.6);
      let yaw = e.angle + 0.78 * Math.sin(t * 0.33 + e.phase),
        pitch = 0.3;
      if (stare || e.seen > 0.5) {
        const to = stare ?? prey,
          x = to.x - e.px,
          z = to.z - e.pz;
        yaw = Math.atan2(x, z);
        pitch = Math.atan2(HIGH - (stare ? 1.1 : 1.6), Math.hypot(x, z));
      } else if (locked) {
        yaw = e.yaw;
        pitch = e.pitch;
      }
      const off = Math.atan2(Math.sin(yaw - e.angle), Math.cos(yaw - e.angle)),
        goal = e.angle + T.MathUtils.clamp(off, -TURN, TURN),
        turn = Math.atan2(Math.sin(goal - e.yaw), Math.cos(goal - e.yaw)),
        // Motor barato: arranca, corre e freia; nunca salta.
        want = T.MathUtils.clamp(turn * 5, -1.7, 1.7);
      e.speed += (want - e.speed) * (1 - Math.exp(-dt * 9));
      e.yaw += Math.abs(e.speed * dt) > Math.abs(turn) ? turn : e.speed * dt;
      e.pitch += (T.MathUtils.clamp(pitch, 0.02, 1.05) - e.pitch) * (1 - Math.exp(-dt * 4));
      if (locked && Math.abs(turn) > 0.3 && t - e.heard > 3.5) {
        e.heard = t;
        if (d < 13 && (!whirr || d < whirr.d)) whirr = { x: e.px, z: e.pz, d };
      }
      const { spot } = this;
      spot.position.set(e.px, HIGH, e.pz);
      spot.scale.setScalar(SIZE);
      spot.rotation.set(0, e.angle, 0);
      spot.updateMatrix();
      this.base.setMatrixAt(n, spot.matrix);
      spot.rotation.set(e.pitch, e.yaw, 0, "YXZ");
      spot.updateMatrix();
      for (const mesh of [this.body, this.led, this.glow]) mesh.setMatrixAt(n, spot.matrix);
      // Varrendo, a luz pisca devagar; com ela na mira, fica acesa.
      const on = locked ? 1 : calm ? 0.5 : (t * 0.7 + e.phase) % 1 < 0.16 ? 0.9 : 0.05;
      this.led.setColorAt(n, this.light.setRGB(1.5 * on, 0.05 * on, 0.03 * on));
      this.glow.setColorAt(n, this.light.setRGB(0.62 * on, 0.03 * on, 0.02 * on));
      n++;
    }
    for (const mesh of [this.base, this.body, this.led, this.glow]) {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return whirr;
  }
  /** Alguma à vista dela, perto o bastante para se notar que se mexeu? */
  noticed(x: number, z: number, yaw: number) {
    return this.eyes.some((e) => {
      const dx = e.px - x,
        dz = e.pz - z,
        d = Math.hypot(dx, dz);
      return (
        e.seen > 0 &&
        d > 2 &&
        d < 14 &&
        (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d > 0.72
      );
    });
  }
  /** Quantas a têm na mira agora. */
  get watching() {
    return this.eyes.filter((e) => e.seen > 0.5).length;
  }
}
