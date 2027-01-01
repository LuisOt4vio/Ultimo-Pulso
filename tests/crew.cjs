// Partida em grupo de verdade: quatro navegadores na mesma sala, no servidor Vite.
//
//   node tests/crew.cjs [parte...]     partes: descida, queda, saida
//
// NP_URL    endereço do servidor (padrão: o do npm run dev)
// NP_LINK   "claude" troca as abas pela sala de mentira que imita a do Claude;
//           "web" usa o servidor das salas: abra `npm start` e, em outra janela,
//           `npm run dev` com VITE_SALAS=http://127.0.0.1:10000
// NP_SHOTS  pasta onde guardar uma foto de cada momento
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { join } = require("node:path");

const URL_ = process.env.NP_URL || "http://127.0.0.1:5178";
const NAMES = ["Ana", "Beto", "Caio", "Duda"];

/**
 * A sala de uma página publicada no Claude, com as regras do contrato: nome em
 * minúsculas, resumo de até 4 KB, envios juntados a 30 por segundo, o mesmo
 * objeto congelado enquanto não muda. O atraso da internet é sorteado.
 */
function claudeRoom() {
  const peer = Math.random().toString(36).slice(2),
    // O corredor daqui é de todas as abas; cada uma é uma pessoa diferente.
    open = (name) => {
      const wire = new BroadcastChannel("claude-" + name),
        all = new Map(),
        seen = [];
      let mine = {},
        snapshot = Object.freeze([]),
        timer = 0,
        left = false;
      const sender = (p) => ({
        peer: p,
        by: null,
        isMe: p === peer,
        sameTab: p === peer,
        kind: "viewer",
        guest: false,
      });
      const refresh = () => {
        snapshot = Object.freeze([...all.values()]);
        seen.forEach((fn) => fn({ peers: snapshot, joined: [], left: [], updated: [] }));
      };
      const put = (p, presence) => {
        all.set(p, Object.freeze({ ...sender(p), presence: Object.freeze(presence), updatedAt: Date.now() }));
        refresh();
      };
      put(peer, {});
      wire.onmessage = ({ data }) => {
        // A internet: de 40 a 130 ms, e a ordem pode se perder.
        setTimeout(
          () => {
            if (left) return;
            if (data.ask) return void wire.postMessage({ from: peer, n: ++count, presence: mine });
            if (data.bye) {
              // Um resumo atrasado não traz de volta quem já saiu.
              heard.set(data.from, Infinity);
              all.delete(data.from);
              return refresh();
            }
            if ((heard.get(data.from) ?? 0) > data.n) return;
            heard.set(data.from, data.n);
            put(data.from, data.presence);
          },
          40 + Math.random() * 90,
        );
      };
      let count = 0;
      const heard = new Map();
      wire.postMessage({ from: peer, ask: true });
      const bye = () => wire.postMessage({ from: peer, bye: true });
      addEventListener("pagehide", bye);
      return {
        name,
        async presence(patch) {
          if (left) throw Object.assign(new Error("saiu"), { code: "invalid_argument" });
          const next = { ...mine };
          for (const [k, v] of Object.entries(patch))
            if (v === null) delete next[k];
            else next[k] = v;
          if (new TextEncoder().encode(JSON.stringify(next)).length > 4096) {
            window.tooBig = true;
            throw Object.assign(new Error("4 KiB"), { code: "invalid_argument" });
          }
          mine = JSON.parse(JSON.stringify(next));
          put(peer, mine);
          timer ||= setTimeout(() => {
            timer = 0;
            if (!left) wire.postMessage({ from: peer, n: ++count, presence: mine });
          }, 33);
        },
        peers: () => snapshot,
        onPeers(fn) {
          seen.push(fn);
          queueMicrotask(() => fn({ peers: snapshot, joined: snapshot, left: [], updated: [] }));
          return () => void seen.splice(seen.indexOf(fn), 1);
        },
        async leave() {
          left = true;
          bye();
          removeEventListener("pagehide", bye);
          setTimeout(() => wire.close(), 50);
        },
      };
    };
  const rooms = new Map(),
    lobby = open("lobby");
  delete lobby.leave;
  lobby.join = async (name) => {
    if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name))
      throw Object.assign(new Error("nome"), { code: "invalid_argument" });
    await new Promise((ok) => setTimeout(ok, 200));
    const old = rooms.get(name);
    if (old && !old.gone) return old;
    const made = open(name),
      leave = made.leave;
    made.leave = () => ((made.gone = true), leave());
    rooms.set(name, made);
    return made;
  };
  window.claude = {
    use: async (name) => {
      await new Promise((ok) => setTimeout(ok, 300));
      return name === "room" ? lobby : null;
    },
  };
}

/** Mãos e pernas de mentira: jogam pela mesma porta que o teclado. */
async function puppet() {
  const g = window.testGame,
    find = (n) =>
      performance.getEntriesByType("resource").find((e) => e.name.includes(n)).name,
    m = await import(find("/game/maze.ts")),
    { solveBoard } = await import("/tests/taskSolver.mjs"),
    frame = () => new Promise(requestAnimationFrame),
    key = (code) => g.down(new KeyboardEvent("keydown", { code })),
    up = (code) => g.up(new KeyboardEvent("keyup", { code })),
    press = (code) => (key(code), up(code)),
    say = (what) => {
      throw Error(
        `${what} (andar ${g.floor + 1}, ${g.ui.status}, vida ${g.coop?.word.life}, casa ${m.index(g.pos.x, g.pos.z)})`,
      );
    };
  /** Quem está de corpo fechado não é caçado: isola a rede da perseguição. */
  let ghost = true,
    hop = false;
  const calm = () => {
    // Folga larga: num computador ocupado um quadro pode passar de um segundo.
    if (ghost && g.coop) g.coop.graceUntil = performance.now() * 0.001 + 60;
    requestAnimationFrame(calm);
  };
  calm();
  async function go(x, z, near, limit = 45) {
    // Longe, pula para duas casas antes: o caminho a pé já foi provado.
    if (hop && g.ui.status === "play") {
      const route = m.path(m.index(g.pos.x, g.pos.z), m.index(x, z));
      if (route.length > 3) Object.assign(g.pos, m.at(route[route.length - 3]));
    }
    const goal = m.index(x, z),
      end = performance.now() + limit * 1000;
    while (g.ui.status === "play" && g.coop?.word.life === "up") {
      const here = m.index(g.pos.x, g.pos.z),
        route = m.path(here, goal);
      if (!route.length) say("sem caminho até " + goal);
      const last = route.length < 2,
        to = last ? { x, z } : m.at(route[1]),
        dx = to.x - g.pos.x,
        dz = to.z - g.pos.z;
      if (last && Math.hypot(dx, dz) < near) break;
      g.yaw = Math.atan2(-dx, -dz);
      g.ui.energy = 100;
      g.keys.add("KeyW");
      if (last) g.keys.delete("ShiftLeft");
      else g.keys.add("ShiftLeft");
      if (performance.now() > end) say("não chegou a " + goal);
      await frame();
    }
    g.keys.delete("KeyW");
    g.keys.delete("ShiftLeft");
  }
  const held = new Set(),
    hold = (code, on) => {
      if (on === held.has(code)) return;
      if (on) key(code);
      else up(code);
      held[on ? "add" : "delete"](code);
    };
  window.hands = {
    ghost: (on) => void (ghost = on),
    call: () => press("KeyG"),
    hop: (on) => void (hop = on),
    go,
    /** Pega um crachá que ainda esteja lá; falso se um amigo chegou antes. */
    async badge(cell) {
      const spot = g.badges.spot(cell);
      await go(spot.x, spot.z, 0.75);
      const end = performance.now() + 4000;
      while (g.remaining.has(cell) && performance.now() < end) {
        g.yaw = Math.atan2(g.pos.x - spot.x, g.pos.z - spot.z);
        press("KeyE");
        await frame();
      }
      if (g.remaining.has(cell)) say("não alcançou o crachá " + cell);
    },
    async board(i) {
      const { spot } = g.stations[i];
      await go(spot.x, spot.z, 0.5);
      for (let n = 0; n < 30 && !g.ui.nearTask; n++) await frame();
      if (!g.ui.nearTask) say("painel " + i + " fora do alcance");
      press("KeyE");
      if (g.ui.task !== "board") say("painel " + i + " não abriu");
      solveBoard({
        board: () => g.taskBoard().board,
        done: () => g.run.done[g.run.current],
        digit: (n) => press("Digit" + n),
        tap: () => press("Space"),
        hold: (on) => hold("Space", on),
        axis(x, y) {
          hold("ArrowRight", x > 0);
          hold("ArrowLeft", x < 0);
          hold("ArrowDown", y > 0);
          hold("ArrowUp", y < 0);
        },
        arrow: (dx, dy) =>
          press(dx > 0 ? "ArrowRight" : dx < 0 ? "ArrowLeft" : dy > 0 ? "ArrowDown" : "ArrowUp"),
        tick(dt) {
          g.time += dt;
          g.move(dt);
        },
        now: () => g.time,
      });
      if (!g.run.done[i]) say("painel " + i + " não ficou pronto");
      for (let n = 0; n < 400 && g.ui.task; n++) await frame();
    },
    async unlock() {
      const pad = g.access.keypad.spot;
      await go(pad.x, pad.z, 0.9);
      for (let n = 0; n < 30 && !g.ui.nearKeypad; n++) await frame();
      press("KeyE");
      if (g.ui.terminal !== "lift") say("o teclado do elevador não abriu");
      for (const n of g.ui.liftCode) press("Digit" + n);
      if (g.ui.terminal) press("Enter");
      for (let n = 0; n < 400 && !g.access.isOpen(g.time); n++) await frame();
      if (!g.access.isOpen(g.time)) say("a porta não abriu");
    },
    async lift() {
      const c = m.at(m.center);
      await go(c.x, c.z, 0.4);
      const end = performance.now() + 9000;
      while (g.ui.status === "play" && !g.coop?.word.inside) {
        g.yaw = -Math.PI / 2;
        g.keys.add("KeyW");
        if (performance.now() > end) say("não entrou no elevador");
        await frame();
      }
      g.keys.delete("KeyW");
    },
    see: () => {
      const c = g.coop;
      return {
        status: g.ui.status,
        floor: g.floor,
        seed: g.mapSeed,
        code: g.code,
        count: g.ui.count,
        ready: g.ui.tasks?.ready,
        boards: g.run.plan.map((p, i) => p.kind + g.stations[i].cell).join(),
        badges: [...g.remaining].sort((a, b) => a - b).join(),
        faces: g.faces.join(),
        open: g.access.isOpen(g.time),
        x: g.pos.x,
        z: g.pos.z,
        life: c?.word.life,
        inside: c?.word.inside,
        driving: c?.driving,
        n: c?.stage.n,
        how: c?.stage.how,
        me: c?.me,
        prey: c?.prey,
        foe: g.hunters.map((f) => (f.next < 0 ? null : [f.root.position.x, f.root.position.z])),
        mates: c?.poses().map(({ nick, x, z, life }) => ({ nick, x, z, life })) ?? [],
      };
    },
    todo: () => ({
      badges: [...g.remaining],
      boards: g.run.plan.map((_, i) => i).filter((i) => g.stationState(i) === "active"),
      quota: g.ui.count,
      objective: g.ui.objective,
      here: m.index(g.pos.x, g.pos.z),
    }),
    far: (a, b) => m.path(a, b).length,
    /** Uma casa a `n` passos daqui, com corredor até ela. */
    ahead(n) {
      const here = m.index(g.pos.x, g.pos.z),
        route = m.path(here, m.center);
      return route[Math.min(n, route.length - 1)];
    },
  };
}

async function table(seats = NAMES.length) {
  const browser = await chromium.launch({
      channel: process.env.NP_BROWSER || "msedge",
      args: [
        "--enable-gpu",
        "--ignore-gpu-blocklist",
        "--mute-audio",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
      ],
    }),
    // Um só contexto: é assim que as abas do mesmo navegador se ouvem.
    context = await browser.newContext({
      viewport: { width: 1120, height: 630 },
      reducedMotion: process.env.NP_MOTION || "reduce",
    }),
    errors = [];
  await context.route("**/src/game/GameScene.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        "this.canvas = canvas;",
        "this.canvas = canvas; window.testGame = this;",
      ),
    });
  });
  if (process.env.NP_LINK === "claude") await context.addInitScript(claudeRoom);
  const sit = async (nick) => {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(nick + ": " + e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(nick + ": " + e.text().slice(0, 300));
    });
    await page.goto(URL_);
    await page.waitForFunction(() => window.testGame, null, { timeout: 60000 });
    await page.evaluate(puppet);
    return Object.assign(page, { nick });
  };
  let people,
    shots = 0;
  try {
    // A primeira aba espera o Vite preparar tudo; as outras já acham pronto.
    people = [await sit(NAMES[0])];
    people.push(...(await Promise.all(NAMES.slice(1, seats).map(sit))));
  } catch (e) {
    await browser.close();
    throw e;
  }
  return {
    browser,
    context,
    errors,
    people,
    sit,
    async shoot(name) {
      if (!process.env.NP_SHOTS) return;
      const n = String(++shots).padStart(2, "0");
      await Promise.all(
        people.map((p) =>
          p.isClosed()
            ? 0
            : p.screenshot({
                path: join(process.env.NP_SHOTS, `${n}-${name}-${p.nick}.jpg`),
                type: "jpeg",
                quality: 82,
              }),
        ),
      );
    },
  };
}
const see = (page) => page.evaluate(() => window.hands.see());
const all = (people, fn) => Promise.all(people.map(fn));
/** Espera uma condição sobre o que todos veem, ou conta o que cada um via. */
async function until(people, what, test, limit = 15000) {
  const end = Date.now() + limit;
  let views;
  while (Date.now() < end) {
    views = await all(people, see);
    if (test(views)) return views;
    await new Promise((ok) => setTimeout(ok, 60));
  }
  throw Error(`${what}: ${JSON.stringify(views, null, 1)}`);
}
const same = (views, key) => views.every((v) => v[key] === views[0][key]);

/** Do menu até as duas escolhas. As abas dividem o mesmo nome guardado. */
async function introduce(p) {
  await p.getByRole("button", { name: "Multiplayer" }).click();
  await p.locator(".door").waitFor();
  const other = p.getByRole("button", { name: "Trocar nome" });
  if (await other.count()) await other.click();
  await p.getByLabel("Como te chamam?").fill(p.nick);
  await p.keyboard.press("Enter");
  await p.getByRole("button", { name: /^Criar sala/ }).waitFor();
}
/** Entra com as quatro letras: a última já leva para dentro. */
async function enter(p, code) {
  await p.getByRole("button", { name: /^Entrar em uma sala/ }).click();
  await p.getByLabel("Código da sala").fill(code);
  await p.locator(".lobby").waitFor();
}
/** Entra pela tela: nome, criar, código e a lista de salas abertas. */
async function gather({ people, shoot }) {
  await all(people, introduce);
  const [host, ...guests] = people;
  await host.getByRole("button", { name: /^Criar sala/ }).click();
  const code = (await host.locator(".room-code b").textContent()).trim();
  assert.match(code, /^[A-Z]{4}$/);
  await shoot("porta");
  for (const [i, p] of guests.entries())
    if (i === 1 && process.env.NP_LINK !== "web") {
      // Um deles entra pela lista, sem digitar nada. O site não tem lista.
      await p.getByRole("button", { name: /^Entrar em uma sala/ }).click();
      await p.getByRole("button", { name: /Sala de Ana/ }).click();
    } else await enter(p, code.toLowerCase());
  await all(people, (p) =>
    p.waitForFunction(
      (n) => document.querySelectorAll(".palco-nome").length === n,
      people.length,
    ),
  );
  return code;
}
/** Cada um no seu personagem. Quem ocupa o de outro passa para um livre. */
async function dress(people, names) {
  const card = (p, name) =>
      p.locator(`.badge-card[aria-label^="${name},"]`),
    mine = async (p, name) => (await card(p, name).getAttribute("aria-pressed")) === "true";
  for (let round = 0; round < 12; round++) {
    let left = 0;
    for (const [i, name] of names.entries()) {
      if (await mine(people[i], name)) continue;
      left++;
      if ((await card(people[i], name).getAttribute("data-taken")) !== "true")
        await card(people[i], name).click();
      else
        for (const p of people)
          if (await mine(p, name))
            await p.locator('.badge-card[data-taken="false"][aria-pressed="false"]').first().click();
      await people[0].waitForTimeout(350);
    }
    if (!left) return;
  }
  throw Error("ninguém conseguiu trocar de personagem");
}
async function descend(people, floor = 0) {
  const [host] = people;
  if (floor) {
    await host.locator(".floor-card").click();
    await host.getByRole("button", { name: new RegExp(`^Andar ${floor + 1},`) }).click();
    await host.getByRole("button", { name: "Pronto" }).click();
    // Os outros veem a escolha mudar.
    await all(people, (p) =>
      p.getByRole("button", { name: new RegExp(`^Começar no andar ${floor + 1},`) }).waitFor(),
    );
  }
  await host.getByRole("button", { name: "Descer" }).click();
}
const arrive = (people, n) =>
  until(
    people,
    "todos no andar",
    (v) => v.every((s) => s.status === "play") && (!n || v.every((s) => s.n >= n)),
    40000,
  );

/** Divide crachás e painéis entre quem está em pé, até o código sair. */
async function clearFloor(people) {
  const busy = new Set();
  let failed = "";
  await all(people, async (p) => {
    for (;;) {
      if (failed) return;
      const todo = await p.evaluate(() => window.hands.todo());
      if (todo.objective === "gate") return;
      const free = [
        ...todo.boards.map((i) => ["board", i]),
        ...todo.badges.map((c) => ["badge", c]),
      ].filter(([k, i]) => !busy.has(k + i));
      if (!free.length) {
        await p.waitForTimeout(120);
        continue;
      }
      const jobs = free.filter(([k]) => k === free[0][0]),
        // O mais perto desta pessoa.
        [kind, i] = await p.evaluate((jobs) => {
          const g = window.testGame,
            { here } = window.hands.todo(),
            cell = ([k, i]) => (k === "board" ? g.stations[i].cell : i);
          return jobs.sort(
            (a, b) => window.hands.far(here, cell(a)) - window.hands.far(here, cell(b)),
          )[0];
        }, jobs);
      if (busy.has(kind + i)) continue;
      busy.add(kind + i);
      try {
        await p.evaluate(([kind, i]) => window.hands[kind](i), [kind, i]);
      } catch (cause) {
        failed ||= p.nick + ": " + cause.message.split("\n")[0];
        throw Error(failed, { cause });
      }
    }
  });
}

const parts = {
  /** A sala inteira pela tela e uma descida do andar 6 até a rua. */
  async descida(t) {
    const { people, shoot } = t,
      [ana, beto, caio, duda] = people;
    await gather(t);
    await dress(people, ["Bento", "Jade", "Cida", "Téo"]);
    await duda.waitForFunction(
      () =>
        document.querySelectorAll('.badge-card:is([aria-pressed="true"], [data-taken="true"])')
          .length === 4,
    );
    await shoot("sala");
    console.log("OK sala: criar, código, lista aberta e quatro personagens");
    // Dois gestos colados pelo teclado: só o primeiro vale, e chega a todos.
    await beto.keyboard.press("2");
    await beto.keyboard.press("3");
    await all(people, (p) =>
      p.waitForFunction(
        () =>
          window.testGame.room.view().seats.find((s) => s.nick === "Beto")
            .emote?.kind === "dancar",
        null,
        { timeout: 3000 },
      ),
    );
    await shoot("gesto");
    console.log("OK gesto: um por segundo, visto por todos");

    await descend(people, 5);
    await ana.waitForTimeout(600);
    await shoot("entre-andares");
    let views = await arrive(people);
    for (const key of ["floor", "seed", "code", "badges", "boards", "faces"])
      assert.ok(same(views, key), key + " diferente: " + JSON.stringify(views.map((v) => v[key])));
    assert.equal(views[0].floor, 5);
    assert.equal(views.filter((v) => v.driving).length, 1, "um só move os Firewalls");
    console.log("OK todos no mesmo andar, com o mesmo mapa, crachás, painéis e código");
    await ana.waitForTimeout(500);
    await shoot("chegada");

    // Beto anda; os outros têm de vê-lo onde ele está.
    const spot = await beto.evaluate(async () => {
      const [cell] = window.hands.todo().badges;
      await window.hands.badge(cell);
      return cell;
    });
    views = await until(people, "crachá do Beto para todos", (v) =>
      v.every((s) => s.count === 1 && !s.badges.split(",").includes(String(spot))),
    );
    views = await until(people, "Beto no lugar certo", (v) =>
      v.every((s, i) => {
        const seen = i === 1 ? s : s.mates.find((m) => m.nick === "Beto");
        return seen && Math.hypot(seen.x - v[1].x, seen.z - v[1].z) < 0.15;
      }),
    );
    console.log("OK o crachá some para todos e o amigo aparece onde está");

    await all(people, (p) => p.evaluate(() => window.hands.hop(true)));
    await clearFloor(people);
    views = await until(
      people,
      "código para todos",
      (v) => v.every((s) => s.count === v[0].count && s.ready === v[0].ready),
    );
    console.log("OK painéis divididos: o código sai para os quatro");
    await caio.evaluate(() => window.hands.unlock());
    await until(people, "porta aberta para todos", (v) => v.every((s) => s.open));
    await all([ana, beto, caio], (p) => p.evaluate(() => window.hands.lift()));
    await ana.waitForTimeout(3200);
    await shoot("esperando-um");
    assert.ok((await see(ana)).status === "play", "a porta espera quem falta");
    await duda.evaluate(() => window.hands.lift());
    views = await arrive(people, 2);
    assert.ok(views.every((v) => v.floor === 6 && v.n === 2 && same(views, "code")));
    console.log("OK o elevador espera os quatro e desce junto");
    await ana.waitForTimeout(500);
    await clearFloor(people);
    await duda.evaluate(() => window.hands.unlock());
    await all(people, (p) => p.evaluate(() => window.hands.lift()));
    await until(people, "fim da descida", (v) => v.every((s) => s.how === "won"), 20000);
    await ana.getByRole("heading", { name: "Vocês saíram" }).waitFor();
    await ana.waitForTimeout(400);
    await shoot("fim");
    await ana.getByRole("button", { name: "Descer de novo" }).click();
    await all(people, (p) => p.locator(".lobby").waitFor());
    console.log("OK fim da descida, prêmios e todos de volta à sala");
  },

  /** Ser caçado, cair, levantar, ficar de fora, e a queda de todos. */
  async queda(t) {
    const { people, shoot } = t,
      [ana, ...guests] = people;
    await gather(t);
    await dress(people, ["Duda"]);
    await descend(people);
    let views = await arrive(people);
    assert.ok(views[0].driving && views[0].life === "up");
    // Todos juntos no mesmo ponto: cada um dá licença.
    await all(people, (p) => p.evaluate(() => Object.assign(window.testGame.pos, { x: 17.6, z: 79.2 })));
    await until(people, "um dentro do outro", (v) =>
      v.every((a, i) => v.slice(i + 1).every((b) => Math.hypot(a.x - b.x, a.z - b.z) > 0.5)),
    );
    console.log("OK amigos no mesmo lugar se afastam");

    // Quem move o Firewall é a Ana; quem ele acha é o Beto, no computador dele.
    const beto = guests.find((p) => p.nick === "Beto"),
      k = people.indexOf(beto);
    const lair = await beto.evaluate(() => {
      window.hands.ghost(false);
      window.testGame.coop.graceUntil = 0;
      return window.hands.ahead(4);
    });
    await ana.evaluate((cell) => {
      const g = window.testGame;
      g.spawn(g.hunters[0], cell);
      g.hunters[0].wait = 0;
    }, lair);
    // O Beto chama a turma: o aviso aparece para todos, e ele também escuta.
    await beto.evaluate(() => window.hands.call());
    await ana.getByText("Beto está chamando.").waitFor();
    await until(people, "ele ouve o chamado", (v) => v.every((s) => s.prey === v[k].me), 9000);
    await shoot("cacada");
    views = await until(people, "ele pega o Beto", (v) => v[k].life === "dying", 25000);
    await until(people, "todos veem a queda", (v) =>
      v.every((s, i) => i === k || s.mates.find((m) => m.nick === "Beto")?.life !== "up"),
    );
    await until(people, "o susto acaba no chão", (v) => v[k].life === "down", 14000);
    console.log("OK ele caça e pega quem não é o anfitrião");
    await beto.waitForTimeout(700);
    const at = await see(beto);
    // Os outros olham de perto; a Ana ajoelha.
    const near = guests.filter((p) => p !== beto);
    await all([ana, ...near], (p) => p.evaluate(() => window.hands.hop(true)));
    await all(near, (p, i) =>
      p.evaluate(({ x, z, i }) => window.hands.go(x, z, 1.9 + i * 0.5), { ...at, i }),
    );
    await ana.evaluate(({ x, z }) => window.hands.go(x, z, 1.1), at);
    await all(people, (p) =>
      p.evaluate(({ x, z }) => {
        const g = window.testGame;
        if (g.coop.word.life !== "up") return;
        g.yaw = Math.atan2(g.pos.x - x, g.pos.z - z);
        g.pitch = -0.5;
      }, at),
    );
    await ana.waitForTimeout(400);
    await shoot("caido");
    await ana.evaluate(() => window.testGame.keys.add("KeyE"));
    await ana.waitForTimeout(900);
    await shoot("levantando");
    await until(people, "Beto de pé", (v) => v[k].life === "up", 9000);
    await ana.evaluate(() => window.testGame.keys.clear());
    console.log("OK cair, avisar a turma e levantar");

    // Ninguém ajuda: o pulso acaba e ele assiste pelos olhos de um amigo.
    const caught = (p) =>
      p.evaluate(() => {
        window.hands.ghost(false);
        window.testGame.coop.graceUntil = 0;
        window.testGame.capture();
      });
    await caught(beto);
    await until(people, "o segundo tombo", (v) => v[k].life === "down", 14000);
    await beto.evaluate(() => void (window.testGame.coop.pulseFrom -= 39));
    views = await until(people, "fora até o próximo andar", (v) => v[k].life === "out");
    await ana.waitForTimeout(1200);
    await shoot("assistindo");
    views = await all(people, see);
    assert.ok(
      views.some((v, i) => i !== k && Math.hypot(v.x - views[k].x, v.z - views[k].z) < 0.6),
      "quem está fora vê pelos olhos de alguém",
    );
    const up = people.filter((p) => p !== beto);
    await clearFloor(up);
    await ana.evaluate(() => window.hands.unlock());
    await all(up, (p) => p.evaluate(() => window.hands.lift()));
    views = await arrive(people, 2);
    assert.ok(views.every((v) => v.floor === 1 && v.life === "up"));
    console.log("OK quem ficou de fora assiste e volta no andar seguinte");

    await all(people, caught);
    await until(people, "todos no chão", (v) => v.every((s) => s.life === "down"), 16000);
    await shoot("todos-no-chao");
    views = await arrive(people, 3);
    assert.ok(views.every((v) => v.floor === 1 && v.how === "again" && v.life === "up" && !v.count));
    console.log("OK sem ninguém em pé, o andar recomeça para todos");
  },

  /** O anfitrião some, a vez de mover os Firewalls passa e alguém chega no meio. */
  async saida(t) {
    const { people, shoot } = t,
      [ana, ...rest] = people,
      duda = people[3];
    const code = await gather(t);
    await descend(people, 2);
    await arrive(people);
    // Os Firewalls andam iguais na tela dos quatro.
    await ana.waitForTimeout(2500);
    let views = await until(people, "o Firewall no mesmo lugar para todos", (v) =>
      v.every(
        (s) => Math.hypot(s.foe[0][0] - v[0].foe[0][0], s.foe[0][1] - v[0].foe[0][1]) < 1.6,
      ),
    );
    assert.ok(views[0].driving);
    const lost = views[1].foe[0];
    await ana.close();
    views = await until(
      rest,
      "o próximo assume",
      (v) => v.filter((s) => s.driving).length === 1 && v.every((s) => s.mates.length === 2),
      9000,
    );
    assert.ok(
      views.every((v) => Math.hypot(v.foe[0][0] - lost[0], v.foe[0][1] - lost[1]) < 14),
      "o Firewall não salta na troca",
    );
    console.log("OK o anfitrião fecha a aba e a partida continua");
    const eva = await t.sit("Eva");
    people[0] = eva;
    await introduce(eva);
    await enter(eva, code);
    await eva.getByRole("button", { name: "Entrar na partida" }).click();
    views = await until(
      [eva, ...rest],
      "Eva chega no meio do andar",
      (v) => v[0].status === "play" && v[1].mates.length === 3,
      40000,
    );
    assert.ok(same(views, "code") && same(views, "badges"));
    await eva.waitForTimeout(500);
    await shoot("chegou-no-meio");
    console.log("OK quem chega no meio entra no mesmo andar, do jeito que está");
    // Sair pela tela devolve o jogo de quem joga sozinho.
    await duda.evaluate(() => window.testGame.pause());
    await duda.getByRole("button", { name: "Sair da sala" }).click();
    await duda.getByRole("heading", { name: "Multiplayer" }).waitFor();
    assert.equal(await duda.evaluate(() => window.testGame.coop), undefined);
    console.log("OK sair da sala volta para o menu");
  },
};

async function run(name) {
  const t = await table();
  try {
    await parts[name](t);
    assert.deepEqual(t.errors, []);
    if (process.env.NP_LINK === "claude")
      for (const p of t.people)
        if (!p.isClosed()) assert.ok(!(await p.evaluate(() => window.tooBig)), "resumo grande demais");
  } catch (e) {
    await t.shoot("erro").catch(() => {});
    if (t.errors.length) console.error(name, "erros na página:", t.errors.slice(0, 6));
    throw e;
  } finally {
    await t.browser.close();
  }
}
(async () => {
  const chosen = process.argv.slice(2);
  // Uma parte de cada vez: cada uma já abre quatro jogos.
  for (const name of chosen.length ? chosen : Object.keys(parts))
    await run(name).catch((error) => {
      console.error(name, error);
      process.exitCode = 1;
    });
})();
