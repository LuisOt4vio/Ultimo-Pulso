import test from "node:test";
import assert from "node:assert/strict";
import { blank, emotes, read, write } from "../src/net/packet.ts";
import { EMOTE_GAP, Session } from "../src/net/session.ts";

const sent = (w) => JSON.parse(JSON.stringify(write(w)));

/** Duas pessoas na mesma sala, com o relógio na mão do teste. */
async function pair(t) {
  const desks = [],
    clock = { now: 0 };
  const dial = async (room) => {
    const desk = { room, packet: null, seen: [] };
    desks.push(desk);
    const rest = () => desks.filter((d) => d !== desk && d.room === room);
    return {
      kind: "tabs",
      send(packet) {
        desk.packet = JSON.parse(JSON.stringify(packet));
        rest().forEach((d) => d.seen.forEach((fn) => fn()));
      },
      others: () => rest().flatMap((d) => d.packet ?? []),
      onChange: (fn) => void desk.seen.push(fn),
      onLost() {},
      leave: () => void desks.splice(desks.indexOf(desk), 1),
    };
  };
  const people = ["Ana", "Beto"].map((nick) => {
    const s = new Session(dial, () => clock.now);
    s.rename(nick);
    s.attach({ deal: () => 7, play() {}, over() {} });
    return s;
  });
  t.after(() => people.forEach((s) => s.dispose()));
  const run = async (seconds) => {
    for (let k = 0; k < seconds; k += 0.05) {
      clock.now += 0.05;
      people.forEach((s) => s.tick());
      await null;
    }
  };
  const [a, b] = people;
  await a.host();
  await run(0.3);
  const going = b.join(a.view().code);
  await run(1);
  await going;
  return { a, b, run };
}
const seen = (s, nick) => s.view().seats.find((p) => p.nick === nick).emote;

test("Todo gesto vai e volta pelo resumo", () => {
  for (const [i, kind] of emotes.entries()) {
    const w = { ...blank("aaaaaa", 1), emote: { kind, n: i + 1 } };
    assert.deepEqual(read(sent(w)).emote, { kind, n: i + 1 });
  }
  assert.equal(read(sent(blank("aaaaaa", 1))).emote, null);
});

test("Quem não manda gesto, ou manda um que não existe, continua na sala", () => {
  const old = sent(blank("aaaaaa", 1));
  delete old.e;
  assert.equal(read(old).emote, null);
  for (const e of [1, "dancar", [], [0], [6, 1], [-1, 1], [0.5, 1], [0, 0], [0, "1"], [0, 1, 2], {}]) {
    const w = read({ ...old, e });
    assert.ok(w, JSON.stringify(e));
    assert.equal(w.emote, null, JSON.stringify(e));
  }
});

test("O gesto aparece para os dois, e repetir muda o número", async (t) => {
  const { a, b, run } = await pair(t);
  assert.ok(a.emote("dancar"));
  assert.equal(seen(a, "Ana").kind, "dancar", "na própria tela é na hora");
  await run(0.2);
  const first = seen(b, "Ana");
  assert.equal(first.kind, "dancar");
  await run(EMOTE_GAP);
  assert.ok(a.emote("dancar"));
  await run(0.2);
  assert.notEqual(seen(b, "Ana").n, first.n);
  assert.equal(seen(b, "Beto"), undefined);
});

test("Um gesto por segundo, e o velho não fica guardado", async (t) => {
  const { a, b, run } = await pair(t);
  assert.ok(a.emote("rir"));
  assert.equal(a.emote("palmas"), false);
  await run(EMOTE_GAP + 0.1);
  assert.ok(a.emote("palmas"));
  await run(5);
  assert.equal(seen(b, "Ana"), undefined);
  assert.equal(seen(a, "Ana"), undefined);
});

test("Fora da sala e durante a partida não há gesto", async (t) => {
  const { a, b, run } = await pair(t);
  assert.ok(a.emote("acenar"));
  a.start();
  await run(0.3);
  assert.equal(seen(b, "Ana"), undefined);
  await run(2);
  assert.equal(a.emote("acenar"), false);
  a.leave();
  assert.equal(a.emote("acenar"), false);
});
