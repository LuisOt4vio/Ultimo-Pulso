import * as T from "three";

/**
 * A manga dos braços em primeira pessoa. O modelo é recortado do corpo inteiro:
 * dali para cima vira farrapo e, na Maya, abre um rasgo no cotovelo. Aqui a
 * parte ruim sai e entra um tubo de pano limpo, com uma dobra na emenda.
 */
/** Metros do punho até onde a malha original ainda está inteira. */
export const CUT: Record<string, number> = {
  "first-arm": 0.42,
  "iris-arm": 0.35,
  "maya-arm": 0.3,
  "kai-arm": 0.4,
  "cael-arm": 0.33,
  "bento-arm": 0.4,
  "duda-arm": 0.4,
  "nino-arm": 0.4,
  "cida-arm": 0.4,
  "teo-arm": 0.4,
  "jade-arm": 0.4,
};
/** O osso do antebraço: depois da palma e dos quinze dos dedos. */
export const WRIST = 16;
/** Do punho para trás, a malha passa a seguir o antebraço em vez da palma. */
export function hinge(geo: T.BufferGeometry) {
  const { position, skinIndex, skinWeight } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const k = T.MathUtils.smoothstep(position.getZ(i), -0.018, 0.078);
    // Quem já segue um dedo fica com ele: ali é a base do polegar.
    if (k <= 0 || skinIndex.getX(i) || skinWeight.getX(i) < 0.98) continue;
    skinIndex.setXYZW(i, 0, WRIST, 0, 0);
    skinWeight.setXYZW(i, 1 - k, k, 0, 0);
  }
}
const AROUND = 26,
  END = 1.25,
  /** Perfil da emenda: metros depois do corte e folga sobre o pano. */
  RINGS: [dz: number, wide: number][] = [
    [0.004, 0.96],
    [-0.012, 1.01],
    [-0.013, 1.045],
    [0.002, 1.075],
    [0.02, 1.055],
    [0.06, 1.04],
    [0.14, 1.07],
    [0.3, 1.12],
  ];
const median = (list: number[]) =>
  list.sort((a, b) => a - b)[list.length >> 1] ?? 0;

export function mend(geo: T.BufferGeometry, cut: number) {
  const { position, tint, kind } = geo.attributes,
    index = geo.index!,
    a = new T.Vector3(),
    b = new T.Vector3(),
    edge: T.Vector3[] = [];
  for (let i = 0; i < index.count; i += 3)
    for (let e = 0; e < 3; e++) {
      a.fromBufferAttribute(position, index.getX(i + e));
      b.fromBufferAttribute(position, index.getX(i + ((e + 1) % 3)));
      if ((a.z - cut) * (b.z - cut) < 0)
        edge.push(a.clone().lerp(b, (cut - a.z) / (b.z - a.z)));
    }
  if (edge.length < 12) return geo;
  const mid = new T.Box3().setFromPoints(edge).getCenter(new T.Vector3()),
    // Raio por ângulo: o ponto mais de fora, alisado com os vizinhos.
    raw = Array.from({ length: AROUND }, (_, i) => {
      const at = (i / AROUND) * Math.PI * 2;
      let r = 0;
      for (const p of edge) {
        const off = Math.atan2(p.y - mid.y, p.x - mid.x) - at,
          near = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
        if (near < 0.3) r = Math.max(r, Math.hypot(p.x - mid.x, p.y - mid.y));
      }
      return r;
    }),
    some = median(raw.filter((r) => r > 0)),
    round = raw.map((_, i) => {
      let sum = 0;
      for (let k = -2; k <= 2; k++)
        sum += raw[(i + k + AROUND) % AROUND] || some;
      return sum / 5;
    });
  // Cor e tipo do pano logo abaixo da emenda, só da casca de fora.
  const cloth: number[] = [];
  for (let i = 0; i < position.count; i++) {
    a.fromBufferAttribute(position, i);
    if (
      Math.abs(a.z - cut + 0.03) < 0.03 &&
      Math.hypot(a.x - mid.x, a.y - mid.y) > some * 0.8
    )
      cloth.push(i);
  }
  // O vértice mais parecido com todos os outros: fivela, linha e placa ficam fora.
  const gap = (i: number, j: number) => {
    let sum = kind.getX(i) === kind.getX(j) ? 0 : 1;
    for (let k = 0; k < 3; k++)
      sum += Math.abs(tint.getComponent(i, k) - tint.getComponent(j, k));
    return Math.min(0.12, sum);
  };
  let typical = cloth[0] ?? 0,
    least = Infinity;
  for (const i of cloth) {
    let sum = 0;
    for (let n = 0; n < cloth.length; n += 3) sum += gap(i, cloth[n]);
    if (sum < least) [least, typical] = [sum, i];
  }
  const common = (from: T.BufferAttribute | T.InterleavedBufferAttribute) =>
    Array.from({ length: from.itemSize }, (_, k) => from.getComponent(typical, k));
  const rows = [...RINGS, [END - cut, 1.3] as [number, number]],
    keep: number[] = [],
    /** Vértices novos na linha do corte: entre `a` e `b`, na fração `k`. */
    fresh: [a: number, b: number, k: number][] = [],
    known = new Map<string, number>(),
    line = cut + 0.003,
    between = (p: number, q: number) => {
      const [u, w] = p < q ? [p, q] : [q, p],
        key = u + "/" + w;
      let at = known.get(key);
      if (at === undefined) {
        const zu = position.getZ(u);
        at = position.count + fresh.length;
        fresh.push([u, w, (line - zu) / (position.getZ(w) - zu)]);
        known.set(key, at);
      }
      return at;
    };
  // Triângulo que cruza a linha é partido nela, sem deixar vão nem ponta.
  for (let i = 0; i < index.count; i += 3) {
    const loop: number[] = [];
    for (let e = 0; e < 3; e++) {
      const p = index.getX(i + e),
        q = index.getX(i + ((e + 1) % 3)),
        inside = position.getZ(p) < line;
      if (inside) loop.push(p);
      if (inside !== position.getZ(q) < line) loop.push(between(p, q));
    }
    for (let e = 2; e < loop.length; e++) keep.push(loop[0], loop[e - 1], loop[e]);
  }
  const from = position.count + fresh.length,
    extra = rows.length * AROUND;
  rows.slice(1).forEach((_, r) => {
    for (let i = 0; i < AROUND; i++) {
      const j = (i + 1) % AROUND,
        p = from + r * AROUND;
      keep.push(p + i, p + j, p + AROUND + i, p + j, p + AROUND + j, p + AROUND + i);
    }
  });
  const grown = new T.BufferGeometry();
  for (const [name, old] of Object.entries(geo.attributes)) {
    const { itemSize, normalized } = old,
      Kind = old.array.constructor as Uint8ArrayConstructor,
      array = new Kind((from + extra) * itemSize);
    array.set(old.array as Uint8Array);
    // Pele e osso não se misturam: esses vêm inteiros da ponta mais próxima.
    const blend = name !== "skinIndex" && name !== "skinWeight" && name !== "kind";
    fresh.forEach(([p, q, k], i) => {
      for (let n = 0; n < itemSize; n++) {
        const x = old.array[p * itemSize + n],
          y = old.array[q * itemSize + n];
        array[(position.count + i) * itemSize + n] = blend
          ? x + (y - x) * k
          : k < 0.5
            ? x
            : y;
      }
    });
    grown.setAttribute(name, new T.BufferAttribute(array, itemSize, normalized));
  }
  const look = { tint: common(tint), kind: common(kind) };
  rows.forEach(([dz, wide], r) => {
    const z = cut + dz;
    for (let i = 0; i < AROUND; i++) {
      const v = from + r * AROUND + i,
        at = (i / AROUND) * Math.PI * 2,
        // Ondas leves do tecido, que somem perto da emenda.
        fold = 1 + 0.02 * Math.min(1, dz * 9) * Math.sin(at * 3 + z * 21),
        q = round[i] * wide * (r > 3 ? fold : 1);
      grown.attributes.position.setXYZ(
        v,
        mid.x * (1 + 0.5 * dz) + Math.cos(at) * q,
        mid.y + Math.sin(at) * q,
        z,
      );
      grown.attributes.normal.setXYZ(v, Math.cos(at), Math.sin(at), 0);
      grown.attributes.skinWeight.setX(v, 1);
      for (const name of ["tint", "kind"] as const)
        look[name].forEach((n, k) => {
          const shade = name === "tint" && k < 3 && (r === 1 || r === 0) ? 0.55 : 1;
          grown.attributes[name].setComponent(v, k, n * shade);
        });
    }
  });
  grown.setIndex(
    new T.BufferAttribute(
      from + extra > 65535 ? new Uint32Array(keep) : new Uint16Array(keep),
      1,
    ),
  );
  return grown;
}
