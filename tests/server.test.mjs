import { after, test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open } from "../server/site.mjs";
import { wake, webLink } from "../src/net/web.ts";
import { Session } from "../src/net/session.ts";

const dir = mkdtempSync(join(tmpdir(), "pulso-"));
mkdirSync(join(dir, "assets"));
mkdirSync(join(dir, "audio"));
writeFileSync(join(dir, "index.html"), "<!doctype html><title>Pulso</title>");
writeFileSync(join(dir, "assets", "a-1.js"), "export const a = 1;\n".repeat(200));
writeFileSync(join(dir, "audio", "Criança sei lá.mp3"), "som");
const site = await open({ dir, host: "127.0.0.1" }),
  base = `http://127.0.0.1:${site.port}/`,
  links = new Set(),
  sessions = new Set();
after(async () => {
  sessions.forEach((s) => s.dispose());
  links.forEach((l) => l.leave());
  await site.close();
  rmSync(dir, { recursive: true, force: true });
});
const join_ = async (room, options) => {
  const link = await webLink(room, base, options);
  links.add(link);
  return link;
};
const until = async (what, test, ms = 4000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await test()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.fail(what);
};

test("O site entrega o jogo, e só o que está na pasta", async () => {
  const home = await fetch(base);
  assert.match(await home.text(), /Pulso/);
  assert.equal(home.headers.get("cache-control"), "no-cache");
  const js = await fetch(base + "assets/a-1.js");
  assert.match(js.headers.get("cache-control"), /immutable/);
  assert.equal(js.headers.get("content-encoding"), "gzip");
  assert.match(await js.text(), /const a/);
  const sound = await fetch(base + "audio/" + encodeURIComponent("Criança sei lá.mp3"));
  assert.equal(await sound.text(), "som");
  assert.equal(sound.headers.get("content-type"), "audio/mpeg");
  const again = await fetch(base, {
    headers: { "if-none-match": home.headers.get("etag") },
  });
  assert.equal(again.status, 304);
  for (const path of ["package.json", "..%2f..%2fpackage.json", "%2e%2e/x", "assets"])
    assert.equal((await fetch(base + path)).status, 404, path);
  assert.equal((await fetch(base + "%ff")).status, 400);
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
  assert.equal(await (await fetch(base + "saude")).text(), "ok");
});

test("O que uma pessoa conta chega às outras da sala, e a mais ninguém", async () => {
  const a = await join_("KBTX"),
    b = await join_("KBTX"),
    c = await join_("ZZZZ");
  a.send({ v: 1, i: "aaaaaa", n: "Ana", b: 1 });
  await until("chegou", () => b.others().length);
  assert.deepEqual(b.others(), [{ v: 1, i: "aaaaaa", n: "Ana", b: 1 }]);
  assert.equal(b.others()[0], b.others()[0], "o mesmo objeto enquanto não muda");
  a.send({ v: 1, i: "aaaaaa", n: null, b: 2 });
  await until("mudou", () => b.others()[0].b === 2);
  assert.deepEqual(b.others(), [{ v: 1, i: "aaaaaa", n: null, b: 2 }]);
  // Quem chega depois recebe o resumo inteiro, não só a última mudança.
  const d = await join_("KBTX");
  await until("quem chegou depois vê", () => d.others().length);
  assert.deepEqual(d.others(), b.others());
  assert.deepEqual([a.others(), c.others()], [[], []]);
  a.leave();
  await until("saiu", () => !b.others().length && !d.others().length);
});

test("Só vai pela rede o que mudou", async () => {
  const real = globalThis.WebSocket,
    sent = [];
  globalThis.WebSocket = class extends real {
    send(text) {
      sent.push(text);
      super.send(text);
    }
  };
  try {
    const a = await join_("MUDA"),
      packet = { v: 1, n: "Ana", k: [1, 2, 3], p: [0, 0], b: 1 };
    a.send(packet);
    a.send({ ...packet, k: [1, 2, 3], p: [1, 0], b: 2 });
    a.send({ ...packet, k: [1, 2, 3], p: [1, 0], b: 2 });
    assert.deepEqual(sent.map((t) => JSON.parse(t)), [packet, { p: [1, 0], b: 2 }]);
  } finally {
    globalThis.WebSocket = real;
  }
});

test("Quem cai volta para o mesmo lugar e conta tudo de novo", async () => {
  const real = globalThis.WebSocket,
    made = [];
  globalThis.WebSocket = class extends real {
    constructor(...a) {
      super(...a);
      made.push(this);
    }
  };
  try {
    const a = await join_("VOLT");
    globalThis.WebSocket = real;
    const b = await join_("VOLT");
    a.send({ v: 1, i: "aaaaaa", b: 1 });
    await until("chegou", () => b.others().length === 1);
    globalThis.WebSocket = class extends real {
      constructor(...a) {
        super(...a);
        made.push(this);
      }
    };
    made[0].close();
    await until("percebeu", () => !a.live());
    a.send({ v: 1, i: "aaaaaa", b: 7 });
    await until("voltou", () => a.live());
    await until("o outro vê de novo", () => b.others()[0]?.b === 7);
    assert.equal(b.others().length, 1, "nunca duas vezes a mesma pessoa");
    assert.equal(made.length, 2);
  } finally {
    globalThis.WebSocket = real;
  }
});

test("Sem servidor nenhum, o jogo avisa em vez de abrir sala vazia", async () => {
  const nowhere = "http://127.0.0.1:9/";
  await assert.rejects(webLink("KBTX", nowhere, { patience: 200 }), /offline/);
  await assert.rejects(wake(nowhere, 200), /offline/);
  assert.equal((await wake(base)).kind, "web");
});

test("O servidor não aceita bagunça", async () => {
  const talk = (text) =>
    new Promise((ok) => {
      const w = new WebSocket(`${base.replace("http", "ws")}sala/RUIM?eu=abcdefgh${Math.random().toString(36).slice(2, 8)}`);
      w.onopen = () => w.send(text);
      w.onclose = (e) => ok(e.code);
      w.onerror = () => {};
    });
  assert.equal(await talk("isto não é json"), 1007);
  assert.equal(await talk("[1,2]"), 1008);
  assert.equal(await talk('{"__proto__":{"x":1}}'), 1008);
  assert.equal(await talk(JSON.stringify({ a: "x".repeat(5000) })), 1009);
  assert.equal(await talk("x".repeat(9000)), 1009);
  for (const path of ["sala/abcd?eu=abcdefgh", "sala/ABCDE?eu=abcdefgh", "sala/ABCD", "outra"])
    await assert.rejects(
      new Promise((ok, no) => {
        const w = new WebSocket(base.replace("http", "ws") + path);
        w.onopen = ok;
        w.onerror = () => no(new Error("recusado"));
      }),
      /recusado/,
      path,
    );
  // Enchente de avisos: a conexão cai, o servidor fica.
  const flood = new WebSocket(base.replace("http", "ws") + "sala/RUIM?eu=enchente1");
  await new Promise((ok) => (flood.onopen = ok));
  const shut = new Promise((ok) => (flood.onclose = (e) => ok(e.code)));
  for (let i = 0; i < 400; i++) flood.send(`{"b":${i}}`);
  assert.equal(await shut, 1008);
  assert.equal((await fetch(base + "saude")).status, 200);
});

test("Um texto que chega aos pedaços é o mesmo texto", async () => {
  const b = await join_("PART"),
    socket = connect(site.port, "127.0.0.1");
  socket.write(
    "GET /sala/PART?eu=pedacinhos HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
      "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n",
  );
  const reply = await new Promise((ok) => socket.once("data", (d) => ok(String(d))));
  assert.match(reply, /Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK\+xOo=/);
  const mask = [7, 99, 3, 250],
    piece = (first, text) => {
      const body = Buffer.from(text);
      return Buffer.from([first, 128 | body.length, ...mask, ...body.map((c, i) => c ^ mask[i & 3])]);
    };
  const bytes = Buffer.concat([
    piece(0x01, '{"n":"Jo'),
    piece(0x89, "oi"),
    piece(0x80, 'ão"}'),
  ]);
  for (const byte of bytes) {
    socket.write(Buffer.from([byte]));
    await new Promise((r) => setImmediate(r));
  }
  await until("montou", () => b.others()[0]?.n === "João");
  socket.destroy();
  await until("sumiu", () => !b.others().length);
});

test("Quatro pessoas entram pela sala de verdade e descem juntas", async () => {
  const calls = [],
    dialer = (room) => (room === "hall" ? wake(base) : webLink(room, base)),
    person = (nick) => {
      const s = new Session(dialer);
      s.rename(nick);
      s.attach({ deal: () => 7, play: (g) => calls.push(nick + g.how), over() {} });
      sessions.add(s);
      return s;
    };
  const all = ["Ana", "Beto", "Caio", "Duda"].map(person),
    [ana, ...rest] = all;
  await ana.host();
  await Promise.all(rest.map((s) => s.join(ana.view().code)));
  await until("os quatro se veem", () => all.every((s) => s.view().seats.length === 4), 8000);
  assert.equal(all.filter((s) => s.view().host).length, 1);
  assert.equal(new Set(ana.view().seats.map((s) => s.face)).size, 4);
  ana.start();
  await until("todos no andar", () => all.every((s) => s.playing), 8000);
  assert.deepEqual(calls.sort(), ["Anastart", "Betostart", "Caiostart", "Dudastart"]);
  const eva = person("Eva");
  await eva.join(ana.view().code);
  await until("lotada", () => eva.view().trouble === "full", 6000);
  rest[2].leave();
  await until("Duda saiu", () => ana.view().seats.length === 3);
});
