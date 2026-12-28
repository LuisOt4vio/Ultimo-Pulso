import type { HUD } from "./game/hud.ts";
import { levels, sectors } from "./game/maze.ts";

export type Page =
  "home" | "solo" | "crew" | "credits" | "controls" | "confirm" | "archive";
/** Para onde Voltar e Esc levam. */
export const parent: Record<Page, Page> = {
  home: "home",
  solo: "home",
  crew: "home",
  credits: "home",
  controls: "home",
  confirm: "solo",
  archive: "solo",
};
/** Quantas lanternas iluminam o Firewall em cada página. */
export const torches = (page: Page, pointed: Page | null) =>
  page === "crew" || (page === "home" && pointed === "crew") ? 4 : 1;

/** O que a tela do Singleplayer conta da partida guardada. */
export function saved(
  ui: Pick<HUD, "floor" | "canContinue" | "suspended" | "count">,
  session: number,
) {
  const { floor } = ui,
    { name, quota } = levels[floor];
  let text = `O ${name} está aqui.`;
  // Quem saiu pela pausa volta para o mesmo lugar; quem fechou o jogo, não.
  if (ui.suspended)
    text += ` Você continua de onde parou, com ${ui.count} de ${quota} crachás.`;
  else if (ui.canContinue)
    text += ` Você volta para o começo deste andar, na Sessão ${session}.`;
  return {
    title: `Andar ${floor + 1}`,
    sector: sectors[floor],
    text,
    play: ui.canContinue ? "Continuar" : "Começar",
  };
}
/** Sem partida nem memória guardada não há o que mostrar: o jogo começa direto. */
export const straightIn = (canContinue: boolean, recovered: number) =>
  !canContinue && !recovered;
