import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Os sete Firewalls inteiros, animados quadro a quadro sem placa de vídeo: nenhuma
// peça pode saltar de um quadro ao outro nem afundar no piso.
let vite, T, corruption;
// A escultura fica na fila para sempre: para o movimento bastam os ossos.
globalThis.Worker = class {
  postMessage() {}
  terminate() {}
};
before(async () => {
  vite = await createServer({
    configFile: false,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  });
  T = await import("three");
  ({ corruption } = await vite.ssrLoadModule("/src/game/Corruption.ts"));
});
after(() => vite?.close());

const NAMES = ["Sentinel", "Hound", "Warden", "Mímico", "Vigia", "Ceifador", "Arconte"];
const FPS = 60;

/**
 * Anda, corre, ataca, apaga e volta. Devolve, por trecho, o maior tranco de um
 * osso (mudança de velocidade entre dois quadros, em metros) e o ponto mais baixo.
 * Peças que giram soltas e o óleo que pinga têm movimento próprio e ficam de fora.
 */
function rehearse(k) {
  const m = corruption(k, 0);
  m.root.position.y = 1.52;
  let bones = [];
  m.root.traverse((o) => {
    if (o.skeleton) bones = o.skeleton.bones.filter((b) => b.name !== "gota" && b.name !== "solto");
  });
  const last = new Map(),
    pace = new Map(),
    out = {};
  let time = 300;
  const run = (tag, seconds, act, v, set) => {
    const worst = { jerk: 0, bone: -1, at: 0, low: 9 };
    for (let i = 0; i < seconds * FPS; i++) {
      time += 1 / FPS;
      Object.assign(m.state, set(i / FPS));
      m.root.position.z += v / FPS;
      m.state.travel += v / FPS;
      m.march(1 / FPS);
      m.animate(time, act, 3, 0);
      m.root.updateMatrixWorld(true);
      bones.forEach((b, n) => {
        const at = new T.Vector3().setFromMatrixPosition(b.matrixWorld);
        at.z -= m.root.position.z;
        assert.ok(Number.isFinite(at.x + at.y + at.z), `${NAMES[k]}: osso ${n} sumiu em "${tag}"`);
        const before = last.get(b);
        if (before) {
          const step = at.clone().sub(before),
            jerk = step.distanceTo(pace.get(b) ?? step);
          pace.set(b, step);
          if (i > 1 && jerk > worst.jerk) Object.assign(worst, { jerk, bone: n, at: i / FPS });
        }
        last.set(b, at);
        if (time > 300.5) worst.low = Math.min(worst.low, at.y);
      });
    }
    out[tag] = worst;
  };
  // Em regime: já passou o tempo de acelerar.
  const steady = (tag, seconds, act, v, set) => {
    run("acelera", 1.2, act, v, set);
    run(tag, seconds, act, v, set);
  };
  run("parado", 2, 0, 0, () => ({ corridor: true, drive: 0, attack: -1 }));
  steady("anda", 3, 0, 0.9, () => ({ drive: 0.41 }));
  run("alerta", 2, 1, 1.6, () => ({ drive: 0.6 }));
  steady("corre", 3, 2, 5.6, () => ({ drive: 1, sprint: true }));
  run("ataca", 1.2, 2, 0, (t) => ({ drive: 0.3, sprint: false, attack: t < 1 ? t : -1 }));
  run("tonto", 2, 2, 0, () => ({ attack: -1, stunned: true, drive: 0 }));
  run("volta", 2, 0, 0.9, () => ({ stunned: false, drive: 0.41 }));
  return out;
}

const played = [];
const seen = (k) => (played[k] ??= rehearse(k));
for (let k = 0; k < 7; k++) {
  test(`${NAMES[k]}: muda de ritmo sem nenhuma peça saltar`, () => {
    const all = seen(k);
    if (process.env.MEDIR) console.log(NAMES[k], Object.entries(all).map(([tag, w]) => `${tag} ${w.jerk.toFixed(3)} #${w.bone}@${w.at.toFixed(2)} (${w.low.toFixed(2)})`).join(" | "));
    // Acalmar mexe na velocidade de tudo que balança: ninguém pode dar tranco nela.
    for (const [tag, most] of [["anda", 0.07], ["alerta", 0.1], ["volta", 0.1]])
      assert.ok(all[tag].jerk < most, `${tag}: osso ${all[tag].bone} deu um tranco de ${all[tag].jerk.toFixed(3)} m em ${all[tag].at.toFixed(2)} s`);
  });
  test(`${NAMES[k]}: corre sem joelho virar num estalo`, () => {
    const { jerk, bone, at } = seen(k).corre;
    assert.ok(jerk < 0.17, `osso ${bone} deu um tranco de ${jerk.toFixed(3)} m em ${at.toFixed(2)} s`);
  });
  test(`${NAMES[k]}: ossos acima do piso`, () => {
    for (const tag of ["parado", "anda", "alerta", "corre", "ataca"]) assert.ok(seen(k)[tag].low > -0.03, `${tag}: ${seen(k)[tag].low.toFixed(3)}`);
  });
}
