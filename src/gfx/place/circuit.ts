import type { LaterLook } from './index.ts';

/** What a circuit does to the road of a place. `layer`: which of its eight materials is the tar now; `over`: which one takes the place of what that was before; `dust`: what the wind and the wheels carry onto it */
export interface Tar { layer: number; over: number; dust: readonly [number, number, number]; /** how much of it, 0..1 */ dusty: number; /** how much of the longer way is loose stones, 0..1 */ stony?: number }

const PARAMS = '(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3)';
/** the road shader of a place under other names, so that a new one can call it */
const renamed = (road: string) => road.replace('void groundWeights(', 'void plainWeights(').replace('#define PAINT\n', '').replace('void groundPaint(', 'void plainPaint(');

/**
 * A road that is loose where it comes from, here tar from edge to edge but for the stretches of earth. The generator says "earth" with as much stone in the mask of the ground
 * as round a house (YARD in src/stage/yard.ts); the longer way is earth too, though it lies beside the road. The look of the earth, and of the land, stays that of the place.
 */
export const tarred = (road: string, { layer, over, dust, dusty, stony = 0.28 }: Tar): string => `${renamed(road)}
float bareTar = 0.0, bareLane = 0.0;
void groundWeights${PARAMS} {
  float grain = vnoise(xz * 6.3) - 0.5, near = rocky + (n2 - 0.5) * 0.10 + grain * 0.05, earth = smoothstep(0.11, 0.25, near) * (1.0 - smoothstep(0.44, 0.58, near)), on = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.10, 0.06, e + (n2 - 0.5) * 0.30 + grain * 0.12);
  plainWeights(w, puddle, d, e, wetMask, canopy, rocky * (1.0 - earth), growth, N, xz, n1, n2, n3);
  w[${over}] += w[${layer}]; w[${layer}] = 0.0; bareTar = on * (1.0 - earth); bareLane = earth * smoothstep(-0.6, 0.6, d > 99.0 || d < -99.0 ? 1.0 : e);
  float loose = saturate(${stony.toFixed(2)} + 0.5 * smoothstep(0.40, 0.75, n1 * 0.55 + n2 * 0.45) + grain * 0.5), side = on * smoothstep(-0.85, 0.05, e + (n1 - 0.5) * 1.1 + (n2 - 0.5) * 0.8 + grain * 0.4) * 0.55;
  for (int i = 0; i < LAYERS; i++) w[i] *= (1.0 - bareTar) * (1.0 - bareLane);
  w[0] += bareLane * (1.0 - loose); w[1] += bareLane * loose + bareTar * side; w[${layer}] += bareTar * (1.0 - side);
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz;
  if (bareLane > 0.5) { c *= mix(0.84, 1.10, vnoise(xz * 0.45 + 9.0)); r = mix(r, 1.0, 0.5); return; }
  if (bareTar < 0.5) { plainPaint(c, r, d, e, world, N, n1, n2, n3, dist); return; }
  // polished where the wheels run, mended here and there with darker tar, crazed where the ground has given way; a white line along each edge, half worn away
  float off = (abs(d) - 1.1) / 0.9, track = exp(-off * off), px = max(0.02, dist * 0.0012); c *= 1.0 - 0.14 * track; r *= 1.0 - 0.08 * track;
  float mend = vnoise(xz * 0.23 + 17.0) + (n2 - 0.5) * 0.10, patched = smoothstep(0.700, 0.712, mend) * smoothstep(-0.4, -0.7, e), seam = smoothstep(0.018, 0.004, abs(mend - 0.706)) * smoothstep(-0.4, -0.7, e); c *= 1.0 - 0.30 * patched - 0.28 * seam; r = mix(r, 0.62, 0.6 * patched);
  float tired = smoothstep(0.52, 0.70, n1 * 0.55 + n2 * 0.45) * (1.0 - smoothstep(8.0, 26.0, dist)) * (1.0 - patched); if (tired > 0.01) tired *= 1.0 - smoothstep(0.010, 0.050 + dist * 0.003, crazed(xz * 2.7 + (vec2(n2, vnoise(xz * 11.0)) - 0.5) * 0.7)); c *= 1.0 - 0.40 * tired;
  float line = (1.0 - smoothstep(0.07 - px * 0.5, 0.07 + px, abs(e + 0.42))) * min(1.0, 0.14 / (px * 1.5)) * smoothstep(0.20, 0.44, n1 * 0.5 + n2 * 0.5); c = mix(c, vec3(0.62, 0.61, 0.57), line * 0.85); r = mix(r, 0.45, line);
  float blown = smoothstep(0.38, 0.78, vnoise(xz * 0.31 + 3.0) * 0.55 + n2 * 0.45) * 0.6 + smoothstep(-1.9, -0.1, e + (n1 - 0.5) * 1.2) * 0.7; blown = saturate(blown * (1.0 - 0.5 * track)) * ${dusty.toFixed(2)};
  c = mix(c, vec3(${dust.map(x => x.toFixed(3)).join(', ')}) * (0.75 + 0.5 * n2), blown); r = mix(r, 0.95, blown);
}
`;

/**
 * The same the other way round: a road that is hard where it comes from, and here loose on some stretches and on the longer way. Two of its materials (they may be the same one)
 * make up the loose part; `curb` metres of drain or bank beside its tar are left out, for a circuit has none; `after` is a line of the place's own for the colour of the loose part.
 */
export const loosened = (road: string, { layers: [a, b], curb = 0, after = '' }: { layers: readonly [number, number]; curb?: number; after?: string }): string => `${renamed(road)}
float bareEarth = 0.0;
void groundWeights${PARAMS} {
  float grain = vnoise(xz * 6.3) - 0.5, near = rocky + (n2 - 0.5) * 0.10 + grain * 0.05, edge = e + (n2 - 0.5) * 0.45 + (n1 - 0.5) * 0.35 + grain * 0.25;
  bareEarth = smoothstep(0.11, 0.25, near) * (1.0 - smoothstep(0.44, 0.58, near)) * (d > 99.0 || d < -99.0 || e > 2.0 ? 1.0 : 1.0 - smoothstep(-0.10, 0.30, edge) * step(rocky, 0.27) );
  plainWeights(w, puddle, d, e > 0.0 ? e + ${curb.toFixed(2)} : e, wetMask, canopy, rocky * (1.0 - bareEarth), growth, N, xz, n1, n2, n3);
  float loose = saturate(0.35 + 0.6 * smoothstep(0.36, 0.72, n1 * 0.55 + n2 * 0.45) + grain * 0.5); for (int i = 0; i < LAYERS; i++) w[i] *= 1.0 - bareEarth; w[${a}] += bareEarth * (1.0 - loose); w[${b}] += bareEarth * loose;
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz; if (bareEarth < 0.5) { plainPaint(c, r, d, e > 0.0 ? e + ${curb.toFixed(2)} : e, world, N, n1, n2, n3, dist); return; }
  float off = (abs(d) - 1.0) / 0.7, track = d > 99.0 || d < -99.0 ? 0.0 : exp(-off * off); c *= mix(0.84, 1.10, vnoise(xz * 0.45 + 9.0)) * (1.0 - 0.12 * track); ${after}
}
`;

/** Everything that stands beside a circuit is a model called like itself; animals are drawn by src/gfx/animals */
export const layCircuit: NonNullable<LaterLook['lay']> = (p, add, _, rng) => { if (!/^(moose|kangaroo|roo_mum|beast:.*|own:.*)$/.test(p.type)) add(p.type, p.x, p.y, p.z, p.yaw, rng.next(), p.type === 'shut' ? p.n : 1 /* across a small board or a wide one */, 1, 1, p.type === 'stripes0' ? p.n ?? 0 : 0 /* paint lies on the road as that leans */); };
/** from how far one sees what every circuit has */
export const SEEN = { stand: 900, tyres: 320, joker: 700, people: 420, rest: 500 };
