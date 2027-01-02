/**
 * Golpes gravados de gente de verdade, do acervo de captura de movimento da
 * Universidade Carnegie Mellon (mocap.cs.cmu.edu, livre para pesquisa e uso
 * comercial), na conversão BVH de Bruce Hahn.
 *   82_17: alguém esmurra uma parede, um punho de cada vez.
 *   02_05: um soco com o corpo inteiro.
 * Uso: node tools/historia/golpes.mjs <82_17.bvh> <02_05.bvh>   (gera src/game/strikes.ts)
 */
import fs from "node:fs";
import * as T from "three";
import { BVHLoader } from "three/addons/loaders/BVHLoader.js";

const [wall, punch] = process.argv.slice(2),
  HZ = 30,
  NAMES = { head: "Head", neck: "Neck1", hips: "Hips", ls: "LeftArm", le: "LeftForeArm", lh: "LeftHand", rs: "RightArm", re: "RightForeArm", rh: "RightHand" };
/** Pontos do corpo por quadro, com o rumo médio dos ombros virado para +Z e +X à esquerda. */
function read(file, from, to) {
  const { skeleton, clip } = new BVHLoader().parse(fs.readFileSync(file, "utf8")),
    root = skeleton.bones[0],
    mixer = new T.AnimationMixer(root),
    frames = [];
  mixer.clipAction(clip).play();
  for (let t = from; t <= to + 1e-6; t += 1 / HZ) {
    mixer.setTime(t);
    root.updateMatrixWorld(true);
    frames.push(Object.fromEntries(Object.entries(NAMES).map(([k, n]) => [k, skeleton.bones.find((b) => b.name === n).getWorldPosition(new T.Vector3())])));
  }
  const size = 0.28 / frames[0].rs.distanceTo(frames[0].re),
    side = new T.Vector3();
  for (const f of frames) side.add(f.ls).sub(f.rs);
  const turn = new T.Quaternion().setFromUnitVectors(side.setY(0).normalize(), new T.Vector3(1, 0, 0));
  for (const f of frames) for (const v of Object.values(f)) v.multiplyScalar(size).applyQuaternion(turn);
  return frames;
}
const mm = (...v) => v.flatMap((p) => p.toArray()).map((x) => Math.round(x * 1000)),
  rad = (x) => Math.round(x * 1000);
const from = 8.1,
  pound = read(wall, from, 10.5).map((f) => mm(...["lh", "le", "rh", "re"].map((k) => f[k].clone().sub(f.head))));
const start = 2.05,
  body = read(punch, start, 3.2),
  smash = body.map((f) => {
    const up = f.neck.clone().sub(f.hips),
      across = f.ls.clone().sub(f.rs);
    return [
      ...mm(f.rh.clone().sub(f.rs), f.re.clone().sub(f.rs), f.hips.clone().sub(body[0].hips)),
      rad(Math.atan2(up.z, up.y)),
      rad(Math.atan2(-across.z, across.x)),
      rad(Math.atan2(-up.x, up.y)),
    ];
  });
const rows = (l) => l.map((r) => `    [${r.join(", ")}],`).join("\n");
fs.writeFileSync(
  new URL("../../src/game/strikes.ts", import.meta.url),
  `// Gerado por tools/historia/golpes.mjs a partir de captura de movimento
// (mocap.cs.cmu.edu, livre para uso comercial). Não edite à mão.
/** Quadros a ${HZ} por segundo, em milímetros e milésimos de radiano. */
export interface Take {
  /** Instante da gravação em que o trecho começa. */
  from: number;
  rows: number[][];
}
export const HZ = ${HZ};
/** Murros na parede: punho e cotovelo esquerdos, depois os direitos, vistos da cabeça. */
export const POUND: Take = {
  from: ${from},
  rows: [
${rows(pound)}
  ],
};
/** Soco de corpo inteiro: punho e cotovelo a partir do ombro, quadril, e o tronco (inclina, gira, tomba). */
export const SMASH: Take = {
  from: ${start},
  rows: [
${rows(smash)}
  ],
};
/** A linha do instante \`t\` da gravação, em metros e radianos. */
export function sample({ from, rows }: Take, t: number) {
  const at = Math.max(0, Math.min(rows.length - 1, (t - from) * HZ)),
    i = Math.min(rows.length - 2, Math.floor(at)),
    f = at - i;
  return rows[i].map((v, k) => (v + (rows[i + 1][k] - v) * f) / 1000);
}
/** Relógio da cena para o da gravação: cada par casa um instante com o outro. */
export function retime(keys: readonly (readonly [number, number])[], t: number) {
  const n = keys.findIndex(([at]) => at > t);
  if (n === 0) return keys[0][1];
  if (n < 0) return keys[keys.length - 1][1];
  const [a, b] = [keys[n - 1], keys[n]];
  return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
}
`,
);
console.log(pound.length, smash.length, "quadros");
console.log(smash.filter((_, i) => i % 3 === 0).map((r) => r.join(" ")).join("\n"));
