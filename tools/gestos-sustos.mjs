// node tools/gestos-sustos.mjs <gestos.json>  -> public/sustos/gestos.bin
//
// Movimentos gravados de atores (Microsoft Rocketbox, MIT) para as assombrações.
// O gestos.json sai do conversor de FBX: por gravação, `q` (giro de cada osso) e
// `p` (posição de Bip01), amostrados a `hz`.
//
// Arquivo: tamanho do cabeçalho (u32), cabeçalho JSON e os quadros em int16.
//   { ossos: string[], gestos: { [nome]: Gesto } }        (ver Gesto em apparitionMoves.ts)
//   quadro: por osso, quaternion xyzw / 32767; depois a posição de Bip01 em
//   centésimos de cm, já sem o avanço: quem anda com a pessoa é o jogo.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";

const todos = JSON.parse(readFileSync(process.argv[2])),
  /** nome no jogo: [gravação, quadros por segundo, começo e fim em segundos] */
  QUAIS = {
    corre: ["f_run_fast_01", 30],
    trote: ["f_run_neutral", 30],
    passo: ["f_walk_fast_02", 30],
    dispara: ["m_run_fast_01", 30],
    arrasta: ["m_walk_bruised", 20],
    cambaleia: ["m_walk_drunk", 20],
    respiraF: ["f_idle_breathe_01", 12],
    respiraM: ["m_idle_breathe_01", 12],
    tonto: ["m_idle_drunk_01", 12, 4, 13],
    agachado: ["m_crouch_idle", 12],
  },
  FORA = /Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|brow|Nose|Nub|Footsteps/i,
  ossos = Object.keys(Object.values(todos)[0].q).filter((b) => !FORA.test(b)),
  PAI = (b) =>
    b === "Bip01" ? undefined
    : b === "Bip01_Pelvis" ? "Bip01"
    : /Spine$|Thigh/.test(b) ? "Bip01_Pelvis"
    : /Calf/.test(b) ? b.replace("Calf", "Thigh")
    : /Foot/.test(b) ? b.replace("Foot", "Calf")
    : undefined,
  dados = [],
  gestos = {};

const um = new T.Quaternion(), dois = new T.Quaternion();
for (const [nome, [fonte, hz, de = 0, ate]] of Object.entries(QUAIS)) {
  const g = todos[fonte],
    fim = ate ?? g.d,
    n = Math.round((fim - de) * hz) + 1,
    giro = (o, t) => {
      const x = Math.min(g.n - 1, t * g.hz), a = Math.floor(x), b = Math.min(g.n - 1, a + 1);
      return um.fromArray(g.q[o], a * 4).slerp(dois.fromArray(g.q[o], b * 4), x - a).clone();
    },
    lugar = (t) => {
      const x = Math.min(g.n - 1, t * g.hz), a = Math.floor(x), b = Math.min(g.n - 1, a + 1), p = g.p.Bip01;
      return [0, 1, 2].map((k) => p[a * 3 + k] * (1 - x + a) + p[b * 3 + k] * (x - a));
    },
    avanco = lugar(fim)[2] - lugar(de)[2],
    anda = avanco > 20,
    instante = (i) => de + (i / (n - 1)) * (fim - de);
  // Recorte do meio de uma gravação: os últimos quadros voltam ao primeiro.
  const volta = ate === undefined ? 0 : Math.round(1.2 * hz);
  let quadros = Array.from({ length: n }, (_, i) => {
    const t = instante(i), k = volta ? Math.max(0, (i - (n - 1 - volta)) / volta) : 0, s = k * k * (3 - 2 * k),
      // A ponta que volta vem do trecho logo antes do começo: sem parar no meio.
      antes = Math.max(0, de - (fim - t)), p = lugar(t), q = lugar(antes);
    p[2] -= anda ? (avanco * i) / (n - 1) : 0;
    return { q: ossos.map((o) => giro(o, t).slerp(giro(o, antes), s)), p: p.map((v, j) => v * (1 - s) + q[j] * s) };
  });
  // Onde os pés estão, para saber quando cada um está no chão.
  const perna = g.rest.L_Calf[0] + g.rest.L_Foot[0],
    pe = (quadro, lado) => {
      const o = {};
      for (const b of ["Bip01", "Bip01_Pelvis", `Bip01_${lado}_Thigh`, `Bip01_${lado}_Calf`, `Bip01_${lado}_Foot`]) {
        const x = (o[b] = new T.Object3D());
        x.quaternion.copy(quadro.q[ossos.indexOf(b)]);
        if (b === "Bip01") x.position.fromArray(quadro.p);
        else if (/Thigh/.test(b)) x.position.set(-12.02, -0.37, lado === "L" ? 8.84 : -8.84);
        else if (/Calf/.test(b)) x.position.set(g.rest.L_Calf[0], 0, 0);
        else if (/Foot/.test(b)) x.position.set(g.rest.L_Foot[0], 0, 0);
        o[PAI(b)]?.add(x);
      }
      const ponta = new T.Object3D();
      ponta.position.set(10.16, 13.63, 0);
      o[`Bip01_${lado}_Foot`].add(ponta);
      o.Bip01.updateMatrixWorld(true);
      return [o[`Bip01_${lado}_Foot`], ponta].map((x) => x.getWorldPosition(new T.Vector3()));
    },
    chao = ["L", "R"].map((lado) => {
      const marcas = quadros.map((q) => pe(q, lado)), m = n - 1,
        // A altura de cada ponto do pé com a sola no chão.
        sola = [0, 1].map((k) => Math.min(...marcas.map((p) => p[k].y))),
        firme = marcas.map((p, i) =>
          !anda || [0, 1].some((k) => {
            const a = marcas[(i + m - 1) % m][k], b = marcas[(i + 1) % m][k];
            // Baixo e parado, com o corpo andando de novo.
            return p[k].y < sola[k] + 3 && (Math.abs(b.z - a.z + (2 * avanco) / m) * hz) / 2 < 190;
          }));
      // Um quadro solto no meio de um apoio é ruído.
      return firme.map((v, i) => {
        const a = firme[(i + m - 1) % m], b = firme[(i + 1) % m];
        return a === b ? a : v;
      });
    });
  let passos = [], direita = 0.5;
  if (anda) {
    const m = n - 1, chega = chao.map((c) => c.slice(0, m).flatMap((v, i) => (v && !c[(i + m - 1) % m] ? [i] : [])));
    // O ciclo começa quando o pé esquerdo pousa.
    const zero = chega[0][0], gira = (v) => { const x = [...v.slice(zero, m), ...v.slice(0, zero)]; return [...x, x[0]]; };
    quadros = gira(quadros);
    chao[0] = gira(chao[0]); chao[1] = gira(chao[1]);
    passos = chega.flatMap((c, lado) => c.map((i) => [((i - zero + m) % m) / m, lado])).sort((a, b) => a[0] - b[0]).map(([f, lado]) => [+f.toFixed(4), lado]);
    direita = passos.find(([, l]) => l)?.[0] ?? 0.5;
  }
  gestos[nome] = { n, hz, em: dados.length, avanco: +(anda ? avanco / 100 : 0).toFixed(4), perna: +(perna / 100).toFixed(4), alto: +(quadros.reduce((s, q) => s + q.p[1], 0) / n / 100).toFixed(4), passos, chao: quadros.map((_, i) => +chao[0][i] + 2 * +chao[1][i]).join("") };
  const antes = [];
  for (const { q, p } of quadros) {
    q.forEach((x, k) => {
      if (antes[k] && antes[k].dot(x) < 0) x.set(-x.x, -x.y, -x.z, -x.w);
      antes[k] = x;
      for (const v of x.toArray()) dados.push(Math.round(v * 32767));
    });
    for (const v of p) dados.push(Math.round(v * 100));
  }
  console.log(nome.padEnd(10), n, "quadros", gestos[nome].avanco + " m", JSON.stringify(passos), gestos[nome].chao.length < 90 ? gestos[nome].chao : "");
}
let cabeca = JSON.stringify({ ossos, gestos });
while (Buffer.byteLength(cabeca) % 4) cabeca += " ";
const tamanho = Buffer.alloc(4);
tamanho.writeUInt32LE(Buffer.byteLength(cabeca));
writeFileSync(
  new URL("../public/sustos/gestos.bin", import.meta.url),
  Buffer.concat([tamanho, Buffer.from(cabeca), Buffer.from(Int16Array.from(dados).buffer)]),
);
console.log(Object.keys(gestos).length, "movimentos,", ossos.length, "ossos,", ((dados.length * 2) / 1e6).toFixed(2), "MB");
