import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { center, N, open } from "./maze";
import type { Mount } from "./unease";
import { haloTexture } from "./visuals";

// Os monitores do prédio falam dela: onde está, quantos passos deu, quantas
// vezes olhou para trás. Uma textura só, redesenhada poucas vezes por segundo.
const MOST = 3,
  W = 320,
  H = 240,
  HIGH = 1.72;
/** O que o prédio anotou sobre quem está jogando. Nada disso sai do jogo. */
export type Dossier = {
  name: string;
  floor: number;
  x: number;
  z: number;
  yaw: number;
  steps: number;
  backs: number;
  deaths: number;
  /** Segundos desde que abriu o jogo. */
  here: number;
  bpm: number;
  still: number;
  torch: boolean;
  watching: number;
};
export type Page = "feed" | "file" | "pulse" | "word" | "behind";
/** O recado muda com o que ela está fazendo na hora. */
export function word(d: Dossier): [string, string] {
  if (d.still > 5) return ["VOCÊ PAROU.", "POR QUÊ?"];
  if (d.bpm > 118) return ["RESPIRE.", "ELES ESCUTAM"];
  if (d.backs >= 12) return ["PARE DE OLHAR", "PARA TRÁS"];
  if (!d.torch) return ["NO ESCURO", "É MAIS FÁCIL"];
  if (d.watching > 1) return ["SORRIA,", d.name];
  return ["ESTAMOS VENDO", d.name];
}
export const PAGE = 5.5;
const ORDER: readonly Page[] = ["feed", "file", "word", "pulse"];
export const pageAt = (t: number, i = 0): Page => ORDER[(Math.floor(t / PAGE) + i) % ORDER.length];
export const clockOf = (s: number) =>
  [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");

const flat = (g: T.BufferGeometry, hex: number) => {
  const c = new T.Color(hex),
    n = g.attributes.position.count;
  g.setAttribute(
    "color",
    new T.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3),
  );
  g.deleteAttribute("uv");
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) =>
  flat(new T.BoxGeometry(w, h, d).translate(x, y, z), hex);
/** Televisor de tubo num suporte de ferro; origem no pé da parede. */
const shell = () => {
  const y = HIGH;
  return mergeGeometries([
    // Moldura em volta da tela, funda como a de um tubo.
    box(1.0, 0.1, 0.1, 0, y + 0.36, 0.6, 0x4a4b42),
    box(1.0, 0.13, 0.1, 0, y - 0.375, 0.6, 0x4a4b42),
    box(0.1, 0.62, 0.1, -0.45, y, 0.6, 0x4a4b42),
    box(0.1, 0.62, 0.1, 0.45, y, 0.6, 0x4a4b42),
    box(0.96, 0.8, 0.24, 0, y - 0.01, 0.43, 0x33342e),
    box(0.62, 0.5, 0.16, 0, y, 0.25, 0x262723),
    // Botões, prateleira e mãos-francesas.
    box(0.05, 0.035, 0.03, 0.36, y - 0.375, 0.66, 0x14140f),
    box(0.05, 0.035, 0.03, 0.27, y - 0.375, 0.66, 0x14140f),
    box(1.1, 0.04, 0.5, 0, y - 0.46, 0.42, 0x23262a),
    box(0.05, 0.42, 0.05, -0.4, y - 0.66, 0.22, 0x23262a),
    box(0.05, 0.42, 0.05, 0.4, y - 0.66, 0.22, 0x23262a),
  ])!;
};

export class Screens {
  readonly group = new T.Group();
  private mounts: readonly Mount[] = [];
  private canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  private ink = this.canvas.getContext("2d")!;
  private map = new T.CanvasTexture(this.canvas);
  private body = new T.InstancedMesh<T.BufferGeometry, T.Material>(
    shell(),
    new T.MeshBasicMaterial(),
    MOST,
  );
  private face = new T.InstancedMesh(
    new T.PlaneGeometry(0.82, 0.64).translate(0, HIGH, 0.602),
    new T.MeshBasicMaterial({ map: this.map }),
    MOST,
  );
  private glow = new T.InstancedMesh(
    new T.PlaneGeometry(3, 2.6).translate(0, HIGH, 0.68),
    new T.MeshBasicMaterial({
      map: haloTexture(),
      color: 0x16382a,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
    MOST,
  );
  private spot = new T.Object3D();
  private next = 0;
  private shown?: Page;
  /** Até quando todas mostram a mesma coisa. */
  private verdict = -1;

  constructor() {
    this.group.name = "screens";
    this.map.colorSpace = T.SRGBColorSpace;
    this.map.generateMipmaps = false;
    this.map.minFilter = T.LinearFilter;
    for (const mesh of [this.body, this.face, this.glow]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.glow.renderOrder = 3;
  }
  /** `metal`: o material do andar, com a luz das paredes. */
  load(mounts: readonly Mount[], metal: T.Material) {
    this.body.material.dispose();
    this.body.material = metal;
    this.mounts = mounts.slice(0, MOST);
    this.verdict = -1;
    this.next = 0;
    this.mounts.forEach((m, i) => {
      this.spot.position.set(m.x, 0, m.z);
      this.spot.rotation.set(0, m.angle, 0);
      this.spot.updateMatrix();
      for (const mesh of [this.body, this.face, this.glow]) mesh.setMatrixAt(i, this.spot.matrix);
    });
    for (const mesh of [this.body, this.face, this.glow]) {
      mesh.count = this.mounts.length;
      mesh.visible = false;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  /** O monitor mais perto que ela consegue ver, com a distância. */
  nearest(x: number, z: number, sees: (dx: number, dz: number) => boolean) {
    let best: { mount: Mount; d: number } | undefined;
    for (const mount of this.mounts) {
      const dx = mount.x + Math.sin(mount.angle) * 0.6 - x,
        dz = mount.z + Math.cos(mount.angle) * 0.6 - z,
        d = Math.hypot(dx, dz);
      if (d < (best?.d ?? 24) && sees(dx, dz)) best = { mount, d };
    }
    return best;
  }
  /** Todas as telas dizem a mesma coisa por `long` segundos. */
  accuse(t: number, long: number) {
    this.verdict = t + long;
    this.next = 0;
  }
  tick(t: number, d: Dossier, sees: (dx: number, dz: number) => boolean, calm: boolean) {
    const near = this.nearest(d.x, d.z, sees),
      on = !!near;
    for (const mesh of [this.body, this.face, this.glow]) mesh.visible = on;
    if (!near || t < this.next) return;
    this.next = t + (near.d > 11 ? 0.5 : calm ? 0.4 : 0.14);
    const page = t < this.verdict ? "behind" : pageAt(t, d.floor);
    this.paint(page, t, d, calm, page !== this.shown);
    this.shown = page;
    this.map.needsUpdate = true;
  }
  private paint(page: Page, t: number, d: Dossier, calm: boolean, fresh: boolean) {
    const { ink: p } = this,
      alarm = page === "behind",
      main = alarm ? "#ff6a50" : "#b9f5cf",
      dim = alarm ? "#7c2018" : "#4f8f6c";
    p.fillStyle = alarm ? "#1c0403" : "#04100b";
    p.fillRect(0, 0, W, H);
    p.textBaseline = "alphabetic";
    const say = (text: string, x: number, y: number, px: number, tone = main, side: CanvasTextAlign = "left") => {
      p.fillStyle = tone;
      p.textAlign = side;
      p.font = `700 ${px}px "Courier New", monospace`;
      // Nunca sai da tela: o nome de um amigo pode ser comprido.
      p.fillText(text, x, y, side === "center" ? W - 28 : W - 14 - x);
    };
    const title = (text: string) => {
      say(text, 14, 24, 15, dim);
      if (Math.floor(t * 1.5) % 2 || calm) {
        p.fillStyle = "#ff4a3c";
        p.beginPath();
        p.arc(W - 20, 19, 5, 0, 7);
        p.fill();
      }
    };
    if (page === "feed") {
      title("AO VIVO · ANDAR " + (d.floor + 1));
      // O andar visto de cima, e ela no meio dele.
      const size = 196 / N,
        ox = 14,
        oy = 34;
      p.fillStyle = "#1c4532";
      for (let i = 0; i < N * N; i++)
        if (open(i)) p.fillRect(ox + (i % N) * size, oy + Math.floor(i / N) * size, size - 0.6, size - 0.6);
      p.fillStyle = dim;
      p.fillRect(ox + (center % N) * size, oy + Math.floor(center / N) * size, size, size);
      const x = ox + (d.x / 4.4 + 0.5) * size,
        y = oy + (d.z / 4.4 + 0.5) * size;
      p.fillStyle = "#ff5a48";
      p.beginPath();
      p.moveTo(x - Math.sin(d.yaw) * 9, y - Math.cos(d.yaw) * 9);
      p.arc(x, y, 4.2, Math.PI / 2 - d.yaw - 0.9 + Math.PI, Math.PI / 2 - d.yaw + 0.9 + Math.PI * 2);
      p.fill();
      p.strokeStyle = "#ff5a48";
      p.lineWidth = 1.5;
      p.beginPath();
      p.arc(x, y, 7 + ((t * (calm ? 4 : 14)) % 16), 0, 7);
      p.stroke();
      say("VOCÊ", 222, 74, 26);
      say("ESTÁ", 222, 102, 26);
      say("AQUI", 222, 130, 26);
      say(`${d.watching || "SEM"} CÂM.`, 222, 214, 14, dim);
    } else if (page === "file") {
      title("REGISTRO DE OBSERVAÇÃO");
      say(d.name, 14, 62, 30);
      const row = (y: number, a: string, b: string) => {
        say(a, 14, y, 17, dim);
        p.fillStyle = main;
        p.textAlign = "right";
        p.fillText(b, W - 14, y);
      };
      row(98, "PASSOS", d.steps.toLocaleString("pt-BR"));
      row(126, "OLHOU PARA TRÁS", `${d.backs}×`);
      row(154, "MORTES", String(d.deaths));
      row(182, "TEMPO AQUI", clockOf(d.here));
      const now = new Date();
      row(210, "HORA AÍ FORA", `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
    } else if (page === "pulse") {
      title("SINAIS DE " + d.name);
      p.strokeStyle = main;
      p.lineWidth = 2.5;
      p.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const beat = (((x / W) * 3 + t * (d.bpm / 60)) % 1) - 0.4,
          y = 108 - 58 * Math.exp(-((beat / 0.03) ** 2)) + 24 * Math.exp(-(((beat - 0.07) / 0.03) ** 2)) - 9 * Math.exp(-(((beat - 0.28) / 0.06) ** 2));
        p.lineTo(x, y);
      }
      p.stroke();
      say(String(Math.round(d.bpm)), 14, 208, 52);
      say("BPM", 112, 208, 20, dim);
      say(d.bpm > 118 ? "MEDO: ALTO" : d.bpm > 90 ? "MEDO: SUBINDO" : "MEDO: NORMAL", 160, 208, 18);
    } else {
      const [a, b] = alarm ? ["ATRÁS", "DE VOCÊ"] : word(d);
      if (!alarm) title("MENSAGEM");
      // No alarme as letras só tremem para quem aceita movimento.
      const jig = alarm && !calm ? Math.round(Math.sin(t * 91) * 3) : 0;
      say(a, W / 2 + jig, 116, alarm ? 54 : 34, main, "center");
      say(b, W / 2 - jig, alarm ? 172 : 160, alarm ? 54 : 34, main, "center");
    }
    // Vidro velho: linhas, cantos escuros e um risco quando a imagem troca.
    p.fillStyle = "rgba(0,0,0,.3)";
    for (let y = 0; y < H; y += 3) p.fillRect(0, y, W, 1);
    if (!calm) {
      const y = ((t * 37) % (H + 60)) - 30;
      p.fillStyle = "rgba(190,255,215,.05)";
      p.fillRect(0, y, W, 26);
      if (fresh || Math.sin(t * 7.3) > 0.985) {
        const cut = 40 + Math.floor(Math.abs(Math.sin(t * 53)) * 140);
        p.drawImage(this.canvas, 0, cut, W, 22, 14, cut, W, 22);
      }
    }
    const edge = p.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 205);
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,.78)");
    p.fillStyle = edge;
    p.fillRect(0, 0, W, H);
  }
}
