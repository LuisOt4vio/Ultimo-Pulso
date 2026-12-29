// Som e imagem no mesmo relógio. Lógica pura (sem Three.js nem DOM).
//
// A placa de som e a tela contam o tempo cada uma do seu jeito e se afastam um
// décimo de segundo em dois. Quem manda é o som, que não pode esticar: a imagem
// apressa ou segura o passo, sem ninguém notar.

/** O que é desenhado agora só aparece na tela um quadro depois. */
export const AHEAD = 0.02;

/**
 * O próximo passo da imagem, em segundos. `off`: quanto ela ficaria atrás do som
 * (negativo: à frente) andando só `step`. Sem som para seguir, anda normal.
 */
export function pace(step: number, off?: number): number {
  // Além disso não é atraso: é som parado, trocado ou sem relógio.
  if (off === undefined || !(Math.abs(off) < 2)) return step;
  // Travada longa: melhor pular do que correr atrás.
  if (off > 0.3) return step + off;
  const most = 0.6 * step;
  return step + Math.max(-most, Math.min(most, off));
}
