import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
});
after(() => vite.close());
const { open, fromText } = await vite.ssrLoadModule("/src/game/troupe.ts");

const whole = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

test("O personagem abre igual, venha o arquivo compactado ou já aberto", async () => {
  const zipped = readFileSync(new URL("../public/cast/jade.bin", import.meta.url)),
    plain = gunzipSync(zipped);
  assert.ok(plain.equals(await open(whole(zipped))), "compactado");
  assert.ok(plain.equals(await open(whole(plain))), "já aberto");
  const text = JSON.stringify(zipped.toString("base64"));
  assert.ok(plain.equals(await open(fromText(text))), "como texto");
});
