import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { ImageOff } from "lucide-react";
import { Key, Tape, speakerName } from "./Marks";
import Settings from "./Settings";
import { menuArrows } from "./menuKeyboard";
import { levels, sectors } from "./game/maze";
import { parent, saved, straightIn, torches, type Page } from "./menuPages";
import { archivedCount, memories, unlocked } from "./game/memories";
import type { HUD } from "./game/hud";

const creator = "Luís Otávio";

/** O nome do jogo: as duas barras são riscos feitos à unha. */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="Último Pulso">
      <span aria-hidden="true">Último</span>
      <svg viewBox="0 0 60 100" aria-hidden="true">
        <path d="M2 97 C9 71 17 42 29 3 L34 1 C27 36 18 68 8 99Z" />
        <path d="M25 99 C32 70 42 38 54 2 L58 4 C50 39 41 70 30 98Z" />
      </svg>
      <span aria-hidden="true">Pulso</span>
    </span>
  );
}

/** O indicador do elevador: aceso onde a Kai parou, riscado onde já passou. */
function LiftPanel({ floor }: { floor: number }) {
  return (
    <ol className="lift-panel" aria-label="Andares do elevador">
      {sectors.map((name, i) => {
        const state = i < floor ? "past" : i === floor ? "here" : "ahead";
        return (
          <li
            key={name}
            data-state={state}
            aria-current={state === "here" ? "step" : undefined}
          >
            <b>{i + 1}</b>
            <span>{state === "ahead" ? "" : name}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function MainMenu({
  ui,
  resume,
  restart,
  archive = 0,
  session,
  stage,
}: {
  ui: HUD;
  resume: () => void;
  restart: () => void;
  archive?: number;
  session: number;
  /** Pede à cena quantas lanternas acender e se a câmera chega perto. */
  stage: (torches: number, close: boolean) => void;
}) {
  const [page, setPage] = useState<Page>("home");
  const [pointed, point] = useState<Page | null>(null);
  const [selected, select] = useState<number | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const body = useRef<HTMLDivElement>(null);
  const returnTo = useRef("");
  const returnMemory = useRef<number | null>(null);
  const level = levels[ui.floor];
  const recovered = archivedCount(archive);
  const game = saved(ui, session);
  const lit = torches(page, pointed),
    near = parent[page] === "solo" || page === "solo";
  useEffect(() => stage(lit, near), [stage, lit, near]);
  const entry = selected === null ? null : memories[selected];
  useLayoutEffect(() => {
    if (page === "controls") return;
    const area = body.current;
    // Na volta, o foco fica na opção de onde se veio.
    const target =
      area?.querySelector<HTMLButtonElement>(
        page === "archive" && !entry
          ? '[data-memory="' + (returnMemory.current ?? 0) + '"]'
          : '[data-page="' + returnTo.current + '"]',
      ) ?? area?.querySelector<HTMLButtonElement>("button:enabled");
    target?.focus({ preventScroll: true });
  }, [page, entry, ui.canContinue]);

  function go(next: Page) {
    returnTo.current = page;
    returnMemory.current = null;
    setPage(next);
  }
  function back() {
    if (entry) select(null);
    else go(parent[page]);
  }
  useEffect(() => {
    if (page === "home" || page === "controls") return;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat) return;
      event.preventDefault();
      back();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });
  function markBroken(id: string) {
    setBroken((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }
  /** Na entrada o mouse leva a seleção junto, e as lanternas vão atrás dela. */
  function link(next: Page) {
    return {
      "data-page": next,
      onFocus: () => point(next),
      onPointerEnter: (event: PointerEvent<HTMLButtonElement>) =>
        event.currentTarget.focus({ preventScroll: true }),
      onClick: () => go(next),
    };
  }

  return (
    <section
      className={"home-screen page-" + page}
      aria-label="Menu principal"
      onKeyDown={menuArrows}
    >
      <div ref={body} className="menu-body">
        {(page === "home" || page === "controls") && (
          <>
            <h1>
              <Logo />
            </h1>
            <nav className="choices" aria-label="Menu">
              <button
                {...link("solo")}
                onClick={() =>
                  straightIn(ui.canContinue, recovered) ? restart() : go("solo")
                }
              >
                Singleplayer
                {ui.canContinue && (
                  <small>
                    andar {ui.floor + 1}, {sectors[ui.floor]}
                  </small>
                )}
              </button>
              <button {...link("crew")}>
                Multiplayer
                <small>em construção</small>
              </button>
              <div className="aside">
                <button {...link("controls")}>Ajustes</button>
                <button {...link("credits")}>Créditos</button>
                {import.meta.env.DEV && (
                  <button onClick={() => location.assign("/?cenas")}>
                    Cenas
                  </button>
                )}
              </div>
            </nav>
            <Tape className="specimen">{level.name}</Tape>
          </>
        )}
        {page === "controls" && <Settings inMenu close={back} />}
        {page === "solo" && (
          <div className="solo">
            <LiftPanel floor={ui.floor} />
            <div className="menu-page">
              <h1>
                {game.title}
                <span>{game.sector}</span>
              </h1>
              <p>{game.text}</p>
              <div className="choices">
                <button onClick={ui.canContinue ? resume : restart}>
                  {game.play}
                </button>
                {ui.canContinue && (
                  <button data-page="confirm" onClick={() => go("confirm")}>
                    Novo jogo
                  </button>
                )}
                {recovered > 0 && (
                  <button data-page="archive" onClick={() => go("archive")}>
                    Memórias
                    <small>
                      {recovered} de {memories.length}
                    </small>
                  </button>
                )}
                <button onClick={back}>
                  Voltar <Key>Esc</Key>
                </button>
              </div>
            </div>
          </div>
        )}
        {page === "crew" && (
          <div className="menu-page">
            <h1>Multiplayer</h1>
            <p>
              Vocês descem juntos e fogem juntos. Este modo ainda está sendo
              construído e não dá para jogar por enquanto.
            </p>
            <div className="choices">
              <button onClick={back}>
                Voltar <Key>Esc</Key>
              </button>
            </div>
          </div>
        )}
        {page === "credits" && (
          <div className="menu-page">
            <h1>{creator}</h1>
            <p>Criou e dirigiu Último Pulso.</p>
            <div className="choices">
              <button onClick={back}>
                Voltar <Key>Esc</Key>
              </button>
            </div>
          </div>
        )}
        {page === "confirm" && (
          <div className="menu-page">
            <h1>Começar do zero?</h1>
            <p>
              Você volta para o andar 1 e perde o progresso e as escolhas deste
              jogo. As memórias que já achou continuam guardadas.
            </p>
            <div className="choices">
              <button onClick={back}>Manter meu jogo</button>
              <button className="danger" onClick={restart}>
                Apagar e começar
              </button>
            </div>
          </div>
        )}
        {page === "archive" && (
          <div className="menu-page archive">
            <h1>{entry ? entry.title : "Memórias"}</h1>
            {!entry && (
              <p>
                {recovered === memories.length
                  ? "Você achou todas."
                  : recovered
                    ? `Você achou ${recovered} de ${memories.length}. Cada andar esconde uma gravação.`
                    : "Cada andar esconde uma gravação. As que você salvar ficam aqui."}
              </p>
            )}
            {entry ? (
              <article className="memory-detail">
                <div className="memory-art">
                  {broken[entry.id] ? (
                    <span>
                      <ImageOff /> Imagem indisponível
                    </span>
                  ) : (
                    <img
                      src={entry.imagePath}
                      alt={entry.title}
                      onError={() => markBroken(entry.id)}
                    />
                  )}
                </div>
                <div>
                  <p className="who">
                    {speakerName(entry.speaker)}, andar {Number(entry.id)}
                  </p>
                  <p>{entry.text}</p>
                </div>
              </article>
            ) : (
              <div className="memory-slots">
                {memories.map((m, i) => {
                  const open = unlocked(m, archive);
                  return (
                    <button
                      key={m.id}
                      data-memory={i}
                      className="memory-slot"
                      aria-disabled={!open}
                      onClick={() => {
                        if (open) {
                          returnMemory.current = i;
                          select(i);
                        }
                      }}
                    >
                      <span className="memory-art">
                        {open && !broken[m.id] ? (
                          <img
                            src={m.imagePath}
                            alt=""
                            onError={() => markBroken(m.id)}
                          />
                        ) : (
                          open && <ImageOff />
                        )}
                      </span>
                      <span className="memory-caption">
                        {open ? m.title : `Andar ${Number(m.id)}, não achada`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="choices">
              <button onClick={back}>
                {entry ? "Ver todas" : "Voltar"} <Key>Esc</Key>
              </button>
            </div>
          </div>
        )}
      </div>
      {page === "home" && (
        <footer>
          <span>Um jogo de {creator}</span>
          <span>
            <Key>↑</Key> <Key>↓</Key> Escolher <Key>Enter</Key> Abrir
          </span>
        </footer>
      )}
    </section>
  );
}
