// npm start: o jogo e as salas, na porta que a hospedagem mandar.
import { fileURLToPath } from "node:url";
import { open } from "./site.mjs";

const site = await open({
  dir: fileURLToPath(new URL("../dist", import.meta.url)),
  port: Number(process.env.PORT) || 10000,
});
console.log(`Último Pulso na porta ${site.port}`);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    setTimeout(() => process.exit(0), 5000).unref();
    void site.close().then(() => process.exit(0));
  });
