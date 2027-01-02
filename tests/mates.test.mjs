import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import * as T from "three";

globalThis.Worker = class {
  postMessage() {}
  terminate() {}
};
// Só o bastante para as texturas de nome e de clarão, que ninguém vê aqui.
const pen = new Proxy(
  {},
  { get: () => () => ({ width: 80, addColorStop() {} }), set: () => true },
);
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => pen }),
};
const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
});
after(() => vite.close());
const load = (file) => vite.ssrLoadModule(`/src/game/${file}.ts`),
  { crew, CROUCH } = await load("crew"),
  { source, rehearse, CREW, EYES } = await load("troupe"),
  { Mates } = await load("mates"),
  { Viewhand } = await load("viewhand"),
  { CARD } = await load("badges"),
  { FIST } = await load("actors");
source.read = async (piece) => {
  const b = readFileSync(new URL(`../public/cast/${piece}.bin`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
await rehearse([...CREW, ...CREW.map((who) => who + "-arm"), "kai-arm"]);

const v = (...a) => new T.Vector3(...a),
  /** Um amigo em pé a dois metros, de frente para +Z. */
  still = (face, o = {}) => ({
    id: "amigo", nick: "Beto", face, x: 0, z: 0, yaw: Math.PI, pitch: 0,
    torch: true, quiet: false, running: false, busy: false, raising: false,
    life: "up", away: false, ...o,
  }),
  camera = new T.PerspectiveCamera(),
  eye = { x: 0, z: 2, yaw: 0, seen: () => true };
/** Deixa a pose assentar e devolve o corpo. */
function stage(pose, seconds = 2.5) {
  const mates = new Mates();
  mates.cast([pose]);
  let t = 10;
  const run = (s) => {
    for (const end = t + s; t < end - 1e-6; ) {
      t += 1 / 60;
      mates.update([pose], t, 1 / 60, eye, camera, 1, "", () => {});
    }
    const [mate] = mates["bodies"].values();
    mate.root.updateMatrixWorld(true);
    return mate;
  };
  return { mates, run, mate: run(seconds) };
}
/**
 * Quanto um punho DIREITO está dobrado, em graus: `side` para o mindinho, `back`
 * para o dorso. No espaço da palma os dedos vão para -Z, a palma olha para -Y e
 * o polegar aponta para -X; `fore` vai do cotovelo ao punho.
 */
function wrist(palm, fore) {
  const basis = [0, 1, 2].map((n) => v().setFromMatrixColumn(palm.matrixWorld, n).normalize().negate()),
    [thumb, face, fingers] = basis,
    deg = 180 / Math.PI;
  return {
    thumb,
    face,
    side: Math.atan2(fore.dot(thumb), fore.dot(fingers)) * deg,
    back: Math.asin(fore.dot(face)) * deg,
    /**
     * Giro do antebraço: 0 com o polegar para o lado do ombro, 90 com a palma
     * toda para cima (supinado) e -90 com ela toda para baixo.
     */
    turn(up) {
      const zero = up.clone().addScaledVector(fore, -up.dot(fore)).normalize(),
        inward = v().crossVectors(zero, fore);
      return Math.atan2(face.dot(zero), face.dot(inward)) * deg;
    },
  };
}
/** O que um punho humano faz sem dor. */
function human({ side, back }, turn, name) {
  assert.ok(side > -20 && side < 48, `${name}: punho ${side.toFixed(0)}° para o mindinho`);
  assert.ok(Math.abs(back) < 55, `${name}: punho ${back.toFixed(0)}° para o dorso`);
  assert.ok(turn > -75 && turn < 80, `${name}: antebraço girado ${turn.toFixed(0)}°`);
}
const eyes = (mate) => mate.body.head.getWorldPosition(v()).y;

test("Os olhos de um amigo ficam na altura da câmera de quem joga com ele", () => {
  for (const [face, { id, eyes: tall }] of crew.entries()) {
    assert.ok(tall >= 1.55 && tall <= 1.8, `${id}: ${tall}`);
    const up = stage(still(face)),
      low = stage(still(face, { quiet: true }));
    // A cabeça gira na altura dos olhos, com um dedo de folga para a respiração.
    assert.ok(Math.abs(eyes(up.mate) - tall) < 0.04, `${id} em pé: ${eyes(up.mate).toFixed(2)}`);
    assert.ok(
      Math.abs(eyes(low.mate) - tall * CROUCH) < 0.06,
      `${id} agachado: ${eyes(low.mate).toFixed(2)} de ${(tall * CROUCH).toFixed(2)}`,
    );
    assert.ok(Math.abs(up.mate.scale * EYES - tall) < 1e-9);
    up.mates.dispose();
    low.mates.dispose();
  }
});

test("A lanterna fica dentro do punho direito e aponta para onde ele olha", () => {
  for (const face of crew.keys())
    for (const o of [{}, { quiet: true }, { busy: true }, { raising: true }, { pitch: 0.6 }, { pitch: -0.6 }]) {
      const pose = still(face, o),
        { mates, mate } = stage(pose),
        name = `${crew[face].id} ${JSON.stringify(o)}`,
        { torch, body } = mate,
        fist = body.arms[0].palm.localToWorld(v(...FIST.torch.seat)),
        at = torch.group.position,
        aim = v(0, 0, 1).applyQuaternion(torch.group.quaternion),
        side = body.root.worldToLocal(at.clone());
      assert.ok(fist.distanceTo(at) < 0.012, `${name}: ${(fist.distanceTo(at) * 100).toFixed(1)} cm`);
      // Olhando para +Z, a direita do corpo é -X.
      assert.ok(side.x < -0.1, `${name}: lado ${side.x.toFixed(2)}`);
      assert.ok(aim.z > 0.75, `${name}: aponta ${aim.toArray().map((n) => n.toFixed(2))}`);
      if (!o.raising) assert.ok(Math.abs(aim.y - Math.sin(o.pitch ?? 0)) < 0.12, `${name}: ${aim.y.toFixed(2)}`);
      // E segura como gente: palma para o corpo, polegar para a frente.
      const { upper, fore, hand, palm } = body.arms[0],
        [shoulder, elbow, end] = [upper, fore, hand].map((b) => b.getWorldPosition(v())),
        bent = wrist(palm, end.clone().sub(elbow).normalize());
      human(bent, bent.turn(shoulder.sub(elbow)), name);
      assert.ok(elbow.y < upper.getWorldPosition(v()).y - 0.1, `${name}: cotovelo no alto`);
      assert.ok(bent.thumb.dot(aim) > 0.7, `${name}: polegar para trás`);
      assert.ok(Math.abs(mates["lamp"].position.y - at.y) < 0.02, `${name}: a luz sai de outra altura`);
      mates.dispose();
    }
});

test("O amigo pega o crachá com a esquerda, olha a foto e guarda", () => {
  for (const face of crew.keys())
    for (const [x, z] of [[0.1, 0.75], [0.6, 0.45], [-0.45, 0.6]]) {
      const { mates, run } = stage(still(face)),
        name = `${crew[face].id} em ${x}, ${z}`,
        from = new T.Matrix4().makeRotationY(Math.atan2(-x, -z)).setPosition(x, 1.72, z),
        middle = (mate) => v(0, CARD.middle, 0).applyMatrix4(mate.card.at),
        shown = [],
        cards = () => {
          shown.length = 0;
          mates.cards({ carry: (at, f, taken) => shown.push([f, taken]) });
          return shown;
        };
      mates.take("amigo", from.clone(), 7);
      let mate = run(0.1);
      assert.deepEqual(cards(), [[7, false]], `${name}: ainda no gancho`);
      assert.ok(middle(mate).distanceTo(v(0, CARD.middle, 0).applyMatrix4(from)) < 1e-6);
      mate = run(0.75);
      assert.deepEqual(cards(), [[7, true]], `${name}: na mão`);
      const card = middle(mate),
        palm = mate.body.arms[1].palm.localToWorld(v(0, -0.03, -0.1)),
        head = mate.body.head.localToWorld(v(0, 0.02, 0.06)),
        front = v(0, 0, 1).transformDirection(mate.card.at),
        corner = v(-CARD.w / 2 + 0.016, CARD.middle - CARD.h / 2 + 0.045, 0).applyMatrix4(mate.card.at);
      assert.ok(corner.distanceTo(palm) < 0.045, `${name}: solto a ${(corner.distanceTo(palm) * 100).toFixed(1)} cm`);
      assert.ok(front.dot(head.clone().sub(card).normalize()) > 0.9, `${name}: foto virada para fora`);
      assert.ok(card.distanceTo(head) > 0.2 && card.distanceTo(head) < 0.6, `${name}: ${card.distanceTo(head).toFixed(2)} m do rosto`);
      // À frente do peito, nunca dentro dele.
      assert.ok(mate.body.torso.worldToLocal(card.clone()).z > 0.2, name);
      run(1);
      assert.deepEqual(cards(), [], `${name}: guardado`);
      mates.dispose();
    }
});

test("Quem cai no meio do gesto larga o crachá", () => {
  const pose = still(1),
    { mates, run } = stage(pose);
  let shown = 0;
  const count = () => ((shown = 0), mates.cards({ carry: () => shown++ }), shown);
  mates.take("amigo", new T.Matrix4().setPosition(0.1, 1.72, 0.7), 3);
  run(0.6);
  assert.equal(count(), 1);
  pose.life = "down";
  run(0.05);
  assert.equal(count(), 0);
  mates.dispose();
});

test("Na primeira pessoa, a mão é direita, humana e fecha no cabo", () => {
  const hand = new Viewhand();
  for (const who of [...CREW, "kai"]) {
    assert.ok(hand.wear(who));
    assert.ok(!hand.wear(who), "a mesma mão não se refaz");
    hand.frame({
      dt: 1, stride: 0, walk: 0, run: false, lag: new T.Quaternion(), lit: true,
      power: 1, lowered: false, aspect: 16 / 9, hidden: false, calm: false,
    });
    hand.frame({
      dt: 1, stride: 0, walk: 0, run: false, lag: new T.Quaternion(), lit: true,
      power: 1, lowered: false, aspect: 16 / 9, hidden: false, calm: false,
    });
    const { root } = hand["hand"],
      { group } = hand["lamp"];
    hand.rig.updateMatrixWorld(true);
    let mesh;
    root.traverse((o) => o.isSkinnedMesh && (mesh = o));
    const back = group.matrixWorld.clone().invert(),
      { position, skinIndex, skinWeight } = mesh.geometry.attributes,
      near = { fingers: Infinity, thumb: Infinity, palm: Infinity },
      over = v(),
      under = v(),
      sleeve = [];
    for (let i = 0; i < position.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++)
        if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      const bone = skinIndex.getComponent(i, best),
        at = mesh.getVertexPosition(i, v()).applyMatrix4(mesh.matrixWorld);
      if (bone === 16) sleeve.push(at);
      const p = at.clone().applyMatrix4(back);
      if (bone === 16 || p.z < -0.05 || p.z > 0.04) continue;
      const key = bone >= 13 ? "thumb" : bone ? "fingers" : "palm";
      // Pontas: a do polegar e as dos quatro dedos.
      if (bone === 15) over.add(at.clone().sub(group.getWorldPosition(v())).setZ(0));
      if (bone && bone < 13 && bone % 3 === 2) under.add(at.clone().sub(group.getWorldPosition(v())).setZ(0));
      near[key] = Math.min(near[key], Math.hypot(p.x, p.y));
    }
    const r = FIST.torch.radius;
    for (const key of ["fingers", "thumb", "palm"])
      assert.ok(Math.abs(near[key] - r) < 0.0015, `${who}, ${key}: ${(near[key] * 1000).toFixed(1)} mm`);
    // Mão direita: palma para a esquerda, polegar por cima, dedos fechando por baixo.
    const fore = v(0, 0, -1).transformDirection(hand["hand"].fore.matrixWorld),
      bent = wrist(root, fore);
    human(bent, bent.turn(v(0, 1, 0)), who);
    assert.ok(bent.face.x < -0.5, `${who}: palma para ${bent.face.x.toFixed(2)}`);
    assert.ok(bent.thumb.z < -0.7, `${who}: polegar para trás`);
    over.normalize();
    under.normalize();
    assert.ok(over.y > 0.3 && over.y > under.y + 0.5, `${who}: polegar em ${over.y.toFixed(2)}, dedos em ${under.y.toFixed(2)}`);
    assert.ok(under.x < 0, `${who}: pontas dos dedos em ${under.x.toFixed(2)}`);
    // O braço sai para baixo e para a direita, na direção do ombro dela.
    const joint = root.getWorldPosition(v()),
      cuff = sleeve.sort((a, b) => b.z - a.z).slice(0, 40).reduce((s, p) => s.add(p), v()).divideScalar(40);
    assert.ok(cuff.x > joint.x + 0.03 && cuff.y < joint.y - 0.03 && cuff.z > joint.z, `${who}: manga em ${cuff.toArray().map((n) => n.toFixed(2))}`);
    // O feixe sai para a frente: a câmera olha para -Z.
    assert.ok(v(0, 0, 1).transformDirection(group.matrixWorld).z < -0.95, who);
  }
  hand.dispose();
});
