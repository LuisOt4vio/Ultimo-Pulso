import * as T from "three";
import { bake, dice, Kit, type Person, type Vec } from "./cast";
import { FIST } from "./actors";
import {
  CALL,
  clamp,
  ease,
  hop,
  mix,
  pace,
  phoneKey,
  STEP,
  STRIDE,
  WALK,
} from "./recall";
import { shroud, type Shroud } from "./shroud";
import { fracture } from "./fracture";
import { POUND, retime, sample, SMASH } from "./strikes";

/**
 * Encenação das sete memórias, sempre pelos olhos de quem viveu cada uma. Cada
 * função monta o cenário e devolve o que acontece no instante `t`.
 */
export interface Stage {
  kit: Kit;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  ambient: T.HemisphereLight;
  /** Foco com sombra; `fill` e `rim` são pontos de luz. */
  key: T.SpotLight;
  fill: T.PointLight;
  rim: T.PointLight;
}
export interface Frame {
  /** Tela preta e clarão branco, 0–1. */
  black: number;
  flash?: number;
}
type Play = (t: number, calm: boolean) => Frame;

/** Lanterna no punho: o cabo passa entre a palma e os dedos, com a ponta à frente. */
function torch(k: Kit, p: Person, i: number, size: number) {
  const { hand } = p.arms[i],
    side = i ? 1 : -1,
    dark = k.mat(0x12171a),
    g = k.group(hand, [side * -0.036, -0.088, 0]);
  k.rod(dark, [0, 0, 0.012], 0.0155, 0.17, [Math.PI / 2, 0, 0], g);
  k.rod(dark, [0, 0, 0.105], 0.024, 0.035, [Math.PI / 2, 0, 0], g);
  k.put(k.ball, k.glow(0xf4fbff), [0, 0, 0.122], [0.02, 0.02, 0.006], undefined, g);
  p.grab(i, 0.86, 0.86, 0.95);
  return k.halo(0xe6f2ff, size, g, [0, 0, 0.13]);
}
/** Antebraço à frente e o punho caído: a lanterna aponta reto. */
function shine(p: Person, i: number, up = 0) {
  p.reach(i, 0.42 + up, 0.04, 0.95);
  p.arms[i].hand.rotation.x = 0.62;
}

/** Quem dorme e a coberta por cima: no leito, no canal de manutenção e na gaveta. */
export const TUCKED: Record<
  "bed" | "duct" | "tray",
  { cover: Shroud; tuck(p: Person, i?: number): void }
> = {
  bed: {
    cover: { top: 1.02 },
    tuck(p, i = 0) {
      p.neck.rotation.x = 0.16;
      p.lie();
      for (const n of [0, 1]) p.reach(n, 0.02, 0.03 + 0.04 * ((i + n) % 3), 0.12);
    },
  },
  duct: {
    cover: { top: 1.27, arms: true, half: 0.36, drop: 0.02 },
    tuck(p) {
      p.neck.rotation.x = 0.22;
      p.lie();
      for (const n of [0, 1]) p.reach(n, 0.02, -0.08, 0.06);
    },
  },
  tray: {
    cover: { top: 1.27, arms: true, half: 0.42, drop: 0.01 },
    tuck(p, i = 0) {
      // A cabeça cai para trás na borda da bandeja: o rosto dela, de ponta-cabeça.
      const up = i < 3;
      p.neck.rotation.x = up ? -0.4 : -0.28;
      p.head.rotation.x = up ? -0.55 : -0.36;
      p.head.rotation.y = 0.2 * Math.sin(i * 2.6 + 0.8);
      p.lie();
      for (const n of [0, 1]) p.reach(n, 0.02, -0.08, 0.06);
    },
  },
};
/** A mão vai de uma dobra só à do punho, em que cada dedo tem a dele. */
const clench = (from: number, to: readonly [number, number, number, number], k: number) =>
  to.map((v) => mix(from, v, k)) as [number, number, number, number];
/** Anda por uma linha no chão: o passo sai da distância, então o pé não desliza. */
function tread(p: Person, line: T.CatmullRomCurve3, meters: number) {
  const u = clamp(meters / line.getLength()),
    to = line.getTangentAt(u);
  line.getPointAt(u, p.root.position);
  p.root.rotation.y = Math.atan2(to.x, to.z);
  p.walk(meters * STEP);
}
const trail = (...pts: [x: number, z: number][]) =>
  new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z)));
/** Balanço de quem anda, visto pelos próprios olhos: mais baixo a cada pisada. */
const gait = (meters: number, size: number) =>
  size * Math.abs(Math.sin((meters / STRIDE) * Math.PI));

function eye(c: T.PerspectiveCamera, at: Vec, yaw = 0, pitch = 0, roll = 0) {
  c.position.set(...at);
  c.rotation.set(pitch, yaw, roll);
}
function light(
  l: T.PointLight | T.SpotLight,
  color: number,
  power: number,
  at: Vec,
  aim?: Vec,
) {
  l.color.setHex(color);
  l.intensity = power;
  l.position.set(...at);
  if (aim && l instanceof T.SpotLight) l.target.position.set(...aim);
}
/** A luz sai um palmo à frente da lente, para a mão não fazer sombra nela. */
const ahead = new T.Vector3(0, 0, 0.12);
const gaze = new T.Vector3();
/** Ponto do mundo visto da câmera, para levar a mão até um objeto. */
const local = new T.Vector3();
function seen(c: T.PerspectiveCamera, at: Vec): Vec {
  c.updateMatrixWorld();
  return c.worldToLocal(local.set(...at)).toArray();
}
const blend = (a: Vec, b: Vec, k: number): Vec => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
];
/** Respiração de quem segura a câmera. */
const breath = (t: number, calm: boolean, k = 1) =>
  calm ? 0 : Math.sin(t * 2.1) * 0.007 * k + Math.sin(t * 5.3) * 0.0016 * k;
/** Corte seco: preto curto em volta do instante. */
const cutAt = (t: number, at: number, w = 0.13) =>
  clamp(1.6 - Math.abs(t - at) / w);
const flicker = (t: number, calm: boolean) =>
  calm ? 1 : Math.sin(t * 43) * Math.sin(t * 17.3) > -0.55 ? 1 : 0.35;

/** Tranco de um golpe: bate de uma vez e morre tremendo. */
const thud = (t: number, at: number, calm: boolean, time = 0.16) =>
  t < at || calm
    ? 0
    : Math.exp(-(t - at) / time) * Math.cos((t - at) * 46) * ease(t, at - 1e-3, at + 0.018);
/** Um risco que corre de uma vez a cada golpe e depois ainda anda, aos estalos. */
const crawl = (t: number, steps: [at: number, to: number][]) => {
  let r = 0;
  steps.forEach(([at, to], i) => {
    if (t <= at) return;
    const since = Math.min(t, steps[i + 1]?.[0] ?? Infinity) - at;
    r += (to - r) * ease(t, at, at + 0.07) + 0.012 * Math.floor(Math.min(since, 2.4) / 0.4);
  });
  return r;
};
/**
 * Murros no vidro, pelos olhos de quem bate. O movimento é de captura (strikes.ts):
 * aqui ele só ganha força e é levado até o ponto em que a mão encosta.
 */
const still = new T.Quaternion();
const blow = {
  wrist: new T.Vector3(),
  arm: new T.Vector3(),
  side: new T.Vector3(),
  back: new T.Vector3(),
  turn: new T.Quaternion(),
  frame: new T.Matrix4(),
};
function pound(
  h: ReturnType<Kit["arm"]>,
  i: number,
  row: number[],
  /** Onde a mão encosta, visto da câmera. */
  at: Vec,
  force: number,
  drop: number,
) {
  const o = i * 6,
    { wrist, arm, side, back, turn, frame } = blow,
    // Recuo da mão em relação à parede, maior do que na gravação.
    away = Math.max(0, 0.392 - row[o + 2]) * 1.9 * force,
    lag = clamp(away / 0.14);
  // Da gravação (+X à esquerda, +Z à frente) para a câmera.
  arm
    .set(-(row[o] - row[o + 3]), row[o + 1] - row[o + 4], -(row[o + 2] - row[o + 5]))
    .normalize();
  side.set(0, -0.3, -1).addScaledVector(arm, -side.dot(arm)).normalize();
  // O punho arma para trás e chega estalando, com o lado do mindinho na frente.
  const snap = mix(0.24, -0.34, lag),
    s = i ? 1 : -1;
  back.copy(arm).multiplyScalar(-Math.cos(snap)).addScaledVector(side, -Math.sin(snap));
  side.addScaledVector(back, -side.dot(back)).normalize().multiplyScalar(s);
  turn.setFromRotationMatrix(
    frame.makeBasis(side, new T.Vector3().crossVectors(back, side), back),
  );
  wrist
    .set(s * 0.044, -0.022, -0.056)
    .applyQuaternion(turn)
    .negate();
  const mean = i ? [-0.2, 0.065] : [0.12, 0.1];
  h.root.position.set(
    at[0] + wrist.x - (row[o] - mean[0]) * 1.2,
    at[1] + wrist.y + (row[o + 1] - mean[1]) * 1.5 - drop,
    at[2] + wrist.z + away,
  );
  h.root.quaternion.copy(turn);
  // O antebraço aponta para o cotovelo gravado; a mão é que dobra.
  h.fore.quaternion.setFromUnitVectors(
    back.set(0, 0, 1),
    arm.negate().applyQuaternion(turn.invert()),
  );
}

/** Fio espiral de telefone entre dois pontos do mundo, com a barriga do peso. */
function coil(k: Kit, m: T.Material) {
  const turns = 26,
    segs = turns * 7,
    ribs = 4,
    geo = new T.BufferGeometry(),
    count = (segs + 1) * (ribs + 1),
    pos = new T.BufferAttribute(new Float32Array(count * 3), 3),
    nor = new T.BufferAttribute(new Float32Array(count * 3), 3),
    index: number[] = [];
  for (let j = 0; j < segs; j++)
    for (let i = 0; i < ribs; i++) {
      const a = j * (ribs + 1) + i,
        b = a + ribs + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  geo.setAttribute("position", pos);
  geo.setAttribute("normal", nor);
  geo.setIndex(index);
  const mesh = k.put(geo, m);
  mesh.frustumCulled = false;
  const way = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    out = new T.Vector3(),
    spot = new T.Vector3();
  return (a: T.Vector3, b: T.Vector3, sag: number) => {
    way.subVectors(b, a).normalize();
    side.set(0, 1, 0).cross(way);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(way, side);
    for (let j = 0; j <= segs; j++) {
      const u = j / segs,
        w = u * turns * Math.PI * 2,
        // As pontas saem retas do aparelho e do fone.
        r = 0.0075 * Math.min(1, u * 14, (1 - u) * 14);
      out
        .copy(side)
        .multiplyScalar(Math.cos(w))
        .addScaledVector(up, Math.sin(w));
      spot.lerpVectors(a, b, u).addScaledVector(out, r);
      spot.y -= sag * 4 * u * (1 - u);
      for (let i = 0; i <= ribs; i++) {
        const v = (i / ribs) * Math.PI * 2,
          x = Math.cos(v),
          y = Math.sin(v),
          n = j * (ribs + 1) + i;
        nor.setXYZ(
          n,
          out.x * x + way.x * y,
          out.y * x + way.y * y,
          out.z * x + way.z * y,
        );
        pos.setXYZ(
          n,
          spot.x + nor.getX(n) * 0.0024,
          spot.y + nor.getY(n) * 0.0024,
          spot.z + nor.getZ(n) * 0.0024,
        );
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  };
}
/** Sala retangular; `z` vai de `front` (positivo, atrás da câmera) a `back`. */
function room(
  k: Kit,
  w: number,
  h: number,
  front: number,
  back: number,
  skin: {
    wall?: string;
    floor?: string;
    seed?: number;
    /** Trecho da parede direita sem parede, do fundo para a frente. */
    gap?: [number, number];
  } = {},
) {
  const seed = skin.seed ?? 3,
    depth = front - back,
    mid = (front + back) / 2;
  const plane = (tex: T.Texture, a: number, b: number, at: Vec, turn: Vec) => {
    const geo = new T.PlaneGeometry(a, b, 1, 1),
      uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * a) / 2.6, (uv.getY(i) * b) / 2.6);
    return k.put(geo, k.mat(0xffffff, tex), at, undefined, turn);
  };
  const wall = k.metal(skin.wall ?? "#3a464b", seed),
    floor = k.floor(skin.floor, seed + 1);
  plane(floor, w, depth, [0, 0, mid], [-Math.PI / 2, 0, 0]);
  plane(wall, w, depth, [0, h, mid], [Math.PI / 2, 0, 0]);
  plane(wall, depth, h, [-w / 2, h / 2, mid], [0, Math.PI / 2, 0]);
  const [g0, g1] = skin.gap ?? [back, back];
  for (const [a, b] of [
    [back, g0],
    [g1, front],
  ])
    if (b - a > 0.01)
      plane(wall, b - a, h, [w / 2, h / 2, (a + b) / 2], [0, -Math.PI / 2, 0]);
  plane(wall, w, h, [0, h / 2, front], [0, Math.PI, 0]);
  plane(wall, w, h, [0, h / 2, back], [0, 0, 0]);
  return { wall, floor, plane };
}
/**
 * A chave-mestra do Coração, em miniatura da que o Arconte carrega: argola em
 * trevo com uma brasa no meio, haste e palhetão dos dois lados. Origem no meio
 * da argola; a haste desce em -Y.
 */
function masterKey(k: Kit) {
  const g = k.group(),
    brass = k.mat(0xc08a34, null, 0x2a1a04),
    iron = k.mat(0x6e6a62, null, 0x0c0a08),
    ember = k.glow(0xffa23a);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    k.put(
      new T.TorusGeometry(0.0185, 0.0046, 8, 22),
      brass,
      [Math.cos(a) * 0.0205, Math.sin(a) * 0.0205, 0],
      undefined,
      undefined,
      g,
    );
  }
  k.put(k.ball, ember, [0, 0, 0], [0.0095, 0.0095, 0.0095], undefined, g);
  k.rod(iron, [0, -0.118, 0], 0.0062, 0.185, undefined, g);
  for (const y of [-0.034, -0.042, -0.152]) k.rod(brass, [0, y, 0], 0.0095, 0.005, undefined, g);
  k.rod(brass, [0, -0.213, 0], 0.0085, 0.012, undefined, g);
  for (const [x, y, w, h] of [
    [0.022, -0.196, 0.034, 0.018],
    [0.036, -0.196, 0.008, 0.032],
    [0.019, -0.169, 0.028, 0.012],
    [-0.015, -0.195, 0.022, 0.022],
    [-0.012, -0.169, 0.016, 0.01],
  ])
    k.box(iron, [x, y, 0], [w, h, 0.0085], undefined, g);
  bake(g);
  for (const o of g.children) o.castShadow = false;
  return { g, ember };
}
/** Faíscas: pontos que saem de `at` e caem. */
function sparks(k: Kit, n: number, seed = 3) {
  const r = dice(seed),
    pos = new Float32Array(n * 3),
    geo = new T.BufferGeometry(),
    seeds = Array.from({ length: n }, () => [
      (r() - 0.35) * 2.6,
      r() * 2.4 - 0.2,
      r() * 2.2,
      r(),
    ]);
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  const ember = k.paint(32, 32, (p) => {
      const g = p.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.3, "rgba(255,240,205,0.9)");
      g.addColorStop(1, "rgba(255,170,70,0)");
      p.fillStyle = g;
      p.fillRect(0, 0, 32, 32);
    }),
    mat = k.own(
      new T.PointsMaterial({
        color: 0xffd58a,
        map: ember,
        size: 0.024,
        transparent: true,
        depthWrite: false,
      }),
    ),
    points = new T.Points(geo, mat);
  points.frustumCulled = false;
  k.root.add(points);
  return (at: Vec, age: number, power: number) => {
    points.visible = age >= 0 && age < 0.9 && power > 0;
    if (!points.visible) return;
    seeds.forEach(([x, y, z, d], i) => {
      const s = age * (0.6 + d);
      pos[i * 3] = at[0] + x * s * power;
      pos[i * 3 + 1] = Math.max(0.02, at[1] + y * s * power - 3.4 * age * age);
      pos[i * 3 + 2] = at[2] + z * s * power;
    });
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 1 - age / 0.9;
  };
}
const wave = (
  p: CanvasRenderingContext2D,
  w: number,
  y: number,
  a: number,
  shift: number,
) => {
  p.beginPath();
  for (let x = 0; x <= w; x += 2) {
    const u = ((((x / w) * 2 + shift) % 1) + 1) % 1,
      s =
        u > 0.42 && u < 0.58
          ? Math.sin((u - 0.42) * 39.3) * (u < 0.5 ? 1 : -0.7)
          : 0;
    p.lineTo(x, y - s * a);
  }
  p.stroke();
};

// ------------------------------------------------------- 01 · A assinatura
function signature({
  kit: k,
  camera: c,
  ambient,
  key,
  fill,
  rim,
}: Stage): Play {
  const { wall } = room(k, 5, 3, 1.6, -5, {
    wall: "#46565a",
    floor: "#333c3e",
  });
  const steel = k.mat(0x59656a),
    dark = k.mat(0x15191b),
    wallMat = k.mat(0xffffff, wall),
    leather = k.mat(0x232b2d);
  // Parede com o vidro da sala de controle.
  const Z = -1.95;
  for (const [x, y, w, h] of [
    [0, 0.5, 5, 1.0],
    [0, 2.7, 5, 0.7],
    [-1.95, 1.7, 1.2, 1.4],
    [1.95, 1.7, 1.2, 1.4],
  ])
    k.box(wallMat, [x, y, Z], [w, h, 0.16]);
  for (const [x, y, w, h] of [
    [0, 1.0, 2.8, 0.07],
    [0, 2.36, 2.8, 0.07],
    [-1.36, 1.68, 0.07, 1.4],
    [1.36, 1.68, 0.07, 1.4],
  ])
    k.box(steel, [x, y, Z + 0.06], [w, h, 0.14]);
  k.box(k.glass(0xa8dbe0, 0.07, true), [0, 1.68, Z], [2.7, 1.34, 0.01]);
  const shine = k.glass(0xd6f6ff, 0.05, true);
  for (const [x, w] of [
    [-0.75, 0.22],
    [-0.42, 0.07],
    [0.95, 0.13],
  ])
    k.box(shine, [x, 1.68, Z + 0.02], [w, 1.6, 0.004], [0, 0, -0.42]);
  // Sala de controle.
  const vital = k.screen(256, 160),
    snow = k.screen(256, 160);
  for (const [i, x] of [-0.95, 0.98].entries()) {
    k.box(dark, [x, 1.72, -4.3], [0.92, 0.64, 0.34]);
    k.box(i ? snow.mat : vital.mat, [x, 1.72, -4.12], [0.8, 0.52, 0.01]);
  }
  k.box(dark, [0, 0.95, -2.75], [2.6, 0.12, 0.5]);
  const button = k.glow(0xff3524);
  k.rod(button, [-0.27, 1.05, -2.62], 0.045, 0.06);
  const maya = k.person({ who: "maya" }, [0, 0, -3.15]);
  // Mesa com o telefone, na frente da cadeira.
  k.box(steel, [0, 0.76, -1.45], [2.3, 0.06, 0.62]);
  k.box(dark, [0, 0.38, -1.6], [2.2, 0.7, 0.3]);
  const DESK: Vec = [0.02, 0.79, -1.24],
    phone = k.group(undefined, DESK),
    plastic = k.mat(0x2b3235);
  k.box(dark, [0, 0.035, 0], [0.25, 0.07, 0.2], [0.16, 0, 0], phone);
  // Berço: o cabo do fone deita nele e as duas pontas ficam para fora.
  for (const x of [-0.052, 0.052])
    k.box(dark, [x, 0.086, -0.065], [0.022, 0.044, 0.05], undefined, phone);
  k.box(dark, [0, 0.115, -0.118], [0.05, 0.09, 0.02], undefined, phone);
  const cap = k.mat(0x8d938f);
  for (let i = 0; i < 12; i++)
    k.box(
      cap,
      [
        -0.045 + (i % 3) * 0.045,
        0.082 - Math.floor(i / 3) * 0.006,
        -0.02 + Math.floor(i / 3) * 0.034,
      ],
      [0.032, 0.014, 0.024],
      [0.16, 0, 0],
      phone,
    );
  const lcd = k.screen(256, 64);
  k.box(dark, [0, 0.17, -0.12], [0.3, 0.1, 0.04], [-0.3, 0, 0], phone);
  k.box(lcd.mat, [0, 0.173, -0.098], [0.27, 0.07, 0.004], [-0.3, 0, 0], phone);
  // Fone, no gancho e depois na mão.
  const handset = k.group();
  k.rod(
    plastic,
    [0, 0, 0],
    FIST.thick.radius,
    0.2,
    [0, 0, Math.PI / 2],
    handset,
  );
  for (const x of [-0.1, 0.1]) {
    k.rod(plastic, [x, -0.016, 0], 0.029, 0.034, undefined, handset);
    k.rod(dark, [x, -0.034, 0], 0.023, 0.003, undefined, handset);
  }
  const cord = coil(k, k.mat(0x1d2325)),
    plugA = new T.Vector3(DESK[0] + 0.125, DESK[1] + 0.045, DESK[2] - 0.05),
    plugB = new T.Vector3(),
    // Inclinação do braço no gancho: cotovelo baixo, longe dos olhos.
    REACH = [0.52, 0.36],
    // Como o fone fica na mão que o pegou: igual a quando estava no gancho.
    clasp = new T.Quaternion()
      .setFromEuler(new T.Euler(REACH[0], REACH[1], -0.06, "YXZ"))
      .invert()
      .multiply(
        new T.Quaternion().setFromEuler(new T.Euler(-0.52, 0, 0)).invert(),
      );
  // Braço cirúrgico pendurado, que desce no fim.
  const claw = k.group(undefined, [0, 2.7, -0.42]);
  k.rod(steel, [0, 0.4, 0], 0.05, 1.4, undefined, claw);
  k.put(k.ball, steel, [0, -0.32, 0], [0.12, 0.1, 0.12], undefined, claw);
  const ring = k.glow(0xdffcff);
  k.put(
    new T.TorusGeometry(0.15, 0.014, 8, 40).rotateX(Math.PI / 2),
    ring,
    [0, -0.4, 0],
    undefined,
    undefined,
    claw,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.pipe(
      steel,
      [
        [Math.cos(a) * 0.1, -0.34, Math.sin(a) * 0.1],
        [Math.cos(a) * 0.17, -0.48, Math.sin(a) * 0.17],
        [Math.cos(a) * 0.03, -0.66, Math.sin(a) * 0.03],
      ],
      0.0085,
      claw,
      6,
    );
  }
  k.put(
    new T.ConeGeometry(0.008, 0.24, 8).rotateX(Math.PI),
    k.mat(0xcfd8da),
    [0, -0.62, 0],
    undefined,
    undefined,
    claw,
  );
  bake(claw);
  // Cadeira: braços com correias; a esquerda dela fica presa.
  const strap = k.mat(0x3a2f22);
  for (const x of [-0.36, 0.36]) {
    k.box(leather, [x, 0.86, -0.4], [0.13, 0.07, 0.72]);
    k.box(steel, [x, 0.8, -0.4], [0.05, 0.08, 0.76]);
  }
  const left = k.arm({ who: "first" });
  left.curl(0.35);
  left.place([-0.36, 0.93, -0.62], 0, 0.05, 0);
  k.put(
    new T.TorusGeometry(0.047, 0.012, 6, 24),
    strap,
    [-0.36, 0.915, -0.52],
    [1, 0.8, 1.9],
  );
  const right = k.arm({ who: "first", right: true });
  c.add(right.root);
  c.add(handset);
  const digits = CALL.digits,
    keys = CALL.at,
    /** Topo da tecla de cada algarismo discado, no mundo. */
    tops = [...digits].map((d): Vec => {
      const [col, row] = phoneKey(+d);
      return [
        DESK[0] - 0.045 + col * 0.045,
        DESK[1] + 0.091 - row * 0.006,
        DESK[2] - 0.02 + row * 0.034,
      ];
    }),
    HOOK: Vec = [DESK[0], DESK[1] + 0.117, DESK[2] - 0.065];
  return (t, calm) => {
    // Olha o braço mecânico, desce para o telefone, sobe para o vidro.
    const down = ease(t, 2.9, 4.6),
      up = ease(t, 10.6, 11.6),
      back = ease(t, 13.9, 15.4);
    const y = 1.33 + breath(t, calm);
    eye(
      c,
      [0, y, -0.02 - 0.3 * down * (1 - 0.75 * up) * (1 - back)],
      0.07 * Math.sin(t * 0.7) * (1 - down) - 0.05 * up * (1 - back),
      mix(mix(0.86, -0.52, down), 0.1, up) + 0.62 * back,
      calm ? 0 : 0.03 * Math.sin(t * 0.9),
    );
    claw.position.y =
      2.75 - 0.12 * ease(t, 0.5, 2.6) - 0.52 * ease(t, 14.4, 16.9) ** 1.4;
    claw.rotation.y = t * 0.35 + ease(t, 14, 16) * 3;
    // Disca, tira o fone do gancho e leva ao ouvido.
    const dial = ease(t, 5.6, 6.8),
      press = Math.max(0, ...keys.map((at) => 1 - Math.abs(t - at) / 0.09)),
      grab = ease(t, 8.95, 9.45),
      close = ease(t, 9.4, 9.62),
      ear = ease(t, CALL.lift + 0.1, 10.9),
      drop = ease(t, 13.1, 13.8),
      n = keys.filter((at) => t >= at).length;
    // Indicador esticado para discar; a mão se abre e fecha em volta do fone.
    right.curl(
      clench(mix(0.75, 0.3, grab), FIST.thick.curl, close),
      mix(mix(0.05, 0.3, grab), FIST.thick.curl[0], close),
      mix(mix(0.6, 0.2, grab), FIST.along, close),
    );
    if (grab === 0) {
      // A ponta do dedo vai de tecla em tecla e afunda no instante do bipe.
      const next = keys.findIndex((at) => t < at + 0.07),
        i = next < 0 ? keys.length - 1 : next,
        go = i ? ease(t, keys[i - 1] + 0.07, keys[i] - 0.05) : 1,
        [x, y, z] = blend(tops[Math.max(0, i - 1)], tops[i], go),
        over = 0.03 * (1 - ease(press, 0, 1));
      right.touch(
        [right.point],
        blend([0.42, -0.62, -0.6], seen(c, [x, y + over, z]), dial),
        mix(0.1, 0.4, dial),
        0.24,
        -0.1,
      );
    } else {
      const key = tops[tops.length - 1],
        at = blend(
          blend(
            seen(c, [key[0] + 0.03, key[1] + 0.03, key[2] + 0.075]),
            seen(c, [HOOK[0], HOOK[1] + 0.05 * (1 - close), HOOK[2]]),
            grab,
          ),
          // No ouvido: ponta de cima perto da orelha, a de baixo na boca.
          [0.17, -0.1, -0.31],
          ear,
        );
      right.touch(
        [right.grip],
        [at[0], at[1] - 0.75 * drop, at[2]],
        mix(mix(0.4, REACH[0], grab), 0.5, ear),
        mix(mix(0.23, REACH[1], grab), 0.18, ear),
        mix(-0.08, -1.68, ear),
      );
    }
    // O fone acompanha a mão; antes disso fica no gancho, preso à mesa.
    c.updateMatrixWorld();
    if (t >= CALL.lift) {
      right.root.updateMatrixWorld(true);
      right.grip.getWorldPosition(handset.position);
      c.worldToLocal(handset.position);
      handset.quaternion.copy(right.root.quaternion).multiply(clasp);
    } else {
      handset.position.set(...HOOK);
      handset.quaternion.identity();
      handset.scale.setScalar(1);
      handset.updateMatrix();
      handset.applyMatrix4(c.matrixWorld.clone().invert());
    }
    handset.scale.setScalar(1);
    handset.updateMatrixWorld(true);
    // O fio sai da lateral do aparelho e entra na ponta de baixo do fone.
    handset.localToWorld(plugB.set(0.128, -0.012, 0));
    cord(plugA, plugB, mix(0.012, 0.09, ear));
    // Maya aperta o botão e os números somem um a um.
    const push = ease(t, 11.6, 12.5),
      gone = Math.floor(clamp((t - CALL.cut) / 1.5) * 8);
    maya.reach(0, 0.55 + 0.62 * push, 0.16, 0.9 - 0.72 * push);
    maya.reach(1, 0.04, 0.07, 0.12);
    maya.head.rotation.x = 0.16 * push - 0.1 * ease(t, 13, 14);
    maya.head.rotation.y = calm ? 0 : 0.03 * Math.sin(t * 0.6);
    const text = digits
        .slice(0, Math.max(0, n - gone))
        .split("")
        .join(" ");
    lcd.draw(text + (t > 12.9), (p) => {
      p.fillStyle = t > 12.9 ? "#ff5a42" : "#6dffb0";
      p.font = "bold 34px monospace";
      p.textAlign = "center";
      p.fillText(text || (t > 14 ? "— — —" : ""), 128, 46);
    });
    vital.draw(String(Math.floor(t * 12)), (p, w, h) => {
      p.strokeStyle = "#7dffd6";
      p.lineWidth = 3;
      wave(p, w, h / 2, 46, -t * 0.7);
    });
    snow.draw(String(Math.floor(t * 9)), (p, w, h) => {
      const r = dice(Math.floor(t * 9) + 3);
      for (let i = 0; i < 260; i++) {
        p.fillStyle = `rgba(170,210,205,${r() * 0.5})`;
        p.fillRect(r() * w, r() * h, 9 * r(), 2);
      }
    });
    const off = ease(t, 13, 13.3),
      f = flicker(t, calm);
    ambient.intensity = 0.55 - 0.42 * off;
    light(key, 0xd9f6f4, (26 - 22 * off) * f, [0.5, 2.85, 0.1], [0, 0.8, -1.2]);
    light(
      fill,
      off > 0.5 ? 0xff3a22 : 0xcfeeea,
      7 - 2.4 * off,
      [0.4, 1.95, -2.35],
    );
    light(rim, 0xdffcff, 0.5 + 1.6 * ease(t, 14.4, 16), [
      claw.position.x,
      claw.position.y - 0.62,
      claw.position.z + 0.1,
    ]);
    return { black: Math.max(1 - ease(t, 0, 0.9), ease(t, 16.95, 17.15)) };
  };
}

// ----------------------------------------------------- 02 · Atrás do vidro
function tank(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 4.6, 3.2, 1.4, -11, { wall: "#2c3a3d", floor: "#20292b", seed: 6 });
  const steel = k.mat(0x3b464a),
    dark = k.mat(0x12171a),
    lamp = k.glow(
      0xffffff,
      k.paint(128, 128, (p) => {
        const g = p.createRadialGradient(64, 64, 6, 64, 64, 64);
        g.addColorStop(0, "#f2fffb");
        g.addColorStop(0.45, "#9fd6ca");
        g.addColorStop(1, "#1d3f3c");
        p.fillStyle = g;
        p.fillRect(0, 0, 128, 128);
      }),
    ),
    water = k.glass(0x4fd0c4, 0.085);
  const tube = (x: number, z: number) => {
    k.rod(steel, [x, 0.14, z], 0.55, 0.28);
    k.rod(steel, [x, 2.62, z], 0.55, 0.36);
    k.put(k.round, water, [x, 1.36, z], [0.48, 2.2, 0.48]);
    // Lâmpada na tampa: é ela que mostra quem está dentro.
    k.rod(lamp, [x, 2.435, z], 0.42, 0.02);
    k.pipe(
      dark,
      [
        [x, 2.7, z],
        [x * 1.05, 3, z + 0.1],
        [x * 1.2, 3.15, z + 0.5],
      ],
      0.07,
    );
  };
  // Vizinhos: gente de camisola e respirador, boiando faz meses.
  const others: Person[] = [];
  for (const [i, [x, z]] of [
    [-1.55, -1.5],
    [1.55, -1.9],
    [-1.55, -3.7],
    [1.55, -4.1],
    [-1.55, -5.9],
    [1.55, -6.3],
  ].entries()) {
    tube(x, z);
    const man = i % 4 === 0 || i === 3,
      p = k.person(
        {
          who: man ? "tankman" : "tankwoman",
          murky: true,
          pallor: [0xffffff, 0xffffff, 0xe6ccb4, 0xf2dcc8, 0xc9a68c, 0xffffff][i],
        },
        [x, 0.27, z],
        x < 0 ? 0.62 : -0.62,
      );
    // A lanterna que faz sombra fica entre mim e eles: a deles não cai em nada.
    p.root.traverse((o) => (o.castShadow = false));
    // A mangueira sai da máscara e sobe até a tampa do tanque.
    const s = i % 2 ? -1 : 1;
    k.pipe(
      dark,
      [
        [0, -0.095, 0.139],
        [s * 0.03, -0.165, 0.19],
        [s * 0.15, -0.16, 0.21],
        [s * 0.25, 0.03, 0.12],
        [s * 0.23, 0.35, 0.03],
        [s * 0.14, 0.66, 0],
      ],
      0.0105,
      p.head,
      7,
    );
    others.push(p);
  }
  // Porta aberta no fundo: é por ela que se entra e se sai desta sala.
  for (const x of [-0.95, 0.95]) k.box(steel, [x, 1.2, -10.9], [0.16, 2.4, 0.2]);
  k.box(steel, [0, 2.46, -10.9], [2.06, 0.16, 0.2]);
  k.box(k.mat(0x020303), [0, 1.2, -10.97], [1.76, 2.4, 0.03]);
  // O meu próprio tanque: aro, vidro e rachaduras.
  for (const y of [0.55, 2.35])
    k.put(new T.TorusGeometry(0.72, 0.05, 10, 48).rotateX(Math.PI / 2), steel, [
      0,
      y,
      0,
    ]);
  for (const a of [-1.15, 1.15])
    k.rod(steel, [Math.sin(a) * 0.72, 1.45, -Math.cos(a) * 0.72], 0.035, 1.9);
  k.put(
    new T.CylinderGeometry(
      0.7,
      0.7,
      1.9,
      48,
      1,
      true,
      Math.PI * 0.6,
      Math.PI * 0.8,
    ),
    k.glass(0x7fe0d4, 0.1),
    [0, 1.45, 0],
  );
  // Cada punho bate sempre no mesmo lugar, e é dali que o vidro abre.
  const WALL = 0.688,
    onGlass = (x: number, y: number): Vec => [x, y, -Math.sqrt(WALL * WALL - x * x)],
    MARK = [onGlass(-0.15, 1.43), onGlass(0.18, 1.45)],
    cracks = MARK.map((at, i) =>
      fracture(k, at, { size: [0.74, 0.66][i], seed: 4 + i * 3, round: WALL }),
    );
  // Bolhas subindo rente ao rosto.
  const r = dice(21),
    mine = 70,
    n = mine + 60,
    /** Ar que cada murro solta do vidro. */
    puffs = Array.from({ length: 70 }, (_, i) => ({
      hit: i % 5,
      to: [(r() - 0.5) * 0.3, (r() - 0.35) * 0.22, 0.02 + r() * 0.12] as Vec,
      big: 0.4 + r() * r(),
      last: 0.5 + r() * 0.9,
    })),
    seeds = Array.from({ length: n }, (_, i) => {
      const spot = others[i % 4].root.position,
        a = r() * 6.3,
        q = 0.2 + r() * 0.22;
      return i < mine
        ? [(r() - 0.5) * 1.1, r() * 2, -0.12 - r() * 0.5, 0.2 + r() * 0.5]
        : [spot.x + Math.cos(a) * q, r() * 2, spot.z + Math.sin(a) * q, 0.25 + r() * 0.4];
    }),
    film = k.paint(64, 64, (p) => {
      // Película fina: borda clara, miolo vazio e o brilho da luz de cima.
      const g = p.createRadialGradient(32, 32, 0, 32, 32, 31);
      g.addColorStop(0, "rgba(255,255,255,0.02)");
      g.addColorStop(0.72, "rgba(255,255,255,0.07)");
      g.addColorStop(0.93, "rgba(255,255,255,0.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      p.fillStyle = g;
      p.fillRect(0, 0, 64, 64);
      p.fillStyle = "rgba(255,255,255,0.9)";
      p.beginPath();
      p.ellipse(22, 20, 6, 3.4, -0.7, 0, 7);
      p.fill();
    }),
    bubbles = new T.InstancedMesh(
      new T.PlaneGeometry(2, 2),
      k.own(
        new T.MeshBasicMaterial({
          map: film,
          color: 0x9fd8cf,
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
        }),
      ),
      n + puffs.length,
    ),
    place = new T.Matrix4(),
    spot = new T.Vector3(),
    size = new T.Vector3();
  bubbles.frustumCulled = false;
  k.root.add(bubbles);
  const hands = [false, true].map((right) => {
    const h = k.arm({ who: "first", right, shade: 0.85 });
    c.add(h.root);
    return h;
  });
  // Quem passa sem olhar, e quem para. Vão pelo corredor, entre os tanques: ou
  // vêm da porta e passam ao lado do meu, ou saem dali e somem na porta.
  const walkers = [
    { who: "maya", from: 7.5, line: trail([-0.42, -10.6], [-0.42, -4], [-0.5, -2.2], [-1, -0.75], [-1.75, 0.9]) },
    { who: "guard", from: 9, line: trail([1.75, 0.9], [1, -0.85], [0.5, -2.4], [0.42, -4.4], [0.42, -10.6]) },
    { who: "maya", from: 10.6, line: trail([-1.75, 0.9], [-1, -0.75], [-0.5, -2.2], [-0.42, -4], [-0.42, -10.6]) },
  ].map(({ who, ...way }) => ({
    ...way,
    body: k.person({ who: who as "maya" | "guard" }, [0, 0, -3]),
  }));
  const kai = k.person({ who: "kai" }, [0, 0, -5]),
    path = trail([0, -4.9], [0, -1.2]);
  const flare = torch(k, kai, 1, 2.6),
    held = new T.Vector3();
  const hits = [8, 8.7, 9.4, 10.4, 11.6],
    strong = [1, 1, 0.9, 0.62, 0.36],
    /** Relógio da cena para o da gravação: cada murro cai no seu instante. */
    beatAt = [[7.2, 8.1], [7.73, 8.25], [8, 8.52], [8.12, 8.64], [8.43, 8.71], [8.7, 8.98], [8.85, 9.13], [9.13, 9.16], [9.4, 9.43], [9.55, 9.56], [10.13, 9.59], [10.4, 9.86], [10.6, 9.92], [11.25, 9.95], [11.6, 10.22], [11.8, 10.25]] as const,
    was = new T.Vector3(),
    wasTurn = new T.Quaternion(),
    TOUCH: Vec = [-0.17, 1.5, -0.68],
    contact = new T.Vector3(TOUCH[0], TOUCH[1], -0.725);
  return (t, calm) => {
    const near = ease(t, 0.6, 2.2) - ease(t, 4.2, 5.2),
      far = ease(t, 4.4, 5.4) - ease(t, 6.6, 7.4),
      jolt = hits.reduce((sum, at, i) => sum + strong[i] * thud(t, at, calm), 0),
      // Encosta no vidro para bater e só depois cansa e recua.
      lean = ease(t, 6.9, 7.8) - ease(t, 12, 13.2);
    const meet = ease(t, 16.1, 16.7);
    eye(
      c,
      [
        breath(t * 0.6, calm, 2),
        1.5 + breath(t, calm, 2),
        0.02 - 0.2 * lean - 0.022 * jolt - 0.06 * meet,
      ],
      0.72 * near - 0.62 * far,
      -0.03 - 0.016 * jolt,
      calm ? 0 : 0.045 * Math.sin(t * 0.8) + 0.02 * jolt,
    );
    others.forEach((p, i) => {
      // Peito sobe em falso; as mãos tateiam o vidro e as pernas pendem.
      const gasp = Math.max(0, Math.sin(t * 1.5 + i * 1.9));
      p.breathe(1 + 0.03 * gasp, 1 + 0.015 * gasp, 1 + 0.09 * gasp);
      p.head.rotation.x = 0.16 - 0.2 * gasp;
      p.head.rotation.z = 0.07 * Math.sin(t * 0.7 + i);
      p.legs.forEach(({ thigh, shin, foot }, n) => {
        const kick = Math.sin(t * 0.8 + i * 1.7 + n * 2.4);
        thigh.rotation.x = -0.2 - 0.12 * n + 0.07 * kick;
        shin.rotation.x = 0.42 + 0.14 * n - 0.1 * kick;
        foot.rotation.x = 0.62;
      });
      // Uns apoiam as mãos no vidro, outros boiam largados.
      if (i % 3 === 0) {
        // Mãos na própria garganta.
        p.reach(0, 0.9, 0.1, 1.95, 0.62);
        p.reach(1, 0.82 + 0.05 * gasp, 0.1, 2.0, 0.62);
      } else if (i % 3 === 2) {
        p.reach(0, 0.35 + 0.1 * Math.sin(t * 0.8), 0.35, 0.5);
        p.reach(1, 0.2 + 0.1 * Math.sin(t * 0.9), 0.3, 0.7);
        p.torso.rotation.x = 0.12;
      } else {
        p.reach(0, 1.15 + 0.1 * Math.sin(t + i), 0.16, 0.75);
        p.reach(1, 0.95 + 0.1 * Math.sin(t * 1.2 + i), 0.2, 1.05);
      }
      p.root.position.y = 0.36 + 0.03 * Math.sin(t * 0.9 + i * 2);
    });
    seeds.forEach(([x, y, z, v], i) => {
      const yy = 0.4 + ((y + t * v) % 2);
      // Achata e estica enquanto sobe, sempre de frente para quem olha.
      const r = (0.003 + 0.0016 * ((i * 7) % 5)) * (i < mine ? 1 : 1.7),
        wobble = calm ? 0 : 0.12 * Math.sin(t * 7 + i * 2.3);
      place.compose(
        spot.set(x + Math.sin(t * 2 + i) * 0.012, yy, z),
        c.quaternion,
        size.set(r * (1 + wobble), r * (1 - wobble), r),
      );
      bubbles.setMatrixAt(i, place);
    });
    puffs.forEach(({ hit, to, big, last }, i) => {
      const age = t - hits[hit],
        live = age > 0 && age < last,
        out = 1 - Math.exp(-age * 7),
        at = MARK[hit % 2],
        r = live ? 0.0062 * big * strong[hit] * Math.min(1, (last - age) * 6) : 0;
      place.compose(
        spot.set(at[0] + to[0] * out, at[1] + to[1] * out + 0.22 * age * age + 0.05 * age, at[2] + 0.015 + to[2] * out),
        c.quaternion,
        size.set(r, r, r),
      );
      bubbles.setMatrixAt(n + i, place);
    });
    bubbles.instanceMatrix.needsUpdate = true;
    // Os murros são os de alguém de verdade numa parede (strikes.ts). Depois a força
    // acaba: as mãos abrem e escorrem pelo vidro. No fim, uma só palma, parada.
    const row = sample(POUND, retime(beatAt, t)),
      force = retime(hits.map((at, i) => [at, strong[i]] as const), t),
      tired = ease(t, 11.95, 12.5),
      slide = ease(t, 12.1, 13.3);
    hands.forEach((h, i) => {
      const side = i ? 1 : -1;
      if (t < 14) {
        const at = seen(c, MARK[i]);
        h.curl(mix(0.98, 0.12, tired), undefined, mix(1.3, 0.15, tired));
        h.clench(1 - tired);
        pound(h, i, row, at, force, 0.6 * (1 - ease(t, 7.1, 7.75)));
        if (tired > 0) {
          was.copy(h.root.position);
          wasTurn.copy(h.root.quaternion);
          const [x, y, z] = MARK[i];
          h.touch([h.pad], seen(c, [x, y - 0.5 * slide * slide, z + 0.012]), 1.4, side * 0.12, side * 0.1);
          h.root.position.lerpVectors(was, h.root.position, tired);
          h.root.quaternion.copy(wasTurn.slerp(h.root.quaternion, tired));
          h.fore.quaternion.slerp(still, tired);
        }
        return;
      }
      const open = i ? 0 : ease(t, 15.6, 16.3);
      h.fore.quaternion.copy(still);
      h.curl(mix(0.2, 0.04, open), undefined, 0.15);
      h.place(
        [side * mix(0.17, 0.13, open), mix(-0.62, -0.03, open), -0.38 - 0.07 * open],
        mix(1.12, 1.45, open),
        side * mix(-0.12, -0.05, open),
        side * mix(0.12, 0.05, open),
      );
      if (open > 0) {
        const from = h.root.position.toArray();
        h.touch([h.pad], seen(c, TOUCH), 1.45, side * -0.05, side * 0.05);
        h.root.position.set(...blend(from, h.root.position.toArray(), open));
      }
    });
    const strobe =
        t > 7.4 && t < 12.6 && !calm
          ? Math.sin(t * 5.2) > -0.2
            ? 1
            : 0.12
          : 1,
      night = ease(t, 12.4, 13);
    cracks[0].set(crawl(t, [[8, 0.38], [9.4, 0.66], [11.6, 0.8]]), strobe * (1 - 0.55 * night));
    cracks[1].set(crawl(t, [[8.7, 0.42], [10.4, 0.72]]), strobe * (1 - 0.55 * night));
    // Meses em segundos: passam pelo corredor entre um lampejo e outro.
    walkers.forEach(({ body, line, from }, n) => {
      const k = (t - from) / 3.4;
      // No preto do começo todos são desenhados uma vez: ninguém trava ao entrar.
      body.root.visible = (k > 0 && k < 1) || t < 0.1;
      if (!body.root.visible) return;
      tread(body, line, k * line.getLength());
      [0, 1].forEach((i) =>
        body.reach(i, 0.3 * body.legs[1 - i].thigh.rotation.x * -1, 0.02, 0.3),
      );
      // Indo embora, Maya ainda olha para trás por cima do ombro.
      if (n === 2) body.head.rotation.y = -1.15 * hop(t, 11.1, 2.3);
    });
    // Kai acende a lanterna no escuro e vem até o vidro.
    kai.root.visible = t > 12.9 || t < 0.1;
    tread(kai, path, WALK.rescue(t));
    if (t > 15.3) kai.walk(STEP * WALK.rescue(t), 1 - ease(t, 15.5, 16.1));
    flare.material.opacity = ease(t, 13, 13.15) * (1 - 0.93 * ease(t, 14.6, 16));
    shine(kai, 1);
    kai.reach(0, 0.2, 0.02, 0.6);
    // As duas palmas se encontram no mesmo ponto, uma de cada lado do vidro.
    kai.palm(0, contact, meet);
    const beat = Math.max(...[17, 17.85, 18.7].map((at) => hop(t, at, 0.5)), 0);
    s.scene.fog!.color.setHex(0x061412);
    lamp.color.setHex(0xffffff).multiplyScalar(mix(0.95, 0.32, night) * strobe);
    ambient.intensity = (0.5 - 0.28 * night) * strobe + 0.1 * beat;
    light(
      key,
      0xe9f7ff,
      60 * ease(t, 13, 13.15),
      flare.getWorldPosition(held).add(ahead).toArray(),
      [0, 1.35, 0],
    );
    // No fim a luz fica entre os dois vidros: mostra o rosto dela e as palmas.
    light(fill, 0xa8ece0, 0.55 + 1.5 * meet + 0.9 * beat, [
      mix(0.12, 0.3, meet),
      mix(1.62, 1.74, meet),
      mix(-0.36, -0.62, meet),
    ]);
    light(rim, 0x9be9dc, (19 - 13 * night) * strobe, [0, 2.45, -2.7]);
    return { black: Math.max(1 - ease(t, 0, 1), ease(t, 18.5, 18.95)) };
  };
}

// -------------------------------------------------- 03 · O erro da triagem
function triage(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 5.4, 3, 1.5, -8.5, { wall: "#48585a", floor: "#39423f", seed: 11 });
  const steel = k.mat(0x6c777a),
    dark = k.mat(0x181c1e),
    sheetTex = k.paint(256, 256, (p, r) => {
      p.fillStyle = "#9aa39d";
      p.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        p.fillStyle =
          r() < 0.6 ? "rgba(20,30,30,0.1)" : "rgba(255,255,255,0.08)";
        p.fillRect(r() * 256, r() * 256, 3 + r() * 7, 40 + r() * 90);
      }
      // Manchas velhas: escuras no meio, sumindo na borda.
      for (let i = 0; i < 12; i++) {
        const x = 40 + r() * 176,
          y = 40 + r() * 176,
          q = 5 + r() * 15,
          g = p.createRadialGradient(x, y, 0, x, y, q);
        g.addColorStop(0, "rgba(58,17,12,0.5)");
        g.addColorStop(0.7, "rgba(66,24,16,0.34)");
        g.addColorStop(1, "rgba(66,24,16,0)");
        p.fillStyle = g;
        p.fillRect(x - q, y - q, q * 2, q * 2);
      }
    }),
    linen = k.mat(0xffffff, sheetTex);
  // Seis leitos, a mesma mulher em todos.
  const quilt = shroud(TUCKED.bed.cover),
    ward = k.group(),
    beds = Array.from({ length: 6 }, (_, i) => {
      const side = i % 2 ? 1 : -1,
        z = -2.3 - Math.floor(i / 2) * 2,
        bed = k.group(ward, [side * 1.45, 0, z]);
      bed.rotation.y = (side * -Math.PI) / 2;
      const frame = k.group(bed);
      k.box(steel, [0, 0.62, 0], [0.86, 0.06, 2], undefined, frame);
      k.box(linen, [0, 0.7, 0], [0.8, 0.12, 1.94], undefined, frame);
      k.put(k.ball, linen, [0, 0.765, -0.72], [0.3, 0.062, 0.19], undefined, frame);
      for (const [x, zz] of [
        [-0.38, -0.92],
        [0.38, -0.92],
        [-0.38, 0.92],
        [0.38, 0.92],
      ])
        k.rod(steel, [x, 0.32, zz], 0.022, 0.64, undefined, frame);
      k.box(steel, [0, 0.95, -0.98], [0.86, 0.5, 0.03], undefined, frame);
      bake(frame);
      // Deitada de corpo inteiro: pés para o corredor, coberta até a cintura.
      const make = (who: "sleeper" | "waker") => {
        const p = k.person({ who, pallor: 0xc9beb8, curl: 0.22 }, [0, 0.855, 0.88]);
        p.root.rotation.x = -Math.PI / 2;
        TUCKED.bed.tuck(p, i);
        bed.add(p.root);
        return p;
      };
      const asleep = make("sleeper"),
        cover = k.put(quilt, linen, undefined, undefined, undefined, bed);
      cover.position.copy(asleep.root.position);
      cover.rotation.copy(asleep.root.rotation);
      return { bed, cover, asleep, awake: make("waker") };
    });
  // Laudo na prancheta.
  const paper = k.paint(384, 512, (p) => {
    p.fillStyle = "#b9b6a4";
    p.fillRect(0, 0, 384, 512);
    p.fillStyle = "#1b1d1c";
    p.font = "bold 30px monospace";
    p.fillText("AETHER / TRIAGEM", 28, 52);
    p.font = "24px monospace";
    p.fillText("SUJEITO: VÉRTICE-01", 28, 104);
    p.fillText("CÓPIA:   06", 28, 138);
    p.fillText("ESTADO:  ÓBITO", 28, 190);
    p.strokeStyle = "#8d1a14";
    p.lineWidth = 7;
    p.beginPath();
    p.moveTo(148, 186);
    p.lineTo(250, 178);
    p.moveTo(146, 178);
    p.lineTo(248, 190);
    p.stroke();
    p.fillStyle = "#8d1a14";
    p.font = "italic bold 42px 'Segoe Print', cursive";
    p.fillText("ACORDOU", 122, 250);
    p.fillText("de novo", 150, 300);
    p.fillStyle = "#4b4d48";
    for (let i = 0; i < 6; i++)
      p.fillRect(28, 345 + i * 24, 320 - ((i * 53) % 130), 5);
  });
  const board = k.group(c);
  k.box(k.mat(0x3b2a1c), [0, 0, 0], [0.235, 0.32, 0.008], undefined, board);
  k.box(
    k.mat(0xffffff, paper),
    [0, -0.008, 0.006],
    [0.21, 0.28, 0.002],
    undefined,
    board,
  );
  k.box(steel, [0, 0.15, 0.01], [0.09, 0.025, 0.012], undefined, board);
  const left = k.arm({ who: "maya" }),
    right = k.arm({ who: "maya", right: true });
  c.add(left.root, right.root);
  left.curl(...CLIP.curl);
  left.root.updateMatrixWorld(true);
  const clasp = pinched(
      left.root.worldToLocal(left.press.getWorldPosition(new T.Vector3())),
      CLIP,
    ),
    carry = new T.Matrix4();
  // Canal de manutenção, longe da enfermaria: um vão na parede, rente ao chão,
  // onde cabe uma pessoa deitada.
  const duct = k.group(undefined, [30, 0, 0]);
  const shell = k.mat(0xffffff, k.metal("#4a3f39", 14)),
    pit = k.mat(0x2a2422),
    GAP = { left: -0.56, right: 0.5, low: 0.17, high: 0.76 };
  const { left: gl, right: gr, low: gy, high: gh } = GAP;
  for (const [x0, x1, y0, y1] of [
    [-2, gl, 0, 2.5],
    [gr, 2, 0, 2.5],
    [gl, gr, 0, gy],
    [gl, gr, gh, 2.5],
  ])
    k.box(shell, [(x0 + x1) / 2, (y0 + y1) / 2, -1.75], [x1 - x0, y1 - y0, 0.1], undefined, duct);
  k.box(shell, [0, 2.4, -0.4], [4, 0.1, 3], undefined, duct);
  k.box(shell, [0, 0, -0.4], [4, 0.06, 3], undefined, duct);
  k.box(shell, [2, 1.2, 0], [0.1, 2.6, 9], undefined, duct);
  k.box(shell, [0.5, 1.2, 8.5], [3, 2.6, 0.1], undefined, duct);
  k.box(shell, [0, 2.4, 5], [4, 0.1, 8], undefined, duct);
  k.box(shell, [0, 0, 5], [4, 0.06, 8], undefined, duct);
  k.box(shell, [-2, 1.2, 4], [0.1, 2.6, 12], undefined, duct);
  for (const [y, r] of [
    [2.05, 0.09],
    [1.86, 0.05],
  ])
    k.pipe(
      steel,
      [
        [-2, y, -1.55],
        [0, y + 0.02, -1.55],
        [2, y, -1.55],
      ],
      r,
      duct,
    );
  // Por dentro o canal segue para a direita, com as pernas dela.
  k.box(pit, [0.45, gy + 0.02, -2.1], [2.1, 0.04, 0.72], undefined, duct);
  k.box(pit, [0.45, gh + 0.02, -2.1], [2.1, 0.04, 0.72], undefined, duct);
  k.box(pit, [0.45, 0.46, -2.44], [2.1, 0.64, 0.04], undefined, duct);
  k.box(pit, [gl - 0.02, 0.46, -2.1], [0.04, 0.64, 0.72], undefined, duct);
  for (const [x, y, w, h] of [
    [(gl + gr) / 2, gh + 0.02, gr - gl + 0.1, 0.05],
    [(gl + gr) / 2, gy - 0.02, gr - gl + 0.1, 0.05],
    [gl - 0.025, 0.465, 0.05, 0.64],
  ])
    k.box(steel, [x, y, -1.69], [w, h, 0.05], undefined, duct);
  for (const y of [gy - 0.055, gh + 0.055])
    k.box(dark, [0.6, y, -1.675], [2.3, 0.022, 0.03], undefined, duct);
  // A cópia que ela tirou da triagem, enrolada no mesmo lençol.
  const stray = (["sleeper", "waker"] as const).map((who) => {
      const p = k.person({ who, pallor: 0xd8ccc4, curl: 0.3 }, [1.3, 0.3, -2.08]);
      p.root.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      TUCKED.duct.tuck(p);
      duct.add(p.root);
      return p;
    }),
    wrap = k.put(
      shroud(TUCKED.duct.cover),
      linen,
      [1.3, 0.3, -2.08],
      undefined,
      [-Math.PI / 2, 0, Math.PI / 2],
      duct,
    );
  k.put(k.ball, linen, [-0.29, 0.205, -2.08], [0.15, 0.045, 0.2], undefined, duct);
  // Grade de correr: ela puxa pelo puxador, da direita para a esquerda.
  const hatch = k.group(duct, [0, 0, -1.655]),
    wideness = gr - gl + 0.03;
  for (const y of [gy + 0.01, gh - 0.01])
    k.box(steel, [wideness / 2, y, 0], [wideness, 0.045, 0.02], undefined, hatch);
  for (const x of [0.022, wideness - 0.022])
    k.box(steel, [x, 0.465, 0], [0.044, 0.6, 0.02], undefined, hatch);
  for (let i = 0; i < 9; i++)
    k.box(
      dark,
      [wideness / 2, gy + 0.062 + i * 0.058, 0],
      [wideness - 0.05, 0.034, 0.008],
      [0.55, 0, 0],
      hatch,
    );
  bake(hatch);
  k.pipe(
    steel,
    [
      [0.022, 0.36, 0.008],
      [0.022, 0.375, 0.05],
      [0.022, 0.465, 0.056],
      [0.022, 0.555, 0.05],
      [0.022, 0.57, 0.008],
    ],
    0.0095,
    hatch,
    8,
  );
  const handle = k.group(hatch, [0.022, 0.465, 0.056]);
  // Luminária do fundo: é ela que recorta os dois por trás.
  k.box(k.glow(0xb9d2dc), [-0.2, 2.34, 6.4], [0.9, 0.03, 0.16], undefined, duct);
  const guards = [0, 1].map((i) => {
    const g = k.person({ who: "guard" }, [30.2 - i * 0.9, 0, 7], Math.PI);
    return { ...g, lamp: torch(k, g, 1, 3.4) };
  }),
    beam = new T.Vector3();
  return (t, calm) => {
    const second = t >= 10.4;
    ward.visible = !second;
    s.scene.fog!.color.setHex(0x05080a);
    if (!second) {
      const read = ease(t, 0.4, 1.2) - ease(t, 4.9, 5.8),
        walk = WALK.ward(t) / 2.9;
      eye(
        c,
        [
          breath(t * 0.7, calm) -
            0.45 * (ease(t, 5.8, 6.8) - ease(t, 7.6, 8.6)) +
            0.4 * ease(t, 7.8, 9),
          1.58 + breath(t, calm) + (calm ? 0 : gait(2.9 * walk, 0.016)),
          0.4 - 2.9 * walk,
        ],
        0.95 * (ease(t, 6.1, 6.8) - ease(t, 7.6, 8.4)) -
          0.78 * (ease(t, 7.7, 8.5) - ease(t, 10, 10.6)),
        mix(-0.16, -0.38, read) - 0.05 * walk,
        0,
      );
      board.visible = true;
      board.position.set(-0.02, mix(-0.68, -0.1, read), -0.43);
      board.rotation.set(-0.3, 0.05, 0.03);
      board.updateMatrix();
      left.curl(...CLIP.curl);
      carry.multiplyMatrices(board.matrix, clasp);
      carry.decompose(left.root.position, left.root.quaternion, local);
      // O dedo corre por baixo do que alguém escreveu em vermelho.
      const line = ease(t, 2.5, 3.9),
        rest = 1 - ease(t, 1.7, 2.4) + ease(t, 4.4, 4.9);
      local
        .set(mix(-0.005, 0.088, line) + 0.05 * rest, -0.052 - 0.11 * rest, 0.008 + 0.05 * rest)
        .applyMatrix4(board.matrix);
      right.curl(0.74, 0.12, 0.6);
      right.touch([right.point], local.toArray(), 0.42, 0.62, 0.25);
      beds.forEach((b, i) => {
        // Acordam na ordem em que ela passa, e viram o rosto para ela.
        const at = [6.4, 7.2, 7.9, 8.3, 9, 8.8][i],
          on = ease(t, at, at + 0.7);
        b.asleep.root.visible = on < 0.3;
        b.awake.root.visible = !b.asleep.root.visible;
        const air = Math.sin(t * (1.4 + on) + i);
        for (const p of [b.asleep, b.awake]) {
          p.torso.rotation.x = 0.1 * on;
          p.neck.rotation.x = 0.16 + 0.3 * on;
          p.breathe(1, 1, 1 + 0.025 * air);
          // A mão que estava largada agarra o lençol.
          p.grab(i % 2, 0.22 + 0.5 * on);
        }
        b.cover.scale.z = 1 + 0.015 * air;
        // Do rosto para o teto ao rosto para ela, sem passar do que o pescoço dá.
        const { neck, head } = b.awake;
        neck.updateWorldMatrix(true, false);
        gaze.copy(c.position);
        neck.worldToLocal(gaze).sub(head.position);
        const yaw = Math.atan2(gaze.x, gaze.z),
          pitch = Math.atan2(gaze.y, Math.hypot(gaze.x, gaze.z));
        head.rotation.set(
          -T.MathUtils.clamp(pitch, -0.6, 0.3) * on,
          T.MathUtils.clamp(yaw, -1, 1) * on,
          0,
        );
      });
      ambient.intensity = 0.34;
      const f = flicker(t * (1 + walk), calm);
      light(
        key,
        0xdff3ee,
        34 * f,
        [0, 2.8, c.position.z - 1.4],
        [0, 0.6, c.position.z - 2.6],
      );
      light(fill, 0xe6f6f0, 0.9 + 2.2 * walk, [
        c.position.x - 0.85 * Math.sin(c.rotation.y),
        1.6,
        c.position.z - 0.5 * walk,
      ]);
      light(rim, 0xff3a22, 5, [0, 2.5, -8]);
    } else {
      const shut = ease(t, 12.9, 14.1),
        turn = ease(t, 14.7, 15.4);
      board.visible = false;
      // Agachada na frente do vão; levanta quando ouve os passos.
      eye(
        c,
        [
          30 - 0.12 * (1 - turn) + breath(t, calm),
          mix(0.92, 1.24, turn) + breath(t * 1.3, calm, 1.6),
          -1.02 + 0.1 * turn,
        ],
        turn * 3.02 + 0.05 * (1 - turn),
        mix(-0.52, 0.02, turn),
        calm ? 0 : 0.06 * turn,
      );
      // No último palmo de fresta, a que ela escondeu abre os olhos.
      const wide = t > 13.62;
      stray[0].root.visible = !wide && shut < 0.999;
      stray[1].root.visible = wide && shut < 0.999;
      wrap.visible = shut < 0.999;
      stray.forEach((p) => {
        p.head.rotation.set(-0.12, -0.72 - 0.12 * ease(t, 13.62, 13.8), 0);
        p.breathe(1, 1, 1 + 0.03 * Math.sin(t * 2));
      });
      wrap.scale.z = 1 + 0.02 * Math.sin(t * 2);
      hatch.position.x = mix(gr + 0.02, gl - 0.015, shut);
      // Primeiro ela ajeita o lençol no ombro da outra; depois fecha a grade.
      const tuck = ease(t, 10.5, 11.2),
        tug = 0.05 * Math.sin(ease(t, 11.3, 12.1) * Math.PI),
        off = ease(t, 12.1, 12.7),
        push = ease(t, 12.2, 12.8);
      left.curl(mix(0.54, 0.25, off), undefined, 0.52);
      const edge = seen(c, [30.04 - tug, 0.4, -1.9]);
      left.touch(
        [left.point, left.press],
        [edge[0], edge[1] - 0.45 * (1 - tuck) - 0.55 * off, edge[2] + 0.25 * off],
        0.42,
        -0.3,
        0.3,
      );
      hatch.updateWorldMatrix(true, false);
      handle.getWorldPosition(local);
      const bar = seen(c, local.toArray()),
        fold = seen(c, [30.3 - tug, 0.43, -1.88]),
        rest = blend(
          [fold[0], fold[1] - 0.45 * (1 - tuck), fold[2]],
          [bar[0] + 0.07, bar[1] + 0.02, bar[2] + 0.1],
          push,
        ),
        hold = ease(t, 12.7, 12.9),
        gone = ease(t, 14.15, 14.6);
      // Em volta do puxador, que é uma barra em pé: polegar para cima.
      right.curl(
        clench(0.5, FIST.thin.curl, hold),
        undefined,
        mix(0.45, FIST.thin.thumb, hold),
      );
      right.touch(
        [right.grip],
        [
          mix(rest[0], bar[0], hold),
          mix(rest[1], bar[1], hold) - 0.6 * gone,
          mix(rest[2], bar[2], hold) + 0.1 * gone,
        ],
        mix(0.42, 0.3, push),
        mix(0.3, 0.42, push),
        mix(-0.3, -1.42, push),
      );
      guards.forEach((g, i) => {
        g.root.position.z = 7.4 - WALK.guards(t) + i * 0.8;
        g.walk(WALK.guards(t) * STEP + i * Math.PI, ease(t, 14.8, 15.1));
        // O facho procura de um lado para o outro.
        shine(g, 1, 0.05 * Math.sin(t * 2 + i));
        g.head.rotation.y = 0.12 * Math.sin(t * 1.7 + i * 2);
      });
      ambient.intensity = 0.2;
      light(
        key,
        0xf2f8ff,
        70 * ease(t, 14.6, 15.2),
        guards[0].lamp.getWorldPosition(beam).sub(ahead).toArray(),
        [29.9, 1.25, -0.8],
      );
      if (turn < 0.05)
        light(fill, 0xd6ece6, 1.5 - 0.5 * shut, [29.92, 0.98, -1.28]);
      else
        light(fill, 0xb9d2dc, 16 * turn, [29.8, 2.2, 6.4]);
      light(rim, 0xff3020, (5 + 2 * Math.sin(t * 5)) * (1 - 0.6 * turn), [
        28.9,
        2.1,
        0.6,
      ]);
    }
    return {
      black: Math.max(
        1 - ease(t, 0, 0.8),
        cutAt(t, 10.4),
        ease(t, 17.4, 17.75),
      ),
    };
  };
}

// ----------------------------------------------------- 04 · Espelho quebrado
function mirror(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 3.4, 3, 4, -16, {
    wall: "#2f3a3f",
    floor: "#262d30",
    seed: 17,
    gap: [-5.95, -3.15],
  });
  const steel = k.mat(0x49555a),
    dark = k.mat(0x14181a),
    rack = k.mat(0xffffff, k.rack(), 0x1c1c1c),
    lamp = k.glow(0xff3322);
  const line = k.group();
  for (let i = 0; i < 9; i++)
    for (const x of [-1, 1]) {
      if (x > 0 && i > 2 && i < 5) continue;
      k.box(
        rack,
        [x * 1.5, 1.15, 1.2 - i * 1.5],
        [0.4, 2.3, 1.3],
        undefined,
        line,
      );
    }
  for (let i = 0; i < 5; i++) {
    k.box(steel, [0, 2.9, 1 - i * 3], [3.4, 0.16, 0.3], undefined, line);
    k.box(lamp, [0, 2.78, 1 - i * 3], [0.7, 0.05, 0.12], undefined, line);
  }
  bake(line);
  // Equipe à frente e a porta no fundo.
  const door = [-1, 1].map((x) => {
    const g = k.group();
    k.box(steel, [x * 0.55, 1.35, -11.5], [1.1, 2.7, 0.14], undefined, g);
    k.box(
      k.glow(0xffb03a),
      [x * 0.05, 1.35, -11.42],
      [0.03, 2.5, 0.02],
      undefined,
      g,
    );
    return g;
  });
  for (const x of [-1.4, 1.4]) k.box(dark, [x, 1.5, -11.5], [0.7, 3, 0.3]);
  k.box(dark, [0, 2.85, -11.5], [3.4, 0.4, 0.3]);
  k.box(k.glow(0xdfeeff), [0, 1.4, -14.5], [2.2, 2.6, 0.05]);
  const squad = [0, 1, 2].map((i) =>
    k.person(
      { who: "guard", curl: 0.8 },
      [[-0.42, 0.45, 0][i], 0, -2.6 - i * 1.0],
      Math.PI,
    ),
  );
  // Vidro escuro na parede direita: o reflexo mora atrás dele.
  const M: Vec = [1.7, 1.45, -4.55];
  const nook = k.group(undefined, [1.62, 0, -4.55]);
  k.box(dark, [2.2, 1.5, 0], [0.1, 3, 3.4], undefined, nook);
  k.box(dark, [1.1, 1.5, -1.45], [2.2, 3, 0.1], undefined, nook);
  k.box(dark, [1.1, 1.5, 1.45], [2.2, 3, 0.1], undefined, nook);
  for (const z of [-1.4, 1.4])
    k.box(steel, [-0.06, 1.45, z], [0.16, 2.7, 0.12], undefined, nook);
  for (const y of [0.14, 2.76])
    k.box(steel, [-0.06, y, 0], [0.16, 0.12, 2.8], undefined, nook);
  k.box(
    k.glass(0x8fc3d6, 0.05, true),
    [-0.02, 1.45, 0],
    [0.01, 2.6, 2.7],
    undefined,
    nook,
  );
  // O outro lado: um corredor igual, só que vazio.
  for (const z of [-1.05, 1.05])
    k.box(rack, [1.96, 1.15, z], [0.3, 2.3, 0.72], undefined, nook);
  k.box(steel, [2.1, 2.72, 0], [0.16, 0.12, 2.8], undefined, nook);
  k.box(lamp, [1.98, 2.6, 0], [0.06, 0.05, 0.7], undefined, nook);
  const twin = k.person(
    { who: "kai" },
    [M[0] + 0.9, 0, M[2]],
    -Math.PI / 2,
  );
  // Espelho troca os lados: o olho de vidro, que é o esquerdo dela, aparece à
  // esquerda da tela, e a mão que encosta na minha direita é a direita.
  twin.root.scale.x = -1;
  const PANE = 1.6,
    /** Onde a mão dela bate, ao lado do rosto. */
    CRACK = M[2] - 0.2,
    mine = new T.Vector3(),
    fist = new T.Vector3(),
    elbow = new T.Vector3(),
    /** Dois socos da mesma gravação: o que trinca e o que atravessa. */
    FIRST = 15.4,
    LAST = 16.5,
    swing = [[14.5, 2.05], [14.84, 2.25], [FIRST, 2.84], [15.52, 2.9], [15.97, 2.25], [LAST, 2.84], [16.6, 2.9]] as const,
    landed = sample(SMASH, 2.84);
  const right = k.arm({ who: "kai", right: true });
  c.add(right.root);
  const broken = fracture(
    k,
    [1.585, 1.5, CRACK],
    { size: 1.7, seed: 12, through: () => [right.root] },
    [0, -Math.PI / 2, 0],
  );
  /** Gesto dela em um instante: 0 punho no alto, 1 palma no vidro. */
  const gesture = (t: number) => ({
    halt: ease(t, 1.7, 2.1) - ease(t, 4.6, 5.2),
    touch: ease(t, 13, 13.6),
  });
  return (t, calm) => {
    const run = WALK.chase(t) / 2.9,
      turn = ease(t, 8.6, 9.7),
      close = ease(t, 9.4, 11.6);
    const z = mix(1.6, -1.3, run) - WALK.cross(t),
      bob = calm ? 0 : gait(WALK.chase(t), 0.03) + gait(WALK.cross(t), 0.018);
    const jolt = thud(t, FIRST, calm) + 1.5 * thud(t, LAST, calm),
      flinch = ease(t, FIRST + 0.03, FIRST + 0.22);
    eye(
      c,
      [
        mix(-0.15, 0.98, close) + breath(t, calm) - 0.07 * flinch - 0.015 * jolt,
        1.6 + bob + breath(t, calm),
        z,
      ],
      (-Math.PI / 2) * turn + 0.12 * (ease(t, 4.4, 4.8) - ease(t, 5.4, 6)),
      -0.04 + 0.014 * jolt,
      calm ? 0 : 0.02 * Math.sin(t * 6.2) * (1 - run) + 0.02 * jolt,
    );
    const me = gesture(t),
      ahead = gesture(t + 2);
    right.curl(
      mix(0.95, 0.03, ease(t, 9, 12)),
      undefined,
      mix(0.9, 0.2, me.touch),
    );
    right.place(
      [
        mix(0.24, 0.19, me.touch),
        -0.7 + 0.66 * me.halt + 0.62 * me.touch,
        -0.42 - 0.08 * me.touch,
      ],
      1.35,
      mix(0.1, -0.05, me.touch),
      0.1,
    );
    if (me.touch > 0) {
      const from = right.root.position.toArray();
      right.touch(
        [right.pad],
        seen(c, [PANE - 0.012, 1.5, c.position.z + 0.2]),
        1.45,
        -0.05,
        0.05,
      );
      right.root.position.set(
        ...blend(from, right.root.position.toArray(), me.touch),
      );
      // O susto tira a minha mão do vidro; a dela fica.
      right.root.position.y -= 0.16 * flinch;
      right.root.position.z += 0.13 * flinch;
    }
    // A equipe para com o punho dela e volta a andar com a voz do rádio.
    const go = 1.9 * pace(t, 0, 2.2) + 9 * pace(t, 6.2, 10.5);
    squad.forEach((p, i) => {
      const stop = 1 - ease(t, 1.9 + i * 0.12, 2.3 + i * 0.12);
      p.root.position.z = -2.6 - i - go;
      p.walk(go * STEP + i * 2, Math.max(stop, ease(t, 6.2, 6.6)));
      p.reach(0, 0.9, 0.05, 0.9);
      p.reach(1, 1, 0.05, 0.8);
      p.head.rotation.y =
        0.9 * (ease(t, 4.5, 4.9) - ease(t, 5.8, 6.3)) * (i === 1 ? -1 : 1);
    });
    const slide = ease(t, 8.3, 9);
    door[0].position.x = -1.1 * slide;
    door[1].position.x = 1.1 * slide;
    // O reflexo faz tudo dois segundos antes; no fim, sozinho, bate no vidro.
    twin.root.visible = t > 7.5;
    twin.root.position.z = mix(M[2] - 0.4, c.position.z, ease(t, 9, 10.5));
    const arm = ease(t, 14.5, 14.8),
      past = ease(t, LAST, LAST + 0.13),
      hit = sample(SMASH, retime(swing, t));
    // O corpo inteiro entra no soco: recua para armar e vai junto com o braço.
    twin.root.position.x =
      M[0] + mix(0.95, 0.4, ease(t, 11, 13)) + arm * (0.3 * (landed[2] - hit[2]) - 0.02) - 0.1 * past;
    twin.torso.rotation.set(arm * (hit[9] + 0.06), -arm * hit[10], -0.5 * arm * hit[11]);
    twin.reach(
      0,
      0.1 + 1.5 * ahead.touch,
      0.06,
      0.2 + 0.75 * ahead.touch,
      0.02,
    );
    twin.reach(1, 0.08, 0.05, 0.2, 0.05);
    // O punho sai da gravação e chega com os nós dos dedos no ponto da trinca.
    fist.set(PANE + 0.1 - 0.36 * past, 1.5, CRACK - 0.02);
    twin.root.updateMatrixWorld(true);
    twin.root.worldToLocal(fist);
    fist.x -= hit[0] - landed[0];
    fist.y += hit[1] - landed[1];
    fist.z += hit[2] - landed[2];
    elbow.set(fist.x - (hit[3] - hit[0]), fist.y + hit[4] - hit[1], fist.z + hit[5] - hit[2]);
    twin.bend(1, twin.root.localToWorld(fist), twin.root.localToWorld(elbow), arm);
    twin.grab(1, mix(0.26, 1, arm));
    // A palma dela já espera, do outro lado do vidro, onde a minha vai tocar.
    twin.palm(0, mine.set(PANE + 0.03, 1.5, c.position.z + 0.2), ahead.touch);
    twin.head.rotation.x = 0.1 - 0.05 * ahead.touch;
    twin.head.rotation.y = 0.6 * arm * hit[10];
    twin.head.rotation.z = 0.28 * ease(t, 13.8, 14.6);
    const f = flicker(t, calm);
    broken.set(crawl(t, [[FIRST, 0.55], [LAST, 1]]), 0.5 + 0.5 * f);
    broken.burst((t - LAST) / 0.9);
    ambient.intensity = 0.3 - 0.12 * turn;
    light(
      key,
      0xf0f6ff,
      46 * (1 - 0.8 * turn),
      [
        c.position.x + 0.35 - 1.1 * turn,
        1.95,
        c.position.z + 1.3 * (1 - turn) + 0.3,
      ],
      turn > 0.5 ? [3, 1.2, c.position.z] : [0, 0.9, c.position.z - 5],
    );
    light(fill, 0x8fdcf0, 2.6 * ease(t, 8.8, 10) * f, [
      M[0] - 0.05,
      1.95,
      c.position.z - 0.6,
    ]);
    light(rim, 0xff3020, 7, [0, 2.5, mix(-4, -7, turn)]);
    return { black: Math.max(1 - ease(t, 0, 0.6), ease(t, 16.95, 17.1)) };
  };
}

// -------------------------------------------------------- 05 · Olho de vidro
/**
 * Como ela segura a própria placa: o polegar na face da frente e a lateral do
 * indicador dobrado atrás. Medido no modelo da mão: `face` é a normal da placa
 * no espaço da mão, `front` a distância até a face da frente, `at` o ponto da
 * placa embaixo do polegar e `lean` o ângulo dos dedos com a altura dela.
 */
export const PINCH = {
  size: 0.052,
  /** Faces de trás e da frente da placa, em unidades dela. */
  back: -0.03,
  front: 0.08,
  curl: [0.86, 0.5, 0.4] as const,
  face: [1, -0.05, 0] as Vec,
  depth: 0.04369,
  at: [-0.28, -0.6] as const,
  lean: 0.36,
};
/**
 * O estilete na mão direita, como uma caneta: cabo entre o polegar e a lateral
 * do indicador, saindo por cima da mão. Medido no mesmo modelo.
 */
export const BLADE = {
  /** Espessura, altura, quanto o cabo passa do polegar e quanto sobra atrás. */
  thick: 0.0105,
  tall: 0.015,
  ahead: 0.02,
  behind: 0.096,
  curl: [0.82, 0.58, 0.3] as const,
  face: [-1, -0.25, 0] as Vec,
  tilt: 0.96,
  shift: 0.004,
  depth: 0.05564,
};
/** Do estilete (lâmina em -Z, face larga em X) para a mão direita. */
export function wielded(press: T.Vector3) {
  const { face, tilt, shift, depth, thick } = BLADE,
    n = new T.Vector3(...face).normalize(),
    u = new T.Vector3(0, -Math.sin(tilt), -Math.cos(tilt));
  u.addScaledVector(n, -u.dot(n)).normalize();
  const z = u.clone().negate(),
    y = new T.Vector3().crossVectors(z, n),
    at = press
      .clone()
      .addScaledVector(n, depth - thick / 2 - press.dot(n))
      .addScaledVector(new T.Vector3().crossVectors(u, n), shift);
  return new T.Matrix4().makeBasis(n, y, z).setPosition(at);
}
/** Maya segura a prancheta pela borda esquerda, do mesmo jeito; medidas em metros. */
export const CLIP = {
  size: 1,
  back: -0.004,
  front: 0.0058,
  curl: [0.75, 0.76, 0.34] as const,
  face: [1, 0, 0.2] as Vec,
  depth: 0.0269,
  at: [-0.0955, -0.06] as const,
  lean: 0.785,
};
/** Do que está na pinça para a mão que segura: vale para qualquer pose dele. */
export function pinched(press: T.Vector3, how: typeof PINCH | typeof CLIP = PINCH) {
  const { size, front, face, depth, at, lean } = how,
    n = new T.Vector3(...face).normalize(),
    f = new T.Vector3(0, 0, -1).addScaledVector(n, n.z).normalize(),
    side = new T.Vector3().crossVectors(f, n),
    x = f.clone().multiplyScalar(Math.sin(lean)).addScaledVector(side, Math.cos(lean)),
    y = f.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, -Math.sin(lean)),
    // Base da placa vista da mão; a inversa leva a mão até a placa.
    basis = new T.Matrix4().makeBasis(x, y, n),
    on = press.clone().addScaledVector(n, depth - press.dot(n));
  return new T.Matrix4()
    .makeTranslation(at[0] * size, at[1] * size, front * size)
    .multiply(basis.invert())
    .multiply(new T.Matrix4().makeTranslation(-on.x, -on.y, -on.z));
}
function tags(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 6, 3.2, 2.5, -3.4, { wall: "#2c3337", floor: "#1f2527", seed: 23 });
  const steel = k.mat(0xffffff, k.metal("#535f63", 8, 256)),
    edge = k.mat(0x394347),
    dark = k.mat(0x07090a),
    linen = k.mat(
      0xffffff,
      k.paint(256, 256, (p, r) => {
        p.fillStyle = "#7f8681";
        p.fillRect(0, 0, 256, 256);
        // Vincos ao comprido e a sujeira de quem está ali faz tempo.
        for (let i = 0; i < 80; i++) {
          p.fillStyle = r() < 0.6 ? "rgba(12,18,18,0.13)" : "rgba(230,240,235,0.08)";
          p.save();
          p.translate(r() * 256, r() * 256);
          p.rotate((r() - 0.5) * 0.7);
          p.fillRect(0, -50, 1 + r() * 6, 60 + r() * 80);
          p.restore();
        }
        p.fillStyle = "rgba(58,22,16,0.22)";
        for (let i = 0; i < 7; i++) {
          p.beginPath();
          p.ellipse(r() * 256, r() * 90, 4 + r() * 20, 3 + r() * 12, r() * 3, 0, 7);
          p.fill();
        }
      }),
    ),
    bead = k.mat(0x9da3a4);
  const tag = (n: number) =>
    k.paint(256, 400, (p, r) => {
      p.fillStyle = "#4c5356";
      p.fillRect(0, 0, 256, 400);
      for (let i = 0; i < 90; i++) {
        p.strokeStyle =
          r() < 0.5 ? "rgba(20,24,26,0.35)" : "rgba(235,245,250,0.3)";
        p.lineWidth = 0.6 + r();
        const x = r() * 256,
          y = r() * 400;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
        p.stroke();
      }
      p.fillStyle = "#0b0e0f";
      p.textAlign = "center";
      p.font = "bold 82px monospace";
      p.fillText("KAI", 128, 170);
      p.font = "bold 36px monospace";
      p.fillText("K-09", 128, 222);
      p.fillText(n ? "SESSÃO 0" + n : "AETHER", 128, 268);
      // O furo por onde passa a argola.
      p.beginPath();
      p.arc(128, 36, 17, 0, 7);
      p.fill();
      p.strokeStyle = "rgba(225,235,238,0.7)";
      p.lineWidth = 3;
      p.stroke();
    });
  /** Risco em diagonal, revelado por escala: sulco escuro com a borda viva. */
  const scratch = k.glow(0x0a0d0e),
    burr = k.glow(0xc9d6d8);
  const plate = (
    n: number,
    size: number,
    parent: T.Object3D,
    /** Pendurada na gaveta por um cordão; a dela tem corrente própria. */
    hung = true,
  ) => {
    const g = k.group(parent),
      shape = new T.Shape(),
      w = 0.5,
      h = 0.8,
      q = 0.24;
    shape.moveTo(-w + q, -h);
    shape.lineTo(w - q, -h).quadraticCurveTo(w, -h, w, -h + q);
    shape.lineTo(w, h - q).quadraticCurveTo(w, h, w - q, h);
    shape.lineTo(-w + q, h).quadraticCurveTo(-w, h, -w, h - q);
    shape.lineTo(-w, -h + q).quadraticCurveTo(-w, -h, -w + q, -h);
    const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.05,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
      }),
      uv = geo.attributes.uv,
      pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, pos.getX(i) + 0.5, pos.getY(i) / 1.6 + 0.5);
    k.put(
      geo,
      k.mat(0xffffff, tag(n), 0x0c0c0c),
      undefined,
      undefined,
      undefined,
      g,
    );
    const marks = [0, 1, 2].map((i) => {
      const holder = k.group(g, [-0.36 + i * 0.05, 0.5 - i * 0.3, 0.09]);
      holder.rotation.z = -0.62 - i * 0.05;
      k.box(
        scratch,
        [0.4, 0, 0],
        [0.8, 0.034 - i * 0.004, 0.006],
        undefined,
        holder,
      );
      k.box(burr, [0.4, -0.022, 0], [0.8, 0.01, 0.007], undefined, holder);
      return holder;
    });
    if (hung)
      for (const x of [-1, 1])
        k.pipe(
          bead,
          [
            [0, 0.66, 0.03],
            [x * 0.065, 1.22, 0],
            [x * 0.025, 2.4, -0.05],
          ],
          0.022,
          g,
          6,
        );
    g.scale.setScalar(size);
    return { g, marks };
  };
  const quilt = shroud(TUCKED.tray.cover);
  // Gaveteiro: seis ocupadas e a sétima, vazia, à espera.
  const at = (i: number): Vec =>
    i < 6
      ? [(i % 3) * 1.12 - 1.12, i < 3 ? 1.72 : 0.92, -3.3]
      : [0, 0.28, -3.3];
  k.box(edge, [0, 1.25, -3.42], [5.4, 2.6, 0.14]);
  const drawers = Array.from({ length: 7 }, (_, i) => {
    const g = k.group(undefined, at(i)),
      face = k.group(g),
      h = i < 6 ? 0.68 : 0.46,
      // Nas ocupadas a frente é baixa e uma aba fecha o resto: ela levanta
      // para a gaveta sair, e a cabeça aparece por cima da frente.
      low = i < 6 ? 0.32 : h,
      mid = (low - h) / 2,
      flap = i < 6 ? k.group(undefined, [at(i)[0], at(i)[1] + h / 2, -3.24]) : undefined;
    if (flap)
      k.box(steel, [0, (low - h) / 2, 0], [1, h - low - 0.012, 0.04], undefined, flap);
    k.box(dark, [at(i)[0], at(i)[1], -3.34], [0.98, h, 0.02]);
    k.box(steel, [0, mid, 0.06], [1, low, 0.06], undefined, face);
    k.box(edge, [0, mid - 0.02, 0.12], [0.34, 0.035, 0.05], undefined, face);
    const label = k.paint(128, 64, (p) => {
      p.fillStyle = "#c9c6b4";
      p.fillRect(0, 0, 128, 64);
      p.fillStyle = "#1a1c1c";
      p.font = "bold 46px monospace";
      p.textAlign = "center";
      p.fillText("0" + (i + 1), 64, 49);
    });
    k.box(
      k.mat(0xffffff, label),
      [-0.33, mid + low / 2 - 0.1, 0.095],
      [0.2, 0.1, 0.004],
      undefined,
      face,
    );
    for (const x of [-0.47, 0.47])
      k.box(edge, [x, -h / 2 + 0.08, -0.6], [0.03, 0.12, 1.3], undefined, face);
    const bed = i < 6 ? -0.13 : -h / 2 + 0.05;
    k.box(edge, [0, bed, -0.6], [0.94, 0.03, 1.3], undefined, face);
    if (i < 6)
      k.box(edge, [0, bed + 0.045, -0.31], [0.2, 0.07, 0.07], undefined, face);
    bake(face);
    if (i < 6) {
      // Uma pessoa inteira na bandeja, de cabeça para quem abre: rosto e ombros
      // de fora, o resto debaixo do lençol e para dentro da parede. As de cima
      // ficam mais altas, senão a frente da gaveta esconde o rosto.
      const p = k.person({ who: "sleeper", pallor: 0xa39b98 }, [
        0,
        i < 3 ? 0.075 : 0.01,
        -1.68,
      ]);
      p.root.rotation.set(-Math.PI / 2, 0, Math.PI);
      TUCKED.tray.tuck(p, i);
      g.add(p.root);
      const cover = k.put(quilt, linen, undefined, undefined, undefined, g);
      cover.position.copy(p.root.position);
      cover.rotation.copy(p.root.rotation);
    }
    const hang = i < 6 ? plate(i + 1, 0.12, g) : undefined;
    hang?.g.position.set(0.2, -0.3, 0.16);
    return { g, hang, flap };
  });
  const own = plate(7, PINCH.size, c, false);
  const ring = k.put(
    new T.TorusGeometry(0.15, 0.022, 7, 20),
    bead,
    [0, 0.79, 0.02],
    undefined,
    [0, 1.15, 0],
    own.g,
  );
  ring.castShadow = false;
  // Corrente de bolinhas: um laço que sai da argola e pende atrás da placa. O
  // desenho é fixo, com espaço igual entre as contas; por quadro só balança.
  const LOOP = 0.31,
    loop = (() => {
      const pts: T.Vector3[] = [];
      for (let i = 0; i <= 80; i++) {
        const a = (i / 80) * Math.PI * 2,
          q = (1 - Math.cos(a)) / 2;
        pts.push(
          new T.Vector3(
            Math.sin(a) * 0.017 * Math.min(1, 0.25 + q * 2.4),
            -LOOP * q,
            -0.004 * Math.sin(a),
          ),
        );
      }
      const line = new T.CatmullRomCurve3(pts);
      line.arcLengthDivisions = 400;
      return line.getSpacedPoints(Math.round(line.getLength() / 0.0044)).slice(0, -1);
    })(),
    beads = new T.InstancedMesh(
      k.own(new T.IcosahedronGeometry(0.0016, 1)),
      bead,
      loop.length,
    ),
    link = new T.Matrix4(),
    hole = new T.Vector3();
  beads.frustumCulled = false;
  beads.castShadow = false;
  c.add(beads);
  // A lanterna está a um palmo das mãos.
  const left = k.arm({ who: "kai", shade: 0.42 }),
    right = k.arm({ who: "kai", right: true, shade: 0.42 });
  c.add(left.root, right.root);
  // Estilete entre o polegar e o indicador; a origem é embaixo do polegar.
  const knife = k.group(right.root),
    { thick, tall, ahead, behind } = BLADE;
  k.box(
    k.mat(0x4d1f16),
    [0, 0, (behind - ahead) / 2],
    [thick, tall, behind + ahead],
    undefined,
    knife,
  );
  k.box(k.mat(0x3a1a14), [thick / 2, 0, 0.04], [0.002, 0.005, 0.05], undefined, knife);
  k.box(k.mat(0x8d979a), [0, 0, -ahead - 0.006], [0.0075, 0.0125, 0.014], undefined, knife);
  // Lâmina de encaixe, com a ponta cortada em diagonal.
  const cut = new T.Shape();
  cut.moveTo(0, -0.005).lineTo(0.05, -0.005).lineTo(0.04, 0.005).lineTo(0, 0.005);
  const steelEdge = k.put(
    new T.ExtrudeGeometry(cut, { depth: 0.0012, bevelEnabled: false }),
    k.mat(0x8a969b),
    [0.0006, 0, -ahead - 0.012],
    undefined,
    [0, Math.PI / 2, 0],
    knife,
  );
  steelEdge.castShadow = false;
  const nib = new T.Vector3(0, -0.005, -ahead - 0.062);
  right.curl(...BLADE.curl);
  right.root.updateMatrixWorld(true);
  wielded(
    right.root.worldToLocal(right.press.getWorldPosition(new T.Vector3())),
  ).decompose(knife.position, knife.quaternion, knife.scale);
  knife.updateMatrix();
  nib.applyMatrix4(knife.matrix);
  // Como a mão fica de frente para a placa: lâmina para a esquerda e um pouco
  // para dentro, polegar virado para ela, antebraço para baixo e para a direita.
  const aim = (() => {
    const z = new T.Vector3(0.86, 0.2, 0.46).normalize(),
      x = new T.Vector3(-0.3, 0.1, 1);
    x.addScaledVector(z, -x.dot(z)).normalize();
    return new T.Quaternion()
      .setFromRotationMatrix(
        new T.Matrix4().makeBasis(x, new T.Vector3().crossVectors(z, x), z),
      )
      .multiply(knife.quaternion.clone().invert());
  })();
  left.curl(...PINCH.curl);
  left.root.updateMatrixWorld(true);
  const clasp = pinched(left.root.worldToLocal(left.press.getWorldPosition(new T.Vector3())));
  const T_line = new T.Matrix4(),
    ONE = new T.Vector3(1, 1, 1),
    pinA = new T.Vector3(),
    pinB = new T.Vector3();
  return (t, calm) => {
    const lower = ease(t, 4.8, 5.8),
      lean = ease(t, 11.6, 13.4),
      away = ease(t, 14.8, 15.6);
    eye(
      c,
      [
        mix(0, 0.9, lean) - 0.9 * away + breath(t * 0.6, calm),
        1.58 + breath(t, calm) - 0.1 * lean - 0.18 * away,
        0.5 - 1.75 * ease(t, 5.4, 11) - 0.55 * lean + 0.75 * away,
      ],
      0.05 * (1 - lower) - 0.14 * lean * (1 - away),
      mix(-0.14, -0.1, lower) - 0.12 * lean - 0.32 * away,
      calm ? 0 : 0.015 * Math.sin(t * 1.1),
    );
    // A própria placa, riscada em três golpes.
    const cuts = [1.2, 2.2, 3.2],
      swing = Math.max(0, ...cuts.map((a) => hop(t, a - 0.1, 0.5)));
    // O braço cansa e treme um pouco, e cada risco empurra placa e mão juntas.
    const still = calm ? 0 : 1;
    own.g.position.set(
      0.002 + 0.0012 * still * Math.sin(t * 2.1) + 0.003 * swing,
      -0.012 + 0.0015 * still * Math.sin(t * 1.3) - 0.004 * swing - 0.5 * lower,
      -0.3 - 0.004 * swing,
    );
    own.g.rotation.set(
      -0.3 - 0.05 * swing,
      0.06,
      0.03 + 0.02 * still * Math.sin(t * 1.3) - 0.05 * swing,
    );
    own.marks.forEach(
      (m, i) =>
        (m.scale.x = Math.max(0.0001, ease(t, cuts[i], cuts[i] + 0.35))),
    );
    // A mão vai aonde a placa for: polegar na frente, indicador atrás.
    own.g.updateMatrix();
    T_line.compose(own.g.position, own.g.quaternion, ONE).multiply(clasp);
    T_line.decompose(left.root.position, left.root.quaternion, pinB);
    left.root.visible = own.g.visible = beads.visible = t < 6;
    // A corrente pende na vertical de verdade, com o balanço dos golpes.
    hole.set(0, 0.66, -0.12).applyMatrix4(own.g.matrix);
    if (beads.visible) {
      const since = Math.min(...cuts.map((a) => (t > a ? t - a : 9))),
        swayX =
          still *
          (0.1 * Math.exp(-since * 1.6) * Math.sin(since * 7.4) +
            0.02 * Math.sin(t * 1.9)) -
          0.25 * (ease(t, 4.8, 5.1) - ease(t, 5.1, 5.6)) * still,
        fore = Math.tan(c.rotation.x);
      loop.forEach((p, i) => {
        const d = -p.y,
          far = d * (0.6 + (0.4 * d) / LOOP);
        beads.setMatrixAt(
          i,
          link.makeTranslation(
            hole.x + p.x + swayX * far,
            hole.y + p.y,
            hole.z + p.z + fore * d,
          ),
        );
      });
      beads.instanceMatrix.needsUpdate = true;
    }
    const n = cuts.filter((a) => t > a - 0.3).length - 1,
      k2 = n < 0 ? 0 : ease(t, cuts[n], cuts[n] + 0.35);
    // A ponta da lâmina corre em cima do próprio risco.
    const line = own.marks[Math.max(0, n)];
    line.updateMatrix();
    const tipAt = local
      .set(0.8 * k2, 0, 0.02)
      .applyMatrix4(T_line.compose(line.position, line.quaternion, ONE))
      .applyMatrix4(own.g.matrix)
      .toArray();
    // Levanta a lâmina entre um risco e outro; no fim a mão desce e sai.
    right.root.quaternion.copy(aim);
    right.root.position
      .set(tipAt[0], tipAt[1] - 0.6 * ease(t, 3.8, 4.5), tipAt[2] + 0.022 * (1 - swing))
      .sub(pinA.copy(nib).applyQuaternion(aim));
    right.root.visible = t < 4.6;
    drawers.forEach(({ g, hang, flap }, i) => {
      const from = i < 6 ? 6.1 + i * 0.8 : 15.6,
        out = ease(t, from, from + (i < 6 ? 0.55 : 1.4));
      g.position.z = -3.3 + (i < 6 ? 0.62 : 0.95) * out;
      // A aba abre primeiro, com um tranco.
      if (flap) {
        const open = ease(t, from - 0.22, from + 0.12);
        flap.rotation.x =
          -1.62 * open - (calm ? 0 : 0.12 * Math.sin(open * Math.PI));
      }
      if (hang) {
        const age = Math.max(0, t - from - 0.4);
        hang.g.visible = out > 0.3;
        hang.g.rotation.z = calm
          ? 0
          : 0.5 * Math.exp(-age * 0.55) * Math.cos(age * 5.5);
        hang.g.rotation.x = calm ? 0 : 0.1 * Math.sin(t * 1.7 + i);
      }
    });
    const sweep =
        c.position.x +
        1.2 * Math.sin((t - 6) * 1.1) * (1 - lean) * ease(t, 5.8, 6.4),
      f = t > 16.8 && !calm ? (Math.sin(t * 61) > 0 ? 1 : 0.05) : 1;
    ambient.intensity = 0.2;
    light(
      key,
      0xeaf4ff,
      mix(30, 15, ease(t, 6, 11)) * f,
      [c.position.x + 0.3, c.position.y + 0.3, c.position.z + 0.85],
      [mix(sweep, 0, away), mix(1.3, 0.3, away), -3.2],
    );
    light(fill, 0xcfe8f2, 0.16 * (1 - lower), [0.2, 1.85, 0.5]);
    light(rim, 0xff2c1c, 4.5, [-2.4, 2.6, -1]);
    return { black: Math.max(1 - ease(t, 0, 0.7), ease(t, 17.6, 17.8)) };
  };
}

// --------------------------------------------------------------- 06 · A ponte
function bridge(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 5, 3.1, 2.4, -3, { wall: "#333c3a", floor: "#252b2a", seed: 29 });
  const steel = k.mat(0x4d585b),
    dark = k.mat(0x111516),
    rubber = k.mat(0x16181a),
    rack = k.mat(0xffffff, k.rack("#ffb04a", 5), 0x1c1c1c);
  k.box(steel, [0, 1.5, -2.95], [5, 3, 0.1]);
  for (const x of [-1.9, -1.15, 1.15, 1.9])
    k.box(rack, [x, 1.2, -2.65], [0.68, 2.4, 0.5]);
  // Painel com o cabo principal.
  k.box(dark, [0, 1.45, -2.8], [1.4, 1.5, 0.2]);
  const holes = k.group();
  for (let i = 0; i < 28; i++)
    k.rod(
      i % 5 ? steel : k.glow(0xff5a2a),
      [-0.56 + (i % 7) * 0.187, 1.98 - Math.floor(i / 7) * 0.13, -2.69],
      0.026,
      0.03,
      [Math.PI / 2, 0, 0],
      holes,
    );
  bake(holes);
  k.put(new T.TorusGeometry(0.15, 0.035, 10, 30), steel, [0, 1.28, -2.68]);
  const socket = k.glow(0x9ff4ff);
  k.rod(socket, [0, 1.28, -2.7], 0.12, 0.04, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++)
    k.pipe(
      rubber,
      [
        [-0.6 + i * 0.3, 0.8, -2.66],
        [-0.8 + i * 0.36, 0.4, -2.3],
        [-1.6 + i * 0.7, 0.05, -1.8 + (i % 2) * 0.5],
      ],
      0.03,
    );
  // Conector grande, desses de alavanca: uma barra atravessada para as duas mãos
  // e, por baixo, o cabo que desce até o chão. A origem é a face que encosta na
  // tomada; ela puxa em +Z.
  const PLUG: Vec = [0, 1.28, -2.62],
    /** Barra: distância da tomada e meia distância entre as mãos. */
    BAR = 0.27,
    GRIP = 0.105,
    copper = k.mat(0xc79a4a),
    yellow = k.mat(0x9a7a1c),
    plug = k.group();
  k.rod(steel, [0, 0, 0.09], 0.092, 0.17, [Math.PI / 2, 0, 0], plug);
  k.rod(dark, [0, 0, 0.185], 0.078, 0.04, [Math.PI / 2, 0, 0], plug);
  k.rod(yellow, [0, 0, 0.03], 0.098, 0.02, [Math.PI / 2, 0, 0], plug);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    k.rod(copper, [Math.cos(a) * 0.045, Math.sin(a) * 0.045, -0.035], 0.0095, 0.09, [Math.PI / 2, 0, 0], plug);
  }
  for (const x of [-0.186, 0.186]) {
    k.box(steel, [x, 0, 0.17], [0.014, 0.034, 0.22], undefined, plug);
    k.box(steel, [x * 0.76, 0, 0.09], [0.1, 0.034, 0.02], undefined, plug);
  }
  k.rod(rubber, [0, 0, BAR], FIST.thick.radius, 0.38, [0, 0, Math.PI / 2], plug);
  bake(plug);
  // O cabo, em um tubo recalculado por quadro: do conector ao ralo no chão.
  const segs = 22,
    ribs = 9,
    cableGeo = new T.CylinderGeometry(0.036, 0.036, 1, ribs, segs, true),
    cable = k.put(cableGeo, rubber);
  cable.frustumCulled = false;
  k.rod(steel, [0.62, 0.02, -2.2], 0.075, 0.05);
  const arms = [false, true].map((right) => {
    const a = k.arm({ who: "iris", right, shade: 0.62 });
    c.add(a.root);
    return a;
  });
  const burst = sparks(k, 130, 8);
  // Corpo dela no chão, visto de cima depois.
  const body = k.person({ who: "iris", pallor: 0xcfc6c4 });
  body.root.rotation.set(-Math.PI / 2, 0, 0.35);
  body.root.position.set(0.35, 0.12, 0.35);
  body.reach(0, 0.3, 0.9, 0.5);
  body.reach(1, 0.2, 0.55, 0.9);
  body.legs[0].thigh.rotation.set(-0.35, 0, -0.18);
  body.legs[0].shin.rotation.x = 0.8;
  body.head.rotation.set(-0.1, 0.5, 0.1);
  // Lado de dentro: um corredor de telas no escuro, longe da sala.
  const inside = k.group(undefined, [40, 0, 0]),
    screens = Array.from({ length: 3 }, () => k.screen(256, 192)),
    walls: T.Object3D[] = [];
  for (let i = 0; i < 30; i++) {
    const a = ((i % 6) / 6) * Math.PI * 2 + (Math.floor(i / 6) % 2) * 0.52,
      z = -1.6 - Math.floor(i / 6) * 1.9,
      g = k.group(inside, [Math.cos(a) * 1.75, 1.5 + Math.sin(a) * 1.3, z]);
    g.lookAt(
      new T.Vector3(40 + Math.cos(a) * 0.5, 1.5 + Math.sin(a) * 0.35, z + 2.4),
    );
    k.box(dark, [0, 0, -0.06], [1.02, 0.78, 0.12], undefined, g);
    k.box(screens[i % 3].mat, [0, 0, 0.004], [0.94, 0.7, 0.006], undefined, g);
    walls.push(g);
  }
  const last = k.group(inside, [0, 1.5, -11.2]);
  k.box(dark, [0, 0, -0.06], [2.7, 2.05, 0.12], undefined, last);
  k.box(screens[2].mat, [0, 0, 0.004], [2.5, 1.86, 0.006], undefined, last);
  const v = new T.Vector3(),
    way = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    path = [0, 1, 2, 3, 4].map(() => new T.Vector3()),
    curve = new T.CatmullRomCurve3(path);
  return (t, calm) => {
    const digital = t >= 7.6;
    if (!digital) {
      // Três trancos, cada um cede um pouco mais; no quarto o conector sai.
      const tugs = [0.9, 1.7, 2.6].map((a) => hop(t, a, 0.6)),
        tug = Math.max(...tugs),
        load = Math.max(tug, ease(t, 3.15, 3.42)),
        loose =
          0.012 * ease(t, 1.7, 1.85) +
          0.02 * ease(t, 2.6, 2.75) +
          0.014 * Math.max(tug, load),
        free = ease(t, 3.45, 3.62),
        fall = clamp((t - 3.72) / 0.55) ** 2,
        soul = ease(t, 5.2, 7.5);
      const shake = calm ? 0 : load * 0.009 * Math.sin(t * 90);
      if (t < 5.15)
        eye(
          c,
          [
            0.08 + shake + 0.5 * fall,
            mix(1.6 - 0.07 * load, 0.17, fall) + breath(t, calm),
            -1.86 + 0.13 * load + 0.42 * free + 0.8 * fall,
          ],
          0.1 * fall,
          -0.36 + 0.1 * load + 0.16 * free + 0.27 * fall,
          (calm ? 0.2 : 1.25) * fall + shake,
        );
      // Morri: a vista sobe e deixa o corpo lá embaixo.
      else {
        body.root.updateMatrixWorld(true);
        body.head.getWorldPosition(v);
        eye(
          c,
          [
            mix(v.x, v.x + 0.12, soul),
            mix(0.72, 2.75, soul),
            mix(v.z + 0.06, v.z + 0.72, soul),
          ],
          (calm ? 0 : 0.35) * soul,
          -1.5,
        );
      }
      body.root.visible = t >= 5.15;
      // O conector: encaixado, cedendo, arrancado com as mãos e largado no chão.
      const drop = clamp((t - 3.78) / 0.42),
        out = free * 0.4;
      plug.position.set(
        PLUG[0] - 0.42 * drop,
        t < 5.15 ? mix(PLUG[1] - 0.05 * free, 0.1, drop * drop) : 0.1,
        PLUG[2] + loose + out + 0.55 * drop,
      );
      plug.rotation.set(-1.1 * drop, 0.5 * drop, 1.3 * drop);
      if (!calm && drop === 0) plug.rotation.z = 0.03 * load * Math.sin(t * 60);
      plug.updateMatrixWorld(true);
      c.updateMatrixWorld();
      // Punhos fechados na barra, dorso para cima, cotovelos para baixo e para
      // fora. Chegam abertos, fecham antes do primeiro tranco e soltam na queda.
      const near = ease(t, 0.05, 0.55),
        hold = ease(t, 0.5, 0.72) * (1 - ease(t, 3.76, 3.92));
      arms.forEach((a, i) => {
        const side = i ? 1 : -1;
        a.root.visible = t < 5.15;
        a.curl(
          clench(0.22, FIST.thick.curl, hold),
          undefined,
          mix(0.15, FIST.thick.thumb, hold),
        );
        plug.localToWorld(way.set(side * GRIP, 0, BAR));
        c.worldToLocal(way);
        a.touch(
          [a.grip],
          [
            way.x,
            way.y - 0.3 * (1 - near) + 0.03 * (1 - hold),
            way.z + 0.12 * (1 - near),
          ],
          0.5 - 0.12 * load,
          side * 0.2,
          side * 0.06,
        );
        // Caída de lado: as duas mãos largadas no piso, na frente do rosto.
        const slack = ease(t, 3.8, 4.25);
        if (slack === 0) return;
        const from = a.root.position.toArray();
        a.touch(
          [a.pad],
          seen(c, i ? [0.86, 0.03, -1.02] : [0.56, 0.03, -1.16]),
          mix(0.4, 0.04, slack),
          mix(side * 0.2, i ? 0.35 : 0.1, slack),
          mix(side * 0.06, -1.25, slack),
        );
        a.root.position.set(...blend(from, a.root.position.toArray(), slack));
      });
      // O cabo pende do conector e corre pelo chão até o ralo.
      plug.localToWorld(path[0].set(0, -0.07, 0.12));
      plug.localToWorld(path[1].set(0, -0.2, 0.15));
      const slackness = 0.25 * free + 0.3 * drop;
      path[1].y = Math.max(0.05, path[1].y);
      path[2].set(
        mix(path[0].x, 0.62, 0.35),
        Math.max(0.045, path[0].y * 0.42 - 0.1),
        mix(path[0].z, -2.2, 0.3) + 0.12 + slackness * 0.6,
      );
      path[3].set(0.5, 0.05, -2.05 + slackness * 0.5);
      path[4].set(0.62, 0.0, -2.2);
      curve.updateArcLengths();
      const pos = cableGeo.attributes.position;
      for (let j = 0; j <= segs; j++) {
        const q = curve.getPoint(j / segs);
        curve.getTangent(j / segs, way);
        side.set(way.y, -way.x, 0).normalize().multiplyScalar(0.034);
        up.crossVectors(way, side);
        for (let i = 0; i <= ribs; i++) {
          const a = (i / ribs) * Math.PI * 2;
          pos.setXYZ(
            j * (ribs + 1) + i,
            q.x + side.x * Math.cos(a) + up.x * Math.sin(a),
            q.y + side.y * Math.cos(a) + up.y * Math.sin(a),
            q.z + side.z * Math.cos(a) + up.z * Math.sin(a),
          );
        }
      }
      pos.needsUpdate = true;
      cableGeo.computeVertexNormals();
      const zap = [1.7, 2.6, 3.5].filter((a) => t >= a).pop() ?? -9;
      burst([0, 1.28, -2.6], t - zap, zap > 3 ? 1.5 : 0.8);
      const arc =
        Math.max(0, 1 - (t - zap) / 0.5) *
        (calm ? 0.5 : 0.6 + 0.4 * Math.sin(t * 80));
      const dead = ease(t, 3.7, 4);
      socket.color.setHex(free > 0.5 ? 0x140a06 : 0x9ff4ff);
      ambient.intensity = 0.32 - 0.16 * dead + 0.14 * soul;
      light(
        key,
        soul > 0 ? 0xbfe4f2 : 0xffe6c4,
        soul > 0 ? 22 + 14 * soul : 22 * (1 - 0.85 * dead),
        [0.3, 2.95, 0.3],
        [0.2, 0, soul > 0 ? -0.6 : -1.6],
      );
      light(fill, 0x8fe6ff, 1.1 * (1 - free) + 9 * arc, [0, 1.98, -2.3]);
      light(rim, 0xff3422, 4 + 3 * dead, [-2, 2.6, 0.4]);
      return {
        black: Math.max(
          1 - ease(t, 0, 0.6),
          0.85 * cutAt(t, 5.15, 0.2),
          ease(t, 7.3, 7.6),
        ),
        flash: calm
          ? 0.25 * hop(t, 3.66, 0.4)
          : clamp(1 - Math.abs(t - 3.75) / 0.13),
      };
    }
    // Dentro da rede.
    const fly = ease(t, 7.6, 18.9);
    burst([0, 0, 0], -1, 0);
    eye(
      c,
      [
        40 + 0.12 * Math.sin(t * 0.6),
        1.5 + 0.08 * Math.sin(t * 0.8),
        0.6 - 11.1 * fly ** 1.25,
      ],
      0,
      0,
      calm ? 0 : 0.32 * Math.sin((t - 7.6) * 0.32),
    );
    const heart = t >= 13,
      tick = Math.floor(t * 14);
    screens.forEach((scr, i) =>
      scr.draw(
        heart
          ? "h" + tick
          : i === 0
            ? "a" + Math.floor(t * 8)
            : i === 1
              ? "b" + (t > 10.4)
              : "c" + Math.floor(t * 2.5),
        (p, w, h) => {
          p.textAlign = "center";
          if (heart) {
            p.strokeStyle = "#ff5a48";
            p.lineWidth = 5;
            wave(p, w, h * 0.42, 58, -(t - 13.6) / 1.1);
            p.fillStyle = "#ff8a78";
            p.font = "bold 44px monospace";
            p.fillText("041", w / 2, h - 22);
          } else if (i === 0) {
            const r = dice(Math.floor(t * 8));
            for (let n = 0; n < 200; n++) {
              p.fillStyle = `rgba(150,230,220,${r() * 0.55})`;
              p.fillRect(r() * w, r() * h, 14 * r(), 2);
            }
          } else if (i === 1) {
            // Porta do elevador e o painel recusando.
            p.strokeStyle = "#ffb04a";
            p.lineWidth = 5;
            p.strokeRect(74, 26, 108, 150);
            p.beginPath();
            p.moveTo(128, 26);
            p.lineTo(128, 176);
            p.stroke();
            p.fillStyle = "#58c9d8";
            p.fillRect(80, 32, 44, 140);
            p.fillRect(132, 32, 44, 140);
            p.fillStyle = "#04090a";
            p.fillRect(28, 74, 200, 48);
            p.fillStyle = t > 10.4 ? "#ff4a38" : "#ffd28a";
            p.font = "bold 36px monospace";
            p.fillText(t > 10.4 ? "NEGADO" : "* * * *", 128, 111);
          } else {
            p.fillStyle = "#7de8dc";
            p.font = "bold 28px monospace";
            p.fillText("ÍRIS", w / 2, 74);
            p.fillText("CANAL ATIVO", w / 2, 112);
            if (Math.floor(t * 2.5) % 2) p.fillRect(w / 2 - 8, 132, 16, 26);
          }
        },
      ),
    );
    ambient.intensity = 0.25;
    light(key, 0x000000, 0, [40, 3, 0], [40, 1, -3]);
    light(fill, heart ? 0xff4a38 : 0x6fe8dc, 3.2, [
      40,
      1.5,
      c.position.z - 1.4,
    ]);
    light(rim, 0x3a66ff, 2, [40, 2.6, c.position.z - 5]);
    return {
      black: Math.max(
        1 - ease(t, 7.65, 8.2),
        0.8 * cutAt(t, 13, 0.08),
        ease(t, 18.65, 18.95),
      ),
    };
  };
}

// ------------------------------------------------------------ 07 · O herdeiro
function heir(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 4, 3.4, 2, -9.6, { wall: "#2b2f33", floor: "#221f1d", seed: 37 });
  const steel = k.mat(0x474d50),
    dark = k.mat(0x121314),
    gold = k.mat(0xb98a34),
    flesh = k.mat(0x5a2a24),
    rack = k.mat(0xffffff, k.rack("#ffcf6a", 6), 0x1a1a1a);
  const r = dice(77);
  // Chefes de segurança fundidos às paredes, com cabos entrando no peito.
  const bosses = Array.from({ length: 6 }, (_, i) => {
    const x = i % 2 ? 1 : -1,
      z = -0.9 - Math.floor(i / 2) * 1.55;
    k.box(rack, [x * 1.88, 1.35, z + 0.78], [0.3, 2.7, 0.6]);
    k.box(dark, [x * 1.94, 1.35, z], [0.12, 2.7, 0.96]);
    const p = k.person(
      { who: "guard", scale: 1.14, curl: 0.5 },
      [x * 1.72, 0.12, z],
      x > 0 ? -Math.PI / 2 : Math.PI / 2,
    );
    p.reach(0, 0.5 + r() * 0.5, 1.1 + r() * 0.4, 0.8);
    p.reach(1, 0.4 + r() * 0.5, 1.0 + r() * 0.5, 0.9);
    p.head.rotation.set(0.5, 0, (r() - 0.5) * 0.7);
    for (let n = 0; n < 6; n++) {
      const y = 0.9 + r() * 0.9,
        zz = z + (r() - 0.5) * 0.36;
      k.pipe(
        n % 2 ? flesh : dark,
        [
          [x * 1.9, y + 0.5, zz + (r() - 0.5) * 0.5],
          [x * (1.36 + r() * 0.1), y + 0.25, zz],
          [x * 1.62, y, z + (r() - 0.5) * 0.2],
        ],
        0.018 + r() * 0.018,
        undefined,
        7,
      );
    }
    return p;
  });
  // O Coração: lustre de cabos sobre a cadeira.
  const Z = -7.4;
  k.rod(steel, [0, 0.07, Z], 1.1, 0.14);
  k.rod(dark, [0, 0.17, Z], 0.8, 0.08);
  const glow = k.glow(0xffd27a);
  k.put(k.ball, glow, [0, 3.2, Z], [0.34, 0.2, 0.34]).castShadow = false;
  const cords = k.group();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2,
      q = 0.9 + r() * 0.9;
    k.pipe(
      i % 3 ? dark : gold,
      [
        [Math.cos(a) * 0.2, 3.1, Z + Math.sin(a) * 0.2],
        [Math.cos(a) * q * 0.6, 2.35 + r() * 0.3, Z + Math.sin(a) * q * 0.6],
        [Math.cos(a) * q, 3.3, Z + Math.sin(a) * q],
      ],
      0.018 + r() * 0.02,
      cords,
      7,
    );
  }
  bake(cords);
  // O lustre não risca sombra no rosto dela.
  for (const o of cords.children) o.castShadow = false;
  const chair = k.group(undefined, [0, 0.2, Z - 0.12]);
  k.box(steel, [0, 0.26, 0], [0.6, 0.5, 0.56], undefined, chair);
  k.box(dark, [0, 1.0, -0.32], [0.62, 1.3, 0.12], undefined, chair);
  for (const x of [-0.36, 0.36])
    k.box(steel, [x, 0.56, 0], [0.1, 0.1, 0.6], undefined, chair);
  bake(chair);
  // Fechadura na ponta do braço esquerdo do trono, o esquerdo dela: a chave fica na
  // mesma mão que a recebeu.
  const LOCK: Vec = [0.36, 0.835, Z + 0.13];
  k.box(steel, [LOCK[0], LOCK[1] - 0.05, LOCK[2]], [0.13, 0.1, 0.13]);
  k.rod(gold, [LOCK[0], LOCK[1] + 0.004, LOCK[2]], 0.034, 0.016);
  const latch = k.glow(0xff3018);
  k.box(latch, [LOCK[0], LOCK[1] - 0.045, LOCK[2] + 0.067], [0.07, 0.014, 0.004]);
  const girl = k.person({ who: "first" }, [0, 0.2, Z + 0.84]);
  const queen = k.person(
    { who: "first", lit: { right: 0xffc24a, left: 0xffc24a } },
    [0, 0.2, Z + 0.02],
  );
  queen.sit();
  queen.hips.position.y = 0.58;
  // Cabos que descem por trás dela e entram na nuca e nos ombros.
  const drops = Array.from({ length: 7 }, (_, i) => {
    const u = (i - 3) / 3;
    const g = k.group(undefined, [0, 0, 0]);
    k.pipe(
      i % 2 ? dark : gold,
      [
        [u * 0.62, 1.9, Z - 0.05],
        [u * 0.42, 1.0, Z - 0.17],
        [u * 0.24, 0.36, Z - 0.17],
        [u * 0.14, 0.1 - 0.05 * Math.abs(u), Z - 0.02],
      ],
      0.015,
      g,
      7,
    ).castShadow = false;
    return g;
  });
  const hand = k.arm({ who: "cael", right: true });
  c.add(hand.root);
  hand.root.traverse((o) => (o.castShadow = false));
  const { g: master, ember } = masterKey(k);
  const v = new T.Vector3(),
    bow = new T.Vector3(),
    fist = new T.Vector3(),
    upright = new T.Vector3(0, 1, 0),
    /** Onde ela fecha a mão: no meio da haste, abaixo da argola. */
    HELD = 0.092;
  return (t, calm) => {
    const go = WALK.heart(t) / 6.65,
      kneel = ease(t, 7.4, 8.4),
      sit = t >= 13.3;
    eye(
      c,
      [
        breath(t * 0.6, calm),
        1.68 -
          0.22 * kneel -
          0.1 * ease(t, 13.4, 15) +
          breath(t, calm) +
          (calm ? 0 : gait(6.65 * go, 0.018)),
        mix(1.2, Z + 1.95, go) - 0.35 * ease(t, 13.5, 18.5),
      ],
      (calm ? 0.4 : 1) *
        (0.85 * (ease(t, 0.8, 1.7) - ease(t, 2.4, 3.2)) -
          0.85 * (ease(t, 2.9, 3.7) - ease(t, 4.8, 5.8))),
      -0.03 - 0.05 * kneel - 0.06 * ease(t, 13.3, 13.4) + 0.12 * ease(t, 15.8, 17),
      0,
    );
    // Um a um, os olhos acendem quando ele passa; no fim, todos juntos.
    bosses.forEach((p, i) => {
      const on = Math.max(
        ease(t, 1.3 + i * 0.62, 1.5 + i * 0.62) * (sit ? 0.4 : 1),
        ease(t, 17, 17.2),
      );
      p.mood!.lamp.setScalar(0.06 + 1.7 * on);
      p.head.rotation.x = 0.5 - 0.42 * on;
      p.head.rotation.y = 0.35 * on * (i % 2 ? 1 : -1);
      p.breathe(1, 1, 1 + 0.04 * Math.sin(t * 1.4 + i));
    });
    // A mão dourada mostra a chave pendurada pela argola, entre o indicador e o
    // polegar. Ela fecha a mão na haste; só então ele solta e recolhe o braço.
    const offer = ease(t, 7.6, 8.7),
      reach = ease(t, 9.2, 10.15),
      close = ease(t, 10.1, 10.45),
      let_go = ease(t, 10.6, 10.85),
      leave = ease(t, 10.85, 12),
      lift = ease(t, 11.2, 12.2);
    c.updateMatrixWorld();
    bow.set(0.085, mix(-0.62, -0.115, offer), -0.66);
    hand.curl(mix(0.74, 0.35, let_go), mix(0.47, 0.18, let_go), mix(0.56, 0.2, let_go));
    hand.touch(
      [hand.point, hand.press],
      [
        bow.x + 0.05 * leave,
        bow.y + 0.034 + 0.03 * let_go - 0.6 * leave,
        bow.z + 0.02 * let_go + 0.2 * leave,
      ],
      0.2,
      0.42,
      -0.4,
    );
    // Pende e balança até ela segurar.
    const sway = calm ? 0 : 0.22 * Math.exp(-(t - 8.2) * 0.9) * Math.sin(t * 6.5) * offer;
    bow.applyMatrix4(c.matrixWorld);
    girl.root.visible = !sit;
    queen.root.visible = sit;
    girl.reach(1, 0.1 + 0.5 * reach, 0.03, 0.15 + 0.6 * reach);
    girl.reach(0, 0.05, 0.06, 0.1);
    girl.head.rotation.x = 0.3 * ease(t, 8.8, 9.6);
    girl.head.rotation.y = 0.12 * ease(t, 8.8, 9.6);
    girl.root.rotation.y = Math.PI * 0.9 * ease(t, 12.3, 13.2);
    girl.grab(1, mix(0.16, 0.9, close), undefined, mix(0.1, 0.92, close));
    if (!sit) {
      // Da mão dele até o peito dela.
      fist.copy(bow).y -= HELD;
      girl.root.updateMatrixWorld(true);
      girl.root.localToWorld(v.set(0.1, 1.2, 0.27));
      fist.lerp(v, lift);
      // Aberta, a mão chega por trás da haste e só depois encosta.
      v.copy(fist).z -= 0.05 * (1 - ease(t, 9.9, 10.2));
      girl.grasp(1, v, upright, reach);
      master.position.copy(fist).y += HELD;
      master.rotation.set(sway * (1 - close), 0.35, sway * 0.6 * (1 - close));
      master.visible = t > 7.5;
    } else {
      // Sentada, ela gira a chave na fechadura do trono: as portas trancam.
      const push = ease(t, 13.7, 14.3),
        turn = ease(t, 15.15, 15.6);
      master.visible = true;
      master.position.set(LOCK[0], LOCK[1] + mix(0.215, 0.165, push), LOCK[2]);
      master.rotation.set(0, 0.35 - 1.45 * turn, 0);
      queen.grab(1, 0.9, 0.9, 0.92);
      v.copy(master.position).y -= 0.045;
      queen.reach(1, 0.62, 0.12, 0.75);
      queen.grasp(1, v, upright, 1, [0.9 - 0.5 * turn, -1, -0.25 + 0.3 * turn]);
      latch.color.setHex(turn > 0.9 ? 0xffb43a : 0xff3018);
    }
    ember.color.setRGB(1.25, 0.62 + 0.12 * Math.sin(t * 3), 0.2);
    const plugIn = ease(t, 14.4, 16.6);
    queen.reach(0, 0.62, 0.12, 0.75);
    queen.head.rotation.x = 0.55 * (1 - ease(t, 16.7, 17.3));
    drops.forEach((g, i) => {
      g.visible = t > 13.3;
      const last = 15.6 + i * 0.16;
      g.position.y = mix(2.2, 1.22, ease(t, 14.2 + i * 0.12, last));
      // Desce afastado da cabeça e só no fim crava.
      g.position.z = -0.14 * (1 - ease(t, last - 0.12, last + 0.08));
    });
    const lit = ease(t, 16.8, 17.3);
    glow.color.setRGB(1.2 + 0.5 * lit, 0.85 + 0.1 * lit, 0.42 - 0.3 * lit);
    ambient.intensity = 0.24;
    // De longe é um poço de luz sob o lustre; de perto vem de frente, para a
    // franja não riscar sombra no rosto dela.
    light(
      key,
      0xffdc94,
      mix(44, 26, go) - 6 * plugIn,
      [0.5 * go, mix(3, 2.35, go), Z + mix(0.9, 2.5, go)],
      [0, mix(0.7, 1.15, go), Z + 0.35],
    );
    light(fill, 0xffe2b0, 1.9 * (1 - 0.45 * go) + 0.4 * offer, [
      0.3 - 0.5 * Math.sin(c.rotation.y),
      1.9,
      c.position.z - 0.25,
    ]);
    light(rim, 0xff2a16, 9 + 9 * lit, [0, 2.5, mix(-1.4, -4.2, go)]);
    return {
      black: Math.max(
        1 - ease(t, 0, 0.9),
        cutAt(t, 13.3, 0.16),
        ease(t, 19.4, 19.75),
      ),
    };
  };
}

export const sets = [signature, tank, triage, mirror, tags, bridge, heir];
