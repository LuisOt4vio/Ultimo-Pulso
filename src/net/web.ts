import { served } from "../game/served.ts";
import type { Link, Loss } from "./link.ts";
import type { Packet } from "./packet.ts";

/**
 * O fio entre os jogadores quando o jogo tem servidor próprio (server/site.mjs).
 * Cada um manda só o que mudou no seu resumo; o servidor junta e repassa.
 */

/** A hospedagem gratuita dorme sem visitas e leva cerca de um minuto para acordar. */
const WAKE = 90000,
  /** Caiu no meio da partida: quanto tento voltar antes de desistir. */
  GIVE_UP = 45000,
  /** O servidor dá um sinal a cada 5 s. Sem nenhum, a ligação morreu calada. */
  MUTE = 12000,
  /** Conexão que não abre nem falha. */
  STUCK = 20000,
  FULL = 16384;
const now = () => performance.now();
const here = () => location.href;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** O corredor daqui não lista salas de ninguém: só acorda o servidor. */
export async function wake(base = here(), patience = WAKE): Promise<Link> {
  const end = now() + patience;
  for (;;) {
    try {
      const reply = await fetch(new URL(served("saude"), base), {
        cache: "no-store",
      });
      if (reply.ok && (await reply.text()) === "ok") break;
    } catch {}
    if (now() > end) throw new Error("offline");
    await pause(1500);
  }
  return {
    kind: "web",
    send() {},
    others: () => [],
    onChange() {},
    onLost() {},
    leave() {},
  };
}

type Note = { o?: [number, Packet][]; f?: number; p?: Packet };

export function webLink(
  room: string,
  base = here(),
  { patience = WAKE, giveUp = GIVE_UP } = {},
): Promise<Link> {
  const url = new URL(served("sala/" + room), base),
    heard = new Map<number, Packet>(),
    seen: (() => void)[] = [],
    lost: ((why: Loss) => void)[] = [];
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  // Só o servidor vê isto: quem cai e volta reassume o próprio lugar.
  url.searchParams.set(
    "eu",
    Array.from({ length: 3 }, () => Math.random().toString(36).slice(2, 9)).join(""),
  );
  let wire: WebSocket | undefined,
    mine: Packet | undefined,
    told = new Map<string, string>(),
    up = false,
    everUp = false,
    left = false,
    gone = false,
    heardAt = 0,
    downAt = now(),
    tries = 0,
    again: ReturnType<typeof setTimeout> | undefined;
  const tell = () => seen.forEach((fn) => fn());

  /** Manda o que mudou desde o último envio; depois de uma queda, tudo. */
  function flush() {
    if (!mine || !up || !wire || wire.bufferedAmount > FULL) return;
    const patch: Packet = {};
    for (const [key, value] of Object.entries(mine)) {
      const text = JSON.stringify(value);
      if (told.get(key) === text) continue;
      patch[key] = value;
      told.set(key, text);
    }
    if (Object.keys(patch).length) wire.send(JSON.stringify(patch));
  }
  function hear(text: string) {
    heardAt = now();
    if (text === ".") return;
    let note: Note;
    try {
      note = JSON.parse(text) as Note;
    } catch {
      return;
    }
    if (note.o) {
      heard.clear();
      for (const [id, packet] of note.o) heard.set(id, packet);
    } else if (typeof note.f !== "number") return;
    else if (note.p) heard.set(note.f, { ...heard.get(note.f), ...note.p });
    else heard.delete(note.f);
    tell();
  }

  return new Promise((ok, no) => {
    const link: Link = {
      kind: "web",
      send(packet) {
        mine = packet;
        flush();
      },
      others: () => [...heard.values()],
      onChange: (fn) => void seen.push(fn),
      live: () => up,
      onLost(fn) {
        lost.push(fn);
        if (gone) fn("lost");
      },
      leave() {
        left = true;
        lost.length = 0;
        clearTimeout(again);
        clearInterval(watch);
        wire?.close();
      },
    };
    // Trocar de rede ou fechar o notebook corta a ligação sem avisar ninguém.
    const watch = setInterval(() => {
      if (up && now() - heardAt > MUTE) drop();
    }, 2000);

    function call() {
      const made = (wire = new WebSocket(url));
      const limit = setTimeout(() => made === wire && drop(), STUCK);
      made.onopen = () => {
        if (made !== wire) return;
        clearTimeout(limit);
        up = everUp = true;
        tries = 0;
        heardAt = now();
        told = new Map();
        flush();
        ok(link);
      };
      made.onmessage = ({ data }) => {
        if (made === wire && typeof data === "string") hear(data);
      };
      made.onclose = () => {
        clearTimeout(limit);
        if (made === wire) drop();
      };
    }
    function drop() {
      const old = wire;
      wire = undefined;
      old?.close();
      if (left) return;
      if (up) downAt = now();
      up = false;
      tell();
      if (now() - downAt > (everUp ? giveUp : patience)) {
        clearInterval(watch);
        gone = true;
        if (everUp) lost.forEach((fn) => fn("lost"));
        else no(new Error("offline"));
        return;
      }
      // Cada um volta num instante diferente, para não baterem juntos na porta.
      again = setTimeout(
        call,
        Math.min(4000, 300 * 2 ** tries++) * (0.7 + Math.random() * 0.6),
      );
    }
    call();
  });
}
