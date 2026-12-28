import * as T from "three";

// As lanternas do menu. Sozinho, uma só, na mão de quem está olhando; no
// multiplayer, mais três acendem no escuro em volta do Firewall. Só luz: não se
// vê quem segura.

type Post = {
  /** De onde vem, a partir do peito do Firewall: x, y e z para a câmera. */
  at: readonly [number, number, number];
  power: number;
  angle: number;
  color: number;
  /** Segundos até acender depois da ordem. */
  late: number;
};
export const posts: readonly Post[] = [
  { at: [0, 0, 0], power: 74, angle: 0.31, color: 0xfff0d8, late: 0 },
  {
    at: [-1.75, -0.35, 0.75],
    power: 52,
    angle: 0.25,
    color: 0xe9f1ff,
    late: 0.12,
  },
  {
    at: [1.22, 0.1, 0.35],
    power: 34,
    angle: 0.28,
    color: 0xfff3dd,
    late: 0.38,
  },
  {
    at: [-0.95, 0.62, -1.7],
    power: 70,
    angle: 0.3,
    color: 0xf1f4ff,
    late: 0.61,
  },
];
/** O quanto a mão balança: metros, em cada eixo. */
export function sway(i: number, t: number) {
  const p = i * 2.4;
  return [
    0.05 * Math.sin(t * 0.53 + p) + 0.022 * Math.sin(t * 1.31 + p * 1.7),
    0.04 * Math.sin(t * 0.71 + p * 0.6) + 0.016 * Math.sin(t * 1.77 + p),
  ] as const;
}
/** Lanterna acendendo: falha uma vez antes de firmar. */
export function strike(since: number) {
  if (since < 0) return 0;
  if (since < 0.05) return 0.8;
  if (since < 0.11) return 0.08;
  return Math.min(1, 0.55 + (since - 0.11) * 3.2);
}

const LONG = 3.4;
export class Torches {
  readonly group = new T.Group();
  /** Quantas acesas; `since` conta desde a última troca. */
  private lit = 1;
  private since = 9;
  private lamps;
  private aim = new T.Vector3();
  private way = new T.Vector3();
  private eye = new T.Vector3();

  constructor() {
    this.lamps = posts.map((post, i) => {
      const light = new T.SpotLight(post.color, 0, 9, post.angle, 0.75, 2);
      light.layers.set(1);
      this.group.add(light, light.target);
      if (!i) return { post, light };
      // Poeira no facho e o vidro da lanterna, para quem está fora da nossa mão.
      const tint = new T.Color(post.color),
        wide = Math.tan(post.angle) * LONG,
        haze = new T.Mesh(
          new T.CylinderGeometry(0.03, wide, LONG, 40, 1, true)
            .translate(0, -LONG / 2, 0)
            .rotateX(-Math.PI / 2),
          new T.ShaderMaterial({
            uniforms: { tint: { value: tint }, power: { value: 0 } },
            transparent: true,
            depthWrite: false,
            side: T.DoubleSide,
            blending: T.AdditiveBlending,
            vertexShader: `varying vec3 vN;varying vec3 vV;varying float far;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);far=position.z/${LONG.toFixed(1)};
 gl_Position=projectionMatrix*p;
}`,
            fragmentShader: `uniform vec3 tint;uniform float power;varying vec3 vN;varying vec3 vV;varying float far;
void main(){
 float soft=pow(abs(dot(normalize(vN),normalize(vV))),2.2);
 float fade=(1.-far)*(1.-far)/(1.+far*9.);
 gl_FragColor=vec4(tint*soft*fade*power,1.);
}`,
          }),
        ),
        glass = new T.Mesh(
          new T.PlaneGeometry(0.62, 0.62),
          new T.ShaderMaterial({
            uniforms: { tint: { value: tint }, power: { value: 0 } },
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            vertexShader: `varying vec2 at;
void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
            fragmentShader: `uniform vec3 tint;uniform float power;varying vec2 at;
void main(){
 float d=length(at);
 float core=exp(-d*d*900.)*1.6,halo=exp(-d*9.)*.34;
 gl_FragColor=vec4(tint*(core+halo)*power*smoothstep(1.,.6,d),1.);
}`,
          }),
        );
      for (const o of [haze, glass]) {
        o.layers.set(1);
        o.frustumCulled = false;
        this.group.add(o);
      }
      return { post, light, haze, glass };
    });
  }
  /** Quantas ficam acesas; devolve se mudou. */
  light(count: number) {
    if (count === this.lit) return false;
    this.lit = count;
    this.since = 0;
    return true;
  }
  /**
   * Um quadro do menu. `chest` é o meio do Firewall, `look` para onde o
   * ponteiro puxa a nossa lanterna e `fail` o quanto a luz falha no bote.
   */
  update(o: {
    t: number;
    dt: number;
    camera: T.Camera;
    chest: T.Vector3;
    head: number;
    look: { x: number; y: number };
    /** Pele escura ou câmera longe pedem lanternas mais fortes. */
    bright: number;
    fail: number;
    calm: boolean;
  }) {
    const { t, camera, chest, calm } = o;
    this.since += o.dt;
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.lamps.forEach(({ post, light, haze, glass }, i) => {
      const [dx, dy] = calm ? [0, 0] : sway(i, t),
        since = this.since - post.late,
        on =
          i < this.lit
            ? calm || !i
              ? 1
              : strike(since)
            : calm
              ? 0
              : Math.max(0, 1 - this.since * 9),
        flick =
          1 -
          o.fail *
            (0.35 +
              0.65 *
                Math.abs(Math.sin(t * 61 + i * 2.1) * Math.sin(t * 23 + i)));
      if (i)
        light.position
          .set(post.at[0] + dx, post.at[1] + dy, post.at[2])
          .add(chest);
      else
        light.position
          .copy(this.eye)
          .add(this.way.set(0.34 + dx * 0.4, -0.3 + dy * 0.4, 0));
      // A nossa puxa para o ponteiro sem largar o Firewall: as opções ficam
      // longe dele. As outras procuram o rosto.
      this.aim.set(
        chest.x + dx * 2.2,
        chest.y + o.head * (i ? 0.72 : 0.62) + dy * 2.4,
        chest.z,
      );
      if (!i) this.aim.add(this.way.set(o.look.x * 0.5, -o.look.y * 0.8, 0));
      light.target.position.copy(this.aim);
      light.intensity = post.power * o.bright * on * flick;
      if (!haze || !glass) return;
      haze.position.copy(light.position);
      haze.lookAt(this.aim);
      haze.material.uniforms.power.value = 0.16 * on * flick;
      glass.position.copy(light.position);
      glass.quaternion.copy(camera.quaternion);
      // O vidro só ofusca quando aponta para nós.
      this.way.copy(this.aim).sub(light.position).normalize();
      const facing = this.way.dot(
        this.aim.copy(this.eye).sub(light.position).normalize(),
      );
      glass.material.uniforms.power.value =
        on * flick * (0.5 + 1.6 * T.MathUtils.smoothstep(facing, 0, 0.95));
      haze.visible = glass.visible = on > 0;
    });
  }
}
