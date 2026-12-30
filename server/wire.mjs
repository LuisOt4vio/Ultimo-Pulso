import { createHash } from "node:crypto";

/**
 * Uma conexão WebSocket (RFC 6455), só com o que o jogo usa: textos curtos nos
 * dois sentidos, sem compressão. Assim o servidor não depende de pacote nenhum.
 */
const MAX = 8192;
const TEXT = 1,
  CLOSE = 8,
  PING = 9,
  PONG = 10;
const strict = new TextDecoder("utf-8", { fatal: true });

/** Prepara um texto uma vez só para mandar a várias pessoas. */
export function frame(data, op = TEXT) {
  const body = Buffer.from(data),
    long = body.length > 125,
    head = Buffer.alloc(long ? 4 : 2);
  if (body.length > 65535) throw new RangeError("texto longo demais");
  head[0] = 128 | op;
  head[1] = long ? 126 : body.length;
  if (long) head.writeUInt16BE(body.length, 2);
  return Buffer.concat([head, body]);
}

/** Aceita o pedido e devolve a conexão, ou recusa e devolve null. */
export function shake(req, socket, head, { onText, onClose, onDrain }) {
  const key = req.headers["sec-websocket-key"];
  if (
    req.method !== "GET" ||
    req.headers.upgrade?.toLowerCase() !== "websocket" ||
    req.headers["sec-websocket-version"] !== "13" ||
    !/^[\w+/]{22}==$/.test(key ?? "")
  ) {
    refuse(socket, "400 Bad Request");
    return null;
  }
  const accept = createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
    .digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n" +
      `Connection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  socket.setNoDelay(true);
  socket.setTimeout(0);

  let pool = Buffer.alloc(0),
    parts = [],
    size = 0,
    open = true;
  const wire = {
    /** Quando ouvi qualquer coisa desta pessoa pela última vez. */
    heardAt: Date.now(),
    /** Quanto ainda espera para sair: cresce se a internet dela é lenta. */
    get waiting() {
      return socket.writableLength;
    },
    /** `ready` já vem de `frame`. */
    send(ready) {
      if (open) socket.write(ready);
    },
    ping() {
      if (open) socket.write(frame("", PING));
    },
    close(code = 1000) {
      if (!open) return;
      const why = Buffer.alloc(2);
      why.writeUInt16BE(code);
      socket.write(frame(why, CLOSE));
      socket.end();
      setTimeout(() => socket.destroy(), 2000).unref();
      over();
    },
  };
  function over() {
    if (!open) return;
    open = false;
    pool = Buffer.alloc(0);
    onClose();
  }
  function take(op, body, last) {
    if (op === CLOSE) return wire.close(1000);
    if (op === PING) return void socket.write(frame(body, PONG));
    if (op === PONG) return;
    // Um texto pode vir em pedaços: o primeiro diz que é texto, os outros não.
    if (op !== (parts.length ? 0 : TEXT)) return wire.close(op === 2 ? 1003 : 1002);
    parts.push(body);
    size += body.length;
    if (size > MAX) return wire.close(1009);
    if (!last) return;
    const whole = Buffer.concat(parts);
    parts = [];
    size = 0;
    let text;
    try {
      text = strict.decode(whole);
    } catch {
      return wire.close(1007);
    }
    onText(text);
  }
  function feed(chunk) {
    if (!open) return;
    wire.heardAt = Date.now();
    pool = pool.length ? Buffer.concat([pool, chunk]) : chunk;
    while (open && pool.length > 1) {
      const last = !!(pool[0] & 128),
        op = pool[0] & 15;
      let length = pool[1] & 127,
        at = 2;
      // Quem fala com o servidor sempre embaralha, e ninguém pediu extensões.
      if (pool[0] & 0x70 || !(pool[1] & 128)) return wire.close(1002);
      if (op > 7 && (!last || length > 125)) return wire.close(1002);
      if (length === 126) {
        if (pool.length < 4) return;
        length = pool.readUInt16BE(2);
        at = 4;
      }
      if (length === 127 || length > MAX) return wire.close(1009);
      if (pool.length < at + 4 + length) return;
      const body = Buffer.from(pool.subarray(at + 4, at + 4 + length));
      for (let i = 0; i < length; i++) body[i] ^= pool[at + (i & 3)];
      pool = pool.subarray(at + 4 + length);
      take(op, body, last);
    }
  }
  socket.on("data", feed);
  socket.on("drain", onDrain);
  socket.on("end", () => socket.end());
  socket.on("error", over);
  socket.on("close", over);
  if (head.length) feed(head);
  return wire;
}

export function refuse(socket, status) {
  socket.on("error", () => {});
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}
