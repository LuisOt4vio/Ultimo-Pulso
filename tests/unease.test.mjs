import assert from "node:assert/strict";
import { test } from "node:test";
import * as maze from "../src/game/maze.ts";
import {
  DUSK,
  DUSK_END,
  OMENS,
  RARES,
  Unease,
  dusk,
  nextOmen,
  rowOut,
  surveil,
} from "../src/game/unease.ts";
import { seeded } from "../src/game/variation.ts";

const play = (rng, floor, seconds, can = () => true, seen) => {
  const u = new Unease(rng),
    log = [];
  u.reset(floor, seen);
  for (let t = 0; t < seconds; t += 0.05) {
    const kind = u.tick(t, can);
    if (kind) log.push([t, kind]);
  }
  return log;
};

test("os avisos vêm espaçados, todos aparecem e nenhum se repete em seguida", () => {
  for (let k = 1; k <= 40; k++) {
    const floor = k % 7,
      log = play(seeded(k), floor, 900);
    assert.ok(log[0][0] >= 44.9, `cedo demais: ${log[0]}`);
    log.forEach(([t, kind], i) => {
      if (!i) return;
      assert.notEqual(kind, log[i - 1][1]);
      const rare = RARES.includes(kind) || RARES.includes(log[i - 1][1]);
      if (!rare) assert.ok(t - log[i - 1][0] > 54.9, `${t - log[i - 1][0]} s`);
    });
    const kinds = new Set(log.slice(0, 8).map(([, kind]) => kind));
    for (const kind of OMENS) assert.ok(kinds.has(kind), `faltou ${kind}`);
  }
});

test("quando o lugar não ajuda, a vez passa em vez de travar a fila", () => {
  const log = play(seeded(3), 2, 700, (kind) => kind !== "steps");
  assert.ok(log.length >= 6);
  assert.ok(log.every(([, kind]) => kind !== "steps"));
});

test("evento raro: só em parte das partidas, um por partida e sem repetir o último", () => {
  let runs = 0;
  const total = 3000;
  for (let k = 1; k <= total; k++) {
    const u = new Unease(seeded(k * 7 + 1));
    let rares = 0;
    for (let floor = 0; floor < 7; floor++) {
      u.reset(floor, "crowd");
      for (let t = 0; t < 150; t += 0.5) {
        const kind = u.tick(t, () => true);
        if (RARES.includes(kind)) {
          rares++;
          assert.notEqual(kind, "crowd");
          assert.ok(t >= 45);
        }
      }
    }
    assert.ok(rares <= 1);
    runs += rares;
  }
  const share = runs / total;
  assert.ok(share > 0.33 && share < 0.5, `${share}`);
});

test("um susto grande empurra o próximo aviso", () => {
  const u = new Unease(() => 0.5);
  u.reset(0);
  u.wait(60);
  for (let t = 0; t < 59.9; t += 0.1) assert.equal(u.tick(t, () => true), undefined);
  assert.ok(u.tick(60, () => true));
});

test("as luzes se apagam do fundo até ela, cada fileira mais depressa", () => {
  let last = Infinity,
    gap = Infinity;
  for (let k = 1; k <= 7; k++) {
    const step = rowOut(k) - (k > 1 ? rowOut(k - 1) : 0);
    assert.ok(step < gap, `fileira ${k}`);
    gap = step;
    const now = dusk(rowOut(k) + 1e-6, false);
    assert.equal(now.rows, k);
    assert.ok(now.radius < last);
    last = now.radius;
  }
  assert.ok(Math.abs(last) < 1e-6);
  assert.equal(dusk(DUSK.fall + 1, false).dark, 1);
  assert.equal(dusk(DUSK_END, false).dark, 0);
  // Sem movimento brusco: nada salta e nada pisca.
  let before = dusk(0, true);
  for (let t = 0.02; t < DUSK_END; t += 0.02) {
    const now = dusk(t, true);
    assert.ok(Math.abs(now.radius - before.radius) < 0.6 || t > DUSK.fall);
    assert.ok(now.dark <= before.dark + 1e-9 && before.dark - now.dark < 0.05);
    before = now;
  }
  assert.ok(nextOmen(6, false, () => 1) < nextOmen(0, false, () => 1));
});

test("câmeras e monitores ficam em paredes livres, de frente para o corredor", () => {
  const steps = [-maze.N, 1, maze.N, -1];
  for (let level = 0; level < 7; level++)
    for (const seed of [0, 11, 22, 33]) {
      maze.loadFloor(level, seed);
      const busy = new Set(maze.cells.filter((id) => id % 5 === 0)),
        { cameras, screens } = surveil(level, seed, busy),
        shut = new Set(
          [...maze.seals, ...maze.passages].map((m) => m.cell + ":" + m.step),
        ),
        signs = new Set(
          maze.signSites(level).map((s) => s.cell + ":" + steps[s.wall]),
        );
      assert.ok(cameras.length >= 4, `andar ${level}: ${cameras.length} câmeras`);
      assert.ok(screens.length >= 2, `andar ${level}: ${screens.length} monitores`);
      for (const m of [...cameras, ...screens]) {
        const step = steps[Math.round((-m.angle / (Math.PI / 2) + 4) % 4) % 4],
          { x, z } = maze.at(m.cell);
        assert.ok(!maze.open(m.cell + step) && maze.open(m.cell - step));
        assert.ok(!shut.has(m.cell + ":" + step) && !signs.has(m.cell + ":" + step));
        assert.ok(Math.abs(Math.hypot(m.x - x, m.z - z) - maze.cell / 2) < 1e-9);
      }
      for (const m of screens) assert.ok(!busy.has(m.cell));
      const near = (list) =>
        Math.min(...list.map((m) => maze.distance(maze.start, m.cell)));
      assert.ok(near(cameras) <= 6 && near(screens) <= 9, `andar ${level}/${seed}`);
    }
});
