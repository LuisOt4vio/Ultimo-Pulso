import { archon } from "./archon";
import type { Beast, Detail, Rig } from "./beast";
import { hound } from "./hound";
import { mimic } from "./mimic";
import { reaper } from "./reaper";
import { sentinel } from "./sentinel";
import { warden } from "./warden";
import { watcher } from "./watcher";

// Quem espera em cada andar.
const makers = [sentinel, hound, warden, mimic, watcher, reaper, archon] as const;
export const creatures = ["sentinel", "hound", "warden", "mimic", "watcher", "reaper", "archon"] as const;
export type Creature = (typeof creatures)[number];
/** Cada corpo existe em três pesos: o inteiro e as versões leves, 0 e 1. */
export type Cut = Creature | `${Creature}@${0 | 1}`;
/** Nome da malha do Firewall `k` no peso pedido; o inteiro leva só o nome. */
export const cut = (k: number, detail: Detail): Cut => (detail < 2 ? `${creatures[k]}@${detail as 0 | 1}` : creatures[k]);

export function creature(k: number, rig: Rig): Beast {
  return makers[k](rig);
}
