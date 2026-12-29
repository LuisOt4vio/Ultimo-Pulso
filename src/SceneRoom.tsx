import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Breach } from "./Breach";
import Elevator from "./Elevator";
import Final from "./Final";
import Intro from "./Intro";
import { Key, Tape } from "./Marks";
import Recall from "./Recall";
import { clips, clock, groups, report, type Clip, type Note } from "./game/clips";
import type { GameScene } from "./game/GameScene";
import { initial, type HUD } from "./game/hud";
import type { Projector } from "./game/screening";
import { firstSession } from "./game/story";
import "./sceneRoom.css";

// A sala roda o jogo com partidas de mentira: nada do que acontece aqui pode
// chegar ao progresso de verdade, guardado neste mesmo navegador.
const slot = "np-scene-notes",
  write = Storage.prototype.setItem;
Storage.prototype.setItem = Storage.prototype.removeItem = () => {};

function readNotes(): Note[] {
  try {
    const list = JSON.parse(localStorage.getItem(slot) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
/** Animações de CSS que contam o tempo da cena, e não o do relógio da parede. */
const timed = /^(breach-|cabin-in|come-in)/;
const SPEEDS = [1, 0.5, 0.25, 0.1];
const speedName = (n: number) => (n === 1 ? "Normal" : String(n).replace(".", ",") + "x");
const idle = () => {},
  REM = 16;

/** Lista todas as cenas do jogo e passa qualquer uma. Só em desenvolvimento. */
export default function SceneRoom() {
  const canvas = useRef<HTMLCanvasElement>(null),
    map = useRef<HTMLCanvasElement>(null),
    frame = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null),
    bar = useRef<HTMLInputElement>(null),
    digits = useRef<HTMLOutputElement>(null),
    pen = useRef<HTMLInputElement>(null),
    game = useRef<GameScene | null>(null),
    room = useRef<Projector | null>(null);
  const [ui, set] = useState<HUD>(initial),
    [, refresh] = useState(0),
    [state, setState] = useState<"loading" | "ready" | "failed">("loading"),
    [wide, widen] = useState(false),
    [notes, setNotes] = useState(readNotes),
    [writing, setWriting] = useState<number | null>(null),
    [copied, setCopied] = useState(false);

  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        const [{ GameScene }, { prepareSurfaces }, { Projector }] = await Promise.all([
          import("./game/GameScene"),
          import("./game/textures"),
          import("./game/screening"),
        ]);
        await prepareSurfaces();
        if (gone) return;
        game.current = new GameScene(canvas.current!, map.current!, set, () => firstSession + 1, idle);
        room.current = new Projector(game.current);
        room.current.onchange = () => refresh((n) => n + 1);
        setState("ready");
      } catch (e) {
        console.error(e);
        if (!gone) setState("failed");
      }
    })();
    return () => {
      gone = true;
      room.current?.dispose();
      game.current?.dispose();
      room.current = game.current = null;
    };
  }, []);
  useEffect(() => {
    try {
      write.call(localStorage, slot, JSON.stringify(notes));
    } catch {}
  }, [notes]);

  // A cena tem o tamanho da janela, como no jogo; aqui ela só encolhe na tela.
  useLayoutEffect(() => {
    function fit() {
      const style = getComputedStyle(frame.current!),
        list = parseFloat(style.getPropertyValue("--list")) * REM,
        bar = parseFloat(style.getPropertyValue("--bar")) * REM;
      stage.current!.style.setProperty(
        "--fit",
        String(Math.max(0.2, Math.min(1 - list / innerWidth, 1 - bar / innerHeight))),
      );
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  // A linha do tempo e as animações por cima da cena seguem o relógio dela.
  useLayoutEffect(() => {
    let raf = 0;
    const held = new Set<Animation>();
    function follow() {
      raf = requestAnimationFrame(follow);
      const p = room.current;
      if (!p?.clip) return;
      if (bar.current && document.activeElement !== bar.current)
        bar.current.value = String(p.time);
      if (digits.current) digits.current.textContent = clock(p.time);
      for (const a of stage.current?.getAnimations({ subtree: true }) ?? [])
        if (a instanceof CSSAnimation && timed.test(a.animationName)) held.add(a);
      for (const a of held) {
        const { target } = a.effect as KeyframeEffect;
        if (!target?.isConnected) held.delete(a);
        else {
          a.pause();
          a.currentTime = Math.max(0, p.overlay);
        }
      }
    }
    follow();
    return () => cancelAnimationFrame(raf);
  }, []);

  const p = room.current,
    clip = p?.clip;
  const open = useCallback((next: Clip) => {
    setWriting(null);
    void room.current?.open(next);
  }, []);
  const turn = useCallback(
    (step: number) => {
      const i = clips.findIndex((c) => c === room.current?.clip);
      open(clips[(i + step + clips.length) % clips.length]);
    },
    [open],
  );
  const toggle = useCallback(() => {
    const now = room.current;
    if (now?.playing) now.pause();
    else now?.play();
  }, []);
  const mark = useCallback(() => {
    const now = room.current;
    if (!now?.ready) return;
    now.pause();
    setWriting(now.time);
  }, []);
  useEffect(() => {
    if (writing !== null) pen.current?.focus();
  }, [writing]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target === pen.current) return;
      const now = room.current;
      const acts: Record<string, () => void> = {
        Space: () => !e.repeat && toggle(),
        ArrowLeft: () => (e.shiftKey ? now?.seek(now.time - 1) : now?.nudge(-1)),
        ArrowRight: () => (e.shiftKey ? now?.seek(now.time + 1) : now?.nudge(1)),
        ArrowUp: () => !e.repeat && turn(-1),
        ArrowDown: () => !e.repeat && turn(1),
        KeyR: () => {
          now?.seek(0);
          now?.play();
        },
        KeyM: mark,
        KeyF: () => widen((w) => !w),
        Escape: () => widen(false),
      };
      if (!acts[e.code]) return;
      e.preventDefault();
      e.stopPropagation();
      acts[e.code]();
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [toggle, turn, mark]);

  const here = clip ? notes.filter((n) => n.clip === clip.id) : [];
  const scene = game.current;
  return (
    <main className="scene-room" data-wide={wide} ref={frame}>
      <div className="room-stage screen" ref={stage} inert>
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        <canvas ref={map} hidden width={640} height={640} />
        {scene && p?.ready && clip && (
          <div key={p.run} className="contents">
            {ui.status === "win" && ui.ending ? (
              <Final id={ui.ending} log={scene.campaign} menu={idle} restart={idle} />
            ) : ui.status === "capture" ? (
              <Breach floor={ui.floor} lead={ui.captureLead} />
            ) : ui.opening ? (
              <Intro dialogue={scene.dialogue} clock={scene.intro} />
            ) : ui.recall ? (
              <Recall dialogue={scene.dialogue} clock={scene.recall} />
            ) : (
              ui.scene && <Elevator dialogue={scene.dialogue} ui={ui} />
            )}
          </div>
        )}
        {(!p?.ready || !clip) && (
          <p className="room-wait" role="status">
            {state === "failed"
              ? "O jogo não conseguiu usar a placa de vídeo."
              : state === "loading"
                ? "Carregando o jogo…"
                : clip
                  ? "Preparando " + clip.full + "…"
                  : "Escolha uma cena na lista."}
          </p>
        )}
      </div>

      <nav className="room-list" aria-label="Cenas">
        <h1>Cenas</h1>
        <button className="room-back" onClick={() => location.assign("/")}>
          Voltar ao jogo
        </button>
        {groups.map((g) => (
          <section key={g.name}>
            <h2>{g.name}</h2>
            {g.clips.map((c) => {
              const seen = notes.filter((n) => n.clip === c.id).length;
              return (
                <button
                  key={c.id}
                  data-clip={c.id}
                  aria-current={c === clip}
                  disabled={state !== "ready"}
                  onClick={() => open(c)}
                >
                  {c === clip ? <Tape>{c.name}</Tape> : <span>{c.name}</span>}
                  <small>
                    {c.detail}
                    {seen > 0 && <b>{seen}</b>}
                  </small>
                </button>
              );
            })}
          </section>
        ))}
        {notes.length > 0 && (
          <button
            className="room-copy"
            onClick={() =>
              void navigator.clipboard.writeText(report(notes)).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              })
            }
          >
            {copied
              ? "Copiado. Cole no chat"
              : `Copiar ${notes.length === 1 ? "a anotação" : `as ${notes.length} anotações`}`}
          </button>
        )}
      </nav>

      <footer className="room-bar">
        <div className="room-track">
          <button aria-label={p?.playing ? "Pausar" : "Tocar"} disabled={!p?.ready} onClick={toggle}>
            {p?.playing ? <Pause /> : <Play />}
          </button>
          <button aria-label="Voltar um quadro" disabled={!p?.ready} onClick={() => p?.nudge(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Avançar um quadro" disabled={!p?.ready} onClick={() => p?.nudge(1)}>
            <ChevronRight />
          </button>
          <output ref={digits}>0:00,00</output>
          <div className="room-line" style={{ "--length": p?.length || 1 } as CSSProperties}>
            <input
              ref={bar}
              type="range"
              aria-label="Tempo da cena"
              min={0}
              max={p?.length || 1}
              step={0.01}
              defaultValue={0}
              disabled={!p?.ready}
              onPointerDown={() => p?.pause()}
              onChange={(e) => p?.seek(+e.target.value)}
              onPointerUp={(e) => e.currentTarget.blur()}
            />
            {p?.marks.map((m) => (
              <i key={m.at} title={m.label} style={{ "--at": m.at } as CSSProperties} />
            ))}
            {here.map((n) => (
              <i
                key={"n" + n.at + n.text}
                className="noted"
                style={{ "--at": n.at } as CSSProperties}
              />
            ))}
          </div>
          <output>{clock(p?.length ?? 0)}</output>
        </div>
        <div className="room-tools">
          <div role="group" aria-label="Velocidade">
            {SPEEDS.map((n) => (
              <button key={n} aria-pressed={p?.speed === n} disabled={!p} onClick={() => p?.setSpeed(n)}>
                {speedName(n)}
              </button>
            ))}
          </div>
          <button
            aria-pressed={!!p?.loop}
            disabled={!p}
            onClick={() => {
              if (!p) return;
              p.loop = !p.loop;
              p.onchange();
            }}
          >
            <Repeat /> Repetir
          </button>
          <button aria-pressed={p?.sound ?? true} disabled={!p} onClick={() => p?.setSound(!p.sound)}>
            {(p?.sound ?? true) ? <Volume2 /> : <VolumeX />} Som
          </button>
          <button aria-pressed={wide} onClick={() => widen(!wide)}>
            {wide ? <Minimize2 /> : <Maximize2 />} Tela inteira
          </button>
          <button className="room-mark" disabled={!p?.ready} onClick={mark}>
            Marcar erro aqui
          </button>
        </div>
        {writing !== null && clip ? (
          <form
            className="room-pen"
            onSubmit={(e) => {
              e.preventDefault();
              const text = pen.current!.value.trim();
              setNotes((list) => [...list, { clip: clip.id, at: writing, text }]);
              setWriting(null);
            }}
          >
            <label>
              {clock(writing)}
              <input
                ref={pen}
                placeholder="O que está errado aqui?"
                onKeyDown={(e) => e.key === "Escape" && setWriting(null)}
              />
            </label>
            <button>Guardar</button>
          </form>
        ) : here.length > 0 ? (
          <ul className="room-notes">
            {[...here]
              .sort((a, b) => a.at - b.at)
              .map((n) => (
                <li key={n.at + n.text}>
                  <button onClick={() => (p?.pause(), p?.seek(n.at))}>
                    <b>{clock(n.at)}</b> {n.text || "olhar aqui"}
                  </button>
                  <button
                    aria-label="Apagar anotação"
                    onClick={() => setNotes((list) => list.filter((x) => x !== n))}
                  >
                    <X />
                  </button>
                </li>
              ))}
          </ul>
        ) : (
          <p className="room-keys">
            <Key>Espaço</Key> tocar ou pausar <Key>←</Key> <Key>→</Key> um quadro{" "}
            <Key>Shift</Key> + <Key>←</Key> <Key>→</Key> um segundo <Key>↑</Key> <Key>↓</Key> trocar
            de cena <Key>M</Key> marcar <Key>F</Key> tela inteira
          </p>
        )}
      </footer>
    </main>
  );
}
