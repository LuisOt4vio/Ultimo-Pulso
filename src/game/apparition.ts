import * as T from "three";
import { dress, moves, type Dressed } from "./apparitionCloset";
import {
  blankPose,
  blend,
  landings,
  planted,
  sample,
  type Library,
  type MoveName,
} from "./apparitionMoves";
import type { Rig, Side } from "./apparitionRig";
import { spell } from "./apparitionSkin";
import { taps, type Body } from "./haunts";
import type { Figure, Haunt } from "./spirit";

// Uma assombração de carne e osso: um corpo de public/sustos movido por atores
// gravados, com os ajustes que fazem cada um deles errado do seu jeito.

/** Fração do ciclo em que cada mão ou pé do engatinhar bate, e metros por ciclo. */
export const CRAWL_BEATS = [0, 0.27, 0.5, 0.78] as const;
export const CRAWL = 1;
/** Quanto do ciclo cada mão ou pé fica apoiado. */
const HELD = 0.56;

type Way = {
  /** Respiração de quem está parado. */
  idle: MoveName;
  /** Andares, do mais lento ao mais rápido, e de que `run` a que `run` cada um entra. */
  gaits: readonly (readonly [MoveName, number, number])[];
  /** Metros por ciclo para quem só quer saber o tamanho do passo. */
  stride: number;
  /** Altura em pé, em relação ao modelo. */
  tall: number;
};
const WAYS: Record<Body, Way> = {
  girl: { idle: "respiraF", gaits: [["corre", 0, 0.1]], stride: 3, tall: 0.94 },
  husk: { idle: "tonto", gaits: [["dispara", 0, 0.1]], stride: 3.5, tall: 1.04 },
  doctor: { idle: "respiraM", gaits: [["arrasta", 0, 0.3]], stride: 1.8, tall: 1.04 },
  hooded: { idle: "tonto", gaits: [["cambaleia", 0, 0.3]], stride: 2, tall: 1 },
  double: {
    idle: "respiraF",
    gaits: [
      ["passo", 0, 0.12],
      ["trote", 0.24, 0.42],
      ["corre", 0.5, 0.78],
    ],
    stride: 2.6,
    tall: 1,
  },
};
const clamp = T.MathUtils.clamp,
  ease = T.MathUtils.smoothstep,
  /** Espasmo raro: fica quieto e, de repente, um tranco. */
  tic = (t: number, seed: number) =>
    Math.max(0, Math.sin(t * 2.1 + seed * 7) * Math.sin(t * 0.77 + seed) - 0.72) * 3.5;

/** Um pé no mundo: onde pousou e quanto a pose gravada está longe dali. */
type Foot = { side: Side; bit: number; on: boolean; spot: T.Vector3; slip: T.Vector3 };

export function apparition(kind: Body): Figure & {
  /** Busca os arquivos; resolve com o corpo montado, ainda sem ter sido desenhado. */
  load(): Promise<Dressed>;
  ready: boolean;
} {
  const way = WAYS[kind],
    root = new T.Group(),
    skin = spell(),
    face = new T.Object3D(),
    feet: Foot[] = (
      [
        ["L", 1],
        ["R", 2],
      ] as const
    ).map(([side, bit]) => ({
      side,
      bit,
      on: false,
      spot: new T.Vector3(),
      slip: new T.Vector3(),
    }));
  root.name = kind;
  root.visible = false;
  root.scale.setScalar(way.tall);
  root.add(face);
  face.position.set(0, kind === "girl" ? 1.25 : 1.6, 0.1);

  let body: Dressed | undefined,
    lib: Library | undefined,
    now = blankPose(1),
    other = blankPose(1),
    /** O ciclo do andar, que só cresce; a parte inteira conta as voltas. */
    phase = 0,
    beat = 0,
    last: number | undefined,
    before = 0,
    fresh = true;

  /** A pose gravada: respira parado, anda com o chão que passou. */
  function act(h: Haunt) {
    const { rig } = body!,
      { gaits } = way,
      still = blankTime(h, way.idle),
      go = h.frozen ? 1 : clamp(h.run / gaits[0][2], 0, 1);
    sample(lib!, way.idle, still, now);
    scaled(rig, way.idle, now);
    // Quanto cada andar pesa e, daí, quantos metros tem a passada.
    let stride = stepOf(rig, gaits[0][0]),
      main: MoveName = gaits[0][0];
    for (const [name, from, to] of gaits.slice(1)) {
      const w = ease(h.run, from, to);
      stride += (stepOf(rig, name) - stride) * w;
      if (w > 0.5) main = name;
    }
    const moved = last === undefined || Math.abs(h.travel - last) > 2 ? 0 : h.travel - last,
      was = phase;
    last = h.travel;
    phase += moved / stride;
    beat += landings(lib!.moves[main], Math.min(was, phase), Math.max(was, phase));
    if (go <= 0) return 3;
    sample(lib!, gaits[0][0], phase, other);
    scaled(rig, gaits[0][0], other);
    for (const [name, from, to] of gaits.slice(1)) {
      const w = ease(h.run, from, to);
      if (w <= 0) continue;
      blend(other, scaled(rig, name, sample(lib!, name, phase, spare)), w);
    }
    blend(now, other, go * go * (3 - 2 * go));
    return go > 0.5 ? planted(lib!.moves[main], phase) : 3;
  }
  let spare = blankPose(1);
  const blankTime = (h: Haunt, name: MoveName) => {
      const { n, hz } = lib!.moves[name];
      return h.calm ? 0.2 : ((h.age + 3) * hz) / (n - 1);
    },
    stepOf = (rig: Rig, name: MoveName) => {
      const move = lib!.moves[name];
      return (move.avanco * rig.leg) / move.perna;
    },
    /** A altura do quadril do ator, na perna desta pessoa. */
    scaled = (rig: Rig, name: MoveName, pose: typeof now) => {
      const k = rig.leg / lib!.moves[name].perna;
      for (let i = 0; i < 3; i++) pose.at[i] *= k;
      return pose;
    };

  /** Veste a pose gravada. Os ombros voltam ao lugar: `steer` os tira dele. */
  function wear(turn: Float32Array) {
    targets.forEach((bone, i) => bone?.quaternion.fromArray(turn, i * 4));
    for (const { name } of SHOULDERS) body!.rig.home(name);
  }
  /** Firma o pé que está no chão no lugar do mundo em que ele pousou. */
  function plant(h: Haunt, down: number, dt: number) {
    const { rig } = body!;
    root.updateMatrix();
    inverse.copy(root.matrix).invert();
    const soles = body!.rig.ankle,
      toes = toeAt;
    for (const foot of feet) {
      const { side, spot, slip } = foot,
        ankle = rig.at(`${side}_Foot`, c1),
        toe = rig.at(`${side}_Toe0`, c2).y,
        held = !!(down & foot.bit);
      // A sola encosta: nem dentro do piso, nem boiando.
      const gap = Math.min(ankle.y - soles, toe - toes);
      c3.copy(ankle);
      if (held || gap < 0) c3.y -= gap;
      if (held) {
        if (!foot.on) {
          foot.on = true;
          spot.copy(c3).add(slip).applyMatrix4(root.matrix);
        }
        slip.copy(spot).applyMatrix4(inverse).sub(c3).setY(0);
        // Ela foi posta em outro lugar: o pé vai junto.
        if (slip.length() > (h.lean ? 0.42 : 0.26)) {
          slip.set(0, 0, 0);
          spot.copy(c3).applyMatrix4(root.matrix);
        }
      } else {
        foot.on = false;
        slip.multiplyScalar(Math.exp(-dt * 13));
      }
      c3.add(slip);
      if (c3.distanceToSquared(ankle) < 1e-7) continue;
      const flat = rig.turn(`${side}_Foot`, r1);
      // O joelho continua no plano em que o ator o dobrou.
      rig.at(`${side}_Calf`, c4).sub(rig.at(`${side}_Thigh`, c5));
      c4.addScaledVector(c5.copy(ankle).sub(c5).normalize(), -c4.dot(c5)).addScaledVector(AHEAD, 0.02);
      rig.reach([`${side}_Thigh`, `${side}_Calf`, `${side}_Foot`], c3, c4);
      rig.set(`${side}_Foot`, flat);
    }
  }
  let toeAt = 0;

  /**
   * Vira a cabeça (e, se não basta, o tronco) para `yaw`. Os ombros ficam onde
   * estavam: no Bip01 as clavículas saem do pescoço.
   */
  function face2(yaw: number, pitch: number, tilt: number, firm = 0.9) {
    const { rig } = body!,
      over = Math.sign(yaw) * Math.max(0, Math.abs(yaw) - 1.15),
      trunk = yaw * 0.12 + over * 0.88;
    for (const name of ["Spine", "Spine1", "Spine2"]) rig.nudge(name, 0, trunk / 3, 0);
    steer(
      r2.setFromEuler(e1.set(-pitch * 0.45, trunk + (yaw - trunk) * 0.45, tilt * 0.4, "YXZ")),
      r3.setFromEuler(e1.set(-pitch, yaw, tilt, "YXZ")),
      firm,
    );
  }
  function steer(neck: T.Quaternion, head: T.Quaternion, firm: number) {
    const { rig } = body!;
    for (const k of SHOULDERS) {
      rig.at(k.name, k.at);
      rig.turn(k.name, k.turn);
    }
    rig.set("Neck", neck.multiply(rig.rest("Neck")), firm);
    rig.set("Head", head.multiply(rig.rest("Head")), firm);
    for (const k of SHOULDERS) {
      rig.move(k.name, k.at);
      rig.set(k.name, k.turn);
    }
  }
  /** Os olhos acham o jogador antes da cabeça. */
  function eyes(goal: T.Vector3 | undefined, t: number, calm: boolean) {
    const { rig } = body!;
    for (const name of ["LEye", "REye"]) rig.relax(name);
    if (!goal) return;
    rig.turn("Head", r1).multiply(r2.copy(rig.rest("Head")).invert());
    rig.at("LEye", c1).add(rig.at("REye", c2)).multiplyScalar(0.5);
    c2.copy(goal).sub(c1).applyQuaternion(r2.copy(r1).invert());
    const dart = calm ? 0 : Math.sin(Math.floor(t * 2.7) * 12.9) * 0.02,
      yaw = clamp(Math.atan2(c2.x, c2.z), -0.5, 0.5) + dart,
      pitch = clamp(Math.atan2(c2.y, Math.hypot(c2.x, c2.z)), -0.32, 0.32);
    r3.setFromEuler(e1.set(-pitch, yaw, 0, "YXZ"));
    // Do espaço da cabeça para o do corpo.
    r2.copy(r1).multiply(r3).multiply(r1.invert());
    for (const name of ["LEye", "REye"]) rig.push(name, r2);
  }
  /** Boca, testa e pálpebras. `gape` até 1 é de gente; até 2, o queixo solta. */
  function mask(gape: number, grin: number, brow: number, h: Haunt) {
    const { rig, mood } = body!,
      open = clamp(gape, 0, 1),
      past = clamp(gape - 1, 0, 1),
      jaw = rig.relax("MJaw");
    jaw.quaternion.multiply(r1.setFromAxisAngle(FRONT, 0.14 * past + 0.04 * open));
    // Olhos arregalados: as pálpebras recuam e sobra branco em volta.
    if (kind !== "hooded") {
      rig.turn("Head", r2).multiply(r3.copy(rig.rest("Head")).invert());
      for (const [lid, up] of LIDS) {
        rig.relax(lid);
        if (past > 0) rig.move(lid, rig.at(lid, c1).add(c2.set(0, up * past, 0).applyQuaternion(r2)));
      }
    }
    mood("boca", open * (1 - 0.5 * past));
    // Na menina a boca abre demais, mas ainda é a dela.
    mood("grito", clamp(gape * 0.9 - 0.45, 0, kind === "girl" ? 0.75 : 1.05));
    mood("falaO", 0.35 * past);
    skin.suck.value = kind === "hooded" ? clamp(gape * 0.62, 0, 1) : 1;
    mood("olhosFundos", 0.6 + 0.4 * past);
    for (const s of ["E", "D"]) {
      // A cópia tem um sorriso só dela, largo demais, que não se soma a este.
      mood("sorri" + s, kind === "double" ? 0 : grin);
      mood("triste" + s, (kind === "girl" ? 0.1 : 0.55) * open * (1 - grin));
      mood("testaBaixa" + s, clamp(-brow, 0, 1));
      mood("aperta" + s, kind === "double" || kind === "girl" ? 0 : 0.25 * past);
    }
    mood("sorrisoLargo", kind === "double" ? grin : 0);
    mood("testaSobe", clamp(brow, 0, 1));
    // A cópia pisca como gente; os outros, nunca.
    const shut = kind === "double" && !h.calm && !gape ? ease(Math.sin(h.age * 1.9 + 2), 0.985, 0.997) : 0;
    for (const s of ["E", "D"]) mood("pisca" + s, shut);
  }

  /** De pé: parada, andando, correndo ou espiando. */
  function upright(h: Haunt, dt: number) {
    const { rig } = body!,
      { calm, age: t } = h,
      down = act(h),
      { turn, at } = now;
    wear(turn);
    const going = h.frozen ? 1 : clamp(h.run * 3, 0, 1),
      still = 1 - going,
      lean = h.lean ?? 0,
      odd = h.odd ?? 0,
      fit = calm ? 0 : h.fit,
      hips = rig.get("");
    hips.position.fromArray(at).multiplyScalar(0.01 / rig.person.scale.x);

    // ── O que cada um tem de errado ─────────────────────────────────────
    let hunch = 0,
      nod = 0,
      loll = 0;
    if (kind === "husk") {
      hunch = 0.62 * still + 0.25 * going;
      hips.position.y -= (0.1 * still + 0.03 * going) / rig.person.scale.x;
      loll = 0.16 * still + 0.1 * Math.sin(t * 0.9) * still;
    } else if (kind === "doctor") {
      hunch = 0.03;
      loll = 0.05;
      // Ereto demais: quem respira é só o peito.
      nod = 0.05;
    } else if (kind === "hooded") {
      hunch = 0.2 + 0.05 * Math.sin(t * 2.3) * +!calm;
      loll = 0.22;
      nod = 0.16;
    } else if (kind === "girl") {
      hunch = 0.06 * still;
      nod = 0.2 * still;
      loll = 0.1 * still;
    }
    for (const [name, k] of [
      ["Spine", 0.3],
      ["Spine1", 0.35],
      ["Spine2", 0.35],
    ] as const)
      rig.nudge(
        name,
        hunch * k + 0.1 * fit * Math.sin(t * 71),
        // As pernas continuam vindo e o tronco fica para trás, torcido.
        odd * 0.8 * k * Math.sin(Math.floor(t * 5) * 2.4),
        -0.66 * lean * k + odd * 0.3 * k,
      );
    if (lean) {
      // Espiar sai do tornozelo para cima: o quadril vai um pouco junto.
      hips.position.x += (0.1 * lean) / rig.person.scale.x;
    }

    const goal = h.eye && inside(h.eye),
      headAt = rig.at("Head", c6),
      pitch = goal
        ? clamp(Math.atan2(goal.y - headAt.y - 0.08, Math.hypot(goal.x - headAt.x, goal.z - headAt.z)), -0.6, 0.7)
        : 0,
      // No estalo a cabeça tomba de um lado só, cada um com o seu tanto.
      snap = { girl: 0.95, husk: 0.8, doctor: 0.3, hooded: 0.55, double: 0.6 }[kind] * h.gape,
      jitter = h.gape > 0.9 && !calm ? 0.03 * Math.sin(t * 47) : 0;
    face2(
      h.gaze * (1 - 0.15 * odd),
      pitch - nod * (1 - h.gape),
      loll * (1 - h.gape) + snap - 0.2 * lean + jitter + 0.5 * fit * Math.sin(t * 67),
      kind === "double" ? 0.7 + 0.3 * h.gape : 0.92,
    );
    if (goal || h.gaze) eyes(goal, t, calm);

    if (kind === "husk" && going < 1) {
      // Braços compridos pendurados à frente, quase nos joelhos.
      for (const [side, s] of SIDES) {
        const swing = calm ? 0 : 0.02 * Math.sin(t * 0.9 + s);
        rig.at(`${side}_UpperArm`, c1);
        c2.set(c1.x + s * 0.02, c1.y - rig.arm * 0.97, c1.z + 0.1 + swing);
        c3.copy(rig.at(`${side}_Hand`, c4)).lerp(c2, still);
        rig.reach([`${side}_UpperArm`, `${side}_Forearm`, `${side}_Hand`], c3, c4.set(s * 0.6, 0, -1));
        rig.palm(side, c1.set(0, -1, 0.12), c2.set(-s, 0, -0.3), still);
        rig.curl(side, 0.42, 0.5, calm ? 0 : tic(t, s));
      }
    }
    if (kind === "hooded" && !h.grip && !calm)
      for (const [side, s] of SIDES) rig.curl(side, 0.3, 0.3, tic(t, s + 2));
    if (odd) {
      // Um braço esquece de balançar e o outro dobra para o lado errado.
      rig.at("L_UpperArm", c1);
      rig.reach(
        ["L_UpperArm", "L_Forearm", "L_Hand"],
        c2.copy(rig.at("L_Hand", c3)).lerp(c4.set(c1.x + 0.06, c1.y - rig.arm * 0.99, c1.z - 0.1), odd),
        c4.set(0.2, 0, -1),
      );
      rig.nudge("R_Forearm", 0, 0, -0.9 * odd);
      rig.nudge("R_Hand", 0.9 * odd, 0, 0);
    }
    plant(h, down, dt);
    if (h.grip && lean) hold(h, lean);

    // ── Rosto ────────────────────────────────────────────────────────────
    if (kind === "hooded") {
      // Puxa o ar e o saco entra na boca; solta e ele estufa.
      const pull = calm ? 0.3 : 0.5 + 0.5 * Math.sin(t * 2.3);
      mask(0.15 + 0.35 * pull + h.gape, 0, 0, h);
    } else
      mask(
        Math.min(1.6, h.gape * 1.25 + 0.5 * fit + (kind === "husk" ? 0.35 : kind === "girl" ? 0.25 * going : 0)),
        kind === "girl" ? 0.5 * still * (1 - h.gape) : kind === "double" ? 0.5 * odd : 0,
        kind === "husk" ? -0.7 : kind === "girl" ? 0.8 : 0.25 + 0.6 * h.gape,
        h,
      );
  }
  /** A mão do lado de fora agarra a quina, com os dedos dando a volta. */
  function hold(h: Haunt, lean: number) {
    const { rig } = body!,
      s = Math.sign(lean),
      side: Side = s > 0 ? "L" : "R",
      w = clamp(Math.abs(lean) * 1.6, 0, 1);
    rig.at(`${side}_Hand`, c1).lerp(c2.fromArray(h.grip!), w);
    rig.reach([`${side}_UpperArm`, `${side}_Forearm`, `${side}_Hand`], c1, c2.set(s * 0.5, -0.85, -0.5));
    // Palma na parede do corredor, dedos para o lado do jogador.
    rig.palm(side, c1.set(-s * 0.08, 0.28, 1), c2.set(-s, 0, 0), w);
    rig.curl(side, 0.12, 1, h.calm ? 0 : 0.35 * Math.max(0, Math.sin(h.age * 5.1)) ** 6);
  }

  /** Barriga no chão, cotovelos para cima, cabeça virada para trás. */
  function prone(h: Haunt) {
    const { rig } = body!,
      { calm, age: t } = h,
      cycle = h.travel / CRAWL,
      wave = Math.sin(cycle * Math.PI * 2),
      go = clamp(h.run, 0, 1),
      fit = calm ? 0 : h.fit;
    if (last !== undefined && Math.abs(h.travel - last) < 2)
      beat += taps(Math.min(last, h.travel), Math.max(last, h.travel), CRAWL, CRAWL_BEATS);
    last = h.travel;
    rig.reset();
    const hips = rig.get(""),
      breath = calm ? 0 : Math.sin(t * 2.6);
    hips.position
      .set(0.05 * go * wave, 0.45 + 0.02 * go * Math.sin(cycle * Math.PI * 4) + 0.006 * breath, -0.3)
      .multiplyScalar(1 / rig.person.scale.x);
    rig.set("", r1.setFromEuler(e1.set(1.36, 0.1 * go * wave, 0.13 * go * wave, "YXZ")).multiply(rig.rest("")));
    rig.nudge("Spine", 0.16, 0, 0);
    rig.nudge("Spine1", 0.14 + 0.02 * breath, -0.12 * go * wave, 0);
    rig.nudge("Spine2", -0.1, -0.12 * go * wave, 0);

    // A cabeça dobra para trás até achar o jogador; no estalo, dá a volta.
    const goal = h.eye && inside(h.eye),
      headAt = rig.at("Head", c6),
      yaw = h.gaze,
      pitch = goal
        ? clamp(Math.atan2(goal.y - headAt.y, Math.hypot(goal.x - headAt.x, goal.z - headAt.z)), -0.5, 0.75)
        : 0.1;
    steer(
      r2.setFromEuler(e1.set(0.62 - pitch * 0.5, yaw * 0.4, 0.3 * h.gape, "YXZ")),
      r3.setFromEuler(
        e1.set(-pitch, yaw, 1.25 * h.gape + 0.06 * Math.sin(t * 3) + 0.3 * fit * Math.sin(t * 61), "YXZ"),
      ),
      1,
    );
    eyes(goal, t, calm);

    LIMBS.forEach(([side, arm, out, z, upper, lower, tip], i) => {
      // Apoiado, a mão fica onde está e o corpo passa por cima dela; no ar, um bote.
      const s = side === "L" ? 1 : -1,
        u = (((cycle - CRAWL_BEATS[i]) % 1) + 1) % 1,
        on = u < HELD,
        k = on ? u / HELD : (u - HELD) / (1 - HELD),
        reach = CRAWL * HELD * 0.5,
        dz = on ? reach * (1 - 2 * k) : reach * (2 * (k * k * (3 - 2 * k)) - 1),
        air = on ? 0 : Math.sin(Math.PI * k),
        up = 0.17 * air * (0.35 + 0.65 * go);
      c1.set(s * out, (arm ? 0.04 : rig.ankle * 0.8 + 0.1) + up, z + dz);
      // Cotovelo e joelho acima das costas, como pata de aranha.
      rig.reach([upper, lower, tip], c1, arm ? c2.set(s * 0.9, 1, -0.5) : c2.set(s * 0.95, 1, 0.45));
      if (arm) {
        rig.palm(side, c2.set(s * 0.35, -0.02 - 0.6 * air, 1), c3.set(0, -1, 0));
        rig.curl(side, 0.06 + 0.4 * air, 1.2);
      } else {
        // Na ponta dos pés, calcanhar no ar.
        rig.set(tip, r1.setFromEuler(e1.set(0.75, s * 0.5, 0, "YXZ")).multiply(rig.rest(tip)));
      }
    });
    mask(Math.min(1.9, 0.4 + 1.3 * h.gape + fit), 0, -1, h);
  }

  /** O bote: a cabeça encara a lente, as mãos entram no quadro. */
  function pounce(h: Haunt) {
    const { rig } = body!,
      b = h.blow!;
    sample(lib!, way.idle, blankTime(h, way.idle), now);
    scaled(rig, way.idle, now);
    wear(now.turn);
    rig.get("").position.fromArray(now.at).multiplyScalar(0.01 / rig.person.scale.x);
    for (const name of ["Spine", "Spine1", "Spine2"]) rig.nudge(name, b.hunch / 3, 0, 0);
    // O tronco acompanha um pouco da virada da cabeça; o pescoço, metade.
    e1.setFromQuaternion(b.head, "YXZ");
    const far = Math.sign(e1.y) * Math.max(0, Math.abs(e1.y) - 1.3);
    for (const name of ["Spine", "Spine1", "Spine2"]) rig.nudge(name, 0, far / 3, 0);
    r2.setFromEuler(e2.set(e1.x * 0.4, far + (e1.y - far) * 0.5, e1.z * 0.42, "YXZ"));
    steer(r2, r3.copy(b.head), 1);
    for (const name of ["LEye", "REye"]) rig.relax(name);
    locate();
    SIDES.forEach(([side, s], i) => {
      const g = b.hands[1 - i];
      if (g.on <= 0) return;
      c1.copy(g.at).add(face.position);
      // O alvo é o meio da palma; o punho fica um palmo antes, contra os dedos.
      c1.addScaledVector(c2.copy(g.fingers).normalize(), -0.085 * (rig.arm / 0.55));
      c3.copy(rig.at(`${side}_Hand`, c4)).lerp(c1, g.on);
      rig.reach(
        [`${side}_UpperArm`, `${side}_Forearm`, `${side}_Hand`],
        c3,
        c4.set(s * 0.9, -0.7, -0.35),
      );
      rig.palm(side, c5.copy(g.fingers), c4.copy(g.palm), g.on);
      rig.curl(side, g.curl, 1);
    });
    mask(b.gape, b.grin, b.brow, h);
  }

  /** Põe `face` no meio do rosto, acompanhando a cabeça. */
  function locate() {
    body!.rig.point("Head", body!.face, face.position);
    body!.rig
      .turn("Head", face.quaternion)
      .multiply(r1.copy(body!.rig.rest("Head")).invert());
  }
  const inverse = new T.Matrix4(),
    /** Os ossos, na ordem em que o arquivo de movimentos os guarda. */
    targets: (T.Object3D | undefined)[] = [];
  /** Um ponto do mundo no espaço do corpo. */
  function inside(p: { x: number; y: number; z: number }) {
    root.updateMatrix();
    return goalAt.set(p.x, p.y, p.z).applyMatrix4(inverse.copy(root.matrix).invert());
  }

  const figure = {
    root,
    face,
    stride: way.stride,
    ink: skin.ink,
    front: skin.front,
    lit: skin.lit,
    // Sem tela (nos testes) não há arquivo para esperar.
    ready: typeof document === "undefined",
    span: kind === "girl" ? 0.06 : 0.068,
    get beats() {
      return beat;
    },
    begin() {
      phase = beat = before = 0;
      last = undefined;
      fresh = true;
      for (const foot of feet) {
        foot.on = false;
        foot.slip.set(0, 0, 0);
      }
    },
    pose(h: Haunt) {
      skin.fade.value = h.fade;
      skin.pale.value = h.pale;
      skin.gleam.value = h.blow ? 0.25 : 1 + 0.6 * h.gape;
      if (!body || !lib) return;
      const dt = fresh ? 0 : clamp(h.age - before, 0, 0.1);
      before = h.age;
      fresh = false;
      if (h.blow) pounce(h);
      else {
        if (h.crawl) prone(h);
        else upright(h, dt);
        locate();
      }
    },
    async load() {
      const [dressed, read] = await Promise.all([dress(kind, skin), moves()]);
      lib = read;
      now = blankPose(read.bones.length);
      other = blankPose(read.bones.length);
      spare = blankPose(read.bones.length);
      for (const name of read.bones)
        targets.push(
          dressed.rig.has(name.replace(/^Bip01_?/, ""))
            ? dressed.rig.get(name.replace(/^Bip01_?/, ""))
            : undefined,
        );
      toeAt = dressed.rig.at("L_Toe0", new T.Vector3()).y;
      figure.span = dressed.size;
      root.add(dressed.person, ...dressed.meshes);
      body = dressed;
      return dressed;
    },
  };
  return figure;
}

const LIDS = [
    ["LEyeBlinkTop", 0.0045],
    ["REyeBlinkTop", 0.0045],
    ["LEyeBlinkBottom", -0.0025],
    ["REyeBlinkBottom", -0.0025],
  ] as const,
  SIDES = [
    ["L", 1],
    ["R", -1],
  ] as const,
  SHOULDERS = ["L_Clavicle", "R_Clavicle"].map((name) => ({
    name,
    at: new T.Vector3(),
    turn: new T.Quaternion(),
  })),
  /** Lado, se é braço, afastamento, adiante, e os três ossos. */
  LIMBS = [
    ["L", true, 0.44, 0.5, "L_UpperArm", "L_Forearm", "L_Hand"],
    ["R", false, 0.44, -0.34, "R_Thigh", "R_Calf", "R_Foot"],
    ["R", true, 0.44, 0.5, "R_UpperArm", "R_Forearm", "R_Hand"],
    ["L", false, 0.44, -0.34, "L_Thigh", "L_Calf", "L_Foot"],
  ] as const,
  FRONT = new T.Vector3(0, 0, 1),
  AHEAD = new T.Vector3(0, 0, 1),
  goalAt = new T.Vector3(),
  c1 = new T.Vector3(),
  c2 = new T.Vector3(),
  c3 = new T.Vector3(),
  c4 = new T.Vector3(),
  c5 = new T.Vector3(),
  c6 = new T.Vector3(),
  r1 = new T.Quaternion(),
  r2 = new T.Quaternion(),
  r3 = new T.Quaternion(),
  e1 = new T.Euler(),
  e2 = new T.Euler();
