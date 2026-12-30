// Esculpe e grava os personagens humanos em public/cast.
//   node tools/elenco/assar.mjs            todas as peças (a primeira vez demora: calcula a sombra de contato)
//   node tools/elenco/assar.mjs kai maya   só estas
// Rode um de cada vez; ele já grava três peças em paralelo.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const dir = import.meta.dirname,
  root = path.join(dir, "../.."),
  cache = path.join(root, "node_modules/.cache/elenco"),
  bundle = path.join(cache, "assar.out.mjs"),
  out = process.env.ELENCO_SAIDA ?? path.join(root, "public/cast"),
  all =
    "bento duda nino cida teo jade kai guard first maya iris copy sleeper waker tankman tankwoman kai-arm first-arm maya-arm iris-arm cael-arm bento-arm duda-arm nino-arm cida-arm teo-arm jade-arm".split(
      " ",
    ),
  queue = process.argv.length > 2 ? process.argv.slice(2) : [...all];
const wrong = queue.filter((n) => !all.includes(n));
if (wrong.length) throw Error(`Peça desconhecida: ${wrong.join(", ")}`);
mkdirSync(cache, { recursive: true });
await build({
  entryPoints: [path.join(dir, "assar.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: bundle,
  alias: { "@game": path.join(root, "src/game") },
  logLevel: "error",
  external: ["three/examples/jsm/libs/fflate.module.js"],
});
const bake = () =>
  new Promise((done) => {
    const piece = queue.shift();
    if (!piece) return done();
    spawn(process.execPath, ["--max-old-space-size=3000", bundle, out, piece], {
      stdio: "inherit",
      env: { ...process.env, ELENCO_CACHE: cache, ELENCO_ROSTOS: path.join(dir, "rostos") },
    }).on("close", (code) => {
      if (code) process.exitCode = 1;
      bake().then(done);
    });
  });
await Promise.all([bake(), bake(), bake()]);
