// Lê WAV, recorta, filtra e soma camadas. Só números, sem dependências.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

export const HZ = 44100;
const list = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? list(p) : [p];
  });

/** Um WAV em mono, na sua própria taxa. */
export function read(file) {
  const b = readFileSync(file);
  let p = 12,
    fmt,
    data;
  while (p + 8 <= b.length && !data) {
    const id = b.toString("latin1", p, p + 4),
      n = b.readUInt32LE(p + 4),
      at = p + 8;
    if (id === "fmt ")
      fmt = { ch: b.readUInt16LE(at + 2), hz: b.readUInt32LE(at + 4), bits: b.readUInt16LE(at + 14) };
    else if (id === "data") data = [at, Math.min(n, b.length - at)];
    p = at + n + (n & 1);
  }
  if (!fmt || !data || fmt.bits !== 16) throw Error(`WAV que não sei ler: ${file}`);
  const n = Math.floor(data[1] / 2 / fmt.ch),
    x = new Float32Array(n);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < fmt.ch; c++) x[i] += b.readInt16LE(data[0] + (i * fmt.ch + c) * 2) / 32768 / fmt.ch;
  return { x, hz: fmt.hz };
}
export function write(file, x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(HZ, 24);
  b.writeUInt32LE(HZ * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  writeFileSync(file, b);
}
export const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Filtro de segunda ordem, passado duas vezes: corta firme sem apitar. */
function pass(x, hz, high) {
  const w = (2 * Math.PI * Math.min(hz, HZ * 0.45)) / HZ,
    k = Math.cos(w),
    a = Math.sin(w) / Math.SQRT2,
    s = high ? 1 : -1,
    b0 = (1 + s * k) / 2 / (1 + a),
    b1 = (-s * (1 + s * k)) / (1 + a),
    a1 = (-2 * k) / (1 + a),
    a2 = (1 - a) / (1 + a);
  for (let turn = 0; turn < 2; turn++) {
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = b0 * (x[i] + x2) + b1 * x1 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      y1 = y[i] = v;
    }
    x = y;
  }
  return x;
}

export function desk(folder) {
  const files = list(folder).filter((f) => f.endsWith(".wav")),
    open = new Map();
  const source = (name) => {
    let w = open.get(name);
    if (!w) {
      const found = files.filter((f) => path.basename(f, ".wav") === name);
      if (found.length !== 1) throw Error(`Não achei "${name}" no pacote`);
      open.set(name, (w = read(found[0])));
    }
    return w;
  };
  /**
   * Um pedaço de uma gravação, com o pico em 1. `rate` muda tom e duração juntos;
   * `hit`: começa no ataque mais perto de `from`; `rise` e `fall`: as pontas.
   */
  function cut(name, from, to, o = {}) {
    const { x, hz } = source(name),
      { rate = 1, hit = false, rise = 0.002, fall = 0.03, gain = 1, at = 0, hp, lp, flip } = o;
    let a = from;
    if (hit) {
      const lo = Math.max(0, Math.round((from - 0.03) * hz)),
        hi = Math.min(x.length, Math.round((from + 0.07) * hz));
      let top = 0;
      for (let i = lo; i < hi; i++) top = Math.max(top, Math.abs(x[i]));
      let i = lo;
      while (i < hi && Math.abs(x[i]) < top * 0.12) i++;
      a = Math.max(0, i / hz - 0.002);
    }
    const step = (rate * hz) / HZ,
      n = Math.floor(((Math.min(to, x.length / hz) - a) * hz) / step);
    let y = new Float32Array(n);
    // Mais rápido que o original: tira antes o que viraria apito.
    for (let i = 0; i < n; i++) {
      const p = a * hz + i * step,
        j = Math.floor(p),
        u = p - j,
        [q, r, s, t] = [x[j - 1] ?? 0, x[j] ?? 0, x[j + 1] ?? 0, x[j + 2] ?? 0];
      y[i] = r + 0.5 * u * (s - q + u * (2 * q - 5 * r + 4 * s - t + u * (3 * (r - s) + t - q)));
    }
    if (hp) y = pass(y, hp, true);
    if (lp) y = pass(y, lp, false);
    if (flip) y.reverse();
    const top = peak(y) || 1,
      up = Math.max(1, rise * HZ),
      down = Math.max(1, fall * HZ);
    for (let i = 0; i < n; i++)
      y[i] *= (gain / top) * Math.min(1, i / up) * Math.sin((Math.PI / 2) * Math.min(1, (n - 1 - i) / down)) ** 2;
    return { y, at };
  }
  /** Soma as camadas. `drive` acima de 0 encorpa sem estourar. */
  function mix(layers, { drive = 0, top = 0.89 } = {}) {
    const n = Math.max(...layers.map((l) => Math.round(l.at * HZ) + l.y.length)),
      out = new Float32Array(n);
    for (const { y, at } of layers) {
      const p = Math.round(at * HZ);
      for (let i = 0; i < y.length; i++) out[p + i] += y[i];
    }
    const high = peak(out) || 1;
    for (let i = 0; i < n; i++) {
      const v = out[i] / high;
      out[i] = (drive ? Math.tanh(v * drive) / Math.tanh(drive) : v) * top;
    }
    return out;
  }
  return { cut, mix };
}
