import { SHIN } from '../shed/crew.ts';
import { Cloth } from './cloth.ts';
import { bones, CUFF, Panel, Suit } from './cut.ts';
import type { SurfaceDef } from '../surface.ts';

/** Turn round the joint by a share of the angle. Averaging positions here flattens an elbow on a tight bend.
 * A folded sleeve has a little more cloth to spare. Keep both the wind and the folds in the previous picture too. */
export const BEND = `
uniform vec4 uBones[${bones.length}], uFit; // pivots and rows, cosine and sine of the arch, build, speed (-1 from the saddle)
uniform vec4 uEase; // room in the sleeve, a board pinned to the back, short scarf, width in a car
float span(int row, int frame) {
  vec4 stored = texelFetch(uParts, ivec2(4,row), 0);
  return frame == 0 ? stored.w : stored.x;
}
vec3 bend(int frame, float time, out vec3 normal, out float squeeze) {
  vec4 a = uBones[int(aExtra.x)], b = uBones[int(aExtra.y)];
  int elbow = b.w < 0.0 ? int(-b.w) - 1 : int(b.w);
  vec4 low = texelFetch(uParts, ivec2(frame, elbow), 0), at = texelFetch(uParts, ivec2(frame+1, elbow), 0);
  if (aExtra.w >= ${Panel.Driving}u) {
    // The knuckles and fingers keep their place on the wheel. Follow the end of
    // the forearm at the wrist, including in the previous frame for motion blur.
    vec3 hand = aPosition - b.xyz;
    vec3 n = aNormal;
    float open = span(elbow, frame) - 1.0;
    if (open > 0.0 && aExtra.w == ${Panel.Thumb}u) {
      hand.y += .004 * smoothstep(.0, .02, hand.z) * open;
    } else if (open > 0.0 && aColor.w > 0.0) {
      // Bend just the last two joints over a passing spoke.
      float angle = 1.16 * aColor.w * open;
      vec2 joint = vec2(-.032, .001);
      mat2 curl = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
      hand.yz = joint + curl * (hand.yz-joint);
      n.yz = curl * n.yz;
    }
    vec3 p = at.xyz + qrot(low, hand * uEase.w);
    if (aExtra.z > 0u) {
      bool left = aExtra.y == 12u;
      int fore = int(left ? uBones[2].w : uBones[7].w);
      vec3 elbowAt = texelFetch(uParts, ivec2(frame+1, fore), 0).xyz;
      vec4 sleeve = texelFetch(uParts, ivec2(frame, fore), 0);
      vec3 end = elbowAt + qrot(sleeve, vec3(0.0, -${CUFF.toFixed(3)} * span(fore,frame), 0.0));
      vec3 cuff = vec3(left ? -.104 : .104, .114, -.012);
      p += (end - at.xyz - qrot(low, cuff * uEase.w)) * (float(aExtra.z)/255.0);
    }
    normal = qrot(low, n); squeeze = 0.0;
    return p;
  }
  // From the saddle the upper arm is hidden. Its old turn must not tug the cuff in the next picture.
  bool lowerOnly = uEase.w == 0.0 && (uFit.w < -1.5 || (uFit.w < 0.0 && aExtra.w == ${Panel.Sleeve}u));
  vec4 high = aExtra.x == aExtra.y || lowerOnly ? low : texelFetch(uParts, ivec2(frame, int(a.w)), 0);
  if (at.w == 0.0 && a.w >= 0.0) {
    // At a sprint the knees carry the wheel of feet and both shins disappear.
    low = high;
    at.xyz = texelFetch(uParts, ivec2(frame+1, int(a.w)), 0).xyz + qrot(high, b.xyz - a.xyz);
  }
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
    if (uEase.y > .5 && aExtra.x == 0u && aExtra.y == 0u) {
      // Leave room behind the pocket. Its corners stay on the old brass pins.
      float under = (1.0 - smoothstep(.098,.133,abs(p.x))) * (1.0 - smoothstep(.13,.165,abs(p.y-.315)));
      p.z -= .91 * under * max(0.0, p.z - .145);
      if (aExtra.w == ${Panel.Holder}u) p = aPosition;
    }
    if (uEase.z > .5 && aExtra.w == ${Panel.Tail}u) p = vec3(.9*p.x,p.y+.23*p.z,.68*p.z);
  }
  vec3 shift = vec3(0);
  if (uEase.w > 0.0) {
    // In the cab, bones are measured in that particular car. Scale each half on its own side of
    // the bend. The cap of a sleeve starts exactly on the armhole, even if the shoulder reaches.
    float width = uEase.w, lower = span(elbow,frame);
    float upper = a.w == b.w ? lower : span(int(a.w),frame);
    float lengthwise = p.y > 0.0 ? upper : lower;
    if (aExtra.x == 0u && aExtra.y != 0u) {
      vec3 seat = texelFetch(uParts, ivec2(frame+1, int(a.w)), 0).xyz;
      shift = (1.0 - weight) * (seat + qrot(high, b.xyz * vec3(width,upper,width)) - at.xyz);
      lengthwise = mix(upper, lower, weight);
    }
    if (aExtra.x >= 12u) {
      // The reader's gauntlet turns back into the sleeve.
      int fore = int(aExtra.x == 12u ? uBones[2].w : uBones[7].w);
      vec4 sleeve = texelFetch(uParts, ivec2(frame, fore), 0);
      float cuff = smoothstep(.022,.09,p.y);
      q = normalize(mix(q, dot(q,sleeve)<0.0 ? -sleeve : sleeve, cuff));
      lengthwise = mix(width, max(width, span(fore,frame)), cuff);
    }
    // A close cut through the elbow keeps both sleeves inside the lining at full lock.
    if (aExtra.x == 1u || aExtra.x == 6u) width *= (1.0 - .25 * weight * (1.0-weight)) * (1.0 - .215 * smoothstep(.135,.272,-p.y));
    vec3 scale = vec3(width,lengthwise,width);
    p *= scale; n = normalize(n / scale);
  }
  normal = qrot(q, n);
  vec3 pos = at.xyz + qrot(q, p) + shift;
  if (aExtra.w == ${Panel.Sleeve}u) {
    // Gravity projected across the arm. A loose sleeve has two flat sides and a fold at the bottom.
    vec3 axis = qrot(q, vec3(0,1,0)), down = axis * axis.y - vec3(0,1,0);
    float hang = max(0.0, dot(normal, down));
    float room = (aExtra.x == 0u ? weight : 1.0) * smoothstep(.0, .15, aUv.y) * (1.0 - smoothstep(.45, .56, aUv.y));
    pos += uEase.x * room * (down * (.24 + hang * hang) - normal * .23 * max(0.0, dot(down, down) - hang));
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
  int piece = int(vPiece), suit = int(uLook.y); vec4 dye = uDye[piece]; int cloth = int(dye.w);
  bool coat = piece == ${Panel.Back}, arm = piece == ${Panel.Sleeve}, leg = piece == ${Panel.Trouser}, strap = piece == ${Panel.Belt};
  bool tweed = cloth == ${Cloth.Tweed}, shell = cloth == ${Cloth.Nylon};
  bool bare = cloth == ${Cloth.Skin}, leather = cloth == ${Cloth.Hide}, nap = cloth == ${Cloth.Towelling} || cloth == ${Cloth.Knit} || cloth == ${Cloth.HidePile}, oil = cloth == ${Cloth.Wax}, silk = cloth == ${Cloth.Silk}, jean = cloth == ${Cloth.Denim};
  float wear = vCol.g, shade = vCol.r, side = abs(vRest.x), px = max(length(fwidth(vRest)), .0001);
  float soft = (oil || suit == ${Suit.Gown}) && (coat || arm) ? .2 * smoothstep(.0016, .0047, px) : 0.0;
  shade += soft * (1.0 - shade);
  vec3 albedo = dye.rgb;
  s.ao = shade;
#ifdef PASS_PROBE
  s.albedo = albedo * shade; return;
#else
  float u = vUV.x, v = vUV.y, y = vRest.y;
  float around = coat || strap || piece == ${Panel.Edge} || piece == ${Panel.Seat} || piece == ${Panel.Pocket} || piece == ${Panel.Tape} ? 1.0 :
    arm || piece == ${Panel.Facing} ? .46 : leg || piece == ${Panel.Sock} ? .51 : 1.0;
  vec2 st = vec2(u * around, v);
  if (piece >= ${Panel.Driving}) st *= leather ? 1.75 : .72;
  if (piece == ${Panel.Pad} || piece == ${Panel.Hump} || piece == ${Panel.Armour}) st *= piece == ${Panel.Hump} ? vec2(.09,.28) : vec2(.104,.097);
  // The shallow undulations have their own, much longer repeat. Both rolls stay with the grain as the cloth turns.
  vec4 roll = texture(uThread, vec3(st / (nap ? .064 : leather ? .082 : tweed ? .097 : .042), dye.w)) - .5;
  vec4 broad = texture(uThread, vec3(st * vec2(4.0, 2.9), ${Cloth.Crease}.0)) - .5;
  float folds = smoothstep(.14, .38, abs(vCol.b - .45)), relief = 0.0, seam = .1, thread = 0.0;
  if (coat || arm || leg) {
    vec3 coords = vec3(u, coat ? v/.58 : arm ? (v+.14)/.76 : (v+.09)/.96, coat ? 0.0 : arm ? 1.0 : 2.0);
    vec2 pressed = texture(uFolds, coords).rg - .502;
    float close = (.92 + vSqueeze * .47) * (1.0 - soft);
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
    if (arm) {
      seam = min(seam, vJoin);
      thread = max(thread, cord(vJoin - .005,.0015,px));
      relief += .0019 * cord(vJoin - .008,.008,px);
    }
    if (leg && silk) {
      float width = abs(fract((u + .015) * 11.0) - .5) / 11.0 * around;
      float stripe = cord(width, .0027, px) + .6 * cord(width - .005, .0008, px);
      float turn = v - .111;
      stripe = max(stripe * smoothstep(-px,px,turn), cord(turn, .003, px));
      albedo = mix(albedo, uDye[${Panel.Back}].rgb, min(1.0, stripe * 1.3));
      seam = min(seam, abs(turn+.008));
      thread = max(thread, cord(turn+.012,.0011,px));
    }
  } else if (piece == ${Panel.Edge} && suit == ${Suit.Gown}) {
    seam = abs(v-.121);
    thread = cord(v-.129,.0013,px);
  } else if (piece == ${Panel.Driving} || piece == ${Panel.Thumb}) {
    // Keep the short stitches on the sleeve side of the knuckles. The seam curves round the ball of the thumb.
    bool thumb = piece == ${Panel.Thumb};
    float back = abs(u) - (.023 - .14*v), inside = u + .051 + .007*sin(v * 43.0);
    float turn = thumb ? abs(u-.003) : min(abs(back),abs(inside));
    float extent = thumb ? smoothstep(.018,.03,-v)*(1.0-smoothstep(.134,.15,-v)) :
      smoothstep(.011,.025,v) * (1.0 - smoothstep(.072,.088,v));
    seam = turn - .003;
    thread = cord(turn, .00084, px) * extent;
    float dashed = mix(.57,.14+.86*smoothstep(-.51,-.03,cos(v*1160.0)),1.0-smoothstep(.0009,.0035,px));
    vec3 cotton = leather ? vec3(.69,.488,.247) : vec3(.87,.863,.801);
    albedo = mix(albedo, cotton, thread * dashed);
    relief += .0007 * cord(turn,.003,px) * extent;
    if (!thumb) {
      float edge = smoothstep(.076,.083,abs(u));
      albedo = mix(albedo, uDye[${Panel.Finger}].rgb, max(edge,smoothstep(.104,.118,v)));
      seam = min(abs(seam),abs(abs(u)-.075));
    }
  } else if (piece == ${Panel.Wristband}) {
    seam = abs(v-.1)-.009;
    thread = cord(abs(v-.1)-.006,.00085,px);
    vec2 centre = vec2(u+.033,v-.1);
    float stud = 1.0 - smoothstep(.0045-px,.0045+px,length(centre));
    albedo = mix(albedo, uDye[${Panel.Buckle}].rgb, stud);
    relief += .0027 * stud;
    seam = min(abs(seam),abs(length(centre)-.0055));
  } else if (piece == ${Panel.Webbing}) {
    float edge = abs(u) - .025;
    seam = edge;
    thread = max(cord(edge + .0025, .0012, px), .61 * cord(edge + .007, .001, px));
    float rib = cos(u * 1430.0) * (1.0 - smoothstep(.0008,.003,px));
    albedo *= 1.0 + .108 * rib;
    relief += .0017 * cord(edge, .004, px);
  } else if (piece == ${Panel.Holder}) {
    float turn = max(side - .089, abs(y-.315)-.121);
    seam = turn + .013;
    thread = cord(turn+.008,.0015,px);
    albedo += vec3(.134,.093,.043) * cord(turn+.002,.0028,px);
  } else if (piece == ${Panel.Facing} && suit == ${Suit.Rally}) {
    float piping = cord(v-.557,.003,px);
    albedo = mix(albedo, uDye[${Panel.Piping}].rgb, piping);
    thread = cord(v-.566,.001,px);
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
  if (piece == ${Panel.Pad}) {
    float bound = .079 * (1.0 - max(abs(u), abs(v)));
    seam = bound - .004;
    thread = cord(bound - .008, .0012, px);
    float rib = abs(fract((v + .145*u*u)*3.5) - .5) * .027;
    float joint = cord(rib, .0025, px) * smoothstep(.007, .021, bound);
    albedo *= 1.0 - .3 * joint;
    relief += .0021 * joint;
  } else if (piece == ${Panel.Hump}) {
    float edge = .091 * (abs(u) - .7) - .012 * cos(4.9*v);
    seam = edge;
    float sweep = 1.0 - smoothstep(-px, px, edge);
    albedo = mix(uDye[${Panel.Pad}].rgb, uDye[${Panel.Team}].rgb, sweep);
    albedo = mix(albedo, uDye[${Panel.Piping}].rgb, cord(edge + .013, .006, px));
    float vent = (1.0 - smoothstep(.24,.35,abs(u))) * smoothstep(.23,.33,v) * (1.0 - smoothstep(.71,.76,v));
    float slot = cord((fract(v*13.0)-.5)*.022,.004,px) * vent;
    albedo = mix(albedo, uDye[${Panel.Pad}].rgb, slot);
    relief -= slot * .0022;
  } else if (piece == ${Panel.Armour}) {
    float lock = min(.12 * (1.0-u), .089 * (1.0-v));
    float rim = cord(lock-.006, .004, px), rib = cord(.093*(v-.37+.21*u), .0065, px);
    float holes = length((fract(st/.011)-.5)*.011);
    float mesh = cord(holes, .003, px) * smoothstep(.009,.019,lock);
    seam = v*.092 - .012;
    albedo = mix(albedo, uDye[${Panel.Team}].rgb, max(rim, rib*.83)) * (1.0 - .62*mesh);
    relief += .0023 * (rim + rib - .5*mesh);
  } else if (piece == ${Panel.Lapel}) {
    float line = abs(side - .056 - .373 * (y-.236));
    seam = line; thread = cord(line - .005, .0014, px);
    relief -= .002 * cord(line, .012, px);
  } else if (piece == ${Panel.Glove} && !bare) {
    float welt = abs(fract((side - .19)/.022) - .5) * .022;
    float end = .21 + y;
    seam = abs(welt - .0087) + max(0.0, end - .044);
    thread = cord(end - .048, .0015, px);
    if (suit == ${Suit.Rally} || suit == ${Suit.Bright}) {
      float stripe = cord(end - .046, .005, px);
      albedo = mix(albedo, uDye[${Panel.Piping}].rgb, stripe);
      relief += .0015 * stripe;
    }
    relief += cord(welt, .006, px) * .0013 * (1.0-smoothstep(.018,.053,end));
  } else if (piece == ${Panel.Boot}) {
    float welt = y + .935 - .039 - .018*smoothstep(.064,.136,-vRest.z);
    seam = welt; thread = cord(welt - .005, .0011, px);
  }
  if (tweed) {
    vec2 tartan = abs(fract(st / .075 + .5) - .5) * .075;
    albedo *= 1.0 - .38 * (cord(tartan.x,.002,px)+cord(tartan.y,.0023,px));
    albedo += vec3(.046,.026,.01) * (cord(tartan.x-.006,.0013,px)+cord(tartan.y-.006,.0012,px));
  } else if (suit == ${Suit.Chef} && leg) {
    vec2 checks = smoothstep(-.09,.09,sin(st*381.0));
    albedo += (.265 * (checks.x+checks.y) + .165*checks.x*checks.y - .306) * (1.0-smoothstep(.003,.009,px)) + .284;
  }
  if (suit == ${Suit.Bright} && (coat || arm || leg)) {
    float p = coat ? y - .365 + .32 * side : arm ? v - .15 : .51 * (u-.25);
    float width = leg ? .018 : .048, outside = abs(p)-width;
    albedo = mix(albedo, uDye[${Panel.Team}].rgb, 1.0-smoothstep(-px,px,outside));
    albedo = mix(albedo, uDye[${Panel.Piping}].rgb, cord(outside-.011,.0085,px));
    seam = min(seam, abs(outside-.021));
  }
  if ((suit == ${Suit.Rally} || suit == ${Suit.Leather} || suit == ${Suit.Jersey}) && (coat || arm || leg)) {
    float d = coat ? y - .329 - side*.36 : arm ? v - .174 : (.25 - u)*.51;
    float w = leg ? .014 : .031;
    float panel = 1.0 - smoothstep(w-px, w+px, abs(d)), edging = cord(abs(d) - w - .009, .0065, px);
    if (leg) {
      // Finish the tape square at the cross seam, clear of the gusset as the hip folds.
      float across = v - .101, cut = smoothstep(-px,px,across);
      panel *= cut;
      edging = max(edging*cut, cord(across, .0055, px) * (1.0-smoothstep(.027-px,.027+px,abs(d))));
      seam = min(abs(seam), abs(across + .009));
      thread = max(thread, cord(across + .013,.0013,px));
    }
    if (suit == ${Suit.Leather} && coat) {
      float edge = side - .14 + .021 * cos(7.5*y);
      albedo = mix(albedo, uDye[${Panel.Pad}].rgb, smoothstep(-.005,.005,edge));
      seam = min(abs(seam),abs(edge));
    }
    albedo = mix(albedo, uDye[${Panel.Team}].rgb, panel);
    albedo = mix(albedo, uDye[${Panel.Piping}].rgb, edging);
    relief += .0016 * edging + .0008 * panel;
    if (suit == ${Suit.Rally}) {
      vec2 q = abs(fract(vec2(st.x+st.y,st.x-st.y) * 12.0) - .5) * .083;
      float channel = min(q.x,q.y);
      float quilt = (arm ? smoothstep(.007,.017,vJoin) : 1.0) * (1.0-.77*max(panel,edging));
      relief -= .0013 * cord(channel,.006,px) * quilt;
      shade *= 1.0 - .22 * cord(channel,.0026,px) * quilt;
    }
  }
  float glint = 0.0;
  if (uLook.z > .5 && (coat || arm || leg)) {
    // Rows of overlapping sequins. Each one leans a little towards its neighbour.
    vec2 dots = st * 89.0;
    dots.x += .5 * mod(floor(dots.y),2.0);
    float radius = length(fract(dots)-.5)*.0112;
    glint = (1.0-smoothstep(.003,.007,px)) * (1.0-smoothstep(.004,.005,radius));
    relief += glint * (.0012 * fract(dots.y) + .001 * cord(radius-.0035,.0007,px));
    albedo += vec3(.22,.146,.136) * glint;
  }
  float inset = cord(seam, .0025, px);
  thread *= .61 + .39 * cos(1060.0 * (v+st.x)) * (1.0 - smoothstep(.001, .005, px));
  relief += .0008 * thread - .0011 * inset;
  float fiber = bare ? .0 : nap ? .92 : tweed ? .81 : shell ? .31 : jean ? .65 : oil ? .27 : leather ? .10 : .46;
  float edge = sq(1.0 - saturate(abs(dot(normalize(s.rel), s.geo))));
  float fade = wear * (.65 + broad.a * .75) + thread * .45;
  albedo *= (1.0 - .21 * inset + .37 * thread) * (1.0 + roll.b * (nap ? 1.03 : .77) + broad.b * (leather ? .83 : .67));
  albedo *= (.60 + .40 * shade) * (.85 + fade * .4 + (vCol.b - .45) * .28);
  albedo += (vec3(.038, .028, .015) * max(0.0, fade - .19) + albedo * .32 * edge + vec3(.026) * edge) * (leather ? .54 : fiber);
  float polish = roll.a * .24 + broad.a * .19 + fade * .113;
  float wet = saturate(uDirt.z);
  s.rough = clamp((bare ? .61 : leather ? .55 : shell ? .57 : oil ? .62 : silk ? .49 : nap ? .975 : .87) - polish - wet * .13, .25, 1.0);
  if (!bare && !leather && cloth != ${Cloth.Metal} && cloth != ${Cloth.Rubber}) { s.model = MODEL_CLOTH; s.param = fiber; }
  if (cloth == ${Cloth.Metal}) { s.param = .76; s.rough = .35; }
  if (glint > .21) { s.model = MODEL_PLAIN; s.param = .74; s.rough = .26; }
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
    varyings: ['vec2 vUV', 'vec4 vCol', 'vec3 vRest', 'float vSqueeze', 'float vJoin', 'flat uint vPiece'],
    vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv;
      layout(location=4) in vec4 aColor; layout(location=5) in uvec4 aExtra;
      uniform sampler2D uParts; uniform vec4 uAt, uWas;
      ${BEND}`,
    vertex: `rel = uAt.xyz + bend(0, uTime.x, normal, vSqueeze);
#ifdef PASS_G
      vec3 last; float old; prevRel = uWas.xyz + bend(2, uTime.w, last, old);
#endif
      vJoin = aExtra.x == 0u ? .12 * sqrt(float(aExtra.z) / 255.0) : .12;
      vUV = aUv; vCol = aColor; vRest = aPosition; vPiece = aExtra.w;`,
    surfaceHead: CLOTH, surface: ghost + FINISH,
  };
}
