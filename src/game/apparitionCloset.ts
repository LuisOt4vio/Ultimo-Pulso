import * as T from "three";
import type { GLTFParser } from "three/examples/jsm/loaders/GLTFLoader.js";
import { readMoves, type Library } from "./apparitionMoves";
import { Rig } from "./apparitionRig";
import { shroudSkin, type Spell } from "./apparitionSkin";
import type { Body } from "./haunts";
import { served } from "./served";

// O armário das assombrações: busca public/sustos, desmonta o que veio e monta
// uma malha por material em um esqueleto só, em metros. Nada aqui desenha.

/** Na página do Claude os arquivos viajam como texto (ver tools/pagina.mjs). */
const asText = import.meta.env?.MODE === "claude";
/** Troca a busca pela rede (os testes leem do disco). */
export const closet = {
  read: async (file: string): Promise<ArrayBuffer> => {
    const reply = await fetch(
      served(
        "sustos/" + (asText ? file.replace(/\.(glb|bin)$/, ".json") : file),
      ),
    );
    if (!reply.ok) throw new Error(`${file}: ${reply.status}`);
    if (!asText) return reply.arrayBuffer();
    const text = atob(JSON.parse(await reply.text())),
      bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes.buffer;
  },
  /** Metade do tamanho das pinturas, para placa de vídeo pequena. */
  small: false,
};
let library: Promise<Library> | undefined;
/** Os movimentos, buscados uma vez só; se falhar, a próxima pergunta tenta de novo. */
export const moves = () =>
  (library ??= closet
    .read("gestos.bin")
    .then(readMoves)
    .catch((e) => {
      library = undefined;
      throw e;
    }));

/** Uma pessoa pronta para vestir o movimento. */
export type Dressed = {
  person: T.Object3D;
  rig: Rig;
  meshes: T.SkinnedMesh[];
  textures: T.Texture[];
  /** Muda o rosto: o nome da forma e quanto dela. */
  mood(name: string, amount: number): void;
  /** O meio do rosto, entre os olhos e a boca, nos eixos do corpo e a partir da cabeça. */
  face: T.Vector3;
  /** Dos olhos ao queixo, em metros. */
  size: number;
};

/** As formas de rosto que os sustos usam; o resto não vai para a placa. */
const MOODS = new Set([
  "boca",
  "grito",
  "olhosFundos",
  "falaO",
  "testaBaixaE",
  "testaBaixaD",
  "testaSobe",
  "piscaE",
  "piscaD",
  "apertaE",
  "apertaD",
  "tristeE",
  "tristeD",
  "sorriE",
  "sorriD",
  "sorrisoLargo",
]);
const FLESH = /Head|Neck|Hand|Finger|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|brow|Nose|EyeBlink/,
  EYE = /_[LR]Eye$/;

/**
 * As pinturas vêm dentro do arquivo. Abertas daqui, sem passar por endereço
 * provisório (a página publicada não deixa), e já no tamanho certo.
 */
function paintings(parser: GLTFParser) {
  return {
    name: "sustos",
    async loadTexture(index: number) {
      const def = parser.json.textures[index],
        source = def.extensions?.EXT_texture_webp?.source ?? def.source,
        image = parser.json.images[source],
        texture = new T.Texture();
      texture.flipY = false;
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.minFilter = T.LinearMipmapLinearFilter;
      texture.anisotropy = 4;
      if (typeof createImageBitmap === "undefined") return texture;
      const bytes: ArrayBuffer = await parser.getDependency(
          "bufferView",
          image.bufferView,
        ),
        options: ImageBitmapOptions = {
          colorSpaceConversion: "none",
          premultiplyAlpha: "none",
        };
      let bitmap = await createImageBitmap(
        new Blob([bytes], { type: image.mimeType }),
        options,
      );
      if (closet.small && bitmap.width > 512) {
        const half = await createImageBitmap(bitmap, {
          ...options,
          resizeWidth: bitmap.width / 2,
          resizeHeight: bitmap.height / 2,
          resizeQuality: "medium",
        });
        bitmap.close();
        bitmap = half;
      }
      texture.image = bitmap;
      texture.needsUpdate = true;
      return texture;
    },
  };
}

type Heap = {
  position: number[];
  normal: number[];
  uv: number[];
  kind: number[];
  skinIndex: number[];
  skinWeight: number[];
  index: number[];
  moods: Map<string, number[]>;
  material: T.MeshStandardMaterial;
};

/** Busca, abre e monta. Falha se o arquivo não chegar. */
export async function dress(body: Body, spell: Spell): Promise<Dressed> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    ]),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Antes dos leitores de fábrica: quem responde primeiro fica com a textura.
  (
    loader as unknown as { pluginCallbacks: ((p: GLTFParser) => unknown)[] }
  ).pluginCallbacks.unshift(paintings);
  const { scene } = await loader.parseAsync(await closet.read(body + ".glb"), ""),
    person = scene.getObjectByName("pessoa") ?? scene;
  person.removeFromParent();
  person.updateMatrixWorld(true);

  const skins: T.SkinnedMesh[] = [];
  person.traverse((o) => {
    if ((o as T.SkinnedMesh).isSkinnedMesh) skins.push(o as T.SkinnedMesh);
  });
  const bones: T.Bone[] = [],
    numbers = new Map<T.Object3D, number>(),
    heaps = new Map<string, Heap>(),
    p = new T.Vector3(),
    into = new T.Matrix4(),
    turned = new T.Matrix3(),
    straight = new T.Matrix3();
  for (const mesh of skins) {
    const { geometry: g, skeleton } = mesh,
      material = mesh.material as T.MeshStandardMaterial,
      count = g.attributes.position.count,
      remap = skeleton.bones.map((bone) => {
        let n = numbers.get(bone);
        if (n === undefined) {
          numbers.set(bone, (n = bones.length));
          bones.push(bone);
        }
        return n;
      });
    // Cada malha guarda os pontos na sua própria medida; daqui em diante, metros
    // no corpo montado.
    into
      .copy(skeleton.bones[0].matrixWorld)
      .multiply(skeleton.boneInverses[0])
      .multiply(mesh.bindMatrix);
    straight.getNormalMatrix(into);
    let heap = heaps.get(material.name);
    if (!heap)
      heaps.set(
        material.name,
        (heap = {
          position: [],
          normal: [],
          uv: [],
          kind: [],
          skinIndex: [],
          skinWeight: [],
          index: [],
          moods: new Map(),
          material,
        }),
      );
    const first = heap.position.length / 3,
      {
        position,
        normal,
        uv,
        skinIndex: joints,
        skinWeight: weights,
      } = g.attributes,
      bare = /^(head|body)$/.test(material.name);
    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(into);
      heap.position.push(p.x, p.y, p.z);
      p.fromBufferAttribute(normal, i).applyMatrix3(straight).normalize();
      heap.normal.push(p.x, p.y, p.z);
      heap.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      let flesh = 0,
        eye = 0,
        sum = 0;
      for (let k = 0; k < 4; k++) sum += weights.getComponent(i, k);
      for (let k = 0; k < 4; k++) {
        const j = joints.getComponent(i, k),
          w = weights.getComponent(i, k) / (sum || 1),
          { name } = skeleton.bones[j];
        heap.skinIndex.push(remap[j]);
        heap.skinWeight.push(w);
        if (EYE.test(name)) eye += w;
        else if (FLESH.test(name)) flesh += w;
      }
      heap.kind.push(bare ? flesh : 0, material.name === "head" && eye > 0.6 ? 1 : 0, 0);
    }
    const list = g.index;
    if (list) for (let i = 0; i < list.count; i++) heap.index.push(first + list.getX(i));
    else for (let i = 0; i < count; i++) heap.index.push(first + i);
    for (const [name, n] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      const morph = g.morphAttributes.position?.[n];
      if (!MOODS.has(name) || !morph) continue;
      let deltas = heap.moods.get(name);
      if (!deltas) heap.moods.set(name, (deltas = []));
      // Partes que entraram antes sem esta forma ficam paradas.
      while (deltas.length < first * 3) deltas.push(0);
      // São diferenças: giram e mudam de medida, mas não andam.
      turned.setFromMatrix4(into);
      for (let i = 0; i < count; i++) {
        p.fromBufferAttribute(morph, i).applyMatrix3(turned);
        deltas.push(p.x, p.y, p.z);
      }
    }
    mesh.removeFromParent();
    g.dispose();
  }

  const { throat } = comb(heaps, new Rig(person).at("MBottomLip", new T.Vector3()));
  if (body === "hooded") hollow(heaps);
  else throat();
  const skeleton = new T.Skeleton(
      bones,
      bones.map((bone) => bone.matrixWorld.clone().invert()),
    ),
    textures: T.Texture[] = [],
    meshes = [...heaps].map(([name, heap]) => {
      const g = new T.BufferGeometry(),
        floats = (list: number[], size: number) =>
          new T.Float32BufferAttribute(list, size);
      g.setAttribute("position", floats(heap.position, 3));
      g.setAttribute("normal", floats(heap.normal, 3));
      g.setAttribute("uv", floats(heap.uv, 2));
      g.setAttribute("kind", floats(heap.kind, 3));
      g.setAttribute("skinIndex", new T.Uint16BufferAttribute(heap.skinIndex, 4));
      g.setAttribute("skinWeight", floats(heap.skinWeight, 4));
      g.setIndex(heap.index);
      // Todas as formas, mesmo as que não mexem nada: o número delas entra no
      // programa, e cada corpo com a sua conta custaria um engasgo.
      const moods = heap.moods.size
        ? [...MOODS].map((mood) => {
            const d = heap.moods.get(mood) ?? [];
            while (d.length < heap.position.length) d.push(0);
            return [mood, d] as const;
          })
        : [];
      if (moods.length) {
        g.morphTargetsRelative = true;
        g.morphAttributes.position = moods.map(([mood, d]) => {
          const a = floats(d, 3);
          a.name = mood;
          return a;
        });
      }
      const m = heap.material,
        strands = m.alphaTest > 0 && !!m.map,
        material = shroudSkin(spell, strands ? "hair" : "skin", {
          map: m.map,
          normalMap: m.normalMap,
          rough: m.roughnessMap,
          roughness: m.roughness,
          sides: m.side === T.DoubleSide,
        });
      for (const t of [m.map, strands ? null : m.normalMap, strands ? null : m.roughnessMap])
        if (t && !textures.includes(t)) textures.push(t);
      m.dispose();
      const mesh = new T.SkinnedMesh(g, material);
      mesh.name = name;
      // Franja e cílios que mexem pediriam um programa de sombra só para eles, e a
      // cabeça já lança a mesma sombra.
      mesh.castShadow = !(strands && moods.length);
      mesh.bind(skeleton, new T.Matrix4());
      // Folga para braço esticado e para quem engatinha: medir a cada quadro custa.
      mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.9);
      return mesh;
    }),
    rig = new Rig(person),
    eyes = rig.at("LEye", new T.Vector3()).add(rig.at("REye", p)).multiplyScalar(0.5),
    lip = rig.at("MBottomLip", new T.Vector3()),
    face = eyes.clone().lerp(lip, 0.42);
  // A ponta do nariz é o que chega mais perto da lente.
  face.z = Math.max(eyes.z, lip.z);
  return {
    person,
    rig,
    meshes,
    textures,
    face: face.sub(rig.at("Head", p)),
    size: eyes.y - lip.y,
    mood(name, amount) {
      for (const mesh of meshes) {
        const i = mesh.morphTargetDictionary?.[name];
        if (i !== undefined) mesh.morphTargetInfluences![i] = amount;
      }
    },
  };
}

/**
 * Uma mecha solta na frente do rosto não pode ter o nariz atravessado: o fio que
 * ficou por dentro da pele vem para fora dela.
 */
function comb(heaps: Map<string, Heap>, lip: T.Vector3) {
  const head = heaps.get("head"),
    CELL = 0.004,
    SIDE = 64;
  if (!head) return { throat() {} };
  let top = -Infinity;
  const { position: q, kind, index } = head,
    near = new Float32Array(SIDE * SIDE).fill(-Infinity);
  // A altura dos olhos: acima dela ficam os cílios e a raiz, que é dentro mesmo.
  for (let i = 0; i < kind.length / 3; i++)
    if (kind[i * 3 + 1]) top = Math.max(top, q[i * 3 + 1]);
  top -= 0.026;
  const cell = (x: number, y: number) => {
    const a = Math.round(x / CELL) + SIDE / 2,
      b = Math.round((top - y) / CELL) + 4;
    return a < 0 || b < 0 || a >= SIDE || b >= SIDE ? -1 : b * SIDE + a;
  };
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    for (let u = 0; u <= 4; u++)
      for (let v = 0; v <= 4 - u; v++) {
        const at = (k: number) => (q[a + k] * u + q[b + k] * v + q[c + k] * (4 - u - v)) / 4,
          n = cell(at(0), at(1));
        if (n >= 0) near[n] = Math.max(near[n], at(2));
      }
  }
  for (const { position: p, material } of heaps.values()) {
    if (!(material.alphaTest > 0 && material.map)) continue;
    for (let i = 0; i < p.length; i += 3) {
      const n = cell(p[i], p[i + 1]);
      if (n < 0 || p[i + 1] > top || p[i + 2] < 0) continue;
      let skin = -Infinity;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -2; dx <= 2; dx++) skin = Math.max(skin, near[n + dy * SIDE + dx] ?? -Infinity);
      // Só o que está na frente do rosto; atrás da orelha, não.
      if (p[i + 2] > skin - 0.035 && p[i + 2] < skin + 0.004) p[i + 2] = skin + 0.004;
    }
  }
  return {
    /** Atrás dos lábios não chega luz: quanto mais fundo, mais escuro. */
    throat() {
      for (let i = 0; i < q.length; i += 3) {
        const n = cell(q[i], q[i + 1]);
        if (n < 0 || Math.abs(q[i]) > 0.034 || Math.abs(q[i + 1] - lip.y) > 0.035) continue;
        // Quanto de rosto há na frente deste ponto.
        kind[i + 2] = T.MathUtils.smoothstep(near[n] - q[i + 2], 0.014, 0.036);
      }
    },
  };
}
/** O buraco da boca no saco: em volta do ponto que o grito mais puxa. */
function hollow(heaps: Map<string, Heap>) {
  const head = heaps.get("head"),
    deep = head?.moods.get("grito");
  if (!head || !deep) return;
  const { position: p, kind } = head;
  let lip = 0,
    most = 0;
  for (let i = 0; i < deep.length; i += 3) {
    const far = Math.hypot(deep[i], deep[i + 1], deep[i + 2]);
    if (far > most) {
      most = far;
      lip = i;
    }
  }
  for (let i = 0; i < p.length; i += 3) {
    const x = (p[i] - p[lip]) / 0.019,
      y = (p[i + 1] - p[lip + 1]) / 0.025;
    kind[i + 2] = p[i + 2] > 0 ? Math.exp(-0.5 * (x * x + y * y)) : 0;
  }
}
