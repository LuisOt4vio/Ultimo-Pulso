/**
 * A pintura de cada pessoa: 1024 x 2048 pontos. Em cima, o rosto (rosto.mjs); embaixo,
 * a roupa aberta em três cilindros: tronco, manga e perna. Manga e perna servem aos
 * dois lados, espelhadas. Medidas em metros, na pose de montagem.
 */
export const WIDE = 1024, TALL = 2048;
/** Canto branco e liso: tudo o que não tem pintura cai aqui. */
export const PLAIN = [1012, 1012];
/** x, y, largura e altura em pontos; `from`/`to` são o alcance no comprimento, em metros. */
export const ISLES = {
  trunk: { x: 0, y: 1032, w: 1024, h: 500, from: 1.47, to: 0.86, round: 1.02 },
  arm: { x: 0, y: 1540, w: 424, h: 500, from: -0.06, to: 0.52, round: 0.42 },
  leg: { x: 432, y: 1540, w: 592, h: 500, from: 0.99, to: 0.1, round: 0.54 },
};
/** Sobra dos lados, para o triângulo que cruza a emenda de trás. */
export const SPARE = 0.06;
/** Ponto da pintura para um giro (-1 a 1, 0 na frente) e uma altura. */
export const onIsle = (isle, turn, along) => {
  const { x, y, w, h, from, to } = ISLES[isle];
  return [x + w * (SPARE + (0.5 + turn / 2) * (1 - 2 * SPARE)), y + h * Math.min(1, Math.max(0, (along - from) / (to - from)))];
};
/**
 * Relevo: cada canal guarda a inclinação (altura por metro) dividida por STEEP e já na
 * escala abaixo, que é quantos metros mede a pintura inteira. flesh.ts usa os mesmos números.
 */
export const STEEP = 1.2,
  SPAN = { face: [0.42, 0.92], cloth: [1.16, 2.6] };
