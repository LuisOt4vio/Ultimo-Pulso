import * as T from "three";

/**
 * O acabamento das assombrações de public/sustos: pele, pano e fios de verdade,
 * pintados por gente e acesos pela lanterna. Em cima disso, o que só elas têm:
 * falham como sinal ruim, são pálidas no breu, viram silhueta e, no bote, são
 * desenhadas na frente da parede.
 */
export interface Spell {
  /** 0 some, 1 inteira; no meio, falha como sinal ruim. */
  fade: { value: number };
  /** Palidez própria, sem luz nenhuma. */
  pale: { value: number };
  /** 1 = só a silhueta, com um resto de brilho nos olhos. */
  ink: { value: number };
  /** 1 = na frente de tudo. */
  front: { value: number };
  /** Quanto os olhos devolvem de luz. */
  gleam: { value: number };
  /** Quanto da lanterna vale: a um palmo do rosto ela estouraria. */
  lit: { value: number };
  /** 0–1: o escuro de dentro da boca; no saco, quanto o pano foi puxado para dentro. */
  suck: { value: number };
}
export const spell = (): Spell => ({
  fade: { value: 1 },
  pale: { value: 0.2 },
  ink: { value: 0 },
  front: { value: 0 },
  gleam: { value: 1 },
  lit: { value: 1 },
  suck: { value: 0 },
});
export type Cover = "skin" | "hair";

const speck = (...c: number[]) => {
    const t = new T.DataTexture(new Uint8Array(c), 1, 1);
    t.needsUpdate = true;
    return t;
  },
  // Quem veio sem pintura usa estas: todo mundo fica com o mesmo programa.
  dot = speck(255, 255, 255, 255),
  smooth = speck(128, 128, 255, 255);

/**
 * Cada lâmpada só soma cor e direção; o brilho é um por pixel, na direção que
 * mais pesou. É o mesmo arranjo da turma (flesh.ts): cabe numa placa integrada
 * mesmo com o rosto ocupando a tela.
 */
const direct = `${T.ShaderChunk.lights_lambert_pars_fragment}
void apDirect(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
 vec3 light = directLight.color * apLit;
 // No bote, a lanterna está a um palmo: a mão que chega mais perto estouraria.
 if (apFront > .5) light *= pow(min(1., dot(geometryPosition, geometryPosition) * 16.), .8);
#ifdef AP_HAIR
 // Fio não tem frente nem costas: a luz raspa e um pouco atravessa.
 float nl = dot(geometryNormal, directLight.direction);
 float round = saturate(nl * .62 + .38);
 reflectedLight.directDiffuse += light * round * round * .9;
 vec3 c = light * round;
#else
 float nl = dot(apSoft, directLight.direction);
 // A pele deixa a luz passar da sombra, e o que passa é vermelho.
 reflectedLight.directDiffuse += light * saturate(nl * (1. - apThrough) + apThrough);
 vec3 c = light * saturate(nl);
#endif
 reflectedLight.directSpecular += c; apFrom += directLight.direction * (c.r + c.g + c.b);
}
#undef RE_Direct
#define RE_Direct apDirect`;
const shine = `vec3 apL = normalize(apFrom + 1e-6), apH = normalize(apL + geometryViewDir);
#ifdef AP_HAIR
 // Brilho esticado ao longo do fio, em duas faixas.
 vec3 apT = normalize(apAlong);
 float apS = dot(apT, apH), apS2 = dot(normalize(apT + normal * .22), apH);
 float apG = pow(max(0., 1. - apS * apS), 90.) * .016 + pow(max(0., 1. - apS2 * apS2), 24.) * .002 * (.3 + diffuseColor.rgb * 6.).g;
 reflectedLight.directDiffuse = RECIPROCAL_PI * reflectedLight.directDiffuse * diffuseColor.rgb + reflectedLight.directSpecular * apG;
#else
 float apNh = saturate(dot(normal, apH)), apLh = saturate(dot(apL, apH)), apA = apRoughness * apRoughness, apWide = apA * 4. + 2.;
 apA *= apA;
 float apD = apNh * apNh * (apA - 1.) + 1.00001, apF = mix(.045, .028, vKind.x) + .4 * pow(1. - saturate(dot(normal, geometryViewDir)), 5.) * (1. - apRoughness);
 reflectedLight.directDiffuse = RECIPROCAL_PI * (reflectedLight.directDiffuse * diffuseColor.rgb
  + reflectedLight.directSpecular * min(40., apF * apA / (apD * apD * max(.1, apLh * apLh) * apWide)));
#endif
#include <aomap_fragment>`;

/** Um material por parte do corpo; todos da mesma pessoa dividem o feitiço. */
export function shroudSkin(
  s: Spell,
  cover: Cover,
  {
    map,
    normalMap,
    rough,
    roughness = 0.75,
    sides = false,
  }: {
    map: T.Texture | null;
    normalMap?: T.Texture | null;
    rough?: T.Texture | null;
    roughness?: number;
    sides?: boolean;
  },
) {
  const hair = cover === "hair",
    material = new T.MeshLambertMaterial({
      map: map ?? dot,
      normalMap: hair ? null : (normalMap ?? smooth),
      side: hair || sides ? T.DoubleSide : T.FrontSide,
      alphaTest: hair ? 0.36 : 0,
      alphaToCoverage: hair,
    });
  // Os dois lados do cabelo lançam sombra; a pele, só o de fora.
  material.shadowSide = hair ? T.DoubleSide : T.FrontSide;
  if (hair) (material as T.Material & { defines?: object }).defines = { AP_HAIR: 1 };
  const gloss = { value: rough ?? dot },
    rub = { value: roughness };
  material.customProgramCacheKey = () => "apparition-" + cover;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      apFade: s.fade,
      apPale: s.pale,
      apInk: s.ink,
      apFront: s.front,
      apGleam: s.gleam,
      apLit: s.lit,
      apSuck: s.suck,
      apGloss: gloss,
      apRub: rub,
    });
    shader.vertexShader =
      `uniform float apFront; attribute vec3 kind; varying vec3 vKind;
${hair ? "varying vec3 apAlong;\n" : ""}` +
      shader.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n vKind = kind;")
        .replace(
          "#include <project_vertex>",
          // No bote ela ocupa só a fatia mais próxima da profundidade: nada do
          // corredor a cobre, e as partes do corpo ainda se cobrem entre si.
          `#include <project_vertex>
${hair ? " apAlong = normalMatrix * vec3(0., 1., 0.);\n" : ""} if (apFront > .5) gl_Position.z = (gl_Position.z / gl_Position.w * .02 - .97) * gl_Position.w;`,
        );
    shader.fragmentShader =
      `uniform float apFade; uniform float apFront; uniform float apPale; uniform float apInk; uniform float apGleam; uniform float apLit; uniform float apSuck; uniform float apRub; uniform sampler2D apGloss;
varying vec3 vKind; ${hair ? "varying vec3 apAlong;" : ""}
vec3 apSoft = vec3(0.), apThrough = vec3(0.), apFrom = vec3(0.); float apRoughness = .6;
float apDice(vec2 p){vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z);}
` +
      shader.fragmentShader
        .replace("#include <lights_lambert_pars_fragment>", direct)
        .replace(
          "#include <clipping_planes_fragment>",
          "#include <clipping_planes_fragment>\n if (apFade < 1. && apDice(floor(gl_FragCoord.xy * vec2(.34, .5))) >= apFade) discard;",
        )
        .replace(
          "#include <map_fragment>",
          hair
            ? // De longe os fios se misturam ao vazio e o cabelo sumiria.
              `#include <map_fragment>
#ifdef USE_MAP
 vec2 apTexel = vMapUv * vec2(textureSize(map, 0));
 diffuseColor.a *= 1. + .28 * max(0., .5 * log2(max(dot(dFdx(apTexel), dFdx(apTexel)), dot(dFdy(apTexel), dFdy(apTexel)))));
#endif`
            : "#include <map_fragment>",
        )
        .replace(
          "#include <normal_fragment_maps>",
          hair
            ? "apSoft = normal;"
            : `vec3 apFlat = normal;
#include <normal_fragment_maps>
#ifdef USE_MAP
 apRoughness = clamp(texture2D(apGloss, vMapUv).g * apRub, .1, 1.);
#endif
 // Olho molhado, sem poro nenhum.
 apRoughness = mix(apRoughness, .12, vKind.y); normal = normalize(mix(normal, apFlat, vKind.y));
 apSoft = normalize(mix(normal, apFlat, .45 * vKind.x));
 apThrough = vec3(.17, .07, .05) * vKind.x * (1. - vKind.y);`,
        )
        .replace("#include <aomap_fragment>", shine)
        .replace(
          "#include <opaque_fragment>",
          `// O contorno é o do corpo: pelo relevo do pano ele viraria chuvisco.
 float apEdge = pow(1. - saturate(abs(dot(${hair ? "normal" : "apFlat"}, geometryViewDir))), 3.);
 // Palidez própria, fria: ela se destaca do corredor mesmo no breu.
 outgoingLight += (diffuseColor.rgb * vec3(.82, .95, 1.1) * (.5 + .5 * normal.y) * .022 + vec3(.0032, .0045, .006) * apEdge) * apPale;
 // No bote, o que vaza da lanterna por baixo: acha as mãos e o peito, não a parede.
 if (apFront > .5) {
  float apFar = length(vViewPosition);
  outgoingLight += diffuseColor.rgb * vec3(1., .96, .88) * min(1., apFar * 4.5) * (.34 / (1. + 9. * apFar * apFar)) * pow(saturate(dot(apSoft, vec3(.3, -.52, .8)) * .85 + .15), 1.5) + vec3(.008, .011, .015) * apEdge;
 }
 // O fundo da boca, ou o pano chupado para dentro dela: um buraco, sem brilho.
 outgoingLight *= 1. - .95 * smoothstep(.15, .85, vKind.z * apSuck);
 outgoingLight = mix(outgoingLight, vec3(.0014, .0018, .0023) + vec3(.011, .015, .019) * apEdge, apInk);
 // O fundo do olho devolve luz, como o de um bicho.
 outgoingLight += vec3(.62, .74, .7) * vKind.y * apGleam * pow(saturate(dot(apSoft, geometryViewDir)), 6.) * (.02 + .1 * apPale * apPale);
 #include <opaque_fragment>`,
        )
        .replace(
          "#include <fog_fragment>",
          `#ifdef USE_FOG
 float apFog = (1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth)) * .6 * (1. - .7 * apInk) * (1. - .7 * vKind.y) * step(apFront, .5);
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, apFog);
#endif`,
        );
  };
  return material;
}
