// O brilho dos Firewalls. Nenhum olho acende sozinho no corredor: a lente
// devolve a lanterna de quem aponta para ela, como olho de bicho no escuro, e
// esfria devagar quando a luz sai.
export type Spot = { x: number; y: number; z: number };

/** Abertura do miolo e do halo da lanterna, em tangente. */
const CORE = [0.12, 0.34],
  HALO = 0.72;
/** Até onde a lente devolve a luz inteira, e onde ela já não volta. */
const NEAR = 15,
  FAR = 27;
const smooth = (a: number, b: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Quanto do facho que sai de `from` na direção `aim` (unitária) chega em `p`. */
export function hit(from: Spot, aim: Spot, p: Spot) {
  const x = p.x - from.x,
    y = p.y - from.y,
    z = p.z - from.z,
    ahead = x * aim.x + y * aim.y + z * aim.z;
  if (ahead <= 0.05) return 0;
  const d = Math.hypot(x, y, z),
    off = Math.sqrt(Math.max(0, d * d - ahead * ahead)) / ahead,
    cone =
      0.94 * (1 - smooth(CORE[0], CORE[1], off)) +
      0.06 * (1 - smooth(CORE[1], HALO, off));
  return cone * (1 - smooth(NEAR, FAR, d));
}

/** Acende num estalo, morre em quase um segundo. */
export function ember(now: number, target: number, dt: number) {
  return now + (target - now) * (1 - Math.exp(-dt * (target > now ? 26 : 3.4)));
}
