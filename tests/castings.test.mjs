import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// As malhas dos Firewalls 2 a 7 (as do Sentinel estão em sentinel.test.mjs): três
// pesos para os três ajustes gráficos, números válidos e as luzes que os olhos usam.
let vite, carve;
before(async () => {
  vite = await createServer({
    configFile: false,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  });
  ({ carve } = await vite.ssrLoadModule("/src/game/carve.ts"));
});
after(() => vite?.close());

const EYE = 1,
  CORE = 3;
for (const name of ["hound", "warden", "mimic", "watcher", "reaper", "archon"])
  test(`${name}: três pesos dentro do combinado, inteiros e com o olho aceso`, () => {
    const heavy = [`${name}@0`, `${name}@1`, name].map((cut) => {
      const { attributes, index } = carve(cut);
      for (const key of ["position", "normal", "skinWeight"]) assert.ok(attributes[key].array.every(Number.isFinite), `${cut}: ${key} com número inválido`);
      const lit = new Set(Array.from(attributes.channel.array, Math.round));
      for (const light of [EYE, CORE]) assert.ok(lit.has(light), `${cut}: canal ${light} apagado`);
      return index.count / 3;
    });
    [48000, 94000, 162000].forEach((most, i) => assert.ok(heavy[i] <= most, `nível ${i}: ${heavy[i]} triângulos`));
    assert.ok(heavy[0] < heavy[1] && heavy[1] < heavy[2]);
  });
