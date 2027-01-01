import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { LobbyStage, type StageSeat } from "./LobbyStage";
import { Key } from "./Marks";
import { menuArrows } from "./menuKeyboard";
import { invited, room, useRoom } from "./room";
import { crew, portrait, tips } from "./game/crew";
import { levels, sectors } from "./game/maze";
import { served } from "./game/served";
import { CODE, cleanCode, invitedTo, inviteTo } from "./net/party";
import { emotes, NICK, SEATS, type Emote } from "./net/packet";
import { EMOTE_GAP, type RoomView, type Trouble } from "./net/session";
import "./lobby.css";

const troubles: Record<Exclude<Trouble, "">, string> = {
  offline:
    "Não deu para ligar as salas agora. Veja sua internet e tente de novo.",
  closed:
    "O Claude só liga às salas quem foi convidado para esta página. Pelo link público dá para jogar sozinho. Peça um convite no seu e-mail e entre na sua conta do Claude.",
  empty: "Não achei ninguém nessa sala. Confira as quatro letras.",
  full: "Essa sala já tem quatro pessoas.",
  lost: "A ligação com a sala caiu.",
};
const gestures: Record<Emote, string> = {
  acenar: "Acenar",
  dancar: "Dançar",
  comemorar: "Comemorar",
  rir: "Rir",
  palmas: "Palmas",
  ombros: "Sei lá",
};
const tint = (face: number) => ({ "--who": crew[face].color }) as CSSProperties;
const picture = (floor: number) => served(`andares/${floor + 1}.webp`);

/** Verdadeiro quando a espera já passou do normal. */
function useLate(waiting: boolean) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLate(true), 4000);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [waiting]);
  return late;
}
/**
 * Teclas da sala. Vem antes do menu, que com Esc sairia da tela inteira:
 * `act` devolve verdadeiro quando a tecla já serviu para alguma coisa aqui.
 */
function useKeys(act: (event: KeyboardEvent) => boolean) {
  const latest = useRef(act);
  useEffect(() => {
    latest.current = act;
  });
  useEffect(() => {
    function down(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (!latest.current(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, []);
}

type Step = "name" | "choose" | "join";

/** O nome, escrito à caneta num crachá de visitante do prédio. */
function NameStep({ done, back }: { done: () => void; back: () => void }) {
  const [nick, setNick] = useState(room.nick);
  function go(event: FormEvent) {
    event.preventDefault();
    if (nick.trim()) done();
  }
  return (
    <form className="door" onSubmit={go}>
      <h1 id="name-title">Como te chamam?</h1>
      <div className="visitor">
        <span className="visitor-top" aria-hidden="true">
          <b>AETHER</b>
          <span>Visitante</span>
        </span>
        <span className="visitor-body">
          <span className="visitor-photo">
            <img src={portrait(crew[room.face].id)} alt="" draggable={false} />
          </span>
          <label>
            <span>Nome</span>
            <input
              aria-labelledby="name-title"
              value={nick}
              maxLength={NICK}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              onChange={(e) => {
                room.rename(e.target.value);
                setNick(room.nick);
              }}
            />
          </label>
          <small>É o nome que seus amigos vão ver.</small>
        </span>
      </div>
      <div className="door-foot">
        <button className="go" disabled={!nick.trim()}>
          Continuar
        </button>
        <button type="button" className="plain" onClick={back}>
          Voltar <Key>Esc</Key>
        </button>
      </div>
    </form>
  );
}

/** Uma porta do prédio: a escolha inteira é o botão. */
function Plate({
  title,
  children,
  onClick,
  main,
}: {
  title: string;
  children: ReactNode;
  onClick: () => void;
  main?: boolean;
}) {
  return (
    <button className="plate" data-main={main} onClick={onClick}>
      <b>{title}</b>
      <span>{children}</span>
    </button>
  );
}

/** As quatro letras: um campo só, desenhado como quatro casas. */
function CodeField({
  code,
  change,
  wrong,
}: {
  code: string;
  change: (code: string) => void;
  wrong: boolean;
}) {
  return (
    <label className="code-field" data-wrong={wrong}>
      <span className="sr-only">Código da sala</span>
      <input
        value={code}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        aria-invalid={wrong || undefined}
        onChange={(e) => change(cleanCode(e.target.value))}
        onPaste={(e) => {
          // Colaram o convite inteiro: o código está dentro do endereço.
          const link = /\?\S+/.exec(e.clipboardData.getData("text")),
            inside = link && invitedTo(link[0]);
          if (!inside) return;
          e.preventDefault();
          change(inside);
        }}
      />
      {Array.from({ length: CODE }, (_, i) => (
        <b key={i} aria-hidden="true" data-next={i === Math.min(code.length, CODE - 1)}>
          {code[i] ?? ""}
        </b>
      ))}
    </label>
  );
}

/** Antes da sala: o nome, depois criar uma ou entrar em outra. */
function Door({
  view,
  step,
  go,
  back,
}: {
  view: RoomView;
  step: Step;
  go: (step: Step) => void;
  back: () => void;
}) {
  const [code, setCode] = useState(""),
    [making, setMaking] = useState(false),
    joining = view.phase === "joining",
    late = useLate(joining),
    // Quem só caiu pode voltar para a mesma sala.
    again = view.trouble === "lost" ? view.code : "";
  useEffect(() => {
    void room.browse(true);
    return () => void room.browse(false);
  }, []);
  const host = () => {
    setMaking(true);
    void room.host();
  };
  const join = (to: string) => {
    setMaking(false);
    void room.join(to);
  };
  if (step === "name")
    return <NameStep done={() => go("choose")} back={back} />;
  const trouble = !joining && view.trouble && (
    <p className="trouble" role="alert">
      {troubles[view.trouble]}
    </p>
  );
  if (joining)
    return (
      <div className="door" key="wait">
        <h1>{making ? "Abrindo a sala…" : `Procurando a sala ${view.code}…`}</h1>
        <p role="status">
          {late
            ? "Quando ninguém joga há um tempo, o servidor leva até um minuto para acordar. Pode esperar."
            : "Só um instante."}
        </p>
        <div className="door-foot">
          <button className="plain" onClick={room.leave}>
            Cancelar <Key>Esc</Key>
          </button>
        </div>
      </div>
    );
  if (step === "join")
    return (
      <form
        className="door"
        key="join"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === CODE) join(code);
        }}
      >
        <h1>Qual é o código?</h1>
        <p>São quatro letras. Quem criou a sala vê o código no canto da tela.</p>
        <CodeField
          code={code}
          wrong={view.trouble === "empty" && code === view.code}
          change={(next) => {
            setCode(next);
            if (next.length === CODE && next !== code) join(next);
          }}
        />
        {trouble}
        {view.open.length > 0 && (
          <div className="open-rooms">
            <h2>Ou entre em uma sala aberta</h2>
            <ul>
              {view.open.map((r) => (
                <li key={r.code}>
                  <button
                    type="button"
                    disabled={r.players >= SEATS}
                    onClick={() => join(r.code)}
                  >
                    <b>Sala de {r.nick}</b>
                    <span>
                      {r.players >= SEATS
                        ? "cheia"
                        : `${r.players} de ${SEATS}${r.playing ? ", já desceram" : ""}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="door-foot">
          <button className="go" disabled={code.length !== CODE}>
            Entrar
          </button>
          <button type="button" className="plain" onClick={() => go("choose")}>
            Voltar <Key>Esc</Key>
          </button>
        </div>
      </form>
    );
  const open = view.open.length;
  return (
    <div className="door" key="choose">
      <h1>Multiplayer</h1>
      <p className="called">
        Você é <b>{room.nick}</b>
        <button className="plain" onClick={() => go("name")}>
          Trocar nome
        </button>
      </p>
      {trouble}
      <div className="plates">
        {(again || invited) && (
          <Plate
            main
            title={
              again ? `Voltar para a sala ${again}` : `Entrar na sala ${invited}`
            }
            onClick={() => join(again || invited)}
          >
            {again ? "Seus amigos podem estar lá ainda." : "Chamaram você para esta."}
          </Plate>
        )}
        <Plate title="Criar sala" onClick={host}>
          Você recebe um código e chama até três amigos.
        </Plate>
        <Plate title="Entrar em uma sala" onClick={() => go("join")}>
          {open
            ? `Com o código de um amigo. Há ${open === 1 ? "uma sala aberta" : `${open} salas abertas`} agora.`
            : "Com o código de quatro letras de um amigo."}
        </Plate>
      </div>
      <div className="door-foot">
        <button className="plain" onClick={back}>
          Voltar <Key>Esc</Key>
        </button>
      </div>
    </div>
  );
}

/** Copia um texto e diz, por um instante, se deu certo. */
function useCopy(text: string) {
  const [state, setState] = useState<"" | "done" | "fail">(""),
    timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    let next: typeof state = "done";
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      next = "fail";
    }
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(""), 2600);
  }
  return { state, copy: () => void copy() };
}

/** O corte do prédio: sete andares empilhados e o poço do elevador ao lado. */
function Building({
  view,
  boss,
  close,
}: {
  view: RoomView;
  boss: string;
  close: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null),
    free = view.host && !view.waiting;
  useEffect(() => {
    const dialog = box.current!,
      from = document.activeElement as HTMLElement | null;
    dialog.showModal();
    // Quem não escolhe não tem andar para apertar: o foco vai para "Pronto".
    (
      dialog.querySelector<HTMLElement>(
        '[aria-pressed="true"][aria-disabled="false"]',
      ) ?? dialog.querySelector<HTMLElement>(".go")
    )?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      from?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={box}
      className="building"
      aria-labelledby="building-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        menuArrows(e);
        e.stopPropagation();
      }}
    >
      <header>
        <h2 id="building-title">Em que andar vocês começam?</h2>
        <p>
          {free
            ? "Depois dele, vocês descem um por um até o 7."
            : view.waiting
              ? "A partida já começou neste andar."
              : `Quem escolhe é ${boss}.`}
        </p>
        <button className="go" onClick={close}>
          Pronto
        </button>
      </header>
      <ol>
        {sectors.map((name, i) => {
          const on = i === view.floor;
          return (
            <li key={name} data-on={on}>
              <button
                aria-label={`Andar ${i + 1}, ${name}. ${levels[i].name}: ${tips[i]}`}
                aria-pressed={on}
                aria-disabled={!free}
                onClick={() => {
                  if (!free) return;
                  // O segundo toque no mesmo andar confirma.
                  if (on) close();
                  else room.pickFloor(i);
                }}
              >
                <span className="shaft" aria-hidden="true">
                  <b>{i + 1}</b>
                </span>
                <span
                  className="slab"
                  aria-hidden="true"
                  style={{ backgroundImage: `url("${picture(i)}")` }}
                >
                  <b>{name}</b>
                  <span className="dweller">
                    <strong>{levels[i].name}</strong>
                    <span>{tips[i]}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </dialog>
  );
}

/** Dentro da sala: a turma no palco e, nas bordas, o que dá para fazer. */
function Board({
  view,
  invite,
  copied,
  floors,
  setFloors,
}: {
  view: RoomView;
  invite: () => void;
  copied: "" | "done" | "fail";
  floors: boolean;
  setFloors: (open: boolean) => void;
}) {
  const me = view.seats.find((s) => s.me),
    boss = view.seats.find((s) => s.host)?.nick ?? "alguém",
    alone = view.seats.length === 1,
    [pointed, point] = useState<number | null>(null),
    [doing, setDoing] = useState<Emote | null>(null),
    shown = pointed ?? me?.face ?? 0,
    owner = view.seats.find((s) => s.face === shown && !s.me),
    timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function perform(kind: Emote) {
    if (!room.emote(kind)) return;
    setDoing(kind);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDoing(null), EMOTE_GAP * 1000);
  }
  useKeys((event) => {
    if (floors) {
      if (event.key !== "Escape") return false;
      setFloors(false);
      return true;
    }
    const at = /^(?:Digit|Numpad)([1-6])$/.exec(event.code);
    if (!at || event.shiftKey) return false;
    perform(emotes[+at[1] - 1]);
    return true;
  });
  const hint =
    copied === "done"
      ? view.kind === "web"
        ? "Convite copiado. Cole na conversa com seus amigos."
        : "Código copiado."
      : copied === "fail"
        ? `Não deu para copiar. Passe as letras: ${[...view.code].join(" ")}.`
        : !alone
          ? `${view.seats.length} de ${SEATS} na sala.`
          : (view.kind === "web"
              ? "Quem abre o convite já chega nesta sala."
              : view.kind === "claude"
                ? "Passe as quatro letras. Só entra quem foi convidado pelo e-mail; o link público não basta."
                : "Aqui a sala junta só as abas deste navegador.");
  return (
    <div className="lobby">
      <h1 className="sr-only">Sala {view.code}</h1>

      <header>
        <button className="room-code" onClick={invite} title="Copiar">
          <span>Sala</span>
          <b aria-label={[...view.code].join(" ")}>{view.code}</b>
        </button>
        <div>
          {view.kind === "claude" ? (
            // O botão de convite do próprio Claude, que o mostra quando dá.
            <claude-share hidden>
              <button type="button" className="invite">
                Convidar
              </button>
            </claude-share>
          ) : (
            <button className="invite" onClick={invite}>
              {view.kind === "web" ? "Copiar convite" : "Copiar código"}
            </button>
          )}
          <p role="status">{hint}</p>
        </div>
      </header>
      <button className="plain leave" onClick={room.leave}>
        Sair da sala <Key>Esc</Key>
      </button>

      <footer>
        <section className="who" aria-label="Quem você é">
          <p style={tint(shown)}>
            <b>{crew[shown].name}</b> <span>{crew[shown].job}</span>
            <small>{owner ? `${owner.nick} já pegou.` : crew[shown].gift}</small>
          </p>
          <ul className="rack" onPointerLeave={() => point(null)}>
            {crew.map((c, face) => {
              const taken = view.seats.find((s) => s.face === face && !s.me);
              return (
                <li key={c.id} style={tint(face)}>
                  <button
                    className="badge-card"
                    aria-label={`${c.name}, ${c.job}. ${taken ? `${taken.nick} já pegou.` : c.gift}`}
                    aria-pressed={me?.face === face}
                    aria-disabled={!!taken}
                    data-taken={!!taken}
                    onClick={() => room.choose(face)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && point(face)}
                    onFocus={() => point(face)}
                    onBlur={() => point(null)}
                  >
                    <span className="photo">
                      <img src={portrait(c.id)} alt="" draggable={false} />
                    </span>
                    <strong>{taken ? taken.nick : c.name}</strong>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="emotes" role="group" aria-label="Gestos" data-busy={!!doing}>
          {emotes.map((kind, i) => (
            <button
              key={kind}
              aria-keyshortcuts={String(i + 1)}
              data-on={doing === kind}
              onClick={() => perform(kind)}
            >
              <Key>{i + 1}</Key> {gestures[kind]}
            </button>
          ))}
        </div>

        <div className="descent">
          <button
            className="floor-card"
            aria-haspopup="dialog"
            aria-label={`Começar no andar ${view.floor + 1}, ${sectors[view.floor]}. ${view.host && !view.waiting ? "Trocar" : "Ver"}`}
            onClick={() => setFloors(true)}
          >
            {/* A troca de andar refaz o quadro, e ele desce como o elevador. */}
            <span
              key={view.floor}
              className="floor-view"
              style={{ backgroundImage: `url("${picture(view.floor)}")` }}
            />
            <b>{view.floor + 1}</b>
            <span>
              <strong>{sectors[view.floor]}</strong>
              <small>
                {view.host && !view.waiting ? "Trocar andar" : "Ver andares"}
              </small>
            </span>
          </button>
          <p className="sr-only" role="status">
            {!view.host &&
              `${boss} escolheu o andar ${view.floor + 1}, ${sectors[view.floor]}.`}
          </p>
          {view.waiting ? (
            <button className="go" onClick={room.board}>
              Entrar na partida
            </button>
          ) : view.host ? (
            <button className="go" onClick={room.start}>
              Descer
            </button>
          ) : (
            <p className="hold-on" role="status">
              Esperando <span>{boss}</span> começar…
            </p>
          )}
        </div>
      </footer>
      {floors && (
        <Building view={view} boss={boss} close={() => setFloors(false)} />
      )}
    </div>
  );
}

export default function Lobby({ back }: { back: () => void }) {
  const view = useRoom(),
    inside = view.phase === "in",
    area = useRef<HTMLDivElement>(null),
    [step, go] = useState<Step>(room.nick.trim() ? "choose" : "name"),
    [named, setNamed] = useState(!!room.nick.trim()),
    [floors, setFloors] = useState(false),
    { state: copied, copy } = useCopy(
      view.kind === "web" ? inviteTo(view.code, location.href) : view.code,
    );
  // Quem sai da sala volta para a escolha, não para o código que digitou.
  if (inside && step !== "choose") go("choose");
  if (!inside && floors) setFloors(false);
  useKeys((event) => {
    if (event.key !== "Escape" || view.phase !== "off" || step === "choose")
      return false;
    if (step === "name" && !named) return false;
    go("choose");
    return true;
  });
  // Trocar o nome volta para a escolha; quem nunca teve um volta ao menu.
  function move(next: Step) {
    if (next === "choose") setNamed(true);
    go(next);
  }
  // Trocou de tela: o foco vai para a escolha principal dela.
  useEffect(() => {
    const find = (what: string) =>
      area.current?.querySelector<HTMLElement>(what);
    (inside
      ? (find(".descent .go") ?? find(".floor-card"))
      : (find(".door input, .plate") ?? find(".door .plain"))
    )?.focus({ preventScroll: true });
  }, [inside, step, view.phase]);

  // O corpo de quem está aqui é sempre o mesmo lugar no palco: criar a sala ou
  // entrar nela não o refaz.
  const seats: (StageSeat | null)[] = inside
    ? Array.from({ length: SEATS }, (_, i) => {
        const s = view.seats[i];
        if (!s) return null;
        const { face, nick, me, host, away, emote } = s;
        return {
          id: me ? "eu" : s.id,
          face,
          nick,
          me,
          host,
          away,
          note: away ? "saiu da tela" : s.playing ? "no andar" : undefined,
          emote,
        };
      })
    : [
        {
          id: "eu",
          face: room.face,
          nick: room.nick,
          me: true,
          host: false,
          away: false,
        },
      ];
  function invite() {
    const share = area.current?.querySelector<HTMLElement>(
      "claude-share:not([hidden]) button",
    );
    if (share) share.click();
    else copy();
  }
  return (
    <div ref={area} className="crew-page" data-step={inside ? "in" : step}>
      <div className="crew-stage">
        <LobbyStage
          seats={seats}
          onInvite={invite}
          onEmote={(kind) => room.emote(kind)}
          quiet={!inside}
        />
      </div>
      {inside ? (
        <Board
          view={view}
          invite={invite}
          copied={copied}
          floors={floors}
          setFloors={setFloors}
        />
      ) : (
        <Door
          view={view}
          step={step}
          go={move}
          back={step === "name" && named ? () => go("choose") : back}
        />
      )}
    </div>
  );
}
