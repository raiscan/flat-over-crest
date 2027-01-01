import type { FrameBlock } from './frame.ts';
import type { Device, Tex } from './gl.ts';
import { COMMON, HEAD, SHADOW } from './glsl.ts';
import { FROM_VERTEX, LAMP_GLSL } from './glsl.ts';
import { MAPS_GLSL, type WorldMaps } from './maps.ts';
import type { Program } from './gl.ts';

/**
 * Things one can see through: dust, spray, rain, snow, glass. They are drawn over the lit picture, before it is joined with
 * earlier pictures, sharpened, blurred and graded. When `draw` is called:
 *  - the target is the HDR picture (render size, c.w x c.h), without a depth buffer: compare with the scene in the shader (`inFront`);
 *  - blending is premultiplied: output colour * alpha, alpha. (Alpha 0 with colour > 0 adds light.) The alpha that gathers also tells
 *    the anti-aliasing to trust the past less there, so moving specks leave no trails;
 *  - depth test and culling are off and the `Frame` block of the main camera is bound.
 * Restore any other state you change (blend mode, culling, target).
 */
export interface VeilContext {
  g: Device; main: FrameBlock; w: number; h: number; dt: number; time: number;
  /** scene depth (reversed: 1 at the near plane, 0 = sky) and the sun's shadow pictures */
  depth: Tex; shadow: Tex; /** …and the car lamps' */ lamps: Tex; /** what the solid things are made of (GBUFFER_READ), for whoever throws light on them */ solid: [Tex, Tex];
  maps: WorldMaps | null;
  /** hands a program everything VEIL_GLSL needs */
  bind(p: Program): void;
}
export interface Veil { /** lower is drawn first */ order: number; draw(c: VeilContext): void; /** draws into the picture of movements (vec2 out: how far this went since the last picture, in screen widths) where the veil itself is what one looks at */ motion?(c: VeilContext): void }

/** put after HEAD: everything a see-through shader needs, for the vertex and the fragment stage */
export const VEIL_GLSL = `${COMMON}${SHADOW}${MAPS_GLSL}${LAMP_GLSL}
uniform sampler2D uDepth; uniform vec3 uMasts; /* AirLook.masts */ uniform vec4 uBlaze[2]; // Renderer.fire
const vec3 BLAZE = vec3(1.0, 0.47, 0.15);
/** what open fire throws on a square metre that faces it */
vec3 blazeGlow(vec3 rel) { vec3 c = vec3(0.0); for (int k = 0; k < 2; k++) if (uBlaze[k].w > 0.0) { vec3 v = uBlaze[k].xyz - uCam.xyz - rel; c += BLAZE * (uBlaze[k].w / (dot(v, v) + 2.5)); } return c; }
/** distance along the view axis of what is already in the picture at this pixel */
float sceneW(vec2 px) { float z = texelFetch(uDepth, ivec2(px), 0).r; return z > 0.0 ? linearDepth(z) : 1e6; }
/** 0 = behind something, 1 = well in front of it; fades over \`soft\` metres. w = this fragment's own distance = 1.0 / gl_FragCoord.w */
float inFront(vec2 px, float w, float soft) { return saturate((sceneW(px) - w) / soft); }
/** light that reaches a small speck from all sides, ready to be multiplied with its colour (0..1).
    g = how strongly it throws sunlight onwards (0 = evenly, 0.7 = glows against the sun); cheap enough for the vertex stage */
vec3 speckLight(vec3 rel, float noise, float g) {
  vec3 world = rel + uCam.xyz, d = normalize(rel); vec4 open = openness(world);
  vec3 c = (shIrradiance(vec3(0.0, 1.0, 0.0)) * 0.7 + shIrradiance(-d) * 0.3) * open.r + uBounce.rgb * (0.35 + 0.65 * (1.0 - open.r));
  if (uSun.w > 0.0) c += uSunCol.rgb * sunShadow(rel, vec3(0.0, 1.0, 0.0), noise) * (phaseHG(dot(d, uSun.xyz), g) * 0.7 + 0.3 / (4.0 * PI));
  return c + lampSpeck(rel, g) + carGlow(rel) * 2.0 + lavaGlow(rel) + (uMasts + blazeGlow(rel)) * 0.08; // as bright as the cloud it flies in, or it would be a dark fleck in front of it
}
/** finished premultiplied colour: the haze between the speck and the camera dims it */
vec4 inAir(vec3 color, float alpha, vec3 rel) { vec3 T = fogThrough(fogDepth(rel)), d = normalize(rel); return vec4((color * T + (fogAmbient(d) + fogSun(d)) * (1.0 - T)) * alpha, alpha); }
/** glowing things (sparks, flames): only dimmed, adds light */
vec4 inAirGlow(vec3 color, vec3 rel) { return vec4(color * fogThrough(fogDepth(rel)), 0.0); }
`;
export { FROM_VERTEX, HEAD };
