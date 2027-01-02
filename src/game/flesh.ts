import * as T from "three";
import { skin, tan } from "./pelt";
import { served } from "./served";
import { prefs } from "./settings";
import { expect, type Painted } from "./troupe";

/**
 * Acabamento do elenco humano (troupe.ts). Cada pessoa traz a própria pintura
 * (tools/turma/jogo.mjs): uma folha de cor e uma de relevo. O relevo traz também
 * a aspereza (azul) e quanto é pele (transparência); nos fios de cabelo, a folha
 * inteira é o recorte deles. Uma pessoa inteira é uma chamada de desenho.
 *
 * `kind.x`: 12 pintado, 13 fio recortado, 14 olho, 8 olho direito e 9 esquerdo de
 * quem pode acender a íris, 7 luz da roupa. `tint` é a luz que chega ali, em raiz
 * quadrada, e `tint.a`, o quanto é metal.
 */
export interface Mood {
  /** Cor da íris acesa e força (0 apaga e volta o olho de gente). */
  right: T.Vector4;
  left: T.Vector4;
  /** Multiplica a pele: palidez de quem está dormindo ou morto. */
  skin: T.Color;
  /** Luzes da roupa: a fresta do capacete. */
  lamp: T.Color;
}
/**
 * A luz de cada lâmpada, em cima do material mais simples do Three. Cada uma só
 * soma cor e direção; o brilho é um por pixel, na direção que mais pesou. Numa
 * placa integrada, um brilho por lâmpada custava 4 ms com um braço de perto.
 */
const direct = `${T.ShaderChunk.lights_lambert_pars_fragment}
void fDirect(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
 float nl = dot(fSoft, directLight.direction);
 reflectedLight.directDiffuse += directLight.color * saturate(nl * fSoak.rgb + 1. - fSoak.rgb);
 vec3 c = directLight.color * saturate(nl);
 reflectedLight.directSpecular += c; fFrom += directLight.direction * (c.r + c.g + c.b);
}
#undef RE_Direct
#define RE_Direct fDirect`;
/** GGX aproximado dos jogos de celular, na luz somada. */
const shine = `vec3 fL = normalize(fFrom + 1e-6), fH = normalize(fL + geometryViewDir);
 float fNh = saturate(dot(normal, fH)), fLh = saturate(dot(fL, fH)), fD = fNh * fNh * (fA2 - 1.) + 1.00001;
 reflectedLight.directDiffuse = RECIPROCAL_PI * (reflectedLight.directDiffuse * diffuseColor.rgb
  + reflectedLight.directSpecular * fShine * (fA2 / (fD * fD * max(.1, fLh * fLh) * fWide)));
#include <aomap_fragment>`;
interface Picture {
  colour: { value: T.Texture };
  relief: { value: T.Texture };
}
const dot = (...rgb: number[]) => {
    const map = new T.DataTexture(new Uint8Array([...rgb, 255]), 1, 1);
    map.needsUpdate = true;
    return map;
  },
  pictures = new Map<Painted, Picture>(),
  /** A cópia acordada no leito é a mesma que fica em pé. */
  sheet = (who: Painted): Painted => (who === "waker" ? "copy" : who);
/** As duas folhas de alguém, buscadas uma vez só; até chegarem, um cinza liso. */
function picture(one: Painted): Picture {
  const who = sheet(one);
  let held = pictures.get(who);
  if (held) return held;
  const fresh: Picture = {
      colour: { value: dot(70, 62, 56) },
      relief: { value: dot(128, 128, 200) },
    },
    bring = async (file: string, into: { value: T.Texture }, space: T.ColorSpace) => {
      const small = prefs().textures === "low",
        // Aberta fora da linha principal: a imagem grande não prende o jogo.
        image = await new T.ImageBitmapLoader()
          .setOptions({
            premultiplyAlpha: "none",
            colorSpaceConversion: "none",
            ...(small && { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: "high" }),
          })
          .loadAsync(served(`cast/${file}.webp`)),
        map = new T.Texture(image);
      map.flipY = false;
      map.colorSpace = space;
      map.generateMipmaps = true;
      map.minFilter = T.LinearMipmapLinearFilter;
      map.anisotropy = small ? 1 : 4;
      map.needsUpdate = true;
      into.value = map;
    };
  pictures.set(who, (held = fresh));
  if (typeof createImageBitmap !== "undefined")
    expect(
      Promise.all([
        bring(who, fresh.colour, T.SRGBColorSpace),
        bring(`${who}-relevo`, fresh.relief, T.NoColorSpace),
      ]).catch((e) => console.warn("Elenco:", e)),
    );
  return held;
}
/**
 * Solta da placa as folhas de quem não está em cena. Se a pessoa voltar, a imagem
 * sobe de novo sozinha.
 */
export function unload(stay: readonly Painted[] = []) {
  const keep = new Set(stay.map(sheet));
  for (const [who, { colour, relief }] of pictures)
    if (!keep.has(who)) for (const map of [colour, relief]) map.value.dispose();
}
const shared = `varying vec2 fSpot; varying vec4 fSort; varying vec4 fLit;
`;
const vertex = `attribute vec4 tint; attribute vec2 kind; attribute vec2 spot;
uniform vec4 eyeRight; uniform vec4 eyeLeft; uniform vec3 lamp;
${shared}`;
const choose = `#include <begin_vertex>
 int fK = int(kind.x * 255. + .5); fSpot = spot;
 // Fio, olho, luz que chega ali e o quanto é metal.
 fSort = vec4(float(fK == 13), float(fK == 14 || fK == 8 || fK == 9), tint.r * tint.r, tint.a);
 // O que acende: a íris, com cor e força; a fresta do capacete, com força negativa.
 fLit = fK == 8 ? eyeRight : fK == 9 ? eyeLeft : fK == 7 ? vec4(lamp, -1.) : vec4(0.);`;
const head = `uniform sampler2D fPicture; uniform sampler2D fRelief; uniform sampler2D npSkin; uniform vec3 pallor;
${shared}vec4 fSoak; vec3 fGlow; vec4 fN; float fSkin; vec3 fSoft; vec3 fFrom = vec3(0.); vec3 fShine; float fA2; float fWide;
`;
/** Íris acesa: um anel em volta da pupila, na folha de olho que todos dividem. */
const glow = `
 // Centro e raio da íris, medidos no quarto da folha em que fica o rosto.
 vec2 fEye = fSpot * 2. - vec2(.2635, .0672); float fFar = length(fEye);
 float fRing = smoothstep(.0245, .019, fFar) * smoothstep(.0072, .0095, fFar) * max(0., fLit.a);
 fRing *= .55 + .45 * smoothstep(.007, .016, fFar) + .12 * sin(atan(fEye.y, fEye.x) * 23.);
 fGlow = fLit.rgb * fRing * 1.5 + fLit.rgb * max(0., -fLit.a) * fC * smoothstep(.12, .45, max(fC.r, max(fC.g, fC.b))) * 2.6;
 fC *= 1. - .8 * min(1., fRing);`;
const paint = `#include <color_fragment>
 fN = texture2D(fRelief, fSpot);
 // Recorte do fio. De longe a folha embaça e o fio sumiria: o corte afrouxa junto.
 vec2 fU = fSpot * 2048.; float fMip = max(0., .5 * log2(max(dot(dFdx(fU), dFdx(fU)), dot(dFdy(fU), dFdy(fU)))));
 float fHair = fN.g * (1. + .2 * fMip); fHair = (fHair - .5) / max(fwidth(fHair), .06) + .5;
 diffuseColor.a = mix(1., clamp(fHair, 0., 1.), fSort.x);
 if (diffuseColor.a < .1) discard;
 vec3 fPore = texture2D(npSkin, fSpot * 19.).rgb;
 fSkin = saturate(fN.a * 2. - 1.) * (1. - fSort.x) * (1. - fSort.y);
 vec3 fC = texture2D(fPicture, fSpot).rgb * diffuse * mix(vec3(1.), pallor, fSkin) * (.6 + .27 * fSort.z);
 fC *= 1. - .1 * fSkin * fPore.b;${glow}
 float fM = fSort.w; float fR = mix(mix(fN.b, fN.b * .6 + .1 + .16 * fPore.b, fSkin), .74, fSort.x);
 fR = clamp(mix(fR, .16, fSort.y), .14, 1.);
 // Pano também deixa a luz dar a volta: barra e gola finas não viram um risco preto.
 fSoak = vec4(mix(vec3(mix(.84, 1., fSort.w)), vec3(.86, .94, .955), fSkin), 0.);
 diffuseColor.rgb = fC * (1. - fM);
 // Cabelo e vão escuro quase não brilham: sem isso o preto vira cinza na lanterna.
 float fDim = mix(.25, 1., smoothstep(0., .07, dot(fC, vec3(.3, .59, .11))));
 fShine = mix(vec3(.038 * max(fDim, max(fSkin, fSort.y)) * (1. - .5 * fSort.x)), fC, fM); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;
/**
 * Atrás de vidro e água turva não se vê poro, relevo nem fio solto: fica só a
 * cor, e o pixel custa bem menos.
 */
const murky = `#include <color_fragment>
 vec3 fC = texture2D(fPicture, fSpot).rgb * diffuse * pallor * (.6 + .27 * fSort.z);
 float fR = mix(.62, .2, fSort.y); fGlow = vec3(0.); fSoak = vec4(.86, .94, .955, 0.);
 diffuseColor.rgb = fC; fShine = vec3(.038); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;
const relievo = `#include <normal_fragment_maps>
 // O fio recebe luz pela cabeleira, seja qual for o lado da folha.
 normal *= mix(1., faceDirection, fSort.x);
 // Ponto visto de lado demais: a normal nunca aponta para longe de quem olha.
 vec3 fSee = normalize(vViewPosition); normal = normalize(normal + fSee * max(0., .12 - dot(normal, fSee)));
 vec3 fFlat = normal, X = dFdx(vViewPosition), Y = dFdy(vViewPosition), R = cross(normal, Y), S = cross(X, normal);
 float D = -dot(X, R);
 // O relevo vem no espaço da folha; as derivadas dizem para que lado ela corre.
 vec2 fU0 = dFdx(fSpot), fU1 = dFdy(fSpot);
 vec3 fT = R * fU0.x + S * fU1.x, fB = R * fU0.y + S * fU1.y;
 float fFit = abs(D) * inversesqrt(max(max(dot(fT, fT), dot(fB, fB)), 1e-30));
 vec2 fE = (fN.rg * 2. - 1.004) * (1. - fSort.x);
 fE = vec2(-fE.x, fE.y) / sqrt(max(.1, 1. - dot(fE, fE))) * 1.15 + (fPore.rg - .5) * .5 * fSkin;
 normal = normalize(abs(D) * normal - sign(D) * fFit * (fE.x * fT + fE.y * fB));
 fSoft = normalize(mix(normal, fFlat, .15 + .3 * fSkin));`;
/** Gola, queixo e dobra recebem menos da luz que vem de todo lado. */
const shade = "reflectedLight.indirectDiffuse *= fSort.z;\n ";

/**
 * Material de uma pessoa. `also` acrescenta algo ao programa (a mão do crachá)
 * e `plain` deixa só a cor em quem é visto através da água.
 */
export function flesh(also?: {
  key: string;
  patch(s: T.WebGLProgramParametersWithUniforms): void;
}, plain = false, who: Painted = "kai") {
  expect(tan());
  const { colour, relief } = picture(who);
  const mood: Mood = {
      right: new T.Vector4(),
      left: new T.Vector4(),
      skin: new T.Color(1, 1, 1),
      lamp: new T.Color(1, 1, 1),
    },
    // Dois lados: de perto a câmera corta a manga, e sem avesso ali fica um buraco.
    material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  // Com amostras extras por pixel, a borda do fio sai suave em vez de serrilhada.
  material.alphaToCoverage = !plain;
  material.customProgramCacheKey = () => "flesh" + (plain ? "-plain" : "") + (also?.key ?? "");
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      fPicture: colour,
      fRelief: relief,
      npSkin: skin,
      eyeRight: { value: mood.right },
      eyeLeft: { value: mood.left },
      pallor: { value: mood.skin },
      lamp: { value: mood.lamp },
    });
    s.vertexShader = vertex + s.vertexShader.replace("#include <begin_vertex>", choose);
    s.fragmentShader = (head + s.fragmentShader)
      .replace("#include <color_fragment>", plain ? murky : paint)
      .replace("#include <normal_fragment_maps>", plain ? "vec3 fFlat = normal; fSoft = normal;" : relievo)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += fGlow;")
      .replace("#include <lights_lambert_pars_fragment>", direct)
      .replace("#include <aomap_fragment>", shade + shine)
      .replace(
        "#include <opaque_fragment>",
        ` // Contorno: a luz do ambiente raspa na borda, na medida em que há ambiente.
 float fEdge = pow(1. - clamp(dot(fFlat, geometryViewDir), 0., 1.), 3.2);
 outgoingLight += ambientLightColor * fEdge * (.35 + .65 * clamp(fSoft.y * .5 + .6, 0., 1.)) * (.05 + fC * .8);
 #include <opaque_fragment>`,
      );
    also?.patch(s);
  };
  return { material, mood };
}
