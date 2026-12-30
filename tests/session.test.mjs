import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { Session, RIDE, LOST } from "../src/net/session.ts";
import { HALL } from "../src/net/link.ts";

/** Salas de mentira: cada uma guarda o último resumo de quem está ligado. */
function network() {
  const rooms = new Map(),
    clock = { now: 0 };
  const dial = async (room) => {
    if (!rooms.has(room)) rooms.set(room, new Map());
    const all = rooms.get(room),
      key = Symbol(),
      seen = [],
      tell = () => {
        for (const [k, p] of all) if (k !== key) p.seen.forEach((fn) => fn());
      };
    all.set(key, { packet: null, seen });
    return {
      kind: "tabs",
      send(packet) {
        assert.ok(JSON.stringify(packet).length < 4096);
        all.get(key).packet = JSON.parse(JSON.stringify(packet));
        tell();
      },
      others: () =>
        [...all].filter(([k, p]) => k !== key && p.packet).map(([, p]) => p.packet),
      onChange: (fn) => void seen.push(fn),
      onLost() {},
      leave() {
        all.delete(key);
        tell();
      },
    };
  };
  const people = [],
    net = {
    rooms,
    clock,
    person(nick) {
      const s = new Session(dial, () => clock.now),
        calls = [];
      s.rename(nick);
      s.attach({
        deal: () => 4242,
        play: (stage) => calls.push(`${stage.how}:${stage.floor}`),
        over: () => calls.push("over"),
      });
      people.push(s);
      return Object.assign(s, { calls });
    },
    async run(seconds) {
      for (let t = 0; t < seconds; t += 0.05) {
        clock.now += 0.05;
        for (const s of people) s.tick();
        await null;
      }
    },
    close: () => people.forEach((s) => s.dispose()),
  };
  open.add(net);
  return net;
}
async function pair(net) {
  const a = net.person("Ana"),
    b = net.person("Beto");
  await a.host();
  await net.run(0.3);
  const going = b.join(a.view().code.toLowerCase());
  await net.run(1);
  await going;
  return [a, b];
}
const ready = (...all) => all.forEach((s) => (s.word.loading = false));

// Um teste que falha no meio não pode deixar relógios segurando o processo.
const open = new Set();
afterEach(() => {
  for (const net of open) net.close();
  open.clear();
});

test("Criar a sala, entrar com o código e se ver", async () => {
  const net = network(),
    [a, b] = await pair(net);
  assert.equal(a.view().phase, "in");
  assert.equal(b.view().phase, "in");
  assert.deepEqual(
    b.view().seats.map((p) => p.nick),
    ["Ana", "Beto"],
  );
  assert.ok(a.view().host && !b.view().host);
  assert.notEqual(a.view().seats[0].face, a.view().seats[1].face);
});

test("Código sem ninguém avisa e volta", async () => {
  const net = network(),
    b = net.person("Beto");
  const going = b.join("KBTX");
  await net.run(4);
  await going;
  assert.equal(b.view().phase, "off");
  assert.equal(b.view().trouble, "empty");
  await b.join("12");
  assert.equal(b.view().trouble, "empty");
});

test("Quem está no menu vê a sala aberta", async () => {
  const net = network(),
    a = net.person("Ana"),
    c = net.person("Caio");
  await c.browse(true);
  await a.host();
  await net.run(0.5);
  assert.deepEqual(c.view().open, [
    { code: a.view().code, nick: "Ana", players: 1, playing: false },
  ]);
  a.leave();
  await net.run(0.5);
  assert.deepEqual(c.view().open, []);
  assert.ok(net.rooms.has(HALL));
});

test("O quinto encontra a sala cheia", async () => {
  const net = network(),
    [a] = await pair(net);
  for (const nick of ["Caio", "Duda", "Edu"]) {
    const s = net.person(nick),
      going = s.join(a.view().code);
    await net.run(1);
    await going;
    if (nick === "Edu") {
      assert.equal(s.view().phase, "off");
      assert.equal(s.view().trouble, "full");
    } else assert.equal(s.view().phase, "in");
  }
  assert.equal(a.view().seats.length, 4);
});

test("O personagem escolhido por um não serve para o outro", async () => {
  const net = network(),
    [a, b] = await pair(net);
  // O primeiro personagem é sorteado: sem isto, o Beto pode nascer com o 2.
  a.choose(b.face ? 0 : 1);
  b.word.face = 4;
  await net.run(0.3);
  a.choose(2);
  await net.run(0.3);
  b.choose(2);
  await net.run(0.3);
  assert.equal(a.face, 2);
  assert.notEqual(b.face, 2);
  b.choose(5);
  await net.run(0.3);
  assert.equal(a.view().seats[1].face, 5);
});

test("Do começo ao próximo andar: todos na cabine", async () => {
  const net = network(),
    [a, b] = await pair(net);
  b.start();
  assert.equal(b.calls.length, 0, "só o anfitrião começa");
  a.pickFloor(5);
  await net.run(0.2);
  a.start();
  await net.run(0.2);
  assert.deepEqual(a.calls, ["start:5"]);
  assert.deepEqual(b.calls, ["start:5"]);
  assert.equal(b.stage.seed, 4242);
  ready(a, b);
  a.word.inside = true;
  await net.run(RIDE + 1);
  assert.equal(a.calls.length, 1, "falta o Beto");
  b.word.inside = true;
  await net.run(RIDE + 0.5);
  assert.deepEqual(b.calls, ["start:5", "next:6"]);
  assert.equal(b.word.inside, false);
  ready(a, b);
  a.word.inside = b.word.inside = true;
  await net.run(RIDE + 0.5);
  assert.equal(b.calls.at(-1), "won:6");
  a.regroup();
  await net.run(0.3);
  assert.equal(b.calls.at(-1), "lobby:6");
  assert.ok(!b.playing);
});

test("Todos caídos: o andar recomeça para os dois", async () => {
  const net = network(),
    [a, b] = await pair(net);
  a.start();
  await net.run(0.2);
  ready(a, b);
  a.word.life = b.word.life = "down";
  b.word.falls = 1;
  await net.run(LOST + 0.5);
  assert.equal(a.calls.at(-1), "again:0");
  assert.equal(b.calls.at(-1), "again:0");
  assert.equal(b.word.life, "up");
  assert.equal(b.word.falls, 0);
});

test("O anfitrião vai embora e a partida continua", async () => {
  const net = network(),
    [a, b] = await pair(net);
  a.start();
  await net.run(0.2);
  ready(a, b);
  a.leave();
  await net.run(0.3);
  assert.equal(a.calls.at(-1), "over");
  assert.ok(b.view().host);
  b.word.inside = true;
  await net.run(RIDE + 0.5);
  assert.equal(b.calls.at(-1), "next:1");
});

test("Quem chega no meio espera na porta até querer entrar", async () => {
  const net = network(),
    [a, b] = await pair(net);
  a.start();
  await net.run(0.2);
  ready(a, b);
  const c = net.person("Caio"),
    going = c.join(a.view().code);
  await net.run(1);
  await going;
  assert.ok(c.view().waiting);
  assert.deepEqual(c.calls, []);
  a.word.inside = b.word.inside = true;
  await net.run(RIDE + 0.5);
  assert.equal(a.calls.at(-1), "next:1", "quem está na porta não segura ninguém");
  c.board();
  await net.run(0.2);
  assert.deepEqual(c.calls, ["next:1"]);
  assert.ok(!c.view().waiting);
});
