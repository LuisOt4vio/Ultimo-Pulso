import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { test } from "node:test";
import { clap, cutShots } from "../src/game/shelf.ts";
import { beds, shots } from "../src/game/shelfTable.ts";

// Os dois arquivos têm taxa fixa: o tamanho diz a duração.
const long = (name, kbps) =>
  (statSync(new URL(`../public/audio/${name}.mp3`, import.meta.url)).size * 8) /
  (kbps * 1000);

test("todo som da tabela cabe no arquivo e nenhum pisa no outro", () => {
  for (const [table, end] of [
    [shots, long("efeitos", 96)],
    [beds, long("fundos", 64)],
  ]) {
    let last = 0;
    for (const [name, [start, length]] of Object.entries(table)) {
      assert.ok(length > 0.05, name);
      assert.ok(start >= last, `${name} começa dentro do anterior`);
      last = start + length;
    }
    assert.ok(last <= end, `a tabela vai até ${last} s e o arquivo até ${end} s`);
    assert.ok(end - last < 2, "sobra arquivo sem uso");
  }
});

test("os cortes contam da claquete, com o atraso que o decodificador tiver", () => {
  const rate = 8000,
    end = Math.max(...Object.values(shots).map(([start, length]) => start + length));
  for (const late of [0, 0.025, 0.05]) {
    const data = new Float32Array(Math.ceil((end + 1) * rate));
    const zero = Math.round((0.1 + late) * rate);
    data[zero] = 0.9;
    // Um estalo no começo de cada som.
    for (const [start] of Object.values(shots))
      data[zero + Math.round(start * rate)] = 0.5;
    assert.equal(clap(data, rate), zero / rate);
    const cuts = cutShots(
      {
        createBuffer: (_, length) => {
          const channel = new Float32Array(length);
          return { length, getChannelData: () => channel };
        },
      },
      { sampleRate: rate, getChannelData: () => data },
    );
    assert.equal(cuts.size, Object.keys(shots).length);
    for (const [name, buffer] of cuts) {
      const at = buffer.getChannelData(0).findIndex((v) => v === 0.5);
      assert.ok(at >= 0 && at <= 1, `${name} começou ${at} amostras fora`);
    }
  }
});
