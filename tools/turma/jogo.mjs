// As pessoas dentro do jogo: lê public/turma/<id>.glb (a turma) ou
// TURMA_BASE/historia/<id>.glb (a história, feita por tools/historia) e grava em public/cast
//   <id>.bin          corpo, com a versão de longe nos mesmos vértices
//   <id>-arm.bin      o braço esquerdo dela em primeira pessoa (o direito é o reflexo)
//   <id>.webp         cor de todos os materiais em uma folha só
//   <id>-relevo.webp  R e G: relevo; B: aspereza; transparência: quanto é pele, de
//                     meio a inteiro. Nos fios de cabelo, a folha é o recorte deles
//
//   node tools/turma/jogo.mjs            os seis da turma
//   node tools/turma/jogo.mjs historia   todos da história
//   node tools/turma/jogo.mjs cida teo   só estes (com --malha, sem regravar a pintura)
//
// Precisa de @gltf-transform/core, @gltf-transform/extensions, meshoptimizer e sharp,
// que não são do jogo: `npm i --no-save` deles ou TURMA_LIBS=<pasta com node_modules>.
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { createServer } from "vite";

const root = path.join(import.meta.dirname, "../.."),
  need = createRequire(path.join(process.env.TURMA_LIBS ?? root, "nada.js")),
  lib = (name) => import(pathToFileURL(need.resolve(name)).href),
  { NodeIO } = await lib("@gltf-transform/core"),
  { ALL_EXTENSIONS } = await lib("@gltf-transform/extensions"),
  { MeshoptDecoder, MeshoptEncoder } = await lib("meshoptimizer"),
  { MeshoptSimplifier } = await lib("meshoptimizer/simplifier"),
  sharp = (await lib("sharp")).default;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const vite = await createServer({
    root,
    configFile: false,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  }),
  { BODY, BONE, CREW, DIGITS, EYES, THUMB, fingers, fold, jointsOf, pack } =
    await vite.ssrLoadModule("/src/game/troupe.ts"),
  { FIST } = await vite.ssrLoadModule("/src/game/actors.ts"),
  { scene } = await vite.ssrLoadModule("/tools/elenco/enxuga.ts");

const out = process.env.TURMA_SAIDA ?? path.join(root, "public/cast"),
  /** Lado da folha de pintura e de cada quarto dela. */
  SHEET = 2048,
  CELL = SHEET / 2,
  FAR = 3600,
  KIND = { painted: 12, cut: 13, eye: 14, right: 8, left: 9, lamp: 7 },
  /** Da história: quem existe e de quem se vê o braço em primeira pessoa. Do Cael, só ele. */
  STORY = ["kai", "copy", "sleeper", "waker", "first", "maya", "iris", "guard", "cael", "tankman", "tankwoman"],
  ARMS = [...CREW, "kai", "first", "maya", "iris", "cael"],
  /** A cópia acordada no leito é a mesma que fica em pé: uma pintura só. */
  SAME = { waker: "copy" },
  /** Vistos através de água turva: folha menor. */
  SMALL = ["tankman", "tankwoman"];
mkdirSync(out, { recursive: true });
const V = (...a) => new T.Vector3(...a),
  ss = (a, b, x) => T.MathUtils.smoothstep(x, a, b),
  byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));

/** Tudo do GLB em listas simples, em metros, na pose em que a pessoa foi modelada. */
async function read(id) {
  const doc = await io.read(CREW.includes(id) ? path.join(root, `public/turma/${id}.glb`) : path.join(process.env.TURMA_BASE, `historia/${SAME[id] ?? id}.glb`)),
    R = doc.getRoot(),
    at = new Map(R.listNodes().map((n) => [n.getName(), new T.Matrix4().fromArray(n.getWorldMatrix())])),
    m = { pos: [], nor: [], uv: [], skin: [], mat: [], idx: [] },
    mats = R.listMaterials();
  for (const node of R.listNodes()) {
    const mesh = node.getMesh(),
      skin = node.getSkin();
    if (!mesh) continue;
    const joints = skin?.listJoints() ?? [],
      ibm = skin?.getInverseBindMatrices(),
      pose = joints.map((j, i) =>
        new T.Matrix4().fromArray(j.getWorldMatrix()).multiply(new T.Matrix4().fromArray(ibm.getElement(i, []))),
      ),
      own = new T.Matrix4().fromArray(node.getWorldMatrix());
    for (const prim of mesh.listPrimitives()) {
      const [P, N, U, J, W] = ["POSITION", "NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"].map((s) => prim.getAttribute(s)),
        from = m.pos.length,
        mat = mats.indexOf(prim.getMaterial()),
        M = new T.Matrix4(),
        K = new T.Matrix3();
      for (let i = 0; i < P.getCount(); i++) {
        const j = J?.getElement(i, []) ?? [],
          w = W?.getElement(i, []) ?? [],
          sum = w.reduce((a, b) => a + b, 0),
          on = j.map((b, k) => [joints[b]?.getName(), w[k] / sum]).filter((x) => x[1] > 0.002);
        if (on.length) {
          M.elements.fill(0);
          j.forEach((b, k) => w[k] && M.elements.forEach((_, e) => (M.elements[e] += (pose[b].elements[e] * w[k]) / sum)));
        } else {
          M.copy(own);
          on.push(["Bip01_Head", 1]);
        }
        K.getNormalMatrix(M);
        m.pos.push(V(...P.getElement(i, [])).applyMatrix4(M));
        m.nor.push(V(...N.getElement(i, [])).applyMatrix3(K).normalize());
        m.uv.push(U ? U.getElement(i, []).slice(0, 2) : [0.5, 0.5]);
        m.skin.push(on);
        m.mat.push(mat);
      }
      const I = prim.getIndices();
      for (let i = 0; i < (I ?? P).getCount(); i++) m.idx.push(from + (I ? I.getScalar(i) : i));
    }
  }
  return { ...m, at, mats };
}

const SIDE = ["R", "L"];
/** Por osso do jogo, a matriz que leva um ponto da pessoa (em pé, modelada) ao espaço dele. */
function rig(id, at) {
  const spot = (n) => V().setFromMatrixPosition(at.get(`Bip01_${n}`)),
    eyes = (spot("LEye").y + spot("REye").y) / 2,
    s = EYES / eyes,
    J = jointsOf(id),
    B = J.build ?? BODY,
    // O quadril da pessoa cai onde o do jogo está.
    off = V(0, 0, B.hip[2] - spot("L_Thigh").z * s),
    put = (v) => v.clone().multiplyScalar(s).add(off),
    here = new T.Matrix4().makeScale(s, s, s).setPosition(off),
    M = new Array(BONE.count),
    at0 = (g) => new T.Matrix4().makeTranslation(-g[0], -g[1], -g[2]).multiply(here);
  const warn = (name, got, want) => {
    const d = got.distanceTo(V(...want));
    if (d > 0.012) console.warn(`  ! ${id}: ${name} a ${(d * 100).toFixed(1)} cm do lugar em troupe.ts: ${got.toArray().map((x) => x.toFixed(3))}`);
  };
  M[BONE.hips] = at0([0, B.hips, 0]);
  M[BONE.torso] = M[BONE.hips];
  M[BONE.neck] = at0(B.neck);
  M[BONE.head] = at0(BODY.head);
  warn("pescoço", put(spot("Neck")), B.neck);
  /** Espaço de um osso: origem, eixos (no mundo da pessoa) e escala por eixo. */
  const frame = (o, x, y, z, k = V(1, 1, 1)) =>
    new T.Matrix4()
      .makeScale(k.x, k.y, k.z)
      .multiply(new T.Matrix4().makeBasis(x, y, z).transpose())
      .multiply(new T.Matrix4().makeTranslation(-o.x, -o.y, -o.z))
      .multiply(here);
  const hands = [];
  SIDE.forEach((S, i) => {
    const sgn = i ? 1 : -1,
      [thigh, calf, foot] = ["Thigh", "Calf", "Foot"].map((n) => put(spot(`${S}_${n}`))),
      mir = (v) => [sgn * v[0], v[1], v[2]];
    warn("quadril", thigh, mir(B.hip));
    warn("joelho", calf, mir(B.knee));
    warn("tornozelo", foot, mir(B.ankle));
    const L = BONE.leg(i);
    M[L] = M[L + 1] = M[L + 5] = at0(mir(B.hip));
    M[L + 2] = M[L + 3] = at0(mir(B.knee));
    M[L + 4] = at0(mir(B.ankle));
    const A = BONE.arm(i),
      [sh, el, wr] = ["UpperArm", "Forearm", "Hand"].map((n) => put(spot(`${S}_${n}`)));
    warn("ombro", sh, mir(J.shoulder));
    warn("cotovelo", el, mir(J.elbow));
    warn("punho", wr, mir(J.wrist));
    // Braço: Y volta pelo osso, Z é para onde o cotovelo dobra.
    const up = sh.clone().sub(el).normalize(),
      down = el.clone().sub(wr).normalize(),
      X = V().crossVectors(up, wr.clone().sub(el)).normalize(),
      axes = (y) => [X, y, V().crossVectors(X, y)];
    M[A] = M[A + 1] = frame(sh, ...axes(up));
    M[A + 2] = M[A + 3] = M[BONE.twist(i)] = frame(el, ...axes(down));
    // Mão, no espaço da palma: dedos em -Z, palma em -Y, polegar para dentro.
    const k = [0, 1, 2, 3].map((n) => put(spot(`${S}_Finger${n + 1}`))),
      reach = k.reduce((a, p) => a + p.distanceTo(wr) / 4, 0),
      want = DIGITS.reduce((a, [x, z]) => a + Math.hypot(x, z) / 4, 0),
      wide = (DIGITS[0][0] - DIGITS[3][0]) / k[0].distanceTo(k[3]),
      z = wr.clone().sub(k[0].clone().lerp(k[1], 0.5).lerp(k[2].clone().lerp(k[3], 0.5), 0.5)).normalize(),
      x = k[0].clone().sub(k[3]).multiplyScalar(sgn);
    x.addScaledVector(z, -x.dot(z)).normalize();
    const y = V().crossVectors(z, x),
      size = V(wide, (wide + want / reach) / 2, want / reach),
      palm = frame(wr, x, y, z, size),
      toHand = new T.Matrix4().makeBasis(V(0, 0, sgn), V(sgn, 0, 0), V(0, 1, 0));
    M[A + 4] = toHand.clone().multiply(palm);
    // Os dedos deste esqueleto dobram todos em volta do mesmo eixo próprio.
    const turn = (n) => [0, 1, 2].map((c) => V().setFromMatrixColumn(at.get(`Bip01_${S}_Finger${n}`), c).normalize());
    let nail = 1,
      sign = 1,
      most = 0;
    for (const c of [1, 2]) {
      const d = turn(2)[c].dot(y);
      if (Math.abs(d) > most) [most, nail, sign] = [Math.abs(d), c, Math.sign(d)];
    }
    for (let n = 0; n < 5; n++) {
      const name = n < 4 ? n + 1 : 0,
        row = ["", 1, 2].map((e) => put(spot(`${S}_Finger${name}${e}`))),
        long = n < 4 ? DIGITS[n].slice(3, 6) : THUMB.long;
      for (let e = 0; e < 3; e++) {
        const [dir, , ] = turn(`${name}${e || ""}`),
          zf = e < 2 ? row[e].clone().sub(row[e + 1]).normalize() : dir.clone().negate(),
          yf = turn(`${name}${e || ""}`)[nail].clone().multiplyScalar(sign);
        yf.addScaledVector(zf, -yf.dot(zf)).normalize();
        const xf = V().crossVectors(yf, zf),
          along = e < 2 ? long[e] / row[e].distanceTo(row[e + 1]) : long[1] / row[1].distanceTo(row[2]);
        M[A + 5 + n * 3 + e] = frame(row[e], xf, yf, zf, V(size.y, size.y, along));
      }
    }
    hands.push({ size, palm });
  });
  return { M, J, B };
}

/** Os ossos do modelo nos do jogo, já com os meios-ossos das juntas. */
function weigh(on, x) {
  const w = new Map(),
    add = (b, k) => k > 1e-4 && w.set(b, (w.get(b) ?? 0) + k);
  for (const [name, k] of on) {
    const m = /^Bip01_([LR])_(\w+?)(\d*)$/.exec(name);
    if (!m) {
      if (/^Bip01(_Pelvis)?$/.test(name)) add(BONE.hips, k);
      else if (name === "Bip01_Spine") (add(BONE.hips, k * 0.55), add(BONE.torso, k * 0.45));
      else if (name === "Bip01_Spine1") (add(BONE.hips, k * 0.12), add(BONE.torso, k * 0.88));
      else if (name === "Bip01_Spine2") add(BONE.torso, k);
      else if (name === "Bip01_Neck") add(BONE.neck, k);
      else add(BONE.head, k);
      continue;
    }
    const i = +(m[1] === "L"),
      A = BONE.arm(i),
      L = BONE.leg(i);
    if (m[2] === "Finger") {
      const n = +m[3][0],
        e = +(m[3][1] ?? 0);
      add(A + 5 + (n ? n - 1 : 4) * 3 + e, k);
    } else add({ Clavicle: BONE.torso, UpperArm: A + 1, Forearm: A + 3, Hand: A + 4, Thigh: L + 1, Calf: L + 3, Foot: L + 4, Toe: L + 4 }[m[2]] ?? BONE.torso, k);
  }
  const halve = (p, half, c) => {
    const k = Math.min(w.get(p) ?? 0, w.get(c) ?? 0);
    if (k < 1e-3) return;
    w.set(p, w.get(p) - k);
    w.set(c, w.get(c) - k);
    add(half, 2 * k);
  };
  for (const i of [0, 1]) {
    const A = BONE.arm(i),
      L = BONE.leg(i);
    halve(BONE.torso, A, A + 1);
    halve(A + 1, A + 2, A + 3);
    halve(BONE.hips, L, L + 1);
    halve(L + 1, L + 2, L + 3);
    // O antebraço gira aos poucos: inteiro no cotovelo, meio caminho no punho.
    const f = w.get(A + 3);
    if (f) {
      const t = ss(0.3, 0.92, x.along[i]);
      w.set(A + 3, f * (1 - t));
      add(BONE.twist(i), f * t);
    }
  }
  const l = [...w].filter((a) => a[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4),
    sum = l.reduce((a, b) => a + b[1], 0);
  return l.map(([b, k]) => [b, k / sum]);
}

/** Cada aresta ganha um ponto no meio, na curva que as normais pedem: a mão deixa de ser facetada. */
function round(m, pick = () => true) {
  const same = new Map(),
    key = (p) => [p.x, p.y, p.z].map((v) => Math.round(v * 5e4)).join(),
    soft = m.pos.map((p, i) => {
      const k = key(p),
        n = same.get(k) ?? same.set(k, V()).get(k);
      n.add(m.nor[i]);
      return n;
    });
  for (const n of same.values()) n.normalize();
  const o = { ...m, pos: [...m.pos], nor: [...m.nor], uv: [...m.uv], skin: [...m.skin], mat: [...m.mat], idx: [] },
    made = new Map(),
    // Aresta vizinha de quem não muda fica reta: sem isso abriria uma fresta.
    fixed = new Set();
  for (const t of chunk(m.idx)) if (!pick(t)) for (let e = 0; e < 3; e++) fixed.add([key(m.pos[t[e]]), key(m.pos[t[(e + 1) % 3]])].sort().join("/"));
  const mid = (a, b) => {
    const k = a < b ? a + "/" + b : b + "/" + a;
    let v = made.get(k);
    if (v === undefined) {
      const A = m.pos[a],
        B = m.pos[b],
        d = B.clone().sub(A),
        p = A.clone().add(B).multiplyScalar(0.5);
      if (!fixed.has([key(A), key(B)].sort().join("/"))) p.addScaledVector(soft[a], -d.dot(soft[a]) / 8).addScaledVector(soft[b], d.dot(soft[b]) / 8);
      v = o.pos.push(p) - 1;
      o.nor.push(m.nor[a].clone().add(m.nor[b]).normalize());
      o.uv.push([0, 1].map((q) => (m.uv[a][q] + m.uv[b][q]) / 2));
      const w = new Map();
      for (const l of [m.skin[a], m.skin[b]]) for (const [n, q] of l) w.set(n, (w.get(n) ?? 0) + q / 2);
      o.skin.push([...w]);
      o.mat.push(m.mat[a]);
      made.set(k, v);
    }
    return v;
  };
  for (const t of chunk(m.idx)) {
    if (!pick(t)) {
      o.idx.push(...t);
      continue;
    }
    const [a, b, c] = t,
      ab = mid(a, b),
      bc = mid(b, c),
      ca = mid(c, a);
    o.idx.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return o;
}
const chunk = (idx) => Array.from({ length: idx.length / 3 }, (_, t) => [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]);

/** Folha de cabelo recebe luz como parte da cabeleira, não como papel solto. */
function comb(m, centre) {
  m.pos.forEach((p, v) => {
    if (m.mats[m.mat[v]].getAlphaMode() === "OPAQUE") return;
    const n = m.nor[v],
      out = p.clone().sub(centre).normalize();
    if (n.dot(out) < 0) n.negate();
    n.lerp(out, 0.7).normalize();
  });
}

/** Os quartos da folha: cabeça, corpo, fios e o que sobrar. */
function layout(mats) {
  const cells = new Map(),
    big = { head: [0, 0], body: [1, 0], opacity: [0, 1] },
    rest = mats.filter((m) => !(m.getName() in big));
  for (const m of mats) {
    const b = big[m.getName()];
    if (b) cells.set(m, { x: b[0] * CELL, y: b[1] * CELL, side: CELL });
  }
  const half = rest.length > 1 ? CELL / 2 : CELL;
  rest.forEach((m, i) => cells.set(m, { x: CELL + (i % 2) * half, y: CELL + (i >> 1) * half, side: half }));
  return mats.map((m) => cells.get(m));
}
async function pixels(tex, side, flat) {
  if (!tex) return Buffer.alloc(side * side * 4, Buffer.from(flat));
  return sharp(Buffer.from(tex.getImage())).ensureAlpha().resize(side, side, { kernel: "lanczos3", fit: "fill" }).raw().toBuffer();
}
/** A cor dos fios escorre para o vazio em volta: sem isso o recorte ganha um fio claro. */
function bleed(px, side) {
  const levels = [{ side, d: new Float32Array(side * side * 4) }];
  for (let i = 0; i < side * side; i++) {
    const a = px[i * 4 + 3] > 64 ? 1 : 0;
    for (let c = 0; c < 3; c++) levels[0].d[i * 4 + c] = px[i * 4 + c] * a;
    levels[0].d[i * 4 + 3] = a;
  }
  for (let l = levels[0]; l.side > 1; l = levels.at(-1)) {
    const n = l.side >> 1,
      d = new Float32Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) d[(y * n + x) * 4 + c] += l.d[((y * 2 + v) * l.side + x * 2 + u) * 4 + c];
    levels.push({ side: n, d });
  }
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      if (levels[0].d[i + 3]) continue;
      for (let l = 1; l < levels.length; l++) {
        const { side: n, d } = levels[l],
          j = ((y >> l) * n + (x >> l)) * 4;
        if (!d[j + 3]) continue;
        for (let c = 0; c < 3; c++) px[i + c] = d[j + c] / d[j + 3];
        break;
      }
    }
}
/** Chama `put(x, y)` em cada ponto da folha coberto pelos triângulos dados. */
function cover(tris, spot, put, edge = 2) {
  for (const t of tris) {
    const [a, b, c] = t.map((v) => spot[v].map((q) => q * SHEET)),
      area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])) - edge; y <= Math.max(a[1], b[1], c[1]) + edge; y++)
      for (let x = Math.floor(Math.min(a[0], b[0], c[0])) - edge; x <= Math.max(a[0], b[0], c[0]) + edge; x++) {
        const u = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (y + 0.5 - a[1]) * (c[0] - a[0])) / area,
          v = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / area,
          slack = edge / Math.sqrt(Math.abs(area));
        if (u >= -slack && v >= -slack && u + v <= 1 + slack && x >= 0 && y >= 0 && x < SHEET && y < SHEET) put(x, y);
      }
  }
}

async function paint(id, m, cells, spot) {
  const color = Buffer.alloc(SHEET * SHEET * 3, 90),
    relief = Buffer.alloc(SHEET * SHEET * 4, 128),
    metal = new Uint8Array(SHEET * SHEET),
    used = new Uint8Array(SHEET * SHEET);
  // O que nenhum triângulo usa é fundo: ele entraria como risco escuro nas costuras.
  cover(chunk(m.idx), spot, (x, y) => (used[y * SHEET + x] = 1), 0);
  await Promise.all(
    m.mats.map(async (mat, n) => {
      const { x: X, y: Y, side } = cells[n],
        f = mat.getBaseColorFactor(),
        srgb = f.slice(0, 3).map((c) => byte(c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)),
        c = await pixels(mat.getBaseColorTexture(), side, [...srgb, byte(f[3])]),
        r = await pixels(mat.getNormalTexture(), side, [128, 128, 255, 255]),
        cut = mat.getAlphaMode() !== "OPAQUE",
        // Verde é aspereza e azul, metal, cada um vezes o número do material.
        g = await pixels(mat.getMetallicRoughnessTexture(), side, [255, 255, 255, 255]);
      if (cut) {
        // O limite de cada material passa a ser sempre a metade.
        const edge = mat.getAlphaCutoff() * 255;
        for (let i = 3; i < c.length; i += 4) c[i] = c[i] < edge ? (127 * c[i]) / edge : 128 + (127 * (c[i] - edge)) / (255 - edge);
        bleed(c, side);
      } else {
        for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) c[(y * side + x) * 4 + 3] = r[(y * side + x) * 4 + 3] = g[(y * side + x) * 4 + 3] = used[(y + Y) * SHEET + x + X] * 255;
        for (const px of [c, r, g]) bleed(px, side);
      }
      const scale = mat.getNormalScale?.() ?? 1;
      for (let y = 0; y < side; y++)
        for (let x = 0; x < side; x++) {
          const i = (y * side + x) * 4,
            e = (y + Y) * SHEET + x + X,
            o = e * 3,
            q = e * 4;
          for (let k = 0; k < 3; k++) color[o + k] = mat.getBaseColorTexture() ? c[i + k] * Math.min(1, f[k]) ** (1 / 2.2) : c[i + k];
          if (cut) relief[q] = relief[q + 1] = relief[q + 2] = c[i + 3];
          else {
            for (let k = 0; k < 2; k++) relief[q + k] = 128 + (r[i + k] - 127.5) * scale;
            relief[q + 2] = g[i + 1] * mat.getRoughnessFactor();
            metal[e] = g[i + 2] * mat.getMetallicFactor();
          }
        }
    }),
  );
  // Onde é pele: a cor das bochechas dela, procurada no rosto, no pescoço e nas mãos.
  const named = (v, re) => m.skin[v].reduce((a, [b, k]) => a + (re.test(b) ? k : 0), 0),
    headMat = m.mats.findIndex((x) => x.getName() === "head"),
    probe = [];
  m.pos.forEach((_, v) => m.mat[v] === headMat && named(v, /Cheek|MNose|Masseter/) > 0.5 && probe.push(v));
  const px = (v) => [0, 1, 2].map((k) => color[(Math.floor(spot[v][1] * SHEET) * SHEET + Math.floor(spot[v][0] * SHEET)) * 3 + k]),
    mid = (l) => l.sort((a, b) => a - b)[l.length >> 1],
    // Ninguém à vista dentro da farda: nada ali é pele.
    tone = probe.length ? [0, 1, 2].map((k) => mid(probe.map((v) => px(v)[k]))) : [0, 255, 0],
    hue = ([r, g, b]) => [Math.log((r + 4) / (g + 4)), Math.log((g + 4) / (b + 4))],
    lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b,
    [h0, h1] = hue(tone),
    l0 = lum(tone),
    flesh = chunk(m.idx).filter((t) => m.mat[t[0]] === headMat || m.mats[m.mat[t[0]]].getName() === "pes" || (m.mats[m.mat[t[0]]].getName() === "body" && t.every((v) => named(v, /Hand|Finger|Neck|Head|Forearm|Clavicle|Calf|Foot|Jaw/) > 0.5))),
    done = new Uint8Array(SHEET * SHEET);
  cover(flesh, spot, (x, y) => {
    const i = y * SHEET + x;
    if (done[i]) return;
    done[i] = 1;
    const c = [color[i * 3], color[i * 3 + 1], color[i * 3 + 2]],
      [a, b] = hue(c),
      far = Math.hypot((a - h0) / 0.3, (b - h1) / 0.34),
      l = lum(c) / l0;
    relief[i * 4 + 3] = 128 + 127 * (1 - ss(0.75, 1.5, far)) * ss(0.3, 0.55, l) * (1 - ss(1.7, 2.3, l));
  });
  const raw = { raw: { width: SHEET, height: SHEET, channels: 3 } };
  if (meshOnly || SAME[id]) return { tone, metal };
  const fit = (s) => (SMALL.includes(id) ? s.resize(SHEET / 2, SHEET / 2, { kernel: "lanczos3" }) : s);
  await fit(sharp(color, raw)).webp({ quality: 84, smartSubsample: true, effort: 6 }).toFile(path.join(out, `${id}.webp`));
  await fit(sharp(relief, { raw: { ...raw.raw, channels: 4 } })).webp({ quality: 82, alphaQuality: 70, smartSubsample: true, effort: 6 }).toFile(path.join(out, `${id}-relevo.webp`));
  return { tone, metal };
}

/** Luz que chega a cada ponto: sombra macia de gola, queixo, aba e dobras. */
function shade(m) {
  const P = Float32Array.from(m.pos.flatMap((p) => p.toArray())),
    solid = chunk(m.idx).filter((t) => m.mats[m.mat[t[0]]].getAlphaMode() === "OPAQUE").flat(),
    hit = scene(P, Uint32Array.from(solid)),
    memo = new Map(),
    RAYS = 48;
  return m.pos.map((p, v) => {
    const n = m.nor[v],
      k = [p.x, p.y, p.z].map((a) => Math.round(a * 4000)).join() + [n.x, n.y, n.z].map((a) => Math.round(a * 3)).join();
    if (memo.has(k)) return memo.get(k);
    const t = Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0),
      a = V().crossVectors(n, t).normalize(),
      b = V().crossVectors(n, a);
    let sum = 0;
    for (let q = 0; q < RAYS; q++) {
      const r = Math.sqrt((q + 0.5) / RAYS),
        f = q * 2.399963,
        h = Math.sqrt(1 - r * r),
        d = V().addScaledVector(a, Math.cos(f) * r).addScaledVector(b, Math.sin(f) * r).addScaledVector(n, h),
        got = hit(p.x + n.x * 0.002, p.y + n.y * 0.002, p.z + n.z * 0.002, d.x, d.y, d.z, 0.22);
      sum += got < 0 ? 1 : Math.min(1, got / 0.09) ** 0.8 * 0.9;
    }
    const s = sum / RAYS;
    memo.set(k, s);
    return s;
  });
}

const octa = (x, y, z) => {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z);
  x /= l;
  y /= l;
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  return [Math.round((x + 1) * 127.5), Math.round((y + 1) * 127.5)];
};
/** Junta, enxuga a versão de longe e grava. `bones` já vem na numeração da peça. */
function save(piece, m, bones, light, metal, spot, far, bind) {
  // Vértice sem triângulo sai; os outros vão na ordem que a placa prefere.
  const idx = Uint32Array.from(m.idx),
    [name, count] = MeshoptEncoder.reorderMesh(idx, true, true),
    from = new Uint32Array(count);
  name.forEach((n, v) => n !== 0xffffffff && (from[n] = v));
  const n = count,
    at = Float32Array.from(Array.from(from, (v) => m.pos[v].toArray()).flat()),
    cut = (v) => m.mats[m.mat[from[v]]].getAlphaMode() !== "OPAQUE",
    extra = Float32Array.from(Array.from(from, (v) => [...m.nor[v].toArray(), ...spot[v]]).flat()),
    lots = [[], []];
  for (const t of chunk(idx)) lots[+cut(t[0])].push(...t);
  const keep = far / (idx.length / 3),
    lean = lots.flatMap((l, c) => {
      if (!l.length) return [];
      const goal = Math.floor((l.length * Math.min(1, keep * (c ? 1.5 : 1))) / 3) * 3,
        [r] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(l), at, 3, extra, 5, [0.35, 0.35, 0.35, 0.6, 0.6], null, Math.min(goal, l.length), 0.05, c ? [] : ["Prune"]);
      return [...r];
    }),
    lo = [9, 9, 9],
    hi = [-9, -9, -9];
  at.forEach((x, i) => {
    lo[i % 3] = Math.min(lo[i % 3], x);
    hi[i % 3] = Math.max(hi[i % 3], x);
  });
  const size = hi.map((h, a) => h - lo[a]),
    place = Uint16Array.from(at, (x, i) => Math.round(((x - lo[i % 3]) / size[i % 3]) * 65535)),
    planes = { skinIndex: new Uint8Array(n * 4), skinWeight: new Uint8Array(n * 4), normal: new Uint8Array(n * 2), tint: new Uint8Array(n * 4), kind: new Uint8Array(n * 2) },
    uv = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const v = from[i],
      eye = m.skin[v].reduce((a, [b, k]) => a + (/_[LR]Eye$/.test(b) ? k : 0), 0) > 0.5,
      g = byte(Math.sqrt(light[v]));
    let left = 255;
    bones[v].forEach(([b, k], q) => {
      const u = q === bones[v].length - 1 ? left : Math.min(left, Math.round(k * 255));
      left -= u;
      planes.skinIndex[i * 4 + q] = b;
      planes.skinWeight[i * 4 + q] = u;
    });
    planes.normal.set(octa(...m.nor[v].toArray()), i * 2);
    planes.tint.set([g, g, g, metal[Math.floor(spot[v][1] * SHEET) * SHEET + Math.floor(spot[v][0] * SHEET)]], i * 4);
    const name = m.mats[m.mat[v]].getName(),
      pupil = m.story ? (m.pos[v].x < 0 ? KIND.right : KIND.left) : KIND.eye;
    planes.kind.set([cut(i) ? KIND.cut : eye ? pupil : name === "visor" ? KIND.lamp : KIND.painted, 0], i * 2);
    uv.set(spot[v].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 65535)), i * 2);
  }
  const label = { verts: n, near: idx.length, far: lean.length, min: lo, size, drawn: true, ...(bind && { bind }) },
    file = gzipSync(pack(label, place, planes, idx, Uint32Array.from(lean), uv), { level: 9 });
  writeFileSync(path.join(out, `${piece}.bin`), file);
  console.log(`  ${piece}: ${idx.length / 3} / ${lean.length / 3} triângulos, ${n} vértices, ${(file.length / 1024).toFixed(0)} KB`);
}

/**
 * Modelada com as pontas dos pés bem abertas. Aqui elas fecham o quanto der, com
 * a ponta do sapato ainda do lado do dedão.
 */
function toes(m, M) {
  const feet = [0, 1].map((i) => {
      const b = BONE.leg(i) + 4;
      return m.pos.filter((_, v) => m.bones[v][0][0] === b).map((p) => p.clone().applyMatrix4(M[b]));
    }),
    ok = (a) =>
      feet.every((list, i) => {
        const turn = new T.Matrix4().makeRotationY((i ? -1 : 1) * a),
          l = list.map((p) => p.clone().applyMatrix4(turn)),
          tip = l.reduce((x, y) => (y.z > x.z ? y : x)),
          xs = l.filter((p) => p.z > tip.z - 0.045).map((p) => p.x),
          mid = (Math.min(...xs) + Math.max(...xs)) / 2;
        return (i ? mid - tip.x : tip.x - mid) > 0.002;
      }),
    angle = [0.14, 0.11, 0.08, 0.05, 0.02, 0, -0.03, -0.06, -0.1, 0.18, 0.22, 0.26, 0.3].find(ok);
  if (angle === undefined) return console.warn("  ! a ponta do sapato está do lado do mindinho");
  for (const i of [0, 1]) M[BONE.leg(i) + 4] = new T.Matrix4().makeRotationY((i ? -1 : 1) * angle).multiply(M[BONE.leg(i) + 4]);
}

const ARM = BONE.arm(1);
/** O braço esquerdo no espaço do punho, esticado para trás, com a mão aberta. */
function sleeve(id, m, M, J, light, metal, spot) {
  const palm = new T.Group(),
    { chain } = fingers(palm, 1),
    a = V(...J.shoulder).distanceTo(V(...J.elbow)),
    b = V(...J.elbow).distanceTo(V(...J.wrist)),
    // Do osso da mão (dedos em -Y) ao espaço do punho.
    flat = new T.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)).invert(),
    far = (up) => flat.clone().multiply(new T.Matrix4().makeTranslation(0, up, 0)),
    world = new Map([[ARM + 4, flat]]);
  palm.updateMatrixWorld(true);
  for (const o of [ARM, ARM + 1]) world.set(o, far(a + b));
  for (const o of [ARM + 2, ARM + 3, BONE.twist(1)]) world.set(o, far(b));
  chain.forEach((c, i) => world.set(ARM + 5 + i, c.matrixWorld));
  for (const [o, w] of world) world.set(o, w.clone().multiply(M[o]));
  const part = m.bones.map((l) => l.reduce((s, [o, k]) => s + (world.has(o) ? k : 0), 0)),
    tris = chunk(m.idx).filter((t) => t.every((v) => part[v] > 0.55)),
    used = new Set(tris.flat()),
    P = m.pos.map((p, v) => {
      if (!used.has(v)) return p;
      const q = V(),
        one = V();
      for (const [o, k] of m.bones[v]) if (world.has(o)) q.addScaledVector(one.copy(p).applyMatrix4(world.get(o)), k / part[v]);
      return q;
    }),
    K = new T.Matrix3(),
    N = m.nor.map((n, v) => {
      if (!used.has(v)) return n;
      const q = V(),
        one = V();
      for (const [o, k] of m.bones[v]) if (world.has(o)) q.addScaledVector(one.copy(n).applyMatrix3(K.getNormalMatrix(world.get(o))).normalize(), k);
      return q.normalize();
    }),
    bones = m.bones.map((l) => {
      const w = new Map();
      for (const [o, k] of l) {
        const c = o > ARM + 4 && o < ARM + 20 ? o - ARM - 4 : 0;
        w.set(c, (w.get(c) ?? 0) + k);
      }
      const r = [...w].sort((x, y) => y[1] - x[1]),
        sum = r.reduce((x, y) => x + y[1], 0);
      return r.map(([o, k]) => [o, k / sum]);
    });
  // A jaqueta dela é larga: de perto, o punho da manga acompanha o braço.
  if (id === "kai")
    for (const v of used) {
      const p = P[v],
        k = 1 - 0.27 * T.MathUtils.smoothstep(p.z, -0.05, 0.005) * (1 - T.MathUtils.smoothstep(p.z, 0.05, 0.26));
      p.x = 0.005 + (p.x - 0.005) * k;
      p.y = 0.002 + (p.y - 0.002) * k;
    }
  hug(P, bones, used, id);
  // A manga segue para trás até sair do quadro: ninguém vê onde o braço acaba.
  let end = -9;
  for (const v of used) end = Math.max(end, P[v].z);
  for (const v of used) {
    const k = (P[v].z - end + 0.16) / 0.16;
    if (k > 0) P[v].z += k * k * 0.6;
  }
  save(`${id}-arm`, { ...m, pos: P, nor: N, idx: tris.flat() }, bones, light, metal, spot, 2400);
}

/**
 * A mão fechada na lanterna: o dedo que entraria no cabo sobe um pouco no próprio
 * osso, e o que ainda sobra amassa a polpa dele, como em dedo de verdade.
 */
function hug(P, bones, used, id) {
  const palm = new T.Group(),
    digits = fingers(palm, 1),
    { curl, thumb, slant, seat, radius } = FIST.torch,
    r = radius + 0.0002;
  palm.updateMatrixWorld(true);
  const open = [new T.Matrix4(), ...digits.chain.map((b) => b.matrixWorld.clone())];
  fold(digits, curl, curl[0], thumb);
  palm.updateMatrixWorld(true);
  const move = [new T.Matrix4(), ...digits.chain.map((b) => b.matrixWorld.clone())].map((m, i) => m.multiply(open[i].clone().invert())),
    dorsal = open.map((m) => V().setFromMatrixColumn(m, 1)),
    axis = V(-Math.cos(slant), 0, Math.sin(slant)),
    through = V(...seat),
    M = new T.Matrix4(),
    /** Ponto na pega, a direção para fora do cabo e a que distância do eixo. */
    held = (v) => {
      M.elements.fill(0);
      for (const [o, k] of bones[v]) move[o].elements.forEach((e, i) => (M.elements[i] += e * k));
      const d = P[v].clone().applyMatrix4(M).sub(through),
        along = d.dot(axis);
      d.addScaledVector(axis, -along);
      return { d, far: d.length(), on: Math.abs(along) < 0.075 };
    },
    digit = (o) => (o ? Math.ceil(o / 3) : 0),
    lists = Array.from({ length: 6 }, () => []),
    said = [];
  for (const v of used) if (P[v].z < 0.03) lists[digit(bones[v][0][0])].push(v);
  for (const [n, list] of lists.entries()) {
    let up = 0;
    if (n)
      for (let i = 0; i < 14 && up < 0.0042; i++) {
        const least = Math.min(...list.map((v) => held(v)).filter((h) => h.on).map((h) => h.far));
        if (Math.abs(least - r) < 0.0005 || least > r + 0.012) break;
        // Longe do cabo, o dedo também chega até ele.
        const step = Math.max(-0.003 - up, Math.min(0.0042 - up, (r - least) * 0.6));
        if (Math.abs(step) < 1e-5) break;
        up += step;
        for (const v of used) for (const [o, k] of bones[v]) if (o && digit(o) === n) P[v].addScaledVector(dorsal[o], step * k);
      }
    let most = 0;
    for (const v of list) {
      const h = held(v);
      if (!h.on || h.far >= r) continue;
      most = Math.max(most, r - h.far);
      P[v].add(h.d.multiplyScalar((r - h.far) / h.far).transformDirection(M.clone().invert()).multiplyScalar(r - h.far));
    }
    said.push(`${(up * 1e3).toFixed(1)}+${(most * 1e3).toFixed(1)}`);
  }
  console.log(`  ${id}: pega da lanterna, mm por dedo (palma, indicador… polegar): ${said.join(" ")}`);
}

const words = process.argv.slice(2),
  meshOnly = words.includes("--malha"),
  names = words.filter((w) => !w.startsWith("--")),
  asked = names[0] === "historia" ? STORY : names.length ? names : CREW;
let bins = 0;
for (const id of asked) {
  if (!CREW.includes(id) && !STORY.includes(id)) throw Error(`Pessoa desconhecida: ${id}`);
  const raw = { ...(await read(id)), story: STORY.includes(id) },
    { M, J, B } = rig(id, raw.at),
    spotOf = (m, cells) =>
      m.uv.map(([u, v], i) => {
        const { x, y, side } = cells[m.mat[i]],
          wrap = (q) => (q < -0.002 || q > 1.002 ? q - Math.floor(q) : Math.max(0, Math.min(1, q))),
          fit = (q, o) => (o + 0.5 + wrap(q) * (side - 1)) / SHEET;
        return [fit(u, x), fit(v, y)];
      });
  console.log(`${id}: ${raw.idx.length / 3} triângulos, ${raw.mats.map((x) => x.getName()).join(" ")}`);
  comb(raw, V().setFromMatrixPosition(raw.at.get("Bip01_Head")).add(V(0, 0.08, 0.01)));
  const cells = layout(raw.mats);
  const { metal } = await paint(id, raw, cells, spotOf(raw, cells));
  const named = (m, v, re) => m.skin[v].reduce((a, [b, k]) => a + (re.test(b) ? k : 0), 0),
    ready = (m) => {
      const el = [0, 1].map((i) => V().setFromMatrixPosition(raw.at.get(`Bip01_${SIDE[i]}_Forearm`))),
        fo = [0, 1].map((i) => V().setFromMatrixPosition(raw.at.get(`Bip01_${SIDE[i]}_Hand`)).sub(el[i]));
      m.bones = m.skin.map((on, v) => weigh(on, { along: [0, 1].map((i) => m.pos[v].clone().sub(el[i]).dot(fo[i]) / fo[i].lengthSq()) }));
      return m;
    };
  const body = ready(raw);
  toes(body, M);
  const bind = M.map((x) => {
      const e = x.elements;
      return [0, 1, 2].map((r) => [0, 4, 8, 12].map((c) => +e[c + r].toFixed(6))).flat();
    });
  if (id !== "cael") save(id, body, body.bones, shade(body), metal, spotOf(body, cells), FAR, bind);
  if (!ARMS.includes(id)) continue;
  // De perto, a mão ganha quatro vezes mais pontos.
  const near = ready(round({ ...raw, bones: undefined }, (t) => t.some((v) => named(raw, v, /L_(Hand|Finger|Forearm|UpperArm)/) > 0.3)));
  sleeve(id, near, M, J, shade(near), metal, spotOf(near, cells));
}
const lot = STORY.includes(asked[0]) ? STORY : CREW;
for (const id of lot) for (const p of [id, `${id}-arm`]) bins += statSync(path.join(out, `${p}.bin`), { throwIfNoEntry: false })?.size ?? 0;
console.log(`Malhas da ${lot === CREW ? "turma" : "história"}: ${(bins / 1048576).toFixed(2)} MB`);
await vite.close();
