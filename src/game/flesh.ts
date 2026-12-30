import * as T from "three";
import { skin, tan, wear } from "./pelt";
import { served } from "./served";
import { DRAWN, expect, type Role } from "./troupe";

/**
 * Acabamento do elenco humano (troupe.ts): pele, cabelo, pano, couro e metal em
 * um material só, com as mesmas texturas dos Firewalls (dermis.ts) projetadas no
 * corpo. Uma pessoa inteira é uma chamada de desenho.
 *
 * `kind.x`: 0 pele, 1 cabelo, 2 cabelo preso, 3 pano, 4 couro, 5 metal, 6 olho,
 * 7 luz, 8 íris direita, 9 íris esquerda, 10 pele pintada e 11 pelo pintado. `tint` é cor em raiz quadrada; `tint.a`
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
/** Quem não tem pintura usa um ponto branco e liso: o programa é o mesmo para todos. */
const dot = (...rgb: number[]) => {
  const map = new T.DataTexture(new Uint8Array([...rgb, 255]), 1, 1);
  map.needsUpdate = true;
  return map;
};
const white = dot(255, 255, 255),
  level = dot(128, 128, 128);
interface Picture {
  colour: { value: T.Texture };
  relief: { value: T.Texture };
}
const plainly: Picture = { colour: { value: white }, relief: { value: level } },
  pictures = new Map<Role, Picture>();
/** A pintura e o relevo de alguém, buscados uma vez só; até chegarem, fica o liso. */
function picture(who?: Role): Picture {
  if (!who || !DRAWN.includes(who) || typeof document === "undefined") return plainly;
  let held = pictures.get(who);
  if (!held) {
    const fresh: Picture = { colour: { value: white }, relief: { value: level } },
      bring = async (file: string, into: { value: T.Texture }, space: T.ColorSpace) => {
        const map = await new T.TextureLoader().loadAsync(served(`cast/${file}.webp`));
        map.flipY = false;
        map.colorSpace = space;
        map.anisotropy = 4;
        into.value = map;
      };
    pictures.set(who, (held = fresh));
    expect(
      Promise.all([
        bring(who, fresh.colour, T.SRGBColorSpace),
        bring(`${who}-relevo`, fresh.relief, T.NoColorSpace),
      ]).catch((e) => console.warn("Elenco:", e)),
    );
  }
  return held;
}
const shared = `varying vec2 fSpot; varying vec2 fSpan; varying vec4 fTint; varying vec3 fGrain; varying vec3 fW; varying vec4 fWorn;
varying vec4 fTone; varying vec4 fRub; varying vec4 fSoak; varying vec3 fGlow;
`;
const vertex = `attribute vec4 tint; attribute vec2 kind; attribute vec2 spot;
uniform vec4 eyeRight; uniform vec4 eyeLeft; uniform vec3 pallor; uniform vec3 lamp;
${shared}`;
const choose = `#include <begin_vertex>
 int fK = int(kind.x * 255. + .5); vec2 fS = vec2(16., 2.2);
 float fZoom = 5.5; fTint = tint; fSpot = spot; fSpan = spot * (fK > 9 ? vec2(1.012, 2.217) : vec2(2.795, 6.265)); fGlow = vec3(0.);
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
 } else if (fK == 10) {
  // Pele pintada: a cor já traz sombra e manchas; daqui vêm só o poro e o brilho.
  fZoom = 15.; fTint.rgb *= sqrt(pallor);
  fTone = vec4(.98, .08, 0., .16); fRub = vec4(-.22, 0., 0., .22); fSoak.rgb = vec3(.86, .94, .955);
 } else if (fK == 11) {
  fTone = vec4(.7, 0., .6, .1); fRub = vec4(0., 0., -.2, .15); fSoak.rgb = vec3(.8);
 } else if (fK == 7) {
  fGlow = tint.rgb * tint.rgb * 1.5 * lamp; fTone.x = .2;
 } else if (fK == 8 || fK == 9) {
  vec4 e = fK == 8 ? eyeRight : eyeLeft;
  fGlow = mix(e.rgb * tint.a, vec3(1.), smoothstep(.75, 1., tint.a)) * 1.5 * e.a; fTone.x = 1. - .8 * e.a;
 }
 fRub.w += kind.y; fTone.w /= fZoom; fGrain = position * fZoom;
 fWorn = vec4(position.zy * (fK == 2 ? fS.yx : fS), position.xy * fS);`;
const head = `uniform sampler2D fPicture; uniform sampler2D fRelief; uniform sampler2D npSkin; uniform sampler2D npWear;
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
 vec3 fC = fTint.rgb * fTint.rgb * texture2D(fPicture, fSpot).rgb * diffuse * (fTone.x + fTone.y * fMark.y + fTone.z * fMark.z) * (1. - .385 * fChip) + .006 * fChip;
 float fR = clamp(fRub.w + dot(fRub.xyz, fMark) + fChip * .3, .2, 1.);
 diffuseColor.rgb = fC * (1. - fM);
 // Do brilho: a cor, o quanto é fechado e a força para esse tanto.
 fShine = mix(vec3(.04), fC, fM); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;
const relief = `#include <normal_fragment_maps>
 vec3 fFlat = normal, X = dFdx(vViewPosition), Y = dFdy(vViewPosition), R = cross(normal, Y), S = cross(X, normal);
 float D = -dot(X, R);
 // Vinco e costura da pintura somam com o poro (escala em tools/elenco/ilhas.mjs).
 vec2 fFold = (texture2D(fRelief, fSpot).rg - .50196);
 normal = normalize(abs(D) * normal - sign(D) * ((dot(fLean, dFdx(fGrain)) + dot(fFold, dFdx(fSpan))) * R + (dot(fLean, dFdy(fGrain)) + dot(fFold, dFdy(fSpan))) * S));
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
 vec3 fC = fTint.rgb * fTint.rgb * texture2D(fPicture, fSpot).rgb * diffuse * (fTone.x + .5 * (fTone.y + fTone.z));
 float fR = clamp(fRub.w + .5 * (fRub.x + fRub.y + fRub.z), .2, 1.);
 diffuseColor.rgb = fC; fShine = vec3(.04); fA2 = fR * fR; fWide = fA2 * 4. + 2.; fA2 *= fA2;`;
/**
 * Material de uma pessoa. `also` acrescenta algo ao programa (a mão do crachá)
 * e `plain` tira as texturas de quem só é visto através da água.
 */
export function flesh(also?: {
  key: string;
  patch(s: T.WebGLProgramParametersWithUniforms): void;
}, plain = false, who?: Role) {
  expect(tan());
  const drawn = picture(who);
  const mood: Mood = {
      right: new T.Vector4(),
      left: new T.Vector4(),
      skin: new T.Color(1, 1, 1),
      lamp: new T.Color(1, 1, 1),
    },
    // Dois lados: de perto a câmera corta a manga, e sem avesso ali fica um buraco.
    material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  material.customProgramCacheKey = () => "flesh" + (plain ? "-plain" : "") + (also?.key ?? "");
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      fPicture: drawn.colour,
      fRelief: drawn.relief,
      npSkin: skin,
      npWear: wear,
      eyeRight: { value: mood.right },
      eyeLeft: { value: mood.left },
      pallor: { value: mood.skin },
      lamp: { value: mood.lamp },
    });
    s.vertexShader =
      vertex +
      s.vertexShader.replace("#include <begin_vertex>", choose);
    s.fragmentShader = (head + s.fragmentShader)
      .replace("#include <color_fragment>", plain ? murky : paint)
      .replace("#include <normal_fragment_maps>", plain ? "vec3 fFlat = normal; fSoft = normal;" : relief)
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n totalEmissiveRadiance += fGlow;",
      )
      .replace("#include <lights_lambert_pars_fragment>", direct)
      .replace("#include <aomap_fragment>", shine)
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
