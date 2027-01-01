// Oficina de malha da turma: lê a pessoa como lista de triângulos, arredonda, junta peças novas e grava de volta no mesmo esqueleto.
// Aqui dentro tudo está em cm, com Y para cima e a pessoa olhando para +Z (direita dela em −X).
// vértice: { p:[x,y,z], n:[x,y,z], u:[u,v], w:{osso:peso}, m:Float32Array(formas*3)|null }   triângulo: { v:[a,b,c], mat:"head" }
export const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], menos = (a, b) => soma(a, b, -1), vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], tam = (a) => Math.hypot(...a), unit = (a) => vezes(a, 1 / (tam(a) || 1));
export const mistura = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), limite = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = limite((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const chave = (p) => `${Math.round(p[0] * 500)},${Math.round(p[1] * 500)},${Math.round(p[2] * 500)}`;
const paraCima = (p) => [p[0], p[2], -p[1]], paraMalha = (p) => [p[0], -p[2], p[1]];
/** Sorteio repetível: o boneco sai igual toda vez. */
export const sorteio = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

/** Lê a pessoa. filtro(nomeDoMaterial) escolhe o que vem. */
export function ler(doc, filtro = () => true) {
  const no = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getSkin()), malha = no.getMesh(), ossos = no.getSkin().listJoints().map((j) => j.getName()), formas = malha.getExtras().targetNames, tris = [];
  for (const pr of malha.listPrimitives()) {
    const mat = pr.getMaterial().getName(); if (!filtro(mat)) continue;
    const P = pr.getAttribute("POSITION"), N = pr.getAttribute("NORMAL"), U = pr.getAttribute("TEXCOORD_0"), J = pr.getAttribute("JOINTS_0"), W = pr.getAttribute("WEIGHTS_0"), M = pr.listTargets().map((t) => t.getAttribute("POSITION")), ix = pr.getIndices(), total = ix ? ix.getCount() : P.getCount(), memo = new Map(), feito = new Map(), e = [], f = [];
    const pega = (i) => {
      if (feito.has(i)) return feito.get(i);
      const p = paraCima(P.getElement(i, [])), n = paraCima(N.getElement(i, [])), u = U.getElement(i, []), k = chave(p) + "|" + n.map((x) => Math.round(x * 50)) + "|" + u.map((x) => Math.round(x * 8192)); let v = memo.get(k);
      if (!v) { const w = {}; J.getElement(i, e); W.getElement(i, f); e.forEach((j, q) => { if (f[q] > 0.002) w[ossos[j]] = (w[ossos[j]] ?? 0) + f[q]; }); const m = new Float32Array(M.length * 3); let tem = 0; M.forEach((a, q) => { const d = paraCima(a.getElement(i, [])); for (let x = 0; x < 3; x++) { if (Math.abs(d[x]) > 0.002) tem = 1; m[q * 3 + x] = d[x]; } }); v = { p, n: unit(n), u, w, m: tem ? m : null }; memo.set(k, v); }
      feito.set(i, v); return v;
    };
    for (let t = 0; t < total; t += 3) { const v = [0, 1, 2].map((q) => pega(ix ? ix.getScalar(t + q) : t + q)); if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2]) tris.push({ v, mat }); }
  }
  return { tris, formas, ossos };
}
/** Onde cada osso está (cm), na pose de descanso. */
export const ondeOssos = (doc) => Object.fromEntries(doc.getRoot().listSkins()[0].listJoints().map((j) => [j.getName(), j.getWorldTranslation().map((x) => x * 100)]));
export const vertices = (tris) => [...new Set(tris.flatMap((t) => t.v))];
export const mover = (tris, f) => { for (const v of vertices(tris)) { const r = f(v.p, v); if (r) v.p = r; } return tris; };
/** Ombros mais largos: afasta os braços do corpo `cm` de cada lado (osso, pele e malha juntos). Os gestos continuam valendo, só com mais espaço no quadril. */
export function alargarOmbros(doc, tris, cm) {
  const pele = doc.getRoot().listSkins()[0], js = pele.listJoints(), ib = pele.getInverseBindMatrices(), m = [], lado = (o) => /_L_(UpperArm|Forearm|Hand|Finger)/.test(o) ? 1 : /_R_(UpperArm|Forearm|Hand|Finger)/.test(o) ? -1 : 0;
  js.forEach((j, i) => { const s = lado(j.getName()); if (!s) return; ib.getElement(i, m); for (let r = 0; r < 4; r++) m[12 + r] -= m[r] * s * cm; ib.setElement(i, m);
    if (/UpperArm$/.test(j.getName())) { const w = j.getParentNode().getWorldMatrix(), e = 1 / (w[0] ** 2 + w[1] ** 2 + w[2] ** 2), d = (s * cm) / 100, t = j.getTranslation(); j.setTranslation([t[0] + w[0] * d * e, t[1] + w[4] * d * e, t[2] + w[8] * d * e]); } });
  for (const v of vertices(tris)) { let k = 0; for (const o in v.w) k += v.w[o] * lado(o); v.p = [v.p[0] + k * cm, v.p[1], v.p[2]]; }
}
/** Ilhas de triângulos ligados por posição (boné, aba, olho, dente… vêm soltos). */
export function ilhas(tris, porUv = false) {
  const pai = new Map(), raiz = (k) => { while (pai.get(k) !== k) { pai.set(k, pai.get(pai.get(k))); k = pai.get(k); } return k; }, id = (v) => porUv ? v : chave(v.p);
  for (const t of tris) { const k = t.v.map(id); k.forEach((x) => pai.has(x) || pai.set(x, x)); pai.set(raiz(k[1]), raiz(k[0])); pai.set(raiz(k[2]), raiz(k[0])); }
  const g = new Map(); for (const t of tris) { const r = raiz(id(t.v[0])); g.has(r) || g.set(r, []); g.get(r).push(t); } return [...g.values()].sort((a, b) => b.length - a.length);
}
const juntaPesos = (a, b, k = 0.5) => { const w = {}; for (const o in a) w[o] = (w[o] ?? 0) + a[o] * (1 - k); for (const o in b) w[o] = (w[o] ?? 0) + b[o] * k; return w; };
const meio = (a, b, d) => { let m = null; if (a.m || b.m) { const n = (a.m ?? b.m).length; m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = ((a.m?.[i] ?? 0) + (b.m?.[i] ?? 0)) / 2; } return { p: soma(vezes(soma(a.p, b.p), 0.5), d), n: unit(soma(a.n, b.n)), u: [(a.u[0] + b.u[0]) / 2, (a.u[1] + b.u[1]) / 2], w: juntaPesos(a.w, b.w), m }; };
/** Arredonda só onde a quina aparece: parte a aresta cuja curva (pelas normais) se afasta mais que `folga` cm da reta. Sem frestas entre vizinhos.
 *  pode(tri) limita a área; fora dela o triângulo só é cortado para acompanhar o vizinho. */
export function arredondar(tris, { folga = 0.04, voltas = 2, pode = () => true, minimo = 0.5, forca = 1 } = {}) {
  for (let volta = 0; volta < voltas; volta++) {
    const A = new Map(), ka = (a, b) => { const x = chave(a.p), y = chave(b.p); return x < y ? x + "/" + y : y + "/" + x; };
    for (const t of tris) for (let i = 0; i < 3; i++) { const a = t.v[i], b = t.v[(i + 1) % 3], k = ka(a, b), d = menos(b.p, a.p), w0 = dot(d, a.n), w1 = -dot(d, b.n), c = vezes(soma(vezes(a.n, w0), vezes(b.n, w1)), -forca / 8); let x = A.get(k); if (!x) A.set(k, (x = { d: [0, 0, 0], n: 0, quer: false, l: tam(d) })); x.d = soma(x.d, c); x.n++; if (pode(t)) x.quer = true; }
    for (const x of A.values()) { x.d = vezes(x.d, 1 / x.n); const m = tam(x.d); if (m > x.l * 0.16) x.d = vezes(x.d, (x.l * 0.16) / m); x.corta = x.quer && m > folga && x.l > minimo; }
    const memo = new Map(), id = new Map(), num = (v) => id.get(v) ?? (id.set(v, id.size), id.size - 1), M = (a, b) => { const x = num(a), y = num(b), k = x < y ? x + "_" + y : y + "_" + x; let v = memo.get(k); if (!v) memo.set(k, (v = meio(a, b, A.get(ka(a, b)).d))); return v; }, novo = [];
    for (const t of tris) {
      const c = [0, 1, 2].map((i) => A.get(ka(t.v[i], t.v[(i + 1) % 3])).corta), n = c.filter(Boolean).length, poe = (...v) => novo.push({ ...t, v }); if (!n) { novo.push(t); continue; }
      const g = n === 1 ? c.indexOf(true) : n === 2 ? (c.indexOf(false) + 1) % 3 : 0, a = t.v[g], b = t.v[(g + 1) % 3], d = t.v[(g + 2) % 3];
      if (n === 1) { const m = M(a, b); poe(a, m, d); poe(m, b, d); }
      else if (n === 2) { const m = M(a, b), q = M(b, d); poe(m, b, q); if (tam(menos(m.p, d.p)) < tam(menos(a.p, q.p))) { poe(a, m, d); poe(m, q, d); } else { poe(a, m, q); poe(a, q, d); } }
      else { const m = M(a, b), q = M(b, d), r = M(d, a); poe(a, m, r); poe(m, b, q); poe(r, q, d); poe(m, q, r); }
    }
    tris = novo;
  }
  return tris;
}
/** Refaz as normais; quina maior que `grau` continua viva. */
export function normais(tris, grau = 60) {
  const C = new Map(), lim = Math.cos((grau * Math.PI) / 180);
  for (const t of tris) { const c = cruz(menos(t.v[1].p, t.v[0].p), menos(t.v[2].p, t.v[0].p)); t.f = c; for (const v of t.v) { const k = chave(v.p); C.has(k) || C.set(k, []); C.get(k).push(c); } }
  const memo = new Map();
  for (const t of tris) { const f = unit(t.f); t.v = t.v.map((v) => { let s = [0, 0, 0]; for (const c of C.get(chave(v.p))) if (dot(unit(c), f) > lim) s = soma(s, c); s = unit(s); const k = s.map((x) => Math.round(x * 40)).join(); memo.has(v) || memo.set(v, new Map()); const g = memo.get(v); g.has(k) || g.set(k, { ...v, n: s }); return g.get(k); }); delete t.f; }
  return tris;
}
/** Grade de pontos (linhas × colunas) vira superfície. ponto(i,j) -> {p,u,w}. fechaJ: a última coluna encosta na primeira. */
export function superficie(mat, li, co, ponto, { vira = false } = {}) {
  const g = Array.from({ length: li + 1 }, (_, i) => Array.from({ length: co + 1 }, (_, j) => ({ n: [0, 1, 0], m: null, ...ponto(i / li, j / co, i, j) }))), t = [];
  for (let i = 0; i < li; i++) for (let j = 0; j < co; j++) { const a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; for (const v of [[a, b, c], [a, c, d]]) { if (vira) v.reverse(); if (tam(cruz(menos(v[1].p, v[0].p), menos(v[2].p, v[0].p))) > 1e-5) t.push({ v, mat }); } }
  return t;
}
/** Curva lisa por pontos de controle (Catmull-Rom centrípeta simplificada). */
export function curva(pts, fecha = false) { const n = pts.length, P = (i) => fecha ? pts[((i % n) + n) % n] : pts[limite(i, 0, n - 1)], s = fecha ? n : n - 1; return (t) => { const x = limite(t) * s, i = Math.min(Math.floor(x), s - 1), f = x - i, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); }; }
/** Peso de pele mais próximo da roupa/pele já existente: a peça nova acompanha o corpo. */
export function copiarPesos(alvo, fonte, { k = 4, so } = {}) {
  const vs = vertices(fonte); for (const v of vertices(alvo)) { const perto = []; for (const q of vs) { const d = (q.p[0] - v.p[0]) ** 2 + (q.p[1] - v.p[1]) ** 2 + (q.p[2] - v.p[2]) ** 2; if (perto.length < k || d < perto[perto.length - 1][0]) { perto.push([d, q]); perto.sort((a, b) => a[0] - b[0]); if (perto.length > k) perto.pop(); } } const w = {}; let s = 0; for (const [d, q] of perto) { const f = 1 / (d + 0.05); s += f; for (const o in q.w) if (!so || so(o)) w[o] = (w[o] ?? 0) + q.w[o] * f; } for (const o in w) w[o] /= s; v.w = w; }
  return alvo;
}
/** Procura o ponto da malha mais próximo de p na direção d (raio). Devolve {p,n,t} ou null. */
export function raio(tris, o, d, { fundo = false } = {}) {
  let melhor = null; for (const t of tris) { const [a, b, c] = t.v, e1 = menos(b.p, a.p), e2 = menos(c.p, a.p), h = cruz(d, e2), q = dot(e1, h); if (Math.abs(q) < 1e-9) continue; const s = menos(o, a.p), u = dot(s, h) / q; if (u < -1e-4 || u > 1.0001) continue; const k = cruz(s, e1), v = dot(d, k) / q; if (v < -1e-4 || u + v > 1.0001) continue; const l = dot(e2, k) / q; if (l < 0 || (melhor && (fundo ? l < melhor.t : l > melhor.t))) continue; melhor = { t: l, p: soma(o, d, l), n: unit(soma(soma(vezes(a.n, 1 - u - v), b.n, u), c.n, v)), tri: t, uv: [a.u[0] * (1 - u - v) + b.u[0] * u + c.u[0] * v, a.u[1] * (1 - u - v) + b.u[1] * u + c.u[1] * v] }; } return melhor;
}

/** Troca a malha da pessoa pelas listas dadas. Quem tem forma de rosto vai para "rosto"; o resto fica em "corpo", sem formas. */
export function escrever(doc, tris, formas, { rosto = ["head", "opacity"] } = {}) {
  const raiz = doc.getRoot(), no = raiz.listNodes().find((n) => n.getMesh() && n.getSkin()), pele = no.getSkin(), idx = new Map(pele.listJoints().map((j, i) => [j.getName(), i])), buf = raiz.listBuffers()[0], velha = no.getMesh(), falta = new Set();
  const atr = (tipo, arr) => doc.createAccessor().setType(tipo).setArray(arr).setBuffer(buf), malhas = { corpo: doc.createMesh("corpo"), rosto: doc.createMesh("rosto").setExtras({ targetNames: formas }).setWeights(formas.map(() => 0)) };
  for (const mat of [...new Set(tris.map((t) => t.mat))]) {
    const ts = tris.filter((t) => t.mat === mat), vs = vertices(ts), num = new Map(vs.map((v, i) => [v, i])), n = vs.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
    vs.forEach((v, i) => { P.set(paraMalha(v.p), i * 3); N.set(paraMalha(unit(v.n)), i * 3); U.set(v.u, i * 2); const e = Object.entries(v.w).filter(([o]) => idx.has(o) || (falta.add(o), false)).sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((x, y) => x + y[1], 0) || 1; e.forEach(([o, w], q) => { J[i * 4 + q] = idx.get(o); W[i * 4 + q] = w / s; }); });
    let m = raiz.listMaterials().find((x) => x.getName() === mat); if (!m) m = doc.createMaterial(mat).setRoughnessFactor(0.8).setMetallicFactor(0);
    const pr = doc.createPrimitive().setMaterial(m).setIndices(atr("SCALAR", new Uint32Array(ts.flatMap((t) => t.v.map((v) => num.get(v)))))).setAttribute("POSITION", atr("VEC3", P)).setAttribute("NORMAL", atr("VEC3", N)).setAttribute("TEXCOORD_0", atr("VEC2", U)).setAttribute("JOINTS_0", atr("VEC4", J)).setAttribute("WEIGHTS_0", atr("VEC4", W));
    const ehRosto = rosto.includes(mat);
    if (ehRosto) formas.forEach((f, q) => { const D = new Float32Array(n * 3); vs.forEach((v, i) => v.m && D.set(paraMalha([v.m[q * 3], v.m[q * 3 + 1], v.m[q * 3 + 2]]), i * 3)); pr.addTarget(doc.createPrimitiveTarget(f).setAttribute("POSITION", atr("VEC3", D))); });
    malhas[ehRosto ? "rosto" : "corpo"].addPrimitive(pr); console.log("  ", mat, ts.length, "triângulos", n, "vértices");
  }
  if (falta.size) console.log("  ossos que não existem aqui:", [...falta].join());
  no.setMesh(malhas.corpo).setName("corpo"); const no2 = doc.createNode("rosto").setMesh(malhas.rosto).setSkin(pele).setMatrix(no.getMatrix()); no.getParentNode().addChild(no2); velha.dispose();
  for (const m of raiz.listMaterials()) if (!tris.some((t) => t.mat === m.getName())) m.dispose();
  console.log("  total", tris.length, "triângulos");
}
