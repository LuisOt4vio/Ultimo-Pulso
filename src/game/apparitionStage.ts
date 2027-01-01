import * as T from "three";
import type { Dressed } from "./apparitionCloset";
import { compiled } from "./compile";
import type { Figure } from "./spirit";

type Actor = Figure & { load(): Promise<Dressed>; ready: boolean };
const nap = (ms = 16) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * O camarim: busca as assombrações uma a uma e as apresenta à placa de vídeo
 * antes da hora. Pintura por pintura, depois os programas (que a placa compila
 * sem segurar o jogo) e, por fim, dois quadros de desenho embaixo do chão. Só
 * então ela pode aparecer. Se um arquivo não chega, tenta de novo mais tarde, e
 * até lá o susto dela espera.
 */
export function backstage(actors: readonly Actor[]) {
  // Um ponto sem triângulo nenhum: é por ele que se conhece quem desenha a cena.
  const probe = new T.Mesh(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(new Float32Array(9), 3),
    ),
    new T.MeshBasicMaterial(),
  );
  probe.geometry.setDrawRange(0, 0);
  probe.frustumCulled = false;
  let renderer: T.WebGLRenderer | undefined,
    scene: T.Scene | undefined,
    onstage: T.Object3D | undefined;
  probe.onBeforeRender = (r, s) => {
    renderer = r as T.WebGLRenderer;
    scene = s;
    // Quem limpa o corredor apaga todo mundo: o ensaio insiste no quadro seguinte.
    if (onstage) onstage.visible = true;
  };

  const eye = new T.PerspectiveCamera(),
    tiny = new T.WebGLRenderTarget(8, 8),
    /** As luzes da cena: outro conjunto é outro programa. */
    lamps = () => {
      let sign = renderer!.shadowMap.enabled ? "s" : "";
      scene!.traverseVisible((o) => {
        const light = o as T.Light;
        if (light.isLight && light.layers.test(eye.layers))
          sign += light.type + +light.castShadow;
      });
      return sign;
    };
  async function learn(root: T.Object3D) {
    const sign = lamps();
    // O corredor sai num alvo linear (FrameClarity) ou direto na tela.
    for (const target of [tiny, null]) {
      const before = renderer!.getRenderTarget();
      renderer!.setRenderTarget(target);
      const done = compiled(renderer!, root, eye, scene!);
      renderer!.setRenderTarget(before);
      await done;
    }
    return sign;
  }
  async function rehearse(actor: Actor, { meshes, textures }: Dressed) {
    while (!renderer || !scene) await nap(50);
    for (const texture of textures) {
      renderer.initTexture(texture);
      await nap();
    }
    const { root } = actor;
    let sign = await learn(root);
    while (lamps() !== sign) sign = await learn(root);
    root.position.set(0, -30, 0);
    root.visible = true;
    onstage = root;
    for (const mesh of meshes) mesh.visible = false;
    // Uma parte por vez: a primeira vez de cada uma é a que custa.
    for (const mesh of meshes) {
      const frames = new Set<number>();
      mesh.onBeforeRender = (r) => {
        frames.add((r as T.WebGLRenderer).info.render.frame);
      };
      mesh.frustumCulled = false;
      mesh.visible = true;
      while (frames.size < 2) await nap();
      mesh.onBeforeRender = () => {};
      mesh.visible = false;
    }
    onstage = undefined;
    root.visible = false;
    root.position.set(0, 0, 0);
    for (const mesh of meshes) mesh.visible = mesh.frustumCulled = true;
    actor.ready = true;
  }
  async function bring(actor: Actor) {
    for (let wait = 3000; ; wait = Math.min(60000, wait * 2))
      try {
        return await actor.load();
      } catch (e) {
        console.warn("Assombração que não chegou:", actor.root.name, e);
        await nap(wait);
      }
  }
  /** Um de cada vez; quem falhou fica para trás sem segurar os outros. */
  async function open() {
    let turn = Promise.resolve();
    for (const actor of actors) {
      const here = bring(actor);
      await Promise.race([here, nap(2500)]);
      void here.then((dressed) => {
        turn = turn.then(() => rehearse(actor, dressed));
      });
    }
  }
  if (typeof document !== "undefined") void open();
  return probe;
}
