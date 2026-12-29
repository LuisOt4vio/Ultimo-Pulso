import * as T from "three";
import { carveFace, eyeball, EYE } from "./face"; import { kaiHair } from "./hair"; import type { V3 } from "./sculpt"; import { details, ear, geometry, KAI } from "./main"; import { kaiBody } from "./kai"; import { buildHand, dress } from "./hand";


import { helmet } from "./guarda"; import { against, skull } from "./hair"; import { headField, idOf } from "./face";
export function kaiFigure(m: T.Material, guard = false, curls: [number, number, number] = [0.3, 0.2, 0.35]) {
  const ex = EYE.x + idOf(KAI).gap, scene = new T.Group(), at: V3 = [0, 0, 0], head = new T.Group(), b = kaiBody(guard), HY = 1.567, HZ = 0.004; const hf = skull(headField(KAI)); against((x, y, z) => { const h = hf(x, y, z); return y > -0.06 ? h : Math.min(h, b.stop(x, y + HY, z + HZ)); });
  if (guard) head.add(helmet(m)); else { head.add(new T.Mesh(geometry([carveFace(KAI, at, 0), eyeball([-ex, EYE.y, EYE.z], KAI.irisR, 0, 0, 0), eyeball([ex, EYE.y, EYE.z], KAI.irisL, 0, 0, 0, true), details(KAI, at)]), m)); const hair = new T.Mesh(geometry([kaiHair(at, 0, 0x6c3a98)]), m); hair.name = "cabelo"; head.add(hair); for (const s of [-1, 1]) head.add(new T.Mesh(ear(at, s, KAI.skin), m)); }
  head.position.set(0, 1.567, 0.004); scene.add(head);
  against(); const gear = new T.Mesh(geometry([b.mesh]), m); gear.name = "pecas"; scene.add(gear); b.soft.forEach((g, i) => { const h = new T.Mesh(g, m); h.name = ["roupa", "braco-dir", "braco-esq", "bota-dir", "bota-esq"][i]; scene.add(h); });
  const skin = { color: KAI.skin, finish: [0, 0.5] as const }, nail = { color: 0xdcae9e, finish: [1, 0.25] as const }, glove = { color: guard ? 0x232425 : 0x3a312c, channel: -5, finish: [0, 0.55] as const }, trim = { color: 0x1d1917, channel: -5, finish: [0, 0.6] as const };
  for (const s of [-1, 1]) { const h = buildHand({ skin, nail, glove, trim, half: !guard, right: s < 0, fore: 0 }), d = dress(h, m), e = new T.Vector3(...b.J.el(s)), w = new T.Vector3(...b.J.wr(s)), z = e.clone().sub(w).normalize(), y = new T.Vector3(s, 0.05, 0.3), x = new T.Vector3().crossVectors(y, z).normalize(); y.crossVectors(z, x); d.matrix.makeBasis(x, y, z).setPosition(w); d.matrixAutoUpdate = false; h.curl(...curls); d.name = s < 0 ? "mao-dir" : "mao-esq"; scene.add(d); }
  return scene;
}
