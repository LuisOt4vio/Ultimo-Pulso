// Monta os sons do jogo a partir do pacote "Horror SFX Free" (YourPalRob, itch.io).
//   node tools/sons/montar.mjs "<pasta com os WAV>" <pasta de saída>
//   powershell -File tools/sons/mp3.ps1 -De shots.wav -Para efeitos.mp3 -Hz 44100 -Kbps 96
//   powershell -File tools/sons/mp3.ps1 -De beds.wav -Para fundos.mp3 -Hz 32000 -Kbps 64
// Sai um WAV por grupo e a tabela shelfTable.ts, que vai para src/game/. A licença deixa usar os sons
// no jogo, mas não repassar os arquivos soltos: o pacote nunca entra no repositório.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { desk, HZ, write } from "./mesa.mjs";
import * as recipes from "./receitas.mjs";

const [folder, out] = process.argv.slice(2),
  table = desk(folder),
  CLAP = 0.1,
  GAP = 0.12;
let text = `// Gerado por tools/sons/montar.mjs: onde começa cada som nos arquivos montados.
// [começo, duração] em segundos, contados da claquete; nos fundos, também\n// a força e a emenda da volta.

`;
for (const group of ["shots", "beds"]) {
  const parts = [],
    rows = [];
  let at = CLAP + GAP;
  for (const [name, [layers, o = {}, seam]] of Object.entries(recipes[group](table))) {
    const x = table.mix(layers, o),
      long = x.length / HZ;
    parts.push([at, x]);
    rows.push(`  ${name}: [${(at - CLAP).toFixed(4)}, ${long.toFixed(4)}${group === "beds" ? `, 0.06${seam ? `, ${seam}` : ""}` : ""}],`);
    at += Math.ceil((long + GAP) * 100) / 100;
  }
  const all = new Float32Array(Math.ceil(at * HZ));
  // A claquete: um toque de 3 ms que diz onde o arquivo começa depois de decodificado.
  for (let i = -66; i <= 66; i++)
    all[Math.round(CLAP * HZ) + i] = 0.9 * Math.cos((2 * Math.PI * 1000 * i) / HZ) * Math.cos((Math.PI * i) / 134) ** 2;
  for (const [t, x] of parts) all.set(x, Math.round(t * HZ));
  write(path.join(out, `${group}.wav`), all);
  text += `export const ${group} = {\n${rows.join("\n")}\n} as const;\n`;
  console.log(group, rows.length, "sons,", at.toFixed(1), "s");
}
writeFileSync(path.join(out, "shelfTable.ts"), text);
