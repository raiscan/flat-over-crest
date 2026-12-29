import { LAMP_GLSL } from '../glsl.ts';
import { IDS_GLSL } from '../ids.ts';
import type { SurfaceDef } from '../surface.ts';
import { sundayClothes } from '../sunday.ts';
import { POSE_PREVIOUS } from './pose.ts';

export const propSurface: SurfaceDef = {
  name: 'props',
  varyings: ['vec2 vUV', 'vec3 vTint', 'vec3 vLocal', 'flat int vTile', 'flat int vMode', 'flat float vSeed'],
  vertexHead: `
    ${IDS_GLSL}
    uniform sampler2D uProps, uPoses;
    uniform int uMode;
    uniform float uTall;
    layout(location=0) in vec3 aPosition;
    layout(location=1) in vec3 aNormal;
    layout(location=3) in vec2 aUv;
    layout(location=4) in vec4 aColor;
    layout(location=5) in uvec4 aExtra;

    vec3 yawTurn(vec3 p, float a) {
      float c = cos(a), s = sin(a);
      return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
    }

    // Telephone, flag, long lens, cup and the hood when it is up (has: + 8) are part of every model that may need them; whoever has none folds them away to a point.
    // Heads are built with the mouth at rest. Around it, "head with head" as the two joints marks how far a point goes down or up when it opens.
    vec3 mouth(float open) {
      if (aExtra.x != aExtra.y) return vec3(0.0);
      float k = float(aExtra.z), down = min(k, 127.0) / 127.0 * .036, up = max(0.0, k - 128.0) / 127.0 * .012;
      return vec3(0.0, k > 128.0 ? up : -down, k > 128.0 ? 0.0 : down * .25) * open;
    }

    bool putAway(int kind, int has) {
      if (kind == 79) return has < 8;
      has &= 7;
      return kind == 76 && has != 1 || (kind == 77 || kind == 20) && has != 2 || kind == 78 && has != 3 || kind == 80 && has != 4;
    }

    vec3 handFlag(vec3 p, float t, float seed) {
      if (int(aColor.a * 255.0 + .5) != 20) return vec3(0.0);
      float u = 1.0 - aUv.x; // how far from the pole, so that the front reads from left to right
      return vec3(0.0, .02 * u * sin(t * 5.1 + seed * 12.0 - u * 6.0),
                       .068 * u * sin(t * 6.6 + seed * 9.0 - u * 8.0));
    }

    vec3 windOffset(vec3 p, float t, float seed, float width) {
      if (uMode == 2) {
        float envelope = max(0.0, 1.0 - 4.0 * p.x * p.x);
        float gust = (0.024 + 0.055 * uWind.z) * sin(t * 5.1 - p.x * width * 4.3 + seed * 12.0);
        float ruffle = sin(t * 7.7 + p.x * width * 7.2 + seed * 4.6) * .021;
        return vec3(0.0, envelope * (-.17 + gust * .54 + ruffle), envelope * (gust + 0.2 * p.y - .18));
      }
      if (uMode == 3 && int(aColor.a * 255.0 + .5) == 20) {
        float u = p.x / .86, wind = .55 + .28 * uWind.z;
        float fold = sin(t * 5.3 - u * 7.6 + seed * 7.0);
        return vec3(-p.x * (.10 + .17 * fold), u * .033 * sin(t * 3.3 - u * 6.0), u * wind * (.23 * fold + .22));
      }
      if (uMode == 5) { // a boat: up and down, and leaning a little to every side
        float a = t * .9 + seed * 6.28, k = .5 + uWind.z, roll = .050 * sin(a * 1.1) * k, pitch = .030 * sin(a * .83 + 1.7) * k;
        return vec3(-p.y * roll, (.14 * sin(a * .71 + .6) + .05 * sin(a * 1.63)) * k + p.x * roll + p.z * pitch, -p.y * pitch);
      }
      return vec3(0.0);
    }
  `,
  vertex: `
    uint id = fetchId(gl_InstanceID);
    ivec2 texel = ivec2(int(id & 31u) * 4, int(id >> 5u));
    vec4 origin = texelFetch(uProps, texel, 0);
    vec4 scale = texelFetch(uProps, texel + ivec2(1, 0), 0);
    vec4 extra = texelFetch(uProps, texel + ivec2(2, 0), 0);
    vec3 p = aPosition, n = aNormal;
    if (uMode == 1) {
      int person = int(extra.y);
      int joint = 1 + int(aExtra.x) * 2;
      vec4 root = texelFetch(uPoses, ivec2(0, person), 0);
      vec4 q = texelFetch(uPoses, ivec2(joint, person), 0);
      vec4 shift = texelFetch(uPoses, ivec2(joint + 1, person), 0);
      bool away = putAway(int(aColor.a * 255.0 + .5), int(extra.z)) || aExtra.w > 0u && int(aExtra.w) != int(extra.w);
      int kind = int(aColor.a * 255.0 + .5); // with the hood up, hair and hat stay inside it
      vec3 place = aPosition; if ((kind == 65 || kind == 71) && extra.z > 7.5 && aExtra.w == 0u) place.z = min(place.z, .02);
      vec3 rest = away ? vec3(0.0, 1.0, 0.0) : place + handFlag(aPosition, uTime.x, extra.x) + mouth(shift.w);
      p = qrot(q, rest) + shift.xyz;
      vec3 bent = qrot(q, n);
      int parent = 1 + int(aExtra.y) * 2;
      float weight = aExtra.x == aExtra.y ? 0.0 : float(aExtra.z) / 255.0;
      if (weight > 0.0) {
        vec4 parentQ = texelFetch(uPoses, ivec2(parent, person), 0);
        vec3 parentT = texelFetch(uPoses, ivec2(parent + 1, person), 0).xyz;
        p = mix(p, qrot(parentQ, rest) + parentT, weight);
        bent = mix(bent, qrot(parentQ, n), weight);
      }
      normal = yawTurn(bent, root.w);
      rel = root.xyz - uCam.xyz + yawTurn(p * scale.xyz, root.w);
      #ifdef PASS_G
      root = texelFetch(uPoses, ivec2(${POSE_PREVIOUS}, person), 0);
      q = texelFetch(uPoses, ivec2(joint + ${POSE_PREVIOUS}, person), 0);
      shift = texelFetch(uPoses, ivec2(joint + ${POSE_PREVIOUS + 1}, person), 0);
      rest = away ? vec3(0.0, 1.0, 0.0) : place + handFlag(aPosition, uTime.w, extra.x) + mouth(shift.w);
      vec3 before = qrot(q, rest) + shift.xyz;
      if (weight > 0.0) {
        vec4 parentQ = texelFetch(uPoses, ivec2(parent + ${POSE_PREVIOUS}, person), 0);
        vec3 parentT = texelFetch(uPoses, ivec2(parent + ${POSE_PREVIOUS + 1}, person), 0).xyz;
        before = mix(before, qrot(parentQ, rest) + parentT, weight);
      }
      prevRel = root.xyz - uCam.xyz + uCamDelta.xyz + yawTurn(before * scale.xyz, root.w);
      #endif
    } else {
      vec3 base = origin.xyz - uCam.xyz;
      float pitch = uMode == 0 ? extra.z : 0.0;
      vec3 local = p * scale.xyz + vec3(0.0, p.x * scale.w + p.z * pitch, 0.0);
      if (uMode == 4) { // an arch full of air: each foot stands on its own ground, and gives when somebody drives into it
        vec4 sway = texelFetch(uProps, texel + ivec2(3, 0), 0); float low = 1.0 - smoothstep(0.0, 3.5, p.y);
        local += vec3(p.x < 0.0 ? sway.xy : sway.zw, 0.0).xzy * low; local.y += (p.x < 0.0 ? extra.z : extra.w) * (1.0 - smoothstep(.01, 1.8, p.y));
        local.y += uTall * smoothstep(.01, 3.0, p.y); // for a truck somebody has pumped it up further
      }
      rel = base + yawTurn(local + windOffset(p, uTime.x, extra.x, scale.x), origin.w);
      #ifdef PASS_G
      prevRel = base + uCamDelta.xyz + yawTurn(local + windOffset(p, uTime.w, extra.x, scale.x), origin.w);
      #endif
      normal = yawTurn(vec3((n.x - n.y * scale.w / scale.y) / scale.x, n.y / scale.y, (n.z - n.y * pitch / scale.y) / scale.z), origin.w);
    }
    vUV = aUv;
    vLocal = aPosition;
    vTint = aColor.rgb;
    vTile = int(aColor.a * 255.0 + 0.5);
    vMode = uMode;
    vSeed = extra.x;
  `,
  surfaceHead: `
    uniform sampler2D uPropAtlas, uPeople;
    uniform float uSnowProps;
    #define SNOWED (uSnowProps > .5)
    #define SNOW_UP s.geo.y /* a thing that has fallen over still has its snow where its top was: loosedraw.ts */
    uniform float uHomely; // how bright the rooms behind the windows are
    ${LAMP_GLSL}

    vec3 garment(float a) {
      // linear palette, from worn navy and olive through waterproof red and cobalt
      const vec3 colors[12] = vec3[12](vec3(.085,.14,.21), vec3(.28,.32,.22), vec3(.29,.12,.07),
        vec3(.49,.16,.085), vec3(.13,.28,.43), vec3(.29,.26,.18), vec3(.13,.09,.16),
        vec3(.09,.20,.18), vec3(.48,.34,.12), vec3(.22,.24,.27), vec3(.34,.20,.16), vec3(.08,.12,.16));
      return colors[min(11, int(a * 12.0))];
    }

    vec3 carPaint(float a) {
      // what stood in car parks in the 1990s: white, silver, dark red, navy, bottle green, beige, light blue, grey, red, sand
      const vec3 colors[10] = vec3[10](vec3(.60,.60,.57), vec3(.30,.31,.31), vec3(.085,.014,.016), vec3(.014,.022,.050), vec3(.013,.034,.025),
        vec3(.36,.32,.25), vec3(.11,.155,.195), vec3(.060,.064,.068), vec3(.125,.019,.015), vec3(.22,.175,.12));
      return colors[min(9, int(a * 10.0))];
    }

    vec3 shirt(float a) {
      // lighter, for shirts and summer hats: white, sand, sky, sage, brick, mustard, navy, rose, grey, teal
      const vec3 colors[10] = vec3[10](vec3(.80,.79,.75), vec3(.55,.45,.31), vec3(.30,.46,.66), vec3(.34,.42,.29), vec3(.47,.14,.09),
        vec3(.62,.40,.10), vec3(.07,.11,.20), vec3(.62,.35,.33), vec3(.36,.38,.40), vec3(.08,.30,.31));
      return colors[min(9, int(a * 10.0))];
    }
  `,
  surface: `
    int tile = vTile; bool pane = tile == 40; if (pane) tile = 15; if (tile == 79) tile = 68; if (tile == 80) tile = 74;
    vec2 uv = vUV;
    vec2 tileAt = vec2(float(tile & 7), float(tile >> 3));
    vec2 scale = vec2(244.0 / 2048.0);
    if (tile == 24 || tile == 25) { tileAt = vec2(0.0, float(tile - 19)); scale.x = 2036.0 / 2048.0; }
    vec2 tex = tileAt * .125 + 6.0 / 2048.0 + fract(uv) * scale;
    vec2 alongX = dFdx(uv), alongY = dFdy(uv);
    bool person = vMode == 1, folk = person && tile >= 64;
    vec3 texel, color = vTint;
    if (folk) {
      // 64 skin 65 hair 66 cloth 67 knitted top 68 jacket 69 leather, rubber 70 eyes, teeth 71 knitted hat 72 trousers 73 bright vest 74 gear 75 shirt 76 telephone 77 flagpole 78 camera 79 hood, as the jacket 80 cup, as gear
      vec4 seen = textureGrad(uPeople, uv, alongX, alongY); texel = seen.rgb;
      if (tile == 65 && seen.a < mix(.46, .20, smoothstep(5.0, 22.0, length(s.rel)))) discard; // the ragged edge of the hair
      color = vec3(mix(.62, 1.0, vTint.r));
      if (tile == 67 || tile == 68) color *= garment(vSeed) * 1.12;
      if (tile == 71) color *= garment(fract(vSeed * 5.37 + .31)) * 1.35;
      if (tile == 75) color *= shirt(fract(vSeed * 7.71 + .13));
      if (tile == 72) color *= mix(vec3(.80, .84, .90), vec3(1.16, 1.08, .98), fract(vSeed * 4.739));
      ${sundayClothes}
      if (tile == 64 || tile == 65) color *= mix(.90, 1.06, fract(vSeed * 9.13));
    } else texel = textureGrad(uPropAtlas, tex, alongX * scale, alongY * scale).rgb;
    if (tile == 32) color *= garment(vSeed);
    if (tile == 9) color *= mix(vec3(.74,.79,.86), vec3(1.18,1.13,.98), fract(vSeed * 4.739));
    if (tile == 3 || tile == 4 || tile == 5 || tile == 56) color *= mix(.92, 1.16, vSeed);
    if (tile == 6) color *= mix(vec3(.60,.64,.70), vec3(.76,.78,.80), vSeed); // old granite, not sandstone
    if (tile == 58) { // paint in this car's own colour; the dust on it is the same on every car
      float dusty = clamp((1.0 - vTint.b / max(.001, vTint.r)) * 3.2, 0.0, 1.0);
      color = mix(vTint * carPaint(fract(vSeed * 6.13)), vTint * vec3(.27, .225, .165), dusty * .60);
    }
    if (tile == 5 || tile == 56) color *= mix(vec3(.80,.80,.82), vec3(.95,.92,.86), fract(vSeed * 3.71)); // straw that has been out for a while

    float texLuma = luma(texel);
    float bump = texLuma * (tile == 3 || tile == 6 || tile == 2 ? .005 : tile == 5 || tile == 56 || tile == 57 ? .007 : tile >= 58 && tile <= 62 ? 0.0 : tile == 64 ? .0013 : tile == 70 ? .0006 : tile == 65 ? .004 : tile == 68 ? .006 : folk ? .003 : .00085);
    vec3 dpx = dFdx(s.rel), dpy = dFdy(s.rel);
    if (tile == 20 || tile == 21) {
      vec3 folded = normalize(cross(dpx, dpy));
      s.geo = dot(folded, s.geo) > 0.0 ? folded : -folded;
    }
    vec3 crossX = cross(dpy, s.geo), crossY = cross(s.geo, dpx);
    float det = dot(dpx, crossX);
    vec3 gradient = sign(det) * (dFdx(bump) * crossX + dFdy(bump) * crossY);
    float close = 1.0 - smoothstep(14.0, 43.0, length(s.rel));
    s.normal = normalize(max(abs(det), 1e-7) * s.geo - gradient * close);
    s.albedo = color * texel;
    s.rough = .78;
    bool cloth = tile == 8 || tile == 9 || tile == 10 || (tile >= 32 && tile <= 35);
    bool organic = tile >= 2 && tile <= 7 || tile == 56 || tile == 57 || tile == 16 || tile == 17 || tile == 38 || tile == 39;
    if (cloth) { s.rough = .83; s.model = MODEL_CLOTH; s.param = tile == 9 ? .18 : .23; }
    if (tile == 11) { s.rough = .58; s.model = MODEL_CLOTH; s.param = .065; }
    if (tile == 12) s.rough = .69;
    if (folk) {
      s.ao = vTint.r;
      if (tile == 66 || tile == 67 || tile == 71 || tile == 72 || tile == 75) { s.rough = .86; s.model = MODEL_CLOTH; s.param = tile == 71 || tile == 67 ? .28 : .14; }
      if (tile == 68) { s.rough = .56; s.model = MODEL_CLOTH; s.param = .05; }
      if (tile == 64) s.rough = .66;
      if (tile == 65) s.rough = .58;
      if (tile == 69) s.rough = .46;
      if (tile == 70) s.rough = .16;
      if (tile == 73) {
        // the vest's reflective bands lie where they are on the body, straight and equally wide on every mesh
        vec2 q = vec2(abs(vLocal.x), vLocal.y), soft = max(fwidth(q), vec2(.0008));
        vec2 low = vec2(.985, 1.105); float round_ = min(abs(q.y - low.x), abs(q.y - low.y)), over = q.y > low.y ? abs(q.x - .108) : 1.0;
        float edge = 1.0 - smoothstep(-soft.y, soft.y, round_ - .034), band = 1.0 - smoothstep(-soft.y, soft.y, round_ - .025);
        band = max(band, 1.0 - smoothstep(-soft.x, soft.x, over - .025)); edge = max(edge, band);
        s.albedo = mix(mix(s.albedo, vec3(.80,.86,.10) * vTint.r, edge), vec3(.47,.49,.50) * vTint.r, band); s.rough = mix(.66, .34, band);
        if (band > .5 && uLampCol.w > 0.0) { // thrown straight back at whoever sits behind the lamps
          vec3 L; float back = luma(lampAt(s.rel, L)); back *= smoothstep(.80, .99, dot(normalize(-s.rel), L)) * smoothstep(.02, .35, dot(s.normal, L));
          if (back > .004) { s.model = MODEL_GLOW; s.albedo = vec3(.92, .97, 1.0); s.param = clamp(back * .10, 0.0, .11); }
        }
      }
      if (tile == 74 || tile == 78) s.rough = .40;
      if (tile == 76) s.rough = .20;
      if (tile == 77) s.rough = .60;
    }
    if (tile == 14 || tile == 15 || tile == 23 || tile == 36) {
      s.rough = tile == 15 ? .16 : .33;
      s.model = MODEL_COAT;
    }
    if (tile >= 58 && tile <= 62) { s.rough = tile == 58 ? .27 : tile >= 61 ? .09 : .20; s.model = MODEL_COAT; }
    if (tile == 61 || tile == 62) s.albedo *= .22; // a room behind glass is dark by day, the sky lies on the pane
    if (tile == 63) { s.rough = .48; s.albedo *= .55; }
    if (tile == 1 || tile == 19) { s.rough = .45; s.param = tile == 19 ? .79 : .54; }
    if (tile == 21) { s.rough = .52; s.model = MODEL_COAT; }
    if (tile == 18) { s.rough = .87; s.model = MODEL_SNOW; s.param = .28; }
    if (tile == 37) { s.rough = .37; s.model = MODEL_COAT; }
    float dirt = (1.0 - smoothstep(.035, person ? .30 : .53, vLocal.y)) * (.31 + .69 * texLuma);
    if (!person && tile != 21 && tile != 24 && tile != 25 && tile != 18) {
      s.albedo = mix(s.albedo, vec3(.12,.097,.067), dirt * .32);
      s.ao = 1.0 - dirt * .27;
    }
    float wet = uWeather.x * (cloth || person ? .37 : 1.0);
    s.albedo *= 1.0 - wet * (organic ? .20 : .09);
    s.rough = mix(s.rough, max(.14, .62 * s.rough), wet);
    if (SNOWED && !person && tile != 21 && tile != 20 && tile != 18) {
      bool sheet = tile >= 58 && tile <= 62; // a car: thick on roof and bonnet, none on doors and panes
      float low = tile >= 61 && tile <= 62 ? 2.0 : sheet ? .70 : tile == 3 || tile == 5 || tile == 56 ? .02 : .28; // bark and straw hold the snow well down their sides
      if (tile == 4 || tile == 56) s.albedo = mix(s.albedo * .8, vec3(.40,.43,.46), .30 + .35 * texLuma); // rime on cut ends
      float dust = smoothstep(low, low + (sheet ? .16 : .55), SNOW_UP + (sheet ? 0.0 : (texLuma - .55) * .34)) * (.65 + .35 * uWeather.z);
      s.albedo = mix(s.albedo, vec3(.73,.79,.82), dust * (1.0 - dirt * .42));
      if (dust > .65) { s.rough = .88; s.model = MODEL_SNOW; s.param = .28; }
    }
    if (pane) {
      // curtains drawn back to both sides, a sill with something on it, a lamp hanging in the room; each window a little different
      vec2 q = vUV; float own = fract(vSeed * 7.31 + floor(vLocal.x * .7) * .37 + step(0.0, vLocal.z) * .53), gather = .15 + .10 * own + .05 * sin(q.y * 2.6 + own * 5.0);
      float side = min(q.x, 1.0 - q.x), cloth = 1.0 - smoothstep(gather - .012, gather + .012, side), fold = .72 + .28 * sin(q.x * 95.0 + sin(q.y * 6.0) * .8);
      float sill = step(.86 - .07 * step(.5, fract(q.x * 3.0 + own)) - .05 * own, q.y) * (1.0 - cloth);
      vec2 l = (q - vec2(.42 + .2 * own, .24)) * vec2(1.0, 1.1); float bulb = exp(-dot(l, l) * 160.0), room = .30 + .55 * exp(-dot(l, l) * 7.0);
      if (uHomely > 0.0) {
        vec3 warm = mix(vec3(1.0, .52, .17), vec3(1.0, .72, .38), bulb) * mix(room + 2.2 * bulb, .42 * fold, cloth) * (1.0 - .85 * sill) * (.75 + .5 * own);
        float want = uHomely / 64.0, whole = clamp(ceil(want * 512.0), 1.0, 400.0) / 512.0; s.model = MODEL_GLOW; s.param = whole; s.albedo = min(vec3(1.0), warm * want / whole); s.rough = .9;
      } else { s.albedo = mix(s.albedo, vec3(.42, .40, .36) * fold, cloth * .7); s.albedo *= 1.0 - .5 * sill; }
    }
  `,
};
