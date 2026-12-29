import { Key, LiveLine, speakerName, speakers } from "./Marks";
import type { Dialogue } from "./game/dialogue";
import { signals, type HUD } from "./game/hud";

const states = { live: "salva", burn: "queimada", lost: "perdida" };

/** Conversa na cabine: a cena é 3D, no canvas; aqui só legenda e andar. */
export default function Elevator({
  ui,
  dialogue,
}: {
  ui: HUD;
  dialogue: Dialogue;
}) {
  const bit = 1 << ui.floor;
  const record =
    ui.burned & bit
      ? "A gravação deste andar foi queimada."
      : ui.evidence & bit
        ? ui.floor === 3 && ui.shared
          ? "Você mostrou a gravação deste andar à Íris."
          : "Você salvou a gravação deste andar."
        : "A gravação deste andar ficou para trás.";
  const bond =
    ui.bond >= 3
      ? "Íris confia em você."
      : ui.bond < 0
        ? "Íris não confia mais em você."
        : "Íris ainda não sabe se confia em você.";
  const speaker = speakers[ui.speaker] ?? "pulse";
  const all = signals(ui);
  return (
    <section className={`cinema speaker-${speaker}`}>
      {/* O visor da cabine mostra os sete sinais; aqui, para leitor de tela. */}
      {all && (
        <ol className="lift-dial" aria-label="Gravações dos sete andares">
          {all.map((s, i) => (
            <li key={i}>{states[s]}</li>
          ))}
        </ol>
      )}
      <p className="cinema-line" key={ui.msg}>
        <b>{speakerName(ui.speaker)}</b>
        <LiveLine dialogue={dialogue} text={ui.msg} />
      </p>
      <footer>
        <span>
          {record} {bond}
        </span>
        <span>
          <Key>Espaço</Key> Continuar
        </span>
      </footer>
    </section>
  );
}
