/**
 * O que muda de um rosto para outro ao trazê-lo do Mojulo (rosto.mjs).
 * `roupa` diz quanto o pano amassa e por onde passam as costuras: listas de pontos
 * [giro de -1 a 1 (0 é a frente), altura em metros] em cada ilha de pano.mjs.
 * `pele` e `pelo` multiplicam a cor; `couro: false` tira o cabelo raspado; `iris`
 * é a cor dela; `gola`, a altura onde o pescoço acaba, dentro da roupa. `costura`
 * [x, de, até] e `desbota` [de x, até x, de y, até y] e `remendo` [x, y, largura, altura, copia de dx, dy] retocam a pintura; `nuca` alisa o tom, em pontos.
 */
/** Reta na horizontal, dando a volta. */
const volta = (y, de = -1, ate = 1) => [[de, y], [(de + ate) / 2, y], [ate, y]];
/** Costura de fora e de dentro da perna, e a barra. */
const calca = [[[[0.5, 0.97], [0.5, 0.12]]], [[[-0.5, 0.86], [-0.5, 0.12]], { both: false }], [volta(0.135), { both: false }]];
/** Costura debaixo do braço e do punho. */
const manga = [[[[-0.5, 0.02], [-0.5, 0.5]], { both: false }], [volta(0.468)]];

export const AJUSTES = {
  // Mojulo 3.3.0: hero male, form realistic, physique athletic; face { seed 7, ethnicity south-mediterranean, age 40,
  // beauty 1, stylize 0, accent false, scalp buzz }; skin { tone 5, beardStyle short-boxed, hairColour dark-brown, lines 0.3 }.
  bento: {
    roupa: {
      seed: 11,
      amassa: 1.1,
      // Colete: laterais, barra e a pala das costas.
      trunk: [[[[0.5, 1.33], [0.5, 1]]], [[[-0.5, 1.33], [-0.5, 1]]], [volta(1.008)], [[[0.7, 1.33], [0.85, 1.325], [1, 1.322]]], [[[-1, 1.322], [-0.85, 1.325], [-0.7, 1.33]]]],
      arm: manga,
      leg: calca,
    },
    // Testa mais firme: o canto de dentro da sobrancelha desce e o de fora sobe.
    molda: (x, y, z) => {
      const s = Math.abs(x), k = z > 0.03 ? Math.exp(-(((y - 1.59) / 0.013) ** 2)) : 0;
      return [x, y + k * (-0.0036 * Math.exp(-(((s - 0.015) / 0.012) ** 2)) + 0.0012 * Math.exp(-(((s - 0.045) / 0.012) ** 2))), z];
    },
    pele: [0.74, 0.6, 0.53],
    pelo: [0.72, 0.56, 0.5],
    costura: [[430, 500, 640], [598, 500, 640]],
    remendo: [[112, 240, 154, 106, -4, -110], [760, 240, 154, 106, 4, -110], [442, 508, 28, 46, -30, 24], [555, 508, 28, 46, 30, 24]],
    nuca: [[0, 440, 250, 360], [774, 440, 250, 360]],
    desbota: [[197, 262, 440, 625], [828, 763, 440, 625]],
  },
};
