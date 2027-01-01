import type * as T from "three";

/** O que uma figura está fazendo neste quadro. */
export type Haunt = {
  /** Segundos desde que surgiu. */
  age: number;
  /** Distância já percorrida; parada, 0. */
  travel: number;
  /** 0 parada, ~0,4 andando, 1 correndo. */
  run: number;
  /** Ângulo da cabeça até o jogador, relativo ao corpo. */
  gaze: number;
  /** 0 imóvel, 1 cabeça tombada e boca aberta. */
  gape: number;
  /** 0–1: espasmo de sumiço. */
  fit: number;
  /** 0 invisível, 1 inteira; no meio, falha como sinal ruim. */
  fade: number;
  /** Brilho pálido próprio. */
  pale: number;
  calm: boolean;
  /** 0–1: o bote, com o rosto na lente e as mãos em volta. */
  lunge?: number;
  /** -1 a 1: tombada para o lado, espiando de trás de uma quina. */
  lean?: number;
  /** Onde a mão se agarra enquanto espia, no espaço do corpo. */
  grip?: readonly [number, number, number];
  /** Engatinhando com a barriga no chão (ou no teto, de ponta-cabeça). */
  crawl?: boolean;
  /** Os olhos do jogador, no mundo; sem isto ela olha reto na altura dela. */
  eye?: { x: number; y: number; z: number };
  /** 0–1: o corpo para de obedecer no meio do passo. */
  odd?: number;
  /** Parada no meio da passada, sem acabar o passo. */
  frozen?: boolean;
  /** O bote, já medido para esta câmera. */
  blow?: Seized;
};
/** O bote no espaço do corpo: quem mede a câmera é haunting.ts. */
export type Seized = {
  /** A cabeça, encarando a lente. */
  head: T.Quaternion;
  gape: number;
  grin: number;
  brow: number;
  hunch: number;
  /** Direita e esquerda dela: de 0 a 1, lugar a partir do rosto, dedos e palma. */
  hands: readonly {
    on: number;
    at: T.Vector3;
    fingers: T.Vector3;
    palm: T.Vector3;
    curl: number;
  }[];
};
export const REST: Haunt = {
  age: 0,
  travel: 0,
  run: 0,
  gaze: 0,
  gape: 0,
  fit: 0,
  fade: 1,
  pale: 0.5,
  calm: false,
};

/** Uma figura pronta para assombrar: corpo, pose e onde fica o rosto. */
export type Figure = {
  root: T.Group;
  pose(h: Haunt): void;
  /** Ponto entre os olhos; é ele que vai parar na lente no bote. */
  face: T.Object3D;
  /** Metros por ciclo de dois passos. */
  stride: number;
  /** 1 = só a silhueta preta, com os olhos acesos. */
  ink: { value: number };
  /** 1 = desenhada na frente de tudo, para o bote não entrar na parede. */
  front: { value: number };
  /** Falso enquanto os arquivos não chegam ou a placa ainda não a conhece. */
  ready?: boolean;
  /** Vai aparecer de novo: esquece o passo e os pés de antes. */
  begin?(): void;
  /** Quantos pés (ou mãos, engatinhando) já bateram no chão. */
  beats?: number;
  /** Do meio dos olhos ao lábio, em metros: o tamanho do rosto na lente. */
  span?: number;
  /** Quanto da lanterna vale no bote. */
  lit?: { value: number };
};
