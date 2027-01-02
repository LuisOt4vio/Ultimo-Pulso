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
const { person } = await vite.ssrLoadModule("/src/game/actors.ts"),
  { source, rehearse, BONE } = await vite.ssrLoadModule("/src/game/troupe.ts"),
  { shroud } = await vite.ssrLoadModule("/src/game/shroud.ts"),
  { TUCKED } = await vite.ssrLoadModule("/src/game/recallSets.ts");
source.read = async (piece) => {
  const b = readFileSync(new URL(`../public/cast/${piece}.bin`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
await rehearse(["sleeper"]);

/** Quanto o corpo passa por cima da coberta, no pior ponto. */
function poke(cover, tuck) {
  const p = person((x) => x, { who: "sleeper" });
  tuck(p);
  p.root.updateMatrixWorld(true);
  const arm = new Set(
      // O antebraço também segue o osso do giro do punho.
      [0, 1].flatMap((i) => [BONE.twist(i), ...Array.from({ length: 19 }, (_, n) => BONE.arm(i) + 1 + n)]),
    ),
    { position, skinIndex, skinWeight } = p.mesh.geometry.attributes,
    mesh = new T.Mesh(shroud(cover), new T.MeshBasicMaterial({ side: T.DoubleSide })),
    ray = new T.Raycaster(),
    v = new T.Vector3(),
    down = new T.Vector3(0, 0, -1);
  let worst = -1,
    where = "";
  for (let i = 0; i < position.count; i++) {
    let best = 0;
    for (let k = 1; k < 4; k++)
      if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
    if (!cover.arms && arm.has(skinIndex.getComponent(i, best))) continue;
    p.mesh.getVertexPosition(i, v);
    if (v.y > cover.top - 0.01 || v.z < 0) continue;
    ray.set(new T.Vector3(v.x, v.y, 1), down);
    const hit = ray.intersectObject(mesh)[0],
      over = hit ? v.z - hit.point.z : 1;
    if (over > worst) {
      worst = over;
      where = v.toArray().map((n) => n.toFixed(2)).join(" ");
    }
  }
  return [worst, where];
}

test("A coberta tapa o corpo inteiro: nada fura o pano", () => {
  for (const [name, { cover, tuck }] of Object.entries(TUCKED)) {
    const [worst, where] = poke(cover, tuck);
    assert.ok(worst < 0.002, `${name}: ${(worst * 100).toFixed(1)} cm em ${where}`);
  }
});

test("A coberta tem volume de gente: peito, joelhos e pés, com vão entre as pernas", () => {
  const { position } = shroud({ top: 1.27, arms: true }).attributes,
    at = (x, y) => {
      let best = 9,
        z = 0;
      for (let i = 0; i < position.count; i++) {
        const d = Math.hypot(position.getX(i) - x, position.getY(i) - y);
        if (d < best) [best, z] = [d, position.getZ(i)];
      }
      return z;
    };
  assert.ok(at(0, 1.2) > 0.08, "peito");
  assert.ok(at(0.1, -0.03) > 0.09, "pés");
  assert.ok(at(0.09, 0.45) > at(0, 0.45) + 0.01, "vão entre as pernas");
  assert.ok(at(0.36, 0.45) < -0.05, "pano encosta no colchão");
});
