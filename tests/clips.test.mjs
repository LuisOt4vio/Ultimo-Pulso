import test from "node:test";
import assert from "node:assert/strict";
import {
  campaign,
  clips,
  clock,
  groups,
  marks,
  report,
  runtime,
} from "../src/game/clips.ts";
import { signals } from "../src/game/hud.ts";
import { levels } from "../src/game/maze.ts";
import { outcome, persist } from "../src/game/story.ts";

test("A sala tem todas as cenas do jogo, cada uma com o seu nome", () => {
  const kinds = (kind) => clips.filter((c) => c.kind === kind).map((c) => c.floor);
  const every = levels.map((_, i) => i);
  assert.deepEqual(kinds("death"), every);
  assert.deepEqual(kinds("memory"), every);
  assert.deepEqual(kinds("scare"), every);
  assert.deepEqual(kinds("ride"), every.slice(0, -1));
  assert.equal(kinds("opening").length, 1);
  assert.equal(kinds("ending").length, 4);
  assert.equal(new Set(clips.map((c) => c.id)).size, clips.length);
  assert.equal(new Set(clips.map((c) => c.full)).size, clips.length);
  assert.equal(groups.flatMap((g) => g.clips).length, clips.length);
});

test("A campanha de mentira de cada final dá mesmo naquele final", () => {
  for (const c of clips.filter((c) => c.kind === "ending")) {
    const h = campaign(c);
    // Guardar a campanha é o que recalcula a confiança e os achados.
    persist(h);
    assert.equal("final-" + outcome(h), c.id);
  }
});

test("As marcas ficam em ordem e dentro da cena", () => {
  for (const c of clips) {
    const end = runtime(c),
      at = marks(c).map((m) => m.at);
    if (!end) continue;
    assert.ok(at.length, c.id);
    for (const [i, v] of at.entries())
      assert.ok(v >= (at[i - 1] ?? 0) && v < end, `${c.id}: ${v} de ${end}`);
  }
});

test("As anotações saem na ordem da lista e do tempo", () => {
  assert.equal(clock(75.3), "1:15,30");
  assert.equal(clock(59.999), "1:00,00");
  const [first, second] = [clips[1], clips[8]];
  assert.equal(
    report([
      { clip: second.id, at: 2, text: "rosto" },
      { clip: first.id, at: 1.5, text: "" },
      { clip: first.id, at: 0.25, text: "pata cortada" },
    ]),
    [
      `${first.full}, 0:00,25: pata cortada`,
      `${first.full}, 0:01,50: olhar aqui`,
      `${second.full}, 0:02,00: rosto`,
    ].join("\n"),
  );
});

test("No epílogo o visor da cabine responde pelos sete andares", () => {
  const ui = { floor: 6, ending: "solitary", transfer: 0.8, evidence: 0b101, burned: 0b10 };
  assert.deepEqual(signals(ui), ["live", "burn", "live", "lost", "lost", "lost", "lost"]);
  assert.equal(signals({ ...ui, transfer: 0.5 }), undefined, "antes do epílogo");
  assert.equal(signals({ ...ui, ending: null }), undefined, "sem final");
  assert.equal(signals({ ...ui, floor: 2 }), undefined, "no meio do jogo");
  assert.deepEqual(new Set(signals({ ...ui, ending: "silent_reset" })), new Set(["burn"]));
});
