import * as T from "three";
import type { Detail } from "./beast";
import { creature, creatures, type Cut } from "./creatures";
import { HOUND_HEAD } from "./hound";

// Esculpe os Firewalls. Leva cerca de um segundo por corpo, então
// roda fora do quadro do jogo (chisel.ts); ver quarry.ts.
export type Statue = Cut;

const group = (parent?: T.Object3D, at: readonly number[] = [0, 0, 0]) => {
  const p = new T.Group();
  p.position.set(at[0], at[1], at[2]);
  parent?.add(p);
  return p;
};
export function carve(name: Statue): T.BufferGeometry {
  const [who, weight] = name.split("@"),
    k = (creatures as readonly string[]).indexOf(who);
  const body = group(),
    head = group(body, k === 1 ? HOUND_HEAD : undefined);
  return creature(k, {
    body,
    head,
    jaw: group(head),
    tail: group(body),
    arms: [],
    elbows: [],
    sway: group,
  }).carve(weight ? (Number(weight) as Detail) : 2);
}
