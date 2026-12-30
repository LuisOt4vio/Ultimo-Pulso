import type { Packet } from "./packet.ts";

/**
 * O fio entre os jogadores. Dentro do Claude é o recurso `room` da página; fora
 * dele (npm run dev, ou outro endereço) as abas do mesmo navegador se falam, o
 * que basta para testar. Os dois só entregam o último resumo de cada um.
 */
export interface Link {
  readonly kind: "claude" | "tabs";
  /** Meu resumo inteiro; o último vale. */
  send(packet: Packet): void;
  /** O último resumo de cada outra pessoa. O mesmo objeto enquanto não muda. */
  others(): unknown[];
  /** Chamada quando alguém entra, sai ou muda. */
  onChange(fn: () => void): void;
  /** Falso no meio de uma queda, que volta sozinha. Sem isto, nunca cai. */
  live?(): boolean;
  /** Caiu de vez: não volta sozinha. */
  onLost(fn: () => void): void;
  leave(): void;
}
export type Failure = "offline" | "closed";
/** Uma sala e, à parte, o corredor onde as salas abertas se anunciam. */
export type Dial = (room: string) => Promise<Link>;

interface Peer {
  sameTab: boolean;
  kind: string;
  presence: unknown;
}
interface Channel {
  presence(patch: Record<string, unknown>): Promise<void>;
  peers(): readonly Peer[];
  onPeers(fn: () => void, fail?: () => void): () => void;
  connected?(): boolean;
  leave?(): Promise<void>;
}
interface Lobby extends Channel {
  join(name: string): Promise<Channel>;
}
type Claude = { use(name: string): Promise<unknown> };
const host = () => (globalThis as { claude?: Claude }).claude;
/** O nome que não é sala: quem está no menu ouve as salas abertas aqui. */
export const HALL = "hall";

const patience = <V>(work: Promise<V>, ms: number) =>
  Promise.race([
    work,
    new Promise<never>((_, no) => setTimeout(() => no(new Error("late")), ms)),
  ]);

let lobby: Promise<Lobby | null> | undefined;
const lounge = () =>
  (lobby ??= (host()!.use("room") as Promise<Lobby | null>).catch(() => null));

function over(channel: Channel, tag = ""): Link {
  const seen: (() => void)[] = [],
    lost: (() => void)[] = [];
  let open = true,
    sent: string[] = [];
  const stop = channel.onPeers(
    () => seen.forEach((fn) => fn()),
    () => {
      if (!open) return;
      open = false;
      lost.forEach((fn) => fn());
    },
  );
  return {
    kind: "claude",
    send(packet) {
      if (!open) return;
      const patch = tag ? { ...packet, q: tag } : packet;
      sent = Object.keys(patch);
      void channel.presence(patch).catch(() => {});
    },
    others: () =>
      channel
        .peers()
        .filter(
          (p) =>
            !p.sameTab &&
            p.kind === "viewer" &&
            (!tag || (p.presence as Packet).q === tag),
        )
        .map((p) => p.presence),
    onChange: (fn) => void seen.push(fn),
    live: () => channel.connected?.() ?? true,
    onLost: (fn) => void lost.push(fn),
    leave() {
      if (!open) return;
      open = false;
      stop();
      if (channel.leave) void channel.leave().catch(() => {});
      else
        void channel
          .presence(Object.fromEntries(sent.map((k) => [k, null])))
          .catch(() => {});
    },
  };
}
const claudeLink: Dial = async (room) => {
  const all = await patience(lounge(), 20000).catch(() => null);
  if (!all) throw new Error("closed");
  if (room === HALL) return over(all);
  try {
    return over(await patience(all.join("pulso-" + room.toLowerCase()), 12000));
  } catch {
    // Sem salas com nome, todos ficam no saguão e o código separa os grupos.
    return over(all, room);
  }
};

/** Uma aba calada por tanto tempo foi fechada sem avisar. */
const SILENCE = 6500;
/** Escondida, o navegador só acorda a aba de minuto em minuto. */
const ASLEEP = 90000;
type Note = { from: string; packet?: Packet; bye?: boolean; hello?: boolean };
export const tabsLink: Dial = async (room) => {
  if (typeof BroadcastChannel === "undefined") throw new Error("offline");
  const wire = new BroadcastChannel("ultimo-pulso-" + room),
    from = Math.random().toString(36).slice(2),
    heard = new Map<string, { packet: Packet; at: number }>(),
    seen: (() => void)[] = [];
  let mine: Packet | undefined;
  const bye = () => wire.postMessage({ from, bye: true } satisfies Note);
  const sweep = setInterval(() => {
    const now = performance.now();
    let gone = false;
    for (const [key, { packet, at }] of heard) {
      const asleep = Array.isArray(packet.a) && Number(packet.a[0]) & 1;
      if (now - at < (asleep ? ASLEEP : SILENCE)) continue;
      heard.delete(key);
      gone = true;
    }
    if (gone) seen.forEach((fn) => fn());
  }, 1000);
  wire.onmessage = ({ data }: MessageEvent<Note>) => {
    if (data.hello) {
      if (mine) wire.postMessage({ from, packet: mine } satisfies Note);
      return;
    }
    if (data.bye) heard.delete(data.from);
    else if (data.packet)
      heard.set(data.from, { packet: data.packet, at: performance.now() });
    seen.forEach((fn) => fn());
  };
  wire.postMessage({ from, hello: true } satisfies Note);
  addEventListener("pagehide", bye);
  return {
    kind: "tabs",
    send(packet) {
      mine = packet;
      wire.postMessage({ from, packet } satisfies Note);
    },
    others: () => [...heard.values()].map((h) => h.packet),
    onChange: (fn) => void seen.push(fn),
    onLost: () => {},
    leave() {
      removeEventListener("pagehide", bye);
      clearInterval(sweep);
      bye();
      wire.close();
    },
  };
};

export const dial: Dial = (room) => (host() ? claudeLink : tabsLink)(room);
