// Os retratos da turma: public/turma/<id>.glb em pose e luz de estúdio -> public/crew/<id>.webp
//   node tools/turma/retrato.mjs            os seis
//   node tools/turma/retrato.mjs cida teo   só estes
//
// Precisa de playwright (com o Edge instalado) e sharp, que não são do jogo:
// `npm i --no-save` deles ou TURMA_LIBS=<pasta>;<pasta>, cada uma com node_modules.
import { createReadStream, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.join(import.meta.dirname, "../.."),
  homes = [...(process.env.TURMA_LIBS ?? "").split(";").filter(Boolean), root],
  lib = async (name) => {
    for (const home of homes)
      try {
        return await import(pathToFileURL(createRequire(path.join(home, "nada.js")).resolve(name)).href);
      } catch {
        // tenta a próxima pasta
      }
    throw Error(`Falta ${name}: veja o começo deste arquivo.`);
  },
  { chromium } = (await lib("playwright")).default,
  sharp = (await lib("sharp")).default,
  out = process.env.TURMA_RETRATOS ?? path.join(root, "public/crew"),
  W = 420,
  H = 560;
mkdirSync(out, { recursive: true });

/**
 * Jeito de cada um. `corpo` e `rosto`: para que lado vira; `queixo`: desce; `tomba`:
 * inclina a cabeça; `peso`: quadril para um lado; `bracos` [direito, esquerdo]: abrir,
 * levar à frente, dobrar; `face`: formas do rosto.
 */
const poses = {
  bento: { corpo: 0.34, rosto: -0.2, queixo: 0.04, tomba: -0.03, peso: 0.03, bracos: [[0.16, 0.05, 0.3], [0.2, -0.05, 0.25]], face: { sorriE: 0.3, sorriD: 0.16, testaDesce: 0.15 } },
  duda: { corpo: -0.3, rosto: 0.2, queixo: 0, tomba: 0.04, peso: -0.03, bracos: [[0.16, 0.04, 0.3], [0.16, 0.1, 0.4]], face: { sorriE: 0.14, sorriD: 0.2 } },
  nino: { corpo: 0.28, rosto: -0.3, queixo: -0.03, tomba: 0.07, peso: -0.04, bracos: [[0.14, 0.12, 0.45], [0.18, 0, 0.3]], face: { sorriE: 0.5, sorriD: 0.3, testaSobe: 0.15 } },
  cida: { corpo: -0.26, rosto: 0.14, queixo: 0.03, tomba: -0.04, peso: 0.03, bracos: [[0.16, 0.08, 0.4], [0.16, 0.05, 0.35]], face: { sorriE: 0.24, sorriD: 0.24 } },
  teo: { corpo: 0.3, rosto: -0.16, queixo: 0.05, tomba: 0.03, peso: 0.03, bracos: [[0.2, 0.02, 0.25], [0.2, 0.08, 0.35]], face: { sorriE: 0.1, sorriD: 0.2 } },
  jade: { corpo: -0.36, rosto: 0.3, queixo: 0.02, tomba: -0.08, peso: -0.05, bracos: [[0.16, 0.1, 0.5], [0.14, -0.04, 0.3]], face: { sorriD: 0.35, sorriE: 0.06, testaSobe: 0.2 } },
};

const page = `<body style="margin:0"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const K = 3, V = (x, y, z) => new T.Vector3(x, y, z),
  r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(${W} * K, ${H} * K);
r.toneMapping = T.ACESFilmicToneMapping;
r.toneMappingExposure = 1.05;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
window.tira = async (id, pose) => {
  const g = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/glb/" + id)).scene, s = new T.Scene(), B = {};
  s.add(g); s.environment = env; s.environmentIntensity = 0.2;
  const luz = (cor, f, x, y, z, sombra) => { const l = new T.SpotLight(cor, f, 0, 0.5, 0.8, 2); l.position.set(x, y, z); l.target.position.set(0, 1.35, 0); if (sombra) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; l.shadow.radius = 5; l.shadow.camera.near = 1; } s.add(l, l.target); };
  // Principal quente e alta, de lado; um fio de luz fria de cada lado, por trás.
  luz(0xffe2c4, 62, -1.7, 2.5, 2.3, true);
  luz(0x9db6cc, 34, 2.1, 2.1, -1.7);
  luz(0xb9c4cc, 20, -2.2, 1.9, -1.6);
  luz(0x8b98a4, 3.5, 1.8, 1.2, 2.4);
  g.traverse((o) => {
    o.frustumCulled = false;
    if (o.name.startsWith("Bip01")) B[o.name.replace("Bip01_", "")] = o;
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    if (o.material.map) o.material.map.anisotropy = 8;
    for (const [n, k] of Object.entries(pose.face)) if (o.morphTargetDictionary && n in o.morphTargetDictionary) o.morphTargetInfluences[o.morphTargetDictionary[n]] = k;
  });
  g.updateMatrixWorld(true);
  /** Gira um osso em volta de um eixo do mundo. */
  const gira = (nome, eixo, a) => { const b = B[nome]; if (!b || !a) return; const p = b.parent.getWorldQuaternion(new T.Quaternion()), q = new T.Quaternion().setFromAxisAngle(eixo, a); b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)); g.updateMatrixWorld(true); };
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  gira("Spine", Z, pose.peso); gira("Spine2", Z, -pose.peso * 1.6); gira("Spine1", X, 0.03);
  [["R", -1], ["L", 1]].forEach(([S, l], i) => {
    const [abre, frente, dobra] = pose.bracos[i], ponto = (n) => B[S + "_" + n].getWorldPosition(V(0, 0, 0));
    // Da pose em que foi modelado até o braço solto ao lado do corpo.
    const d = ponto("Forearm").sub(ponto("UpperArm")).normalize(), q = new T.Quaternion().setFromUnitVectors(d, V(l * Math.sin(abre), -Math.cos(abre), Math.sin(frente)).normalize()), eixo = V(q.x, q.y, q.z), a = 2 * Math.atan2(eixo.length(), q.w);
    gira(S + "_Clavicle", Z, -l * 0.07); gira(S + "_UpperArm", eixo.normalize(), a);
    const f = ponto("Hand").sub(ponto("Forearm")).normalize(), q2 = new T.Quaternion().setFromUnitVectors(f, V(l * 0.02, -Math.cos(dobra), Math.sin(dobra)).normalize()), e2 = V(q2.x, q2.y, q2.z);
    gira(S + "_Forearm", e2.clone().normalize(), 2 * Math.atan2(e2.length(), q2.w));
    for (let n = 1; n < 5; n++) for (const k of ["", 1, 2]) { const b = B[S + "_Finger" + n + k]; if (!b) continue; const a = V(0, 0, 0).setFromMatrixColumn(b.matrixWorld, 2).normalize(); gira(S + "_Finger" + n + k, a, -(0.14 + n * 0.04)); }
  });
  gira("Neck", Y, pose.rosto * 0.4); gira("Head", Y, pose.rosto * 0.6); gira("Head", X, pose.queixo); gira("Head", Z, pose.tomba);
  g.rotation.y = pose.corpo; g.updateMatrixWorld(true);
  const eye = B.LEye.getWorldPosition(V(0, 0, 0)).add(B.REye.getWorldPosition(V(0, 0, 0))).multiplyScalar(0.5), c = new T.PerspectiveCamera(19, ${W} / ${H}, 0.1, 20);
  // Olhar na câmera; enquadra da cintura até um palmo acima da cabeça.
  const centro = eye.y - 0.25; c.position.set(0, centro + 0.1, 2.8); c.lookAt(0, centro, 0);
  for (const n of ["LEye", "REye"]) { const p = B[n].getWorldPosition(V(0, 0, 0)), q = B.Head.getWorldQuaternion(new T.Quaternion()), vai = c.position.clone().sub(p).normalize(), ja = V(Math.sin(pose.corpo + pose.rosto), -Math.sin(pose.queixo), Math.cos(pose.corpo + pose.rosto)).normalize(), t = new T.Quaternion().setFromUnitVectors(ja, vai), e = V(t.x, t.y, t.z); void q; gira(n, e.clone().normalize(), Math.min(0.35, 2 * Math.atan2(e.length(), t.w))); }
  r.setClearColor(0, 0); r.render(s, c);
  return r.domElement.toDataURL("image/png");
};
window.pronto = true;
</script>`;
const files = (q, a) => {
  const u = new URL(q.url, "http://x").pathname;
  if (u === "/") return a.setHeader("content-type", "text/html").end(page);
  const glb = /^\/glb\/(\w+)$/.exec(u),
    file = glb ? path.join(root, `public/turma/${glb[1]}.glb`) : path.join(root, "node_modules/three", path.normalize(u.replace("/three/", "/")));
  if (file.endsWith("js")) a.setHeader("content-type", "text/javascript");
  createReadStream(file)
    .on("error", () => a.writeHead(404).end())
    .pipe(a);
};
const asked = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(poses),
  server = createServer(files);
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}`);
  await p.waitForFunction(() => window.pronto, null, { timeout: 30000 });
  for (const id of asked) {
    const png = await p.evaluate(([id, pose]) => window.tira(id, pose), [id, poses[id]]),
      { size } = await sharp(Buffer.from(png.split(",")[1], "base64"))
        .resize(W, H, { kernel: "lanczos3" })
        .webp({ quality: 88, alphaQuality: 95, effort: 6 })
        .toFile(path.join(out, `${id}.webp`));
    console.log(`${id}: ${(size / 1024).toFixed(0)} KB`);
  }
} finally {
  await browser.close();
  server.close();
}
