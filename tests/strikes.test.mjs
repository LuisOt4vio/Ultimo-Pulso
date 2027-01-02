import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
  logLevel: "error",
});
test.after(() => server.close());
const { POUND, SMASH, retime, sample } = await server.ssrLoadModule("/src/game/strikes.ts"),
  { shatter } = await server.ssrLoadModule("/src/game/fracture.ts");

test("os golpes gravados chegam ao ponto mais fundo no instante do som", () => {
  // Punho esquerdo na coluna 2, direito na 8: os instantes em que cada um bate.
  for (const [column, at] of [[2, 8.53], [8, 8.98], [2, 9.43], [8, 9.86], [2, 10.24]]) {
    const deep = sample(POUND, at)[column],
      armed = sample(POUND, at - 0.2)[column];
    assert.ok(deep > 0.39, `${at}: ${deep}`);
    assert.ok(deep - armed > 0.03, `${at}: sem recuo antes do murro`);
  }
  assert.ok(sample(SMASH, 2.84)[2] - sample(SMASH, 2.25)[2] > 0.25);
});

test("a gravação nunca salta de um quadro para o outro", () => {
  for (const take of [POUND, SMASH])
    for (let i = 1; i < take.rows.length; i++)
      take.rows[i].slice(0, 6).forEach((v, k) =>
        assert.ok(Math.abs(v - take.rows[i - 1][k]) < 130, `quadro ${i}, coluna ${k}`),
      );
});

test("o relógio casa cada par e fica parado fora deles", () => {
  const keys = [[1, 10], [2, 12], [3, 11]];
  assert.equal(retime(keys, 0), 10);
  assert.equal(retime(keys, 1.5), 11);
  assert.equal(retime(keys, 2.5), 11.5);
  assert.equal(retime(keys, 9), 11);
});

test("o trincado nasce no meio, não sai da folha e é sempre o mesmo", () => {
  const made = shatter(4);
  assert.deepEqual(made, shatter(4));
  assert.ok(made.lines.filter(({ pts }) => Math.hypot(...pts[0]) === 0).length > 12);
  for (const { pts } of made.lines)
    for (const p of pts) assert.ok(Math.hypot(...p) < 1.5 && p.every(Number.isFinite));
});

test("cada murro da cena tem o seu som de vidro", () => {
  const set = readFileSync("src/game/recallSets.ts", "utf8"),
    line = set.match(/const hits = \[([\d., ]+)\]/)[1].split(",").map(Number),
    sound = readFileSync("src/game/recall.ts", "utf8");
  for (const at of [...line, 15.4, 16.5]) assert.ok(sound.includes(`[${at}, "glass"]`), `${at}`);
});
