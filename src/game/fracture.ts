import * as T from "three";
import { dice, type Kit, type Vec } from "./cast";

/**
 * Vidro trincado a partir do ponto do golpe, como vidro laminado: um miolo
 * moído, riscos que correm para fora quase retos e anéis que os ligam. Cada
 * pedaço entre eles fica um pouco torto e desvia o que se vê por trás.
 */
type Spot2 = [number, number];
type Facet = Spot2[];
const TAU = Math.PI * 2;

/** Riscos e pedaços num disco de raio 1. Só contas. */
export function shatter(seed: number, spokes = 27) {
  const r = dice(seed * 7919 + 31),
    rings = [0, 0.03, 0.065, 0.12, 0.21, 0.36, 0.6, 1],
    lines: { pts: Spot2[]; wide: number }[] = [],
    facets: Facet[] = [];
  // Vãos desiguais: uns riscos quase colados, outros bem longe do vizinho.
  const gaps = Array.from({ length: spokes }, () => 0.25 + r() ** 2 * 1.9),
    whole = gaps.reduce((sum, g) => sum + g, 0);
  let turned = r();
  const grid = gaps.map((gap) => {
    turned += gap / whole;
    let a = turned * TAU;
    // Poucos vão longe; a maioria morre no caminho.
    const end = r() < 0.34 ? 0.7 + r() * 0.3 : 0.12 + r() * 0.5;
    return {
      end,
      at: rings.map((q) => {
        a += (r() - 0.5) * 0.07;
        const d = q * (0.78 + r() * 0.44);
        return [Math.cos(a) * d, Math.sin(a) * d] as Spot2;
      }),
    };
  });
  grid.forEach((s, i) => {
    const n = grid[(i + 1) % spokes],
      last = rings.findIndex((q) => q >= s.end);
    lines.push({ pts: s.at.slice(0, last + 1), wide: 1 });
    // Alguns riscos se abrem em dois antes de morrer.
    if (r() < 0.55) {
      const from = s.at[Math.min(last, r() < 0.5 ? 4 : 5)],
        turn = (r() < 0.5 ? -1 : 1) * (0.2 + r() * 0.4),
        a = Math.atan2(from[1], from[0]) + turn,
        far = 0.06 + r() * 0.26;
      lines.push({
        pts: [from, [from[0] + Math.cos(a) * far, from[1] + Math.sin(a) * far]],
        wide: 0.6,
      });
    }
    for (let k = 1; k < rings.length; k++) {
      // Perto do golpe o anel fecha inteiro; longe, só aqui e ali.
      if (k < rings.length - 1 && r() < [0.9, 0.85, 0.62, 0.42, 0.24, 0.1, 0][k - 1])
        lines.push({ pts: [s.at[k], n.at[k]], wide: 0.6 });
      facets.push(
        k === 1
          ? [s.at[0], s.at[1], n.at[1]]
          : [s.at[k - 1], s.at[k], n.at[k], n.at[k - 1]],
      );
    }
  });
  return { lines, facets };
}

/** Vermelho: risco. Verde e azul: para onde cada pedaço entorta. */
function chart(k: Kit, seed: number, made: ReturnType<typeof shatter>, size: number) {
  // Vidro grande, folha maior: o risco continua fino.
  const SIZE = size > 1 ? 2048 : 1024;
  const tex = k.paint(
    SIZE,
    SIZE,
    (p, r) => {
      const at = ([x, y]: Spot2): Spot2 => [
        (x * 0.5 + 0.5) * SIZE,
        (0.5 - y * 0.5) * SIZE,
      ];
      p.fillStyle = "rgb(0,128,128)";
      p.fillRect(0, 0, SIZE, SIZE);
      for (const f of made.facets) {
        const d = Math.hypot(...f[1]),
          bent = 1 - 0.6 * Math.min(1, d),
          tone = () => Math.round(128 + (r() - 0.5) * 250 * bent);
        p.fillStyle = `rgb(0,${tone()},${tone()})`;
        p.beginPath();
        f.forEach((v, i) => p[i ? "lineTo" : "moveTo"](...at(v)));
        p.fill();
      }
      p.globalCompositeOperation = "lighter";
      p.lineCap = "round";
      for (const { pts, wide } of made.lines)
        for (let i = 1; i < pts.length; i++) {
          // Cada lasca pega a luz de um jeito: umas somem, outras acendem.
          const [x0, y0] = at(pts[i - 1]),
            [x1, y1] = at(pts[i]),
            far = Math.hypot(...pts[i]),
            lit = (0.35 + r() * 0.65) * (1 - 0.55 * far),
            n = 5;
          for (let j = 0; j < n; j++) {
            const u = j / n,
              v = (j + 1.04) / n;
            p.strokeStyle = `rgb(${Math.round(255 * lit * (0.75 + 0.25 * r()))},0,0)`;
            p.lineWidth = wide * (2 - 0.9 * far);
            p.beginPath();
            p.moveTo(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
            p.lineTo(x0 + (x1 - x0) * v, y0 + (y1 - y0) * v);
            p.stroke();
          }
          p.strokeStyle = `rgb(${Math.round(30 * lit)},0,0)`;
          p.lineWidth = wide * 6;
          p.beginPath();
          p.moveTo(x0, y0);
          p.lineTo(x1, y1);
          p.stroke();
        }
      // Miolo moído: pó e lascas.
      for (let i = 0; i < 420; i++) {
        const a = r() * TAU,
          d = r() ** 1.7 * 0.085,
          [x, y] = at([Math.cos(a) * d, Math.sin(a) * d]);
        p.fillStyle = `rgb(${Math.round(60 + r() * 190)},0,0)`;
        p.fillRect(x, y, 1 + r() * 3, 1 + r() * 2);
      }
    },
    seed,
  );
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

const LIT = `
  uniform sampler2D chart; uniform float reach, lit, hole; varying vec2 vU;
`;
const TAIL = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
export interface Cracks {
  mesh: T.Mesh;
  /** Até onde os riscos chegaram (0 a 1) e quanta luz pegam. */
  set(reach: number, lit?: number): void;
  /** Estilhaça: 0 inteiro, 1 com os cacos já longe. Só em vidro que reflete. */
  burst(k: number): void;
}
export interface Pane {
  /** Lado do quadrado trincado, em metros. */
  size: number;
  seed: number;
  /** Raio do vidro curvo, com o eixo na origem; sem ele, chapa plana. */
  round?: number;
  /** O que não aparece por trás do vidro. Com isto, os pedaços desviam a imagem. */
  through?: () => T.Object3D[];
}
/** Trinca em `at`. Na chapa plana, `turn` é para onde ela olha. */
export function fracture(k: Kit, at: Vec, pane: Pane, turn: Vec = [0, 0, 0]): Cracks {
  const made = shatter(pane.seed),
    { size, round, through } = pane,
    uniforms = {
      chart: { value: chart(k, pane.seed, made, pane.size) },
      reach: { value: 0 },
      lit: { value: 1 },
      hole: { value: 0 },
      view: { value: null as T.Texture | null },
      screen: { value: new T.Vector2(1, 1) },
      fly: { value: 0 },
    },
    geo = new T.PlaneGeometry(size, size, round ? 16 : 1, 1);
  if (round) {
    const p = geo.attributes.position,
      mid = Math.atan2(at[0], -at[2]);
    for (let i = 0; i < p.count; i++) {
      const a = mid + p.getX(i) / round;
      p.setXYZ(i, Math.sin(a) * round, at[1] + p.getY(i), -Math.cos(a) * round);
    }
  }
  const mat = k.own(
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      defines: through ? { THROUGH: "" } : {},
      vertexShader:
        "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `${LIT}
  uniform sampler2D view; uniform vec2 screen;
  void main(){
    vec3 n = texture2D(chart, vU).rgb;
    vec2 q = vU * 2. - 1.;
    float r = length(q), come = r + (n.b - .5) * .1,
      seen = smoothstep(reach, reach - .035, come),
      rim = smoothstep(1., .82, r);
    if (seen * rim < .004 || r + (n.g - .5) * .16 < hole) discard;
    vec2 bent = (n.gb - .5) * seen * rim;
    float edge = n.r * seen, shade = texture2D(chart, vU + vec2(.0024, -.0024)).r * seen;
  #ifdef THROUGH
    vec2 s = gl_FragCoord.xy / screen;
    vec3 back = vec3(texture2D(view, s + bent * .075).r, texture2D(view, s + bent * .07).g, texture2D(view, s + bent * .064).b);
    back *= (1. + bent.x * 1.1) * (1. - .7 * shade);
    gl_FragColor = vec4(back + vec3(.62, .8, .86) * lit * (edge * .6 + max(0., bent.y) * .035), 1.);
  #else
    float face = bent.x * .5;
    float a = clamp(edge * .95 + shade * .12 + abs(face) * .34, 0., 1.);
    gl_FragColor = vec4(vec3(.6, .92, .88) * lit * (edge * .8 + max(0., face) * .15) / max(a, .001), a);
  #endif
    ${TAIL}
  }`,
    }),
  );
  const mesh = k.put(geo, mat, round ? [0, 0, 0] : at, undefined, turn);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  let shards: T.Mesh | undefined;
  if (through) {
    shards = k.put(splinters(made.facets, size, pane.seed), splinterSkin(k, uniforms), at, undefined, turn);
    shards.visible = shards.frustumCulled = false;
    shards.renderOrder = 6;
    const target = k.own(new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType })),
      full = new T.Vector2();
    uniforms.view.value = target.texture;
    let busy = false;
    // A cena de novo, sem o vidro: é ela que aparece torta em cada pedaço.
    mesh.onBeforeRender = (renderer, scene, camera) => {
      if (busy) return;
      busy = true;
      const now = renderer.getRenderTarget(),
        shadows = renderer.shadowMap.autoUpdate,
        hide = [mesh, shards!, ...through()].map((o) => [o, o.visible] as const);
      if (now) full.set(now.width, now.height);
      else renderer.getDrawingBufferSize(full);
      uniforms.screen.value.copy(full);
      const w = Math.max(8, Math.round(full.x * 0.75)),
        h = Math.max(8, Math.round(full.y * 0.75));
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      for (const [o] of hide) o.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(now);
      renderer.shadowMap.autoUpdate = shadows;
      for (const [o, was] of hide) o.visible = was;
      busy = false;
    };
  }
  mesh.visible = false;
  return {
    mesh,
    set(reach, lit = 1) {
      mesh.visible = reach > 0.01;
      uniforms.reach.value = reach * 1.1;
      uniforms.lit.value = lit;
    },
    burst(v) {
      if (!shards) return;
      shards.visible = v > 0 && v < 1;
      uniforms.fly.value = v;
      uniforms.hole.value = v > 0 ? 0.62 : 0;
    },
  };
}

/** Os cacos: cada pedaço do miolo vira uma lasca que roda e voa para quem olha. */
function splinters(facets: Facet[], size: number, seed: number) {
  const r = dice(seed * 101 + 5),
    pos: number[] = [],
    mid: number[] = [],
    spin: number[] = [];
  for (const f of facets) {
    if (Math.hypot(...f[0]) > 0.6) continue;
    const c: Spot2 = [0, 0];
    for (const v of f) {
      c[0] += v[0] / f.length;
      c[1] += v[1] / f.length;
    }
    // Pedaço grande quebra em dois ou três.
    for (let i = 1; i + 1 < f.length; i++) {
      const s = [r() * TAU, 2 + r() * 9, 0.5 + r()];
      for (const v of [f[0], f[i], f[i + 1]]) {
        pos.push((v[0] * size) / 2, (v[1] * size) / 2, 0);
        mid.push((c[0] * size) / 2, (c[1] * size) / 2);
        spin.push(...s);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("mid", new T.Float32BufferAttribute(mid, 2));
  g.setAttribute("spin", new T.Float32BufferAttribute(spin, 3));
  return g;
}
function splinterSkin(k: Kit, uniforms: Record<string, T.IUniform>) {
  return k.own(
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      transparent: true,
      vertexShader: `
  uniform float fly; attribute vec2 mid; attribute vec3 spin; varying vec3 vN; varying float vS;
  void main(){
    vec3 p = position - vec3(mid, 0.), axis = normalize(vec3(cos(spin.x), sin(spin.x), .35));
    float a = spin.y * fly, c = cos(a), s = sin(a);
    p = p * c + cross(axis, p) * s + axis * dot(axis, p) * (1. - c);
    vN = normalize(normalMatrix * (vec3(0., 0., c) + cross(axis, vec3(0., 0., 1.)) * s + axis * axis.z * (1. - c)));
    float push = exp(-3. * length(mid));
    p += vec3(mid * (1. + fly * 2.6 * spin.z), fly * spin.z * (.35 + .75 * push));
    p.y -= .5 * fly * fly;
    vS = spin.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`,
      fragmentShader: `
  uniform sampler2D view; uniform vec2 screen; uniform float lit; varying vec3 vN; varying float vS;
  void main(){
    vec3 n = normalize(vN), back = texture2D(view, gl_FragCoord.xy / screen + n.xy * .09).rgb;
    float shine = pow(abs(dot(n, normalize(vec3(.35, .6, .72)))), 14.);
    gl_FragColor = vec4(back * (.75 + .3 * vS) + vec3(.62, .82, .9) * lit * (.025 + shine * .7), .94);
    ${TAIL}
  }`,
    }),
  );
}
