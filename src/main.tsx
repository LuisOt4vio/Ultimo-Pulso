import { createRoot } from "react-dom/client";
import "./ui.css";
import "./hud.css";
import "./machines.css";
import "./scenes.css";
import "./screens.css";
import "./crew.css";
import App from "./App";

const root = createRoot(document.getElementById("root")!);
// Em desenvolvimento, /?cenas abre a sala que passa todas as cenas do jogo.
if (import.meta.env.DEV && location.search === "?cenas")
  void import("./SceneRoom").then(({ default: SceneRoom }) =>
    root.render(<SceneRoom />),
  );
else root.render(<App />);
