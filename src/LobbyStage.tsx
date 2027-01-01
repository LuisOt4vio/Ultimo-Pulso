import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./stage.css";
import { calmed } from "./calm";
import { crew, portrait } from "./game/crew";
import { EMOTES, type Emote } from "./game/lobbyAgenda";
import { LobbyScene } from "./game/lobbyScene";

export { EMOTES, type Emote };
export interface StageSeat {
  id: string;
  face: number;
  nick: string;
  me: boolean;
  host: boolean;
  away: boolean;
  note?: string;
  /** `n` muda a cada gesto pedido. */
  emote?: { kind: Emote; n: number };
}
/**
 * O saguão do elevador com a turma. Preenche o pai. Trocar de rosto, entrar e
 * sair mexe só naquela pessoa: o palco nunca é refeito.
 */
export function LobbyStage({
  seats,
  onInvite,
  onEmote,
  quiet = false,
}: {
  seats: (StageSeat | null)[];
  onInvite?: () => void;
  /** Clicaram na própria pessoa. Sem isto, o gesto toca só aqui. */
  onEmote?: (kind: Emote) => void;
  quiet?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    stage = useRef<LobbyScene | null>(null),
    tags = useRef(new Map<string, HTMLElement>()),
    latest = useRef(seats),
    beat = useRef(0),
    [state, setState] = useState<"wait" | "on" | "off">("wait"),
    [free, setFree] = useState<number[]>([]);
  useEffect(() => {
    let scene: LobbyScene;
    try {
      scene = new LobbyScene(host.current!, tags.current);
    } catch (error) {
      console.warn("Palco do lobby indisponível", error);
      const timer = setTimeout(() => setState("off"));
      return () => clearTimeout(timer);
    }
    stage.current = scene;
    scene.calm = calmed();
    scene.onReady = () => {
      setState("on");
      // Na escolha de personagem, os outros já ficam por perto.
      if (latest.current.length === 1) setTimeout(() => scene.preload(), 1500);
    };
    return () => {
      stage.current = null;
      scene.dispose();
    };
  }, []);
  useEffect(() => {
    latest.current = seats;
    const scene = stage.current;
    if (!scene) return;
    scene.calm = calmed();
    scene.seat(seats);
    const empty = scene.empty();
    setFree((old) => (old.join() === empty.join() ? old : empty));
  }, [seats]);

  /** Prende um elemento à pessoa (ou ao lugar) de mesmo nome na cena. */
  const tag = (key: string) => (el: HTMLElement | null) => {
    if (el) tags.current.set(key, el);
    return () => void tags.current.delete(key);
  };
  const people = seats.filter((s) => s !== null);
  return (
    <div className="palco" data-state={state} data-quiet={quiet} ref={host}>
      {state === "off" && (
        <div className="palco-plano" aria-hidden="true">
          {people.map((s) => (
            <img key={s.id} src={portrait(crew[s.face].id)} alt="" />
          ))}
        </div>
      )}
      <div className="palco-luz" aria-hidden="true" />
      {!quiet && (
        <div className="palco-marcas">
          {people
            .filter((s) => s.me)
            .map((s) => (
              <button
                key={s.id}
                type="button"
                className="palco-toque"
                aria-label="Fazer um gesto"
                ref={tag("toque-" + s.id)}
                onClick={() => {
                  const kind = EMOTES[beat.current++ % EMOTES.length];
                  if (onEmote) onEmote(kind);
                  else stage.current?.emote(s.id, kind);
                }}
              />
            ))}
          <ul aria-label="Quem está na sala">
            {people.map((s) => (
              <li
                key={s.id}
                className="palco-nome"
                data-me={s.me}
                data-away={s.away}
                style={{ "--who": crew[s.face].color } as CSSProperties}
                ref={tag(s.id)}
              >
                <span>
                  {(s.note || s.away) && <small>{s.note || "saiu da tela"}</small>}
                  <b>
                    {s.host && (
                      <svg viewBox="0 0 24 18" role="img" aria-label="Anfitrião">
                        <path d="M2 16.5h20M2.6 13 1 3.4l6.1 4.3L12 1l4.9 6.7L23 3.4 21.4 13z" />
                      </svg>
                    )}
                    <em>{s.nick}</em>
                  </b>
                </span>
              </li>
            ))}
          </ul>
          {onInvite &&
            free.map((i) => (
              <button
                key={i}
                type="button"
                className="palco-vazio"
                aria-label="Convidar alguém para este lugar"
                ref={tag("vazio-" + i)}
                onClick={onInvite}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
