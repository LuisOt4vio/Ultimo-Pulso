import * as T from "three";
import type { Bead, Clay, Tone, V3 } from "./sculpt";
import { add, cast, dice, fingerAt, indexed, knob, plate, rod, tube, type Beat, type Detail, type Grasp, type Palm, type Placer } from "./beast";

// Almoxarifado dos animatrônicos: as tintas, os ferros e as avarias que os sete
// Firewalls têm em comum. A CAI montou todos na mesma oficina; o que muda de um
// para o outro é o corpo (sentinel.ts, hound.ts, warden.ts...).

export const canvas: Tone = { color: 0x68654f, channel: -4, finish: [0, 0.92] },
  faded: Tone = { color: 0x56533f, channel: -4, finish: [0, 0.94] },
  navy: Tone = { color: 0x343a47, channel: -4, finish: [0, 0.92] },
  oily: Tone = { color: 0x15130f, channel: -4, finish: [0, 0.66] },
  pit: Tone = { color: 0x060607, channel: -4, finish: [1, 0.95] },
  thread: Tone = { color: 0xb8a67c, channel: -4, finish: [0, 0.85] },
  steel: Tone = { color: 0x9b9c9d, channel: -1, finish: [0.8, 0.36] },
  iron: Tone = { color: 0x565b61, channel: -1, finish: [0.65, 0.46] },
  dark: Tone = { color: 0x23262a, channel: -1, finish: [0.5, 0.55] },
  rust: Tone = { color: 0x5e3521, channel: -1, finish: [0.25, 0.85] },
  blade: Tone = { color: 0xb9b4a6, channel: -1, finish: [0.75, 0.3] },
  yellow: Tone = { color: 0xb98d17, channel: -1, finish: [0.1, 0.62] },
  oil: Tone = { color: 0x040404, channel: -1, finish: [0, 0.07] },
  copper: Tone = { color: 0xb86a35, channel: -1, finish: [0.9, 0.3] },
  card: Tone = { color: 0xb5ad92, channel: -1, finish: [0, 0.6] },
  dead: Tone = { color: 0x2b0605, channel: -1, finish: [0, 0.3] },
  red: Tone = { color: 0x7c1417, channel: -1, finish: [0, 0.45] },
  crimson: Tone = { color: 0xa30d12, channel: -1, finish: [0, 0.4] },
  black: Tone = { color: 0x191b1e, channel: -1, finish: [0, 0.45] },
  blue: Tone = { color: 0x2f5d73, channel: -1, finish: [0, 0.45] },
  gold: Tone = { color: 0xa67d1c, channel: -1, finish: [0, 0.45] };
// Luzes: cada canal obedece ao glow() do corpo.
export const EYE = 1,
  RING = 2,
  CORE = 3,
  LED = 4,
  NET = 5,
  MAW = 6,
  SPARK = 7;
export const lit = (color: number, channel: number): Tone => ({ color, channel });

export type Spin = readonly [number, number, number];
export const box = (w: number, h: number, d: number, at: V3, [x, y, z]: Spin = [0, 0, 0]) =>
  new T.BoxGeometry(w, h, d).rotateX(x).rotateY(y).rotateZ(z).translate(...(at as [number, number, number]));
/** Disco e aro de frente para quem o encara. */
export const disc = (r: number, deep: number, at: V3, n: number, r2 = r) =>
  new T.CylinderGeometry(r2, r, deep, n).rotateX(Math.PI / 2).translate(...(at as [number, number, number]));
export const hoop = (r: number, thick: number, at: V3, n: number, from = 0, arc = Math.PI * 2) =>
  new T.TorusGeometry(r, thick, 5, n, arc).rotateZ(from).translate(...(at as [number, number, number]));
/** Chapa no plano XY, levada ao lugar. */
export const sheet = (outline: readonly (readonly [number, number])[], thick: number, at: V3, spin: Spin = [0, 0, 0], bevel?: number) =>
  plate(outline, thick, bevel).rotateX(spin[0]).rotateY(spin[1]).rotateZ(spin[2]).translate(...(at as [number, number, number]));

/**
 * Carcaça facetada ao longo de Z: seções de oito lados [z, y, meia largura, meia
 * altura], da nuca ao focinho. `bevel` é o tamanho da quina.
 */
export function hull(sections: readonly (readonly [number, number, number, number])[], bevel = 0.42) {
  const rings = sections.map(([z, y, w, h]): V3[] => {
      const a = w * (1 - bevel),
        b = h * (1 - bevel);
      return ([[w, -b], [w, b], [a, h], [-a, h], [-w, b], [-w, -b], [-a, -h], [a, -h]] as const).map(([px, py]) => [px, y + py, z]);
    }),
    pos: number[] = [],
    face = (...p: V3[]) => p.forEach((v) => pos.push(...v));
  for (let i = 1; i < rings.length; i++)
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8,
        [a, b, c, d] = [rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j]];
      face(a, b, c, a, c, d);
    }
  const [first, last] = [rings[0], rings[rings.length - 1]];
  for (let j = 1; j < 7; j++) {
    face(first[0], first[j + 1], first[j]);
    face(last[0], last[j], last[j + 1]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return indexed(geo);
}

/** Sorteio fixo por número: falhas e trancos iguais em toda partida. */
export const chance = (n: number) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1;

/** As ferramentas de quem monta um deles, no nível de detalhe pedido. */
export type Works = ReturnType<typeof works>;
export function works(c: Clay, detail: Detail, seed: number, rnd = dice(seed), move?: T.Matrix4) {
  /** Um número para cada nível de detalhe. */
  const n = (low: number, mid: number, high: number) => [low, mid, high][detail],
    on = (p: V3): V3 => (move ? new T.Vector3(...p).applyMatrix4(move).toArray() : p),
    /** Peça rígida, já levada à bancada em que está sendo montada. */
    put = (id: number, geo: T.BufferGeometry, tone: Tone) => void c.solid(id, move ? geo.applyMatrix4(move) : geo, tone),
    fang = (id: number, beads: Bead[], tone: Tone, around = 7) => void c.fang(id, move ? beads.map((b): Bead => [...on([b[0], b[1], b[2]]), b[3]] as unknown as Bead) : beads, tone, around),
    bolt = (id: number, p: V3, r = 0.014) => {
      put(id, disc(r, 0.012, p, 6), steel);
      if (detail) put(id, box(r * 1.5, r * 0.32, 0.004, add(p, [0, 0, 0.006]), [0, 0, rnd() * 3]), dark);
    },
    bolts = (id: number, p: V3, r: number, many: number, size = 0.014, from = 0.3) => {
      for (let i = 0; i < many; i++) {
        const a = from + (i / many) * Math.PI * 2;
        bolt(id, add(p, [Math.cos(a) * r, Math.sin(a) * r, 0]), size);
      }
    },
    cable = (id: number, points: V3[], r: number, tone: Tone) => put(id, tube(points, r, n(4, 6, 8), n(5, 9, 14) + points.length), tone),
    /** Risco fino: rachadura, costura solta, fio. */
    scratch = (id: number, points: V3[], r: number, tone: Tone) => {
      for (let i = 1; i < points.length; i++) put(id, rod(points[i - 1], points[i], r, r * 0.8, 4), tone);
    },
    sparks = (id: number, p: V3, r: number, way: V3 = [0, 0, 1]) => {
      for (let i = 0; i < n(5, 8, 11); i++) {
        const d = new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().addScaledVector(new T.Vector3(...way), 0.55).normalize(),
          l = r * (0.45 + 0.75 * rnd()),
          a = d.clone().multiplyScalar(r * 0.12);
        put(id, rod(add(p, a.toArray()), add(p, d.multiplyScalar(l).toArray()), 0.0034, 0.0006, 3), lit(i % 3 ? 0xff7a1c : 0xffd884, SPARK));
      }
    },
    stitches = (id: number, line: V3[], many: number, wide: number, lift = 0.008) => {
      const path = new T.CatmullRomCurve3(line.map((p) => new T.Vector3(...p)));
      for (let i = 0; i < many; i++) {
        const u = (i + 0.5) / many,
          p = path.getPointAt(u),
          g = path.getTangentAt(u),
          q = new T.Vector3(-g.y, g.x, 0).normalize().multiplyScalar(wide),
          z = p.z + lift;
        put(id, rod([p.x - q.x, p.y - q.y, z - 0.004], [p.x + q.x, p.y + q.y, z], 0.0042, 0.0042, 4), thread);
      }
    },
    /** Rasgo na lona: o buraco escuro, a haste de aço por baixo e um fio vermelho. */
    gash = (id: number, p: V3, r: number, spin: Spin) => {
      const star: [number, number][] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2,
          l = r * (i % 2 ? 0.66 + 0.12 * rnd() : 0.95 + 0.25 * rnd());
        star.push([Math.cos(a) * l * 0.8, Math.sin(a) * l]);
      }
      put(id, sheet(star, 0.012, p, spin, 0), pit);
      const turn = new T.Euler(...spin, "ZYX"),
        at = (x: number, y: number, z: number): V3 => add(p, new T.Vector3(x, y, z).applyEuler(turn).toArray());
      put(id, rod(at(-r * 0.25, -r * 0.55, 0.012), at(r * 0.25, r * 0.55, 0.012), r * 0.2, r * 0.2, n(5, 7, 9)), steel);
      scratch(id, [at(-r * 0.6, -r * 0.1, 0.02), at(0, r * 0.08, 0.034), at(r * 0.6, r * 0.12, 0.018)], 0.005, crimson);
    },
    /** Tira de lona em farrapos, pendurada pela borda de cima. */
    rag = (id: number, p: V3, w: number, l: number, teeth: number, tone: Tone, spin: Spin = [0, 0, 0]) => {
      const edge: [number, number][] = [
        [w, 0.03],
        [-w, 0.03],
      ];
      for (let i = 0; i <= teeth * 2; i++) edge.push([-w + (i / (teeth * 2)) * 2 * w, -l * (i % 2 ? 0.75 + 0.35 * rnd() : 0.3 + 0.22 * rnd())]);
      put(id, sheet(edge, 0.012, p, spin, 0), tone);
    },
    /** Dente de aço: ferrugem na raiz e ponta limpa. */
    tooth = (id: number, from: V3, to: V3, r: number) => {
      const m: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + 0.008];
      fang(id, [[...from, r], [...m, r * 0.72], [...to, 0.0015]] as unknown as Bead[], blade, n(4, 5, 7));
      if (detail) put(id, rod(from, [from[0] * 0.7 + to[0] * 0.3, from[1] * 0.7 + to[1] * 0.3, from[2] * 0.7 + to[2] * 0.3 + 0.004], r * 1.08, r * 0.5, 6), rust);
    };
  return {
    n,
    rnd,
    put,
    fang,
    bolt,
    bolts,
    cable,
    scratch,
    sparks,
    stitches,
    gash,
    rag,
    tooth,
    /** A mesma oficina com a peça virada: tudo sai em volta de `at`, girado. */
    turned: (at: V3, [x, y, z]: Spin, scale = 1) => {
      const m = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "ZYX")), new T.Vector3().setScalar(scale));
      return works(c, detail, seed, rnd, move ? move.clone().multiply(m) : m);
    },
    /** Cubo de junta: tambor, aro, tampa e parafusos, de frente para +Z. */
    drum: (id: number, r: number, deep: number, { shell = iron, cap = dark, many = n(4, 6, 8) } = {}) => {
      const around = n(12, 18, 28),
        front = deep / 2;
      put(id, disc(r, deep, [0, 0, 0], around, r * 0.96), shell);
      put(id, hoop(r * 0.84, r * 0.11, [0, 0, front], around), shell);
      put(id, disc(r * 0.76, 0.008, [0, 0, front], around), cap);
      if (many) bolts(id, [0, 0, front + r * 0.1], r * 0.84, many, Math.max(0.006, r * 0.07));
      return front;
    },
    /** Engrenagem de `teeth` dentes, de frente para +Z; `gone`: um deles quebrou. */
    gear: (id: number, p: V3, r: number, teeth: number, thick: number, tone: Tone, gone = -1) => {
      const edge: [number, number][] = [];
      for (let i = 0; i < teeth; i++)
        for (const [u, k] of [[0.02, 0.84], [0.22, 1], [0.5, 1], [0.7, 0.84]] as const) {
          const a = ((i + u) / teeth) * Math.PI * 2,
            l = r * (i === gone ? 0.84 : k);
          edge.push([Math.cos(a) * l, Math.sin(a) * l]);
        }
      put(id, sheet(edge, thick, p, [0, 0, 0], thick * 0.12), tone);
      put(id, disc(r * 0.3, thick * 1.7, p, n(8, 12, 16)), dark);
      if (detail) for (let i = 0; i < 5; i++) put(id, disc(r * 0.13, thick * 1.08, add(p, [Math.cos(i * 1.2566) * r * 0.55, Math.sin(i * 1.2566) * r * 0.55, 0]), n(6, 8, 10)), pit);
    },
    /** Fole de borracha entre dois pontos: gomos largos e vãos fundos. */
    bellows: (id: number, points: V3[], r: number, folds: number, tone: Tone, thin = r) => {
      const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        q = new T.Quaternion(),
        z = new T.Vector3(0, 0, 1),
        ribs = n(Math.max(4, Math.ceil(folds * 0.6)), folds, folds);
      put(id, tube(points, Math.min(r, thin) * 0.82, n(7, 10, 14), n(5, 8, 12)), pit);
      for (let i = 0; i < ribs; i++) {
        const u = (i + 0.5) / ribs,
          own = r + (thin - r) * u,
          p = line.getPointAt(u);
        put(id, new T.TorusGeometry(own * 0.86, (line.getLength() / ribs) * 0.36, n(4, 5, 6), n(9, 14, 20)).applyQuaternion(q.setFromUnitVectors(z, line.getTangentAt(u))).translate(p.x, p.y, p.z), tone);
      }
    },
    /** Mola helicoidal de `a` a `b`. */
    spring: (id: number, a: V3, b: V3, r: number, turns: number, thick: number, tone: Tone = steel) => {
      const from = new T.Vector3(...a),
        axis = new T.Vector3(...b).sub(from),
        q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().normalize()),
        long = axis.length(),
        steps = Math.round(turns * n(5, 8, 11)),
        points = Array.from({ length: steps + 1 }, (_, i): V3 => {
          const k = i / steps,
            w = k * turns * Math.PI * 2;
          return new T.Vector3(Math.cos(w) * r, k * long, Math.sin(w) * r).applyQuaternion(q).add(from).toArray();
        });
      put(id, tube(points, thick, n(3, 4, 6), steps), tone);
    },
    /** Pistão: camisa grossa, haste polida e um olhal em cada ponta. */
    piston: (id: number, a: V3, b: V3, r: number, out = 0.55, shell: Tone = dark) => {
      const mid: V3 = [a[0] + (b[0] - a[0]) * out, a[1] + (b[1] - a[1]) * out, a[2] + (b[2] - a[2]) * out],
        round = n(6, 9, 12);
      put(id, rod(a, mid, r, r, round), shell);
      put(id, rod(mid, b, r * 0.5, r * 0.5, n(5, 7, 9)), steel);
      if (detail) for (const p of [a, b]) put(id, knob(p, r * 1.15, r * 1.15, r * 1.15, n(6, 7, 9)), iron);
    },
    /** Hélice de ventoinha, de frente para +Z. */
    fan: (id: number, p: V3, r: number, blades: number, tone: Tone) => {
      for (let i = 0; i < blades; i++) {
        const a = (i / blades) * Math.PI * 2;
        put(id, sheet([[0.15 * r, -0.1 * r], [0.95 * r, -0.26 * r], [r, 0.2 * r], [0.2 * r, 0.14 * r]], 0.006, [0, 0, 0], [0.55, 0, 0], 0.001).rotateZ(a).translate(...(p as [number, number, number])), tone);
      }
      put(id, disc(r * 0.24, 0.03, p, n(8, 12, 16)), dark);
    },
    /** Gaveta de rack: chapa escura com a fileira de luzes, várias mortas. */
    tray: (id: number, p: V3, w: number, h: number, deep: number, row: number, many: number, tilt = 0) => {
      put(id, box(w, h, deep, p, [0, 0, tilt]), dark);
      for (let j = 0; j < many; j++) {
        const x = (j / Math.max(1, many - 1) - 0.5) * w * 0.8,
          off = (row * 3 + j * 5) % 4 === 0;
        put(id, box(w * 0.04, h * 0.22, 0.008, add(p, [x, x * tilt, deep / 2 + 0.002]), [0, 0, tilt]), off ? dead : lit((row + j) % 3 ? 0xff2a12 : 0xffa01e, (row + j) % 2 ? LED : NET));
      }
    },
    /**
     * Câmera no lugar do olho, de frente para +Z: ninho de aço, íris em anéis e
     * vidro trincado. Sem `alive`, é um olho morto.
     */
    lens: (id: number, p: V3, r: number, alive = true, many = n(5, 7, 8), amber = false) => {
      const z = (d: number): V3 => add(p, [0, 0, d * r]),
        around = n(14, 24, 36),
        // Do vermelho de caça ao âmbar das máquinas mais velhas.
        [deep, ring, inner, ball, pupil, point] = amber ? [0x5c2a03, 0xffa01e, 0xd07a08, 0x9c5206, 0xffb41c, 0xfff0c0] : [0x5c0603, 0xff2412, 0xd01408, 0x9c0d06, 0xff3a1c, 0xffc9ae],
        glow = (color: number) => (alive ? lit(color, EYE) : dead);
      put(id, disc(r, r * 0.44, z(0), around, r * 0.93), iron);
      put(id, hoop(r * 0.87, r * 0.112, z(0.2), around), steel);
      put(id, disc(r * 0.79, r * 0.05, z(0.18), around), pit);
      if (many) bolts(id, z(0.31), r * 0.885, many, Math.max(0.0055, r * 0.056), 0.6);
      put(id, disc(r * 0.71, r * 0.04, z(0.205), around), glow(deep));
      put(id, hoop(r * 0.64, r * 0.04, z(0.24), around), glow(ring));
      if (detail) put(id, hoop(r * 0.5, r * 0.03, z(0.25), around), glow(inner));
      put(id, knob(z(0.205), r * 0.4, r * 0.4, r * 0.14, n(9, 14, 20)), alive ? lit(ball, EYE) : pit);
      if (alive) {
        put(id, disc(r * 0.195, r * 0.056, z(0.345), n(9, 14, 20)), lit(pupil, EYE));
        put(id, disc(r * 0.08, r * 0.046, z(0.385), n(7, 10, 14)), lit(point, EYE));
      }
      const crack = (points: [number, number][], w: number) => scratch(id, points.map(([x, y]): V3 => add(z(0.405 - 0.13 * Math.min(1, Math.hypot(x, y) / 0.56)), [x * r, y * r, 0])), w * r, alive ? pit : steel);
      crack([[0.12, 0.7], [0.07, 0.33], [0.19, 0.21], [0.1, 0.06], [0.23, -0.16], [0.14, -0.42], [0.24, -0.65]], 0.02);
      if (detail) {
        crack([[0.07, 0.33], [-0.19, 0.28], [-0.35, 0.42], [-0.6, 0.35]], 0.017);
        crack([[0.23, -0.16], [-0.09, -0.26], [-0.28, -0.42], [-0.33, -0.63]], 0.017);
        crack([[0.23, -0.16], [0.46, -0.19], [0.7, -0.35]], 0.016);
      }
    },
    /** Elos de corrente ao longo de um caminho; `odd` escolhe os enferrujados. */
    links: (id: number, points: V3[], r: number, tone: Tone = steel, odd: Tone = rust) => {
      const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        many = Math.max(2, Math.round(line.getLength() / (r * 3.1))),
        q = new T.Quaternion(),
        y = new T.Vector3(0, 1, 0);
      for (let i = 0; i < many; i++) {
        const u = (i + 0.5) / many,
          p = line.getPointAt(u);
        put(id, new T.TorusGeometry(r, r * 0.27, n(3, 5, 6), n(6, 9, 12)).scale(0.7, 1.24, 1).rotateY(i % 2 ? Math.PI / 2 : 0).applyQuaternion(q.setFromUnitVectors(y, line.getTangentAt(u))).translate(p.x, p.y, p.z), i % 5 === 3 ? odd : tone);
      }
    },
    /**
     * Crachá de uma vítima, preso pelo cordão em (0, 0, 0). O retrato fica à
     * esquerda, como em qualquer crachá lido de frente.
     */
    badge: (id: number, tilt: number, stained: boolean) => {
      const p = (x: number, y: number, z: number): V3 => [x * Math.cos(tilt) - y * Math.sin(tilt), -0.13 + x * Math.sin(tilt) + y * Math.cos(tilt), z];
      scratch(id, [[-0.014, 0.02, -0.01], p(-0.012, 0.052, 0.004)], 0.004, crimson);
      scratch(id, [[0.014, 0.02, -0.01], p(0.012, 0.052, 0.004)], 0.004, crimson);
      put(id, box(0.078, 0.105, 0.007, p(0, 0, 0), [0, 0, tilt]), card);
      put(id, box(0.034, 0.04, 0.003, p(-0.014, 0.018, 0.0045), [0, 0, tilt]), black);
      for (let k = 0; k < 2; k++) put(id, box(0.05 - k * 0.014, 0.006, 0.003, p(-k * 0.007, -0.018 - k * 0.014, 0.0045), [0, 0, tilt]), dark);
      if (stained) put(id, box(0.05, 0.012, 0.003, p(0.02, -0.03, 0.006), [0, 0, tilt + 0.9]), red);
    },
    /** Número de série pintado com estêncil, de frente para +Z e centrado em `p`. */
    stencil: (id: number, p: V3, text: string, size: number, tone: Tone, deep = 0.005) => {
      // Segmentos: em cima, os dois da direita, embaixo, os dois da esquerda, meio.
      const parts = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc" } as Record<string, string>,
        bars = { a: [0, 1, 1], b: [0.5, 0.5, 0], c: [0.5, -0.5, 0], d: [0, -1, 1], e: [-0.5, -0.5, 0], f: [-0.5, 0.5, 0], g: [0, 0, 1] } as Record<string, readonly number[]>;
      [...text].forEach((digit, i) => {
        const x = (i - (text.length - 1) / 2) * size * 0.86;
        for (const k of parts[digit]) {
          const [bx, by, flat] = bars[k];
          put(id, box(flat ? size * 0.42 : size * 0.13, flat ? size * 0.13 : size * 0.38, deep, add(p, [x + bx * size * 0.56, by * size * 0.44, 0])), tone);
        }
      });
    },
    /**
     * Mão de aço: chapa na palma, falanges de haste com uma esfera em cada junta e
     * garra na ponta. `thick` engrossa os dedos.
     */
    grip: (ids: Palm, from: readonly V3[], to: Placer, g: Grasp, { plate = iron, back = dark, near = steel, far = iron, claws = true, thick = g.size / 1.5, thumb }: { plate?: Tone; back?: Tone; near?: Tone; far?: Tone; claws?: boolean; thick?: number; thumb?: readonly [V3, V3] } = {}) => {
      const { wrist, knuckle, tip } = ids,
        s = g.size,
        k = thick,
        many = n(6, 8, 11),
        at = (id: number, p: V3): V3 => {
          const q = to(...p);
          return [q[0] - from[id][0], q[1] - from[id][1], q[2] - from[id][2]];
        },
        ball = (id: number, p: V3, r: number) => put(id, knob(at(id, p), r * k, r * k, r * k, many), dark),
        bone = (id: number, a: V3, b: V3, r: number, r2: number, tone: Tone) => put(id, rod(at(id, a), at(id, b), r * k, r2 * k, many), tone),
        spike = (id: number, a: V3, m: V3, b: V3, r: number) => fang(id, [[...at(id, a), r * k], [...at(id, m), r * 0.82 * k], [...at(id, b), 0.0012 * k]] as unknown as Bead[], blade, n(5, 6, 8));
      ball(wrist, [0, 0, 0], 0.041);
      put(wrist, cast(new T.BoxGeometry(0.092 * s, 0.08 * s, 0.03 * s).translate(0, -0.052 * s, -0.004 * s), to, from[wrist]), plate);
      put(wrist, cast(new T.BoxGeometry(0.076 * s, 0.03 * s, 0.038 * s).translate(0, -0.03 * s, -0.008 * s), to, from[wrist]), back);
      for (let i = 0; i < 4; i++) {
        const [a, b, d, e] = ([0, 1, 2, 3] as const).map((j) => fingerAt(g, i, j)),
          past = (l: number): V3 => [e[0] + (e[0] - d[0]) * l, e[1] + (e[1] - d[1]) * l, e[2] + (e[2] - d[2]) * l + 0.004];
        ball(knuckle, a, 0.021);
        bone(knuckle, a, b, 0.0165, 0.0145, near);
        ball(tip, b, 0.0185);
        bone(tip, b, d, 0.0145, 0.0125, far);
        ball(tip, d, 0.0155);
        if (claws) spike(tip, d, e, past(1.5), 0.0127);
        else {
          bone(tip, d, e, 0.0125, 0.0115, near);
          ball(tip, e, 0.0122);
        }
      }
      const [ta, tb] = g.thumb ?? [0.55, 0.35],
        root: V3 = [0.03 * s, -0.022 * s, 0.008 * s],
        [mid, end] = thumb ?? ((): [V3, V3] => {
          const m: V3 = [root[0] + 0.03 * s * Math.cos(ta * 0.6), root[1] - 0.036 * s, root[2] + 0.034 * s * Math.sin(ta)];
          return [m, [m[0] + 0.012 * s * Math.cos(ta + tb) - 0.016 * s * Math.sin(tb), m[1] - 0.034 * s * Math.cos(tb), m[2] + 0.03 * s * Math.sin(ta + tb)]];
        })();
      bone(ids.thumb, root, mid, 0.0185, 0.0155, near);
      ball(ids.thumb, mid, 0.0185);
      if (claws) spike(ids.thumb, mid, [(mid[0] + end[0]) / 2, (mid[1] + end[1]) / 2, mid[2]], end, 0.0145);
      else {
        bone(ids.thumb, mid, end, 0.0145, 0.0125, far);
        ball(ids.thumb, end, 0.0128);
      }
    },
    /** Ponta de cabo: com o plugue ou arrancada no cobre. */
    frayed: (id: number, end: V3, r: number, plug: boolean) => {
      if (plug) put(id, box(r * 1.9, 0.05, r * 1.5, add(end, [0, -0.02, 0])), card);
      else for (const k of [-1, 0, 1]) put(id, rod(end, add(end, [k * 0.022, -0.06 - 0.012 * (k + 1), 0.012 * k]), 0.0045, 0.002, 4), copper);
    },
  };
}

/**
 * Um rosto parecido com o da Kai, em volumes: testa, maçãs, arcada e nariz. Quem
 * chama recorta olhos e boca. Devolve as contas para pôr outras peças no lugar.
 */
export function likeness(c: Clay, id: number, [ox, oy, oz]: V3, [sx, sy, sz]: V3, tone: Tone) {
  const p = (x: number, y: number, z: number): V3 => [x * sx + ox, y * sy + oy, z * sz + oz],
    q = (x: number, y: number, z: number): V3 => [x * sx, y * sy, z * sz],
    b = (x: number, y: number, z: number, r: number) => [...p(x, y, z), r] as unknown as Bead;
  c.mass(id, p(0, 0.062, 0.022), q(0.1, 0.104, 0.115), tone, { k: 0.04 });
  c.mass(id, p(0, -0.012, 0.04), q(0.092, 0.085, 0.092), tone, { k: 0.04 });
  for (const s of [-1, 1]) {
    c.mass(id, p(s * 0.049, -0.032, 0.09), q(0.034, 0.029, 0.033), tone, { k: 0.034 });
    c.limb(id, [b(s * 0.014, 0.03, 0.13, 0.0075), b(s * 0.046, 0.037, 0.122, 0.008), b(s * 0.078, 0.028, 0.09, 0.0085)], tone, { k: 0.024, smooth: 3 });
  }
  c.limb(id, [b(0, 0.03, 0.132, 0.0055), b(0.001, 0.004, 0.1415, 0.0058), b(0.0014, -0.026, 0.156, 0.0082)], tone, { k: 0.02, smooth: 3 });
  for (const s of [-1, 1]) c.mass(id, p(s * 0.0125 + 0.001, -0.031, 0.143), q(0.008, 0.0072, 0.0105), tone, { k: 0.008 });
  return { p, q, b };
}

/**
 * O brilho de cada canal na rede de um deles: fraco na ronda, piscando na dúvida e
 * inteiro na caçada; atordoado, quase tudo apaga e o que sobra falha.
 */
export function shine(i: number, b: Beat, daze: number) {
  const { t, alert, hunt, voice } = b,
    { lerp } = T.MathUtils,
    channel = i + 1;
  if (b.calm) return [0.9, 0.5, 0.7, 0.8, 0.5, 0.25, 0][i];
  const power = 1 - 0.88 * daze * (chance(Math.floor(t * 13) + i) > 0.3 ? 1 : 0.4),
    beat = Math.max(0, Math.sin(b.air * 2)) ** 3;
  if (channel === EYE) return (0.95 + 0.4 * hunt + 0.35 * voice) * (chance(Math.floor(t * 11)) < 0.06 ? 0.3 : 1) * power;
  if (channel === RING) return lerp(lerp(0.26 + 0.05 * Math.sin(t * 2), Math.sin(t * 9) > 0 ? 1.3 : 0.08, alert), 1.7 + 0.12 * Math.sin(t * 37), hunt) * power;
  if (channel === CORE) return (0.55 + 0.55 * beat + 0.4 * hunt) * power;
  if (channel === LED || channel === NET) return (chance(Math.floor(t * (channel === LED ? 6 : 11)) + 40 * i) > 0.42 ? 1.1 : 0.1) * power;
  if (channel === MAW) return b.kill ? 2 : (0.14 + 0.25 * alert + 1.1 * hunt + 0.7 * voice) * power;
  const spit = chance(Math.floor(t * 17) + 9);
  return spit > 0.84 ? 9 * (spit - 0.7) : 0.01;
}
/** Tranco de motor engasgando: de vez em quando, curto, com fim. */
export function stutter(t: number, every: number, often: number, hz = 46, fade = 6) {
  const at = t / every,
    turn = Math.floor(at),
    since = (at - turn) * every;
  return chance(turn) < 1 - often ? 0 : Math.sin(since * hz) * Math.exp(-since * fade);
}
