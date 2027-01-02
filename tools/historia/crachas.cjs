/**
 * Pinta a folha de crachás (2048x1024): 30 cartões de 200x280 (10 x 3) e a faixa
 * de materiais. As fotos são retratos da Microsoft Rocketbox (MIT); nenhum rosto
 * repete a turma nem a história, fora a Kai e a Sessão 01.
 * Uso, com o jogo aberto em NP_URL e playwright e sharp em NODE_PATH:
 *   node tools/historia/crachas.cjs <pasta dos retratos> <kai.jpg> <sessao01.jpg> saida.webp previa.png
 */
const { chromium } = require("playwright"), sharp = require("sharp"), fs = require("fs"); const [dir, kaiFile, firstFile, out, prev] = process.argv.slice(2);
const PEOPLE = ["Business_Male_05", "Female_Adult_07", "Male_Adult_03", "Female_Party_02", "Female_Adult_15", "Male_Adult_12", "Female_Adult_02", "Female_Adult_05", "Male_Adult_05", "Male_Adult_11", "Male_Adult_13"];
/** Recorta a cabeça do retrato de corpo inteiro: topo e meio saem do recorte transparente. */
async function bust(name) {
  const img = sharp(dir + "/" + name + ".png").ensureAlpha(), { data, info } = await img.clone().raw().toBuffer({ resolveWithObject: true }), solid = (x, y) => data[(y * info.width + x) * 4 + 3] > 128;
  let top = 0; while (![...Array(info.width).keys()].some((x) => solid(x, top))) top++;
  let sum = 0, n = 0; for (let y = top + 15; y < top + 65; y++) for (let x = 0; x < info.width; x++) if (solid(x, y)) (sum += x), n++;
  const w = 116, h = 139; return "data:image/png;base64," + (await img.extract({ left: Math.round(sum / n - w / 2), top: Math.max(0, top - 15), width: w, height: h }).resize(360, 432, { kernel: "lanczos3" }).flatten({ background: "#8b9a98" }).png().toBuffer()).toString("base64");
}
const front = async (f) => "data:image/png;base64," + (await sharp(f).extract({ left: 65, top: 34, width: 320, height: 384 }).resize(360, 432).png().toBuffer()).toString("base64");
(async () => {
  const b = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on("pageerror", e => console.log("ERR", e.message)); p.on("console", m => m.type() === "error" && console.log("console", m.text().slice(0, 300)));
  await p.goto(process.env.NP_URL ?? "http://127.0.0.1:5178"); await p.waitForSelector(".choices", { timeout: 20000 });
  const people = await Promise.all(PEOPLE.map(bust)), kai = await front(kaiFile), first = await front(firstFile);
  const url = await p.evaluate(async ({ people, kai, first }) => {
    const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }; 
    await Promise.all(["900 30px 'Special Gothic Condensed One'", "20px 'Special Gothic'", "24px 'Covered By Your Grace'"].map(f => document.fonts.load(f, "ÁÇãAa")));
    let s = 90210; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, r = (a, b) => a + rnd() * (b - a);
    const faces = await Promise.all([...people, first].map(load)), kaiFace = document.createElement("canvas"); kaiFace.width = 360; kaiFace.height = 432;
    { // O olho de vidro dela, aceso mesmo na foto.
      const k = kaiFace.getContext("2d"); k.drawImage(await load(kai), 0, 0); k.globalCompositeOperation = "screen"; const [x, y] = [(264 - 65) * 1.125, (203 - 34) * 1.125], g = k.createRadialGradient(x, y, 1, x, y, 30); g.addColorStop(0, "#e8ffff"); g.addColorStop(.25, "rgba(120,225,240,.9)"); g.addColorStop(1, "rgba(60,150,170,0)"); k.fillStyle = g; k.fillRect(x - 30, y - 30, 60, 60); }
    // ---- Folha
    const S = document.createElement("canvas"); S.width = 2048; S.height = 1024; const c = S.getContext("2d"); c.fillStyle = "#23282a"; c.fillRect(0, 0, 2048, 1024);
    const W = 200, H = 280, PX = 26, PY = 58, PW = 148, PH = 136; const blood = a => `rgba(${r(74, 104) | 0},${r(6, 13) | 0},${r(5, 10) | 0},${a})`;
    const blob = (x, y, q, a, col) => { c.fillStyle = col ?? blood(a); const n = q < 6 ? 8 : 22, f = [r(0, 6), r(0, 6), r(0, 6)], pts = Array.from({ length: n }, (_, i) => { const t = i / n * 6.283, k = q * (1 + .13 * Math.sin(t * 2 + f[0]) + .09 * Math.sin(t * 3 + f[1]) + .05 * Math.sin(t * 7 + f[2]) + r(-.03, .03)); return [x + Math.cos(t) * k, y + Math.sin(t) * k]; }); const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; c.beginPath(); c.moveTo(...mid(pts[n - 1], pts[0])); pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % n]))); c.fill(); };
    const wet = f => { c.save(); c.globalCompositeOperation = "multiply"; f(); c.restore(); };
    const run = (x, y, l, w) => { c.fillStyle = blood(.8); c.beginPath(); c.moveTo(x - w * .7, y); c.quadraticCurveTo(x - w * .3, y + l * .3, x - w * .32, y + l); c.arc(x, y + l, w * .62, Math.PI, 0, true); c.quadraticCurveTo(x + w * .3, y + l * .3, x + w * .7, y); c.fill(); };
    const mess = { 
      sangue() { wet(() => { const x = PX + r(20, PW - 20), y = PY + r(6, 50); for (let i = 0; i < 13; i++) { const a = r(0, 7), d = r(0, 58); blob(x + Math.cos(a) * d, y + Math.sin(a) * d * .75, r(9, 30) * (1 - d / 110), .93); } for (let i = 0; i < 26; i++) { const a = r(0, 7), d = r(50, 112); blob(x + Math.cos(a) * d, y + Math.sin(a) * d, r(1, 4.4), .9); } for (let i = 0; i < 6; i++) run(x + r(-46, 46), y + r(4, 34), r(40, 150), r(1.6, 4.4)); }); },
      respingo() { wet(() => { const far = rnd() < .5, ox = far ? r(160, 215) : r(-20, 40), oy = r(20, 240), way = far ? Math.PI : 0; for (let i = 0; i < 64; i++) { const a = way + r(-.75, .75), d = r(20, 220) * r(.4, 1), q = r(.9, 5.4) * (1.25 - d / 240); c.save(); c.translate(ox + Math.cos(a) * d, oy + Math.sin(a) * d); c.rotate(a); c.scale(r(1.1, 2.4), 1); blob(0, 0, q, .92); c.restore(); } }); },
      dedo() { for (const [x, y, t] of [[150, 214, .5], [48, 196, -.4]]) { c.save(); c.translate(x, y); c.rotate(t); c.scale(1, 1.5); for (let k = 0; k < 7; k++) { c.strokeStyle = blood(.75); c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 3 + k * 2.6, 3 + k * 2.4, 0, r(0, 1), r(4.6, 6.2)); c.stroke(); } c.restore(); } },
      queimado() { const x = PX + PW * r(.4, .66), y = PY + PH * r(.3, .5); const g = c.createRadialGradient(x, y, 30, x, y, 92); g.addColorStop(0, "rgba(16,9,5,1)"); g.addColorStop(.32, "rgba(30,15,7,.95)"); g.addColorStop(.6, "rgba(74,42,16,.62)"); g.addColorStop(1, "rgba(96,62,28,0)"); wet(() => { c.fillStyle = g; c.fillRect(0, 0, W, H); }); for (let i = 0; i < 9; i++) blob(x + r(-22, 22), y + r(-20, 20), r(12, 25), 1, "#060403"); for (let i = 0; i < 30; i++) blob(x + r(-52, 52), y + r(-48, 48), r(1, 4), 1, rnd() < .5 ? "#0a0705" : "rgba(120,84,48,.6)"); },
      olhos() { c.strokeStyle = "rgba(226,220,204,.95)"; for (const x of [PX + 35, PX + 66]) for (let i = 0; i < 15; i++) { c.lineWidth = r(1.2, 3.2); c.beginPath(); c.moveTo(x + r(-19, 19), PY + 55 + r(-12, 12)); c.lineTo(x + r(-19, 19), PY + 55 + r(-12, 12)); c.stroke(); } },
      furia() { c.lineCap = "round"; for (let i = 0; i < 60; i++) { const x = PX + 74 + r(-34, 34), y = PY + 62 + r(-34, 34), a = r(-.5, .5) + (rnd() < .35 ? 1.5 : 0), l = r(14, 34); c.strokeStyle = rnd() < .7 ? "rgba(222,215,198,.9)" : "rgba(14,12,12,.8)"; c.lineWidth = r(.8, 2.6); c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.quadraticCurveTo(x + r(-6, 6), y + r(-6, 6), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } },
      agua() { for (let i = 0; i < 12; i++) { const x = r(10, 190), y = r(50, 270), q = r(20, 56), g = c.createRadialGradient(x, y, q * .5, x, y, q); g.addColorStop(0, "rgba(190,182,158,.36)"); g.addColorStop(.86, "rgba(196,186,160,.3)"); g.addColorStop(.95, "rgba(84,60,32,.5)"); g.addColorStop(1, "rgba(84,60,32,0)"); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } },
      boca() { c.strokeStyle = "#0a0808"; c.lineWidth = 2.4; const y = PY + 95; c.beginPath(); c.moveTo(PX + 38, y); c.quadraticCurveTo(PX + 61, y + 5, PX + 84, y); c.stroke(); for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(PX + 40 + i * 6.1, y - 8); c.lineTo(PX + 42 + i * 6.1, y + 9); c.stroke(); } },
    };
    // O mesmo risco em todas as placas da Kai: três cortes e um que atravessa.
    const mark = () => { for (const [k, col, o] of [[1.9, "rgba(8,6,7,.7)", 1.4], [1, "#ded6c0", 0]]) for (const [a, b, d, e] of [[56, 22, 30, 112], [82, 14, 55, 122], [127, 18, 106, 116], [14, 114, 132, 80]]) for (let j = 0; j < 3; j++) { const q = (j - 1) * 1.5, n = 9; c.fillStyle = col; c.beginPath(); const at = (u, s) => { const wob = Math.sin(u * 23 + a + j) * .8, w = s * k * (.35 + 1.5 * Math.sin(Math.PI * Math.min(1, u * 1.12)) ** .6) * (j === 1 ? 1 : .4); return [PX + a + (d - a) * u + o + q + wob + w, PY + b + (e - b) * u + o + (j - 1) * 4]; }; for (let i = 0; i <= n; i++) c[i ? "lineTo" : "moveTo"](...at(i / n, 1)); for (let i = n; i >= 0; i--) c.lineTo(...at(i / n, -1)); c.fill(); } };
    const stamp = (text, x, y, turn, col, size = 27) => { c.save(); c.translate(x, y); c.rotate(turn); c.font = `900 ${size}px 'Special Gothic Condensed One'`; c.textAlign = "center"; const w = c.measureText(text).width; c.strokeStyle = c.fillStyle = col; c.lineWidth = 3; c.strokeRect(-w / 2 - 9, -size * .72, w + 18, size * 1.12); c.fillText(text, 0, size * .25); c.restore(); };
    const card = (n, { face, name, role, bands = "#2d5a49", dirt = 1, hurt = [], note, seal, kaiOne, blank }) => {
      c.save(); c.translate((n % 10) * W, Math.floor(n / 10) * H); c.beginPath(); c.rect(0, 0, W, H); c.clip();
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#cfc8b2"); g.addColorStop(1, "#aaa189"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = bands; c.fillRect(0, 0, W, 46); c.fillStyle = "rgba(255,255,255,.12)"; c.fillRect(0, 0, W, 3);
      c.fillStyle = "#e4dec8"; c.font = "900 31px 'Special Gothic Condensed One'"; c.textAlign = "left"; c.fillText("AETHER", 14, 34); c.font = "14px 'Special Gothic'"; c.textAlign = "right"; c.fillText(blank ? "" : kaiOne ? "PULSE" : "ACESSO", W - 14, 32);
      // Foto
      c.fillStyle = "#77827f"; c.fillRect(PX, PY, PW, PH);
      if (face) { c.save(); c.beginPath(); c.rect(PX, PY, PW, PH); c.clip(); c.filter = kaiOne ? "saturate(.5) sepia(.16) contrast(1.16) brightness(1) blur(.35px)" : "saturate(.3) sepia(.24) contrast(1.16) brightness(1) blur(.35px)"; const h = PW * 432 / 360; c.drawImage(face, PX, PY - (h - PH) * .3, PW, h); c.filter = "none"; c.globalCompositeOperation = "multiply";
        const v = c.createRadialGradient(PX + 74, PY + 62, 40, PX + 74, PY + 68, 104); v.addColorStop(0, "rgba(30,24,20,0)"); v.addColorStop(1, "rgba(24,20,18,.82)"); c.fillStyle = v; c.fillRect(PX, PY, PW, PH);
        // Impressora ruim: faixas e um banho desbotado.
        for (let y = 0; y < PH; y += 3) { c.fillStyle = `rgba(20,16,14,${r(0, .1)})`; c.fillRect(PX, PY + y, PW, 1.4); } c.globalCompositeOperation = "screen"; c.fillStyle = "rgba(58,46,34,.34)"; c.fillRect(PX, PY, PW, PH); c.restore(); }
      if (blank) { c.save(); c.beginPath(); c.rect(PX, PY, PW, PH); c.clip(); c.filter = "saturate(.4) sepia(.22) contrast(1.16)"; c.drawImage(faces[7], PX, PY - 12, PW, PW * 1.2); c.filter = "none"; const e = c.createRadialGradient(PX + 74, PY + 66, 8, PX + 74, PY + 66, 52); e.addColorStop(0, "#b39a88"); e.addColorStop(.72, "#a98f7d"); e.addColorStop(1, "rgba(150,122,104,0)"); c.save(); c.translate(PX + 74, PY + 66); c.scale(.78, 1.12); c.translate(-PX - 74, -PY - 66); c.fillStyle = e; c.fillRect(PX - 20, PY - 20, 200, 200); c.restore(); c.restore(); }
      for (let i = 0; i < 900; i++) { c.fillStyle = rnd() < .5 ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.08)"; c.fillRect(PX + r(0, PW), PY + r(0, PH), 1.5, 1.5); }
      c.strokeStyle = "rgba(20,24,22,.75)"; c.lineWidth = 2; c.strokeRect(PX, PY, PW, PH);
      // Texto
      c.fillStyle = "#1c211f"; c.textAlign = "left"; let size = 34; const font = () => (c.font = `900 ${size}px 'Special Gothic Condensed One'`); font(); while (c.measureText(name).width > PW + 6) { size--; font(); } c.fillText(name, PX - 2, 226); c.font = "15px 'Special Gothic'"; c.fillStyle = "#3b433f"; c.fillText(role, PX - 1, 244);
      let x = PX; while (x < PX + PW - 4) { const w = r(1, 4.5); c.fillStyle = "#1c211f"; c.fillRect(x, 252, w, 18); x += w + r(1.4, 4); }
      // Uso, sujeira e estrago
      for (let i = 0; i < 26 * dirt; i++) { const q = r(6, 34), dx = r(0, W), dy = r(0, H), k = c.createRadialGradient(dx, dy, 0, dx, dy, q); k.addColorStop(0, `rgba(48,34,18,${r(.05, .2)})`); k.addColorStop(1, "rgba(48,34,18,0)"); c.fillStyle = k; c.fillRect(dx - q, dy - q, q * 2, q * 2); }
      for (let i = 0; i < 16 * dirt; i++) { c.strokeStyle = rnd() < .5 ? "rgba(255,250,235,.3)" : "rgba(20,16,12,.28)"; c.lineWidth = r(.5, 1.4); const a = r(0, W), d = r(0, H); c.beginPath(); c.moveTo(a, d); c.lineTo(a + r(-46, 46), d + r(-30, 30)); c.stroke(); }
      if (kaiOne) mark(); for (const h of hurt) mess[h]();
      if (seal) stamp(seal[0], seal[2] ?? 104, seal[3] ?? 200, seal[4] ?? -.13, seal[1]);
      if (note) { c.save(); c.translate(100, 206); c.rotate(-.07); c.fillStyle = note[1] ?? "#101010"; c.font = `${note[2] ?? 40}px 'Covered By Your Grace'`; c.textAlign = "center"; c.fillText(note[0], 0, 0); c.restore(); }
      c.restore();
    };
    const F = faces, red = "rgba(150,20,15,.95)";
    [
      // 0-11: gente com nome
      { face: F[0], name: "NILO", role: "Manutenção", hurt: ["dedo"] }, { face: F[1], name: "ESTER", role: "Enfermagem", hurt: ["olhos"] }, { face: F[2], name: "DR. AURÉLIO", role: "Triagem", hurt: ["respingo"] }, { face: F[3], name: "JANAÍNA", role: "Paciente", bands: "#5c5142", hurt: ["agua"] }, { face: F[4], name: "RITA", role: "Elétrica", hurt: ["sangue"] },
      { face: F[5], name: "SAMUEL", role: "Laboratório", hurt: ["boca"] }, { face: F[6], name: "DONA IRACI", role: "Limpeza", note: ["não desce", "#1b2a63"] }, { face: F[7], name: "BIANCA", role: "Arquivo", hurt: ["olhos", "respingo"] }, { face: F[8], name: "ODAIR", role: "Segurança", bands: "#3a3f46", hurt: ["dedo", "respingo"] }, { face: F[9], name: "TOMÁS", role: "Paciente", bands: "#5c5142", seal: ["ÓBITO", red] },
      { face: F[11], name: "VÉRTICE-01", role: "Paciente", bands: "#5c5142", hurt: ["agua"], dirt: 1.6 }, { face: F[10], name: "CÍCERO", role: "Caldeiras", bands: "#3a3f46", hurt: ["sangue", "dedo"] },
      // 12-19: ninguém mais sabe quem era
      { face: F[1], name: "", role: "", hurt: ["furia"], dirt: 2 }, { face: F[3], name: "", role: "", hurt: ["queimado"], dirt: 2 }, { face: F[8], name: "", role: "", hurt: ["sangue", "sangue"], dirt: 2 }, { face: F[6], name: "", role: "", hurt: ["agua", "agua", "olhos"], dirt: 2 }, { face: F[5], name: "", role: "", bands: "#3a3f46", hurt: ["queimado", "respingo"], dirt: 2 }, { face: F[9], name: "", role: "", hurt: ["furia", "sangue"], bands: "#5c5142", dirt: 2 }, { face: F[4], name: "", role: "", hurt: ["olhos", "dedo"], dirt: 2, note: ["desculpa", "#5c0f0c"] }, { face: F[2], name: "", role: "", hurt: ["agua", "furia"], bands: "#3a3f46", dirt: 2 },
      // 20-25: as seis outras; 26: a de agora; 27: isca do Mímico
      ...[["SESSÃO 01", ["agua"]], ["SESSÃO 02", ["dedo"]], ["SESSÃO 03", ["respingo"]], ["SESSÃO 04", ["queimado"]], ["SESSÃO 05", ["sangue"]], ["SESSÃO 06", ["dedo", "respingo"]]].map(([role, hurt]) => ({ face: kaiFace, name: "KAI", role, hurt, kaiOne: true, bands: "#4a2338", seal: ["ENCERRADA", red, 138, 184, -.16, 23], dirt: 1.3 })),
      { face: kaiFace, name: "KAI", role: "EM USO", kaiOne: true, bands: "#4a2338", dirt: .2 }, { blank: true, name: "", role: "", dirt: .5 },
    ].forEach((x, n) => card(n, x));
    // 28: verso
    c.save(); c.translate(8 * W, 2 * H); c.fillStyle = "#9c947e"; c.fillRect(0, 0, W, H); c.fillStyle = "#171717"; c.fillRect(0, 34, W, 40); c.font = "15px 'Special Gothic'"; c.fillStyle = "#4b4a42"; ["Uso pessoal.", "Se achar este crachá,", "não devolva."].forEach((t, i) => c.fillText(t, 26, 120 + i * 22)); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(48,34,18,${r(.03, .15)})`; c.beginPath(); c.ellipse(r(0, W), r(0, H), r(4, 30), r(3, 18), r(0, 3), 0, 7); c.fill(); } c.restore();
    // Faixa de baixo: cordão, metal, plástico
    const strip = (x, w, f) => { c.save(); c.beginPath(); c.rect(x, 860, w, 164); c.clip(); c.translate(x, 860); f(w, 164); c.restore(); };
    strip(0, 512, (w, h) => { c.fillStyle = "#28483c"; c.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 5) { c.fillStyle = i % 10 ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.07)"; c.fillRect(i, 0, 2, h); } c.fillStyle = "#c9c6b6"; c.font = "900 62px 'Special Gothic Condensed One'"; c.fillText("AETHER   AETHER   ", 20, 104); for (let i = 0; i < 40; i++) blob(r(0, w), r(0, h), r(3, 22), .4, "rgba(30,20,12,.35)"); });
    strip(512, 256, (w, h) => { const g = c.createLinearGradient(0, 0, w, 0); ["#3c4144", "#a9aeae", "#5a6063", "#d2d4d0", "#4a4f52"].forEach((k, i) => g.addColorStop(i / 4, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    strip(768, 256, (w, h) => { c.fillStyle = "#1b2021"; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = "rgba(210,220,216,.12)"; c.beginPath(); const x = r(0, w), y = r(0, h); c.moveTo(x, y); c.lineTo(x + r(-40, 40), y + r(-20, 20)); c.stroke(); } });
    strip(1024, 256, (w, h) => { c.fillStyle = "#cfd2cc"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x += 12) { c.fillStyle = (x + y) / 12 % 2 ? "rgba(120,128,126,.35)" : "rgba(255,255,255,.3)"; c.fillRect(x, y, 11, 11); } });
    return S.toDataURL("image/png");
  }, { people, kai, first });
  const png = Buffer.from(url.split(",")[1], "base64"); await sharp(png).webp({ quality: 84 }).toFile(out); await sharp(png).extract({ left: 0, top: 0, width: 2000, height: 840 }).png().toFile(prev); console.log(fs.statSync(out).size); await b.close();
})();
