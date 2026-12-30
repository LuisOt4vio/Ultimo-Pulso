import { LobbyStage } from "./LobbyStage";
import "./stage.css";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { Key } from "./Marks";
import { invited, room, useRoom } from "./room";
import { crew, portrait, tips } from "./game/crew";
import { levels, sectors } from "./game/maze";
import { CODE, cleanCode, inviteTo } from "./net/party";
import { NICK, SEATS } from "./net/packet";
import type { RoomView, Trouble } from "./net/session";

const troubles: Record<Exclude<Trouble, "">, string> = {
  offline:
    "Não deu para ligar as salas agora. Veja sua internet e tente de novo.",
  closed:
    "O Claude só liga às salas quem foi convidado para esta página. Pelo link público dá para jogar sozinho. Peça um convite no seu e-mail e entre na sua conta do Claude.",
  empty: "Não achei ninguém nessa sala. Confira as quatro letras.",
  full: "Essa sala já tem quatro pessoas.",
  lost: "A ligação com a sala caiu.",
};
const tint = (face: number) => ({ "--who": crew[face].color }) as CSSProperties;

/** O botão de convite do próprio Claude, que o mostra quando dá para convidar. */
const Invite = () => (
  <claude-share hidden>
    <button type="button">Convidar</button>
  </claude-share>
);

function Nick() {
  const [nick, setNick] = useState(room.nick);
  return (
    <label className="field">
      <span>Seu nome</span>
      <input
        value={nick}
        maxLength={NICK}
        placeholder="Como te chamam?"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          room.rename(e.target.value);
          setNick(room.nick);
        }}
      />
    </label>
  );
}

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

/** Antes da sala: dizer o nome, criar uma ou entrar em outra. */
function Door({ view, back }: { view: RoomView; back: () => void }) {
  const [code, setCode] = useState(invited);
  const joining = view.phase === "joining",
    late = useLate(joining);
  useEffect(() => {
    void room.browse(true);
    return () => void room.browse(false);
  }, []);
  function enter(event: FormEvent) {
    event.preventDefault();
    if (code.length === CODE) void room.join(code);
  }
  return (
    <div className="menu-page door">
      <h1>Multiplayer</h1>
      <p>
        Até quatro pessoas no mesmo prédio. Quem cai pode ser levantado, e o
        elevador só desce com todo mundo dentro.
      </p>
      <Nick />
      {joining ? (
        <p role="status">
          Procurando a sala <b>{view.code}</b>…
          {late &&
            " Quando ninguém joga há um tempo, o servidor leva até um minuto para acordar."}
        </p>
      ) : (
        view.trouble && (
          <p className="trouble" role="alert">
            {troubles[view.trouble]}
          </p>
        )
      )}
      <div className="choices">
        {!joining && invited && (
          <button onClick={() => void room.join(invited)}>
            Entrar na sala {invited}
          </button>
        )}
        {!joining && (
          <button onClick={() => void room.host()}>Criar sala</button>
        )}
        {!joining &&
          view.open.map((r) => (
            <button
              key={r.code}
              disabled={r.players >= SEATS}
              onClick={() => void room.join(r.code)}
            >
              Sala de {r.nick}
              <small>
                {r.players} de {SEATS}
                {r.playing && ", já desceram"}
              </small>
            </button>
          ))}
      </div>
      {!joining && (
        <form className="code-entry" onSubmit={enter}>
          <label className="field">
            <span>Código da sala</span>
            <input
              value={code}
              placeholder="ABCD"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              onChange={(e) => setCode(cleanCode(e.target.value))}
            />
          </label>
          <div className="choices">
            <button disabled={code.length !== CODE}>Entrar</button>
          </div>
        </form>
      )}
      <div className="choices">
        <button onClick={joining ? room.leave : back}>
          {joining ? "Cancelar" : "Voltar"} <Key>Esc</Key>
        </button>
      </div>
    </div>
  );
}

/** Copia um texto e diz, por um instante, que copiou. */
function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Sem permissão para copiar: as letras estão grandes na tela.
    }
  }
  return { copied, copy: () => void copy() };
}
function RoomCode({ code }: { code: string }) {
  const { copied, copy } = useCopy(code);
  return (
    <button className="room-code" onClick={copy}>
      <span>{copied ? "Copiado" : "Código da sala"}</span>
      <b aria-label={[...code].join(" ")}>{code}</b>
    </button>
  );
}
/** No site, o convite é o próprio endereço, já com a sala. */
function CopyInvite({ code }: { code: string }) {
  const { copied, copy } = useCopy(inviteTo(code, location.href));
  return (
    <button className="crew-invite" onClick={copy}>
      {copied ? "Convite copiado" : "Copiar convite"}
    </button>
  );
}

/** Dentro da sala: o quadro de crachás, a turma e o andar. */
function Board({ view }: { view: RoomView }) {
  const me = view.seats.find((s) => s.me),
    boss = view.seats.find((s) => s.host),
    mine = crew[me?.face ?? 0],
    playing = view.waiting;
  return (
    <div className="lobby">
      <header>
        <RoomCode code={view.code} />
        <p>
          {view.seats.length === 1
            ? (view.kind === "web"
                ? "Mande o convite para os amigos: quem abre o link já chega nesta sala."
                : "Passe as quatro letras para os amigos.") +
              " Se quiser, desça sem esperar ninguém."
            : `${view.seats.length} de ${SEATS} na sala.`}
          {view.kind === "claude" &&
            view.seats.length === 1 &&
            " Só entra quem foi convidado pelo e-mail; o link público não basta."}
          {view.kind === "tabs" &&
            " Fora do Claude, a sala junta só as abas deste navegador."}
        </p>
        {view.kind === "web" ? <CopyInvite code={view.code} /> : <Invite />}
      </header>

      <div className="crew-stage">
          <LobbyStage faces={Array.from({ length: SEATS }, (_, i) => view.seats[i]?.face ?? -1)} />
          <ul className="roster" aria-label="Quem está na sala">
          {Array.from({ length: SEATS }, (_, i) => {
            const s = view.seats[i];
            return s ? (
              <li key={s.id} style={tint(s.face)} data-away={s.away}>
                <b>{s.host && <span aria-label="Anfitrião">♛ </span>}{s.nick}</b>
                <span>
                  {s.away
                    ? "saiu da tela"
                    : s.playing
                      ? "no andar"
                      : s.host
                        ? "anfitrião"
                        : "na sala"}
                </span>
              </li>
            ) : (
              <li key={i} className="empty">
                <span>lugar vazio</span>
              </li>
            );
          })}
        </ul>
        </div>
        <ul className="rack" aria-label="Escolha quem você vai ser">
        {crew.map((c, face) => {
          const owner = view.seats.find((s) => s.face === face);
          return (
            <li key={c.id} style={tint(face)}>
              <button
                className="badge-card"
                aria-pressed={!!owner?.me}
                aria-disabled={!!owner && !owner.me}
                data-taken={!!owner && !owner.me}
                onClick={() => room.choose(face)}
              >
                <span className="photo">
                  <img src={portrait(c.id)} alt="" draggable={false} />
                </span>
                <strong>{c.name}</strong>
                <small>{c.job}</small>
                {owner && (
                  <span className="owner">{owner.me ? "Você" : owner.nick}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="gift" style={tint(me?.face ?? 0)}>
        <b>{mine.name}</b> {mine.gift}
      </p>

      <div className="lobby-foot">
        
        <div className="descent">
          <p>
            Começar no andar {view.floor + 1}, {sectors[view.floor]}. O{" "}
            {levels[view.floor].name} está lá.
          </p>
          <div className="floors" role="group" aria-label="Andar de partida">
            {sectors.map((name, i) => (
              <button
                key={name}
                aria-label={`Andar ${i + 1}, ${name}`}
                aria-pressed={i === view.floor}
                disabled={!view.host || playing}
                onClick={() => room.pickFloor(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="tip">{tips[view.floor]}</p>
        </div>
        <div className="choices">
          {playing ? (
            <button onClick={room.board}>Entrar na partida</button>
          ) : view.host ? (
            <button onClick={room.start}>Descer</button>
          ) : (
            <p role="status">Esperando {boss?.nick ?? "alguém"} começar…</p>
          )}
          <button onClick={room.leave}>
            Sair da sala <Key>Esc</Key>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Lobby({ back }: { back: () => void }) {
  const view = useRoom(),
    inside = view.phase === "in",
    area = useRef<HTMLDivElement>(null);
  // Trocou de tela: o foco vai para a escolha principal dela.
  useEffect(() => {
    area.current
      ?.querySelector<HTMLElement>(
        inside
          ? '.badge-card[aria-pressed="true"]'
          : room.nick
            ? ".choices button:enabled"
            : "input",
      )
      ?.focus({ preventScroll: true });
  }, [inside]);
  return (
    <div ref={area} className="crew-page">
      {inside ? <Board view={view} /> : <Door view={view} back={back} />}
    </div>
  );
}
