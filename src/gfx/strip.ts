/**
 * The drag strip and what lights up on it: one mesh (src/gfx/airfield.ts), one draw, painted by the metre. The masts stand in a row, so every pixel can work out
 * for itself which of them shine on it: fifty lamps cost as much as four, and each of them throws the shadows of both cars.
 */
import type { SceneFrame, StripView } from '../contracts.ts';
import { LINES, MID, TEA } from '../shared/strip.ts';
import { AMBER, BARE, Build, CHECKED, CONCRETE, FIGURES, FLOOD, GLASS, HANGARS, INSIDE, MASTS, PAINT, RED, SAYS, SHEET, START, STRIPED, TUBE, WINDOW, WINNER, WORDS, build } from './airfield.ts';
import { ATTR, type Mesh, type Program, type Tex } from './gl.ts';
import { Flames } from './nitro.ts';
import { Parachutes } from './parachute.ts';
import type { Extra } from './place/index.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from './veil.ts';

const SHEET_SIZE = 1024, ROW = 88;

const f = (x: number) => x.toFixed(4);

/** Light from the masts on whatever is solid, and in the haze around them; and what the fire out of open pipes throws about. */
class Floods implements Veil {
  order = 2; private readonly p: Program; power = 1;
  constructor(r: Renderer) {
    this.p = r.g.program('strip:floods', `${HEAD}${FROM_VERTEX}void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.5, 1.0); }`, `${HEAD}${VEIL_GLSL}
uniform sampler2D uG0, uG1; uniform float uPower; layout(location = 0) out vec4 o;
const float FIRST = ${f(MASTS.first)}, EVERY = ${f(MASTS.every)}, COUNT = ${f(MASTS.count)};
vec3 mast(float i) { float s = FIRST + i * EVERY, side = mod(i, 2.0) * 2.0 - 1.0; return vec3(${f(MID)} + side * ((s < ${f(MASTS.stands)} ? ${f(MASTS.back)} : ${f(MASTS.near)}) - 0.45), ${f(MASTS.high)}, -s) - uCam.xyz; }
/** a car is a box here. The longer the light's way through it, the darker; so the edge is soft. v goes all the way to the lamp. A car does not shade itself, but the ground is not part of it, not even under a nose in the air */
float past(vec3 rel, vec3 v, vec4 pos, vec4 turn, vec4 size) {
  if (pos.w < 0.5) return 1.0; vec3 h = vec3(size.x, size.w * 0.5, size.y) * vec3(0.94, 0.9, 0.96), p = rel - (pos.xyz - uCam.xyz); if (dot(p, p) > 900.0) return 1.0;
  p = qinv(turn, p) - vec3(0.0, h.y + 0.2, 0.0); if (rel.y + uCam.y > 0.05 && all(lessThan(abs(p), h + 0.16))) return 1.0;
  vec3 d = qinv(turn, v), t = 1.0 / (d + (1.0 - step(1e-6, abs(d))) * 1e-6), a = (-h - p) * t, b = (h - p) * t, hi = max(a, b); float enter = max(max3(min(a, b)), 0.0), leave = min(hi.x, min(hi.y, hi.z)); if (leave <= enter) return 1.0;
  vec3 rim = h - abs(p + d * (0.5 * (enter + leave))); // halfway through: light that only just catches the nose, the tail or a side finds less of a car there than of a box
  return 1.0 - 0.92 * smoothstep(0.0, 0.8, (leave - enter) * length(d)) * smoothstep(0.0, 0.55, rim.z) * smoothstep(0.0, 0.3, rim.x);
}
/** what a lamp throws into the air along this line of sight, up to whatever stands behind */
float halo(vec3 at, vec3 dir, float len) { float along = dot(at, dir), h = sqrt(max(dot(at, at) - along * along, 0.0) + 0.5); return max(0.0, (atan((len - along) / h) + atan(along / h)) / h - 0.16); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); vec3 ray = viewRay(gl_FragCoord.xy * uRes.zw), dir = normalize(ray); float z = texelFetch(uDepth, px, 0).r; vec3 rel = ray * (z > 0.0 ? linearDepth(z) : 4000.0), sum = vec3(0.0), warm = vec3(0.0), fire = vec3(0.0); float len = min(length(rel), 900.0);
  if (z > 0.0) {
    vec4 g = texelFetch(uG0, px, 0), n = texelFetch(uG1, px, 0); float model = floor(n.w), param = n.w - model; vec3 world = rel + uCam.xyz;
    if (model != 3.0 && world.x > 26.0 && world.x < 78.0) { // what falls out of the open hangars
      vec3 N = octDecode(n.xy); for (int k = 0; k < 2; k++) { float at = k == 0 ? ${f(-HANGARS.at[0])} : ${f(-HANGARS.at[1])}; vec3 v = vec3(${f(HANGARS.x + 7)}, 5.5, clamp(world.z, at - 8.0, at + 8.0)) - world; float d2 = dot(v, v); if (d2 > 3000.0) continue; v *= inversesqrt(d2); warm += g.rgb * g.a * vec3(1.0, 0.62, 0.30) * (saturate(dot(N, v)) * (world.x > ${f(HANGARS.x)} ? 1.0 : smoothstep(0.2, 0.7, v.x)) * (1.0 - d2 / 3000.0) / (d2 + 22.0)); }
      warm *= fogThrough(fogDepth(rel)) * 26.0;
    }
    vec3 tea = vec3(${f(TEA.x + .5)}, 2.3, clamp(world.z, ${f(-TEA.s - 2)}, ${f(-TEA.s + 2)})) - world;
    if (model != 3.0 && dot(tea, tea) < 260.0) { // and over the counter of the tea bar
      float d2 = dot(tea, tea); vec3 v = tea * inversesqrt(d2); warm += g.rgb * g.a * vec3(1.0, 0.62, 0.30) * (saturate(dot(octDecode(n.xy), v)) * smoothstep(-0.3, 0.3, world.x - ${f(TEA.x)}) * (1.0 - d2 / 260.0) / (d2 + 1.6) * 5.0 * fogThrough(fogDepth(rel)));
    }
    for (int k = 0; k < 2; k++) {
      vec4 F = uBlaze[k]; vec3 v = F.xyz - world; float d2 = dot(v, v); if (F.w <= 0.0 || d2 > 1600.0 || model == 3.0) continue; v *= inversesqrt(d2);
      vec3 N = octDecode(n.xy), H = normalize(v - dir); float nl = dot(N, v), metal = model == 0.0 || model == 2.0 ? param : 0.0, a = max(sq(n.z), 0.05), much = F.w * sq(1.0 - d2 / 1600.0) / (d2 + 0.7);
      vec3 c = g.rgb * (1.0 - metal) * (model == 1.0 ? 0.3 + 0.7 * abs(nl) : model == 5.0 ? saturate(nl * 0.8 + 0.2) : saturate(nl)) * g.a / PI; if (nl > 0.0) c += min(ggxD(saturate(dot(N, H)), a * a) * ggxV(max(dot(N, -dir), 0.03), nl, a), 5.0) * nl * schlick(mix(vec3(0.04), g.rgb, metal), saturate(dot(v, H)));
      fire += c * vec3(1.0, 0.47, 0.15) * much * fogThrough(fogDepth(rel));
    }
    if (model != 3.0 && abs(world.x - ${f(MID)}) < 60.0) {
      vec3 N = octDecode(n.xy); float metal = model == 0.0 || model == 2.0 ? param : 0.0, a = max(sq(n.z), 0.03), nv = max(dot(N, -dir), 0.03), first = floor((-world.z - FIRST) / EVERY) - 1.0; vec3 flat_ = g.rgb * (1.0 - metal), f0 = mix(vec3(0.04), g.rgb, metal);
      for (int k = 0; k < 4; k++) {
        float i = first + float(k); if (i < 0.0 || i >= COUNT) continue;
        vec3 at = mast(i), v = at - rel; float d2 = dot(v, v), side = mod(i, 2.0) * 2.0 - 1.0; if (d2 > 4200.0) continue; vec3 L = v * inversesqrt(d2);
        if (world.y < 4.7 && (world.x - ${f(MID)}) * side > 11.6 && -world.z > 10.0 && -world.z < ${f(MASTS.stands)}) continue; // under the roof of the stand in front of it
        vec3 aim = normalize(vec3(at.x + uCam.x - ${f(MID)}, ${f(MASTS.high)}, 0.0)); float cone = smoothstep(0.10, 0.86, dot(L, aim)), nl = dot(N, L), lit = cone * (1.0 - smoothstep(2400.0, 4200.0, d2)) / d2; if (lit <= 0.0) continue;
        if (nl > 0.0) lit *= past(rel, v, uCarPos, uCarQuat, uMisc0) * past(rel, v, uRivPos, uRivQuat, uRivSize);
        vec3 c = flat_ * (model == 1.0 ? 0.4 + 0.6 * abs(nl) : model == 5.0 ? saturate(nl * 0.8 + 0.2) : saturate(nl)) * g.a / PI;
        if (nl > 0.0) { vec3 H = normalize(L - dir); float nh = saturate(dot(N, H)), vh = saturate(-dot(dir, H)); c += min(ggxD(nh, a * a) * ggxV(nv, nl, a), 6.0) * nl * schlick(f0, vh); if (model == 2.0) c += min(ggxD(nh, 0.0025) * ggxV(nv, nl, 0.05), 60.0) * nl * schlick(vec3(0.04), vh); }
        sum += c * lit;
      }
      sum *= fogThrough(fogDepth(rel)) * 620.0;
    }
  }
  // Every lamp whose halo this line of sight goes through. Only the nearest in each row will not do: where the next one takes over, a round edge would stand in the sky.
  float haze = 0.0; vec2 q = dir.xy; float qq = max(dot(q, q), 1e-6);
  for (int part = 0; part < 4; part++) { // two rows, and each of them stands further back beside the stands
    float row = float(part & 1), from = ceil((${f(MASTS.stands)} - FIRST - row * EVERY) / (2.0 * EVERY)); bool along = part < 2; vec2 to = vec2(${f(MID)} + (row * 2.0 - 1.0) * (along ? ${f(MASTS.back - .45)} : ${f(MASTS.near - .45)}) - uCam.x, ${f(MASTS.high)} - uCam.y);
    float c = dot(to, q), room = 385.0 - dot(to, to) + c * c / qq; if (room <= 0.0) continue; // 385: so far from the lamp, squared, its halo has come to nothing
    float mid = (-uCam.z - dir.z * c / qq - FIRST - row * EVERY) / (2.0 * EVERY), reach = sqrt(room / qq) / (2.0 * EVERY), last = min(floor(mid + reach), along ? from - 1.0 : floor((COUNT - 1.0 - row) * 0.5));
    for (float n = max(ceil(mid - reach), along ? 0.0 : from); n <= last; n++) { vec3 at = mast(n * 2.0 + row); haze += halo(at, dir, len) * exp(-length(at) * 0.004); }
  }
  o = vec4(((sum + haze * 0.05) * vec3(1.0, 0.91, 0.76) + warm) * uPower + fire, 0.0);
}`);
  }
  draw(c: VeilContext) { const p = this.p.use(), [g0, g1] = c.solid; c.bind(p); p.t('uG0', g0).t('uG1', g1).f('uPower', this.power); c.g.blend('premultiplied'); c.g.drawEmpty(3); }
}

const surface = {
  name: 'strip', varyings: ['vec2 vUV', 'flat vec4 vOwn'], passes: ['g', 'probe'] as ('g' | 'probe')[],
  vertexHead: 'layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=5) in vec4 aExtra;',
  vertex: 'rel = aPosition - uCam.xyz; prevRel = rel + uCamDelta.xyz; normal = aNormal; vUV = aUv; vOwn = aExtra;',
  surfaceHead: `uniform sampler2D uWords; uniform vec4 uMine, uTheirs; uniform vec2 uStrip; /* a lane: which start lamp, its clock, m.p.h. or km/h over the line, home first. The strip: which line, how bright a lamp is */
const int SEGMENTS[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
float stroke(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
/** how far p is from the lamps of one figure, a unit wide and two high */
float figure(vec2 p, int n) {
  if (n < 0) return 9.0; int on = SEGMENTS[n]; float d = 9.0;
  if ((on & 1) != 0) d = min(d, stroke(p, vec2(0.18, 1.84), vec2(0.82, 1.84))); if ((on & 2) != 0) d = min(d, stroke(p, vec2(0.87, 1.79), vec2(0.87, 1.06))); if ((on & 4) != 0) d = min(d, stroke(p, vec2(0.87, 0.94), vec2(0.87, 0.21)));
  if ((on & 8) != 0) d = min(d, stroke(p, vec2(0.18, 0.16), vec2(0.82, 0.16))); if ((on & 16) != 0) d = min(d, stroke(p, vec2(0.13, 0.94), vec2(0.13, 0.21))); if ((on & 32) != 0) d = min(d, stroke(p, vec2(0.13, 1.79), vec2(0.13, 1.06)));
  if ((on & 64) != 0) d = min(d, stroke(p, vec2(0.18, 1.0), vec2(0.82, 1.0))); return d;
}
/** four figures, so many of them behind the point (hundredths only once the clock has stopped: nobody can read them before); no noughts in front. p in widths of a figure */
float number(vec2 p, float value, int after) {
  p.x -= (p.y - 1.0) * 0.10; int k = int(floor(p.x / 1.28)); if (k < 0 || k > 3) return 9.0;
  int n = int(value * (after == 2 ? 100.0 : after == 1 ? 10.0 : 1.0) + 0.02), q = k == 0 ? n / 1000 : k == 1 ? n / 100 : k == 2 ? n / 10 : n; float d = figure(p - vec2(float(k) * 1.28, 0.0), q == 0 && 3 - k > after ? -1 : q % 10);
  return after > 0 ? min(d, length(p - vec2(float(4 - after) * 1.28 - 0.14, 0.10)) - 0.03) : d;
}
void lamp(inout Surf s, vec3 colour, float much) { s.model = MODEL_GLOW; s.albedo = colour; s.param = clamp(much * uStrip.y / 64.0, 0.002, 0.99); s.rough = 0.9; }`,
  surface: `
  int kind = int(vOwn.x + 0.5); vec2 q = vUV; vec3 world = s.rel + uCam.xyz; vec2 px = fwidth(q) + 1e-4; float along = abs(s.geo.z) > 0.5 ? world.x : -world.z, wide = fwidth(along) + 1e-4;
  if (kind == ${CONCRETE}) {
    float up = world.y, n = fbm2(vec2(along * 0.63, up * 2.1 + vOwn.y * 9.0)), fine = vnoise(vec2(along * 8.3, up * 27.0)), run = vnoise(vec2(along * 3.4, up * 0.4 + 5.0)), block = floor(along / 3.0), joint = abs(fract(along / 3.0 + 0.5) - 0.5) * 3.0, top = step(0.9, s.geo.y);
    vec3 raw = vec3(0.30, 0.29, 0.27) * (0.66 + 0.62 * n), coat = vec3(0.66, 0.65, 0.61) * (0.88 + 0.16 * hash21(vec2(block, vOwn.y + 3.0)));
    float togo = 1e4; ${LINES.map(l => `if (along < ${f(l + 6)}) togo = min(togo, ${f(l + 6)} - along);`).join(' ')} if (abs(vOwn.y) == 1.0) { if (togo < 99.0) coat = mod(block, 2.0) < 0.5 ? vec3(0.62, 0.045, 0.03) : coat; else if (up > 0.76 || top > 0.5) coat = vec3(0.80, 0.42, 0.02); }
    float worn = smoothstep(0.50, 0.66, n * 0.62 + fine * 0.20 + run * 0.22); s.albedo = vOwn.y == 0.0 ? raw : mix(coat, raw, worn * 0.85);
    s.albedo *= (1.0 - 0.42 * smoothstep(0.52, 0.86, run) * smoothstep(0.0, 0.8, up) * (1.0 - top)) * mix(0.34, 1.0, smoothstep(0.0, 0.46, up + (n - 0.5) * 0.30)); // rain has run down it, and the wheels throw up what lies on the ground
    s.albedo *= 1.0 - 0.72 * clamp((0.016 - joint) / wide + 0.5, 0.0, 1.0) * min(1.0, 0.032 / wide); s.rough = 0.86;
  } else if (kind == ${PAINT}) { s.albedo = vOwn.yzw * (0.86 + 0.28 * vnoise(world.xy * 2.3 + world.z)); s.rough = 0.44; }
  else if (kind == ${BARE}) { s.albedo = vec3(0.40, 0.42, 0.43) * (0.7 + 0.5 * vnoise(vec2(world.x + world.z, world.y) * 3.1)); s.rough = 0.42; s.param = 0.72; }
  else if (kind == ${STRIPED}) { s.albedo = mix(vec3(0.80, 0.42, 0.012), vec3(0.016), clamp((abs(fract((q.x + q.y) * 3.1) - 0.5) - 0.25) / (px.x + px.y) / 3.1 + 0.5, 0.0, 1.0)); s.rough = 0.5; }
  else if (kind == ${SHEET}) { // laps between 90 cm panels, rust bleeding from the fixings
    bool roof = abs(s.geo.y) > .2;
    vec2 p = roof ? q.yx : q, pixel = roof ? px.yx : px;
    vec2 spacing = vec2(.90, 3.0), seam = abs(fract(p/spacing+.5)-.5)*spacing;
    float size = max(pixel.x, pixel.y), near = 1.0-smoothstep(.035,.12,pixel.x);
    vec2 lap = clamp((.019-seam)/pixel+.5, 0.0, 1.0)*min(.038/pixel, 1.0);
    float sheet = hash21(floor(p/spacing)+vOwn.yz*40.0), rib = p.x*41.8879;
    float run = vnoise(p*vec2(8.0,.35)), scale = vnoise(p*vec2(33.0,18.0));
    vec2 hole = (fract((p-.064)/vec2(.45,1.5)+.5)-.5)*vec2(.45,1.5);
    float bolt = clamp((.024-length(hole))/size+.5,0.0,1.0)*min(1.0,.05/size);
    float stain = exp(-abs(hole.x)*21.0-abs(hole.y)*3.7)*step(hole.y,0.0);
    float rust = smoothstep(.56,.81, fbm2(p*vec2(.8,.31))*.54+run*.26+scale*.16+stain*.45+max(lap.x,lap.y)*.18);
    vec3 paint = vOwn.yzw * (.83+.33*sheet) * (.90+.20*scale);
    s.albedo = mix(paint,vec3(.19,.068,.023)*(.62+.57*run),rust);
    s.albedo *= (1.0-.42*max(lap.x,lap.y))*(.9+.15*cos(rib)*near);
    s.albedo = mix(s.albedo,vec3(.34,.34,.31),bolt);
    vec3 tangent = roof ? vec3(0.0,-s.geo.z,s.geo.y) : vec3(s.geo.z,0.0,-s.geo.x);
    s.normal = normalize(s.geo + tangent * (.43*sin(rib)*near));
    s.rough = mix(.41,.88,rust) - .1*uWeather.x; s.param = .48*(1.0-rust);
  } else if (kind == ${WINDOW}) { // the tower's iron casements, with individual panes and a lowered blind
    vec2 pitch = vec2(1.1,.85), cell = floor(q/pitch), rim = abs(fract(q/pitch)-.5)*pitch;
    vec2 frame = clamp((rim-.5*pitch+.039)/px+.5,0.0,1.0) * min(.078/px, 1.0);
    float bar = max(frame.x,frame.y), pane = hash21(cell+vOwn.y*63.0);
    float blind = smoothstep(1.60,1.67,q.y+.48*pane), streak = vnoise(q*vec2(42.0,3.0));
    float room = (.31+.55*smoothstep(.2,1.5,q.y)+.30*pane)*(.94+.12*streak)*(1.0-.52*blind);
    if (vOwn.y>.12 && bar<.5) lamp(s, vec3(1.0,.61+.11*pane,.32), 2.1*vOwn.y*room*(1.0-bar));
    else {
      s.albedo = mix(vec3(.018,.033,.045)*(.62+room),vec3(.37,.36,.32)*(.87+.2*streak),bar);
      s.rough = mix(.075+.035*streak,.57,bar);
    }
  } else if (kind == ${INSIDE}) { // the hall behind the open doors: tins, benches, ladders, all in the light of a few tubes
    float shelf = step(q.y, 1.1 + 2.3 * hash21(vec2(floor(q.x / 1.7), 4.0))) * step(0.12, fract(q.x / 1.7)), things = 0.35 + 0.65 * hash21(floor(q * vec2(2.6, 3.4))); vec3 wall = vec3(0.66, 0.62, 0.52) * (0.72 + 0.28 * smoothstep(0.0, 6.0, q.y));
    lamp(s, vOwn.y > 0.5 ? mix(wall, vec3(0.30, 0.22, 0.15) * things, shelf) * vec3(1.0, 0.82, 0.58) : vec3(0.52, 0.42, 0.30) * (0.7 + 0.5 * vnoise(world.xz)), 1.9 * vOwn.y);
  }
  else if (kind == ${CHECKED}) { vec2 e = clamp((abs(fract(q * 0.5) - 0.5) - 0.25) / px * 2.0 + 0.5, 0.0, 1.0); s.albedo = mix(vec3(0.72), vec3(0.018), mix(e.x + e.y - 2.0 * e.x * e.y, 0.5, smoothstep(0.5, 1.4, max(px.x, px.y)))); s.rough = 0.5; }
  else if (kind == ${WORDS}) { float ink = texture(uWords, vec2(q.x * ${f(ROW / SHEET_SIZE)}, q.y * ${f(ROW / SHEET_SIZE)})).r; if (ink < 0.5) discard; s.albedo = vOwn.y > 0.5 ? vec3(0.80, 0.74, 0.58) : vec3(0.022, 0.024, 0.028); s.rough = 0.6; }
  else if (kind == ${GLASS}) {
    int which = int(vOwn.y + 0.5);
    if (which == ${FLOOD}) { float r = length(fract(q) * 2.0 - 1.0); lamp(s, vec3(1.0, 0.93, 0.80), r > 0.93 ? 1.5 : mix(34.0, 12.0, r)); }
    else if (which == ${TUBE}) lamp(s, vec3(1.0, 0.92, 0.78), 9.0);
    else if (which <= ${RED}) lamp(s, which == ${AMBER} ? vec3(1.0, 0.50, 0.08) : vec3(1.0, 0.06, 0.03), 5.0);
    else {
      float r = length(q); if (r > 1.0) discard; bool winner = which >= ${WINNER}; int lane = winner ? which - ${WINNER} : which >= ${START + 7} ? 1 : 0, i = winner ? 7 : which - ${START} - lane * 7; vec4 L = lane == 0 ? uMine : uTheirs; int code = int(L.x + 0.5);
      vec3 tone = i < 2 ? vec3(1.0, 0.86, 0.58) : i < 5 ? vec3(1.0, 0.44, 0.02) : i == 6 ? vec3(1.0, 0.035, 0.02) : vec3(0.05, 1.0, 0.20);
      bool on = winner ? L.w > 0.5 && vOwn.z == uStrip.x && fract(uTime.x * 2.2) < 0.62 : i < 2 ? code >= 1 && code < 5 : code == i;
      if (on) lamp(s, mix(tone, vec3(1.0), 0.45 * smoothstep(0.75, 0.0, r)), mix(26.0, 9.0, r * r));
      else { s.albedo = tone * (0.018 + 0.03 * vnoise(q * 9.0)) * (i == 6 ? 0.6 : 1.0); /* dark glass, also in the head lamps: nobody may take it for a red light */ s.rough = 0.16; s.model = MODEL_COAT; s.normal = normalize(s.geo + vec3(q * 0.45, 0.0)); }
    }
  } else if (kind == ${FIGURES}) { // rows of small lamps
    vec4 L = vOwn.y < 0.5 ? uMine : uTheirs; bool live = vOwn.z == uStrip.x; float cell = 0.058, near = 1.0 - smoothstep(0.25, 0.6, px.x / cell); vec2 g = fract(q / cell) - 0.5, p = mix(q, (floor(q / cell) + 0.5) * cell, near);
    float aa = mix(1.4 * px.x, 0.02, near), a = L.y >= 0.0 ? number((p - vec2(0.34, 0.88)) / 0.70 * vec2(0.80, 1.0), L.y, L.z > 0.0 && L.y < 99.995 ? 2 : 1) * 0.70 : 9.0, b = L.z > 0.0 ? number((p - vec2(1.74, 0.16)) / 0.29 * vec2(0.86, 1.0), L.z, 0) * 0.29 : 9.0;
    float on = live ? max(1.0 - smoothstep(0.085 - aa, 0.085 + aa, a), 1.0 - smoothstep(0.042 - aa, 0.042 + aa, b)) : 0.0, bulb = mix(0.62, 1.0 - smoothstep(0.30, 0.46, length(g)), near);
    vec3 tone = L.x > 5.5 ? vec3(1.0, 0.05, 0.03) : L.w > 0.5 ? vec3(0.08, 1.0, 0.24) : vec3(1.0, 0.50, 0.04);
    if (on * bulb > 0.03) lamp(s, tone, 17.0 * on * bulb); else { s.albedo = vec3(0.012) + 0.02 * bulb; s.rough = 0.35; }
  }`,
};

export class Strip implements Extra {
  readonly veils: Veil[]; private readonly programs: SurfacePrograms; private readonly floods: Floods; private readonly flames: Flames; private readonly chutes: Parachutes; private mesh?: Mesh; private words?: Tex;
  private readonly mine = new Float32Array([0, -1, 0, 0]); private readonly theirs = new Float32Array([0, -1, 0, 0]); private line = -1;
  constructor(private readonly r: Renderer) { this.programs = compileSurface(r.g, surface); this.flames = new Flames(r); this.veils = [this.floods = new Floods(r), this.flames]; this.chutes = new Parachutes(r); }

  async load() {
    this.unload(); this.chutes.load(); this.r.fire = this.flames.glow; const { g } = this.r, page = new OffscreenCanvas(SHEET_SIZE, SHEET_SIZE), c = page.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, SHEET_SIZE, SHEET_SIZE);
    c.fillStyle = '#fff'; c.font = `600 ${ROW}px "FOC Cond", sans-serif`; const wide = SAYS.map((text, i) => { c.fillText(text, 4, ROW * i + ROW * .85, SHEET_SIZE - 8); return Math.min(SHEET_SIZE, c.measureText(text).width + 8) / ROW; });
    const image = page.transferToImageBitmap(); this.words = g.texture({ width: SHEET_SIZE, height: SHEET_SIZE, format: 'srgb8a', filter: 'mip', levels: 0, aniso: 8, name: 'strip words' }); g.upload(this.words, image); image.close(); g.mips(this.words);
    const b = new Build(); build(b, wide);
    this.mesh = g.mesh({ data: [{ bytes: new Float32Array(b.v), stride: 48, attributes: [{ name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 12 }, { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 24 }, { name: 'extra', loc: ATTR.extra, size: 4, type: 'f32', offset: 32 }] }], index: new Uint16Array(b.ix) });
  }
  update(scene: SceneFrame, time: number) {
    const v: StripView | undefined = scene.strip; this.line = v?.line ?? -1; this.floods.power = this.flames.power = 1 / this.r.air.exposure; this.flames.update(scene, time); this.chutes.update(scene, time);
    for (let i = 0; i < 2; i++) { const to = i ? this.theirs : this.mine; to[0] = v?.lamp[i] ?? 0; to[1] = v?.clock[i] ?? -1; to[2] = v?.speed[i] ?? 0; to[3] = v && v.won === (i ? -1 : 1) ? 1 : 0; }
  }
  draw(pass: 'g' | 'shadow' | 'probe') {
    if (pass === 'shadow' || !this.mesh) return; const { g } = this.r, p = this.programs[pass].use(); p.t('uWords', this.words!).v('uMine', this.mine).v('uTheirs', this.theirs).f('uStrip', this.line, 1 / this.r.air.exposure);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('back'); g.draw(this.mesh); if (pass === 'g') this.chutes.draw();
  }
  unload() { this.chutes.unload(); this.r.fire = null; const { g } = this.r; g.freeTexture(this.words); g.freeMesh(this.mesh); this.words = this.mesh = undefined; }
}
