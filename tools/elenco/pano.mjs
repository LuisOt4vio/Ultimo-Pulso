// Vincos, costuras e uso da roupa, desenhados nas ilhas de ilhas.mjs.
import { ISLES, SPARE } from "./ilhas.mjs";

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function dice(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * `height` (metros) e `tone` (multiplica a cor) têm o tamanho da pintura inteira.
 * `cut` descreve a roupa: quanto amassa e onde passam as costuras.
 */
export function dressmaker(height, tone, WIDE, cut) {
  const roll = dice(cut.seed ?? 7);
  for (const [name, I] of Object.entries(ISLES)) {
    const { x: X, y: Y, w, h, from, to, round } = I,
      long = Math.abs(to - from), mx = round / (w * (1 - 2 * SPARE)), my = long / h, period = w * (1 - 2 * SPARE),
      H = new Float32Array(w * h), K = new Float32Array(w * h).fill(1),
      /** Do giro (-1 a 1) e da altura para o ponto da ilha. */
      at = (turn, along) => [w * (SPARE + (0.5 + turn / 2) * (1 - 2 * SPARE)), ((along - from) / (to - from)) * h],
      /** Um vinco: crista suave de um lado, queda mais seca do outro, sumindo nas pontas. */
      crease = (turn, along, len, tilt, wide, deep, bow = 0) => {
        const [cx, cy] = at(turn, along), dx = Math.cos(tilt), dy = Math.sin(tilt), R = (len / 2 + wide * 3) / Math.min(mx, my);
        for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(h, cy + R); y++)
          for (let x = Math.floor(cx - R); x < cx + R; x++) {
            const px = (x - cx) * mx, py = (y - cy) * my, s = px * dx + py * dy, e = Math.abs(s) / (len / 2);
            if (e >= 1) continue;
            const d = -px * dy + py * dx - bow * (1 - e * e), W = wide * (0.55 + 0.45 * (1 - e)), q = d / W;
            if (q < -3 || q > 3) continue;
            const f = (1 - e * e) ** 1.5 * deep, v = f * (Math.exp(-q * q * (q > 0 ? 2.4 : 0.8)) - 0.55 * Math.exp(-((q - 1.25) ** 2) * 2.2)),
              dark = 1 - 0.34 * Math.min(1, f / 0.004) * Math.exp(-((q - 1.15) ** 2) * 2.6);
            for (const o of [-period, 0, period]) { const xx = x + Math.round(o); if (xx < 0 || xx >= w) continue; H[y * w + xx] += v; K[y * w + xx] *= dark; }
          }
      },
      /** Costura: um sulco, com pontos de linha de um lado ou dos dois. */
      seam = (pts, { gap = 0.006, deep = 0.0011, both = true, thread = 0.82 } = {}) => {
        let run = 0;
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay] = at(...pts[i - 1]), [bx, by] = at(...pts[i]), L = Math.hypot((bx - ax) * mx, (by - ay) * my), n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2), nx = (-(by - ay) * my) / L, ny = ((bx - ax) * mx) / L;
          for (let k = 0; k < n; k++) {
            const t = k / n, cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t, s = run + L * t, on = (s / 0.0062) % 1 < 0.62;
            for (let d = -0.009; d <= 0.009; d += 0.0005) {
              const x = Math.round(cx + (nx * d) / mx), y = Math.round(cy + (ny * d) / my); if (x < 0 || x >= w || y < 0 || y >= h) continue;
              const i2 = y * w + x, groove = -deep * Math.exp(-((d / 0.0013) ** 2)), side = Math.abs(d - gap) < 0.0009 || (both && Math.abs(d + gap) < 0.0009);
              H[i2] = Math.min(H[i2], groove + H[i2] * 0.0 + (H[i2] > 0 ? H[i2] : 0));
              K[i2] = Math.min(K[i2], 1 - 0.4 * Math.exp(-((d / 0.0013) ** 2)));
              if (side) { K[i2] = Math.min(K[i2], on ? thread : 0.9); if (on) H[i2] = Math.max(H[i2], 0.0005); }
            }
          }
          run += L;
        }
      },
      many = (n, make) => { for (let i = 0; i < n; i++) crease(...make(roll, i)); },
      r = (a, b) => a + (b - a) * roll(), sign = () => (roll() < 0.5 ? -1 : 1), k = cut.amassa ?? 1;
    if (name === "trunk") {
      // Pano sobrando acima do cinto, repuxo da axila para o peito e queda nas costas.
      many(34, () => [r(-1, 1), r(0.985, 1.07), r(0.06, 0.17), r(-0.28, 0.28), r(0.006, 0.012), r(0.0022, 0.005) * k, r(-0.01, 0.01)]);
      many(26, () => { const s = sign(); return [s * r(0.3, 0.62), r(1.16, 1.34), r(0.07, 0.16), s * r(0.5, 1.15), r(0.006, 0.011), r(0.002, 0.0042) * k, r(-0.012, 0.012)]; });
      many(16, () => { const s = sign(); return [s * r(0.06, 0.32), r(1.08, 1.3), r(0.09, 0.2), s * r(-1.3, -0.7), r(0.008, 0.015), r(0.0016, 0.0032) * k, r(-0.015, 0.015)]; });
      many(18, () => [sign() * r(0.62, 1), r(1.05, 1.36), r(0.08, 0.2), sign() * r(0.2, 1.2), r(0.008, 0.014), r(0.0018, 0.0036) * k, r(-0.014, 0.014)]);
    } else if (name === "arm") {
      // Sanfona no cotovelo, torção no antebraço e pano juntado no punho e na axila.
      many(26, () => [r(-1, 1), r(0.2, 0.33), r(0.05, 0.12), r(-0.4, 0.4), r(0.005, 0.009), r(0.0024, 0.005) * k, r(-0.012, 0.012)]);
      many(16, () => [r(-1, 1), r(0.36, 0.5), r(0.05, 0.11), r(-0.35, 0.35), r(0.0045, 0.008), r(0.002, 0.004) * k, r(-0.008, 0.008)]);
      many(14, () => [r(-1, 1), r(0, 0.17), r(0.07, 0.15), sign() * r(0.6, 1.25), r(0.006, 0.011), r(0.002, 0.004) * k, r(-0.012, 0.012)]);
    } else {
      // Bigodes na virilha, joelho, e sanfona em cima da bota.
      many(18, () => { const s = sign(); return [s * r(0.05, 0.4), r(0.78, 0.92), r(0.08, 0.17), s * r(0.2, 0.7), r(0.006, 0.011), r(0.002, 0.0042) * k, r(-0.012, 0.012)]; });
      many(30, () => [r(-1, 1), r(0.42, 0.57), r(0.05, 0.13), r(-0.45, 0.45), r(0.006, 0.01), r(0.0024, 0.005) * k, r(-0.012, 0.012)]);
      many(34, () => [r(-1, 1), r(0.12, 0.32), r(0.06, 0.15), r(-0.35, 0.35), r(0.006, 0.011), r(0.0026, 0.0056) * k, r(-0.012, 0.012)]);
      many(16, () => [r(-1, 1), r(0.32, 0.8), r(0.12, 0.26), sign() * r(1.1, 1.5), r(0.009, 0.016), r(0.0016, 0.003) * k, r(-0.015, 0.015)]);
    }
    for (const [pts, how] of cut[name] ?? []) seam(pts, how);
    // Uso: barra, joelho e punho encardidos; manchas largas para o pano não ser uma cor só.
    const g = Array.from({ length: 40 }, () => [roll() * w, roll() * h, r(0.03, 0.12), r(-0.1, 0.05)]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; let v = 1;
      for (const [gx, gy, gr, ga] of g) { const d = (((x - gx) * mx) ** 2 + ((y - gy) * my) ** 2) / (gr * gr); if (d < 4) v += ga * Math.exp(-d * 1.5); }
      const along = from + (to - from) * (y / h);
      if (name === "leg") v *= 1 - 0.32 * ss(0.3, 0.12, along) - 0.1 * ss(0.09, 0, Math.abs(along - 0.49)) * (Math.abs(x / w - 0.5) < 0.2 ? 1 : 0);
      if (name === "arm") v *= 1 - 0.2 * ss(0.4, 0.5, along);
      // A ilha acaba lisa: do outro lado da borda é outra peça.
      const calm = ss(0, 0.06, y / h) * ss(1, 0.94, y / h);
      height[(Y + y) * WIDE + X + x] = H[i] * calm; tone[(Y + y) * WIDE + X + x] = Math.min(1, v * 0.96) * (1 + (K[i] - 1) * calm);
    }
  }
}
