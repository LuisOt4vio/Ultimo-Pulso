// Ferramentas comuns para montar uma pessoa da turma (gltf-transform + sharp). Medidas em cm dentro de "pessoa" (que tem escala .01).
//
// As bibliotecas (@gltf-transform/*, meshoptimizer, sharp) NÃO estão no package.json do jogo: só servem para refazer os bonecos.
// Antes de rodar um tools/turma/<id>.mjs, aponte:
//   TURMA_BASE = pasta com base/<Nome>/{pessoa.glb,*.png} (pessoas Microsoft Rocketbox, licença MIT, já convertidas)
//                e tool/node_modules com as bibliotecas (npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp)
//   TURMA_LIBS = opcional, pasta que contém o node_modules, se não for TURMA_BASE/tool
// Ex.: TURMA_BASE=C:/pessoas node tools/turma/bento.mjs            (grava em public/turma)
import { createRequire } from "node:module"; import { pathToFileURL, fileURLToPath } from "node:url"; import fs from "node:fs";
if (!process.env.TURMA_BASE) throw new Error("Defina TURMA_BASE (veja o topo de tools/turma/comum.mjs)");
const raiz = process.env.TURMA_BASE.replace(/\\/g, "/").replace(/\/$/, ""), req = createRequire(`${process.env.TURMA_LIBS ?? raiz + "/tool"}/x.cjs`), lib = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await lib("@gltf-transform/core"), { ALL_EXTENSIONS, EXTTextureWebP, EXTMeshoptCompression } = await lib("@gltf-transform/extensions"), { dedup, prune, quantize, reorder, weld, unpartition } = await lib("@gltf-transform/functions"), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await lib("meshoptimizer");
const sharpMod = await lib("sharp"); export const sharp = sharpMod.default ?? sharpMod; export { fs, MeshoptSimplifier };
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
export const BASE = `${raiz}/base/`;
/** Onde ficam os bonecos prontos. */
export const SAIDA = fileURLToPath(new URL("../../public/turma/", import.meta.url)).replace(/\\/g, "/");
export const abrir = (nome) => io.read(`${BASE}${nome}/pessoa.glb`);
/** img: caminho, Buffer png ou sharp. Troca a textura do material. vaga: "cor" | "relevo" | "brilho" (G = rugosidade, B = metal) */
export async function pintar(doc, material, vaga, img, { lado = 1024, q = 86 } = {}) {
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const s = typeof img === "string" || Buffer.isBuffer(img) ? sharp(img) : img;
  const b = await sharp(await s.png().toBuffer()).resize(lado, lado, { kernel: "lanczos3", fit: "fill" }).webp({ quality: q, alphaQuality: 90, effort: 5 }).toBuffer();
  const t = doc.createTexture(material.getName() + "-" + vaga).setImage(new Uint8Array(b)).setMimeType("image/webp");
  if (vaga === "cor") material.setBaseColorTexture(t).setBaseColorFactor([1, 1, 1, 1]);
  else if (vaga === "brilho") material.setMetallicRoughnessTexture(t).setRoughnessFactor(1).setMetallicFactor(1);
  else material.setNormalTexture(t);
  return t;
}
export const material = (doc, nome) => doc.getRoot().listMaterials().find((m) => m.getName() === nome);
/** Fios de cabelo, cílios, óculos: recorte pela transparência, dos dois lados. */
export const recorte = (m, corte = 0.35) => m.setAlphaMode("MASK").setAlphaCutoff(corte).setDoubleSided(true);
export async function gravar(doc, saida) {
  await doc.transform(weld(), dedup(), prune({ keepAttributes: false }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13, quantizeWeight: 8 }), unpartition());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const b = await io.writeBinary(doc);
  fs.writeFileSync(saida, b);
  console.log(saida, (b.length / 1024).toFixed(0) + " KB");
}
