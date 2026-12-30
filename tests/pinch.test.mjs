import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import * as T from "three";

globalThis.Worker = class {
  postMessage() {}
  terminate() {}
};
const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
});
after(() => vite.close());
const { arm, FIST, HOLLOW } = await vite.ssrLoadModule("/src/game/actors.ts"),
  { source, rehearse } = await vite.ssrLoadModule("/src/game/troupe.ts"),
  { PINCH, CLIP, BLADE, pinched, wielded } = await vite.ssrLoadModule("/src/game/recallSets.ts");
source.read = async (piece) => {
  const b = readFileSync(new URL(`../public/cast/${piece}.bin`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
await rehearse(["kai-arm", "maya-arm", "first-arm", "iris-arm"]);

/** Vértices da mão no espaço do que ela segura, com o osso que manda em cada um. */
function verts(hand, to) {
  let mesh;
  hand.root.updateMatrixWorld(true);
  hand.root.traverse((o) => o.isSkinnedMesh && (mesh = o));
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => {
    let best = 0;
    for (let k = 1; k < 4; k++)
      if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
    return {
      bone: skinIndex.getComponent(i, best),
      at: mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(to),
    };
  });
}
function held(how, who = "kai") {
  const hand = arm((x) => x, { who, right: how === BLADE });
  hand.curl(...how.curl);
  hand.root.updateMatrixWorld(true);
  const press = hand.press.getWorldPosition(new T.Vector3());
  return verts(hand, how === BLADE ? wielded(press).invert() : pinched(press, how));
}
const S = PINCH.size,
  over = ({ at }) => Math.abs(at.x) < 0.53 * S && Math.abs(at.y) < 0.83 * S;

test("A placa fica presa: polegar na frente, indicador atrás, nada atravessa", () => {
  const near = held(PINCH).filter(over),
    thumb = near.filter((v) => v.bone >= 13),
    rest = near.filter((v) => v.bone < 13),
    front = Math.min(...thumb.map((v) => v.at.z)) - PINCH.front * S,
    back = PINCH.back * S - Math.max(...rest.map((v) => v.at.z));
  assert.ok(thumb.length > 20 && rest.length > 20, "os dois lados tocam a placa");
  assert.ok(Math.abs(front) < 0.0008, `polegar: ${(front * 1000).toFixed(2)} mm`);
  assert.ok(Math.abs(back) < 0.0008, `indicador: ${(back * 1000).toFixed(2)} mm`);
});

test("Na placa presa, o indicador apoia bem atrás do polegar", () => {
  const spot = new T.Vector2(PINCH.at[0] * S, PINCH.at[1] * S),
    under = held(PINCH).filter(
      (v) => v.bone < 13 && Math.hypot(v.at.x - spot.x, v.at.y - spot.y) < 0.012,
    ),
    top = Math.max(...under.map((v) => v.at.z));
  assert.ok(PINCH.back * S - top < 0.001, `${((PINCH.back * S - top) * 1000).toFixed(2)} mm`);
});

test("O estilete fica entre o polegar e o indicador, sem furar a mão", () => {
  const { thick, tall, ahead, behind } = BLADE,
    near = held(BLADE).filter(
      ({ at }) => Math.abs(at.y) < tall / 2 && at.z > -ahead && at.z < behind,
    ),
    thumb = near.filter((v) => v.bone >= 14).map((v) => v.at.x - thick / 2),
    index = near.filter((v) => v.bone > 0 && v.bone < 13).map((v) => -thick / 2 - v.at.x),
    web = near
      .filter((v) => v.bone === 0 || v.bone === 13)
      .map((v) => thick / 2 - Math.abs(v.at.x));
  assert.ok(Math.abs(Math.min(...thumb)) < 0.001, `polegar: ${(Math.min(...thumb) * 1000).toFixed(2)} mm`);
  assert.ok(Math.abs(Math.min(...index)) < 0.001, `indicador: ${(Math.min(...index) * 1000).toFixed(2)} mm`);
  assert.ok(Math.max(-1, ...web) < 0.001, `palma: ${(Math.max(...web) * 1000).toFixed(2)} mm`);
});

test("Maya segura a prancheta pela borda: polegar em cima, dedos embaixo", () => {
  const on = held(CLIP, "maya").filter(({ at }) => at.x > -0.1175 && at.x < 0.1),
    front = Math.min(...on.filter((v) => v.bone >= 13).map((v) => v.at.z)) - CLIP.front,
    back = CLIP.back - Math.max(...on.filter((v) => v.bone < 13 && v.at.y < 0.1).map((v) => v.at.z));
  assert.ok(Math.abs(front) < 0.0015, `polegar: ${(front * 1000).toFixed(2)} mm`);
  assert.ok(Math.abs(back) < 0.0015, `dedos: ${(back * 1000).toFixed(2)} mm`);
});

test("O punho fecha em volta do cabo: encosta e não entra", () => {
  const dist = ({ at }) => Math.hypot(at.y - HOLLOW[1], at.z - HOLLOW[2]) * 1000,
    same = new T.Matrix4();
  for (const who of ["first", "iris", "maya"])
    // A pega da lanterna, de viés, é medida em mates.test.mjs.
    for (const [name, { radius, curl, thumb }] of Object.entries(FIST).filter(([, f]) => f.radius && !f.slant)) {
      const hand = arm((x) => x, { who, right: true });
      for (const wrap of name === "thick" ? [thumb, FIST.along] : [thumb]) {
        hand.curl(curl, undefined, wrap);
        const near = verts(hand, same).filter(({ at }) => at.z < -0.02 && Math.abs(at.x) < 0.09),
          fingers = Math.min(...near.filter((v) => v.bone < 13 && Math.abs(v.at.x) < 0.036).map(dist)),
          over = Math.min(...near.filter((v) => v.bone >= 13).map(dist)),
          r = radius * 1000;
        assert.ok(Math.abs(fingers - r) < 1.6, `${who}, ${name}: dedos a ${fingers.toFixed(1)} de ${r} mm`);
        assert.ok(over > r - 3 && over < r + 6, `${who}, ${name}, polegar ${wrap}: ${over.toFixed(1)} de ${r} mm`);
      }
    }
});
