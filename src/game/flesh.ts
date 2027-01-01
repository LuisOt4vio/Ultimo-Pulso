import * as T from "three";
import { skin, tan, wear } from "./pelt";
import { served } from "./served";
import { prefs } from "./settings";
import { DRAWN, expect, type Role } from "./troupe";

/**
 * Acabamento do elenco humano (troupe.ts): pele, cabelo, pano, couro e metal em
 * um material só, com as mesmas texturas dos Firewalls (dermis.ts) projetadas no
 * corpo. Uma pessoa inteira é uma chamada de desenho.
 *
 * `kind.x`: 0 pele, 1 cabelo, 2 cabelo preso, 3 pano, 4 couro, 5 metal, 6 olho,
 * 7 luz, 8 íris direita, 9 íris esquerda. A turma do multiplayer tem acabamento
 * próprio, no fim do arquivo: 12 pintado, 13 fio recortado e 14 olho. `tint` é cor em raiz quadrada; `tint.a`
 * é o quanto é metal ou, na íris, o desenho do brilho.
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
 * O que muda de um acabamento para outro sai do vértice. Assim o pixel não tem
 * nenhum desvio e cabe no ritmo cheio de uma placa integrada.
 */
const shared = `varying vec4 fTint; varying vec3 fGrain; varying vec3 fW; varying vec4 fWorn;
varying vec4 fTone; varying vec4 fRub; varying vec4 fSoak; varying vec3 fGlow;
`;
const vertex = `attribute vec4 tint; attribute vec2 kind;
uniform vec4 eyeRight; uniform vec4 eyeLeft; uniform vec3 pallor; uniform vec3 lamp;
${shared}`;
const choose = `#include <begin_vertex>
 int fK = int(kind.x * 255. + .5); vec2 fS = vec2(16., 2.2);
 float fZoom = 5.5; fTint = tint; fGlow = vec3(0.);
 // Embebe: quanto a luz entra além da sombra (1 é nada). Tom: base, mancha, risco e relevo. Aspereza: poro, mancha, risco e base.
 fTone = vec4(1., 0., 0., 0.); fRub = vec4(0.); fSoak = vec4(1., 1., 1., 0.);
 fW = normal * normal; fW *= fW; fW /= fW.x + fW.y + fW.z;
 if (fK == 0) {
  fZoom = 15.; fTint.rgb *= sqrt(pallor);
  fTone = vec4(.9, .18, 0., .2); fRub = vec4(-.25, 0., 0., .25); fSoak.rgb = vec3(.86, .94, .955);
 } else if (fK < 3) {
  fTone = vec4(.45, 0., 1., 0.); fRub = vec4(0., 0., -.3, .15); fSoak.rgb = vec3(.8);
 } else if (fK == 3) {
  fS = vec2(13., 15.); fTone = vec4(.8, .25, .078, .11); fRub = vec4(0., 0., .15, -.075);
 } else if (fK == 4) {
  fTone = vec4(.72, .5, 0., .55); fRub = vec4(0., -.3, 0., .15);
 } else if (fK == 5) {
  fZoom = 4.; fS = vec2(1.7); fTone = vec4(.75, .45, 0., .12); fSoak.a = 1.;
 } else if (fK == 7) {
  fGlow = tint.rgb * tint.rgb * 1.5 * lamp; fTone.x = .2;
 } else if (fK > 7) {
  vec4 e = fK == 8 ? eyeRight : eyeLeft;
  fGlow = mix(e.rgb * tint.a, vec3(1.), smoothstep(.75, 1., tint.a)) * 1.5 * e.a; fTone.x = 1. - .8 * e.a;
 }
 fRub.w += kind.y; fTone.w /= fZoom; fGrain = position * fZoom;
 fWorn = vec4(position.zy * (fK == 2 ? fS.yx : fS), position.xy * fS);`;
const head = `uniform sampler2D npSkin; uniform sampler2D npWear;
${shared}vec3 fSoft; vec3 fFrom = vec3(0.); vec3 fShine; float fA2; float fWide;
`;
const paint = `#include <color_fragment>
 vec4 fX = texture2D(npSkin, fGrain.yz), fY = texture2D(npSkin, fGrain.zx), fZ = texture2D(npSkin, fGrain.xy);
 vec2 fOld = texture2D(npWear, fWorn.xy).ga * fW.x + texture2D(npWear, fWorn.zw).ga * (1. - fW.x);
 vec3 fMark = vec3(fX.ba * fW.x + fY.ba * fW.y + fZ.ba * fW.z, fOld.y);
 fX.xy -= .5; fY.xy -= .5; fZ.xy -= .5;
 vec3 fLean = (vec3(0., fX.xy) * fW.x + vec3(fY.y, 0., fY.x) * fW.y + vec3(fZ.xy, 0.) * fW.z) * fTone.w;
 // Só o metal lasca: na quina gasta ele perde o brilho e escurece.
 float fChip = smoothstep(.45, .9, fOld.x) * fSoak.a, fM = fTint.a * fSoak.a * (1. - fChip * .6);
 vec3 fC = fTint.rgb * fTint.rgb * diffuse * (fTone.x + fTone.y * fMark.y + fTone.z * fMark.z) * (1. - .385 * fChip) + .006 * fChip;
 float fR = clamp(fRub.w + dot(fRub.xyz, fMark) + fChip * .3, .2, 1.);
 diffuseColor.rgb = fC * (1. - fM);
 // Do brilho: a cor, o quanto é fechado e a força para esse tanto.
 fShine = mix(vec3(.04), fC, fM); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;
const relief = `#include <normal_fragment_maps>
 vec3 fFlat = normal, X = dFdx(vViewPosition), Y = dFdy(vViewPosition), R = cross(normal, Y), S = cross(X, normal);
 float D = -dot(X, R);
 normal = normalize(abs(D) * normal - sign(D) * (dot(fLean, dFdx(fGrain)) * R + dot(fLean, dFdy(fGrain)) * S));
 fSoft = normalize(mix(normal, fFlat, .4));`;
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
/**
 * Atrás de vidro e água turva não se vê poro nem trama do pano: fica só a cor,
 * com o tom médio das texturas, e o pixel custa bem menos.
 */
const murky = `#include <color_fragment>
 vec3 fC = fTint.rgb * fTint.rgb * diffuse * (fTone.x + .5 * (fTone.y + fTone.z));
 float fR = clamp(fRub.w + .5 * (fRub.x + fRub.y + fRub.z), .2, 1.);
 diffuseColor.rgb = fC; fShine = vec3(.04); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;

// --------------------------------------------------------------------- A turma
/**
 * Gente com textura de gente (tools/turma/jogo.mjs): uma folha de cor e uma de
 * relevo por pessoa. O relevo traz também a aspereza (azul) e quanto é pele
 * (transparência); nos fios de cabelo, a folha inteira é o recorte deles.
 */
interface Picture {
  colour: { value: T.Texture };
  relief: { value: T.Texture };
}
const dot = (...rgb: number[]) => {
    const map = new T.DataTexture(new Uint8Array([...rgb, 255]), 1, 1);
    map.needsUpdate = true;
    return map;
  },
  pictures = new Map<Role, Picture>();
/** As duas folhas de alguém, buscadas uma vez só; até chegarem, um cinza liso. */
function picture(who: Role): Picture {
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
const crewShared = `varying vec2 fSpot; varying vec4 fSort;
`;
const crewVertex = `attribute vec4 tint; attribute vec2 kind; attribute vec2 spot;
${crewShared}`;
const crewChoose = `#include <begin_vertex>
 int fK = int(kind.x * 255. + .5); fSpot = spot;
 // Fio, olho, luz que chega ali e o quanto é metal.
 fSort = vec4(float(fK == 13), float(fK == 14), tint.r * tint.r, tint.a);`;
const crewHead = `uniform sampler2D fPicture; uniform sampler2D fRelief; uniform sampler2D npSkin; uniform vec3 pallor;
${crewShared}vec4 fSoak; vec4 fN; float fSkin; vec3 fSoft; vec3 fFrom = vec3(0.); vec3 fShine; float fA2; float fWide;
`;
const crewPaint = `#include <color_fragment>
 fN = texture2D(fRelief, fSpot);
 // Recorte do fio. De longe a folha embaça e o fio sumiria: o corte afrouxa junto.
 vec2 fU = fSpot * 2048.; float fMip = max(0., .5 * log2(max(dot(dFdx(fU), dFdx(fU)), dot(dFdy(fU), dFdy(fU)))));
 float fHair = fN.g * (1. + .2 * fMip); fHair = (fHair - .5) / max(fwidth(fHair), .06) + .5;
 diffuseColor.a = mix(1., clamp(fHair, 0., 1.), fSort.x);
 if (diffuseColor.a < .1) discard;
 vec3 fPore = texture2D(npSkin, fSpot * 19.).rgb;
 fSkin = saturate(fN.a * 2. - 1.) * (1. - fSort.x) * (1. - fSort.y);
 vec3 fC = texture2D(fPicture, fSpot).rgb * diffuse * mix(vec3(1.), pallor, fSkin) * (.6 + .27 * fSort.z);
 fC *= 1. - .1 * fSkin * fPore.b;
 float fM = fSort.w, fR = mix(mix(fN.b, fN.b * .6 + .1 + .16 * fPore.b, fSkin), .74, fSort.x);
 fR = clamp(mix(fR, .16, fSort.y), .14, 1.);
 // Pano também deixa a luz dar a volta: barra e gola finas não viram um risco preto.
 fSoak = vec4(mix(vec3(mix(.84, 1., fSort.w)), vec3(.86, .94, .955), fSkin), 0.);
 diffuseColor.rgb = fC * (1. - fM);
 // Cabelo e vão escuro quase não brilham: sem isso o preto vira cinza na lanterna.
 float fDim = mix(.25, 1., smoothstep(0., .07, dot(fC, vec3(.3, .59, .11))));
 fShine = mix(vec3(.038 * max(fDim, max(fSkin, fSort.y)) * (1. - .5 * fSort.x)), fC, fM); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;
const crewRelief = `#include <normal_fragment_maps>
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
const crewShade = "reflectedLight.indirectDiffuse *= fSort.z;\n ";

/**
 * Material de uma pessoa. `also` acrescenta algo ao programa (a mão do crachá)
 * e `plain` tira as texturas de quem só é visto através da água.
 */
export function flesh(also?: {
  key: string;
  patch(s: T.WebGLProgramParametersWithUniforms): void;
}, plain = false, who?: Role) {
  expect(tan());
  const drawn = who && !plain && DRAWN.includes(who) ? picture(who) : undefined;
  const mood: Mood = {
      right: new T.Vector4(),
      left: new T.Vector4(),
      skin: new T.Color(1, 1, 1),
      lamp: new T.Color(1, 1, 1),
    },
    // Dois lados: de perto a câmera corta a manga, e sem avesso ali fica um buraco.
    material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  // Com amostras extras por pixel, a borda do fio sai suave em vez de serrilhada.
  material.alphaToCoverage = !!drawn;
  material.customProgramCacheKey = () => "flesh" + (drawn ? "-crew" : plain ? "-plain" : "") + (also?.key ?? "");
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      ...(drawn && { fPicture: drawn.colour, fRelief: drawn.relief }),
      npSkin: skin,
      npWear: wear,
      eyeRight: { value: mood.right },
      eyeLeft: { value: mood.left },
      pallor: { value: mood.skin },
      lamp: { value: mood.lamp },
    });
    s.vertexShader =
      (drawn ? crewVertex : vertex) +
      s.vertexShader.replace("#include <begin_vertex>", drawn ? crewChoose : choose);
    s.fragmentShader = ((drawn ? crewHead : head) + s.fragmentShader)
      .replace("#include <color_fragment>", drawn ? crewPaint : plain ? murky : paint)
      .replace("#include <normal_fragment_maps>", drawn ? crewRelief : plain ? "vec3 fFlat = normal; fSoft = normal;" : relief)
      .replace(
        "#include <emissivemap_fragment>",
        drawn ? "#include <emissivemap_fragment>" : "#include <emissivemap_fragment>\n totalEmissiveRadiance += fGlow;",
      )
      .replace("#include <lights_lambert_pars_fragment>", direct)
      .replace("#include <aomap_fragment>", (drawn ? crewShade : "") + shine)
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
