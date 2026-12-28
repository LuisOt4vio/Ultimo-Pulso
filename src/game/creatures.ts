import { archon } from "./archon";
import type { Beast, Detail, Rig } from "./beast";
import { hound } from "./hound";
import { mimic } from "./mimic";
import { reaper } from "./reaper";
import { sentinel } from "./sentinel";
import { warden } from "./warden";
import { watcher } from "./watcher";

// Quem é de carne em cada andar.
const makers = [sentinel, hound, warden, mimic, watcher, reaper, archon] as const;
export const creatures = ["sentinel", "hound", "warden", "mimic", "watcher", "reaper", "archon"] as const;
export type Creature = (typeof creatures)[number];
/** Quem já tem malha em três pesos. */
const layered = ["sentinel"] as const;
export type Cut = Creature | `${(typeof layered)[number]}@${0 | 1}`;
/** Nome da malha do Firewall `k` no peso pedido; o inteiro leva só o nome. */
export const cut = (k: number, detail: Detail): Cut => {
  const name = creatures[k],
    own = layered.find((one) => one === name);
  return own && detail < 2 ? `${own}@${detail as 0 | 1}` : name;
};

export function creature(k: number, rig: Rig): Beast {
  return makers[k](rig);
}
