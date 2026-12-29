import { test } from "node:test";
import assert from "node:assert/strict";
import { segmentsOf } from "../src/game/audioAssets.ts";
import { CAPTURE } from "../src/game/capture.ts";
import { LUNGE, SCREAM, screamGain } from "../src/game/haunts.ts";
import { blows, maul } from "../src/game/maul.ts";
import { deathCries, entry, strikeCries, toneAt } from "../src/game/screams.ts";

const [[, recorded]] = segmentsOf("scare");
/** Cada entrada da gravação: quando começa, quando acaba e de que ponto parte. */
const takes = (cry, end) =>
  cry.shouts.map((shout, i) => ({
    at: entry(shout),
    to: cry.shouts[i + 1] ? entry(cry.shouts[i + 1]) + 0.02 : end,
    from: shout[1],
  }));
/** Em que instante da cena a gravação acabaria, na voz que corre mais. */
function runsOut(cry, { at, to, from }) {
  for (let t = at; t < to; t += 0.002) {
    if (from >= recorded) return t;
    from += 0.002 * 2 ** ((toneAt(cry, t) + Math.max(0, cry.twin ?? 0)) / 12);
  }
  return Infinity;
}

test("Cada andar tem o seu grito na morte e outro no corredor", () => {
  assert.equal(deathCries.length, 7);
  assert.equal(strikeCries.length, 7);
});

test("Nenhum grito é igual a outro", () => {
  const all = [...deathCries, ...strikeCries],
    shape = (cry) => {
      const [[at]] = cry.shouts;
      return Array.from({ length: 50 }, (_, i) => toneAt(cry, at + 0.02 + i * 0.01));
    };
  all.forEach((a, i) =>
    all.slice(i + 1).forEach((b, j) => {
      const other = shape(b),
        gap = shape(a).reduce((s, v, k) => s + Math.abs(v - other[k]), 0) / 50,
        built = a.twin !== b.twin || a.shouts.length !== b.shouts.length || !a.shiver !== !b.shiver;
      assert.ok(gap > (built ? 0.8 : 1.5), `${i} e ${i + 1 + j}: só ${gap.toFixed(2)} semitons`);
    }),
  );
});

test("O grito da morte entra na marca dele, com a boca abrindo", () => {
  deathCries.forEach((cry, floor) => {
    const [mark] = blows[floor].find(([, kind]) => kind === "scream");
    assert.equal(cry.shouts[0][0], mark);
    assert.ok(mark - entry(cry.shouts[0]) < 0.1 && entry(cry.shouts[0]) > CAPTURE.start);
    const after = maul(floor, mark + 0.09).jaw;
    assert.ok(after > maul(floor, mark - 0.02).jaw || after > 0.5, `andar ${floor + 1}`);
    assert.ok(cry.shouts.every(([at]) => at < CAPTURE.cut));
  });
  for (const cry of strikeCries) assert.equal(cry.shouts[0][0], LUNGE.cut);
});

test("A gravação não acaba no meio de um grito", () => {
  deathCries.forEach((cry, floor) => {
    for (const take of takes(cry, CAPTURE.end))
      assert.equal(runsOut(cry, take), Infinity, `andar ${floor + 1}`);
  });
  strikeCries.forEach((cry, floor) => {
    for (const take of takes(cry, SCREAM.start + SCREAM.end)) {
      const out = runsOut(cry, take);
      // No corredor ela pode acabar já no fim do eco, quase sem volume.
      if (out < Infinity) assert.ok(screamGain(out - SCREAM.start) < 0.06, `andar ${floor + 1}`);
    }
  });
});

test("O tom muda sem descaracterizar a gravação", () => {
  for (const cry of [...deathCries, ...strikeCries])
    for (let t = 0; t < 2; t += 0.01) {
      const tone = toneAt(cry, t);
      // Mais grave que isso ela abafa; mais agudo, vira apito.
      assert.ok(tone >= -7.5 && tone <= 12, String(tone));
    }
});
