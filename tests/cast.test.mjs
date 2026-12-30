import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "vite";
import * as T from "three";

// A textura da pele fica na fila para sempre: aqui só interessa a forma.
globalThis.Worker = class {
  postMessage() {}
  terminate() {}
};
const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
});
after(() => vite.close());
const { person, arm } = await vite.ssrLoadModule("/src/game/actors.ts"),
  { source, rehearse, seated, billing, mold, BONE, CREW } =
    await vite.ssrLoadModule("/src/game/troupe.ts");
const file = (piece) => new URL(`../public/cast/${piece}.bin`, import.meta.url);
source.read = async (piece) => {
  const b = readFileSync(file(piece));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
};
const story = [
    ...["kai", "guard", "first", "maya", "iris", "copy"],
    ...["sleeper", "waker", "tankman", "tankwoman"],
  ],
  // A turma do multiplayer passa pelas mesmas provas de mão, pé e lado.
  roles = [...story, ...CREW],
  // Da turma, cada um só baixa o próprio braço.
  sleeves = ["kai", "first", "maya", "iris", "cael", ...CREW],
  pieces = [...roles, ...sleeves.map((s) => s + "-arm")],
  own = (x) => x;
await rehearse(pieces);

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** Quais pontos da malha seguem, antes de tudo, cada osso. */
const followers = new WeakMap();
function members(geometry) {
  let map = followers.get(geometry);
  if (map) return map;
  followers.set(geometry, (map = new Map()));
  const { skinIndex, skinWeight, position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    let best = 0;
    for (let k = 1; k < 4; k++)
      if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best))
        best = k;
    const bone = skinIndex.getComponent(i, best);
    if (map.has(bone)) map.get(bone).push(i);
    else map.set(bone, [i]);
  }
  return map;
}
/** Pontos da malha, já na pose, presos aos ossos pedidos; `most` por osso. */
function points(mesh, bones, most = 60) {
  const map = members(mesh.geometry),
    out = [];
  for (const bone of bones) {
    const all = map.get(bone) ?? [],
      step = Math.max(1, Math.floor(all.length / most));
    for (let n = 0; n < all.length; n += step)
      out.push(mesh.getVertexPosition(all[n], v()).applyMatrix4(mesh.matrixWorld));
  }
  return out;
}
const mean = (l) =>
  l.reduce((s, p) => s.add(p), v()).divideScalar(Math.max(1, l.length));
/** Ossos da mão a partir do osso dela: quinze falanges, três por dedo. */
const digit = (hand, n) =>
  new Set([1, 2, 3].map((k) => hand + n * 3 + k));
/**
 * Mão direita ou esquerda, medida na malha: com os dedos para cima e a palma
 * para quem olha, o polegar da direita fica de um lado e o da esquerda do outro.
 * Um espelhamento troca o sinal; girar o braço, não.
 */
function chirality(mesh, hand, curl) {
  mesh.updateMatrixWorld(true);
  const palm = mean(points(mesh, new Set([hand]))),
    thumb = mean(points(mesh, digit(hand, 4))),
    middle = mean(points(mesh, digit(hand, 1)));
  curl();
  mesh.parent.updateMatrixWorld(true);
  const closed = mean(points(mesh, digit(hand, 1)));
  const fingers = middle.clone().sub(palm),
    inward = closed.sub(middle);
  return Math.sign(fingers.cross(inward).dot(thumb.sub(palm)));
}

test("O elenco cabe em três megas, a turma em dois, e em qualquer placa", () => {
  let total = 0,
    party = 0;
  for (const piece of pieces) {
    assert.ok(existsSync(file(piece)), piece);
    const { size } = statSync(file(piece));
    if (CREW.includes(piece.replace("-arm", ""))) party += size;
    else total += size;
    const near = mold(piece).index.count / 3,
      far = mold(piece, true).index.count / 3;
    assert.ok(near > 500 && near <= 37000, `${piece}: ${near} triângulos`);
    assert.ok(far <= 9000, `${piece} de longe: ${far} triângulos`);
  }
  assert.ok(total < 3 * 1024 * 1024, `${(total / 1048576).toFixed(2)} MB`);
  assert.ok(party < 2 * 1024 * 1024, `${(party / 1048576).toFixed(2)} MB`);
  assert.equal(CREW.length, 6);
  assert.ok(seated());
  // Ninguém da turma aparece nas cenas da história.
  for (const piece of billing.flat()) {
    assert.ok(pieces.includes(piece), piece);
    assert.ok(!CREW.includes(piece.replace("-arm", "")), piece);
  }
});

const poses = {
  "em pé": () => {},
  "um passo": (p) => p.walk(0.9),
  "outro passo": (p) => p.walk(0.9 + Math.PI),
  "braços para a frente": (p) => [0, 1].forEach((i) => p.reach(i, 1.4, 0.1, 0.4)),
  "braços abertos": (p) => [0, 1].forEach((i) => p.reach(i, 0.8, 1.3, 0.8)),
  "mãos no vidro": (p) => {
    p.palm(0, v(-0.2, 1.45, 0.42));
    p.palm(1, v(0.2, 1.4, 0.42));
  },
  sentada: (p) => {
    p.sit();
    [0, 1].forEach((i) => p.reach(i, 0.62, 0.12, 0.75));
  },
};
for (const who of roles)
  test(`${who}: mão direita é direita e esquerda é esquerda em toda pose`, () => {
    for (const [name, pose] of Object.entries(poses))
      for (const i of [0, 1]) {
        const p = person(own, { who });
        pose(p);
        p.grab(i, 0.1);
        p.root.updateMatrixWorld(true);
        const hand = BONE.arm(i) + 4,
          at = `${who}, ${name}, ${i ? "esquerda" : "direita"}`;
        assert.equal(
          chirality(p.mesh, hand, () => p.grab(i, 0.75, 0.75, 0.1)),
          i ? -1 : 1,
          at,
        );
        const shoulder = p.arms[i].upper.getWorldPosition(v());
        assert.ok(i ? shoulder.x > 0.1 : shoulder.x < -0.1, at + ": ombro");
      }
  });

for (const who of roles)
  test(`${who}: pés no lado certo, apontando para a frente`, () => {
    for (const name of ["em pé", "um passo", "outro passo"])
      for (const i of [0, 1]) {
        const p = person(own, { who });
        poses[name](p);
        p.root.updateMatrixWorld(true);
        const foot = BONE.leg(i) + 4,
          sole = points(p.mesh, [foot], Infinity),
          node = p.legs[i].foot,
          back = node.matrixWorld.clone().invert(),
          local = sole.map((q) => q.applyMatrix4(back)),
          at = `${who}, ${name}, pé ${i ? "esquerdo" : "direito"}`,
          tip = local.reduce((a, b) => (b.z > a.z ? b : a)),
          heel = Math.min(...local.map((q) => q.z)),
          xs = local.filter((q) => q.z > tip.z - 0.045).map((q) => q.x),
          middle = (Math.min(...xs) + Math.max(...xs)) / 2;
        assert.ok(tip.z > -heel, at + ": aponta para trás");
        // O dedão, que é a ponta mais comprida, fica do lado de dentro.
        assert.ok((i ? middle - tip.x : tip.x - middle) > 0, at + ": trocado");
        assert.ok(node.getWorldPosition(v()).x * (i ? 1 : -1) > 0, at);
      }
  });

test("Em primeira pessoa cada braço é o do lado pedido e o polegar fecha para dentro", () => {
  for (const who of sleeves)
    for (const right of who === "cael" ? [true] : [false, true]) {
      const a = arm(own, { who, right }),
        mesh = a.root.children.find((o) => o.isSkinnedMesh),
        at = `${who}, ${right ? "direita" : "esquerda"}`;
      a.curl(0.1);
      a.root.updateMatrixWorld(true);
      assert.equal(
        chirality(mesh, 0, () => a.curl(0.75, 0.75, 0.1)),
        right ? 1 : -1,
        at,
      );
      const tip = (k) => {
        a.curl(k);
        a.root.updateMatrixWorld(true);
        return a.press.getWorldPosition(v());
      };
      const open = tip(0),
        fist = tip(1),
        side = right ? -1 : 1;
      assert.ok(open.x * side > 0.05, at + ": polegar aberto");
      // No punho ele cruza por cima dos dedos, do lado da palma.
      assert.ok(fist.x * side < 0.01 && fist.y < -0.045, at + ": polegar fechado");
    }
});

test("Na abertura o dedo toca a tecla e o punho toca a porta sem entrar nela", async () => {
  const { chaseTrack, onTrack, cue } = await vite.ssrLoadModule(
      "/src/game/coldOpen.ts",
    ),
    { poseAt } = await vite.ssrLoadModule("/src/game/prologue.ts"),
    { loadFloor } = await vite.ssrLoadModule("/src/game/maze.ts");
  loadFloor(0, 777);
  const track = chaseTrack(),
    end = onTrack(track, track.length);
  /** Até onde a malha da mão avança na direção da porta. */
  const reach = (h, fist) => {
    const a = arm(own, { who: "kai", right: h.side === 1 }),
      mesh = a.root.children.find((o) => o.isSkinnedMesh);
    a.curl(1, fist ? 1 : 0.02, fist ? 1 : 0.9);
    a.root.position.set(h.x, h.y, h.z);
    a.root.rotation.set(h.pitch, h.yaw, h.roll, "YXZ");
    a.root.updateMatrixWorld(true);
    const all = [...members(mesh.geometry).keys()];
    return Math.max(
      ...points(mesh, all, Infinity).map(
        (p) => (p.x - end.x) * end.dx + (p.z - end.z) * end.dz,
      ),
    );
  };
  for (const t of cue.type) {
    const s = reach(poseAt(track, t, true).hands[0], false);
    assert.ok(Math.abs(s - 2.019) < 0.012, `dedo a ${s}`);
  }
  for (const [t, ...sides] of cue.pound)
    for (const h of poseAt(track, t, true).hands)
      if (sides.includes(h.side)) {
        const s = reach(h, true);
        assert.ok(s > 2.255 && s <= 2.281, `punho a ${s}`);
      }
});

test("O olho de vidro da Kai é o esquerdo dela", () => {
  const { position, kind } = mold("kai").attributes,
    lit = { 8: [], 9: [] };
  for (let i = 0; i < position.count; i++)
    lit[Math.round(kind.getX(i) * 255)]?.push(position.getX(i));
  assert.ok(lit[8].length && lit[9].length);
  assert.ok(lit[8].every((x) => x < 0) && lit[9].every((x) => x > 0));
});

test("Ninguém divide nem some com a malha dos outros", () => {
  const a = person(own, { who: "guard" }),
    b = person(own, { who: "guard" });
  assert.equal(a.mesh.geometry, b.mesh.geometry);
  assert.ok(a.mesh.geometry.userData.shared);
  a.lighten(true);
  assert.notEqual(a.mesh.geometry, b.mesh.geometry);
});

test("A lanterna alcança a mão que pega o crachá", async () => {
  const { flesh } = await vite.ssrLoadModule("/src/game/flesh.ts");
  let seen;
  const { material } = flesh({ key: "teste", patch: (s) => (seen = s) }),
    { vertexShader, fragmentShader } = T.ShaderLib.lambert;
  material.onBeforeCompile({ uniforms: {}, vertexShader, fragmentShader });
  // Os dois pontos em que badges.ts pendura a luz devolvida e a profundidade.
  assert.ok(seen.fragmentShader.includes("#include <emissivemap_fragment>"));
  assert.ok(seen.vertexShader.includes("#include <project_vertex>"));
  assert.ok(seen.fragmentShader.includes("totalEmissiveRadiance += fGlow"));
});

test("Quem está atrás da água dispensa as texturas, e ninguém pinta o avesso", () => {
  const programs = [true, false].map((murky) => {
    const { material } = person(own, { who: "tankman", murky }).mesh,
      { vertexShader, fragmentShader } = T.ShaderLib.lambert,
      shader = { uniforms: {}, vertexShader, fragmentShader };
    assert.equal(material.side, T.FrontSide);
    material.onBeforeCompile(shader);
    // Tudo o que o brilho e o contorno usam existe nos dois acabamentos.
    for (const name of ["vec3 fC =", "float fR =", "fShine =", "fA2 =", "vec3 fFlat =", "fSoft ="])
      assert.ok(shader.fragmentShader.includes(name), name);
    return [material.customProgramCacheKey(), shader.fragmentShader];
  });
  assert.notEqual(programs[0][0], programs[1][0]);
  assert.ok(!programs[0][1].includes("texture2D(npSkin"));
  assert.ok(programs[1][1].includes("texture2D(npSkin"));
});

test("No reflexo a palma encosta no vidro e os lados aparecem trocados", () => {
  const BONES = [0, 1].map((i) => BONE.arm(i) + 4),
    at = v(0.24, 1.42, 0.42);
  const signs = [1, -1].map((flip) => {
    const p = person(own, { who: "kai" });
    p.root.scale.x = flip;
    p.root.updateMatrixWorld(true);
    // Direita dela: -X de frente para nós, +X no espelho.
    const goal = at.clone().setX(-flip * at.x);
    p.palm(0, goal, 1);
    p.mesh.updateMatrixWorld(true);
    const palm = mean(points(p.mesh, new Set([BONES[0]]))),
      tips = mean(points(p.mesh, digit(BONES[0], 1)));
    assert.ok(palm.distanceTo(goal) < 0.05, `palma a ${palm.distanceTo(goal)}`);
    assert.ok(tips.y > palm.y + 0.04, "dedos para cima");
    return chirality(p.mesh, BONES[0], () => p.grab(0, 0.75, 0.75, 0.1));
  });
  assert.equal(signs[0], -signs[1]);
});
