import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// O corpo do Sentinel de verdade: lados, peso da malha e marreta. Os módulos
// importam uns aos outros sem extensão, então quem os carrega é o Vite.
let vite, T, body, wield, clock;
before(async () => {
  vite = await createServer({
    configFile: false,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  });
  T = await import("three");
  body = await vite.ssrLoadModule("/src/game/sentinel.ts");
  wield = await vite.ssrLoadModule("/src/game/wield.ts");
  clock = await vite.ssrLoadModule("/src/game/hew.ts");
});
after(() => vite?.close());

const group = (parent, at = [0, 0, 0]) => {
  const p = new T.Group();
  p.position.set(...at);
  parent?.add(p);
  return p;
};
function build() {
  const root = group(),
    trunk = group(root),
    head = group(trunk),
    rig = { body: trunk, head, jaw: group(head), tail: group(trunk), arms: [], elbows: [], legs: [], shins: [], paws: [], sway: group };
  return { root, rig, beast: body.sentinel(rig) };
}
const cache = new Map();
const mesh = (level) => {
  if (!cache.has(level)) cache.set(level, build().beast.carve(level));
  return cache.get(level);
};
/** Centro dos vértices de um canal de luz, na pose de montagem. */
const lights = (geo, channel) => {
  const p = geo.attributes.position,
    c = geo.attributes.channel,
    out = [];
  for (let i = 0; i < p.count; i++) if (Math.round(c.getX(i)) === channel) out.push([p.getX(i), p.getY(i), p.getZ(i)]);
  return out;
};
const mean = (list, axis) => list.reduce((a, v) => a + v[axis], 0) / list.length;

// Quem o encara vê +X à direita e -X à esquerda.
test("de frente: marreta à direita, garra comprida e perna arrastada à esquerda", () => {
  const { root, rig, beast } = build();
  root.updateMatrixWorld(true);
  const at = (o) => o.getWorldPosition(new T.Vector3());
  assert.ok(at(rig.arms[0]).x < 0 && at(rig.arms[1]).x > 0);
  assert.equal(beast.weapon.forearm, rig.elbows[1], "a marreta trocou de mão");
  assert.equal(beast.limbs.right.joints[1], rig.elbows[1]);
  assert.equal(beast.limbs.left.joints[1], rig.elbows[0]);
  assert.ok(at(rig.arms[0]).y < at(rig.arms[1]).y - 0.1, "o ombro quebrado é o mais baixo");
  assert.equal(body.LAME, 0, "a perna arrastada é a da esquerda");
});

test("de frente: só o ombro da direita acende e o reator fica no meio", () => {
  for (const level of [0, 1, 2]) {
    const ring = lights(mesh(level), 2);
    assert.ok(ring.length > 10);
    assert.ok(ring.every(([x]) => x > 0.3), `anel aceso do lado errado no nível ${level}`);
    const eye = lights(mesh(level), 1);
    assert.ok(Math.abs(mean(eye, 0)) < 0.2 && mean(eye, 2) > 0.5, "um olho só, no meio do rosto");
  }
});

test("a malha tem três pesos e nenhum passa do combinado", () => {
  const heavy = [0, 1, 2].map((level) => mesh(level).index.count / 3);
  [45000, 90000, 160000].forEach((most, i) => assert.ok(heavy[i] <= most, `nível ${i}: ${heavy[i]} triângulos`));
  assert.ok(heavy[0] < heavy[1] && heavy[1] < heavy[2]);
  for (const level of [0, 1, 2]) {
    const { position, normal, skinWeight } = mesh(level).attributes;
    for (const a of [position, normal, skinWeight]) assert.ok(a.array.every(Number.isFinite), `número inválido no nível ${level}`);
  }
});

test("a marreta bate com a face chata, e não com a lateral", () => {
  const { root, rig, beast } = build(),
    w = beast.weapon,
    aim = new T.Vector3(0, -0.2, 1).normalize(),
    long = () => new T.Vector3(0, 0, 1).applyQuaternion(w.grip.getWorldQuaternion(new T.Quaternion()));
  for (const yaw of [0, 1.1, -2.4]) {
    root.position.y = 1.52;
    root.rotation.y = yaw;
    root.updateMatrixWorld(true);
    const ahead = aim.clone().applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
    wield.wield(w, root, rig.body, { heft: { aim: ahead, via: ahead, k: 1, turn: 1, edge: 1 }, t: 0, drive: 0, wind: 0, snap: 0, slam: 0, attacking: true });
    root.updateMatrixWorld(true);
    // No fim do golpe a cabeça desce: a face da frente (+Z dela) olha para baixo.
    assert.ok(long().y < -0.9, `face virada para ${long().y.toFixed(2)} com giro ${yaw}`);
  }
});

test("arrastando, a marreta deita no chão e nunca o atravessa", () => {
  const { root, rig, beast } = build(),
    w = beast.weapon;
  root.position.y = 1.52;
  wield.wield(w, root, rig.body, { t: 0, drive: 1, wind: 0, snap: 0, slam: 0, attacking: false });
  root.updateMatrixWorld(true);
  const axis = new T.Vector3(0, 0, 1).applyQuaternion(w.grip.getWorldQuaternion(new T.Quaternion()));
  assert.ok(Math.abs(axis.y) < 0.05);
  assert.ok(w.grip.localToWorld(new T.Vector3(0, -w.length, 0)).y > 0.1);
});

/** Um golpe inteiro do menu, quadro a quadro, como o Corruption.ts o anima. */
function strike(hunt, pace, each) {
  const { root, rig, beast } = build(),
    w = beast.weapon,
    [upper, lower] = beast.limbs.right.joints,
    [left, wrist] = beast.limbs.left.joints,
    dt = 1 / 60,
    mark = new T.Vector3(0, 0.27, 2);
  root.position.y = 1.52;
  const beat = { root, t: 5, dt, phase: 0, drive: 0, alert: 1, hunt, snap: 0, wind: 0, voice: 0, calm: false, stunned: false, omen: 0, floor: 0, travel: 0, air: 0, cycle: 2, turn: 0, near: 0 };
  const frame = (a) => {
    beat.t += dt;
    beat.hew = a === undefined ? undefined : { ...clock.hewAt(a), mark };
    for (const j of [upper, lower, left, wrist]) j.quaternion.identity();
    beast.gait.advance(dt, pace * dt, 0);
    beat.drive = Math.min(1, pace);
    beast.walk(beat);
    const heft = beast.hew(beat);
    wield.wield(w, root, rig.body, { heft, t: beat.t, drive: beat.drive, wind: 0, snap: 0, slam: 0, attacking: !!beat.hew });
    beast.tread(beat);
    beast.flex(beat);
    beast.settle(beat);
    root.updateMatrixWorld(true);
    const spot = (o, p = new T.Vector3()) => o.localToWorld(p.clone());
    return {
      hew: beat.hew,
      head: spot(w.grip, new T.Vector3(0, -w.length, 0)),
      hand: spot(w.fist),
      // Do meio da outra mão até o cabo.
      gap: w.grip.worldToLocal(spot(wrist, beast.limbs.left.tip)),
      turns: [upper, lower, left, wrist, w.grip].map((o) => o.getWorldQuaternion(new T.Quaternion())),
    };
  };
  let before;
  for (let i = 0; i < 90 + 13 * pace; i++) before = frame();
  const first = before;
  for (let i = 0; i < clock.HEW.end * 60 + 20; i++) {
    const a = i * dt,
      now = frame(a <= clock.HEW.end ? a : undefined);
    each(now, before, a, dt);
    before = now;
  }
  return { first, last: before };
}

test("a martelada não tem emenda: nenhum braço salta de um quadro para o outro", () => {
  for (const [hunt, pace] of [[0, 0], [1, 0], [0, 0.7], [0, 1.6], [0.4, 1], [1, 1.2], [1, 2.6]]) {
    const names = ["braço da marreta", "antebraço da marreta", "braço livre", "antebraço livre", "marreta"];
    const { first, last } = strike(hunt, pace, (now, before, a, dt) => {
      now.turns.forEach((q, i) => {
        const jump = T.MathUtils.radToDeg(q.angleTo(before.turns[i]));
        assert.ok(jump < 30, `${names[i]} girou ${jump.toFixed(0)}° em um quadro, a=${a.toFixed(2)}, caça=${hunt}, passo=${pace}`);
      });
      const speed = now.head.distanceTo(before.head) / dt;
      assert.ok(speed < 48, `a marreta foi a ${speed.toFixed(0)} m/s em ${a.toFixed(2)}, caça=${hunt}`);
    });
    // Termina na mesma pose de onde saiu.
    if (!pace) assert.ok(first.head.distanceTo(last.head) < 0.15, `acabou longe de onde começou: ${first.head.distanceTo(last.head)}`);
  }
});

test("a marreta sobe devagar, cai acelerando e bate no alvo na hora marcada", () => {
  const { HEW } = clock;
  let rise = 0,
    fall = 0,
    before = 0,
    hit;
  strike(1, 0, (now, was, a, dt) => {
    const speed = now.head.distanceTo(was.head) / dt;
    if (a < HEW.top) rise = Math.max(rise, speed);
    if (a > HEW.swing + dt && a < HEW.hit - dt) {
      assert.ok(speed > before - 1.5, `perdeu velocidade na queda em ${a.toFixed(2)}`);
      fall = Math.max(fall, (before = speed));
    }
    if (a >= HEW.hit && !hit) hit = now.head;
    if (now.hew?.both === 1) assert.ok(Math.hypot(now.gap.x, now.gap.z) < 0.25, `a outra mão saiu do cabo em ${a.toFixed(2)}`);
  });
  assert.ok(rise < 12 && fall > 2 * rise, `sobe a ${rise.toFixed(1)} e cai a ${fall.toFixed(1)} m/s`);
  assert.ok(hit.y < 0.4 && Math.hypot(hit.x, hit.z - 2) < 0.4, "a marreta erra o alvo");
});
