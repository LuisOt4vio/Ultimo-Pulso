import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "vite";
import { PerspectiveCamera, Vector3 } from "three";
import { landings, MOVES, readMoves, sample, blankPose } from "../src/game/apparitionMoves.ts";
import { blow } from "../src/game/apparitionStrike.ts";
import { LUNGE, STRIKER } from "../src/game/haunts.ts";

const KINDS = ["girl", "husk", "doctor", "hooded", "double"],
  file = (name) => new URL("../public/sustos/" + name, import.meta.url),
  load = async (name) => {
    const b = await readFile(file(name));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  };
let vite, closet, apparition, Haunting, REST;
const cast = {};
before(async () => {
  vite = await createServer({
    configFile: false,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  });
  ({ closet } = await vite.ssrLoadModule("/src/game/apparitionCloset.ts"));
  ({ apparition } = await vite.ssrLoadModule("/src/game/apparition.ts"));
  ({ Haunting } = await vite.ssrLoadModule("/src/game/haunting.ts"));
  ({ REST } = await vite.ssrLoadModule("/src/game/spirit.ts"));
  closet.read = load;
  for (const kind of KINDS) {
    const figure = apparition(kind);
    cast[kind] = { figure, dressed: await figure.load() };
  }
});
after(() => vite?.close());

/** Um punhado de pontos da pele, no mundo, a cada `skip`. */
function skin({ figure, dressed }, each, skip = 9) {
  const p = new Vector3();
  figure.root.updateMatrixWorld(true);
  for (const mesh of dressed.meshes) {
    mesh.skeleton.update();
    const n = mesh.geometry.attributes.position.count;
    for (let i = 0; i < n; i += skip) {
      mesh.getVertexPosition(i, p);
      each(p.applyMatrix4(mesh.matrixWorld), mesh.name);
    }
  }
}

test("Os movimentos cabem no orçamento e se repetem sem salto", async () => {
  assert.ok((await stat(file("gestos.bin"))).size < 1.5e6);
  const lib = readMoves(await load("gestos.bin")),
    a = blankPose(lib.bones.length),
    b = blankPose(lib.bones.length);
  for (const name of MOVES) {
    sample(lib, name, 0, a);
    sample(lib, name, 1 - 1e-6, b);
    a.turn.forEach((v, i) => assert.ok(Math.abs(v - b.turn[i]) < 0.02, `${name}: ${i}`));
    const { passos, avanco } = lib.moves[name];
    if (avanco > 0) {
      assert.ok(passos.length >= 2, name);
      assert.equal(landings(lib.moves[name], 0.01, 3.01), passos.length * 3);
    }
  }
});

test("Cada corpo chega leve, com rosto, mãos e medidas de gente", async () => {
  for (const kind of KINDS) {
    const { dressed } = cast[kind];
    assert.ok((await stat(file(kind + ".glb"))).size < 1.45e6, kind);
    const tris = dressed.meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris < 20000, `${kind}: ${tris}`);
    assert.ok(dressed.meshes.length <= 4, kind);
    for (const bone of ["Head", "MJaw", "LEye", "L_Hand", "R_Hand", "L_Toe0"])
      assert.ok(dressed.rig.has(bone), `${kind}: ${bone}`);
    assert.ok(dressed.size > 0.04 && dressed.size < 0.1, `${kind}: ${dressed.size}`);
    const head = dressed.meshes.find((m) => m.name === "head");
    assert.ok("grito" in head.morphTargetDictionary, kind);
    // O grito mexe na boca, e não noutro canto: as formas vêm no eixo certo.
    const shape = head.geometry.morphAttributes.position[head.morphTargetDictionary.grito],
      lip = dressed.rig.at("MBottomLip", new Vector3()),
      p = new Vector3();
    let most = 0,
      far = 9;
    for (let i = 0; i < shape.count; i++) {
      const d = p.fromBufferAttribute(shape, i).length();
      if (d > most) {
        most = d;
        far = p.fromBufferAttribute(head.geometry.attributes.position, i).distanceTo(lip);
      }
    }
    assert.ok(most > 0.01 && far < 0.06, `${kind}: grito de ${most.toFixed(3)} m a ${far.toFixed(3)} m do lábio`);
  }
});

test("Andando, o pé apoiado não escorrega nem afunda", () => {
  for (const [kind, speed, run] of [
    ["girl", 4.4, 1],
    // O borrão do Seco: a 13 m/s ninguém corre, e só se cobra o piso.
    ["husk", 13, 1],
    ["doctor", 0.62, 0.4],
    ["hooded", 0.85, 0.4],
    ["double", 2, 0.27],
    ["double", 5.5, 0.75],
  ]) {
    const { figure, dressed } = cast[kind],
      { rig } = dressed,
      h = { ...REST, run },
      dt = 1 / 60,
      last = {};
    let slid = 0,
      held = 0,
      low = 0;
    figure.begin();
    for (let i = 0; i < 180; i++) {
      h.age += dt;
      h.travel += (speed * dt) / figure.root.scale.y;
      figure.root.position.set(0, 0, h.travel * figure.root.scale.y);
      figure.pose(h);
      if (i > 60 && i % 6 === 0) skin(cast[kind], (p) => (low = Math.min(low, p.y)), 23);
      for (const side of ["L", "R"]) {
        const at = rig.at(side + "_Foot", new Vector3()),
          ball = rig.at(side + "_Toe0", new Vector3());
        assert.ok(Number.isFinite(at.x + at.y + at.z), kind);
        figure.root.updateMatrix();
        ball.applyMatrix4(figure.root.matrix);
        at.applyMatrix4(figure.root.matrix);
        // Com a sola toda no chão, o tornozelo fica onde está.
        const flat = at.y < rig.ankle * figure.root.scale.y + 0.006;
        if (flat && last[side] && i > 20) {
          slid += Math.hypot(at.x - last[side].x, at.z - last[side].z);
          held += speed * dt;
        }
        last[side] = flat ? at : undefined;
      }
    }
    assert.ok(speed > 10 || slid / held < 0.12, `${kind} a ${speed}: escorrega ${(slid / held).toFixed(3)}`);
    assert.ok(low > -0.035, `${kind} a ${speed}: afunda ${low.toFixed(3)}`);
  }
});

test("Engatinhando ele fica do lado certo do teto", () => {
  const { figure } = cast.husk,
    h = { ...REST, crawl: true, run: 1 };
  figure.root.position.set(0, 0, 0);
  figure.begin();
  let low = 0,
    high = 0;
  for (let i = 0; i < 24; i++) {
    h.age += 1 / 30;
    h.travel = i / 12;
    figure.pose(h);
    skin(cast.husk, (p) => {
      low = Math.min(low, p.y);
      high = Math.max(high, p.y);
    });
  }
  assert.ok(low > -0.05, `atravessa ${low.toFixed(3)}`);
  assert.ok(high < 1.2, `alto demais ${high.toFixed(2)}`);
});

test("Cada andar tem o seu bote, e o calmo não se mexe", () => {
  const key = (floor, t) => {
    const b = blow(floor, t, false);
    for (const v of Object.values(b)) if (typeof v === "number") assert.ok(Number.isFinite(v));
    return [b.x, b.y, b.roll, b.yaw, b.tilt, b.gape].map((v) => v.toFixed(1)).join();
  };
  for (const t of [0.16, 0.3, 0.7])
    assert.equal(new Set([0, 1, 2, 3, 4, 5, 6].map((f) => key(f, t))).size, 7, `em ${t}`);
  for (let floor = 0; floor < 7; floor++) {
    assert.deepEqual(blow(floor, 0.2, true), blow(floor, 1, true));
    assert.equal(blow(floor, 0.5, true).shake, 0);
    let wide = 0;
    for (let t = LUNGE.cut; t < LUNGE.gone; t += 0.01) wide = Math.max(wide, blow(floor, t, false).gape);
    assert.ok(wide > 1.3, `andar ${floor + 1}: a boca não passa do normal`);
  }
});

test("No bote o rosto cabe na tela e não atravessa a lente", () => {
  const haunting = new Haunting(() => undefined),
    sight = { dt: 1 / 60, calm: false, torch: true, x: 0, z: 0, yaw: 0, walking: false, steps: 0, seen: () => true },
    nose = new Vector3();
  for (const kind of KINDS) haunting.bodies[kind] = cast[kind].figure;
  for (const [fov, aspect] of [
    [72, 16 / 9],
    [72, 9 / 19.5],
    [60, 21 / 9],
    [95, 16 / 9],
  ]) {
    const camera = new PerspectiveCamera(fov, aspect, 0.045, 60);
    camera.updateMatrixWorld(true);
    for (let floor = 0; floor < 7; floor++) {
      const who = cast[STRIKER[floor]];
      haunting.strike(floor, false);
      let near = 9;
      for (let i = 0; i < 200 && haunting.busy; i++) {
        haunting.tick(floor, sight);
        haunting.frame(camera, false);
        if (!who.figure.root.visible || i % 3) continue;
        skin(who, (p, part) => {
          if (part !== "head") return;
          nose.copy(p).project(camera);
          if (Math.abs(nose.x) < 1 && Math.abs(nose.y) < 1 && p.z < 0.2) near = Math.min(near, -p.z);
        }, 31);
      }
      haunting.dismiss();
      assert.ok(near > 0.05, `andar ${floor + 1}, ${fov}° ${aspect.toFixed(2)}: a ${near.toFixed(3)} m`);
    }
  }
});

test("Arquivo que não chega adia a aparição, sem quebrar nada", async () => {
  const good = closet.read;
  closet.read = () => Promise.reject(new Error("rede"));
  const late = apparition("girl");
  await assert.rejects(late.load(), /rede/);
  // Sem corpo, a pose não faz nada e não quebra.
  late.pose({ ...REST });
  closet.read = good;
  await late.load();
  const haunting = new Haunting(() => undefined),
    sight = { dt: 1 / 60, calm: false, torch: true, x: 0, z: 0, yaw: 0, walking: false, steps: 0, seen: () => true };
  for (const body of Object.values(haunting.bodies)) body.ready = false;
  haunting.strike(0, false);
  assert.equal(haunting.busy, false);
  assert.equal(haunting.begin(0, sight), false);
  // Só uma chegou: ela cobre a falta da dona do andar.
  haunting.bodies.hooded.ready = true;
  haunting.strike(0, false);
  assert.equal(haunting.busy, true);
});
