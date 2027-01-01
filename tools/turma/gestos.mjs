// node tools/turma/gestos.mjs <gestos.json> [caminhadas.json]  ->  public/turma/gestos-base.bin e gestos-mais.bin
// Movimentos gravados de atores (Microsoft Rocketbox, MIT), só dos ossos do corpo.
// O primeiro arquivo tem o que a entrada precisa (repousos, caminhadas, acenos); o segundo, o resto.
//
// Arquivo (gzip): tamanho do cabeçalho (u32), cabeçalho JSON, e os números em duas metades:
// primeiro todos os bytes baixos, depois todos os altos, de int16 em ziguezague.
//   cabeçalho: { hz, ossos, passos: number[], gestos: { [nome]: { n, em, p, chao, anda? } } }
//   p: para cada osso (e por último a posição do quadril) o índice em `passos` do intervalo entre chaves.
//   Cada canal guarda x, y, z, w (ou x, y, z) um de cada vez, como diferença da chave anterior.
//   chao: [pé esquerdo, pé direito], os quadros em que o pé troca entre solto e apoiado (começa solto).
//   anda: metros que o corpo avança num ciclo da caminhada.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const HZ = 20,
  Q = 4095, // uma unidade de rotação
  P = 50; // uma unidade de posição: 1/50 cm
// nome: [gravação, início, fim] em segundos
const primeiro = {
  "m.calmo": ["m_idle_neutral_04", 2, 24],
  "m.leve": ["m_idle_neutral_05", 0.5, 11],
  "m.solto": ["m_gestic_listen_relaxed_01", 4, 21],
  "f.calmo": ["f_idle_neutral_08", 1, 23],
  "f.leve": ["f_idle_neutral_01", 0.3, 15],
  "f.solto": ["f_idle_neutral_07", 24, 37],
  "m.aceno": ["m_wave_01"],
  "f.aceno": ["f_wave_01", 0, 4.6],
  "bento.anda": ["m_walk_neutral_02"],
  "nino.anda": ["m_walk_cool_01"],
  "teo.anda": ["m_walk_stroll_01"],
  "duda.anda": ["f_walk_self-assured"],
  "cida.anda": ["f_walk_slow_01"],
  "jade.anda": ["f_walk_cool_01"],
};
const resto = {
  "m.aceno2": ["m_wave_02"],
  "m.poeira": ["m_idle_dust_01"],
  "m.alonga": ["m_idle_stretch_arms_01"],
  "m.boceja": ["m_idle_yawn_01", 1, 8.4],
  "m.rosto": ["m_idle_touch_face_01"],
  "m.cabelo": ["m_idle_touch_hair_01"],
  "m.coca": ["m_idle_scratch_head_01"],
  "m.pescoco": ["m_idle_roll_head_01"],
  "m.bracos": ["m_idle_shake_arms_01"],
  "m.perna": ["m_idle_shake_leg_01"],
  "m.olha": ["m_idle_look_around_01"],
  "m.olha2": ["m_idle_look_around_03"],
  "m.pensa": ["m_gestic_thoughtful_01", 0.3, 13],
  "m.cruza": ["m_idle_neutral_08", 20.5, 30.5],
  "m.cintura": ["m_idle_neutral_08", 29.8, 47],
  "m.espera": ["m_idle_waiting_01", 9, 22],
  "m.fone": ["m_headphones_idle", 0.5, 8],
  "m.fone2": ["m_headphones_idle", 11.5, 21.5],
  "m.fala": ["m_gestic_talk_neutral_02", 6, 17],
  "m.fala2": ["m_gestic_talk_relaxed_01", 14, 25],
  "m.fala3": ["m_gestic_talk_cool", 1, 14],
  "m.escuta": ["m_gestic_listen_neutral_01", 3, 17],
  "m.sim": ["m_gestic_listen_accept_01"],
  "m.sim2": ["m_gestic_listen_accept_02"],
  "m.ri": ["m_gestic_laugh_low", 0.3, 8],
  "m.ri2": ["m_gestic_laugh_loud", 0.3, 8.5],
  "m.celular": ["m_cell_phone_textmessage", 4, 25],
  "m.danca": ["m_dancing_cool", 1, 12],
  "m.danca2": ["m_dancing_silly", 1, 11.5],
  "m.danca3": ["m_dancing_neutral", 8, 20],
  "m.vibra": ["m_cheer_04"],
  "m.vibra2": ["m_cheer_01", 0.3, 7],
  "m.vibra3": ["m_cheer_05"],
  "m.palmas": ["m_claphands_01"],
  "m.ombros": ["m_gestic_shrug_02", 0.5, 3.4],
  "f.aceno2": ["f_wave_02"],
  "f.poeira": ["f_idle_dust_01"],
  "f.alonga": ["f_idle_stretch_arms_01"],
  "f.boceja": ["f_idle_yawn_01"],
  "f.rosto": ["f_idle_touch_face_01"],
  "f.cabelo": ["f_idle_touch_hair_01"],
  "f.coca": ["f_idle_scratch_head_01"],
  "f.pescoco": ["f_idle_roll_head_01"],
  "f.bracos": ["f_idle_shake_arms_01"],
  "f.perna": ["f_idle_shake_leg_01"],
  "f.olha": ["f_idle_look_around_01"],
  "f.olha2": ["f_idle_look_around_03"],
  "f.pensa": ["f_gestic_thoughtful_01"],
  "f.cintura": ["f_idle_waiting_01", 14, 33.5],
  "f.quadril": ["f_idle_neutral_06", 5, 18],
  "f.junta": ["f_idle_neutral_07", 2, 11],
  "f.fala": ["f_gestic_talk_neutral_02", 1, 13],
  "f.fala2": ["f_gestic_talk_relaxed_02", 1, 14],
  "f.fala3": ["f_gestic_talk_cool", 9, 22],
  "f.escuta": ["f_gestic_listen_neutral_01", 2, 17],
  "f.sim": ["f_gestic_listen_accept_01"],
  "f.sim2": ["f_gestic_listen_accept_02"],
  "f.ri": ["f_gestic_laugh_low", 0.3, 9],
  "f.ri2": ["f_gestic_laugh_loud", 0, 7.5],
  "f.celular": ["f_cell_phone_textmessage", 2.5, 18],
  "f.danca": ["f_dancing_cool", 1, 12],
  "f.danca2": ["f_dancing_neutral", 3, 15],
  "f.danca3": ["f_dancing_silly", 1, 12],
  "f.vibra": ["f_cheer_05"],
  "f.vibra2": ["f_cheer_01", 0.3, 8],
  "f.vibra3": ["f_cheer_04"],
  "f.palmas": ["f_claphands_01", 0.3, 8],
  "f.ombros": ["f_gestic_shrug_02"],
};

const todos = Object.assign({}, ...process.argv.slice(2).map((f) => JSON.parse(readFileSync(f))));
const rosto = /Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|brow|Nose|Nub/i;
const ossos = Object.keys(Object.values(todos)[0].q).filter((b) => !rosto.test(b)),
  passos = [1, 2, 3, 4, 5, 6, 8, 10, 14, 20, 999];
const folga = (o) => (/Finger/.test(o) ? 1 : /Hand|Clav|Toe/.test(o) ? 0.3 : 0.14);

// Medidas do esqueleto em repouso, para saber quando cada pé está no chão.
const pessoa = (id) => {
  const b = readFileSync(new URL(`../../public/turma/${id}.glb`, import.meta.url)),
    j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  return Object.fromEntries(j.nodes.map((n) => [n.name, n.translation ?? [0, 0, 0]]));
};
const corpo = { m: pessoa("teo"), f: pessoa("jade") };
const gira = ([x, y, z, w], [a, b, c]) => {
  const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a);
  return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u];
};
const vezes = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
const norma = (q) => { const l = Math.hypot(...q) || 1; return q.map((v) => v / l); };
const entre = (a, b, t) => {
  const s = a.reduce((x, v, k) => x + v * b[k], 0) < 0 ? -1 : 1;
  return norma(a.map((v, k) => v * (1 - t) + b[k] * s * t));
};
const angulo = (a, b) => (360 / Math.PI) * Math.acos(Math.min(1, Math.abs(a.reduce((x, v, k) => x + v * b[k], 0))));

function tornozelo(g, lado, i, medidas) {
  const q = (o) => norma(g.q[o]?.slice(i * 4, i * 4 + 4) ?? [0, 0, 0, 1]);
  let p = g.p.Bip01.slice(i * 3, i * 3 + 3), r = q("Bip01");
  for (const o of ["Bip01_Pelvis", "Bip01_Spine", `Bip01_${lado}_Thigh`, `Bip01_${lado}_Calf`, `Bip01_${lado}_Foot`]) {
    p = gira(r, medidas[o]).map((v, k) => v + p[k]);
    r = vezes(r, q(o));
  }
  return p;
}

function gravar(lista, arquivo) {
  const dados = [], gestos = {};
  let segundos = 0;
  for (const [nome, [de, ini = 0, ate]] of Object.entries(lista)) {
    const g = todos[de];
    if (!g) throw new Error(`Falta a gravação ${de}`);
    const a = Math.round(ini * g.hz), b = Math.min(g.n - 1, Math.round((ate ?? g.d) * g.hz)), n = b - a + 1;
    segundos += g.d && n / g.hz;
    const medidas = corpo[/^f_/.test(de) ? "f" : "m"], anda = /\.anda$/.test(nome);
    const avanco = anda ? g.p.Bip01[b * 3 + 2] - g.p.Bip01[a * 3 + 2] : 0;
    const chao = ["L", "R"].map((lado) => {
      const pe = Array.from({ length: n }, (_, i) => tornozelo(g, lado, a + i, medidas)),
        baixo = Math.min(...pe.map((p) => p[1]));
      const firme = pe.map((p, i) => {
        const u = pe[Math.max(0, i - 1)], v = pe[Math.min(n - 1, i + 1)];
        return p[1] < baixo + (anda ? 4 : 2.2) && Math.hypot(u[0] - v[0], u[2] - v[2]) * (g.hz / 2) < (anda ? 45 : 14);
      });
      // Apoio ou passo mais curto que três quadros é tremido da gravação.
      for (let i = 1, j = 0; i <= n; i++)
        if (i === n || firme[i] !== firme[j]) { if (i - j < 3 && j > 0 && i < n) firme.fill(!firme[j], j, i); j = i; }
      const trocas = [];
      firme.forEach((f, i) => f !== (i ? firme[i - 1] : false) && trocas.push(i));
      return trocas;
    });
    const ficha = (gestos[nome] = { n, em: dados.length, p: [], chao, ...(anda && { anda: +(avanco / 100).toFixed(4) }) });
    const canal = (chaves, unidade) => {
      for (let k = 0; k < chaves[0].length; k++) {
        let antes = 0;
        for (const c of chaves) { const v = Math.round(c[k] * unidade); dados.push(v - antes); antes = v; }
      }
    };
    const escolher = (quadros, mistura, erro, limite) => {
      for (let s = passos.length - 1; ; s--) {
        const em = [];
        for (let i = 0; i < n - 1; i += passos[s]) em.push(i);
        em.push(n - 1);
        const ok = s === 0 || quadros.every((q, i) => {
          let k = 0;
          while (k < em.length - 2 && em[k + 1] <= i) k++;
          return erro(q, mistura(quadros[em[k]], quadros[em[k + 1]], (i - em[k]) / (em[k + 1] - em[k]))) <= limite;
        });
        if (ok) { ficha.p.push(s); return em.map((i) => quadros[i]); }
      }
    };
    for (const o of ossos) {
      const qs = [];
      for (let i = a; i <= b; i++) {
        let q = norma(g.q[o]?.slice(i * 4, i * 4 + 4) ?? [0, 0, 0, 1]);
        const u = qs.at(-1);
        if (u && q.reduce((x, v, k) => x + v * u[k], 0) < 0) q = q.map((v) => -v);
        qs.push(q);
      }
      canal(escolher(qs, entre, angulo, folga(o)), Q);
    }
    const ps = Array.from({ length: n }, (_, i) => {
      const p = g.p.Bip01.slice((a + i) * 3, (a + i) * 3 + 3);
      if (anda) p[2] -= g.p.Bip01[a * 3 + 2] + (avanco * i) / (n - 1);
      return p;
    });
    canal(escolher(ps, (u, v, t) => u.map((x, k) => x + (v[k] - x) * t), (u, v) => Math.hypot(...u.map((x, k) => x - v[k])), 0.06), P);
  }
  let head = JSON.stringify({ hz: HZ, ossos, passos, gestos });
  const tam = Buffer.alloc(4), baixos = Buffer.alloc(dados.length), altos = Buffer.alloc(dados.length);
  dados.forEach((v, i) => { const z = v < 0 ? -2 * v - 1 : 2 * v; baixos[i] = z & 255; altos[i] = z >> 8; });
  tam.writeUInt32LE(Buffer.byteLength(head));
  const fim = gzipSync(Buffer.concat([tam, Buffer.from(head), baixos, altos]), { level: 9 });
  writeFileSync(new URL(`../../public/turma/${arquivo}`, import.meta.url), fim);
  console.log(arquivo, Object.keys(gestos).length, "gestos,", segundos.toFixed(0), "s,", (fim.length / 1024).toFixed(0), "KB");
}
if (Object.values(todos).some((g) => g.hz !== HZ)) throw new Error("As gravações precisam estar a 20 quadros por segundo");
gravar(primeiro, "gestos-base.bin");
gravar(resto, "gestos-mais.bin");
