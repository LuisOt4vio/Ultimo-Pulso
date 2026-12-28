import test from "node:test";
import assert from "node:assert/strict";
import { CALL, phoneKey, reels, touchTone } from "../src/game/recall.ts";
import { memories } from "../src/game/memories.ts";

test("Cada memória tem uma cena que diz exatamente o texto do arquivo", () => {
  assert.equal(reels.length, memories.length);
  for (const [i, r] of reels.entries())
    assert.equal(r.shots.map((s) => s.line).join(" "), memories[i].text);
});

test("As tomadas são contínuas e dão tempo de ler", () => {
  for (const [i, r] of reels.entries()) {
    let end = 0;
    for (const s of r.shots) {
      assert.ok(Math.abs(s.start - end) < 1e-9, `memória ${i + 1}: buraco`);
      assert.ok(
        s.end - s.start >= 1.4 + s.line.length * 0.05,
        `memória ${i + 1}: "${s.line}" passa rápido demais`,
      );
      end = s.end;
    }
    assert.equal(r.length, end);
    assert.ok(end >= 14 && end <= 22, `memória ${i + 1}: ${end}s`);
  }
});

test("Todo som cai dentro da cena", () => {
  for (const [i, r] of reels.entries())
    for (const [at, noise] of r.noises)
      assert.ok(at > 0 && at < r.length, `memória ${i + 1}: ${noise} em ${at}`);
});

test("No telefone, cada algarismo tem o seu toque, o seu tom e a sua tecla", () => {
  const dialed = reels[0].noises.filter(([, noise]) => noise === "dial");
  assert.equal(dialed.map(([, , digit]) => digit).join(""), CALL.digits);
  assert.deepEqual(dialed.map(([at]) => at), [...CALL.at]);
  for (let i = 1; i < CALL.at.length; i++)
    assert.ok(CALL.at[i] - CALL.at[i - 1] >= 0.25, "um dedo só não disca tão rápido");
  assert.deepEqual(phoneKey(1), [0, 0]);
  assert.deepEqual(phoneKey(9), [2, 2]);
  assert.deepEqual(phoneKey(0), [1, 3]);
  assert.deepEqual(touchTone(5), [770, 1336]);
  // Disca, tira do gancho, chama e só então a linha cai.
  assert.ok(CALL.at.at(-1) < CALL.lift && CALL.lift < CALL.ring);
  assert.ok(CALL.ring + 1 < CALL.cut);
});
