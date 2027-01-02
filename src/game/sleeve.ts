import * as T from "three";

/**
 * O punho dos braços em primeira pessoa: a malha vem presa só à palma e aos
 * dedos, e aqui o antebraço ganha o osso dele.
 */
/** O osso do antebraço: depois da palma e dos quinze dos dedos. */
export const WRIST = 16;
/** Do punho para trás, a malha passa a seguir o antebraço em vez da palma. */
export function hinge(geo: T.BufferGeometry) {
  const { position, skinIndex, skinWeight } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const k = T.MathUtils.smoothstep(position.getZ(i), -0.018, 0.078);
    // Quem já segue um dedo fica com ele: ali é a base do polegar.
    if (k <= 0 || skinIndex.getX(i) || skinWeight.getX(i) < 0.98) continue;
    skinIndex.setXYZW(i, 0, WRIST, 0, 0);
    skinWeight.setXYZW(i, 1 - k, k, 0, 0);
  }
}
