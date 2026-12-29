import { test } from "node:test";
import assert from "node:assert/strict";
import { rateOf, segmentsOf } from "../src/game/audioAssets.ts";
import { LUNGE, SCREAM, lunge, screamGain } from "../src/game/haunts.ts";
import { pace } from "../src/game/sync.ts";


/** Uma cena inteira com a imagem seguindo um som que anda em outro ritmo. */
function follow({ rate, delay, frame, stall = () => 0 }) {
  let wall = 0,
    image = 0,
    worst = 0,
    back = 0;
  for (let i = 0; wall < 2.6; i++) {
    const step = frame + stall(i);
    wall += step;
    const heard = wall * rate - delay,
      before = image;
    image += pace(step, heard - image - step);
    back = Math.min(back, image - before);
    if (wall > 0.35) worst = Math.max(worst, Math.abs(image - heard));
  }
  return { worst, back };
}

test("A imagem segue o som, com a placa adiantada, atrasada ou engasgando", () => {
  for (const frame of [1 / 144, 1 / 60, 1 / 25])
    for (const rate of [0.94, 1, 1.06])
      for (const delay of [0, 0.04, 0.09]) {
        const { worst, back } = follow({ rate, delay, frame });
        assert.ok(worst < 0.012, `${frame} ${rate} ${delay}: ${worst}`);
        assert.ok(back >= 0, "a imagem voltou no tempo");
      }
  // Um quadro de 0,4 s no meio não deixa a cena atrasada até o fim.
  const jam = follow({ rate: 1, delay: 0.04, frame: 1 / 60, stall: (i) => (i === 60 ? 0.4 : 0) });
  assert.ok(jam.worst < 0.03);
});

test("Sem som para seguir, a imagem anda normal", () => {
  assert.equal(pace(0.016), 0.016);
  assert.equal(pace(0.016, NaN), 0.016);
  // Som suspenso há muito tempo não congela nem dispara a cena.
  assert.equal(pace(0.016, -30), 0.016);
  assert.equal(pace(0.016, 30), 0.016);
});

test("No corredor o grito estoura com o rosto e só cai quando o escuro o leva", () => {
  assert.equal(SCREAM.start, LUNGE.cut);
  for (let t = LUNGE.cut + 0.013; t < LUNGE.gone; t += 0.01) {
    assert.ok(lunge(t, false).on);
    assert.equal(screamGain(t - LUNGE.cut), 1);
  }
  assert.ok(screamGain(LUNGE.gone - LUNGE.cut + 0.5) < 0.4);
});

test("Nos sustos só existe uma gravação, inteira e com os agudos dela", () => {
  assert.equal(segmentsOf("scare").length, 1);
  assert.ok(rateOf("scare") >= 44100);
  const [[, long]] = segmentsOf("scare");
  assert.ok(long > SCREAM.end, "a gravação acaba antes de o grito sumir");
});
