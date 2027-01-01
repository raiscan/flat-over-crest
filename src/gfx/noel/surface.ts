import type { SurfaceDef } from '../surface.ts';
import { IDS_GLSL } from '../ids.ts';

/**
 * The things of Santa's Wood. The vertex colour's alpha says what a face is made of: below 40 a square of the shared prop pictures (art/props/materials.py),
 * from 41 on the materials painted here (art/place_noel/things.py). A white vertex colour means: in the colour this one happens to have.
 */
export const thingSurface: SurfaceDef = {
  name: 'noel:thing', varyings: ['vec2 vUV', 'vec3 vTint', 'vec3 vLocal', 'flat int vTile', 'flat vec2 vOwn'],
  vertexHead: `${IDS_GLSL}
    uniform sampler2D uThings; uniform int uMoves;
    layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 4) in vec4 aColor;
    vec3 stride(vec3 p, float t) { float leg = max(0.0, 0.84 - p.y); p.z += leg * 0.95 * sin(t * 9.0 + (p.z < 0.0 ? 0.0 : 2.4) + (p.x > 0.0 ? 0.6 : 0.0)); p.y += 0.05 * sin(t * 9.0 + 1.0) + leg * 0.25; return p; }
    /** Father Christmas waves: a while, then a little less. The elbow is where art/place_noel/santa.py has it */
    vec3 wave(vec3 p, float t) { vec2 q = p.xy - vec2(0.520, 1.855); float a = smoothstep(-0.02, 0.09, q.y) * smoothstep(-0.20, -0.09, q.x) * (0.06 + 0.30 * sin(t * 5.2)) * (0.30 + 0.70 * smoothstep(-0.5, 0.3, sin(t * 0.75))), c = cos(a), s = sin(a); return vec3(vec2(c * q.x + s * q.y, c * q.y - s * q.x) + vec2(0.520, 1.855), p.z); }`,
  vertex: `
    uint id = fetchId(gl_InstanceID); ivec2 at = ivec2(int(id & 31u) * 4, int(id >> 5u)); vec4 a = texelFetch(uThings, at, 0), q = texelFetch(uThings, at + ivec2(1, 0), 0), b = texelFetch(uThings, at + ivec2(2, 0), 0), q0 = texelFetch(uThings, at + ivec2(3, 0), 0);
    vec3 p = aPosition, before = p; vOwn = vec2(fract(b.w), b.w < 1.0 ? 1.0 : 0.0); if (uMoves == 1) { p = stride(p, uTime.x + vOwn.x * 3.0); before = stride(before, uTime.w + vOwn.x * 3.0); } else if (uMoves == 2) { p = wave(p, uTime.x); before = wave(before, uTime.w); }
    rel = a.xyz - uCam.xyz + qrot(q, p * a.w); prevRel = b.xyz - uCam.xyz + uCamDelta.xyz + qrot(q0, before * a.w); normal = qrot(q, aNormal); vUV = aUv; vLocal = aPosition; vTint = aColor.rgb; vTile = int(aColor.a * 255.0 + 0.5);`,
  surfaceHead: `
    uniform sampler2D uPropAtlas, uPicture; uniform float uHomely; // how bright the rooms are
    vec3 paint(float a) { const vec3 c[6] = vec3[6](vec3(0.235, 0.036, 0.022), vec3(0.50, 0.27, 0.060), vec3(0.60, 0.585, 0.54), vec3(0.235, 0.036, 0.022), vec3(0.105, 0.165, 0.215), vec3(0.30, 0.055, 0.030)); return c[min(5, int(a * 6.0))]; }
    vec3 paper(float a) { const vec3 c[6] = vec3[6](vec3(0.55, 0.020, 0.025), vec3(0.030, 0.19, 0.075), vec3(0.045, 0.085, 0.36), vec3(0.62, 0.36, 0.075), vec3(0.72, 0.70, 0.66), vec3(0.26, 0.045, 0.22)); return c[min(5, int(a * 6.0))]; }
    vec3 wool(float a) { const vec3 c[5] = vec3[5](vec3(0.50, 0.022, 0.020), vec3(0.035, 0.18, 0.085), vec3(0.045, 0.10, 0.34), vec3(0.60, 0.32, 0.045), vec3(0.42, 0.030, 0.10)); return c[min(4, int(a * 5.0))]; }
    /** small dents, the same whichever way a thing turns */
    vec3 dents(vec3 p) { return vec3(vnoise(p.yz) + 0.5 * vnoise(p.zy * 2.7 + 3.0), vnoise(p.zx + 7.0) + 0.5 * vnoise(p.xz * 2.7 + 5.0), vnoise(p.xy + 13.0) + 0.5 * vnoise(p.yx * 2.7 + 9.0)) - 0.75; }
    void shine(inout Surf s, vec3 c, float want) { float whole = clamp(ceil(want / 64.0 * 512.0), 1.0, 500.0) / 512.0; s.model = MODEL_GLOW; s.param = whole; s.albedo = min(vec3(1.0), c * want / 64.0 / whole); s.rough = 0.9; }`,
  surface: `
    int tile = vTile; vec2 uv = tile == 51 ? vec2(vUV.x, vLocal.y - 0.45) : vUV, w = fwidth(uv); vec3 dpx = dFdx(s.rel), dpy = dFdy(s.rel); float reach = length(s.rel), close = 1.0 - smoothstep(12.0, 45.0, reach), own = vOwn.x, white = step(0.97, min(vTint.r, min(vTint.g, vTint.b)));
    // One atlas lookup. In the gable the grain and the snow line continue from the wall below.
    vec2 mapUV = tile == 51 ? uv.yx * vec2(0.51, 0.92) + own * 3.1 : uv, ux = dFdx(mapUV), uy = dFdy(mapUV);
    int seen = tile == 51 || tile == 56 ? 2 : tile == 48 ? 10 : tile < 40 ? tile : 0;
    vec2 cell = vec2(float(seen & 7), float(seen >> 3)), k = vec2(244.0 / 2048.0);
    vec3 texel = textureGrad(uPropAtlas, cell * 0.125 + 6.0 / 2048.0 + fract(mapUV) * k, ux * k, uy * k).rgb;
    float bump = luma(texel) * (tile == 6 ? 0.006 : seen == 2 || tile == 3 ? 0.004 : 0.0012); vec3 cx = cross(dpy, s.geo), cy = cross(s.geo, dpx); float det = dot(dpx, cx); vec3 slope = sign(det) * (dFdx(bump) * cx + dFdy(bump) * cy);
    if (tile < 40 && tile != 18 || tile == 48 || tile == 51 || tile == 56) s.normal = normalize(max(abs(det), 1e-7) * s.geo - slope * close);
    s.albedo = vTint * texel; s.rough = 0.78; float snow = smoothstep(0.42, 0.80, s.geo.y + (vnoise(vLocal.xz * 9.0) - 0.5) * 0.35);
    if (tile == 18) { // snow, patted or fallen
      s.albedo = vec3(0.84, 0.87, 0.92) * (0.93 + 0.10 * vnoise(vLocal.xy * 6.0 + vLocal.z * 5.0)); s.normal = normalize(s.geo + dents(vLocal * 21.0) * 0.30 * close + dents(vLocal * 5.0) * 0.16); s.rough = 0.82; s.model = MODEL_SNOW; s.param = 0.35; snow = 0.0;
    } else if (tile == 41) { shine(s, vec3(1.0, 0.56, 0.20), vOwn.y * (4.0 + 5.0 * exp(-12.0 * dot(uv - vec2(0.5, 0.58), uv - vec2(0.5, 0.58)))) * (1.0 + 0.10 * sin(uTime.x * 4.1 + own * 50.0))); if (vOwn.y < 0.5) { s.model = MODEL_COAT; s.albedo = vec3(0.10); s.param = 0.0; s.rough = 0.2; } snow = 0.0; }
    else if (tile == 42 || tile == 50) {
      // One room per opening. Red stays constant across its panes, even in the arch.
      float room = fract(own * 7.31 + vTint.r), side = min(uv.x, 1.0 - uv.x), x = abs(uv.x - 0.5);
      float edge = min(side, min(uv.y, 1.0 - uv.y)), aa = max(0.003, max(w.x, w.y));
      vec3 c;
      if (tile == 50) {
        // Amber glass and a border of small coloured lights.
        // Green stores the spring line as a fraction of the full height.
        float arch = 1.0 - vTint.g;
        if (uv.y < arch) edge = 0.5 - length(vec2(x, (1.0 - uv.y / arch) * 0.5));
        vec2 pane = uv * vec2(4.0, 12.0);
        float tone = hash21(floor(pane) + room);
        c = vec3(1.0, 0.60, 0.24) * (0.49 + 0.48 * uv.y) * (0.72 + 0.50 * tone);
        c *= mix(vec3(1.0), tone > 0.5 ? vec3(0.97, 0.42, 0.35) : vec3(0.42, 0.89, 1.24), 1.0 - smoothstep(0.10 - aa, 0.10 + aa, edge));
      } else {
        float gather = 0.13 + 0.10 * room + 0.06 * sin(uv.y * 4.2 + 0.8), fold = sin(side * 96.0 + sin(uv.y * 5.2));
        float cloth = 1.0 - smoothstep(gather - aa, gather + aa, side);
        vec2 l = (uv - vec2(0.36 + 0.32 * room, 0.24)) * vec2(1.0, 1.1);
        c = vec3(1.0, 0.44 + 0.16 * room, 0.12 + 0.10 * room) * (0.27 + 0.64 * exp(-dot(l, l) * 6.0));
        c = mix(c, vec3(0.39, 0.145, 0.048) * (0.84 + 0.32 * fold * close), cloth);
        if (room < 0.48) {
          // Seven candles on a wooden arch. Only the nearest flame reaches this pixel.
          float a = min(3.0, floor(x / 0.098 + 0.5)) * 0.098, bow = 0.72 + 0.62 * x;
          vec2 d = vec2(x - a, uv.y - 0.68 - 0.62 * a);
          float holder = (1.0 - smoothstep(0.012, 0.020 + aa, abs(uv.y - bow - 0.05))) * step(x, 0.33);
          float wax = (1.0 - smoothstep(0.009, 0.013 + aa, abs(d.x))) * step(0.014, d.y) * step(d.y, 0.095);
          c *= 1.0 - 0.86 * max(holder, wax);
          d.y *= 0.65; c += vec3(1.0, 0.72, 0.38) * 3.6 * exp(-dot(d, d) * 2600.0);
        } else if (room < 0.82) {
          vec2 q = (uv - vec2(0.5, 0.43)) * vec2(1.0, 1.25);
          float ray = abs(fract(atan(q.x, -q.y) * (7.0 / (2.0 * PI))) - 0.5) * 2.0, r = length(q);
          float star = 1.0 - smoothstep(-aa, aa, r - mix(0.090, 0.28, ray * ray));
          c = mix(c, vec3(1.0, 0.38, 0.095) * (1.5 + 1.6 * exp(-r * 14.0)) * (0.68 + 0.32 * ray), star);
        } else c *= 0.44;
      }
      c *= 0.48 + 0.52 * smoothstep(0.0, 0.078, edge);
      shine(s, c, uHomely); snow = 0.0;
    } else if (tile == 43) { // sugar cane: a broad stripe and a hair line, lacquered
      float a = fract(uv.y * 5.4 + uv.x), e = max(w.y * 5.4 + min(w.x, 0.2), 0.004); float broad = smoothstep(0.0, e, a) * (1.0 - smoothstep(0.44, 0.44 + e, a)), thin = smoothstep(0.66, 0.66 + e, a) * (1.0 - smoothstep(0.74, 0.74 + e, a));
      s.albedo = mix(vec3(0.80, 0.79, 0.76), vec3(0.58, 0.012, 0.018), mix(max(broad, thin), 0.52, smoothstep(0.35, 1.2, e))); s.rough = 0.22; s.model = MODEL_COAT; s.param = 0.0;
    } else if (tile == 44) { vec3 c = white > 0.5 ? paper(own) : vTint; float sort = fract(own * 13.7); vec2 q = fract(uv * vec2(7.0, 6.0) + vec2(0.5 * floor(mod(uv.y * 6.0, 2.0)), 0.0)) - 0.5; float mark = sort < 0.4 ? smoothstep(0.24, 0.18, length(q)) : sort < 0.7 ? smoothstep(0.12, 0.16, abs(fract((uv.x + uv.y) * 5.0) - 0.5) - 0.12) : 0.0; s.albedo = mix(c, luma(c) > 0.4 ? vec3(0.55, 0.03, 0.03) : vec3(0.72, 0.66, 0.52), mark * close * 0.9); s.rough = 0.34; s.model = MODEL_COAT; s.param = 0.0; }
    else if (tile == 45) { float q = vnoise(vLocal.xy * 90.0 + vLocal.z * 70.0); s.albedo = mix(vec3(0.010, 0.034, 0.012), vec3(0.055, 0.125, 0.040), q); s.normal = normalize(s.geo + dents(vLocal * 60.0) * 1.1 * close); s.rough = 0.6; }
    else if (tile == 46) { s.albedo = vec3(0.50, 0.58, 0.64); s.rough = 0.12; s.model = MODEL_COAT; s.param = 0.0; snow = 0.0; }
    else if (tile == 47) { shine(s, vec3(1.0, 0.62, 0.22), 7.0 * (1.0 + 0.08 * sin(uTime.x * 1.1))); snow = 0.0; }
    else if (tile == 48) { float band = smoothstep(0.5 - 0.02, 0.5 + 0.02, abs(fract(uv.y * 2.2) - 0.5) * 2.0); s.albedo = mix(wool(own), vec3(0.66, 0.62, 0.55), band * step(0.35, fract(own * 9.1))) * (0.55 + 0.55 * texel); s.rough = 0.86; s.model = MODEL_CLOTH; s.param = 0.28; }
    else if (tile == 49) { float sort = fract(own * 5.3); vec3 c = sort < 0.55 || white < 0.5 ? vec3(0.72, 0.42, 0.10) : sort < 0.8 ? vec3(0.70, 0.68, 0.64) : vec3(0.50, 0.015, 0.02); s.albedo = c; s.rough = 0.30; s.model = MODEL_COAT; s.param = sort < 0.55 ? 0.6 : 0.0; }
    else if (tile == 51) {
      // Vertical boards, with a narrow raised batten over each joint. Filter both bevels together in the distance.
      float u = uv.x / 0.19, i = floor(u), f = fract(u) - 0.5, band = abs(f) - 0.372;
      float e = max(0.006, 0.55 * w.x / 0.19), fine = 1.0 - smoothstep(0.12, 0.47, e);
      float lip = smoothstep(-0.026 - e, e, band), hollow = lip * (1.0 - smoothstep(e, 0.048 + e, band));
      float shadow = (1.0 - lip) * smoothstep(-0.082 - e, -0.015 + e, band);
      float plank = mix(0.5, hash21(vec2(i, own)), fine), grain = luma(texel) - 0.51;
      float age = vnoise(uv * vec2(1.3, 0.68) + own * 20.0), rain = mix(0.5, vnoise(uv * vec2(16.0, 1.8) + plank * 9.7), fine);
      vec3 c = (white > 0.5 ? paint(own) : vTint) * (0.78 + 0.23 * plank + 0.23 * age + grain * 0.65);
      float bare = smoothstep(0.66, 0.86, rain * 0.35 + age * 0.43 + plank * 0.16 - grain * 0.36 + lip * 0.10);
      float foot = 1.0 - smoothstep(0.0, 0.8, uv.y);
      c = mix(c, vec3(0.24, 0.16, 0.095) * (0.93 + grain), bare * 0.62 * close);
      c *= 1.0 - foot * (0.20 + 0.21 * rain);
      c *= 1.0 + (0.10 * lip - 0.52 * shadow - 0.15 * hollow) * fine;
      vec3 along = vec3(s.geo.z, 0.0, -s.geo.x);
      s.normal = normalize(s.normal - along * sign(f) * hollow * fine * 0.86);
      s.rough = clamp(0.66 + 0.18 * age + 0.10 * bare - 0.16 * grain, 0.46, 0.94);
      s.ao = 1.0 - 0.26 * shadow * fine;
      float drift = 1.0 - smoothstep(0.0, 0.46, uv.y + (vnoise(uv * 4.6) - 0.5) * 0.39 + (age - 0.5) * 0.48);
      s.albedo = mix(c, vec3(0.70, 0.74, 0.80), drift * 0.76);
    } else if (tile == 56) { // weathered paint along the grain of the trim
      s.albedo = vTint * (0.53 + 0.82 * luma(texel)); s.rough = 0.59;
    } else if (tile == 57) { snow = 0.0; } // inside the lit flue
    else if (tile == 52) { // white fur and white hair: strands along it, tufts across
      float strand = vnoise(vec2(uv.x * 26.0 + own * 9.0, uv.y * 1.6)), tuft = vnoise(vLocal.xy * 60.0 + vLocal.z * 45.0); s.albedo = vTint * (0.60 + 0.26 * mix(0.5, strand, close) + 0.14 * tuft); s.normal = normalize(s.geo + dents(vLocal * 85.0) * 0.55 * close + dents(vLocal * 30.0) * 0.25); s.rough = 0.88; s.model = MODEL_CLOTH; s.param = 0.45; snow = 0.0;
    } else if (tile == 53) { s.albedo = vTint * textureGrad(uPicture, uv, ux, uy).rgb; s.normal = s.geo; s.rough = 0.52; snow = 0.0; }
    else if (tile == 54) { float weave = vnoise(vLocal.xy * 210.0 + vLocal.z * 170.0); s.albedo = vTint * (0.86 + 0.20 * weave * close + 0.16 * vnoise(vLocal.xy * 6.0 + vLocal.z * 7.0)); s.normal = normalize(s.geo + dents(vLocal * 16.0) * 0.10); s.rough = 0.82; s.model = MODEL_CLOTH; s.param = 0.5; snow *= 0.35; }
    else if (tile == 55) { s.albedo = vTint; s.rough = 0.13; s.model = MODEL_COAT; s.param = 0.55; snow *= 0.5; } // a glass ball
    else if (tile == 14) { s.rough = 0.42; s.model = MODEL_COAT; s.param = 0.0; } else if (tile >= 8 && tile <= 10 || tile == 35) { s.rough = 0.84; s.model = MODEL_CLOTH; s.param = 0.20; } else if (tile == 1) { s.rough = 0.42; s.param = 0.7; }
    if (snow > 0.0) { s.albedo = mix(s.albedo, vec3(0.80, 0.84, 0.90), snow); s.rough = mix(s.rough, 0.85, snow); s.normal = normalize(mix(s.normal, s.geo, snow)); if (snow > 0.6) { s.model = MODEL_SNOW; s.param = 0.3; } }
  `,
};
