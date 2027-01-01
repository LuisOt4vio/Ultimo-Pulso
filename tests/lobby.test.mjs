import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
});
after(() => vite.close());
const M = await vite.ssrLoadModule("/src/game/lobbyMotion.ts"),
  A = await vite.ssrLoadModule("/src/game/lobbyAgenda.ts");

const file = (n) => new URL(`../public/turma/${n}`, import.meta.url),
  load = (n, into) => M.readMoves(gunzipSync(readFileSync(file(n))), into);
const base = load("gestos-base.bin"),
  first = new Set(base.clips.keys()),
  all = load("gestos-mais.bin", base);
/** Sorteio que se repete igual. */
const dice = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;

test("Os movimentos cabem em pouco e a entrada não espera por todos", () => {
  const a = statSync(file("gestos-base.bin")).size,
    b = statSync(file("gestos-mais.bin")).size;
  assert.ok(a + b < 3e6, `${a + b} bytes`);
  for (const [who, r] of Object.entries(A.roles))
    for (const c of [...r.rest, r.walk])
      assert.ok(first.has(c), `${who} precisa de ${c} na entrada`);
  for (const r of Object.values(A.roles))
    for (const c of [
      ...r.deeds.map((d) => d[0]),
      ...r.intro.map((d) => d[0]),
      ...r.talk, ...r.listen, ...r.nod, r.laugh, r.phone,
      ...A.EMOTES.flatMap((e) => r.emotes[e]),
    ])
      assert.ok(all.clips.has(c), `falta ${c}`);
});

test("Toda pose é um giro de verdade e anda sem salto", () => {
  const p = M.blank(all.bones.length), old = M.blank(all.bones.length);
  for (const clip of all.clips.values()) {
    M.sample(clip, 0, old);
    for (let t = 0.05; t < clip.length + 0.2; t += 0.05) {
      M.sample(clip, t, p);
      for (let o = 0; o < p.length - 3; o += 4) {
        const dot = p[o] * old[o] + p[o + 1] * old[o + 1] + p[o + 2] * old[o + 2] + p[o + 3] * old[o + 3];
        assert.ok(Math.abs(Math.hypot(p[o], p[o + 1], p[o + 2], p[o + 3]) - 1) < 1e-4, clip.name);
        assert.ok(Math.abs(dot) > 0.8, `${clip.name} salta em ${all.bones[o / 4]} (${t.toFixed(2)} s)`);
      }
      old.set(p);
    }
  }
});

test("A passagem entre gestos, mesmo pedida às pressas, não estala", () => {
  const player = new M.Player(all.bones.length), old = M.blank(all.bones.length),
    roll = dice(5), names = [...all.clips.keys()].filter((n) => n.startsWith("f."));
  player.play(all.clips.get("f.calmo"), { loop: true });
  old.set(player.step(0));
  let worst = 0;
  for (let i = 0; i < 3600; i++) {
    if (i % 47 === 0) player.play(all.clips.get(names[Math.floor(roll() * names.length)]));
    const p = player.step(1 / 60);
    for (let o = 0; o < p.length - 3; o += 4) {
      const dot = Math.abs(p[o] * old[o] + p[o + 1] * old[o + 1] + p[o + 2] * old[o + 2] + p[o + 3] * old[o + 3]);
      worst = Math.max(worst, 2 * Math.acos(Math.min(1, dot)));
    }
    old.set(p);
  }
  assert.ok(worst < 0.5, `${worst.toFixed(2)} rad num quadro`);
});

test("O repouso recomeça sozinho, sem parar nem dar pulo", () => {
  const player = new M.Player(all.bones.length), old = M.blank(all.bones.length);
  player.play(all.clips.get("m.solto"), { loop: true });
  old.set(player.step(0));
  for (let i = 0; i < 60 * 60; i++) {
    const p = player.step(1 / 60);
    assert.equal(player.left, Infinity);
    for (let k = p.length - 3; k < p.length; k++) assert.ok(Math.abs(p[k] - old[k]) < 1, "quadril pulou");
    old.set(p);
  }
});

test("Pé apoiado não escorrega; quando o corpo muda de lugar, dá um passo", () => {
  const foot = new M.Foot();
  for (let i = 0; i < 30; i++) foot.step(1 / 60, [0, 0.1, 0], 0, true, 0.1, false);
  assert.ok(foot.locked);
  for (let i = 0; i < 60; i++) foot.step(1 / 60, [0.03 * Math.sin(i), 0.1, 0], 0, true, 0.1, false);
  assert.ok(Math.hypot(foot.at[0], foot.at[2]) < 1e-6, "escorregou");
  let top = 0;
  for (let i = 0; i < 60; i++) {
    const was = foot.at[0];
    foot.step(1 / 60, [0.2, 0.1, 0], 0, true, 0.1, false);
    top = Math.max(top, foot.at[1]);
    assert.ok(Math.abs(foot.at[0] - was) < 0.035, "teleportou");
    assert.ok(foot.at[1] >= 0.1 - 1e-9, "afundou");
  }
  assert.ok(top > 0.11, "arrastou em vez de pisar");
  assert.ok(foot.locked && Math.abs(foot.at[0] - 0.2) < 0.01);
});

test("Na caminhada sempre há um pé no chão, e os dois se revezam", () => {
  for (const r of Object.values(A.roles)) {
    const c = all.clips.get(r.walk);
    assert.ok(c.travel / c.length > 0.6 && c.travel / c.length < 1.5, c.name);
    let on = [0, 0];
    for (let t = 0; t < c.length; t += 0.02) {
      const l = M.planted(c, 0, t), d = M.planted(c, 1, t);
      on[0] += l; on[1] += d;
    }
    for (const n of on) assert.ok(n * 0.02 > c.length * 0.3 && n * 0.02 < c.length * 0.8, `${c.name} ${on}`);
  }
});

function evening(ids, seconds, seed) {
  const agenda = new A.Agenda((c) => all.clips.get(c).length, dice(seed)), log = [];
  ids.forEach((who, i) => agenda.sit(who, who, i));
  for (let t = 0; t < seconds; t += 1 / 30)
    for (const act of agenda.step(1 / 30)) log.push({ ...act, t: agenda.now, end: agenda.now + Math.min(act.last ?? Infinity, all.clips.get(act.clip).length) });
  return log;
}
test("Ninguém vira poste, ninguém repete em meio minuto, ninguém começa junto", () => {
  for (const team of [["bento", "duda", "nino", "jade"], ["cida", "teo", "jade", "bento"], ["teo"]])
    for (const seed of [3, 77, 2027]) {
      const log = evening(team, 300, seed);
      for (const who of team) {
        const mine = log.filter((a) => a.id === who);
        let end = 0;
        const last = new Map();
        for (const a of mine) {
          assert.ok(a.t - end < 8, `${who} parado ${(a.t - end).toFixed(1)} s`);
          end = Math.max(end, a.end);
          if (!/escuta|sim|ombros|ri/.test(a.clip)) {
            assert.ok(a.t - (last.get(a.clip) ?? -99) > 30, `${who} repetiu ${a.clip}`);
            last.set(a.clip, a.t);
          }
        }
        assert.ok(new Set(mine.map((a) => a.clip)).size >= 9, `${who}: pouca variedade`);
      }
      const solo = log.filter((a) => a.gaze === "gesto").map((a) => a.t);
      solo.forEach((t, i) => i && assert.ok(t - solo[i - 1] > 0.3, "dois juntos"));
      if (team.length > 1) assert.ok(log.some((a) => a.mood === "fala") && log.some((a) => a.mood === "atento"), "ninguém conversou");
    }
});

test("Gesto pedido toca na hora; quem chega é notado; quem sai não deixa conversa pendurada", () => {
  const agenda = new A.Agenda((c) => all.clips.get(c).length, dice(9));
  agenda.sit("a", "jade", 0);
  agenda.sit("b", "teo", 1);
  for (let t = 0; t < 20; t += 0.1) agenda.step(0.1);
  agenda.emote("a", "dancar");
  assert.equal(agenda.step(0.01).find((x) => x.id === "a")?.clip, "f.danca");
  for (let t = 0; t < 40; t += 0.1) agenda.step(0.1);
  agenda.sit("c", "cida", 2, true);
  agenda.arrive("c");
  assert.equal(agenda.emote("c", "rir"), false, "ainda está entrando");
  const seen = [];
  for (let t = 0; t < 4; t += 0.1) seen.push(...agenda.step(0.1));
  assert.ok(!seen.some((x) => x.id === "c"));
  agenda.landed("c");
  seen.length = 0;
  for (let t = 0; t < 1; t += 0.1) seen.push(...agenda.step(0.1));
  assert.ok(seen.some((x) => x.id === "c" && /aceno/.test(x.clip)));
  agenda.rise("c");
  for (let t = 0; t < 60; t += 0.1)
    for (const x of agenda.step(0.1)) assert.ok(x.id !== "c" && x.gaze?.at !== "c");
  agenda.setAway("b", true);
  seen.length = 0;
  for (let t = 0; t < 50; t += 0.1) seen.push(...agenda.step(0.1).filter((x) => x.id === "b"));
  assert.ok(seen.length && seen.every((x) => x.clip === "m.celular"));
});

test("O enquadramento cabe todo mundo em qualquer tela", () => {
  for (const aspect of [0.46, 0.75, 1, 1.33, 1.78, 2.4])
    for (const n of [1, 4]) {
      const p = A.plan(n, aspect), tan = Math.tan((p.fov * Math.PI) / 360);
      assert.equal(p.spots.length, n);
      for (const s of p.spots) {
        const far = p.camera.z - s.z;
        assert.ok(Math.abs(s.x) + 0.3 < far * tan * aspect, `${aspect}: sai do lado`);
        assert.ok(far * tan * 2 > 2.2, `${aspect}: sem espaço para o nome`);
      }
      for (const s of p.spots.slice(1)) assert.ok(s.z < p.spots[0].z, "o jogador fica na frente");
    }
});
