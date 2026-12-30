// Último passo de `npm run build:claude`.
//
// A página do Claude só entrega arquivo binário a quem pode editar ou comentar.
// Para todo convidado ver os personagens, cada corpo vai como texto em JSON.
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const cast = join(process.argv[2] ?? "dist/claude", "cast");
let count = 0;
for (const name of readdirSync(cast)) {
  if (!name.endsWith(".bin")) continue;
  const file = join(cast, name),
    text = JSON.stringify(readFileSync(file).toString("base64"));
  writeFileSync(file.replace(/bin$/, "json"), text);
  rmSync(file);
  count++;
}
console.log(`${count} personagens como texto em ${cast}`);
