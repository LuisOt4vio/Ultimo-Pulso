// Emenda do punho: mão e antebraço nascem em malhas separadas. Aqui as duas
// viram uma superfície só, sem degrau de forma, de cor nem de luz.
import * as T from "three";

type Raw = {
  pos: Float32Array;
  nor: Float32Array;
  col: Float32Array;
  idx: Uint32Array;
  part: string[];
  back: Record<string, T.Matrix4>;
};
/** Na mão: punho na origem, dedos em -Z, cotovelo em +Z. Em metros. */
const HAND_END = 0.012,
  ARM_START = 0.002,
  LAST = 0.075;
const TURNS = 72,
  ROWS = 48,
  FROM = -0.035,
  STEP = (LAST + 0.01 - FROM) / (ROWS - 1);
const ss = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Raio de uma peça em volta do eixo da mão, por ângulo e por altura. */
function sheet(
  raw: Raw,
  at: Float32Array,
  depth: Float32Array,
  which: (i: number) => boolean,
) {
  const g = new Float32Array(TURNS * ROWS);
  for (let t = 0; t < raw.idx.length; t += 3) {
    const q = [raw.idx[t], raw.idx[t + 1], raw.idx[t + 2]];
    if (!q.every((i) => which(i) && Math.abs(depth[i]) < 0.13)) continue;
    const p = q.map((i) => at.subarray(i * 3, i * 3 + 3)),
      lo = Math.min(p[0][2], p[1][2], p[2][2]),
      hi = Math.max(p[0][2], p[1][2], p[2][2]);
    for (
      let r = Math.max(0, Math.ceil((lo - FROM) / STEP));
      r < ROWS && FROM + r * STEP <= hi;
      r++
    ) {
      const z = FROM + r * STEP,
        cut: number[][] = [];
      for (const [a, b] of [
        [p[0], p[1]],
        [p[1], p[2]],
        [p[2], p[0]],
      ])
        if ((a[2] - z) * (b[2] - z) <= 0 && a[2] !== b[2]) {
          const k = (z - a[2]) / (b[2] - a[2]);
          cut.push([mix(a[0], b[0], k), mix(a[1], b[1], k)]);
        }
      if (cut.length < 2) continue;
      for (let s = 0; s < TURNS; s++) {
        const x = Math.cos((s / TURNS) * 2 * Math.PI),
          y = Math.sin((s / TURNS) * 2 * Math.PI),
          a = cut[0][0] * y - cut[0][1] * x,
          b = cut[1][0] * y - cut[1][1] * x;
        if (a * b > 0 || a === b) continue;
        const k = a / (a - b),
          d = mix(cut[0][0], cut[1][0], k) * x + mix(cut[0][1], cut[1][1], k) * y;
        g[r * TURNS + s] = Math.max(g[r * TURNS + s], d);
      }
    }
  }
  return g;
}
/** Lê o raio entre as linhas da grade. */
function read(join: Float32Array, th: number, z: number) {
  const u = (((th / (2 * Math.PI)) % 1) + 1) % 1 * TURNS,
    w = Math.min(ROWS - 1.001, Math.max(0, (z - FROM) / STEP)),
    s = Math.floor(u) % TURNS,
    e = (s + 1) % TURNS,
    r = Math.floor(w),
    a = u - Math.floor(u),
    b = w - r;
  return mix(
    mix(join[r * TURNS + s], join[r * TURNS + e], a),
    mix(join[(r + 1) * TURNS + s], join[(r + 1) * TURNS + e], a),
    b,
  );
}

export function punho(raw: Raw, side: 0 | 1, tinge: boolean) {
  const hand = side ? "mao-esq" : "mao-dir",
    back = raw.back[hand],
    inv = back.clone().invert(),
    n = raw.pos.length / 3,
    at = new Float32Array(n * 3).fill(9),
    v = new T.Vector3();
  /** z de cada ponto da emenda; os de fora ficam em NaN. */
  const depth = new Float32Array(n).fill(NaN);
  const mine = (i: number) => raw.part[i] === hand,
    skin = (i: number) => raw.part[i] === "pele" && raw.pos[i * 3] > 0 === !!side;
  for (let i = 0; i < n; i++) {
    if (!mine(i) && !skin(i)) continue;
    v.fromArray(raw.pos, i * 3).applyMatrix4(inv).toArray(at, i * 3);
    if (Math.hypot(at[i * 3], at[i * 3 + 1]) < 0.075) depth[i] = at[i * 3 + 2];
  }
  const grid = (which: (i: number) => boolean) => sheet(raw, at, depth, which);
  const A = grid(mine),
    B = grid(skin),
    row = (z: number) => Math.min(ROWS - 1, Math.max(0, Math.round((z - FROM) / STEP)));
  // A forma da mão segue pelo punho e vira a do antebraço em seis centímetros.
  let join = new Float32Array(TURNS * ROWS);
  for (let r = 0; r < ROWS; r++)
    for (let s = 0; s < TURNS; s++) {
      const z = FROM + r * STEP;
      join[r * TURNS + s] = mix(
        A[Math.min(r, row(0.004)) * TURNS + s],
        B[Math.max(r, row(0.004)) * TURNS + s],
        ss(-0.012, 0.055, z),
      );
    }
  // Alisa só do punho para cima; na mão, os volumes esculpidos ficam.
  for (let pass = 0; pass < 6; pass++) {
    const g = join.slice();
    for (let r = 1; r < ROWS - 1; r++) {
      const k = ss(-0.02, 0.004, FROM + r * STEP);
      for (let s = 0; s < TURNS; s++) {
        const l = (s + TURNS - 1) % TURNS,
          e = (s + 1) % TURNS,
          m =
            (join[r * TURNS + l] +
              join[r * TURNS + e] +
              join[(r - 1) * TURNS + s] +
              join[(r + 1) * TURNS + s]) /
            4;
        g[r * TURNS + s] = mix(join[r * TURNS + s], m, k * 0.6);
      }
    }
    join = g;
  }
  const radius = (th: number, z: number) => read(join, th, z);
  // Cor de encontro: o meio entre o dorso junto ao punho e o antebraço.
  const mean = (which: (i: number) => boolean, lo: number, hi: number) => {
      const c = [0, 0, 0];
      let k = 0;
      for (let i = 0; i < n; i++)
        if (which(i) && depth[i] > lo && depth[i] < hi) {
          k++;
          for (let a = 0; a < 3; a++) c[a] += raw.col[i * 3 + a];
        }
      return c.map((x) => x / Math.max(1, k));
    },
    ca = mean(mine, -0.03, -0.004),
    cb = mean(skin, 0.045, 0.09),
    meet = ca.map((x, a) => (x + cb[a]) / 2);
  const turn = new T.Matrix3().getNormalMatrix(back),
    m = new T.Vector3();
  let moved = 0;
  for (let i = 0; i < n; i++) {
    const z = depth[i];
    if (!(z > FROM && z < LAST)) continue;
    const own = mine(i),
      x = at[i * 3],
      y = at[i * 3 + 1],
      r = Math.hypot(x, y) || 1e-6,
      th = Math.atan2(y, x),
      // Quanto manda a superfície comum: tudo no punho, nada nas duas pontas.
      k = own ? ss(-0.03, -0.008, z) : 1 - ss(0.05, LAST, z),
      want = radius(th, z),
      to = mix(r, want, k);
    v.set((x / r) * to, (y / r) * to, z)
      .applyMatrix4(back)
      .toArray(raw.pos, i * 3);
    const d = 0.05,
      h = 0.003,
      dt = (radius(th + d, z) - radius(th - d, z)) / (2 * d * want),
      dz = (radius(th, z + h) - radius(th, z - h)) / (2 * h);
    m.set(
      Math.cos(th) + dt * Math.sin(th),
      Math.sin(th) - dt * Math.cos(th),
      -dz,
    )
      .normalize()
      .applyMatrix3(turn)
      .normalize();
    v.fromArray(raw.nor, i * 3).lerp(m, k).normalize().toArray(raw.nor, i * 3);
    if (tinge)
      for (let a = 0; a < 3; a++) {
        const c = raw.col[i * 3 + a];
        raw.col[i * 3 + a] = own
          ? mix(
              c * mix(1, meet[a] / ca[a], ss(FROM, -0.006, z)),
              meet[a],
              ss(-0.02, 0.002, z),
            )
          : mix(meet[a], c, ss(0.002, 0.07, z));
      }
    moved++;
  }
  /** Sobra escondida: a mão dentro do antebraço e o antebraço dentro da mão. */
  const spare = (i: number) =>
    mine(i) ? depth[i] > HAND_END : skin(i) && depth[i] < ARM_START;
  const blend = (i: number) => (depth[i] > FROM && depth[i] < LAST ? depth[i] : null);
  return { spare, blend, moved };
}

/**
 * Dentro da manga a pele afina e, um palmo depois, some: assim ela
 * não fura o pano nem aparece quando a câmera chega perto.
 */
export function manga(raw: Raw, side: 0 | 1, limb: (i: number) => boolean) {
  const inv = raw.back[side ? "mao-esq" : "mao-dir"].clone().invert(),
    n = raw.pos.length / 3,
    v = new T.Vector3(),
    z = new Float32Array(n).fill(NaN),
    back = inv.clone().invert();
  let mouth = 9;
  const rings = new Map<number, [number, number, number]>();
  for (let i = 0; i < n; i++) {
    // `limb`: só o que é do braço; a saia cai rente à mão e não é manga.
    if (raw.pos[i * 3] > 0 !== !!side || !limb(i)) continue;
    const p = raw.part[i],
      cloth = p === "roupa" || p.startsWith("braco");
    if (!cloth && p !== "pele") continue;
    v.fromArray(raw.pos, i * 3).applyMatrix4(inv);
    if (Math.hypot(v.x, v.y) > 0.13) continue;
    if (cloth) mouth = Math.min(mouth, v.z);
    else {
      z[i] = v.z;
      const c = rings.get(Math.round(v.z * 60)) ?? [0, 0, 0];
      rings.set(Math.round(v.z * 60), [c[0] + v.x, c[1] + v.y, c[2] + 1]);
    }
  }
  for (let i = 0; i < n; i++) {
    if (!(z[i] > mouth - 0.03)) continue;
    const c = rings.get(Math.round(z[i] * 60))!,
      k = 0.2 * ss(mouth - 0.03, mouth + 0.02, z[i]);
    v.fromArray(raw.pos, i * 3).applyMatrix4(inv);
    v.x = mix(v.x, c[0] / c[2], k);
    v.y = mix(v.y, c[1] / c[2], k);
    v.applyMatrix4(back).toArray(raw.pos, i * 3);
  }
  return { mouth, gone: (i: number) => z[i] > mouth + 0.13 };
}

/**
 * Manga fechada para o braço em primeira pessoa. No corpo, a do vestido se
 * funde ao tronco na axila; solta, seria um tubo aberto embaixo. Esta tem a
 * medida, a cor e a barra da original, com o lado que falta completado.
 */
export function tubo(
  raw: Raw & { chan: Float32Array; fin: Float32Array },
  side: 0 | 1,
  limb: (x: number, y: number, z: number) => boolean,
  /** Só um forro, do cotovelo ao ombro, por dentro da manga que já existe. */
  upper?: { elbow: T.Vector3; shoulder: T.Vector3 },
) {
  const hand = side ? "mao-esq" : "mao-dir",
    back = raw.back[hand],
    inv = back.clone().invert(),
    turn = new T.Matrix3().getNormalMatrix(back),
    n = raw.pos.length / 3,
    v = new T.Vector3(),
    cloth: { i: number; p: T.Vector3 }[] = [],
    trim: { i: number; p: T.Vector3 }[] = [],
    core: T.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = raw.pos.subarray(i * 3, i * 3 + 3);
    if (x > 0 !== !!side || !limb(x, y, z)) continue;
    const p = new T.Vector3(x, y, z).applyMatrix4(inv);
    if (raw.part[i] === "roupa" || (upper && /^(braco|camada0)/.test(raw.part[i]))) cloth.push({ i, p });
    else if (raw.part[i] === "pecas") trim.push({ i, p });
    else if (raw.part[i] === "pele") core.push(p);
  }
  const mouth = cloth.reduce((m, c) => Math.min(m, c.p.z), 9),
    end = cloth.reduce((m, c) => Math.max(m, c.p.z), -9),
    inside = core.filter((p) => p.z > mouth && p.z < end);
  if (upper) {
    upper.elbow.applyMatrix4(inv);
    upper.shoulder.applyMatrix4(inv);
  }
  const line = (k: "x" | "y") => (z: number) => {
    const { elbow: e, shoulder: o } = upper!;
    return z < e.z ? (e[k] * z) / e.z : mix(e[k], o[k], (z - e.z) / (o.z - e.z));
  };
  // Eixo da manga: a reta que melhor passa pelo meio do braço ali dentro.
  const mz = inside.reduce((a, p) => a + p.z, 0) / inside.length,
    fit = (k: "x" | "y") => {
      const m = inside.reduce((a, p) => a + p[k], 0) / inside.length,
        s =
          inside.reduce((a, p) => a + (p.z - mz) * (p[k] - m), 0) /
          inside.reduce((a, p) => a + (p.z - mz) ** 2, 0);
      return (z: number) => m + s * (z - mz);
    },
    cx = upper ? line("x") : fit("x"),
    cy = upper ? line("y") : fit("y"),
    N = 40,
    M = 14;
  // Raio da manga original em cada ângulo; o que falta vem do lado oposto.
  const lot: number[][] = Array.from({ length: N }, () => []);
  for (const { p } of cloth) {
    if (upper && p.z < upper.elbow.z) continue;
    const x = p.x - cx(p.z),
      y = p.y - cy(p.z),
      s = Math.round(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * N) % N;
    lot[s].push(Math.hypot(x, y));
  }
  const mid = lot.map((l) => (l.length > 6 ? l.sort((a, b) => a - b)[l.length >> 1] : 0)),
    all = mid.filter(Boolean).sort((a, b) => a - b),
    typical = all[all.length >> 1];
  let ring = mid.map((r, s) => Math.min(typical * 1.12, Math.max(typical * 0.88, r || mid[(s + N / 2) % N] || typical)));
  for (let k = 0; k < 5; k++)
    ring = ring.map((r, s) => (ring[(s + N - 1) % N] + 2 * r + ring[(s + 1) % N]) / 4);
  // Linhas: forro, dobra da barra, barra, costura e o pano até o ombro.
  const from0 = upper ? Math.max(upper.elbow.z - 0.05, mouth + 0.05) : mouth + 0.016;
  const rows: { z: number; d: number; trim: boolean }[] = upper
    ? [
        { z: from0 - 0.02, d: -0.014, trim: false },
        { z: from0, d: -0.008, trim: false },
      ]
    : [
        { z: mouth + 0.05, d: -0.006, trim: false },
        { z: mouth + 0.004, d: -0.0035, trim: true },
        { z: mouth, d: 0, trim: true },
        { z: mouth + 0.003, d: 0.0032, trim: true },
        { z: mouth + 0.012, d: 0.0034, trim: true },
        { z: mouth + 0.0145, d: 0.0006, trim: true },
        { z: mouth + 0.016, d: 0.0006, trim: false },
      ];
  for (let k = 1; k <= M; k++)
    rows.push({
      z: from0 + ((end - from0) * k) / M,
      d: upper ? -0.005 : 0.0006,
      trim: false,
    });
  // O forro nunca passa do pano de fora: teto pelo ponto mais raso ali perto.
  const BIN = 0.006,
    shell = new Map<number, number>();
  if (upper)
    for (const { p } of cloth) {
      const x = p.x - cx(p.z),
        y = p.y - cy(p.z),
        q = Math.round(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * N) % N,
        key = Math.floor(p.z / BIN) * N + q;
      shell.set(key, Math.max(shell.get(key) ?? 0, Math.hypot(x, y)));
    }
  const roof = (z: number, q: number) => {
      let low = 9;
      const span = Math.ceil((end - from0) / M / BIN);
      for (let dz = -span; dz <= span; dz++)
        for (let ds = -1; ds <= 1; ds++)
          low = Math.min(low, shell.get((Math.floor(z / BIN) + dz) * N + ((q + ds + N) % N)) ?? 9);
      return Math.max(low - 0.004, typical * 0.55);
    },
    caps = upper ? rows.map(({ z }) => Array.from({ length: N }, (_, q) => roof(z, q))) : null;
  // Dobras largas e rasas, que abrem na direção da barra.
  const wave = (s: number, z: number) =>
    0.0022 * Math.sin(s * 3 + 1 + z * 9) + 0.0016 * Math.sin(s * 5 - z * 14 + 2);
  const place = (r: number, s: number) => {
    const { z, d } = rows[r],
      th = (s / N) * 2 * Math.PI,
      k = ((s % N) + N) % N,
      q = Math.min(ring[k] + d + wave(th, z - mouth), caps ? caps[r][k] : 9);
    return new T.Vector3(cx(z) + Math.cos(th) * q, cy(z) + Math.sin(th) * q, z);
  };
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    chan: number[] = [],
    fin: number[] = [],
    idx: number[] = [],
    /** A barra original, uma peça à parte que ficaria solta em volta desta. */
    hem = trim.filter(({ p }) => p.z > mouth - 0.03),
    // No forro vale o pano de fora: a blusa por baixo do jaleco é outra cor.
    skinny = () => {
      const l = cloth.filter(({ p }) => p.z > mouth + 0.03 && (!upper || p.z > from0)),
        far = ({ p }: { p: T.Vector3 }) => Math.hypot(p.x - cx(p.z), p.y - cy(p.z));
      return upper ? l.sort((a, b) => far(b) - far(a)).slice(0, l.length >> 2) : l;
    },
    tone = (band: boolean) => {
      // Uma amostra do pano, clara e fora das dobras escuras da axila.
      const l = (band && hem.length ? hem : skinny())
        .slice()
        .sort(
          (a, b) =>
            raw.col[a.i * 3] + raw.col[a.i * 3 + 1] - raw.col[b.i * 3] - raw.col[b.i * 3 + 1],
        );
      return l[Math.floor(l.length * 0.6)].i;
    },
    plain = tone(false),
    band = tone(true);
  for (let r = 0; r < rows.length; r++)
    for (let s = 0; s < N; s++) {
      const p = place(r, s),
        a = place(r, s + 1).sub(place(r, s - 1)),
        b = place(Math.min(rows.length - 1, r + 1), s).sub(place(Math.max(0, r - 1), s)),
        from = rows[r].trim ? band : plain;
      p.applyMatrix4(back);
      pos.push(p.x, p.y, p.z);
      v.crossVectors(a, b).normalize().applyMatrix3(turn).normalize();
      nor.push(v.x, v.y, v.z);
      col.push(...raw.col.subarray(from * 3, from * 3 + 3));
      chan.push(raw.chan[from]);
      fin.push(raw.fin[from * 2], raw.fin[from * 2 + 1]);
      if (r + 1 < rows.length) {
        const i = n + r * N + s,
          e = n + r * N + ((s + 1) % N);
        idx.push(i, e, i + N, e, e + N, i + N);
      }
    }
  // Sai o vestido inteiro, entra a manga.
  const kept: number[] = [],
    loose = new Set(hem.map((h) => h.i)),
    out = (i: number) => !upper && (raw.part[i] === "roupa" || loose.has(i));
  for (let t = 0; t < raw.idx.length; t += 3)
    if (!out(raw.idx[t])) kept.push(...raw.idx.subarray(t, t + 3));
  const join = (a: Float32Array, b: number[]) => {
    const o = new Float32Array(a.length + b.length);
    o.set(a);
    o.set(b, a.length);
    return o;
  };
  return {
    pos: join(raw.pos, pos),
    nor: join(raw.nor, nor),
    col: join(raw.col, col),
    chan: join(raw.chan, chan),
    fin: join(raw.fin, fin),
    idx: Uint32Array.from([...kept, ...idx]),
    part: [...raw.part, ...Array<string>(chan.length).fill("braco-forro")],
  };
}

/** A manga veste a luva: uma por cima da outra, com a barra reta. */
export function luva(raw: Raw, side: 0 | 1) {
  const hand = side ? "mao-esq" : "mao-dir",
    sleeve = side ? "braco-esq" : "braco-dir",
    back = raw.back[hand],
    inv = back.clone().invert(),
    n = raw.pos.length / 3,
    at = new Float32Array(n * 3).fill(9),
    depth = new Float32Array(n).fill(NaN),
    v = new T.Vector3(),
    glove = (i: number) => raw.part[i] === hand,
    cloth = (i: number) => raw.part[i] === sleeve;
  for (let i = 0; i < n; i++) {
    if (!glove(i) && !cloth(i)) continue;
    v.fromArray(raw.pos, i * 3).applyMatrix4(inv).toArray(at, i * 3);
    if (Math.hypot(at[i * 3], at[i * 3 + 1]) < 0.075) depth[i] = at[i * 3 + 2];
  }
  const A = sheet(raw, at, depth, glove),
    B = sheet(raw, at, depth, cloth),
    /** Barra da manga e fim da luva, já escondida lá dentro. */
    edge = 0.0,
    last = 0.028;
  for (let i = 0; i < n; i++) {
    const z = depth[i];
    if (!(z > -0.033 && z < LAST)) continue;
    const x = at[i * 3],
      y = at[i * 3 + 1],
      r = Math.hypot(x, y) || 1e-6,
      th = Math.atan2(y, x),
      h = cloth(i) ? Math.max(z, edge) : z,
      a = read(A, th, h),
      b = read(B, th, h);
    let to = r;
    if (glove(i)) {
      // Por baixo do pano a luva encolhe até caber.
      const room = Math.max(a, b) + 0.0005;
      to = mix(r, Math.min(r, room - 0.0025), ss(edge - 0.004, edge + 0.006, z));
    } else {
      // Folga na boca, que some no antebraço; o que passava da barra para nela.
      const lip = 0.0022 * (1 - ss(edge + 0.004, 0.05, z));
      to = Math.max(r, a > 0 ? a + 0.0005 : 0) + lip;
    }
    v.set((x / r) * to, (y / r) * to, cloth(i) ? Math.max(z, edge) : z)
      .applyMatrix4(back)
      .toArray(raw.pos, i * 3);
  }
  return {
    gone: (i: number) => (glove(i) ? depth[i] > last : cloth(i) && depth[i] <= edge),
    /** Ponto junto da barra: não pode sumir por estar "escondido". */
    near: (i: number) => depth[i] > -0.033 && depth[i] < LAST && (glove(i) || cloth(i)),
  };
}
