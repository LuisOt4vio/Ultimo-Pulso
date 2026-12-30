import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { HALL } from "../src/net/link.ts";
import { Session, LOST, SETTLE, SILENCE } from "../src/net/session.ts";
import { elbow, ELBOW } from "../src/net/glide.ts";
import { at, cell, center, jostle, lift, slide } from "../src/game/maze.ts";
import { seeded } from "../src/game/variation.ts";

let nets = 0;
/** Uma sala do Claude em miniatura, com as regras do contrato que importam. */
function claude({ rooms = true, stumble = {} } = {}) {
  const channels = new Map(),
    net = ++nets;
  const channel = (name, peer, named) => {
    if (!channels.has(name)) channels.set(name, new Map());
    const all = channels.get(name),
      tell = () => all.forEach((p) => p.seen.forEach((fn) => fn({ peers: [] })));
    all.set(peer, { presence: Object.freeze({}), seen: [], fails: [] });
    const me = all.get(peer);
    return {
      online: true,
      connected() {
        return this.online;
      },
      async presence(patch) {
        const next = { ...me.presence };
        for (const [k, v] of Object.entries(patch))
          if (v === null) delete next[k];
          else next[k] = v;
        me.presence = Object.freeze(next);
        tell();
      },
      peers: () =>
        [...all].map(([id, p]) => ({
          peer: id,
          sameTab: id === peer,
          kind: "viewer",
          presence: p.presence,
        })),
      onPeers(fn, fail) {
        me.seen.push(fn);
        me.fails.push(fail);
        return () => (me.seen.length = 0);
      },
      break: () => me.fails.forEach((fn) => fn({ code: "revoked" })),
      ...(named && {
        async leave() {
          all.delete(peer);
          tell();
        },
      }),
    };
  };
  return {
    async as(peer) {
      const lobby = channel("saguão", peer, false);
      lobby.join = async (name) => {
        assert.match(name, /^[a-z0-9][a-z0-9_.-]{0,47}$/);
        if (!rooms) throw Object.assign(new Error("não"), { code: "not_permitted" });
        if (stumble[peer]-- > 0)
          throw Object.assign(new Error("de novo"), { code: "upstream_error" });
        return channel(name, peer, true);
      };
      globalThis.claude = { use: async (n) => (n === "room" ? lobby : null) };
      // Cada pessoa é uma página: o módulo guarda o saguão dela.
      const { dial } = await import(`../src/net/link.ts?${peer}${net}`);
      // A primeira ligação é a que escolhe de quem é a página.
      await dial(HALL);
      return dial;
    },
  };
}
const open = new Set();
afterEach(() => {
  delete globalThis.claude;
  open.forEach((s) => s.dispose());
  open.clear();
});

test("Na página do Claude a sala é a dela, e o resumo chega ao outro", async () => {
  const net = claude(),
    ana = await net.as("ana"),
    beto = await net.as("beto");
  const a = await ana("KBTX"),
    b = await beto("KBTX");
  assert.equal(a.kind, "claude");
  a.send({ v: 1, i: "aaaaaa" });
  assert.deepEqual(b.others(), [{ v: 1, i: "aaaaaa" }]);
  assert.equal(b.others()[0], b.others()[0], "o mesmo objeto enquanto não muda");
  a.leave();
  assert.deepEqual(b.others(), []);
});

test("Sem salas com nome, o código separa os grupos no saguão", async () => {
  const net = claude({ rooms: false }),
    ana = await net.as("ana"),
    beto = await net.as("beto"),
    caio = await net.as("caio");
  const a = await ana("KBTX"),
    b = await beto("KBTX"),
    c = await caio("ZZZZ"),
    hall = await ana(HALL);
  a.send({ v: 1, i: "aaaaaa", n: "Ana" });
  // O anúncio do corredor divide o resumo com a sala e não pode apagar nada.
  hall.send({ v: 1, h: "KBTX", o: "Ana", m: 1, g: 0 });
  assert.equal(b.others()[0].n, "Ana");
  assert.deepEqual(c.others(), []);
});

test("Quem o Claude não deixa entrar fica sabendo", async () => {
  globalThis.claude = { use: async () => null };
  const { dial } = await import("../src/net/link.ts?fora");
  await assert.rejects(dial("KBTX"), /closed/);
});

/** O Claude entrega a sala, mas recusa tudo: é o caso de quem vem por link público. */
const refusing = () => {
  const no = () => Object.assign(new Error("não"), { code: "not_granted" });
  return {
    connected: () => false,
    peers: () => [],
    presence: () => Promise.reject(no()),
    join: () => Promise.reject(no()),
    onPeers(_, fail) {
      queueMicrotask(() => fail(no()));
      return () => {};
    },
  };
};

test("Quem vem por link público sabe na hora que não pode entrar", async () => {
  const lobby = refusing();
  globalThis.claude = { use: async () => lobby };
  const { dial } = await import("../src/net/link.ts?publico"),
    s = new Session(dial, () => 0);
  open.add(s);
  await assert.rejects(dial("KBTX"), /closed/);
  // Só de abrir a tela, sem criar sala nenhuma.
  await s.browse(true);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(s.view().trouble, "closed");
  await s.host();
  assert.equal(s.view().phase, "off", "não abre sala de mentira");
  assert.equal(s.view().trouble, "closed");
});

test("Um tropeço ao entrar não separa os amigos", async () => {
  const net = claude({ stumble: { beto: 2 } }),
    ana = await net.as("ana"),
    beto = await net.as("beto");
  const a = await ana("KBTX"),
    b = await beto("KBTX");
  a.send({ v: 1, i: "aaaaaa" });
  assert.deepEqual(b.others(), [{ v: 1, i: "aaaaaa" }]);
});

test("Se a sala não atende de jeito nenhum, o jogo diz isso", async () => {
  const net = claude({ stumble: { ana: 99 } }),
    ana = await net.as("ana");
  await assert.rejects(ana("KBTX"), /offline/);
});

/** Duas pessoas numa rede que pode cair só para uma delas. */
async function pair() {
  const all = new Map(),
    clock = { now: 0 },
    down = new Set(),
    // Travou: a página não faz mais nada, e ninguém avisa os outros.
    frozen = new Set();
  const dialer = (who) => async (room) => {
    const key = who + room;
    all.set(key, null);
    return {
      kind: "claude",
      live: () => !down.has(who),
      send: (packet) => void (down.has(who) || all.set(key, structuredClone(packet))),
      others: () =>
        down.has(who)
          ? []
          : [...all].filter(([k, p]) => k !== key && k.endsWith(room) && p).map(([, p]) => p),
      onChange() {},
      onLost() {},
      leave: () => void all.delete(key),
    };
  };
  const person = (nick) => {
    const s = new Session(dialer(nick), () => clock.now),
      calls = [];
    s.rename(nick);
    s.attach({ deal: () => 7, play: (g) => calls.push(g.how), over() {} });
    open.add(s);
    return Object.assign(s, { calls });
  };
  const a = person("Ana"),
    b = person("Beto"),
    run = async (seconds) => {
      for (let t = 0; t < seconds; t += 0.05) {
        clock.now += 0.05;
        // Quem recebe avisa a sala; aqui o próprio relógio faz isso.
        for (const s of [a, b])
          if (!frozen.has(s)) {
            s.hear();
            s.tick();
          }
        await null;
      }
    };
  await a.host();
  await run(0.3);
  const going = b.join(a.view().code);
  await run(1);
  await going;
  a.start();
  await run(0.3);
  a.word.loading = b.word.loading = false;
  await run(0.3);
  return { a, b, run, down, frozen };
}

test("Internet que pisca não recomeça o andar de ninguém", async () => {
  const { a, b, run, down } = await pair();
  // Beto está no chão e a ligação dele cai: sozinho, ele acharia que perderam.
  b.word.life = "down";
  await run(0.3);
  down.add("Beto");
  await run(LOST + 3);
  assert.ok(!b.linked, "a tela pode avisar que a ligação caiu");
  assert.deepEqual(b.calls, ["start"]);
  down.delete("Beto");
  await run(LOST + 3);
  assert.ok(b.linked);
  assert.deepEqual(a.calls, ["start"]);
  assert.equal(b.view().seats.length, 2);
});

test("Se todos caíram de verdade, o andar recomeça depois que a rede assenta", async () => {
  const { a, b, run, down } = await pair();
  a.word.life = b.word.life = "down";
  down.add("Ana");
  await run(1);
  down.delete("Ana");
  await run(SETTLE + LOST + 1);
  assert.equal(a.calls.at(-1), "again");
  assert.equal(b.calls.at(-1), "again");
});

test("Quem trava sem avisar sai da conta, e o próximo assume", async () => {
  const { a, b, run, frozen } = await pair();
  assert.ok(a.chair && !b.chair);
  frozen.add(a);
  await run(SILENCE - 1.5);
  assert.equal(b.here.length, 2, "um engasgo não tira ninguém");
  await run(3);
  assert.equal(b.here.length, 1);
  assert.ok(b.chair, "o anfitrião travado não segura a partida");
  frozen.delete(a);
  await run(1);
  assert.equal(b.here.length, 2, "voltou a responder: volta para a turma");
  assert.ok(a.chair && !b.chair);
  assert.deepEqual([a.calls, b.calls], [["start"], ["start"]]);
});

test("Quem travou não decide nada antes de ouvir a turma de novo", async () => {
  const { a, b, run, frozen } = await pair();
  a.word.life = "down";
  await run(0.3);
  frozen.add(a);
  await run(20);
  frozen.delete(a);
  await run(LOST + 3);
  // A Ana estava caída; o Beto, em pé o tempo todo. Ninguém perdeu.
  assert.deepEqual([a.calls, b.calls], [["start"], ["start"]]);
});

test("Parado na sala, sem novidade nenhuma, ninguém some", async () => {
  const { a, b, run } = await pair();
  await run(SILENCE * 4);
  assert.deepEqual([a.here.length, b.here.length], [2, 2]);
});

test("Dois amigos no mesmo lugar se afastam, cada um para o seu lado", () => {
  const a = { x: 0, z: 0 },
    b = { x: 0, z: 0 };
  for (let i = 0; i < 90; i++) {
    const pa = elbow(a, [b], 0, 1 / 60),
      pb = elbow(b, [a], 1, 1 / 60);
    a.x += pa.x;
    a.z += pa.z;
    b.x += pb.x;
    b.z += pb.z;
  }
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(d > ELBOW - 0.02 && d < ELBOW + 0.1, d);
  assert.deepEqual(elbow(a, [b], 0, 1 / 60), { x: 0, z: 0 }, "longe, ninguém empurra");
});

test("O empurrão é macio e não atira ninguém longe", () => {
  const push = elbow({ x: 0.1, z: 0 }, [{ x: 0, z: 0 }], 0, 1 / 60);
  assert.ok(push.x > 0 && push.x < 0.06 && Math.abs(push.z) < 1e-9);
  // Num quadro longo ele também não passa do que falta.
  const late = elbow({ x: 0.5, z: 0 }, [{ x: 0, z: 0 }], 0, 1);
  assert.ok(late.x <= ELBOW - 0.5 + 1e-9);
});

test("Com a cabine cheia, quem entra no elevador não é empurrado para fora", () => {
  const c = at(center),
    wall = c.x + cell / 2,
    aboard = (p) => p.x > wall + 0.35 && Math.abs(p.z - c.z) < lift.halfWidth - 0.05,
    dt = 1 / 60;
  for (let seed = 1; seed <= 200; seed++) {
    const roll = seeded(seed),
      // Três pararam assim que passaram da porta; a quarta vem andando.
      crowd = [0, 1, 2].map(() => ({
        x: wall + 0.36 + roll() * 0.6,
        z: c.z + (roll() - 0.5) * 1.2,
      })),
      last = { x: wall - 1.4, z: c.z + (roll() - 0.5) * 0.8 },
      all = [...crowd, last];
    let entered = -1;
    for (let i = 0; i < 300; i++) {
      if (entered < 0) {
        slide(last, 2.4 * dt, 0, true);
        if (aboard(last)) entered = i;
      }
      const steps = all.map((p, k) => elbow(p, all.filter((q) => q !== p), k, dt));
      all.forEach((p, k) => jostle(p, steps[k], true));
      assert.ok(crowd.every(aboard), `${seed}: empurrou para fora quem já estava`);
      if (entered >= 0) assert.ok(aboard(last), `${seed}: entrou e foi empurrada para fora`);
    }
    assert.ok(entered >= 0, `${seed}: não conseguiu entrar`);
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1))
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.45, `${seed}: um dentro do outro`);
  }
});
