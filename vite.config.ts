import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const rooms = (target?: string) =>
  target ? { "/sala/": { target, ws: true }, "/saude": target } : undefined;

// `npm run build:claude` gera, em dist/claude, a versão da página do Claude.
// VITE_SALAS=http://127.0.0.1:10000 liga o `npm run dev` ao servidor de verdade.
export default defineConfig(({ mode }) => ({
  server: { proxy: rooms(loadEnv(mode, ".").VITE_SALAS) },
  base: mode === "claude" ? "./" : "/",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: mode === "claude" ? "dist/claude" : "dist",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id))
            return "react";
          if (/node_modules[\\/]lucide-react[\\/]/.test(id)) return "icons";
          if (id.endsWith("/three.core.js")) return "three-core";
          if (id.endsWith("/three.module.js")) return "three-webgl";
        },
      },
    },
  },
}));
