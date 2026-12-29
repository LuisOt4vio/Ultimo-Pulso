import * as T from "three";

/**
 * Coberta por cima de alguém deitado. A malha nasce no espaço da própria pessoa
 * (X de lado, Y do pé à cabeça, Z para cima dela), então basta pendurá-la na
 * raiz do corpo: deita, vira e muda de lugar junto com ele.
 */
type Limb = [x: number, y: number, z: number, r: number];

/** Por onde passam pernas, quadril, tronco e braços de quem está deitado. */
const shape = (arms: boolean): [a: Limb, b: Limb][] => [
  ...[-1, 1].flatMap((s): [Limb, Limb][] => [
    [[s * 0.08, 0.9, -0.012, 0.094], [s * 0.092, 0.55, 0.002, 0.082]],
    [[s * 0.092, 0.55, 0.002, 0.07], [s * 0.096, 0.36, -0.012, 0.058]],
    [[s * 0.096, 0.36, -0.012, 0.058], [s * 0.1, 0.1, -0.022, 0.042]],
    [[s * 0.1, 0.09, -0.02, 0.046], [s * 0.1, -0.045, 0.075, 0.052]],
    ...(arms
      ? ([
          [[s * 0.19, 1.3, -0.03, 0.062], [s * 0.262, 1.09, -0.034, 0.05]],
          [[s * 0.262, 1.09, -0.034, 0.05], [s * 0.3, 0.86, 0.008, 0.04]],
          [[s * 0.3, 0.86, 0.008, 0.044], [s * 0.3, 0.72, 0.02, 0.044]],
        ] as [Limb, Limb][])
      : []),
  ]),
  // A camisola faz uma barriga entre o quadril e as coxas.
  [[-0.05, 0.6, -0.012, 0.104], [0.05, 0.6, -0.012, 0.104]],
  [[-0.045, 0.74, -0.012, 0.128], [0.045, 0.74, -0.012, 0.128]],
  [[-0.045, 0.84, -0.012, 0.147], [0.045, 0.84, -0.012, 0.147]],
  [[-0.045, 0.94, -0.012, 0.142], [0.045, 0.94, -0.012, 0.142]],
  [[-0.05, 1.08, -0.014, 0.102], [0.05, 1.08, -0.014, 0.102]],
  [[-0.062, 1.24, -0.012, 0.118], [0.062, 1.24, -0.012, 0.118]],
];
/** Altura do corpo naquele ponto; muito baixa onde não há corpo. */
function height(limbs: [Limb, Limb][], x: number, y: number) {
  let top = -9;
  for (const [a, b] of limbs) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = Math.max(
        0,
        Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)),
      ),
      r = a[3] + (b[3] - a[3]) * t,
      d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
    if (d < r)
      top = Math.max(top, a[2] + (b[2] - a[2]) * t + Math.sqrt(r * r - d * d));
  }
  return top;
}

export interface Shroud {
  /** Até onde cobre: 1 é a cintura, 1.28 o peito. */
  top: number;
  /** Braços por baixo da coberta. */
  arms?: boolean;
  /** Altura do colchão, a partir do meio do corpo. */
  floor?: number;
  /** Meia largura do colchão e o quanto a coberta cai pelos lados. */
  half?: number;
  drop?: number;
}
export function shroud({
  top,
  arms = false,
  floor = -0.095,
  half = 0.4,
  drop = 0.1,
}: Shroud) {
  const nx = 34,
    ny = 40,
    low = -0.17,
    limbs = shape(arms),
    row = nx + 1,
    count = row * (ny + 1),
    rest = new Float32Array(count),
    z = new Float32Array(count),
    X = (i: number) => -half + (2 * half * i) / nx,
    Y = (j: number) => low + ((top - low) * j) / ny;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++)
      rest[j * row + i] = z[j * row + i] = Math.max(
        floor + 0.007,
        height(limbs, X(i), Y(j)) + 0.011,
      );
  // O pano estica entre um apoio e outro e cede um pouco no meio.
  for (let pass = 0; pass < 70; pass++)
    for (let j = 1; j <= ny; j++)
      for (let i = 1; i < nx; i++) {
        const n = j * row + i,
          up = j < ny ? z[n + row] : z[n - row];
        z[n] = Math.max(
          rest[n],
          (z[n - 1] + z[n + 1] + up + z[n - row]) / 4 - 0.0011,
        );
      }
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    wide = row + 2,
    fold = 0.085;
  const put = (x: number, y: number, h: number) => {
    pos.push(x, y, h);
    uv.push(x / 0.9 + 0.5, y / 0.9);
  };
  for (let j = -1; j <= ny + 1; j++) {
    const n = Math.max(0, Math.min(ny, j)),
      y = Y(n),
      // Barra dobrada para fora, com a espessura de duas voltas.
      hem = y > top - fold ? 0.009 : 0,
      under = j > ny ? 0.02 : 0;
    for (let i = -1; i <= nx + 1; i++) {
      const m = Math.max(0, Math.min(nx, i)),
        x = X(m),
        slack = z[n * row + m] - rest[n * row + m],
        // Rugas só para cima, mais fundas onde o pano está solto.
        crease =
          (0.0016 + Math.min(0.006, slack * 0.16)) *
          (1 +
            Math.sin(x * 47 + 5 * Math.sin(y * 6.1) + y * 9) *
              Math.sin(y * 21 + 3 * Math.sin(x * 11))),
        side = i < 0 || i > nx;
      put(
        side ? x + Math.sign(x) * 0.012 : x,
        j < 0 ? y - 0.012 : y,
        side || j < 0
          ? floor - drop
          : z[n * row + m] + crease * (m > 0 && m < nx ? 1 : 0) + hem - under,
      );
    }
  }
  for (let j = 0; j < ny + 2; j++)
    for (let i = 0; i < wide - 1; i++) {
      const a = j * wide + i,
        b = a + wide;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
