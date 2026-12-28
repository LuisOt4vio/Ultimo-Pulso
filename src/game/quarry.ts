import * as T from "three";
import type { Statue } from "./carve";
import type { Detail } from "./beast";
import { creatures, cut } from "./creatures";
import { ghouls } from "./ghoulBody";

// Estoque de corpos esculpidos. A escultura roda numa thread à parte assim
// que a página abre; quem pede uma malha recebe na hora um molde vazio, que é
// preenchido quando a peça fica pronta. O jogo nunca espera por ela.
type Part = { name: string; size: number; array: Float32Array | Uint16Array };
const stock = new Map<
  Statue,
  { geo: T.BufferGeometry; ready: Promise<void> }
>();
const done = new Set<Statue>();
/** O corpo já saiu da oficina? Só a abertura do jogo pergunta. */
export const carved = (name: Statue) => done.has(name);

// Um triângulo sem área com todos os atributos: o shader já compila com ele.
function blank() {
  const geo = new T.BufferGeometry();
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["uv", 2],
    ["color", 3],
    ["channel", 1],
    ["finish", 2],
    ["skinWeight", 4],
  ] as const)
    geo.setAttribute(
      name,
      new T.BufferAttribute(new Float32Array(size * 3), size),
    );
  geo.setAttribute("skinIndex", new T.BufferAttribute(new Uint16Array(12), 4));
  geo.setIndex([0, 1, 2]);
  return geo;
}
function fill(
  geo: T.BufferGeometry,
  parts: Part[],
  index: Uint32Array | Uint16Array,
) {
  // Solta os buffers do molde antes de trocar.
  geo.dispose();
  for (const { name, size, array } of parts)
    geo.setAttribute(name, new T.BufferAttribute(array, size));
  geo.setIndex(new T.BufferAttribute(index, 1));
  geo.boundingSphere = geo.boundingBox = null;
}
async function here(name: Statue, geo: T.BufferGeometry) {
  const { carve } = await import("./carve"),
    made = carve(name);
  fill(
    geo,
    Object.entries(made.attributes).map(([name, a]) => ({
      name,
      size: a.itemSize,
      array: a.array as Float32Array,
    })),
    made.index!.array as Uint32Array,
  );
}
// Duas esculturas por vez (uma só em processador pequeno): a página abre sem
// ocupar todos os núcleos. Quem está na mira (o Firewall do andar) fura a fila.
const benches =
  typeof navigator !== "undefined" && navigator.hardwareConcurrency <= 2 ? 1 : 2;
const waiting: { name: Statue; work: () => Promise<void> }[] = [];
let first: Statue | undefined,
  busy = 0;
function next() {
  while (busy < benches && waiting.length) {
    const at = waiting.findIndex((job) => job.name === first),
      [job] = waiting.splice(Math.max(0, at), 1);
    busy++;
    void job.work().then(() => {
      busy--;
      next();
    });
  }
}
const turn = (name: Statue, work: () => Promise<void>) =>
  new Promise<void>((ready) => {
    waiting.push({
      name,
      work: () =>
        work().then(() => {
          done.add(name);
          ready();
        }),
    });
    // Só depois que o jogo terminar de montar tudo: aí já se sabe quem é o primeiro.
    queueMicrotask(next);
  });
function start(name: Statue) {
  const geo = blank();
  const ready = turn(
    name,
    () =>
      new Promise<void>((done) => {
        const plan = () => void here(name, geo).then(done);
        try {
          const worker = new Worker(new URL("./chisel.ts", import.meta.url), {
            type: "module",
          });
          worker.onmessage = ({ data }) => {
            fill(geo, data.parts, data.index);
            worker.terminate();
            done();
          };
          worker.onerror = () => {
            worker.terminate();
            plan();
          };
          worker.postMessage(name);
        } catch {
          plan();
        }
      }),
  );
  return { geo, ready };
}
const order = (name: Statue) => {
  let item = stock.get(name);
  if (!item) stock.set(name, (item = start(name)));
  return item;
};
/** Malha da criatura (vazia até a escultura terminar). */
export const statue = (name: Statue) => order(name).geo;
/** Passa esta peça na frente da fila e avisa quando ela sair da oficina. */
export const rush = (name: Statue) => {
  first = name;
  return order(name).ready;
};
/**
 * Encomenda só o que este andar usa; resolve quando as peças estão prontas. O
 * Firewall dele passa na frente: não pode chegar atrasado. Os outros seis
 * esperam a vez (`ahead`), para não disputar o processador com a abertura.
 */
export function quarry(floor = 0, detail: Detail = 2) {
  first = cut(floor, detail);
  return Promise.all(
    // A malha leve de quem está longe vem por último.
    [first, "waif" as const, ...ghouls, cut(floor, 0)].map(
      (name) => order(name).ready,
    ),
  );
}
/** Com o andar já em jogo, adianta em silêncio o corpo do próximo. */
export function ahead(floor: number, detail: Detail) {
  if (floor >= creatures.length) return;
  order(cut(floor, detail));
  order(cut(floor, 0));
}
