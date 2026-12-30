import { test } from "node:test";
import assert from "node:assert/strict";
import * as maze from "../src/game/maze.ts";
import {
  beat,
  cutoff,
  feint,
  flight,
  glance,
  pull,
  rumor,
  searchPlan,
} from "../src/game/stalker.ts";
import { ember, hit } from "../src/game/gleam.ts";
import { mind } from "../src/game/perception.ts";

const floors = [0, 1, 2, 3, 4, 5, 6];
const dice = (seed) => () =>
  (seed = (seed * 16807) % 2147483647) / 2147483647;
const everyFloor = (fn) => {
  for (const level of floors)
    for (const seed of [3, 11, 29]) {
      maze.loadFloor(level, seed);
      fn(level, dice(seed * 97 + level + 1));
    }
  maze.loadFloor(0);
};
const pick = (random) => maze.cells[Math.floor(random() * maze.cells.length)];

test("A fuga prevista anda por corredor aberto e não volta atrás", () => {
  everyFloor((_, random) => {
    for (let i = 0; i < 40; i++) {
      const from = pick(random),
        a = random() * 7,
        way = flight(from, Math.cos(a), Math.sin(a), 5);
      let here = from;
      for (const q of way) {
        assert.ok(maze.neighbors[here].includes(q));
        here = q;
      }
      for (let k = 2; k < way.length; k++) assert.notEqual(way[k], way[k - 2]);
    }
  });
});

test("Ele só corta caminho onde chega antes de quem foge", () => {
  everyFloor((_, random) => {
    let cuts = 0;
    for (let i = 0; i < 120; i++) {
      const from = pick(random),
        prey = pick(random),
        [vx, vz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][i % 4],
        goal = cutoff(from, prey, vx, vz, 5);
      if (goal === prey) continue;
      cuts++;
      assert.notEqual(goal, from);
      const lead = flight(prey, vx, vz, 5).lastIndexOf(goal) + 1;
      assert.ok(lead > 0 && maze.distance(from, goal) <= lead, "chegaria depois");
    }
    assert.ok(cuts > 0);
  });
});

test("Quem some dobrando a esquina é procurado para onde ia, e não no mesmo lugar", () => {
  everyFloor((level, random) => {
    for (let i = 0; i < 25; i++) {
      const lost = pick(random),
        [vx, vz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][i % 4],
        plan = searchPlan(lost, vx, vz, level, random);
      assert.equal(plan[0], flight(lost, vx, vz, 3).at(-1) ?? lost);
      assert.ok(plan.length >= 2 && plan.length <= 3 + Math.floor(level / 2), `${plan.length}`);
      assert.equal(new Set(plan).size, plan.length);
      for (const id of plan) {
        assert.ok(maze.open(id));
        assert.ok(maze.distance(lost, id) <= 4 + Math.ceil(level / 2));
      }
    }
  });
});

test("Andares fundos vasculham mais", () => {
  const long = (level) => {
    maze.loadFloor(level, 5);
    return searchPlan(maze.center, 1, 0, level, dice(5)).length;
  };
  assert.ok(long(6) > long(0));
  maze.loadFloor(0);
});

test("Fingir que foi embora termina onde a presa sumiu", () => {
  everyFloor((_, random) => {
    const lost = pick(random),
      trick = feint(lost, lost, random);
    if (!trick.length) return;
    assert.equal(trick.at(-1), lost);
    assert.ok(maze.distance(trick[0], lost) >= 4);
  });
});

test("Um barulho leva até perto, nunca longe", () => {
  everyFloor((_, random) => {
    for (const slack of [0, 1, 2]) {
      const from = pick(random);
      assert.ok(maze.distance(from, rumor(from, slack, random)) <= slack);
    }
  });
});

test("Depois da caçada ele se afasta; na calmaria longa, volta a rondar", () => {
  for (const level of floors) {
    assert.equal(pull(-10, level, false), "away");
    assert.equal(pull(0, level, false), "away");
    assert.equal(pull(12, level, false), "roam");
    assert.equal(pull(30, level, false), "near");
    assert.equal(pull(10, level, true), "near");
  }
  everyFloor((_, random) => {
    let near = 0,
      away = 0;
    for (let i = 0; i < 12; i++) {
      const from = pick(random),
        prey = pick(random);
      near += maze.distance(prey, beat(from, prey, "near", [], random));
      away += maze.distance(prey, beat(from, prey, "away", [], random));
    }
    assert.ok(near / 12 < 8, `perto: ${near / 12}`);
    assert.ok(away / 12 > near / 12 + 3, `longe: ${away / 12}`);
  });
});

test("A ronda não repete sempre os mesmos pontos", () => {
  everyFloor((_, random) => {
    const recent = [],
      seen = new Set();
    let here = maze.center;
    for (let i = 0; i < 14; i++) {
      const goal = beat(here, -1, "roam", recent, random);
      assert.ok(maze.distance(here, goal) >= 3);
      seen.add(goal);
      recent.push(goal);
      if (recent.length > 4) recent.shift();
      here = goal;
    }
    assert.ok(seen.size >= 10, `${seen.size} pontos`);
  });
});

test("Parado, ele olha para as saídas", () => {
  maze.loadFloor(0);
  for (const id of maze.cells.slice(0, 60))
    for (let turn = 0; turn < 4; turn++) {
      const a = glance(id, turn),
        q = maze.at(id),
        to = maze.index(
          q.x + Math.sin(a) * maze.cell,
          q.z + Math.cos(a) * maze.cell,
        );
      assert.ok(maze.neighbors[id].includes(to));
    }
});

test("Cada Firewall começa sem saber de ninguém, com a cabeça só dele", () => {
  const a = mind(),
    b = mind();
  assert.equal(a.mood, "patrol");
  a.plan.push(3);
  a.recent.push(4);
  a.lost.cell = 9;
  assert.deepEqual(b, mind());
});

test("O olho só devolve a lanterna que aponta para ele", () => {
  const from = { x: 0, y: 1.4, z: 0 },
    ahead = { x: 0, y: 0, z: -1 },
    eye = (x, z) => ({ x, y: 1.4, z });
  assert.ok(hit(from, ahead, eye(0, -8)) > 0.9, "na mira");
  assert.ok(hit(from, ahead, eye(0, -18)) > 0.3, "longe, ainda brilha");
  assert.ok(hit(from, ahead, eye(6, -8)) < 0.07, "fora do facho");
  assert.equal(hit(from, ahead, eye(0, 8)), 0, "atrás");
  assert.equal(hit(from, ahead, eye(0, -40)), 0, "além do alcance");
  let last = 1;
  for (let x = 0; x < 8; x += 0.25) {
    const now = hit(from, ahead, eye(x, -8));
    assert.ok(now <= last + 1e-9);
    last = now;
  }
});

test("A brasa do olho acende na hora e morre devagar", () => {
  let on = 0,
    off = 1;
  for (let t = 0; t < 0.1; t += 1 / 60) on = ember(on, 1, 1 / 60);
  for (let t = 0; t < 0.1; t += 1 / 60) off = ember(off, 0, 1 / 60);
  assert.ok(on > 0.9 && off > 0.65);
  for (let t = 0; t < 1.4; t += 1 / 60) off = ember(off, 0, 1 / 60);
  assert.ok(off < 0.02);
});
