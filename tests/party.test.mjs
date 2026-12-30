import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, cleanNick, read, write } from "../src/net/packet.ts";
import {
  cast,
  chair,
  cleanCode,
  invitedTo,
  inviteTo,
  driver,
  follow,
  gather,
  helper,
  lifted,
  newest,
  roomCode,
  seat,
  validCode,
  verdict,
} from "../src/net/party.ts";
import { Glide } from "../src/net/glide.ts";

const stage = (n, how = "start", floor = 0, seed = 77) => ({ n, seed, floor, how });
const player = (id, since, more = {}) => ({
  ...blank(id, since),
  nick: id,
  stage: stage(3),
  ...more,
});

test("O resumo vai e volta igual, dentro do limite da sala", () => {
  const w = player("abc123", 1767000000000, {
    nick: "Zé da Luz",
    face: 4,
    floor: 6,
    life: "down",
    inside: true,
    falls: 2,
    noise: 7,
    safe: true,
    pulse: 38.5,
    pose: {
      t: 1234.567,
      x: -31.25,
      z: 40.125,
      yaw: -1.25,
      pitch: 0.5,
      torch: true,
      quiet: false,
      running: true,
      walking: true,
      busy: false,
    },
    work: {
      n: 3,
      badges: Array.from({ length: 20 }, (_, i) => 100 + i),
      boards: 5,
      lift: true,
      rack: false,
    },
    raising: { id: "xyz789", fall: 1, k: 0.5 },
    raised: [{ id: "xyz789", fall: 1 }],
    call: { n: 2, x: 1.5, z: -3 },
    foes: {
      t: 1234.5,
      list: [
        {
          x: 1,
          z: 2,
          yaw: 3,
          tracking: true,
          stunned: false,
          dashing: false,
          omen: true,
          prey: "xyz789",
          ring: { x: 4, z: 5, age: 0.5 },
        },
        {
          x: -1,
          z: -2,
          yaw: -3,
          tracking: false,
          stunned: true,
          dashing: false,
          omen: false,
          prey: "",
          ring: undefined,
        },
      ],
    },
  });
  w.stats.badges = 9;
  const wire = JSON.stringify(write(w));
  assert.ok(wire.length < 1100, `${wire.length} letras`);
  assert.deepEqual(read(JSON.parse(wire)), w);
});

test("Resumo estragado não passa, e campo estranho é ignorado", () => {
  for (const raw of [null, 3, "x", [], {}, { v: 1 }, { v: 1, i: "ABC", j: 1 }])
    assert.equal(read(raw), null);
  const base = write(player("abc123", 5));
  const odd = read({
    ...base,
    n: "a\u0000<b>\u202e" + "z".repeat(90),
    c: 99,
    l: -1,
    s: [1, 2, 9, 0],
    a: "tudo",
    p: [0, 1e9, 0, 0, 0, 0],
    w: [1, 0, 0, "x"],
    f: [1, [0, 0, 0, 0, "<img>"]],
    k: [1, 2],
  });
  assert.equal(odd.nick, "ab" + "z".repeat(12));
  assert.equal(odd.face, 0);
  assert.equal(odd.floor, 0);
  assert.equal(odd.stage, null);
  assert.equal(odd.life, "up");
  assert.equal(odd.pose, null);
  assert.equal(odd.work, null);
  assert.equal(odd.foes, null);
  assert.equal(odd.stats.badges, 0);
  assert.equal(read({ ...base, v: 2 }), null);
});

test("Apelido aceita acento e corta o resto", () => {
  assert.equal(cleanNick("  Luís   Otávio "), "Luís Otávio ");
  assert.equal(cleanNick("Maria\nJosé"), "Maria José".replace(" ", ""));
  assert.equal([...cleanNick("ã".repeat(40))].length, 14);
});

test("Quatro lugares por ordem de chegada, sem repetir ninguém", () => {
  const list = [
    player("eeeeee", 50),
    player("cccccc", 30),
    player("aaaaaa", 10),
    player("dddddd", 40),
    player("bbbbbb", 10),
    player("aaaaaa", 60),
  ];
  assert.deepEqual(
    seat(list).map((w) => w.id),
    ["aaaaaa", "bbbbbb", "cccccc", "dddddd"],
  );
});

test("Dois não ficam com o mesmo personagem; quem chegou antes manda", () => {
  const seats = [5, 5, 0, 5].map((face, i) => player("p0000" + i, i, { face }));
  const faces = cast(seats);
  assert.equal(faces[0], 5);
  assert.equal(new Set(faces).size, 4);
});

test("Anfitrião e condutor passam para o próximo quando alguém some ou cai", () => {
  const a = player("aaaaaa", 1),
    b = player("bbbbbb", 2),
    c = player("cccccc", 3);
  assert.equal(chair([a, b, c]).id, "aaaaaa");
  assert.equal(driver([a, b, c], 3).id, "aaaaaa");
  a.life = "dying";
  assert.equal(chair([a, b, c]).id, "aaaaaa", "caído ainda decide a sala");
  assert.equal(driver([a, b, c], 3).id, "bbbbbb");
  b.loading = true;
  assert.equal(driver([a, b, c], 3).id, "cccccc");
  c.life = "down";
  assert.equal(driver([a, b, c], 3), undefined);
  a.away = true;
  assert.equal(chair([a, b, c]).id, "bbbbbb");
  b.away = c.away = true;
  assert.equal(chair([a, b, c]).id, "aaaaaa", "alguém é sempre o anfitrião");
});

test("O andar mais novo vale, com desempate igual para todos", () => {
  const a = player("aaaaaa", 1, { stage: stage(4, "next", 1, 90) }),
    b = player("bbbbbb", 2, { stage: stage(4, "next", 1, 80) }),
    c = player("cccccc", 3, { stage: null });
  assert.equal(newest(null, [c]), null);
  assert.equal(newest(stage(3), [a, c]).n, 4);
  assert.equal(newest(a.stage, [b]).seed, 80);
  assert.equal(newest(b.stage, [a]).seed, 80);
  assert.equal(newest(stage(9), [a, b]).n, 9);
});

test("O progresso do andar é a soma do que cada um viu", () => {
  const work = (n, badges, boards, lift = false) => ({
    n,
    badges,
    boards,
    lift,
    rack: false,
  });
  const sum = gather(3, [
    player("aaaaaa", 1, { work: work(3, [9, 4], 1) }),
    player("bbbbbb", 2, { work: work(3, [4, 7], 4, true) }),
    player("cccccc", 3, { work: work(2, [1, 2, 3], 7) }),
    player("dddddd", 4),
  ]);
  assert.deepEqual(sum, {
    n: 3,
    badges: [4, 7, 9],
    boards: 5,
    lift: true,
    rack: false,
  });
});

test("O elevador só desce com todos os que estão em pé dentro dele", () => {
  const a = player("aaaaaa", 1, { inside: true }),
    b = player("bbbbbb", 2),
    c = player("cccccc", 3, { life: "down" });
  assert.equal(verdict([a, b, c], 3), "on");
  b.inside = true;
  assert.equal(verdict([a, b, c], 3), "ride", "o caído não segura o elevador");
  b.inside = false;
  b.away = true;
  assert.equal(verdict([a, b, c], 3), "ride", "nem quem saiu da tela");
  assert.equal(verdict([a, b, c], 2), "on");
});

test("Só acaba quando ninguém está em pé, e o susto termina antes", () => {
  const a = player("aaaaaa", 1, { life: "down" }),
    b = player("bbbbbb", 2, { life: "dying" });
  assert.equal(verdict([a, b], 3), "on");
  b.life = "out";
  assert.equal(verdict([a, b], 3), "lost");
  a.life = "up";
  assert.equal(verdict([a, b], 3), "on");
});

test("Depois do veredito vem o andar certo", () => {
  assert.deepEqual(follow(stage(3, "start", 2), "ride", 7), stage(4, "next", 3));
  assert.deepEqual(follow(stage(3, "next", 2), "lost", 7), stage(4, "again", 2));
  assert.equal(follow(stage(8, "next", 6), "ride", 7).how, "won");
});

test("Levantar vale só para a queda em que a pessoa está", () => {
  const b = player("bbbbbb", 2, {
    raising: { id: "aaaaaa", fall: 2, k: 0.4 },
    raised: [{ id: "aaaaaa", fall: 1 }],
  });
  assert.equal(lifted([b], "aaaaaa", 1), b);
  assert.equal(lifted([b], "aaaaaa", 2), undefined);
  assert.equal(helper([b], "aaaaaa", 2), b);
  b.life = "down";
  assert.equal(helper([b], "aaaaaa", 2), undefined, "caído não levanta ninguém");
});

test("Código de quatro letras que não se confundem", () => {
  for (let i = 0; i < 200; i++) assert.ok(validCode(roomCode()));
  assert.equal(cleanCode(" kb-Tx 9 z"), "KBTX");
  const link = inviteTo("KBTX", "https://jogo.exemplo/?sala=ZZZZ&x=1#a");
  assert.equal(link, "https://jogo.exemplo/?sala=KBTX");
  assert.equal(invitedTo(new URL(link).search), "KBTX");
  for (const bad of ["", "?sala=", "?sala=KB", "?cenas"]) assert.equal(invitedTo(bad), "");
  assert.ok(!validCode("KBO1"));
  assert.ok(!validCode("KBT"));
});

// Uma rede de mentira: atraso médio, tremido e fotos perdidas.
function trip({ gap, delay, shake, drop, skew = 0 }) {
  let s = 7;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647,
    glide = new Glide([2]),
    mail = [],
    out = [0, 0, 0];
  for (let t = 0; t < 20; t += gap)
    if (rand() > drop) mail.push({ at: t + delay + rand() * shake, t });
  mail.sort((a, b) => a.at - b.at);
  let worst = 0,
    back = 0,
    lag = 0,
    was = 0;
  for (let now = 0; now < 20; now += 1 / 60) {
    while (mail.length && mail[0].at <= now) {
      const { t } = mail.shift();
      glide.push(t + 500, now + skew, [t * 4, 0, Math.sin(t) * 3]);
    }
    if (!glide.read(now + skew, out) || now < 4 || now > 18) {
      was = out[0];
      continue;
    }
    const step = (out[0] - was) * 60;
    was = out[0];
    worst = Math.max(worst, step);
    back = Math.min(back, step);
    lag = Math.max(lag, now - out[0] / 4);
  }
  return { worst, back, lag };
}
test("O amigo anda liso mesmo com a rede tremendo", () => {
  const calm = trip({ gap: 0.066, delay: 0.05, shake: 0.02, drop: 0, skew: 900 });
  assert.ok(calm.back >= 0, "nunca anda para trás");
  assert.ok(calm.worst < 5.2, `a 4 m/s apareceu a ${calm.worst.toFixed(1)}`);
  assert.ok(calm.lag < 0.27, `atraso ${calm.lag.toFixed(2)}`);
  const rough = trip({ gap: 0.066, delay: 0.12, shake: 0.12, drop: 0.08 });
  assert.ok(rough.back >= 0);
  assert.ok(rough.worst < 7.5, `a 4 m/s apareceu a ${rough.worst.toFixed(1)}`);
  assert.ok(rough.lag < 0.62, `atraso ${rough.lag.toFixed(2)}`);
});

test("Quem parou e volta a andar aparece andando na hora", () => {
  const glide = new Glide(),
    out = [0, 0];
  let first = 0;
  for (let i = 0; i < 60 * 8; i++) {
    const now = i / 60;
    // Parado por 5 s, com um resumo por segundo; depois quinze por segundo.
    if (now < 5 ? i % 60 === 0 : i % 4 === 0)
      glide.push(now, now + 0.05, [Math.max(0, now - 5) * 4, 0]);
    glide.read(now + 0.05, out);
    if (!first && out[0] > 0.05) first = now;
  }
  assert.ok(first > 5 && first < 5.3, `saiu do lugar em ${first.toFixed(2)}`);
});

test("Salto grande não atravessa paredes, e o ângulo vai pelo lado curto", () => {
  const glide = new Glide([2], 5),
    out = [0, 0, 0];
  for (let i = 0; i < 40; i++) {
    const t = i * 0.05;
    glide.push(t, t, [i < 20 ? 0 : 30, 0, i % 2 ? 3.1 : -3.1]);
    glide.read(t, out);
    assert.ok(out[0] === 0 || out[0] === 30, `parou em ${out[0]}`);
    assert.ok(Math.abs(out[2]) > 3, `girou por ${out[2]}`);
  }
});
