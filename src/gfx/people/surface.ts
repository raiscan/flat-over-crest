import { SHIN } from '../shed/crew.ts';
import { Cloth } from './cloth.ts';
import { bones, Panel } from './cut.ts';
import type { SurfaceDef } from '../surface.ts';

/** Turn round the joint by a share of the angle. Averaging positions here flattens an elbow on a tight bend.
 * A folded sleeve has a little more cloth to spare. Keep both the wind and the folds in the previous picture too. */
export const BEND = `
uniform vec4 uBones[${bones.length}], uFit; // pivots and rows, cosine and sine of the arch, build, speed (-1 from the saddle)
uniform float uEase;
vec3 bend(int frame, float time, out vec3 normal, out float squeeze) {
  vec4 a = uBones[int(aExtra.x)], b = uBones[int(aExtra.y)];
  int elbow = b.w < 0.0 ? int(-b.w) - 1 : int(b.w);
  vec4 low = texelFetch(uParts, ivec2(frame, elbow), 0), at = texelFetch(uParts, ivec2(frame+1, elbow), 0);
  // From the saddle the upper arm is hidden. Its old turn must not tug the cuff in the next picture.
  bool lowerOnly = uFit.w < 0.0 && aExtra.w == ${Panel.Sleeve}u;
  vec4 high = aExtra.x == aExtra.y || lowerOnly ? low : texelFetch(uParts, ivec2(frame, int(a.w)), 0);
  float d = dot(high, low), weight = float(aExtra.z) / 255.0;
  vec4 q = normalize(mix(d < 0.0 ? -high : high, low, weight));
  vec3 n = aNormal, p = aPosition - b.xyz;
  squeeze = 0.0;
  if (b.w < 0.0) {
    mat2 tilt = mat2(uFit.x, uFit.y, -uFit.y, uFit.x);
    p.yz = tilt * p.yz; p.y -= ${SHIN.toFixed(2)}; n.yz = tilt * n.yz;
  } else {
    // Close to the armhole swell about the spine, tapering into the sleeve. Leave wrists and feet on the controls.
    float scale = uFit.z * (aExtra.x == 0u ? 1.0 - weight : aExtra.x == aExtra.y ? 0.0 : .47);
    if (uFit.y > .1 && (aExtra.w == ${Panel.Trouser}u || aExtra.w == ${Panel.Sock}u)) scale -= .28 * smoothstep(.56, .65, -aPosition.y);
    p.xz += vec2(aExtra.x == 0u ? aPosition.x : p.x, p.z) * scale;
    float pull = (1.0 - abs(d)) * weight * (1.0 - weight) * 4.0;
    squeeze = min(1.0, pull * 4.0);
    // The arm reaching for the far grip takes up the slack across that shoulder blade.
    if (aExtra.x == 0u && aPosition.z > .015 && aPosition.y > .16) {
      int shoulder = int(aPosition.x < .0 ? uBones[1].w : uBones[6].w);
      float reach = smoothstep(.03, .64, 1.0 - abs(dot(high, texelFetch(uParts, ivec2(frame, shoulder), 0))));
      reach *= smoothstep(.015, .115, aPosition.z) * smoothstep(.16, .36, aPosition.y) * smoothstep(.0, .09, abs(aPosition.x)) * (1.0 - weight);
      p.z += .01 * reach; squeeze -= reach * .77;
    }
    float fold = (aColor.b - .45) * .029 * pull;
    float wind = aColor.w * max(0.0, uFit.w) * (.004 * sin(41.0 * aPosition.x + 31.0 * aPosition.y - 14.0 * time) + .003 * sin(55.0 * aPosition.z + time * 19.0));
    p += n * (fold + wind);
  }
  normal = qrot(q, n);
  vec3 pos = at.xyz + qrot(q, p);
  if (aExtra.w == ${Panel.Sleeve}u) {
    // Gravity projected across the arm. A loose sleeve has two flat sides and a fold at the bottom.
    vec3 axis = qrot(q, vec3(0,1,0)), down = axis * axis.y - vec3(0,1,0);
    float hang = max(0.0, dot(normal, down));
    float room = (aExtra.x == 0u ? weight : 1.0) * smoothstep(.0, .15, aUv.y) * (1.0 - smoothstep(.45, .56, aUv.y));
    pos += uEase * room * (down * (.24 + hang * hang) - normal * .23 * max(0.0, dot(down, down) - hang));
  }
  return pos;
}`;

const CLOTH = `
uniform sampler2DArray uThread, uFolds;
uniform vec4 uDye[${Panel.Count}];
uniform vec3 uLook; uniform vec4 uDirtCol, uDirt;

// Height of a line of piping, also used for the shadow of a welt. Fade to the mean when a pixel contains a few threads.
float cord(float distance, float radius, float px) {
  return (1.0 - smoothstep(radius * .27, radius + px, abs(distance))) * (radius / (radius + px * .55));
}
`;

const FINISH = `
  int piece = int(vPiece); vec4 dye = uDye[piece]; int cloth = int(dye.w);
  bool coat = piece == ${Panel.Back}, arm = piece == ${Panel.Sleeve}, leg = piece == ${Panel.Trouser}, strap = piece == ${Panel.Belt};
  bool leather = cloth == ${Cloth.Hide}, nap = cloth == ${Cloth.Towelling} || cloth == ${Cloth.Knit}, oil = cloth == ${Cloth.Wax}, silk = cloth == ${Cloth.Silk}, jean = cloth == ${Cloth.Denim};
  float wear = vCol.g, shade = vCol.r, side = abs(vRest.x), px = max(length(fwidth(vRest)), .0001);
  vec3 albedo = dye.rgb;
  s.ao = shade;
#ifdef PASS_PROBE
  s.albedo = albedo * shade; return;
#else
  float u = vUV.x, v = vUV.y, y = vRest.y;
  float around = coat || strap || piece == ${Panel.Edge} || piece == ${Panel.Seat} || piece == ${Panel.Pocket} || piece == ${Panel.Tape} ? 1.0 :
    arm || piece == ${Panel.Facing} ? .46 : leg || piece == ${Panel.Sock} ? .51 : 1.0;
  vec2 st = vec2(u * around, v);
  // The shallow undulations have their own, much longer repeat. Both rolls stay with the grain as the cloth turns.
  vec4 roll = texture(uThread, vec3(st / (nap ? .064 : leather ? .082 : .042), dye.w)) - .5;
  vec4 broad = texture(uThread, vec3(st * vec2(4.0, 2.9), ${Cloth.Crease}.0)) - .5;
  float folds = smoothstep(.14, .38, abs(vCol.b - .45)), relief = 0.0, seam = .1, thread = 0.0;
  if (coat || arm || leg) {
    vec3 coords = vec3(u, coat ? v/.58 : arm ? (v+.14)/.76 : (v+.09)/.96, coat ? 0.0 : arm ? 1.0 : 2.0);
    vec2 pressed = texture(uFolds, coords).rg - .502;
    float close = .92 + vSqueeze * .47;
    relief = .024 * pressed.r * close;
    shade *= clamp(1.0 + pressed.y * close, .5, 1.13);
    albedo *= clamp(1.0 + pressed.y * close, .62, 1.10);
    wear += max(0.0, pressed.r);
  }
  if (coat) {
    float back = smoothstep(.025, .09, vRest.z), open = smoothstep(.045, .145, side);
    float yoke = y - .401 + .015 * open - .008 * cos(14.0 * side);
    float stitch = side - .116 - .083 * (y - .22);
    seam = min(abs(yoke), abs(stitch) + max(0.0, max(.176-y, yoke))) + .09 * (1.0 - back);
    seam = min(seam, abs(vRest.z - .006) + max(0.0, y-.34));
    thread = max(cord(yoke - .006, .0012, px), cord(yoke + .004, .0012, px)) * back;
    relief += .0021 * cord(yoke - .009, .009, px) * back;
  } else if (arm || leg) {
    seam = abs(fract(u - (arm ? .324 : .25) + .5) - .5) * around;
    thread = cord(seam - .005, .00125, px);
    if (leg && silk) {
      float width = abs(fract((u + .015) * 11.0) - .5) / 11.0 * around;
      float stripe = cord(width, .0027, px) + .6 * cord(width - .005, .0008, px);
      albedo = mix(albedo, uDye[${Panel.Back}].rgb, min(1.0, stripe * 1.3));
    }
  } else if (piece == ${Panel.Knot}) {
    float turn = v - .051 + .019 * cos(u * 25.0);
    seam = abs(turn);
    albedo = mix(albedo, uDye[${Panel.Stripe}].rgb, .89 * cord(turn - .014, .004, px));
    albedo = mix(albedo, uDye[${Panel.Thread}].rgb, .93 * cord(turn - .023, .0015, px));
  } else if (piece == ${Panel.Scarf} || piece == ${Panel.Tail}) {
    bool ends = piece == ${Panel.Tail};
    float band = min(abs(v - (ends ? .187 : .042)), abs(v - (ends ? .213 : .098)));
    float selvedge = ends ? abs(abs(u) - .027) : abs(v - .029);
    float crosswise = cord(band, ends ? .005 : .007, px);
    float gold = cord(selvedge, .0015, px) + cord(band - .011, .00135, px);
    albedo = mix(albedo, uDye[${Panel.Stripe}].rgb, crosswise);
    albedo = mix(albedo, uDye[${Panel.Thread}].rgb, min(1.0, gold) * .92);
    relief += .0011 * (crosswise + gold);
    if (ends) seam = abs(v - .226);
  } else if (piece == ${Panel.Bib} && silk) {
    float width = abs(fract(vRest.x / .0464 + .5) - .5) * .0464;
    float stripe = cord(width, .0027, px) + .6 * cord(width - .005, .0008, px);
    albedo = mix(albedo, uDye[${Panel.Back}].rgb, min(1.0, stripe * 1.3));
    seam = abs(side - .012);
  } else if (piece == ${Panel.ShirtEdge}) {
    seam = side < .022 ? abs(side - .011) : abs(y + .77 * side - .476);
    float line = cord(seam - .0028, .0015, px);
    albedo = mix(albedo, uDye[${Panel.Back}].rgb, .76 * line);
    relief += .001 * line;
  } else if (piece == ${Panel.Button}) {
    vec2 d = vec2(side - .002, y - (y < .36 ? .32 : .399));
    albedo *= 1.0 - .92 * cord(length(d), .00155, px);
    float rim = abs(length(vec2(side, d.y)) - .0057);
    albedo = mix(albedo, uDye[${Panel.Back}].rgb, .65 * cord(rim, .00094, px));
  } else if (piece == ${Panel.Yoke}) {
    seam = v - .389;
    thread = max(cord(v - .393, .00135, px), cord(v - .401, .00125, px));
    relief += .0013 * cord(v - .396, .005, px);
  } else if (piece == ${Panel.Collar} || (piece == ${Panel.Facing} && nap && vRest.y < .045)) {
    float start = piece == ${Panel.Collar} ? .033 : .552;
    float piping = max(cord(v - start, .003, px), cord(v - start - .009, .00135, px));
    albedo = mix(albedo, uDye[${Panel.Back}].rgb, piping * .85);
    relief += piping * .0007;
  } else if (strap) {
    seam = abs(abs(y - .162) - .017);
    thread = cord(seam, .0013, px);
    if (silk) albedo = mix(albedo, vec3(.64, .574, .48), cord(seam, .002, px) * .79);
  } else if (piece == ${Panel.Tape}) {
    float teeth = cord(side, .0032, px) * (.72 + .28 * cos(v * 960.0) * (1.0 - smoothstep(.001, .005, px)));
    albedo = mix(albedo, vec3(.49, .271, .086), teeth); relief += .002 * teeth;
  }
  float inset = cord(seam, .0025, px);
  thread *= .61 + .39 * cos(1060.0 * (v+st.x)) * (1.0 - smoothstep(.001, .005, px));
  relief += .0008 * thread - .0011 * inset;
  float fiber = nap ? .92 : jean ? .65 : oil ? .27 : leather ? .10 : .46;
  float edge = sq(1.0 - saturate(abs(dot(normalize(s.rel), s.geo))));
  float fade = wear * (.65 + broad.a * .75) + thread * .45;
  albedo *= (1.0 - .21 * inset + .37 * thread) * (1.0 + roll.b * (nap ? 1.03 : .77) + broad.b * (leather ? .83 : .67));
  albedo *= (.60 + .40 * shade) * (.85 + fade * .4 + (vCol.b - .45) * .28);
  albedo += (vec3(.038, .028, .015) * max(0.0, fade - .19) + albedo * .32 * edge + vec3(.026) * edge) * (leather ? .54 : fiber);
  float polish = roll.a * .24 + broad.a * .19 + fade * .113;
  float wet = saturate(uDirt.z);
  s.rough = clamp((leather ? .55 : oil ? .62 : silk ? .49 : nap ? .975 : .87) - polish - wet * .13, .25, 1.0);
  if (!leather && cloth != ${Cloth.Metal} && cloth != ${Cloth.Rubber}) { s.model = MODEL_CLOTH; s.param = fiber; }
  if (cloth == ${Cloth.Metal}) { s.param = .76; s.rough = .35; }
  float soil = saturate((uDirt.x + uDirt.y * .5) * (.3 + wear + broad.b) * smoothstep(.32, .84, -y));
  s.albedo = mix(albedo * (1.0 - .18 * wet), uDirtCol.rgb, soil * .72);
  s.ao = clamp(shade * (1.0 - .105 * inset), .22, 1.0);
  // Convert the measured height of a seam to a slope, then add the two scales of grain.
  vec3 dx = dFdx(s.rel), dy = dFdy(s.rel), n = s.geo, a = cross(dy, n), b = cross(n, dx);
  vec2 ux = dFdx(st), uy = dFdy(st);
  float det = dot(dx, a);
  vec2 slopes = roll.rg * (nap ? .62 : .49) + broad.rg * (.16 + folds * .23);
  vec3 t = a * (dFdx(relief) - dot(slopes, ux)) + b * (dFdy(relief) - dot(slopes, uy));
  s.normal = normalize(n - t * (sign(det) / max(abs(det), 1e-10)));
#endif`;

export function surface(ghost: string): SurfaceDef {
  return {
    name: 'crew', twoSided: true, passes: ['g', 'probe'],
    varyings: ['vec2 vUV', 'vec4 vCol', 'vec3 vRest', 'float vSqueeze', 'flat uint vPiece'],
    vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv;
      layout(location=4) in vec4 aColor; layout(location=5) in uvec4 aExtra;
      uniform sampler2D uParts; uniform vec4 uAt, uWas;
      ${BEND}`,
    vertex: `rel = uAt.xyz + bend(0, uTime.x, normal, vSqueeze);
#ifdef PASS_G
      vec3 last; float old; prevRel = uWas.xyz + bend(2, uTime.w, last, old);
#endif
      vUV = aUv; vCol = aColor; vRest = aPosition; vPiece = aExtra.w;`,
    surfaceHead: CLOTH, surface: ghost + FINISH,
  };
}
