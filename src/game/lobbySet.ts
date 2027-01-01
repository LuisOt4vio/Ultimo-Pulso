import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { served } from "./served";

/**
 * O saguão do elevador de serviço, à noite: o cenário do lobby. Parede, piso e
 * porta vêm de `tools/turma/palco.mjs`; o resto é montado aqui.
 */
const DEEP = -3.7, // parede do fundo
  WIDE = 10,
  HIGH = 3.8,
  GATE = 1.96, // vão do elevador
  LINTEL = 2.25;
const WARM = 0xffc98a;

/** Textura desenhada na hora: brilhos, poeira e sombras de contato. */
function soft(size: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const glow = (power: number) =>
  soft(128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++)
      r.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** power})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });

export class LobbySet {
  readonly root = new T.Group();
  /** Quanto o elevador está aberto, e quanto deveria estar. */
  private gate = 0;
  gateWant = 0;
  private leaves: T.Mesh[] = [];
  private cabin = new T.PointLight(0xffd9a6, 0, 7.5, 1.5);
  private lamp = new T.PointLight(WARM, 11, 10, 1.6);
  private bulb: T.MeshStandardMaterial;
  private halo: T.Sprite;
  private cabinWall: T.MeshStandardMaterial[] = [];
  readonly key = new T.SpotLight(0xffdcb4, 106, 16, 0.5, 0.75, 1.7);
  /** Só para o rosto do jogador: é ele quem mais aparece. */
  private star = new T.SpotLight(0xffd9ae, 20, 9, 0.2, 1, 1.6);
  private haze: T.ShaderMaterial;
  private motes: T.ShaderMaterial;
  private floor: T.Mesh;
  private shades: T.InstancedMesh;
  private mirror = new T.WebGLRenderTarget(4, 4, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  private eye = new T.PerspectiveCamera();
  private wet = {
    mirror: { value: this.mirror.texture },
    lens: { value: new T.Matrix4() },
    shine: { value: 1 },
  };
  private own = new Set<{ dispose(): void }>([this.mirror]);
  private flick = 0;
  private dull = 1;
  private odd = false;

  constructor() {
    // Com a mesma saída da tela, o espelho usa os mesmos programas: metade para
    // compilar na entrada. O piso desfaz a conta de cor ao ler.
    this.mirror.texture.colorSpace = T.SRGBColorSpace;
    Object.assign(this.mirror, { isXRRenderTarget: true });
    const black = new T.Color(0x0a0a0a);
    // O que é fosco e fica no fundo usa a conta mais barata.
    const solid = (color: number, roughness: number, metalness = 0) =>
      this.keep(
        roughness > 0.75
          ? new T.MeshLambertMaterial({ color })
          : new T.MeshStandardMaterial({ color, roughness, metalness }),
      );
    const wall = this.surface("parede", 1, new T.MeshLambertMaterial({ color: 0x55524a })),
      door = this.surface("porta", 1),
      ground = this.surface("piso", 2.6);
    door.metalness = 0.72;
    const steel = solid(0x3a3b39, 0.42, 0.85),
      dark = solid(0x161614, 0.8),
      pipe = solid(0x4a4238, 0.5, 0.6),
      lag = solid(0x6b665a, 0.9);

    // Fundo, com o vão do elevador recortado.
    const back = new T.Shape()
      .moveTo(-WIDE / 2, 0)
      .lineTo(-GATE / 2, 0)
      .lineTo(-GATE / 2, LINTEL)
      .lineTo(GATE / 2, LINTEL)
      .lineTo(GATE / 2, 0)
      .lineTo(WIDE / 2, 0)
      .lineTo(WIDE / 2, HIGH)
      .lineTo(-WIDE / 2, HIGH);
    const face = this.keep(new T.ShapeGeometry(back)),
      at = face.attributes.position,
      uv = face.attributes.uv;
    for (let i = 0; i < at.count; i++)
      uv.setXY(i, at.getX(i) / WIDE + 0.5, at.getY(i) / HIGH);
    this.put(face, wall, 0, 0, DEEP);
    // Laterais: a mesma parede, espelhada, correndo para a câmera.
    for (const s of [-1, 1]) {
      const side = this.keep(new T.PlaneGeometry(WIDE, HIGH)),
        m = this.put(side, wall, (s * WIDE) / 2, HIGH / 2, DEEP + WIDE / 2);
      m.rotation.y = (-s * Math.PI) / 2;
      // Pilares, para as laterais terem corpo.
      for (const z of [-1.9, 1.2, 4.2]) {
        this.box(0.34, HIGH, 0.42, lag, s * (WIDE / 2 - 0.17), HIGH / 2, z);
        this.box(0.37, 1.2, 0.45, dark, s * (WIDE / 2 - 0.17), 0.6, z);
      }
    }
    const roof = this.put(this.keep(new T.PlaneGeometry(WIDE, WIDE)), dark, 0, HIGH, DEEP + WIDE / 2);
    roof.rotation.x = Math.PI / 2;
    for (const z of [-2.5, 0, 2.5])
      this.box(WIDE, 0.3, 0.26, dark, 0, HIGH - 0.15, z).castShadow = false;

    // Batente, soleira e as duas folhas.
    for (const s of [-1, 1])
      this.box(0.13, LINTEL + 0.13, 0.2, steel, s * (GATE / 2 + 0.05), (LINTEL + 0.13) / 2, DEEP + 0.04);
    this.box(GATE + 0.24, 0.15, 0.2, steel, 0, LINTEL + 0.07, DEEP + 0.04);
    this.box(GATE, 0.02, 0.34, steel, 0, 0.005, DEEP - 0.05);
    for (const s of [0, 1]) {
      const g = this.keep(new T.BoxGeometry(GATE / 2, LINTEL, 0.05)),
        map = g.attributes.uv;
      for (let i = 0; i < map.count; i++) map.setX(i, map.getX(i) / 2 + s / 2);
      const leaf = this.put(g, door, (s - 0.5) * (GATE / 2), LINTEL / 2, DEEP - 0.07);
      leaf.receiveShadow = true;
      this.leaves.push(leaf);
    }
    // A cabine, vista quando abre.
    const inner = this.surface("porta", 1);
    inner.metalness = 0.4;
    inner.color.set(0x8a8378);
    inner.emissive.set(0xffc27c);
    inner.emissiveMap = inner.map;
    inner.emissiveIntensity = 0;
    this.cabinWall.push(inner);
    const room = (w: number, h: number, x: number, y: number, z: number, ry: number, rx = 0) => {
      const m = this.put(this.keep(new T.PlaneGeometry(w, h)), inner, x, y, z);
      m.rotation.set(rx, ry, 0);
    };
    room(GATE + 0.1, 2.4, 0, 1.2, DEEP - 1.7, 0);
    room(1.7, 2.4, -GATE / 2 - 0.04, 1.2, DEEP - 0.9, Math.PI / 2);
    room(1.7, 2.4, GATE / 2 + 0.04, 1.2, DEEP - 0.9, -Math.PI / 2);
    room(GATE + 0.1, 1.7, 0, 2.38, DEEP - 0.9, 0, Math.PI / 2);
    this.cabin.position.set(0, 2.05, DEEP - 0.8);

    // Botoeira e mostrador do andar.
    this.box(0.13, 0.3, 0.035, steel, 1.32, 1.18, DEEP + 0.02);
    const amber = this.keep(
      new T.MeshStandardMaterial({ color: black, emissive: 0xffa84a, emissiveIntensity: 2.2 }),
    );
    this.put(this.keep(new T.CylinderGeometry(0.018, 0.018, 0.01, 18)), amber, 1.32, 1.24, DEEP + 0.042).rotation.x = Math.PI / 2;
    this.put(this.keep(new T.CylinderGeometry(0.018, 0.018, 0.01, 18)), dark, 1.32, 1.13, DEEP + 0.042).rotation.x = Math.PI / 2;

    // Luz de emergência sobre a porta: caixa com grade e duas lâmpadas.
    this.bulb = this.keep(
      new T.MeshStandardMaterial({ color: 0xfff0d6, emissive: WARM, emissiveIntensity: 5 }),
    );
    this.box(0.56, 0.17, 0.1, steel, 0, 2.66, DEEP + 0.05);
    this.box(0.48, 0.1, 0.03, this.bulb, 0, 2.66, DEEP + 0.105);
    for (let i = -3; i <= 3; i++) this.box(0.008, 0.13, 0.008, dark, i * 0.075, 2.66, DEEP + 0.135);
    this.lamp.position.set(0, 2.6, DEEP + 0.55);
    const ring = this.keep(glow(2.6));
    this.halo = new T.Sprite(
      this.keep(
        new T.SpriteMaterial({ map: ring, color: 0xffb870, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.5, fog: false }),
      ),
    );
    this.halo.position.set(0, 2.64, DEEP + 0.3);
    this.halo.scale.set(3.4, 2.1, 1);
    this.root.add(this.halo);

    // Canos e eletrocalha no alto, e um quadro de força na lateral.
    const tube = (r: number, l: number, m: T.Material, x: number, y: number, z: number, up = false) => {
      const c = this.put(this.keep(new T.CylinderGeometry(r, r, l, 14)), m, x, y, z);
      if (!up) c.rotation.z = Math.PI / 2;
      c.castShadow = true;
      return c;
    };
    tube(0.07, WIDE, pipe, 0, 3.28, DEEP + 0.16);
    tube(0.045, WIDE, lag, 0, 3.08, DEEP + 0.12);
    tube(0.03, 3.1, steel, -3.3, 1.55, DEEP + 0.05, true);
    tube(0.055, 3.3, pipe, 3.75, 1.65, DEEP + 0.09, true);
    for (const y of [0.5, 1.7, 2.8]) this.box(0.15, 0.04, 0.16, steel, 3.75, y, DEEP + 0.08);
    for (const x of [-4, -1.5, 1.5, 4]) this.box(0.03, 0.62, 0.05, steel, x, 3.42, DEEP + 0.16);
    this.box(0.62, 0.86, 0.17, lag, -3.3, 1.62, DEEP + 0.09);
    this.box(0.56, 0.8, 0.02, solid(0x5b574c, 0.6, 0.2), -3.3, 1.62, DEEP + 0.185);
    this.box(0.02, 0.1, 0.03, steel, -3.08, 1.62, DEEP + 0.2);
    // Caixotes e um carrinho esquecidos, para a cena ter escala.
    const crate = solid(0x4c3f2f, 0.95),
      lid = solid(0x3c332a, 0.95);
    const stack = (x: number, z: number, turn: number, s: number, y = 0) => {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = turn;
      this.root.add(g);
      const add = (w: number, h: number, d: number, m: T.Material, px: number, py: number, pz: number) => {
        const b = this.box(w, h, d, m, px, py, pz);
        g.add(b);
      };
      add(s, s * 0.8, s, crate, 0, s * 0.4, 0);
      for (const e of [-1, 1]) {
        add(s * 1.03, s * 0.12, s * 1.03, lid, 0, s * (0.4 + e * 0.33), 0);
        add(s * 0.1, s * 0.8, s * 1.04, lid, e * s * 0.42, s * 0.4, 0);
      }
    };
    stack(3.35, -2.9, 0.2, 0.72);
    stack(3.28, -2.95, -0.25, 0.5, 0.59);
    stack(4.15, -2.5, 0.5, 0.62);
    stack(-4.2, -2.85, -0.3, 0.8);
    const drum = tube(0.29, 0.86, solid(0x3d4038, 0.55, 0.5), -3.45, 0.43, -2.95, true);
    drum.receiveShadow = true;
    for (const y of [0.3, 0.57]) tube(0.3, 0.025, steel, -3.45, y, -2.95, true);

    // Piso molhado.
    const plane = this.keep(new T.PlaneGeometry(WIDE, 13));
    const tile = plane.attributes.uv;
    for (let i = 0; i < tile.count; i++) tile.setXY(i, tile.getX(i) * 2.5 + 0.13, tile.getY(i) * 3.25 + 0.36);
    ground.envMapIntensity = 0.5;
    ground.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.wet);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 lens; varying vec4 vLens;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvLens = lens * modelMatrix * vec4(transformed, 1.);");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D mirror; uniform float shine; varying vec4 vLens;")
        .replace(
          "#include <opaque_fragment>",
          `{
  vec2 at = vLens.xy / vLens.w;
  float wetness = 1. - smoothstep(.05, .8, roughnessFactor);
  float open = pow(1. - max(0., dot(normalize(vViewPosition), normalize(vNormal))), 3.);
  // Poça espelha; concreto úmido só borra.
  float blur = mix(4.2, .6, wetness * wetness);
  vec2 off = normal.xy * .028;
  vec3 seen = textureLod(mirror, at + off, blur).rgb * .5
    + (textureLod(mirror, at + off + vec2(0., .006 + .01 * blur), blur).rgb + textureLod(mirror, at + off - vec2(0., .004 + .01 * blur), blur).rgb) * .25;
  seen = pow(seen, vec3(2.2)); seen /= 1.28 - min(seen, vec3(1.));
  outgoingLight += seen * shine * (.1 + .9 * open) * (.1 + 1.15 * wetness * wetness);
}
#include <opaque_fragment>`,
        );
    };
    this.floor = this.put(plane, ground, 0, 0, 2.8);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;

    // Sombra de contato: uma sob cada pé e uma maior sob o corpo.
    const spot = this.keep(glow(1.7));
    this.shades = new T.InstancedMesh(
      this.keep(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
      this.keep(new T.MeshBasicMaterial({ map: spot, color: 0x000000, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })),
      24,
    );
    this.shades.frustumCulled = false;
    this.shades.renderOrder = 1;
    this.shades.count = 0;
    this.root.add(this.shades);

    // Névoa rasteira e feixe da lâmpada.
    this.haze = this.keep(
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 }, tint: { value: new T.Color(0x8b8172) } },
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 vUv; varying float vSeed; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vSeed = w.z; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec2 vUv; varying float vSeed; uniform float time; uniform vec3 tint;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p = vec2(vUv.x * 9. + vSeed * 3. + time * .07, vUv.y * 2.4 - time * .025);
  float c = n(p) * .55 + n(p * 2.3 + time * .05) * .3 + n(p * 5.1) * .15;
  float a = smoothstep(.28, .85, c) * pow(1. - vUv.y, 1.6) * smoothstep(0., .1, vUv.y) * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x);
  float mid = exp(-pow((vUv.x - .5) * 3.4, 2.));
  gl_FragColor = vec4(tint * (.035 + .16 * mid), a * .5); }`,
      }),
    );
    const veil = this.keep(new T.PlaneGeometry(WIDE, 1.35));
    for (const z of [-2.6, -1.1]) {
      const m = this.put(veil, this.haze, 0, 0.64, z);
      m.receiveShadow = false;
      m.renderOrder = 3;
    }

    // Poeira no ar.
    const n = 170,
      spread = new Float32Array(n * 3),
      kind = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      spread.set([(Math.random() - 0.5) * 7, Math.random() * 3, -3 + Math.random() * 6.4], i * 3);
      kind[i] = Math.random();
    }
    const cloud = this.keep(new T.BufferGeometry());
    cloud.setAttribute("position", new T.BufferAttribute(spread, 3));
    cloud.setAttribute("kind", new T.BufferAttribute(kind, 1));
    this.motes = this.keep(
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 }, size: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute float kind; uniform float time, size; varying float vA;
void main(){ vec3 p = position; float t = time * (.05 + kind * .06);
  p.x += sin(t * 2.1 + kind * 40.) * .35; p.z += cos(t * 1.7 + kind * 70.) * .3; p.y = mod(p.y - time * (.008 + kind * .018) + sin(t * 3. + kind * 20.) * .06, 3.);
  vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
  gl_PointSize = size * (.006 + .011 * kind * kind) / -v.z;
  vA = (.25 + .75 * pow(.5 + .5 * sin(time * (.4 + kind) + kind * 90.), 2.)) * smoothstep(3., 2.3, p.y) * smoothstep(0., .25, p.y); }`,
        fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .8, .55) * .5, vA * pow(max(0., 1. - d), 1.5) * .6); }`,
      }),
    );
    const motes = new T.Points(cloud, this.motes);
    motes.frustumCulled = false;
    motes.renderOrder = 4;
    this.root.add(motes);

    // Luzes: principal quente do alto à esquerda, recortes frios por trás.
    this.key.position.set(-2.9, 3.55, 5.4);
    this.key.target.position.set(0.1, 0.95, 0.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.camera.near = 2;
    this.key.shadow.camera.far = 13;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.018;
    this.key.shadow.radius = 4;
    const rim = (x: number, power: number, color: number) => {
      const l = new T.SpotLight(color, power, 11, 0.62, 0.9, 1.6);
      l.position.set(x, 3.15, -3.1);
      l.target.position.set(-x * 0.12, 1.1, 0.6);
      this.root.add(l, l.target);
    };
    rim(3.4, 96, 0xb9c8d6);
    rim(-3.5, 78, 0xaebccb);
    this.root.add(
      this.key,
      this.key.target,
      this.star,
      this.star.target,
      this.lamp,
      this.cabin,
      new T.HemisphereLight(0x7d8083, 0x40342a, 1),
    );
    this.fuse();
  }
  /** Junta tudo que não se mexe e usa o mesmo material: dezenas de peças viram poucas. */
  private fuse() {
    this.root.updateMatrixWorld(true);
    const groups = new Map<string, T.Mesh[]>();
    this.root.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh || o === this.shades || o === this.floor || this.leaves.includes(m)) return;
      const mat = m.material as T.Material;
      if (!/Standard|Lambert/.test(mat.type)) return;
      const key = mat.uuid + m.castShadow;
      groups.set(key, [...(groups.get(key) ?? []), m]);
    });
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const parts = list.map((m) => {
          const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          return g.applyMatrix4(m.matrixWorld);
        }),
        all = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (!all) continue;
      const one = this.put(this.keep(all), list[0].material as T.Material, 0, 0, 0);
      one.castShadow = list[0].castShadow;
      list.forEach((m) => m.removeFromParent());
    }
  }

  private keep<V extends { dispose(): void }>(v: V) {
    this.own.add(v);
    return v;
  }
  private put(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }
  private box(w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) {
    const b = this.put(this.keep(new T.BoxGeometry(w, h, d)), m, x, y, z);
    b.castShadow = true;
    return b;
  }
  /** Cor e relevo de `public/turma/palco-*.webp`. Se faltar, fica a cor lisa. */
  private surface(name: string, bump: number): T.MeshStandardMaterial;
  private surface(name: string, bump: number, matte: T.MeshLambertMaterial): T.MeshLambertMaterial;
  private surface(
    name: string,
    bump: number,
    m: T.MeshStandardMaterial | T.MeshLambertMaterial = new T.MeshStandardMaterial({ color: 0x55524a, roughness: 0.8 }),
  ) {
    this.keep(m);
    const loader = new T.TextureLoader();
    this.pending.push(
      Promise.all([
        loader.loadAsync(served(`turma/palco-${name}.webp`)),
        loader.loadAsync(served(`turma/palco-${name}-m.webp`)),
      ])
        .then(([map, relief]) => {
          if (this.dead) return [map, relief].forEach((t) => t.dispose());
          for (const t of [map, relief]) {
            this.keep(t);
            t.wrapS = t.wrapT = T.RepeatWrapping;
            t.anisotropy = 6;
          }
          map.colorSpace = T.SRGBColorSpace;
          m.map = map;
          if (m.emissiveIntensity === 0 || m.emissive.r) m.emissiveMap = map;
          m.color.set(name === "parede" ? 0xc9c4b8 : 0xffffff);
          m.normalMap = relief;
          m.normalScale.setScalar(bump * 0.5);
          if (m instanceof T.MeshStandardMaterial) {
            m.roughnessMap = relief;
            m.roughness = 1;
          }
          const before = m.onBeforeCompile;
          // O relevo guarda só x e y; o azul leva a aspereza.
          m.onBeforeCompile = (s, r) => {
            before.call(m, s, r);
            s.fragmentShader = s.fragmentShader
              .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * texture2D(roughnessMap, vRoughnessMapUv).b;")
              .replace(
                "#include <normal_fragment_maps>",
                "vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2. - 1., 0.); mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN);",
              );
          };
          m.customProgramCacheKey = () => "palco-" + name;
          m.needsUpdate = true;
        })
        .catch((e) => console.warn("Cenário do lobby:", e)),
    );
    return m;
  }
  private pending: Promise<unknown>[] = [];
  private dead = false;
  /** As texturas chegaram (ou falharam). */
  ready = () => Promise.all(this.pending);

  /** Em tela em pé a turma fica mais junta: a luz sobe para ninguém fazer sombra no rosto do outro. */
  frame(tall: boolean, at: { x: number; z: number }) {
    this.star.position.set(at.x - 0.9, 2.15, at.z + 3.4);
    this.star.target.position.set(at.x, 1.42, at.z);
    if (tall) this.key.position.set(-0.7, 4.7, 6);
    else this.key.position.set(-2.9, 3.55, 5.4);
  }
  /** Sombras de contato: pontos no chão com tamanho e força. */
  shade(list: { x: number; z: number; size: number }[]) {
    const m = new T.Matrix4();
    list.slice(0, 24).forEach((s, i) => {
      m.makeScale(s.size, 1, s.size).setPosition(s.x, 0.004 + i * 0.0001, s.z);
      this.shades.setMatrixAt(i, m);
    });
    this.shades.count = Math.min(24, list.length);
    this.shades.instanceMatrix.needsUpdate = true;
  }
  step(dt: number, time: number, calm: boolean) {
    this.haze.uniforms.time.value = this.motes.uniforms.time.value = calm ? 0 : time;
    this.gate += Math.sign(this.gateWant - this.gate) * Math.min(Math.abs(this.gateWant - this.gate), dt / 1.15);
    const g = this.gate * this.gate * (3 - 2 * this.gate);
    this.leaves.forEach((l, i) => (l.position.x = (i - 0.5) * (GATE / 2) * (1 + g * 1.94)));
    // Um tropeço raro na luz de emergência, nunca um pisca-pisca.
    this.flick -= dt;
    if (this.flick < 0) this.flick = 11 + Math.random() * 16;
    const dip = !calm && this.flick < 0.34 ? 0.45 + 0.4 * Math.abs(Math.sin(this.flick * 31)) : 1;
    this.dull = dip < this.dull ? dip : Math.min(1, this.dull + dt * 2.5);
    this.lamp.intensity = 11 * this.dull;
    this.bulb.emissiveIntensity = 5 * this.dull;
    this.halo.material.opacity = 0.42 * this.dull;
    this.cabin.intensity = 46 * g;
    for (const m of this.cabinWall) m.emissiveIntensity = 1.5 * g;
  }
  resize(w: number, h: number, mirror: number) {
    this.motes.uniforms.size.value = h * 2.1;
    this.wet.shine.value = mirror ? 1 : 0;
    if (mirror) this.mirror.setSize(Math.max(4, Math.round(w * mirror)), Math.max(4, Math.round(h * mirror)));
  }
  /** Desenha o que o piso molhado vai refletir. */
  reflect(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
    // Reflexo num quadro, sombras no outro: ninguém nota, e cada quadro pesa menos.
    this.odd = !this.odd;
    if (this.odd) renderer.shadowMap.needsUpdate = true;
    if (!this.wet.shine.value || this.odd) return;
    const e = this.eye;
    // A câmera do outro lado do chão, de ponta-cabeça.
    const look = new T.Vector3(0, 0, -1).transformDirection(camera.matrixWorld),
      p = new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
    p.y *= -1;
    look.y *= -1;
    e.matrixWorld
      .lookAt(p, look.add(p), new T.Vector3(0, -1, 0))
      .setPosition(p);
    e.matrixWorldAutoUpdate = false;
    e.matrixWorldInverse.copy(e.matrixWorld).invert();
    e.projectionMatrix.copy(camera.projectionMatrix);
    e.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    this.wet.lens.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(e.projectionMatrix)
      .multiply(e.matrixWorldInverse);
    this.floor.visible = this.shades.visible = false;
    renderer.setRenderTarget(this.mirror);
    renderer.clear();
    renderer.render(scene, e);
    renderer.setRenderTarget(null);
    this.floor.visible = this.shades.visible = true;
  }
  dispose() {
    this.dead = true;
    this.key.shadow.dispose();
    this.shades.dispose();
    this.own.forEach((o) => o.dispose());
  }
}

/** Ambiente para os brilhos da pele e do metal: um teto morno e um fundo frio. */
export function ambience(renderer: T.WebGLRenderer) {
  const s = new T.Scene(),
    own: { dispose(): void }[] = [],
    pane = (color: number, power: number, w: number, h: number, x: number, y: number, z: number) => {
      const g = new T.PlaneGeometry(w, h),
        m = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }),
        p = new T.Mesh(g, m);
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      s.add(p);
      own.push(g, m);
    };
  s.background = new T.Color(0x14130f);
  pane(0xffd9b0, 5, 4, 3, -5, 4, 6);
  pane(0xffb878, 2, 3, 1, 0, 2.4, -6);
  pane(0xa9bccd, 2.4, 3, 5, 7, 2, -3);
  pane(0xa9bccd, 1.8, 3, 5, -7, 2, -3);
  pane(0x4a3d2e, 0.6, 14, 14, 0, -4, 0);
  const maker = new T.PMREMGenerator(renderer),
    out = maker.fromScene(s, 0.03);
  maker.dispose();
  own.forEach((o) => o.dispose());
  return out;
}
