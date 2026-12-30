import * as T from "three";
import { at, cell, records } from "./maze";

export function panel() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 512;
  const c = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1.3, 1.74),
    new T.MeshBasicMaterial({ map }),
  );
  mesh.rotation.y = -Math.PI / 2;
  // Tela de onda: pequena (256×64) e redesenhada só de perto, a ~12 Hz.
  const scopeCanvas = document.createElement("canvas");
  scopeCanvas.width = 256;
  scopeCanvas.height = 64;
  // Repintada durante a partida: na memória comum, sem parar a placa de vídeo.
  const sc = scopeCanvas.getContext("2d", { willReadFrequently: true })!,
    scopeMap = new T.CanvasTexture(scopeCanvas);
  scopeMap.colorSpace = T.SRGBColorSpace;
  const scope = new T.Mesh(
    new T.PlaneGeometry(1.18, 0.34),
    new T.MeshBasicMaterial({ map: scopeMap }),
  );
  scope.position.set(0, -0.14, 0.004);
  mesh.add(scope);
  let state: "weak" | "saved" | "burned" = "weak",
    drawnAt = -1;
  function drawScope(time: number) {
    sc.fillStyle = "#050807";
    sc.fillRect(0, 0, 256, 64);
    sc.strokeStyle = "#16221f";
    sc.lineWidth = 1;
    for (let x = 16; x < 256; x += 32) {
      sc.beginPath();
      sc.moveTo(x, 0);
      sc.lineTo(x, 64);
      sc.stroke();
    }
    sc.beginPath();
    sc.moveTo(0, 32);
    sc.lineTo(256, 32);
    sc.stroke();
    const color =
      state === "burned"
        ? "#ff504e"
        : state === "saved"
          ? "#7de8d0"
          : "#ffcf6e";
    sc.strokeStyle = color;
    sc.shadowColor = color;
    sc.shadowBlur = 6;
    sc.lineWidth = 2;
    sc.beginPath();
    for (let x = 0; x <= 256; x += 2) {
      const u = x / 256;
      let y = 32;
      if (state === "saved") y += Math.sin(u * 18 + time * 3) * 14;
      else if (state === "burned")
        y += Math.abs(((time * 0.7) % 1) - u) < 0.015 ? -10 : 0;
      else {
        // Sinal fraco: a onda certa afogada em chiado.
        const noise =
          Math.sin(u * 211 + time * 37) * Math.sin(u * 67 - time * 13) * 15;
        y += Math.sin(u * 18 + time * 3) * 6 + noise;
      }
      if (x) sc.lineTo(x, y);
      else sc.moveTo(x, y);
    }
    sc.stroke();
    sc.shadowBlur = 0;
    scopeMap.needsUpdate = true;
  }
  /** `code`: o que vai escrito no lugar do nome da gravação. */
  function show(floor: number, saved: boolean, burned = false, code = "") {
    const row = records[floor],
      p = at(row.id);
    mesh.position.set(p.x + cell / 2 - 0.23, 1.55, p.z);
    state = burned ? "burned" : saved ? "saved" : "weak";
    const color = burned ? "#ff504e" : saved ? "#7bafaf" : "#ffd37b";
    c.fillStyle = "#11161a";
    c.fillRect(0, 0, 384, 512);
    c.fillStyle = color;
    c.fillRect(8, 8, 368, 5);
    c.fillRect(8, 499, 368, 4);
    c.font = "22px monospace";
    c.fillText("Æ  AETHER     /     0" + (floor + 1), 24, 56);
    c.font = "bold 60px monospace";
    c.fillText(code || row.code, 24, 164);
    // Moldura da tela de onda (a onda em si é a malha da frente).
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.strokeRect(14, 196, 356, 104);
    c.font = "bold 28px monospace";
    c.fillText(
      code
        ? saved
          ? "EM SOBRECARGA"
          : "PRONTO"
        : burned
          ? "OFFLINE"
          : saved
            ? "CÓPIA LOCAL"
            : "SINAL FRACO",
      24,
      454,
    );
    map.needsUpdate = true;
    drawScope(0);
    drawnAt = -1;
  }
  /** Anima a tela de onda só de perto, no máximo 12 vezes por segundo. */
  function tick(time: number, distance: number) {
    if (distance >= 12 || (drawnAt >= 0 && time - drawnAt < 1 / 12)) return;
    drawnAt = time;
    drawScope(time);
  }
  return { mesh, show, tick };
}
