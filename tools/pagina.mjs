// Último passo de `npm run build:claude`.
//
// A página do Claude só entrega arquivo binário a quem pode editar ou comentar.
// Para todo convidado ver os personagens, cada corpo e cada movimento vai como
// texto em JSON.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "dist/claude";
for (const part of ["cast", "turma", "sustos"]) {
  const folder = join(root, part);
  if (!existsSync(folder)) continue;
  let count = 0;
  for (const name of readdirSync(folder)) {
    if (!/\.(bin|glb)$/.test(name)) continue;
    const file = join(folder, name),
      text = JSON.stringify(readFileSync(file).toString("base64"));
    writeFileSync(file.replace(/\.\w+$/, ".json"), text);
    rmSync(file);
    count++;
  }
  console.log(`${count} arquivos como texto em ${folder}`);
}
