import * as T from "three";
import { CUT, hinge, mend } from "./sleeve";
import { served } from "./served";

/**
 * O elenco humano: malhas prontas (public/cast, feitas por tools/elenco) e o
 * esqueleto que as move. Toda pessoa olha para +Z: a DIREITA dela fica em -X e
 * a ESQUERDA em +X. Nos vetores de pares, 0 é a direita e 1 é a esquerda.
 */
/** A turma do multiplayer: seis pessoas próprias, fora da história. */
export const CREW = ["bento", "duda", "nino", "cida", "teo", "jade"] as const;
export type Member = (typeof CREW)[number];
export type Role =
  | Member
  | "kai"
  | "guard"
  | "first"
  | "maya"
  | "iris"
  /** Cópia da Kai de camisola: em pé, deitada dormindo e deitada de olhos abertos. */
  | "copy"
  | "sleeper"
  | "waker"
  /** Quem boia nos tanques, de respirador. */
  | "tankman"
  | "tankwoman";
/** De quem é o braço visto em primeira pessoa. Na turma, o de cada um. */
export type Sleeve = Member | "kai" | "first" | "maya" | "iris" | "cael";
export type Piece = Role | `${Sleeve}-arm`;
type V3 = readonly [number, number, number];

/** Pontos do braço esquerdo na pose de montagem; o direito é o reflexo em X. */
export interface Joints {
  shoulder: V3;
  elbow: V3;
  wrist: V3;
  /** O resto do corpo, só para quem tem proporções próprias (senão, BODY). */
  build?: Build;
}
export interface Build {
  hips: number;
  neck: V3;
  hip: V3;
  knee: V3;
  ankle: V3;
}
const slim: Joints = {
    shoulder: [0.146, 1.352, -0.028],
    elbow: [0.217, 1.092, -0.036],
    wrist: [0.251, 0.868, 0.022],
  },
  armored: Joints = {
    shoulder: [0.166, 1.366, -0.026],
    elbow: [0.243, 1.092, -0.034],
    wrist: [0.285, 0.858, 0.022],
  };
/**
 * A turma tem corpo de gente de verdade (public/turma), com as juntas onde elas
 * estão na pessoa. tools/turma/jogo.mjs confere estes números com o modelo.
 */
const man: Joints = {
    shoulder: [0.195, 1.327, -0.023],
    elbow: [0.387, 1.143, -0.018],
    wrist: [0.546, 0.972, 0.075],
    build: {
      hips: 0.845,
      neck: [0, 1.413, -0.011],
      hip: [0.082, 0.832, 0],
      knee: [0.101, 0.462, 0.015],
      ankle: [0.109, 0.095, -0.014],
    },
  },
  woman: Joints = {
    shoulder: [0.167, 1.341, -0.024],
    elbow: [0.349, 1.176, -0.026],
    wrist: [0.509, 1.033, 0.065],
    build: {
      hips: 0.905,
      neck: [0, 1.413, -0.035],
      hip: [0.086, 0.897, 0.035],
      knee: [0.101, 0.485, 0.004],
      ankle: [0.115, 0.097, -0.026],
    },
  };
const REAL: Partial<Record<Role, Joints>> = {
  // Ombros mais largos que os dos outros dois.
  bento: { ...man, shoulder: [0.211, 1.327, -0.024], elbow: [0.403, 1.143, -0.018], wrist: [0.562, 0.972, 0.075] },
  nino: man,
  teo: man,
  duda: woman,
  cida: woman,
  jade: woman,
};
export const jointsOf = (who: Role) =>
  REAL[who] ?? (who === "kai" || who === "guard" ? armored : slim);
/** Altura dos olhos no molde, de onde sai a escala de cada pessoa. */
export const EYES = 1.567;
/** Alturas do resto do corpo, iguais para todos. */
export const BODY = {
  hips: 0.9,
  neck: [0, 1.45, -0.02],
  head: [0, 1.567, 0.004],
  hip: [0.078, 0.88, -0.01],
  knee: [0.093, 0.49, 0.0],
  ankle: [0.1, 0.1, -0.022],
} as const;

/**
 * Dedos da mão ESQUERDA no espaço do punho: pontas para -Z, palma para -Y e
 * polegar em +X. Nó (x, z, y), três falanges e o quanto cada um se afasta.
 */
export const DIGITS = [
  [0.0272, -0.0835, 0.003, 0.0445, 0.0265, 0.0215, -0.085, -0.24],
  [0.009, -0.0875, 0.005, 0.0495, 0.031, 0.0225, -0.02, -0.06],
  [-0.0092, -0.084, 0.004, 0.0465, 0.029, 0.0215, 0.05, 0.13],
  [-0.0258, -0.0765, 0.0005, 0.0365, 0.021, 0.019, 0.13, 0.33],
] as const;
export const THUMB = {
  base: [0.0215, -0.0075, -0.0235],
  long: [0.043, 0.0335, 0.0265],
} as const;

/** Ordem dos ossos em toda malha de corpo. Os "meio" dobram metade da junta. */
export const BONE = {
  hips: 0,
  torso: 1,
  neck: 2,
  head: 3,
  /** Por lado: meio do ombro, braço, meio do cotovelo, antebraço, mão, 15 dedos. */
  arm: (side: number) => 4 + side * 20,
  /** Por lado: meio do quadril, coxa, meio do joelho, canela, pé e barra da saia. */
  leg: (side: number) => 44 + side * 6,
  /** Por lado: meio giro do punho, para o antebraço torcer inteiro e não só na ponta. */
  twist: (side: number) => 56 + side,
  count: 58,
} as const;

const node = (parent: T.Object3D | null, at: V3 = [0, 0, 0]) => {
  const b = new T.Bone();
  b.position.set(at[0], at[1], at[2]);
  parent?.add(b);
  return b;
};
export interface Fingers {
  /** Quatro dedos de três falanges e, no fim, as três do polegar. */
  chain: T.Bone[];
  side: 1 | -1;
}
/** Os quinze ossos dos dedos, em leque, pendurados em um nó no espaço do punho. */
export function fingers(palm: T.Object3D, side: 1 | -1): Fingers {
  const chain: T.Bone[] = [];
  for (const [x, z, y, a, b, , , fan] of DIGITS) {
    const i = node(palm, [side * x, y, z]);
    i.rotation.order = "YXZ";
    i.rotation.y = side * fan;
    const j = node(i, [0, 0, -a]),
      k = node(j, [0, 0, -b]);
    chain.push(i, j, k);
  }
  const { base, long } = THUMB,
    t0 = node(palm, [side * base[0], base[1], base[2]]),
    t1 = node(t0, [0, 0, -long[0]]),
    t2 = node(t1, [0, 0, -long[1]]);
  t0.rotation.order = t1.rotation.order = "YXZ";
  t0.rotation.set(-0.16, side * -0.86, side * -0.9);
  t1.rotation.set(-0.1, side * 0.1, 0);
  chain.push(t0, t1, t2);
  return { chain, side };
}
/** Uma dobra só para a mão toda ou uma por dedo, do indicador ao mindinho. */
export type Curl = number | readonly [number, number, number, number];
export const first = (c: Curl) => (typeof c === "number" ? c : c[0]);
/** 0 aberta, 1 punho; `index` dobra só o indicador e `thumb`, o polegar. */
export function fold(
  { chain, side }: Fingers,
  amount: Curl,
  index = first(amount),
  thumb = first(amount),
  spread = 1,
) {
  DIGITS.forEach((d, n) => {
    const k =
      typeof amount === "number"
        ? Math.min(1, (n ? amount : index) * (1 + (n - 1) * 0.13 * (1 - amount)))
        : n
          ? amount[n]
          : index;
    chain[n * 3].rotation.set(
      -k * 1.4 - 0.05,
      side * d[6] * spread * (1 - k * 0.6),
      0,
    );
    chain[n * 3 + 1].rotation.x = -k * 1.72 - 0.1;
    chain[n * 3 + 2].rotation.x = -k - 0.07;
  });
  chain[12].rotation.set(
    -0.1 - 0.8 * thumb,
    side * (-0.78 + 0.56 * thumb),
    side * (-0.9 - 0.7 * thumb),
  );
  chain[13].rotation.set(-0.1 - 0.65 * thumb, side * 0.1, 0);
  chain[14].rotation.set(-0.1 - 0.54 * thumb, 0, 0);
}

const still = new T.Quaternion();
/** Quanto a mão solta gira para dentro, como em quem está em pé, à vontade. */
export const LOOSE = 0.29;

/** O esqueleto inteiro. Rotação zero: em pé, braços retos ao lado do corpo. */
export function skeleton(root: T.Object3D, j: Joints) {
  const bones: T.Bone[] = new Array(BONE.count),
    halves: [half: T.Bone, whole: T.Bone][] = [],
    body = j.build ?? BODY,
    hips = node(root, [0, body.hips, 0]),
    torso = node(hips),
    [, ny, nz] = body.neck,
    [, hy, hz] = BODY.head,
    neck = node(torso, [0, ny - body.hips, nz]),
    head = node(neck, [0, hy - ny, hz - nz]);
  bones.splice(0, 4, hips, torso, neck, head);
  const a = new T.Vector3(...j.shoulder).distanceTo(new T.Vector3(...j.elbow)),
    b = new T.Vector3(...j.elbow).distanceTo(new T.Vector3(...j.wrist));
  const arms = ([-1, 1] as const).map((s, i) => {
    const at: V3 = [s * j.shoulder[0], j.shoulder[1] - body.hips, j.shoulder[2]],
      cap = node(torso, at),
      upper = node(torso, at),
      bend = node(upper, [0, -a, 0]),
      fore = node(upper, [0, -a, 0]),
      hand = node(fore, [0, -b, 0]),
      twist = node(fore),
      // Do espaço da mão (dedos para -Y, polegar para a frente) ao do punho.
      palm = new T.Group();
    upper.rotation.order = "YXZ";
    palm.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(
        new T.Vector3(0, 0, s),
        new T.Vector3(s, 0, 0),
        new T.Vector3(0, 1, 0),
      ),
    );
    hand.add(palm);
    const digits = fingers(palm, s);
    bones.splice(BONE.arm(i), 20, cap, upper, bend, fore, hand, ...digits.chain);
    bones[BONE.twist(i)] = twist;
    halves.push([cap, upper], [bend, fore]);
    return { upper, fore, hand, palm, digits, twist };
  });
  const legs = ([-1, 1] as const).map((s, i) => {
    const { hip, knee, ankle } = body,
      at: V3 = [s * hip[0], hip[1] - body.hips, hip[2]],
      crease = node(hips, at),
      thigh = node(hips, at),
      down: V3 = [s * (knee[0] - hip[0]), knee[1] - hip[1], knee[2] - hip[2]],
      cap = node(thigh, down),
      shin = node(thigh, down),
      foot = node(shin, [
        s * (ankle[0] - knee[0]),
        ankle[1] - knee[1],
        ankle[2] - knee[2],
      ]);
    const hem = node(hips, at);
    bones.splice(BONE.leg(i), 6, crease, thigh, cap, shin, foot, hem);
    halves.push([crease, thigh], [cap, shin]);
    return { thigh, shin, foot, hem };
  });
  /** Altura da saia: deitado, o pano cai em cima das pernas. */
  const drape = { z: 1 };
  /** Os meios-ossos acompanham: sem eles ombro, cotovelo e joelho murcham. */
  const follow = () => {
    for (const [half, whole] of halves)
      half.quaternion.copy(still).slerp(whole.quaternion, 0.5);
    // Do giro da mão, só a parte em volta do antebraço, e pela metade.
    for (const { hand, twist } of arms)
      twist.rotation.y = Math.atan2(hand.quaternion.y, hand.quaternion.w);
    // A saia vai com a coxa e, quando ela senta, assenta em cima das pernas.
    for (const { thigh, hem } of legs) {
      const lap = Math.min(1, Math.max(0, -thigh.rotation.x - 0.6));
      hem.quaternion.copy(still).slerp(thigh.quaternion, 0.94 + 0.1 * lap);
      hem.scale.set(1, 1 + 0.1 * lap, (1 - 0.28 * lap) * drape.z);
    }
  };
  return { bones, hips, torso, neck, head, arms, legs, follow, drape, body, reach: [a, b] as const };
}
export type Rig = ReturnType<typeof skeleton>;

/** Põe o esqueleto na pose em que as malhas foram esculpidas: braços abertos. */
export function strike(rig: Rig, j: Joints) {
  const y = new T.Vector3(),
    x = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4();
  rig.arms.forEach(({ upper, fore, hand }, i) => {
    const s = i ? 1 : -1,
      [sh, el, wr] = [j.shoulder, j.elbow, j.wrist].map(
        (p) => new T.Vector3(s * p[0], p[1], p[2]),
      ),
      /** Osso ao longo de -Y, com a frente voltada para +Z. */
      along = (p: T.Vector3, q: T.Vector3) => {
        y.subVectors(p, q).normalize();
        x.set(1, 0, 0).addScaledVector(y, -y.x).normalize();
        z.crossVectors(x, y);
        return new T.Quaternion().setFromRotationMatrix(m.makeBasis(x, y, z));
      },
      q1 = along(sh, el),
      q2 = along(el, wr);
    upper.quaternion.copy(q1);
    fore.quaternion.copy(q1).invert().multiply(q2);
    // A mão: dorso para fora e um pouco para a frente.
    z.subVectors(el, wr).normalize();
    y.set(s, 0.05, 0.3);
    x.crossVectors(y, z).normalize();
    y.crossVectors(z, x);
    // No osso da mão: X = dorso (com o sinal do lado), Y = antebraço, Z = polegar.
    m.makeBasis(y.clone().multiplyScalar(s), z.clone(), x.clone().multiplyScalar(s));
    hand.quaternion
      .copy(q2)
      .invert()
      .multiply(new T.Quaternion().setFromRotationMatrix(m));
  });
  rig.follow();
}
/** Volta à pose neutra depois da montagem. */
export function rest(rig: Rig) {
  rig.arms.forEach(({ upper, fore, hand, digits }, i) => {
    upper.rotation.set(0, 0, 0);
    fore.rotation.set(0, 0, 0);
    hand.rotation.set(0, i ? -LOOSE : LOOSE, 0);
    fold(digits, 0.26, 0.16, 0.3);
  });
  rig.follow();
}

// ------------------------------------------------------------------- Arquivo
/** Cabeçalho de cada peça; os planos vêm depois, um atributo de cada vez. */
export interface Label {
  verts: number;
  /** Índices da malha inteira e da leve, que usa os mesmos vértices. */
  near: number;
  far: number;
  min: V3;
  size: V3;
  /** Tem pintura própria (public/cast/<peça>.webp e -relevo.webp) e traz onde cada ponto cai nela. */
  drawn?: boolean;
  /**
   * Por osso, as três linhas da matriz que leva a malha ao espaço dele. Quem traz
   * isto fica na pose em que a pessoa foi modelada, sem dobrar duas vezes.
   */
  bind?: readonly (readonly number[])[];
}
/** Quem tem pintura própria: a turma, com cor e relevo só dela. */
export const DRAWN: readonly Role[] = CREW;
/** Bytes por vértice: posição, normal, tinta, tipo, ossos e pesos. */
const PLANES = [
  ["skinIndex", 4],
  ["skinWeight", 4],
  ["normal", 2],
  ["tint", 4],
  ["kind", 2],
] as const;
/** Junta tudo em um bloco só. Diferenças entre vizinhos encolhem bem ao comprimir. */
export function pack(
  label: Label,
  place: Uint16Array,
  planes: Record<(typeof PLANES)[number][0], Uint8Array>,
  near: Uint32Array,
  far: Uint32Array,
  /** Lugar na pintura: dois números de 16 bits por vértice. */
  uv?: Uint16Array,
) {
  const n = label.verts,
    out: number[] = [];
  for (let a = 0; a < 3; a++) {
    let last = 0;
    const low: number[] = [];
    for (let i = 0; i < n; i++) {
      const d = (place[i * 3 + a] - last) & 0xffff;
      last = place[i * 3 + a];
      out.push(d >> 8);
      low.push(d & 255);
    }
    for (const v of low) out.push(v);
  }
  for (const [name, wide] of PLANES)
    for (let a = 0; a < wide; a++) {
      let last = 0;
      for (let i = 0; i < n; i++) {
        const v = planes[name][i * wide + a];
        out.push((v - last) & 255);
        last = v;
      }
    }
  if (label.drawn)
    for (const shift of [0, 1, 8, 9]) {
      let last = 0;
      for (let i = 0; i < n; i++) {
        const v = (uv![i * 2 + (shift & 1)] >> (shift & 8)) & 255;
        out.push((v - last) & 255);
        last = v;
      }
    }
  for (const list of [near, far]) {
    let last = 0;
    for (const v of list) {
      let z = v - last;
      last = v;
      z = z < 0 ? -z * 2 - 1 : z * 2;
      while (z > 127) {
        out.push((z & 127) | 128);
        z >>>= 7;
      }
      out.push(z);
    }
  }
  const head = new TextEncoder().encode(JSON.stringify(label)),
    all = new Uint8Array(2 + head.length + out.length);
  all[0] = head.length & 255;
  all[1] = head.length >> 8;
  all.set(head, 2);
  all.set(out, 2 + head.length);
  return all;
}
export interface Mold {
  near: T.BufferGeometry;
  far: T.BufferGeometry;
  bind?: Label["bind"];
}
/** O caminho de volta: do arquivo já aberto para as duas malhas. */
export function unpack(bytes: Uint8Array): Mold {
  const head = bytes[0] | (bytes[1] << 8),
    label: Label = JSON.parse(
      new TextDecoder().decode(bytes.subarray(2, 2 + head)),
    ),
    { verts: n, min, size } = label;
  let p = 2 + head;
  const position = new Float32Array(n * 3);
  for (let a = 0; a < 3; a++) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v = (v + ((bytes[p + i] << 8) | bytes[p + n + i])) & 0xffff;
      position[i * 3 + a] = min[a] + (v / 65535) * size[a];
    }
    p += n * 2;
  }
  const near = new T.BufferGeometry(),
    far = new T.BufferGeometry(),
    set = (name: string, a: T.BufferAttribute) => {
      near.setAttribute(name, a);
      far.setAttribute(name, a);
    };
  set("position", new T.BufferAttribute(position, 3));
  for (const [name, wide] of PLANES) {
    const data = new Uint8Array(n * wide);
    for (let a = 0; a < wide; a++) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        v = (v + bytes[p++]) & 255;
        data[i * wide + a] = v;
      }
    }
    if (name === "normal") {
      // Octaedro: dois bytes viram um vetor unitário.
      const full = new Int8Array(n * 4);
      for (let i = 0; i < n; i++) {
        let x = data[i * 2] / 127.5 - 1,
          y = data[i * 2 + 1] / 127.5 - 1;
        const z = 1 - Math.abs(x) - Math.abs(y);
        if (z < 0)
          [x, y] = [
            (1 - Math.abs(y)) * (x < 0 ? -1 : 1),
            (1 - Math.abs(x)) * (y < 0 ? -1 : 1),
          ];
        const l = 127 / Math.hypot(x, y, z);
        full.set([x * l, y * l, z * l].map(Math.round), i * 4);
      }
      set(name, new T.BufferAttribute(full, 4, true));
    } else
      set(
        name,
        new T.BufferAttribute(data, wide, name !== "skinIndex"),
      );
  }
  if (label.drawn) {
    const uv = new Uint16Array(n * 2);
    for (const shift of [0, 1, 8, 9]) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        v = (v + bytes[p++]) & 255;
        uv[i * 2 + (shift & 1)] |= v << (shift & 8);
      }
    }
    set("spot", new T.BufferAttribute(uv, 2, true));
  }
  for (const [geo, count] of [
    [near, label.near],
    [far, label.far],
  ] as const) {
    const index = n > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    let v = 0;
    for (let i = 0; i < count; i++) {
      let z = 0,
        shift = 0,
        b;
      do {
        b = bytes[p++];
        z |= (b & 127) << shift;
        shift += 7;
      } while (b & 128);
      v += z & 1 ? -(z + 1) / 2 : z / 2;
      index[i] = v;
    }
    geo.setIndex(new T.BufferAttribute(index, 1));
  }
  return { near, far, bind: label.bind };
}
/** A mão direita sai da esquerda: X trocado e as faces viradas de volta. */
export function mirrored(geo: T.BufferGeometry) {
  const out = geo.clone();
  for (const name of ["position", "normal"]) {
    const { array, itemSize } = out.attributes[name];
    for (let i = 0; i < array.length; i += itemSize) array[i] = -array[i];
  }
  const index = out.index!.array;
  for (let i = 0; i < index.length; i += 3)
    [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  return out;
}

// ------------------------------------------------------------------- Estoque
/** Um triângulo sem área: o programa já compila antes de a malha chegar. */
function blank() {
  const geo = new T.BufferGeometry();
  // Vale para todas as cenas: nenhuma delas pode soltar esta malha.
  geo.userData.shared = true;
  geo.setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3));
  geo.setAttribute("normal", new T.BufferAttribute(new Int8Array(12), 4, true));
  for (const [name, wide] of PLANES)
    if (name !== "normal")
      geo.setAttribute(
        name,
        new T.BufferAttribute(
          new Uint8Array(3 * wide),
          wide,
          name !== "skinIndex",
        ),
      );
  geo.setIndex([0, 1, 2]);
  return geo;
}
interface Item extends Omit<Mold, "bind"> {
  /** Da malha para cada osso; só a turma traz. Preenchidas quando o arquivo chega. */
  bind?: T.Matrix4[];
  /** Versões da mão direita, feitas quando alguém pede. */
  right?: Pick<Mold, "near" | "far">;
  done: boolean;
  ready: Promise<void>;
}
const stock = new Map<Piece, Item>();
const pour = (into: T.BufferGeometry, from: T.BufferGeometry) => {
  into.dispose();
  for (const [name, a] of Object.entries(from.attributes))
    into.setAttribute(name, a);
  into.setIndex(from.index);
  into.boundingSphere = into.boundingBox = null;
};
export async function open(file: ArrayBuffer): Promise<Uint8Array> {
  // Há hospedagem que entrega o arquivo já descompactado: aí é só usar.
  const raw = new Uint8Array(file);
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) return raw;
  // Navegador antigo não abre gzip sozinho: a mesma conta, em JavaScript.
  if (typeof DecompressionStream === "undefined") {
    const { gunzipSync } = await import(
      "three/examples/jsm/libs/fflate.module.js"
    );
    return gunzipSync(raw);
  }
  const flow = new Blob([file])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(flow).arrayBuffer());
}

/** Na página do Claude os corpos viajam como texto (ver tools/pagina.mjs). */
const asText = import.meta.env?.MODE === "claude";
export function fromText(json: string): ArrayBuffer {
  const text = atob(JSON.parse(json)),
    bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}
/** Troca a busca pela rede (os testes leem do disco). */
export const source = {
  read: async (piece: Piece): Promise<ArrayBuffer> => {
    const reply = await fetch(
      served(`cast/${piece}.${asText ? "json" : "bin"}`),
    );
    if (!reply.ok) throw new Error(`${piece}: ${reply.status}`);
    return asText ? fromText(await reply.text()) : reply.arrayBuffer();
  },
};
function order(piece: Piece): Item {
  let item = stock.get(piece);
  if (item) return item;
  const fresh: Item = {
    near: blank(),
    far: blank(),
    done: false,
    ready: Promise.resolve(),
    ...((CREW as readonly string[]).includes(piece) && {
      bind: Array.from({ length: BONE.count }, () => new T.Matrix4()),
    }),
  };
  const bring = () =>
    source
      .read(piece)
      .then(open)
      .then((bytes) => {
        const made = unpack(bytes),
          cut = CUT[piece];
        if (cut) for (const k of ["near", "far"] as const) made[k] = mend(made[k], cut);
        if (bends(piece)) for (const k of ["near", "far"] as const) hinge(made[k]);
        made.bind?.forEach((m, i) =>
          fresh.bind?.[i].fromArray([...m, 0, 0, 0, 1]).transpose(),
        );
        pour(fresh.near, made.near);
        pour(fresh.far, made.far);
        if (fresh.right) {
          pour(fresh.right.near, mirrored(made.near));
          pour(fresh.right.far, mirrored(made.far));
        }
      });
  // Rede falhou: tenta mais uma vez. Depois disso a cena segue sem a peça.
  fresh.ready = bring()
    .catch(() => new Promise((r) => setTimeout(r, 1200)).then(bring))
    .catch((e) => console.warn("Elenco:", e))
    .then(() => {
      fresh.done = true;
    });
  item = fresh;
  stock.set(piece, item);
  return item;
}
/** O braço de quem joga em grupo dobra o punho: é ele que aponta a lanterna. */
export const bends = (piece: Piece) =>
  CREW.some((who) => piece === `${who}-arm`);
type Pending = { done: boolean };
/** O que uma cena já pediu e desde quando. */
const wanted = new Map<Pending, number>();
/** Rede parada não pode prender ninguém no escuro. */
const PATIENCE = 12000;
/** A malha de uma peça, na hora: vazia até o arquivo chegar. */
export function mold(piece: Piece, far = false, right = false) {
  const item = order(piece);
  if (!item.done && !wanted.has(item)) wanted.set(item, performance.now());
  let from: Pick<Mold, "near" | "far"> = item;
  if (right)
    from = item.right ??= item.done
      ? { near: mirrored(item.near), far: mirrored(item.far) }
      : { near: blank(), far: blank() };
  return far ? from.far : from.near;
}
/** As matrizes de montagem de quem as traz no próprio arquivo, sempre as mesmas. */
export const bound = (piece: Piece) => order(piece).bind;
const chores = new WeakMap<Promise<unknown>, Pending>();
/** Faz a cena esperar também por algo que não é malha (a textura da pele). */
export function expect(work: Promise<unknown>) {
  let item = chores.get(work);
  if (!item) {
    const fresh: Pending = (item = { done: false });
    chores.set(work, fresh);
    void work.finally(() => (fresh.done = true));
  }
  if (!item.done && !wanted.has(item)) wanted.set(item, performance.now());
}
/** Tudo o que já foi posto em cena chegou? */
export function seated() {
  for (const [item, since] of wanted)
    if (item.done || performance.now() - since > PATIENCE) wanted.delete(item);
  return wanted.size === 0;
}
/** Busca em silêncio, uma peça de cada vez, o que ainda vai aparecer. */
export async function rehearse(pieces: readonly Piece[]) {
  for (const piece of pieces) await order(piece).ready;
}
/** Quem entra em cada cena; a chave é o número do andar. */
export const billing: readonly (readonly Piece[])[] = [
  ["maya", "first-arm"],
  ["tankman", "tankwoman", "maya", "guard", "kai", "first-arm"],
  ["sleeper", "waker", "maya-arm", "guard"],
  ["guard", "kai", "kai-arm"],
  ["sleeper", "kai-arm"],
  ["iris-arm", "iris"],
  ["guard", "first", "cael-arm"],
];
