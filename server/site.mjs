import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { gzipSync } from "node:zlib";
import { frame, refuse, shake } from "./wire.mjs";

/**
 * O jogo num endereço próprio: entrega os arquivos de `dist` e repassa, entre
 * as pessoas da mesma sala, o que cada uma conta de si (src/net/web.ts).
 *
 * O servidor não conhece as regras do jogo nem guarda nada em disco. Ele só tem
 * o último resumo de cada pessoa, para quem chega depois; se reiniciar, todos
 * voltam sozinhos e contam tudo de novo.
 */
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
const SQUEEZE = new Set([".html", ".js", ".css", ".json", ".svg"]);

/** Tudo na memória, por nome exato: nenhum pedido escolhe caminho no disco. */
function shelf(dir) {
  const files = new Map();
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = join(entry.parentPath, entry.name),
      name = "/" + relative(dir, full).split(sep).join("/").normalize("NFC"),
      type = extname(name),
      body = readFileSync(full);
    files.set(name, {
      body,
      zipped: SQUEEZE.has(type) ? gzipSync(body) : null,
      headers: {
        "content-type": TYPES[type] ?? "application/octet-stream",
        // O nome dos arquivos de assets muda com o conteúdo; o dos outros, não.
        "cache-control": name.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
        etag: `W/"${createHash("sha1").update(body).digest("base64url")}"`,
        "x-content-type-options": "nosniff",
      },
    });
  }
  return files;
}

/** Cada sala tem quatro lugares; a folga é para quem está trocando de conexão. */
const SEATS = 8,
  CROWD = 400,
  /** Avisos por segundo de uma pessoa. O jogo manda uns 16. */
  PACE = 60,
  STATE = 4096,
  /** Com tanto na fila, a pessoa espera e depois recebe tudo de uma vez. */
  SLOW = 65536,
  BEAT = 5000,
  SILENCE = 20000;
const plain = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

function lounge() {
  const rooms = new Map(),
    everyone = new Set(),
    pulse = frame(".");
  let count = 0;
  const others = (me) => [...me.room.values()].filter((m) => m !== me);
  /** Tudo o que se sabe dos outros, para quem chega ou ficou para trás. */
  const brief = (me) => {
    me.behind = false;
    const all = others(me).filter((m) => m.told);
    me.wire.send(frame(JSON.stringify({ o: all.map((m) => [m.id, m.state]) })));
  };
  const spread = (me, note) => {
    const ready = frame(JSON.stringify(note));
    for (const m of others(me)) {
      if (m.wire.waiting > SLOW) m.behind = true;
      if (!m.behind) m.wire.send(ready);
    }
  };
  function hear(me, text) {
    const now = Date.now();
    me.breath = Math.min(PACE * 2, me.breath + ((now - me.at) / 1000) * PACE) - 1;
    me.at = now;
    if (me.breath < 0) return me.wire.close(1008);
    let patch;
    try {
      patch = JSON.parse(text);
    } catch {
      return me.wire.close(1007);
    }
    if (!plain(patch) || !Object.keys(patch).every((k) => /^[a-z]$/.test(k)))
      return me.wire.close(1008);
    const state = { ...me.state, ...patch };
    if (JSON.stringify(state).length > STATE) return me.wire.close(1009);
    me.state = state;
    me.told = true;
    spread(me, { f: me.id, p: patch });
  }
  const timer = setInterval(() => {
    const now = Date.now();
    for (const m of everyone)
      if (now - m.wire.heardAt > SILENCE) m.wire.close(1001);
      else {
        // O navegador responde ao toque sozinho; o ponto é para o jogo ouvir.
        m.wire.ping();
        m.wire.send(pulse);
      }
  }, BEAT);
  timer.unref();
  return {
    get size() {
      return everyone.size;
    },
    /** `key` é o segredo de cada aba: quem volta reassume o próprio lugar. */
    enter(code, key, req, socket, head) {
      let room = rooms.get(code);
      const old = room?.get(key);
      if (!old && (everyone.size >= CROWD || room?.size >= SEATS))
        return refuse(socket, "503 Service Unavailable");
      const me = {
        id: old?.id ?? ++count,
        state: old?.state ?? {},
        told: old?.told ?? false,
        behind: false,
        breath: PACE,
        at: Date.now(),
      };
      // O que já veio junto com o pedido espera a pessoa ter lugar na sala.
      me.wire = shake(req, socket, Buffer.alloc(0), {
        onText: (text) => hear(me, text),
        onDrain: () => me.behind && brief(me),
        onClose() {
          everyone.delete(me);
          if (me.room.get(key) !== me) return;
          me.room.delete(key);
          if (me.told) spread(me, { f: me.id });
          if (!me.room.size) rooms.delete(code);
        },
      });
      if (!me.wire) return;
      if (!room) rooms.set(code, (room = new Map()));
      me.room = room;
      room.set(key, me);
      everyone.add(me);
      old?.wire.close(1000);
      brief(me);
      if (head.length) socket.unshift(head);
    },
    close() {
      clearInterval(timer);
      for (const m of everyone) m.wire.close(1012);
    },
  };
}

/** Abre o site. `dir` é a pasta que `npm run build` gera. */
export async function open({ dir, port = 0, host = "0.0.0.0" }) {
  const files = shelf(dir),
    salas = lounge();
  if (!files.has("/index.html")) throw new Error(`${dir}: rode npm run build antes`);
  const server = createServer((req, res) => {
    const say = (status, text) => {
      res.writeHead(status, {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      });
      res.end(req.method === "HEAD" ? undefined : text);
    };
    if (req.method !== "GET" && req.method !== "HEAD") return say(405, "Não aceito");
    let path;
    try {
      path = decodeURIComponent(req.url.split("?")[0]).normalize("NFC");
    } catch {
      return say(400, "Endereço inválido");
    }
    if (path === "/saude") return say(200, "ok");
    const file = files.get(path === "/" ? "/index.html" : path);
    if (!file) return say(404, "Não achei");
    if (req.headers["if-none-match"]?.includes(file.headers.etag)) {
      res.writeHead(304, file.headers);
      return res.end();
    }
    const zip = file.zipped && /\bgzip\b/.test(req.headers["accept-encoding"] ?? ""),
      body = zip ? file.zipped : file.body;
    res.writeHead(200, {
      ...file.headers,
      ...(file.zipped && { vary: "accept-encoding" }),
      ...(zip && { "content-encoding": "gzip" }),
      "content-length": body.length,
    });
    res.end(req.method === "HEAD" ? undefined : body);
  });
  server.on("upgrade", (req, socket, head) => {
    const url = URL.parse(req.url, "http://x"),
      code = /^\/sala\/([A-Z]{4})$/.exec(url?.pathname ?? "")?.[1],
      key = url?.searchParams.get("eu") ?? "";
    if (!code || !/^[a-z0-9]{8,32}$/.test(key)) return refuse(socket, "404 Not Found");
    salas.enter(code, key, req, socket, head);
  });
  await new Promise((ok, no) => {
    server.once("error", no);
    server.listen(port, host, ok);
  });
  return {
    port: server.address().port,
    get people() {
      return salas.size;
    },
    async close() {
      salas.close();
      server.closeIdleConnections();
      await new Promise((ok) => server.close(ok));
    },
  };
}
