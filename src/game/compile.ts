import type * as T from "three";

type Kept = { currentProgram?: { isReady(): boolean } };
/**
 * Compila os programas de `root` sem segurar a página e avisa quando estão
 * prontos. O `compileAsync` do three quebra se algum material for jogado fora
 * no meio da espera (quem sai do lobby faz isso); aqui ele só sai da lista.
 */
export async function compiled(
  renderer: T.WebGLRenderer,
  root: T.Object3D,
  camera: T.Camera,
  scene: T.Scene | null = null,
) {
  const left = renderer.compile(root, camera, scene);
  for (;;) {
    for (const material of left) {
      const { currentProgram } = renderer.properties.get(material) as Kept;
      if (!currentProgram || currentProgram.isReady()) left.delete(material);
    }
    if (!left.size) return;
    await new Promise((r) => setTimeout(r, 10));
  }
}
