// O relógio da martelada do Sentinel. Só números: quem mexe o corpo é o
// sentinel.ts; o menu, a abertura e os testes leem os mesmos instantes daqui.

/** Segundos desde o começo do golpe. */
export const HEW = {
  /** Marreta armada atrás das costas; ele segura um instante. */
  top: 0.62,
  /** Começa a cair e bate: cai ganhando velocidade. */
  swing: 0.68,
  hit: 1,
  /** Fica cravada, com o peso dele em cima, até arrancar do piso. */
  free: 1.34,
  end: 2.3,
} as const;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number, from: number, to: number) => {
  const u = clamp((n - from) / (to - from));
  return u * u * (3 - 2 * u);
};

/** Em que ponto está cada tempo do golpe, de 0 a 1, em velocidade constante. */
export function hewAt(a: number) {
  const lift = clamp(a / HEW.top),
    blow = clamp((a - HEW.swing) / (HEW.hit - HEW.swing)),
    loose = clamp((a - HEW.free) / (HEW.end - HEW.free));
  return {
    lift,
    blow,
    loose,
    /**
     * A garra só fecha no cabo quando ele já passou da cabeça: lá em cima o braço
     * dela é curto e teria de atravessar o rosto. Larga assim que arranca do piso.
     */
    both: smooth(blow, 0.42, 0.97) * (1 - smooth(loose, 0.22, 0.6)),
  };
}
