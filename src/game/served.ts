/**
 * O endereço de um arquivo de `public/`. Na raiz de um site é "/audio/…"; numa
 * página que mora dentro de outra (o jogo publicado) é relativo a ela.
 */
export const served = (path: string) =>
  (import.meta.env?.BASE_URL ?? "/") + path;
