import assert from "node:assert/strict";
import test from "node:test";
import { parent, saved, straightIn, torches } from "../src/menuPages.ts";
import { posts, strike, sway } from "../src/game/torches.ts";
import { levels, sectors } from "../src/game/maze.ts";

test("Voltar sempre termina na entrada, sem dar volta", () => {
  for (const page of Object.keys(parent)) {
    let at = page,
      steps = 0;
    while (at !== "home" && steps < 5) {
      at = parent[at];
      steps++;
    }
    assert.equal(at, "home", page);
    assert.ok(steps <= 2, `${page} fica a ${steps} telas da entrada`);
  }
});

test("quatro lanternas só no Multiplayer", () => {
  assert.equal(torches("home", null), 1);
  assert.equal(torches("home", "solo"), 1);
  assert.equal(torches("home", "crew"), 4);
  assert.equal(torches("crew", "crew"), 4);
  // Ter passado o mouse pelo Multiplayer não deixa as luzes acesas adiante.
  for (const page of ["solo", "confirm", "archive", "credits", "controls"])
    assert.equal(torches(page, "crew"), 1, page);
  assert.equal(posts.length, 4);
});

test("a tela do Singleplayer conta a partida guardada", () => {
  levels.forEach((level, floor) => {
    const at = { floor, canContinue: true, suspended: false, count: 0 };
    const game = saved(at, 9);
    assert.equal(game.title, `Andar ${floor + 1}`);
    assert.equal(game.sector, sectors[floor]);
    assert.ok(game.text.includes(level.name));
    assert.ok(game.text.includes("Sessão 9"));
    assert.equal(game.play, "Continuar");
    // Quem saiu pela pausa não perde os crachás: a tela não pode dizer que sim.
    const paused = saved({ ...at, suspended: true, count: 2 }, 9);
    assert.ok(paused.text.includes(`2 de ${level.quota} crachás`));
    assert.ok(!paused.text.includes("começo"));
  });
  // Sem partida guardada ninguém "volta" para lugar nenhum.
  const fresh = saved(
    { floor: 0, canContinue: false, suspended: false, count: 0 },
    7,
  );
  assert.equal(fresh.play, "Começar");
  assert.ok(!fresh.text.includes("volta"));
});

test("sem nada guardado o Singleplayer começa direto", () => {
  assert.equal(straightIn(false, 0), true);
  assert.equal(straightIn(true, 0), false);
  assert.equal(straightIn(false, 2), false);
});

test("a lanterna falha uma vez, firma e não passa do máximo", () => {
  assert.equal(strike(-0.1), 0);
  assert.ok(strike(0.02) > 0.5 && strike(0.08) < 0.2);
  assert.equal(strike(1), 1);
  for (let t = 0; t < 2; t += 0.01) assert.ok(strike(t) >= 0 && strike(t) <= 1);
});

test("as mãos balançam pouco e cada uma do seu jeito", () => {
  const paths = posts.map((_, i) =>
    Array.from({ length: 400 }, (_, n) => sway(i, n * 0.05)),
  );
  for (const path of paths)
    for (const [x, y] of path) assert.ok(Math.hypot(x, y) < 0.1);
  for (let a = 0; a < 4; a++)
    for (let b = a + 1; b < 4; b++) {
      const apart = paths[a].reduce(
        (sum, [x], n) => sum + Math.abs(x - paths[b][n][0]),
        0,
      );
      assert.ok(apart / 400 > 0.01, `${a} e ${b} balançam juntas`);
    }
});
