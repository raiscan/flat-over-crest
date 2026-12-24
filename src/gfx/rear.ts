import { FrameBlock, moveShadows, View } from './frame.ts';
import type { Device, Program, Target } from './gl.ts';
import { COMMON, GBUFFER_READ, HEAD, SURFACE } from './glsl.ts';
import { rotate, type V3 } from './mat.ts';
import type { Sky } from './sky.ts';

/** how much the picture takes in from left to right (radians), and its size */
const WIDE = 0.92, WIDTH = 1280, HEIGHT = 416;
/** where it is taken from: just under the roof, car space; and how far down it looks */
const EYE: V3 = [0, 1.2, 0.1], DOWN = 0.035;
/** its place among the pictures of the surroundings: after the six sides of the cube */
export const REAR_VIEW = 6;

/**
 * What lies behind the car, for the mirrors: a small real picture with road, trees and the car's own dust, redrawn every frame while
 * somebody sits inside. The mirrors look things up in it by direction, so each shows its own side of the road.
 */
export class Rear {
  readonly view: View; readonly block: FrameBlock; readonly target: Target; /** the same without depth, for what one can see through */ readonly open: Target; on = false; private quiet = true; private vp = new Float32Array(16);
  constructor(private g: Device, clip: boolean) {
    this.view = new View(clip); this.block = new FrameBlock(g);
    this.target = g.target([g.texture({ width: WIDTH, height: HEIGHT, format: 'r11g11b10f', levels: 3, filter: 'mip', name: 'rear view' })], g.texture({ width: WIDTH, height: HEIGHT, format: 'd24', filter: 'nearest', name: 'rear view depth' }));
    this.open = g.target([this.target.color[0]], null);
  }
  /** car: null = nobody looks into a mirror */
  plan(car: { pos: ArrayLike<number>; quat: ArrayLike<number> } | null, main: FrameBlock, cam: V3, shadow: ArrayLike<number>): boolean {
    this.on = !!car; if (!car) { this.quiet = true; return false; }
    const v = this.view, b = this.block, q = car.quat, e = rotate(q, EYE), at: V3 = [car.pos[0] + e[0], car.pos[1] + e[1], car.pos[2] + e[2]], c = Math.cos(DOWN), s = Math.sin(DOWN);
    v.basis(at, rotate(q, [-1, 0, 0]), rotate(q, [0, c, s]), rotate(q, [0, s, -c])); // it looks along +Z of the car, so its right hand is the car's left
    v.aspect = WIDTH / HEIGHT; v.fov = 2 * Math.atan(Math.tan(WIDE / 2) / v.aspect); v.near = 0.4; v.update(); if (this.quiet) v.keep(); this.quiet = false;
    b.copy(main); v.write(b, WIDTH, HEIGHT); const d: V3 = [at[0] - cam[0], at[1] - cam[1], at[2] - cam[2]]; moveShadows(b, shadow, d);
    for (const k of ['Lamp0', 'Lamp1'] as const) b.shift(k, -d[0], -d[1], -d[2]);
    return true;
  }
  render(sky: Sky, skyP: Program, draw: () => void, dust: () => void) {
    const g = this.g; g.setTarget(this.target); this.block.use(); g.blend('none'); skyP.use().t('uSky', sky.tex).f('uSkyTurn', sky.turn); g.full(skyP); g.clearDepth(); g.depth(true, true); draw(); g.setTarget(this.open); dust(); g.mips(this.target.color[0]); this.view.keep();
  }
  bind(p: Program, cam: V3) { const v = this.view; this.vp.set(v.vp); return p.t('uRear', this.target.color[0]).f('uRearAt', v.pos[0] - cam[0], v.pos[1] - cam[1], v.pos[2] - cam[2]).v('uRearVP', this.vp); }
}

/** the picture behind the car in direction R, seen from a mirror at `from`; w = 0 where it does not reach */
const REAR_GLSL = `uniform sampler2D uRear; uniform mat4 uRearVP; uniform vec3 uRearAt;
vec4 rearAt(vec3 from, vec3 R) { vec4 c = uRearVP * vec4(from + R * 45.0 - uRearAt, 1.0); vec2 q = c.xy / max(c.w, 1e-3) * 0.5 + 0.5; return c.w <= 0.0 || any(notEqual(q, clamp(q, 0.0, 1.0))) ? vec4(0.0) : vec4(textureLod(uRear, q, 0.0).rgb, 1.0); }
`;

/** Lays it over the glass of the mirrors, at the full sharpness of the picture. They are the only bare metal this smooth. */
export const MIRROR_FRAGMENT = `${HEAD}${COMMON}${SURFACE}${GBUFFER_READ}
in vec2 vUV; layout(location = 0) out vec4 o0; ${REAR_GLSL}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); Surf s = readSurf(px); if (s.model != MODEL_PLAIN || s.param < 0.5 || s.rough > 0.045) discard;
  vec3 rel = viewRay(vUV) * linearDepth(texelFetch(uDepth, px, 0).r); vec4 c = rearAt(rel, reflect(normalize(rel), s.normal)); if (c.a < 0.5) discard;
  o0 = vec4(c.rgb * s.albedo, 0.35); /* what is mirrored moves on its own: lean less on the frames before */
}`;
