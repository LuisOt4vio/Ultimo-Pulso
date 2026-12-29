import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  arm,
  person,
  type ArmLook,
  type Look,
  type Person,
} from "./actors";

/**
 * Oficina das memórias: peças de cenário feitas por código e o elenco de
 * actors.ts, usados pelas cenas de recallSets.ts. Pessoas olham para +Z; mãos em primeira
 * pessoa apontam para -Z, com o punho na origem e a palma para -Y.
 */
export type { Look, Person };
export type Vec = [number, number, number];
type Ctx = CanvasRenderingContext2D;
type Draw = (p: Ctx, r: () => number, w: number, h: number) => void;

export function dice(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

type Ring = [y: number, rx: number, rz: number, z?: number, x?: number];
/** Pele lisa que passa por anéis elípticos. A frente (+Z) fica em u = 0,5. */
export function loft(rings: Ring[], around = 20, sub = 4) {
  const rows = (rings.length - 1) * sub,
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const at = (i: number, k: number) =>
    rings[Math.max(0, Math.min(rings.length - 1, i))][k] ?? 0;
  const value = (t: number, k: number) => {
    const i = Math.min(rings.length - 2, Math.floor(t)),
      f = t - i,
      [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
    return (
      b +
      0.5 *
        f *
        (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    );
  };
  for (let j = 0; j <= rows; j++) {
    const t = j / sub,
      [y, rx, rz, z, x] = [0, 1, 2, 3, 4].map((k) => value(t, k));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      pos.push(
        x - Math.sin(a) * Math.max(0, rx),
        y,
        z - Math.cos(a) * Math.max(0, rz),
      );
      uv.push(i / around, j / rows);
      if (i < around && j < rows) {
        const n = j * (around + 1) + i,
          m = n + around + 1;
        index.push(n, n + 1, m, n + 1, m + 1, m);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  // Anéis de cima para baixo pedem as faces ao contrário.
  geo.setIndex(
    rings[0][0] < rings[rings.length - 1][0] ? index : index.reverse(),
  );
  geo.computeVertexNormals();
  return geo;
}

/** Junta as peças de um grupo por material: poucas chamadas de desenho. */
export function bake(group: T.Object3D) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(),
    parts = new Map<T.Material, T.BufferGeometry[]>();
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const flat = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone(),
      m = inverse.clone().multiply(o.matrixWorld);
    for (const name of Object.keys(flat.attributes))
      if (!["position", "normal", "uv"].includes(name))
        flat.deleteAttribute(name);
    flat.morphAttributes = {};
    flat.applyMatrix4(m);
    if (m.determinant() < 0)
      for (const a of Object.values(flat.attributes) as T.BufferAttribute[])
        for (let i = 0; i < a.count; i += 3)
          for (let k = 0; k < a.itemSize; k++) {
            const v = a.getComponent(i, k);
            a.setComponent(i, k, a.getComponent(i + 1, k));
            a.setComponent(i + 1, k, v);
          }
    const list = parts.get(o.material as T.Material) ?? [];
    list.push(flat);
    parts.set(o.material as T.Material, list);
  });
  group.clear();
  for (const [m, list] of parts) {
    const mesh = new T.Mesh(mergeGeometries(list), m);
    for (const g of list) g.dispose();
    mesh.castShadow = mesh.receiveShadow = !m.transparent;
    group.add(mesh);
  }
  return group;
}

const spot = new T.Vector3();

export class Kit {
  private owned: { dispose(): void }[] = [];
  readonly cube = this.own(new T.BoxGeometry());
  readonly round = this.own(new T.CylinderGeometry(1, 1, 1, 18));
  readonly ball = this.own(new T.SphereGeometry(1, 16, 12));
  constructor(readonly root: T.Object3D) {}

  own<V extends { dispose(): void }>(v: V) {
    this.owned.push(v);
    return v;
  }
  dispose() {
    this.root.traverse((o) => {
      // As malhas do elenco são de todas as cenas: ficam.
      if (
        (o instanceof T.Mesh || o instanceof T.Points) &&
        !o.geometry.userData.shared
      )
        o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    for (const o of this.owned) o.dispose();
    this.owned.length = 0;
  }

  paint(w: number, h: number, draw: Draw, seed = 7) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!, dice(seed * 7919 + w), w, h);
    const tex = this.own(new T.CanvasTexture(c));
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }
  mat(color: number, map: T.Texture | null = null, glow = 0) {
    return this.own(
      new T.MeshLambertMaterial({
        color,
        map,
        emissive: glow,
        emissiveMap: glow ? map : null,
      }),
    );
  }
  glow(color: number, map: T.Texture | null = null) {
    return this.own(new T.MeshBasicMaterial({ color, map }));
  }
  /**
   * Corpo de luz: contorno aceso e miolo escuro, sem emenda entre as peças.
   * `shade` escurece por cima: rosto e dobras.
   */
  ghost(color: number, power = 1, shade: T.Texture | null = null) {
    return this.own(
      new T.ShaderMaterial({
        side: T.DoubleSide,
        defines: shade ? { SHADE: "" } : {},
        uniforms: {
          shade: { value: shade },
          tint: { value: new T.Color(color) },
          power: { value: power },
        },
        vertexShader:
          "varying vec3 vN;varying vec3 vP;varying vec2 vU;void main(){vU=uv;vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform vec3 tint;uniform float power;uniform sampler2D shade;varying vec3 vN;varying vec3 vP;varying vec2 vU;void main(){vec3 n=normalize(vN);float f=1.-abs(dot(n,normalize(vP)));float a=(.035+1.25*pow(f,2.5))*power*exp(-.012*dot(vP,vP));\n#ifdef SHADE\na*=texture2D(shade,vU).r;\n#endif\ngl_FragColor=vec4(tint*a+vec3(.004,.02,.019),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
  }
  /**
   * Clarão em volta de uma lanterna acesa: ofusca quem olha, então passa na
   * frente da mão que a segura. O degradê vai na cor, e não na transparência:
   * em luz linear, um degrau de transparência já desenha a borda do disco.
   */
  halo(color: number, size: number, parent: T.Object3D, at: Vec) {
    const map = this.paint(128, 128, (p) => {
      const g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let i = 0; i <= 24; i++) {
        const r = i / 24,
          a = Math.exp(-((r / 0.05) ** 2)) + 0.13 * (1 - r) ** 5,
          v = Math.round(255 * Math.min(1, a) ** (1 / 2.2));
        g.addColorStop(r, `rgb(${v},${v},${v})`);
      }
      p.fillStyle = g;
      p.fillRect(0, 0, 128, 128);
    });
    const s = new T.Sprite(
      this.own(
        new T.SpriteMaterial({
          map,
          color,
          blending: T.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          fog: false,
        }),
      ),
    );
    s.scale.setScalar(size);
    s.position.set(...at);
    parent.add(s);
    return s;
  }
  /** `pane`: chapa fina; uma face só, com o véu das duas, custa a metade. */
  glass(color = 0x9fd8dc, veil = 0.09, pane = false) {
    // O jogo mistura em luz linear, onde um véu claro pesa bem mais no escuro.
    const face = veil ** 1.7,
      opacity = pane ? 1 - (1 - face) ** 2 : face;
    return this.own(
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: pane ? T.FrontSide : T.DoubleSide,
      }),
    );
  }
  group(parent: T.Object3D = this.root, at: Vec = [0, 0, 0]) {
    const g = new T.Group();
    g.position.set(...at);
    parent.add(g);
    return g;
  }
  put(
    geo: T.BufferGeometry,
    m: T.Material,
    at: Vec = [0, 0, 0],
    size: Vec = [1, 1, 1],
    turn: Vec = [0, 0, 0],
    parent: T.Object3D = this.root,
  ) {
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(...at);
    mesh.scale.set(...size);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = !m.transparent;
    parent.add(mesh);
    return mesh;
  }
  box(m: T.Material, at: Vec, size: Vec, turn?: Vec, parent?: T.Object3D) {
    return this.put(this.cube, m, at, size, turn, parent);
  }
  /** Cilindro de raio e altura dados, em pé. */
  rod(
    m: T.Material,
    at: Vec,
    r: number,
    h: number,
    turn?: Vec,
    parent?: T.Object3D,
  ) {
    return this.put(this.round, m, at, [r, h, r], turn, parent);
  }
  /** Cano ou cabo que passa pelos pontos. */
  pipe(m: T.Material, pts: Vec[], r: number, parent?: T.Object3D, sides = 10) {
    const curve = new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q)));
    return this.put(
      new T.TubeGeometry(curve, pts.length * 7, r, sides),
      m,
      undefined,
      undefined,
      undefined,
      parent,
    );
  }

  // ---- Superfícies
  metal(tint = "#39444a", seed = 3, panel = 128) {
    return this.paint(
      512,
      512,
      (p, r) => {
        p.fillStyle = tint;
        p.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += panel)
          for (let x = 0; x < 512; x += panel * 2) {
            const v = r();
            p.fillStyle =
              v < 0.5
                ? `rgba(0,0,0,${v * 0.4})`
                : `rgba(255,255,255,${(v - 0.5) * 0.1})`;
            p.fillRect(x, y, panel * 2, panel);
            p.strokeStyle = "rgba(0,0,0,0.75)";
            p.lineWidth = 4;
            p.strokeRect(x, y, panel * 2, panel);
            p.strokeStyle = "rgba(255,255,255,0.1)";
            p.lineWidth = 1.5;
            p.strokeRect(x + 4, y + 4, panel * 2 - 8, panel - 8);
            p.fillStyle = "rgba(0,0,0,0.55)";
            for (const [a, b] of [
              [12, 12],
              [panel * 2 - 12, 12],
              [12, panel - 12],
              [panel * 2 - 12, panel - 12],
            ]) {
              p.beginPath();
              p.arc(x + a, y + b, 3, 0, 7);
              p.fill();
            }
          }
        stain(p, r, 512, 512, 60);
      },
      seed,
    );
  }
  floor(tint = "#2a3136", seed = 5) {
    return this.paint(
      512,
      512,
      (p, r) => {
        p.fillStyle = tint;
        p.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 128)
          for (let x = 0; x < 512; x += 128) {
            p.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "190,210,220"},${r() * 0.09})`;
            p.fillRect(x, y, 128, 128);
            p.strokeStyle = "rgba(0,0,0,0.8)";
            p.lineWidth = 3;
            p.strokeRect(x, y, 128, 128);
          }
        for (let i = 0; i < 40; i++) {
          const x = r() * 512,
            y = r() * 512,
            s = 14 + r() * 70,
            g = p.createRadialGradient(x, y, 0, x, y, s);
          g.addColorStop(0, `rgba(6,5,5,${0.2 + r() * 0.25})`);
          g.addColorStop(1, "rgba(6,5,5,0)");
          p.fillStyle = g;
          p.fillRect(x - s, y - s, s * 2, s * 2);
        }
      },
      seed,
    );
  }
  /** Frente de rack: gavetas, grelhas e luzes. */
  rack(led = "#5fe6d2", seed = 9) {
    return this.paint(
      256,
      512,
      (p, r) => {
        p.fillStyle = "#12171b";
        p.fillRect(0, 0, 256, 512);
        for (let y = 6; y < 506; y += 26) {
          const g = p.createLinearGradient(0, y, 0, y + 22);
          g.addColorStop(0, "#3a444b");
          g.addColorStop(0.2, "#20272c");
          g.addColorStop(1, "#0c1013");
          p.fillStyle = g;
          p.fillRect(8, y, 240, 22);
          p.fillStyle = "rgba(0,0,0,0.7)";
          for (let x = 70; x < 200; x += 7) p.fillRect(x, y + 5, 4, 12);
          for (let i = 0; i < 4; i++)
            if (r() < 0.62) {
              p.fillStyle = r() < 0.16 ? "#ff5442" : led;
              p.globalAlpha = 0.45 + r() * 0.55;
              p.fillRect(18 + i * 10, y + 8, 5, 4);
              p.globalAlpha = 1;
            }
        }
        stain(p, r, 256, 512, 16);
      },
      seed,
    );
  }
  /** Tela redesenhável: `draw` recebe o contexto a cada chamada. */
  screen(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    // Pintado na memória comum: na placa, cada repintura fazia o quadro inteiro
    // esperar por ela, e a cena caía para um terço da velocidade.
    const p = c.getContext("2d", { willReadFrequently: true })!,
      tex = this.own(new T.CanvasTexture(c)),
      mat = this.glow(0xffffff, tex);
    tex.colorSpace = T.SRGBColorSpace;
    let last = "";
    return {
      mat,
      /** Só repinta quando a chave muda. */
      draw(key: string, paint: (p: Ctx, w: number, h: number) => void) {
        if (key === last) return;
        last = key;
        p.save();
        p.fillStyle = "#04090a";
        p.fillRect(0, 0, w, h);
        paint(p, w, h);
        p.restore();
        p.fillStyle = "rgba(0,0,0,0.22)";
        for (let y = 0; y < h; y += 4) p.fillRect(0, y, w, 1.5);
        tex.needsUpdate = true;
      },
    };
  }

  // ---- Pessoas (actors.ts)
  private readonly people: Person[] = [];
  readonly person = (look: Look, at: Vec = [0, 0, 0], turn = 0) => {
    const p = person((v) => this.own(v), look);
    p.root.position.set(...at);
    p.root.rotation.y = turn;
    this.root.add(p.root);
    this.people.push(p);
    return p;
  };
  /**
   * Longe da câmera vale a malha leve; de perto, a inteira. E quem está mais
   * perto é desenhado antes: o que fica escondido atrás nem chega a ser pintado.
   */
  detail(eye: T.Vector3) {
    for (const p of this.people) {
      if (!p.root.visible) continue;
      const far = p.root.getWorldPosition(spot).setY(eye.y).distanceTo(eye);
      p.lighten(far > 3.4);
      // Deitado, quase todo ele está debaixo do lençol: fica para depois do quarto.
      p.mesh.renderOrder = p.mesh.userData.lying ? 100 + far : far - 100;
    }
  }
  readonly arm = (look: ArmLook) => {
    const a = arm((v) => this.own(v), look);
    this.root.add(a.root);
    return a;
  };
}

function stain(p: Ctx, r: () => number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = r() * w,
      y = r() * h,
      len = 20 + r() * h * 0.3,
      g = p.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(${r() < 0.5 ? "74,36,16" : "8,8,8"},0.36)`);
    g.addColorStop(1, "rgba(12,9,8,0)");
    p.fillStyle = g;
    p.fillRect(x, y, 1 + r() * 7, len);
  }
}
