import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIST } from "./actors";

/** Do meio do punho até o vidro, em metros. */
export const LENS = 0.121;
const DARK = 0x1d2022,
  STEEL = 0x8d9292;

/**
 * A lanterna de mão da turma. Aponta para +Z, com o meio do cabo na origem; o
 * cabo tem a grossura que o punho fechado abraça (FIST). O anel é da cor da
 * pessoa: no escuro, é por ele que se sabe de quem é a luz.
 */
export function flashlight(color: string) {
  const parts: T.BufferGeometry[] = [],
    paint = (g: T.BufferGeometry, c: T.ColorRepresentation) => {
      const tone = new T.Color(c),
        n = g.attributes.position.count,
        rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) tone.toArray(rgb, i * 3);
      g.setAttribute("color", new T.BufferAttribute(rgb, 3));
      g.deleteAttribute("uv");
      parts.push(g);
    },
    /** Um trecho do corpo: raio no começo e no fim, e onde ele vai. */
    ring = (r0: number, r1: number, z0: number, z1: number, c: T.ColorRepresentation) =>
      paint(
        new T.CylinderGeometry(r1, r0, z1 - z0, 18)
          .rotateX(Math.PI / 2)
          .translate(0, 0, (z0 + z1) / 2),
        c,
      ),
    grip = FIST.thick.radius;
  ring(0.0115, 0.0148, -0.09, -0.082, DARK);
  ring(0.0148, 0.0148, -0.082, -0.064, DARK);
  ring(grip, grip, -0.064, 0.047, DARK);
  ring(0.0168, 0.0168, 0.047, 0.061, color);
  ring(0.0168, 0.0285, 0.061, 0.094, DARK);
  ring(0.0305, 0.0305, 0.094, 0.118, STEEL);
  // A borda do vidro, um degrau à frente dele.
  paint(new T.RingGeometry(0.0252, 0.0305, 18).translate(0, 0, 0.1184), STEEL);
  // O botão, em cima, onde o polegar alcança.
  paint(new T.BoxGeometry(0.009, 0.006, 0.018).translate(0, grip + 0.002, 0.034), 0x5a2a24);
  const body = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return {
    body,
    glass: new T.CircleGeometry(0.0256, 18).translate(0, 0, LENS - 0.002),
  };
}
/** Cor do vidro aceso e apagado. */
export const GLASS = { on: 0xfff4d6, off: 0x20231f };
