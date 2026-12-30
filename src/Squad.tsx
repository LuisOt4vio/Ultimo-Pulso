import { useEffect, useRef, type CSSProperties } from "react";
import { Key } from "./Marks";
import Settings from "./Settings";
import { menuArrows } from "./menuKeyboard";
import { room } from "./room";
import { awards, crew, portrait, tips } from "./game/crew";
import type { CoopView, MateView } from "./game/coop";
import type { GameScene } from "./game/GameScene";
import type { HUD } from "./game/hud";
import { levels, sectors } from "./game/maze";
import { callKey, keyName, type Action } from "./game/settings";
import { running } from "./net/session";

const tint = (face: number) => ({ "--who": crew[face].color }) as CSSProperties;

/** O que está acontecendo com cada amigo, em poucas palavras. */
function state(m: MateView) {
  if (m.away) return "saiu da tela";
  if (m.loading) return "chegando";
  if (m.life === "out") return "fora";
  if (m.life === "down") return `no chão, ${m.pulse} s`;
  if (m.life === "dying") return "foi pego";
  if (m.inside) return "no elevador";
  return "";
}
function Mates({ coop }: { coop: CoopView }) {
  const others = coop.mates.filter((m) => !m.me);
  if (!others.length) return null;
  return (
    <ul className="mates" aria-label="Sua turma">
      {others.map((m) => (
        <li
          key={m.id}
          style={tint(m.face)}
          data-life={m.away || m.loading ? "away" : m.life}
          data-hunted={m.hunted}
        >
          <b>{m.nick}</b>
          <span>{state(m)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Quem caiu (um coração batendo, com o tempo que resta em volta) ou chamou,
 * preso ao lugar da pessoa no mundo. Encolhe com a distância: longe, a pessoa
 * é pequena e o aviso não pode ser maior que ela.
 */
function Signs({ game }: { game: GameScene }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current!,
      made = new Map<string, HTMLElement>();
    let frame = requestAnimationFrame(function draw() {
      const list = game.crewSigns();
      for (const [id, el] of made)
        if (!list.some((s) => s.id === id)) {
          el.remove();
          made.delete(id);
        }
      for (const s of list) {
        let el = made.get(s.id);
        if (!el) {
          el = document.createElement("div");
          el.append(
            document.createElement("i"),
            document.createElement("b"),
            document.createElement("span"),
          );
          root.append(el);
          made.set(s.id, el);
        }
        el.className = "sign";
        el.dataset.kind = s.kind;
        el.dataset.out = String(s.out);
        el.style.setProperty("--who", s.color);
        el.style.setProperty("--left", s.left.toFixed(3));
        el.style.setProperty("--size", String(Math.max(0.72, 1.04 - s.far * 0.018)));
        el.style.left = `${s.x * 100}%`;
        el.style.top = `${s.y * 100}%`;
        const [, name, far] = el.children,
          text = `${s.far} m`;
        if (name.textContent !== s.nick) name.textContent = s.nick;
        if (far.textContent !== text) far.textContent = text;
      }
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [game]);
  return <div ref={box} className="signs" aria-hidden="true" />;
}

/** O traço do coração: vai se apagando conforme o pulso acaba. */
function Heartbeat({ left }: { left: number }) {
  return (
    <svg className="heartbeat" viewBox="0 0 400 60" aria-hidden="true">
      {["ghost", "live"].map((kind) => (
        <path
          key={kind}
          className={kind}
          pathLength={1}
          strokeDasharray={kind === "live" ? `${left} 1` : undefined}
          d="M0 34H52l8-10 8 10h12l7 12 13-44 14 54 9-22h50l8-10 8 10h12l7 12 13-44 14 54 9-22h50l8-10 8 10h12l7 12 13-44 14 54 9-22H400"
        />
      ))}
    </svg>
  );
}

function Fallen({ coop }: { coop: CoopView }) {
  const helped = !!coop.helper;
  return (
    <div className="fallen" role="status">
      <h2>{helped ? `${coop.helper} está te levantando` : "Você caiu"}</h2>
      <Heartbeat left={helped ? coop.help : coop.pulse / (coop.full || 1)} />
      {!helped && (
        <p>
          {coop.standing
            ? `Seu pulso aguenta ${coop.pulse} segundos.`
            : "Ninguém ficou em pé."}{" "}
          {coop.standing > 0 && (
            <>
              <Key>{keyName(callKey())}</Key> Chamar
            </>
          )}
        </p>
      )}
    </div>
  );
}

/** Tudo da turma por cima da partida. */
export default function Squad({
  ui,
  coop,
  game,
  keys,
}: {
  ui: HUD;
  coop: CoopView;
  game: GameScene;
  keys: Record<Action, string>;
}) {
  const me = coop.mates.find((m) => m.me),
    busy = !!ui.task || !!ui.terminal,
    interact = keyName(keys.KeyE),
    waiting = coop.standing - coop.inside;
  return (
    <div className="squad">
      <Signs game={game} />
      <Mates coop={coop} />
      {coop.verdict === "lost" ? (
        <div className="all-down" role="alert">
          <h2>Ninguém ficou em pé</h2>
          <p>Vocês voltam para o começo do andar {coop.floor + 1}.</p>
        </div>
      ) : coop.life === "down" ? (
        <Fallen coop={coop} />
      ) : coop.life === "out" ? (
        <div className="fallen" role="status">
          <h2>{coop.watching ? `Vendo ${coop.watching}` : "Você está fora"}</h2>
          <p>
            Você volta no próximo andar.{" "}
            {coop.standing > 1 && (
              <>
                <Key>{keyName(keys.KeyA)}</Key> <Key>{keyName(keys.KeyD)}</Key>{" "}
                Trocar
              </>
            )}
          </p>
        </div>
      ) : (
        !busy &&
        (coop.raise ? (
          <Hold k={coop.raise.k}>
            <Key>{interact}</Key> Segure para levantar {coop.raise.nick}
          </Hold>
        ) : coop.rack >= 0 ? (
          <Hold k={coop.rack}>
            <Key>{interact}</Key> Segure para sobrecarregar o rack e deixar ele
            lento
          </Hold>
        ) : (
          me?.inside && (
            <Hold k={0}>
              {coop.verdict === "ride" || waiting < 1
                ? "Descendo…"
                : waiting === 1
                  ? "Falta 1 pessoa entrar"
                  : `Faltam ${waiting} pessoas entrar`}
            </Hold>
          )
        ))
      )}
      {coop.life === "up" && !busy && !ui.act && coop.hush === 0 && (
        <p className="call-hint">
          <Key>{keyName(callKey())}</Key> Chamar a turma
        </p>
      )}
      {coop.cut && (
        <p className="cut" role="status">
          A ligação com a sala caiu. Voltando…
        </p>
      )}
      {!coop.touched && !ui.locked && !busy && !coop.aside && (
        <p className="click-in">Clique para jogar</p>
      )}
    </div>
  );
}
function Hold({ k, children }: { k: number; children: React.ReactNode }) {
  return (
    <div className="prompt">
      <p>{children}</p>
      {k > 0 && <i className="hold" style={{ "--hold": k } as CSSProperties} />}
    </div>
  );
}

/** O menu que abre com o mundo ainda andando: em grupo não existe pausa. */
export function Aside({
  coop,
  game,
  config,
  setConfig,
  pauseKey,
}: {
  coop: CoopView;
  game: GameScene;
  config: "general" | "video" | null;
  setConfig: (page: "general" | "video" | null) => void;
  pauseKey: string;
}) {
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!config) primary.current?.focus({ preventScroll: true });
  }, [config]);
  return (
    <section
      className="crew-aside"
      aria-labelledby="aside-title"
      onKeyDown={menuArrows}
    >
      <h1 id="aside-title">O jogo não para</h1>
      <p>Seus amigos continuam lá, e ele também.</p>
      <div className="choices">
        <button ref={primary} onClick={game.crewResume}>
          Voltar ao jogo <Key>{pauseKey}</Key>
        </button>
        <button onClick={() => setConfig("general")}>Ajustes</button>
        {coop.host && (
          <button onClick={room.regroup}>Levar todos de volta para a sala</button>
        )}
        <button onClick={() => game.menu()}>Sair da sala</button>
      </div>
      {config && <Settings initial={config} close={() => setConfig(null)} />}
    </section>
  );
}

/** Cada pessoa com a foto do crachá e uma linha sobre ela. */
function Lineup({
  coop,
  line,
}: {
  coop: CoopView;
  line: (m: MateView) => string;
}) {
  return (
    <ul className="lineup">
      {coop.mates.map((m) => (
        <li key={m.id} style={tint(m.face)} data-away={m.away}>
          <span className="photo">
            <img src={portrait(crew[m.face].id)} alt="" draggable={false} />
          </span>
          <b>{m.nick}</b>
          <span>{line(m)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Entre um andar e outro, e o fim da descida. */
export function Interlude({ coop }: { coop: CoopView }) {
  const { how, floor } = coop,
    best = awards(room.seats.map(({ id, stats }) => ({ id, stats }))),
    boss = coop.mates.find((m) => !m.away),
    primary = useRef<HTMLButtonElement>(null);
  useEffect(() => primary.current?.focus({ preventScroll: true }), [how]);
  if (!running(how))
    return (
      <section className="crew-screen won" onKeyDown={menuArrows}>
        <h1>Vocês saíram</h1>
        <p>Sete andares, e a porta da rua abriu.</p>
        <Lineup coop={coop} line={(m) => best.get(m.id) ?? ""} />
        <div className="choices">
          {coop.host ? (
            <button ref={primary} onClick={room.regroup}>
              Descer de novo
            </button>
          ) : (
            <p role="status">Esperando {boss?.nick ?? "a turma"}…</p>
          )}
          <button onClick={room.leave}>Sair da sala</button>
        </div>
      </section>
    );
  return (
    <section className="crew-screen" aria-busy="true">
      <h1>
        {how === "again" ? `Andar ${floor + 1}, de novo` : `Andar ${floor + 1}`}
        <span>{sectors[floor]}</span>
      </h1>
      <p>
        <b>O {levels[floor].name} está aqui.</b> {tips[floor]}
      </p>
      <Lineup
        coop={coop}
        line={(m) =>
          m.away
            ? "saiu da tela"
            : how === "next"
              ? (best.get(m.id) ?? "")
              : crew[m.face].gift
        }
      />
    </section>
  );
}
