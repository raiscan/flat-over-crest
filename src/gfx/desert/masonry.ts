import type { StageData } from '../../contracts.ts';
import { PIECE, SHAPES, STUFFS, archOf } from '../../stage/place/masonry.ts';
import { WEATHERING } from '../weathering.ts';
import { sphereVisible } from '../frame.ts';
import type { Mesh } from '../gl.ts';
import { uploadPart, type Part } from '../glb.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { CRAZED } from '../roads.ts';
import { bindShadow, compileSurface, type SurfaceDef, type SurfacePrograms } from '../surface.ts';
import { plough } from './plough.ts';
import { ferry } from './ferry.ts';
import { basket, sunshade } from './fittings.ts';
import { petrol } from './petrol.ts';
import { paddock } from './paddock.ts';

/** Houses, towers, ships and walls made of plain pieces (src/stage/place/masonry.ts): what they are made of is painted by the shader, metre by metre, so nothing has to be downloaded */
const surface: SurfaceDef = {
  name: 'masonry', varyings: ['vec2 vUV', 'vec4 vWhat', 'vec3 vAt'],
  vertexHead: `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 5) in uvec4 aExtra; uniform vec4 uAt; /* where its zero lies */`,
  vertex: `rel = uAt.xyz - uCam.xyz + aPosition; prevRel = rel + uCamDelta.xyz; normal = aNormal; vUV = aUv; vWhat = vec4(aExtra); vAt = aPosition + mod(uAt.xyz, 64.0);`,
  surfaceHead: `uniform float uHome; ${CRAZED}
${WEATHERING}
/* rows of stones or bricks: how far one is from the nearest joint, and a number for each stone */
vec2 course(vec2 p, vec2 size) { p.y /= size.y; float row = floor(p.y); p.x = p.x / size.x + 0.5 * mod(row, 2.0) + 0.17 * hash21(vec2(row, 3.0)); vec2 f = fract(p); return vec2(min(min(f.x, 1.0 - f.x) * size.x, min(f.y, 1.0 - f.y) * size.y), hash21(vec2(floor(p.x), row))); }
/* which way lumps of snow lean */
vec3 dents(vec3 p) { return vec3(vnoise(p.yz) + 0.5 * vnoise(p.zy * 2.7 + 3.0), vnoise(p.zx + 7.0) + 0.5 * vnoise(p.xz * 2.7 + 5.0), vnoise(p.xy + 13.0) + 0.5 * vnoise(p.yx * 2.7 + 9.0)) - 0.75; }`,
  surface: `
    int what = int(vWhat.x + 0.5), win = int(vWhat.y + 0.5);
    bool heap = what == ${STUFFS.indexOf('snow')} && vUV.x > 3.0;
    if (!heap && dot(s.geo, s.rel) > 0.0) s.geo = s.normal = -s.geo;
    float tone = vWhat.z / 255.0, seed = vWhat.w / 255.0; vec3 N = s.geo, c = vec3(0.5); float r = 0.85, flat_ = smoothstep(0.7, 0.8, abs(N.y));
    vec2 side = normalize(vec2(-N.z, N.x) + 1e-5), p = flat_ > 0.5 ? vAt.xz : vec2(dot(vAt.xz, side), vAt.y); if (abs(N.y) > 0.25 && abs(N.y) < 0.98) p = vec2(dot(vAt.xz, side), vAt.y / sqrt(max(0.05, 1.0 - N.y * N.y))); /* on a roof: along the eaves, and up the slope */
    float px = max(length(dFdx(p)), length(dFdy(p))), fine = 1.0 - smoothstep(0.02, 0.09, px), n1 = vnoise(p * 1.7 + seed * 40.0), n2 = vnoise(p * 9.0), n3 = vnoise(p * 0.35 + seed * 17.0);
    float relief = 0.0, damp = 0.0;
    vec3 dx = dFdx(s.rel), dy = dFdy(s.rel);
    float pixel = max(length(dx), length(dy));
    vec2 windowPx = fwidth(vUV);
    float foot = vUV.y < 0.0 ? 2.0 : vUV.y * (win > 0 ? 2.8 : 1.0);
    if (what == 0) {
      c = mix(mix(vec3(.60,.52,.40), vec3(.52,.32,.22), smoothstep(.2,.45,tone)),
              mix(vec3(.62,.60,.55), vec3(.34,.42,.44), smoothstep(.7,.9,tone)), smoothstep(.45,.65,tone));
      float line = abs(vnoise(p * .67 + .135 * n2 + seed * 75.0) - .47);
      float crack = (1.0 - smoothstep(.0006, .003 + .28 * px, line)) * smoothstep(.25,.57,n3) * fine;
      c *= .99 + .13 * (n3 - .5) - .42 * crack; relief -= .003 * crack;
    }
    else if (what == 1) {
      vec2 q = course(p + vec2(n1,n2) * .013 + .008 * n3, vec2(.72, .34));
      float face = smoothstep(.006, .026 + px * .65, q.x);
      float pit = vnoise(p * 33.0 + seed * 15.0);
      vec3 chalk = mix(vec3(.45,.39,.30), vec3(.67,.63,.57), q.y);
      c = mix(vec3(.36,.325,.28), chalk, mix(.87, face, fine)) * (.60 + .71 * tone) * (.90 + .23 * n3 + fine * .16 * (pit - .5));
      relief = .017 * face + .003 * pit + .003 * q.y;
      r = .77 + .13 * (1.0 - face); s.ao *= 1.0 - fine * .29 * (1.0 - face);
    }
    else if (what == 2) {
      // In the ochre towns the mason smooths mud and straw by hand. Earlier courses
      // show through on the rubbed faces and round the foot of the wall.
      float hand = vnoise(vec2(p.x * 1.1 + p.y * .35, p.y * 5.2) + seed * 23.0);
      float straw = vnoise(p * vec2(34.0, 21.0)), near = 1.0 - smoothstep(.006,.030,px);
      c = mix(vec3(.40,.235,.12), vec3(.62,.405,.225), tone) * (.84 + .25 * n3 + .24 * (n1 - .5) + .18 * fine * (n2 - .5));
      c *= (1.0 + .16 * (hand - .5)) * mix(1.0, .93 + .16 * smoothstep(.55,.85,straw), near);
      vec2 bed = course(p + .02 * vec2(n2, n1), vec2(.38,.145));
      float seam = (1.0 - smoothstep(.001,.014 + px,bed.x)) * fine * smoothstep(.54,.83,.58 * n3 + .42 * hand + .13 * (1.0 - smoothstep(.0,.95,foot)));
      float crack = 0.0;
      if (fine > 0.0) crack = (1.0 - smoothstep(.002,.01 + px,crazed((p + .25 * vec2(n1,n2)) * 1.3 + seed * 11.0))) * fine * smoothstep(.45,.70,n3);
      c *= 1.0 - .34 * crack - .24 * seam;
      relief = .013 * hand + .003 * near * straw - .008 * crack - .011 * seam;
      r = .95;
    }
    else if (what == 3 || what == 4) {
      // Each roof has staggered courses. The clay tiles are rolled, the blue slates are split flat.
      bool slate = what == 3;
      vec2 tile = (p + .007 * vec2(n1,n2)) / (slate ? vec2(.255,.19) : vec2(.224,.31));
      if (slate) tile.x += .5 * mod(floor(tile.y), 2.0);
      vec2 uv = fract(tile);
      float own = hash21(floor(tile)), lip = 1.0 - smoothstep(.0,.105,1.0 - uv.y);
      float joint = 1.0 - smoothstep(.0,.061,min(uv.x,1.0 - uv.x));
      float roll = slate ? .0 : .5 + .5 * cos(uv.x * 6.283);
      c = slate ? vec3(.105,.12,.14) * (.7 + .8 * tone) : mix(vec3(.36,.135,.07), vec3(.44,.21,.12), tone);
      c *= (.86 + .27 * n3) * (1.0 + fine * (.31 * (own - .5) + .16 * roll - .32 * lip - .28 * joint + .08 * (.5 - uv.y)));
      c = mix(c, vec3(.096,.107,.061), smoothstep(.70,.87,n1 * .46 + n3 * .54) * .54);
      relief = .013 * (1.0 - uv.y) + .024 * roll - .005 * joint + .002 * n2; r = slate ? .54 : .76;
    }
    else if (what == 5) {
      float board = p.x / .187, bevel = smoothstep(.0,.055,min(fract(board),1.0-fract(board)));
      float grain = vnoise(p * vec2(82.0,3.6) + 2.9 * n1), heart = vnoise(vec2(floor(board) * 7.0, p.y * 1.4));
      c = vec3(.23,.14,.075) * (.7 + .9 * tone) * (.79 + .42 * heart);
      c *= 1.0 + fine * (.21 * (grain - .5) - .53 * (1.0 - bevel));
      relief = .009 * bevel + .0025 * grain;
      if (win == 5) {
        // Painted, louvred shutters. Their stiles and rails follow the opening.
        vec2 u = vUV;
        float upright = min(abs(abs(u.x-.5)-.43), abs(abs(u.x-.5)-.23));
        float frame = 1.0 - smoothstep(.016,.025,min(upright,abs(abs(u.y-.5)-.32)));
        float blade = fract(p.y / .092);
        vec3 paint = seed < .36 ? vec3(.038,.128,.115) : seed < .68 ? vec3(.049,.106,.19) : vec3(.28,.065,.043);
        c = mix(c, paint, smoothstep(.13,.30,n1 + .14 * grain)) * mix(1.0, .56 + .55 * blade, fine * (1.0 - frame));
        relief = .018 * frame + .013 * blade * (1.0 - frame); r = .55;
      }
    }
    else if (what == 6 || what == 7) {
      // Plate joints, rivets, rust beneath the fastenings.
      c = what == 6 ? mix(vec3(.030,.038,.052), vec3(.30,.31,.32), tone) : tone > .9 ? vec3(.74,.75,.74) : tone > .5 ? vec3(.42,.50,.46) : tone > .3 ? vec3(.62,.22,.05) : tone > .1 ? vec3(.50,.055,.035) : vec3(.40,.03,.03);
      vec2 f = fract(p / vec2(3.1,2.05)), j = min(f, 1.0 - f) * vec2(3.1,2.05);
      float seam = 1.0 - smoothstep(.007,.019 + px, min(j.x,j.y));
      float rivet = 1.0 - smoothstep(.012,.024 + px, min(length(vec2(j.x-.049, fract(p.y*5.0)*.2-.1)), length(vec2(j.y-.049, fract(p.x*5.0)*.2-.1))));
      float rust = smoothstep(.57,.87,vnoise(vec2(p.x*2.5+seed*31.0, p.y*.16))*.72 + n1*.28) * smoothstep(.0,.6,f.y);
      c = mix(c * (.92 + .12 * n3), vec3(.20,.085,.035), rust * (what == 6 ? .62 : .32));
      c *= 1.0 + (.18 * rivet - .42 * seam) * fine;
      relief = .013 * rivet - .009 * seam + .001 * n2; r = mix(.46,.85,rust);
      if (what == 6) s.param = .62 * (1.0 - rust);
    }
    else if (what == 8) {
      float hue = tone * 5.999;
      vec3 k = hue < 1.0 ? vec3(.34,.075,.045) : hue < 2.0 ? vec3(.055,.13,.24) : hue < 3.0 ? vec3(.44,.22,.05) : hue < 4.0 ? vec3(.30,.31,.31) : hue < 5.0 ? vec3(.06,.20,.15) : vec3(.46,.45,.42);
      float rib = smoothstep(-.65,.65,sin(p.x*22.0)), rust = smoothstep(.62,.91,n1*.37 + n3*.34 + vnoise(p*vec2(8,.47))*.29);
      c = k * (.87 + .22*n3) * mix(1.0, .78 + .34*rib, fine);
      c = mix(c, vec3(.17,.075,.035), .72*rust);
      relief = .045 * rib + .001 * n2; r = .49 + .33 * rust;
    }
    else if (what == 9) {
      // On a drooping awning the same stripe turns over the hem. Follow the fabric,
      // even on the little shop fronts which face away from the main street.
      bool shade = win == 6;
      float stripe = shade ? vUV.x : p.x / .9;
      float w = min(.22, px * 1.2 + .002);
      float b = smoothstep(-w,w,.25-abs(fract(stripe-.25)-.5));
      vec3 k = tone < .25 ? vec3(.50,.045,.03) : tone < .5 ? vec3(.05,.16,.34) : tone < .75 ? vec3(.52,.30,.03) : vec3(.06,.27,.15);
      c = mix(k,vec3(.78,.71,.55), b) * (.85+.24*n3);
      if (shade) {
        float stitch = 1.0 - smoothstep(.006,.013+w,abs(fract(stripe*2.0)-.042));
        float fold = sin(stripe*12.566 + .8*n1) + .44 * sin(stripe*25.133 + n3);
        c *= 1.0 + .08 * fold - .24 * stitch * fine - .19 * smoothstep(.97,.99,vUV.y);
      }
      r = .9; s.model = MODEL_CLOTH; s.param = .2;
    }
    else if (what == 10) {
      // In full daylight the lamps are unlit. Let the sky light the coloured glass.
      c = tone < .3 ? vec3(1.0,.10,.04) : tone < .6 ? vec3(1.0,.62,.26) : vec3(1.0,.88,.66);
      if (uHome > .0) {
        s.model = MODEL_GLOW; s.albedo = c; s.param = min(.95, uHome * 2.2 / 64.0); return;
      }
      c *= .76; r = .23;
    }
    else if (what == 11) {
      vec2 joint = abs(fract(p / vec2(3.2, 1.6) + .5) - .5) * vec2(3.2,1.6);
      float seam = 1.0 - smoothstep(.002,.014+px,min(joint.x,joint.y));
      float tie = 1.0 - smoothstep(.012,.030+px,length(abs(fract(p/.8+.5)-.5)*.8-.13));
      float grain = vnoise(p * 38.0);
      c = vec3(.36,.35,.33) * (.64 + .66*tone) * (.91+.18*n3 + .22*(n2-.5) + fine*(.13*(grain-.5) - .26*seam - .47*tie));
      relief = .0023*grain - .006*seam - .012*tie;
    }
    else if (what == ${STUFFS.indexOf('alloy')}) {
      // Smaller, separate sheets. The joints are in the mesh, so the bolt rows of a
      // hangar shouldn't continue over the roller shutters, wheel hubs and mirrors.
      c = mix(vec3(.023,.026,.031), vec3(.42,.45,.48), tone) * (.91 + .1*n1 + .075*n2);
      s.param = .64; r = .34 + .15 * n3;
    }
    else if (what == ${STUFFS.indexOf('enamel')}) {
      c = (tone < .3 ? vec3(.56,.024,.015) : vec3(.73,.735,.71)) * (.87 + .12*n3 + .056*n2); r = .24;
    }
    else if (what == ${STUFFS.indexOf('canvas')}) {
      float fold = sin(14.0*p.x + .73*n1 + 1.3*n3) + .3*sin(40.0*p.x + n2);
      float hem = 1.0 - smoothstep(.004, .013 + px, abs(fract(p.x*.61 + seed)-.5));
      c = vec3(.75,.72,.65) * tone * (.88 + n1*.08 + n3*.1 + .05*fold - .18*hem);
      s.model = MODEL_CLOTH; s.param = .26; r = .94;
    }
    else if (what == ${STUFFS.indexOf('fruit')} || what == ${STUFFS.indexOf('spice')}) {
      c = tone < .22 ? vec3(.55,.042,.014) : tone < .59 ? vec3(.84,.205,.013) : tone < .85 ? vec3(.86,.53,.041) : vec3(.23,.34,.042);
      c *= .84 + .29*n2 + .16*(n1-.5);
      r = what == ${STUFFS.indexOf('fruit')} ? .34 : .94;
    }
    else if (what == ${STUFFS.indexOf('rubber')}) {
      c = vec3(.022,.021,.020) * (.7 + .8*tone + .3*n1 + .26*n2);
      r = .79;
    }
    else if (what == ${STUFFS.indexOf('glass')}) {
      float light = smoothstep(-.36,.19,reflect(normalize(s.rel),N).y);
      c = mix(vec3(.012,.021,.023), vec3(.075,.137,.166),light) * (.83 + .67*tone + .11*n2);
      r = .085;
    }
    else if (heap) { /* snow that a plough has pushed aside (plough.ts): lumps, the more it was cut the more layers, one for every storm of the winter, and at its foot the grit of the road */
      float cut = tone * (1.0 - smoothstep(0.30, 0.75, N.y)), up = vUV.y, bed = vnoise3(vec3(vAt.x * 0.12, up * 6.0, vAt.z * 0.12)) * 0.6 + vnoise3(vec3(vAt.x * 0.6, up * 17.0, vAt.z * 0.6)) * 0.4, grain = vnoise3(vAt * 7.0);
      c = mix(vec3(0.80, 0.84, 0.90), mix(vec3(0.56, 0.63, 0.74), vec3(0.80, 0.84, 0.90), bed), cut) * (0.93 + 0.12 * grain); float grit = smoothstep(0.50, 0.74, vnoise3(vAt * 2.3) * 0.55 + vnoise3(vAt * 13.0) * 0.45) * (1.0 - smoothstep(0.05, 0.75, up)) * (1.0 - smoothstep(5.3, 6.1, vUV.x)); c = mix(c, vec3(0.25, 0.21, 0.17), 0.5 * grit);
      s.normal = normalize(N + (dents(vAt * 3.1) * 0.55 + dents(vAt * 11.0) * 0.30) * fine * mix(1.0, 0.45, cut)); r = 0.75; s.model = MODEL_CLOTH; s.param = 0.5; }
    else if (what == 15) { // dry stone and the blocks of slate used to line the galleries
      vec2 bed = p + 0.028 * vec2(n1, n2) + 0.047 * vec2(n3, n1);
      vec2 q = course(bed, vec2(0.79, 0.35));
      float vein = vnoise(bed * vec2(1.7, 21.0) + 0.8 * n2), joint = 1.0 - smoothstep(0.002, 0.035 + px, q.x);
      c = mix(vec3(0.060, 0.067, 0.080), vec3(0.285, 0.237, 0.194), q.y * 0.71 + vein * 0.29);
      c *= (0.26 + 1.25 * tone) * (0.53 + 0.72 * n3 + 0.18 * n2) * (1.0 - 0.78 * fine * joint);
      relief = -.016 * joint; s.normal = normalize(N + (dents(vAt * 1.9) * 0.16 + dents(vAt * 13.0) * 0.24) * fine); r = 0.46 + 0.25 * n1;
    }
    else if (what == 14) { // the overflow of the mill race, falling in threads
      vec2 flow = p * vec2(8.0, 0.38); flow.y += uTime.x * 4.15;
      float streak = vnoise(flow + 0.39 * n2) * 0.65 + vnoise(flow * 2.3 - vec2(0.0, uTime.x * 1.9)) * 0.35;
      c = mix(vec3(0.065, 0.15, 0.18), vec3(0.90, 0.98, 1.0), smoothstep(0.13, 0.84, streak));
      s.normal = normalize(N + 0.17 * dents(vec3(flow, seed))); r = 0.17;
    }
    else if (what == 13) { /* snow that a plough has cut: one layer for every storm of the winter */ float bed = vnoise(vec2(p.x * 0.10 + seed * 7.0, p.y * 6.0)) * 0.6 + vnoise(vec2(p.x * 0.5, p.y * 17.0)) * 0.4; c = mix(vec3(0.56, 0.63, 0.74), vec3(0.80, 0.84, 0.90), mix(bed, 1.0, flat_ * 0.8)) * (0.94 + 0.10 * n2); r = 0.75; }
    else { c = mix(vec3(0.075, 0.115, 0.035), vec3(0.12, 0.17, 0.05), n1) * (0.8 + 0.4 * n2); s.model = MODEL_LEAF; s.param = 0.3;
      if (vUV.x < 0.0) { /* the leaf of a palm: a rib (x = -1) and a comb of narrow leaves to both sides (x = -2 at their tips), y metres along it */ float a = -1.0 - vUV.x, comb = abs(fract((vUV.y - 0.62 * a) / 0.115) - 0.5) * 2.0, full = mix(0.98, 0.22, a * a), w = fwidth(vUV.y) / 0.06; if (mix(comb, hash21(gl_FragCoord.xy), smoothstep(0.6, 1.6, w)) > full) discard; c = mix(vec3(0.085, 0.100, 0.034), vec3(0.17, 0.165, 0.060), 0.6 * a + 0.4 * seed) * (0.75 + 0.5 * n1); if (a < 0.07) c = vec3(0.19, 0.15, 0.065); } }
    if (what <= 2 || what == 11) {
      vec2 wear = weatherWall(c, p, foot, seed, pixel, what == 0 && flat_ < .5);
      relief += wear.x; damp = wear.y;
      s.ao *= 1.0 - damp * .19;
    }
    if (what <= 8 || what == 11 || what == 15) {
      // Convert the height field in metres into a normal. Fade before a joint is narrower than a pixel.
      vec3 across = cross(dy,N), up = cross(N,dx);
      float det = dot(dx,across);
      vec3 slope = sign(det) * (dFdx(relief) * across + dFdy(relief) * up) / max(abs(det), 1e-7);
      s.normal = normalize(s.normal - slope * fine * min(1.0, .75 / max(.001,length(slope))));
      float wet = uWeather.x * (.58 + .42 * abs(N.y));
      r *= 1.0 - .35 * wet - .125 * damp;
      c *= 1.0 - .16 * wet;
    }
    if (win > 0 && win <= 4 && flat_ < .5) {
      // Same openings on the recessed walls at the road and the flat fronts across the valley.
      vec2 cell = floor(vUV), f = fract(vUV) - .5;
      vec2 half_ = win == 1 ? vec2(.20,.32) : win == 2 ? vec2(.11,.16) : win == 3 ? vec2(.205,.151) : vec2(.34,.45);
      bool door = win == 1 && cell.y < .5 && (int(cell.x) + int(vWhat.w + .5)) % 3 == 0;
      if (door) { f.y += .15; half_ = vec2(.17,.36); }
      if (win == 4) f.y += .05;
      float w = min(.065, .65 * max(windowPx.x, windowPx.y) + .001);
      vec2 d = abs(f) - half_;
      float edge = win == 3 ? (length(f / half_) - 1.0) * .19 : max(d.x,d.y);
      if (win == 4 && cell.y > .5) edge = 1.0;
      float who = hash21(cell + seed * 97.0 + side * 3.0);
      float opening = 1.0 - smoothstep(-w,w,edge);
      float lip = 1.0 - smoothstep(.024,.036+w,edge);
      float hollow = 1.0 - smoothstep(-.025-w,.004+w,edge);
      bool cabin = win == 2 && what == 5;
      vec3 trim = cabin ? vec3(.45,.36,.235) : win == 2 ? mix(c*1.27,vec3(.64,.54,.40),.4) : win == 1 ? vec3(.56,.51,.41) : vec3(.115,.122,.124);
      if (win == 3) {
        // Two rolled rims around a ship's porthole.
        float ridge = 1.0 - smoothstep(.004,.010+w,abs(edge-.016));
        trim = vec3(.11,.125,.14) + ridge * vec3(.27,.28,.29);
      }
      if (win == 1 && what == 0) c *= 1.0 + .16 * (1.0 - smoothstep(.018,.022+w,abs(fract(vUV.y+.5)-.5))) * step(.5,vUV.y);
      float drip = (1.0 - smoothstep(.0,.065,abs(d.x))) * smoothstep(.0,.10,-half_.y-f.y);
      c *= 1.0 - drip * (.12+.25*n2);
      c = mix(c, trim * (.90+.15*n2), lip);
      if (opening > .0) {
        vec2 q = f / half_;
        float shadow = .56 + .44 * hollow * (1.0 - .42 * smoothstep(.51,1.0,q.y));
        vec3 inside;
        float gloss;
        s.param = 0.0;
        s.normal = normalize(mix(s.normal, N, opening));
        if (door) {
          // Two fields of inset boards below a glazed transom, with a brass latch.
          vec3 coat = who < .25 ? vec3(.05,.13,.09) : who < .5 ? vec3(.05,.10,.18) : who < .75 ? vec3(.24,.045,.03) : vec3(.17,.10,.055);
          float seam = abs(max(abs(abs(q.x)-.43)-.32,abs(abs(q.y+.14)-.38)-.29));
          float panel = 1.0 - smoothstep(.012,.037+3.0*w,seam);
          float knob = 1.0 - smoothstep(.028,.043+2.0*w,length((q-vec2(.74,-.15))*vec2(1,2)));
          inside = coat * (1.0 - .46 * panel * fine) * (.85 + .30*n2);
          if (q.y > .63) inside = mix(vec3(.03,.035,.04),trim,1.0 - smoothstep(.02,.046+w,abs(q.x)));
          inside = mix(inside, vec3(.82,.56,.23), knob*fine);
          gloss = .42 - .23*knob;
        } else if (win == 4) {
          float rib = fract(p.y * 5.0), seam = 1.0 - smoothstep(.0,.1,min(rib,1.0-rib));
          float runner = smoothstep(.92,.94,abs(q.x));
          inside = mix(vec3(.235,.258,.26)*(.77+.22*n1+.08*n3),vec3(.056,.064,.070),runner);
          inside *= 1.0 + (.24 * (rib-.5) - .32 * seam) * fine;
          if (abs(q.y-.32) < .055 && abs(q.x) < .8 && fract(q.x*3.1) > .08) inside = vec3(.035,.046,.053);
          gloss = .47; s.param = .34;
        } else if (win == 2 && !cabin && who < .30) {
          float slat = .5 + .5*cos(p.x*48.0), rail = smoothstep(.73,.77,abs(q.y));
          inside = mix(vec3(.105,.060,.030), vec3(.045,.135,.180),step(.17,who)) * (.75+.4*n1) * mix(1.0,.65+.48*slat,fine*(1.0-rail));
          gloss = .77;
        } else {
          // Timber chalets have divided panes. The hot villages use wooden screens
          // on some openings, with a little daylight showing between the laths.
          float bar = win == 1 ? 1.0 - smoothstep(.007,.013+w,min(abs(f.x),abs(abs(f.y)-.11))) : .0;
          if (cabin) bar = 1.0 - smoothstep(.004,.009+w,min(abs(f.x),abs(f.y-.025)));
          else if (win == 2 && who < .62) {
            vec2 weave = abs(fract(vec2(q.x+q.y,q.x-q.y)*2.4)-.5);
            bar = (.8-.35*who) * mix(.27,1.0-smoothstep(.046,.112+3.0*w,min(weave.x,weave.y)),fine);
          }
          vec3 view = s.rel / max(.2,abs(dot(s.rel,N)));
          vec2 room = q + clamp(.25*vec2(-dot(view.xz,side),view.y),vec2(-.4),vec2(.4));
          float curtain = win == 1 || cabin ? smoothstep(.53,.61,abs(room.x) + .09*sin(room.y*3.1+who*6.0) + .29*(who-.5)) : .0;
          float fold = .74 + .26 * sin(room.x * 26.0 + .43 * sin(room.y * 3.7));
          vec3 pane = win == 2 && !cabin ? vec3(.030,.020,.014) : mix(vec3(.022,.034,.047), vec3(.084,.125,.148), .19 + .38*who + .33 * smoothstep(-.45,.64,q.y));
          inside = mix(mix(pane, vec3(.28,.235,.184)*fold, curtain*.69), trim, bar);
          gloss = win == 2 && !cabin ? .9 : mix(.115+.08*who,.60,bar);
          if (uHome > .001 && who > .62 && opening > .5 && bar < .5) {
            // Lamps stay in the same rooms as the view moves past the street.
            vec2 lamp = room - vec2(.44*(who-.7),.46);
            float bulb = exp(-dot(lamp,lamp)*30.0);
            s.albedo = mix(vec3(1.0,.53,.20),vec3(1.0,.78,.44),fract(who*13.0)) * mix(.67+.33*bulb,.46*fold,curtain) * (1.0-.65*bar);
            s.model = MODEL_GLOW; s.param = min(.95,uHome*(.48+fract(who*7.0))/64.0); s.rough = .88; return;
          }
        }
        c = mix(c,inside * shadow,opening);
        r = mix(r,gloss,opening);
        s.ao *= mix(1.0,shadow,opening);
      }
    }
    s.albedo = c; s.rough = clamp(r, 0.05, 1.0);`,
};
/** metres from window to window, and from floor to floor */
const EVERY: readonly [across: number, floor: number][] = [[1, 1], [2.9, 3.4], [2.6, 2.7], [2.2, 3], [12, 60]];

/** builds the pieces of one square into one shape */
export class Shell {
  private p: number[] = []; private n: number[] = []; private uv: number[] = []; private x: number[] = [];
  // A single index buffer. Both ranges include the roofs, shutters and plain walls in the middle.
  private relief: number[] = []; private shared: number[] = []; private flat: number[] = [];
  private i = this.shared;
  what: [number, number, number, number] = [0, 0, 0, 0];
  face(q: readonly (readonly number[])[], uv?: readonly (readonly [number, number])[], indices = this.i) {
    const a = q[0]!, b = q[1]!, d = q[3] ?? q[2]!, u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], w = [d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!]; let n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], l = Math.hypot(...n); if (l < 1e-6) { const c = q[2]!, v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!]; n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; l = Math.hypot(...n) || 1; }
    const o = this.p.length / 3; q.forEach((v, k) => { this.p.push(v[0]!, v[1]!, v[2]!); this.n.push(n[0]! / l, n[1]! / l, n[2]! / l); this.uv.push(...(uv?.[k] ?? [0.5, -1] as const)); this.x.push(...this.what); }); indices.push(o, o + 1, o + 2); if (q.length > 3) indices.push(o, o + 2, o + 3);
  }
  constructor(private road?: StageData['road'], private originX = 0, private originZ = 0) {}
  /** Closest point on the street in block coordinates. A coarse pass rules out the hillside
   * behind the town. Find the nearest metre before deciding which walls face the road. */
  private street(x: number, z: number, width: number, length: number): [number, number] | null {
    const road = this.road;
    if (!road) return null;
    let nearest = -1, best = (32 + Math.hypot(width, length) / 2) ** 2;
    const check = (i: number) => {
      const dx = road.x[i] - this.originX - x, dz = road.z[i] - this.originZ - z, d = dx * dx + dz * dz;
      if (d < best) { best = d; nearest = i; }
    };
    for (let i = 0; i < road.count; i += 12) check(i);
    if (nearest < 0) return null;
    const end = Math.min(road.count, nearest + 12);
    for (let i = Math.max(0, nearest - 11); i < end; i++) check(i);
    return [road.x[nearest] - this.originX, road.z[nearest] - this.originZ];
  }
  /** Keep the same bay coordinates for the artist's glass on both versions of a wall.
   * On the houses by the road the reveal, stone sill, shutters and eaves cast real shadows.
   * Hundreds of houses up the slope can keep the single face. */
  private facade(a: number[], b: number[], wide: number, high: number, nx: number, ny: number) {
    const [material, windows, tone, seed] = this.what, face = this.what;
    const dx = (b[0]! - a[0]!) / wide, dz = (b[2]! - a[2]!) / wide, sw = wide / nx, sh = high / ny;
    const at = (u: number, v: number, out = 0) => [a[0]! + u * sw * dx - out * dz, a[1]! + v * sh, a[2]! + u * sw * dz + out * dx];
    const panel = (x: number, y: number, r: number, t: number, out = 0) => {
      if (r <= x || t <= y) return;
      this.face([at(x, y, out), at(r, y, out), at(r, t, out), at(x, t, out)], [[x, y], [r, y], [r, t], [x, t]]);
    };
    // Four returns between the wall and a window (negative) or a ledge (positive).
    const sides = (x: number, y: number, r: number, t: number, out: number) => {
      const A = at(x,y), B = at(r,y), C = at(r,t), D = at(x,t);
      const E = at(x,y,out), F = at(r,y,out), G = at(r,t,out), H = at(x,t,out);
      this.face([A,B,F,E]); this.face([B,C,G,F]); this.face([C,D,H,G]); this.face([D,A,E,H]);
    };
    const stone = STUFFS.indexOf('stone'), wood = STUFFS.indexOf('wood');
    const ledge = (x: number, y: number, r: number, t: number, out: number, kind: number, colour: number, shutter = false) => {
      this.what = [kind, 0, colour, seed];
      sides(x, y, r, t, out);
      if (shutter) {
        this.what[1] = 5;
        // Keep the painted shutter even after the side faces become too small to see.
        this.face([at(x,y,out),at(r,y,out),at(r,t,out),at(x,t,out)], [[.07,.18],[.27,.18],[.27,.82],[.07,.82]], this.shared);
      } else panel(x, y, r, t, out);
    };
    const small = windows === 2, shed = windows === 4, inside = small ? -.24 : shed ? -.22 : -.145;
    for (let row = 0; row < ny; row++) {
      if (shed && row > 0) { this.what = face; panel(0, row, nx, ny); break; }
      for (let col = 0; col < nx; col++) {
        const door = windows === 1 && row === 0 && (col + seed) % 3 === 0;
        const half = small ? .11 : shed ? .34 : door ? .17 : .20;
        const left = col + .5 - half, right = col + .5 + half;
        const low = row + (small ? .34 : door || shed ? 0 : .18), top = row + (small ? .66 : shed ? .9 : door ? .71 : .82);
        this.what = face;
        panel(col, row, left, row + 1); panel(right, row, col + 1, row + 1);
        panel(left, row, right, low); panel(left, top, right, row + 1);
        panel(left, low, right, top, inside);
        this.what = [material, 0, Math.round(tone * .69), seed];
        sides(left, low, right, top, inside);
        const timber = small || material === wood;
        if (!door && !shed) ledge(left - .034, low - .09 / sh, right + .034, low, .135, timber ? wood : stone, timber ? 71 : 177);
        if (door || small || shed) ledge(left - .044, top, right + .044, top + .115 / sh, .095, timber ? wood : stone, 145);
        const shutters = windows === 1 && !door && material === STUFFS.indexOf('plaster') && seed % 5 < 3 && sw > 2;
        if (shutters || (small && material === wood)) {
          for (const x of [left - half - .03, right + .03]) ledge(x, low + .01, x + half, top, .064, wood, seed, true);
        }
      }
    }
    // Finish the eaves. Set the lower edge of the wood inside the wall under the roof.
    ledge(0, ny - .115 / sh, nx, ny, .145, small ? wood : stone, small ? 94 : 154);
    this.what = face;
  }
  /** The roof has two long pitches. Where two corners meet at the ridge there is only a triangle.
   * The timber ends of a gable catch the sun differently from the tiles, even from across the lake. */
  private roof(at: (a: number, h: number, b: number) => number[], gable: boolean, w: number, height: number, l: number, near: boolean) {
    const r = gable ? l : Math.max(0, l - w), k = gable ? 0 : Math.max(0, w - l);
    const roof = this.what, [kind, , tone, seed] = roof;
    const house = kind === STUFFS.indexOf('slate') || kind === STUFFS.indexOf('tile') || kind === STUFFS.indexOf('snow');
    const beam: typeof roof = [STUFFS.indexOf('wood'), 0, 48 + seed % 80, seed];
    for (const e of [-1, 1]) {
      const a = at(e*w, 0, -e*l), b = at(e*w, 0, e*l), c = at(e*k, height, e*r);
      this.face(r ? [a, b, c, at(e*k, height, -e*r)] : [a, b, c]);
      if (gable && house) this.what = beam;
      const d = at(-e*w, 0, -e*l), top = at(e*k, height, -e*r);
      this.face(k ? [d, a, top, at(-e*k, height, -e*r)] : [d, a, top]);
      if (house && near) {
        this.what = beam;
        this.face([at(e*w, -.15, -e*l), at(e*w, -.15, e*l), b, a]);
        this.face([at(-e*w, -.15, -e*l), at(e*w, -.15, -e*l), a, d]);
        if (gable && height > 1.9 && w > 1.7) {
          // Louvered opening under the peak and the stone ledge beneath it.
          const vent = (u: number, h: number, depth: number) => at(e*u, h, -e*(l + depth));
          const y = .32 * height;
          this.what = [beam[0], 5, 100, seed];
          this.face([vent(-.38,y,.04), vent(.38,y,.04), vent(.38,y+.61,.04), vent(-.38,y+.61,.04)],
            [[.07,.18],[.27,.18],[.27,.82],[.07,.82]]);
          this.what = [STUFFS.indexOf('stone'), 0, 158, seed];
          this.face([vent(-.48,y-.1,.12), vent(.48,y-.1,.12), vent(.48,y,.12), vent(-.48,y,.12)]);
          this.face([vent(-.48,y,.12), vent(.48,y,.12), vent(.48,y,0), vent(-.48,y,0)]);
        }
      }
      this.what = roof;
    }
    if (house) this.what = beam;
    this.face([at(-w, 0, l), at(w, 0, l), at(w, 0, -l), at(-w, 0, -l)]);
    this.what = roof;
    const length = k + r;
    if (!house || !near || length < .4) return;
    // Roll the last course over the ridge.
    this.what = [kind, 0, Math.min(255, tone + 22), seed];
    const cap = (i: number, end: number) => {
      const a = i * Math.PI / 4, x = -.16 * Math.cos(a), h = height + .13 * Math.sin(a), t = end * length;
      return r ? at(x, h, t) : at(t, h, -x);
    };
    for (let i = 0; i < 4; i++) this.face([cap(i,-1), cap(i+1,-1), cap(i+1,1), cap(i,1)]);
    this.what = roof;
  }
  piece(v: readonly number[], o: number) {
    const shape = SHAPES[v[o]!]!, windows = v[o + 2]!, [x, y, z, yaw, W, H, L] = [v[o + 4]!, v[o + 5]!, v[o + 6]!, v[o + 7]!, v[o + 8]!, v[o + 9]!, v[o + 10]!], c = Math.cos(yaw), s = Math.sin(yaw), w = W / 2, l = L / 2;
    this.what = [v[o + 1]!, windows, Math.round(Math.min(1, Math.max(0, v[o + 3]!)) * 255), Math.round(Math.abs(Math.sin(x * 12.9 + z * 78.2 + y)) * 255)];
    const at = (a: number, h: number, b: number): number[] => [x + c * a - s * b, y + h, z - s * a - c * b]; // to the right, up, forwards
    if (shape === 'wedge' && this.what[0] === STUFFS.indexOf('cloth')) return sunshade(this, at, W, H, L);
    if (shape === 'basket') return basket(this, at, W, H, L);
    if (shape === 'deck' || shape === 'lifeboat') return ferry(this, at, shape, W, H, L);
    if (shape === 'pump' || shape === 'sign') return petrol(this, at, shape, W, H, L);
    if (shape === 'lorry' || shape === 'wheel' || shape === 'marquee') return paddock(this, at, shape, W, H, L);
    const street = shape === 'box' && windows > 0 && windows !== 3 && H >= 2 && Math.min(W, L) > 1.5 ? this.street(x, z, W, L) : null;
    const [ex, ey] = EVERY[windows]!, wall = (a: number[], b: number[], c2: number[], d: number[], wide: number) => {
      const nx = windows ? Math.max(1, Math.round(wide / ex)) : 1, ny = windows ? Math.max(1, Math.round(H / ey)) : H;
      // Opposite walls and party walls between neighbours only need the painted windows.
      if (street && (street[0] - a[0]) * (a[2] - b[2]) + (street[1] - a[2]) * (b[0] - a[0]) > 0) {
        this.i = this.relief;
        this.facade(a, b, wide, H, nx, ny);
        this.i = this.flat;
      }
      this.face([a, b, c2, d], [[0, 0], [nx, 0], [nx, ny], [0, ny]]);
      this.i = this.shared;
    };
    if (shape === 'box' || shape === 'wedge') { const f = shape === 'wedge' ? 0.02 : H; wall(at(-w, 0, -l), at(w, 0, -l), at(w, f, -l), at(-w, f, -l), W); wall(at(w, 0, l), at(-w, 0, l), at(-w, H, l), at(w, H, l), W); wall(at(w, 0, -l), at(w, 0, l), at(w, H, l), at(w, f, -l), L); wall(at(-w, 0, l), at(-w, 0, -l), at(-w, f, -l), at(-w, H, l), L); this.face([at(-w, f, -l), at(w, f, -l), at(w, H, l), at(-w, H, l)]); this.face([at(-w, 0, l), at(w, 0, l), at(w, 0, -l), at(-w, 0, -l)]); }
    else if (shape === 'gable' || shape === 'hip') this.roof(at, shape === 'gable', w, H, l, !!this.street(x, z, W, L));
    else if (shape === 'dome') { const N = 16, R = 5, p = (i: number, j: number) => { const a = i / N * 2 * Math.PI, b = j / R * Math.PI / 2, k = Math.cos(b); return at(Math.sin(a) * w * k, Math.sin(b) * H, Math.cos(a) * l * k); }; for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) this.face(j < R - 1 ? [p(i + 1, j), p(i, j), p(i, j + 1), p(i + 1, j + 1)] : [p(i + 1, j), p(i, j), at(0, H, 0)]); }
    else if (shape === 'frond') { // a rib with leaves to both sides that hang a little, up from the trunk and over
      const n = 6, rib = (t: number) => H * (1.15 * t - 1.75 * t * t), side = (t: number) => w * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.7; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; for (const e of [-1, 1]) this.face([at(0, rib(a), a * L), at(e * side(a), rib(a) - 0.42 * side(a), a * L), at(e * side(b), rib(b) - 0.42 * side(b), b * L), at(0, rib(b), b * L)], [[-1, a * L], [-2, a * L], [-2, b * L], [-1, b * L]]); }
    }
    else if (shape === 'sag') { const n = 7, y = (t: number) => H * (1 - 4 * t * (1 - t)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; this.face([at(-w + a * W, y(a), -l), at(-w + b * W, y(b), -l), at(-w + b * W, y(b), l), at(-w + a * W, y(a), l)]); } }
    else if (shape === 'arch') {
      const [o, up] = archOf(W, H), N = 10, arc = (i: number): [number, number] => { const a = i / N * Math.PI; return [-Math.cos(a) * o, up + Math.sin(a) * o]; };
      for (const e of [-1, 1]) { const f = (a: number, h: number) => at(e * a, h, e * -l); this.face([f(-w, 0), f(-o, 0), f(-o, up), f(-w, up)], [[0, 0], [1, 0], [1, 3], [0, 3]]); this.face([f(o, 0), f(w, 0), f(w, up), f(o, up)], [[0, 0], [1, 0], [1, 3], [0, 3]]); this.face([f(-w, up), f(-o, up), f(-o, H), f(-w, H)]); this.face([f(o, up), f(w, up), f(w, H), f(o, H)]); for (let i = 0; i < N; i++) { const [a, b] = arc(i), [c2, d] = arc(i + 1); this.face([f(a, b), f(c2, d), f(c2, H), f(a, H)]); } this.face([at(e * w, 0, e * -l), at(e * w, 0, e * l), at(e * w, H, e * l), at(e * w, H, e * -l)]); this.face([at(e * o, 0, e * l), at(e * o, 0, e * -l), at(e * o, up, e * -l), at(e * o, up, e * l)]); }
      for (let i = 0; i < N; i++) { const [a, b] = arc(i), [c2, d] = arc(i + 1); this.face([at(a, b, l), at(c2, d, l), at(c2, d, -l), at(a, b, -l)]); } this.face([at(-w, H, -l), at(w, H, -l), at(w, H, l), at(-w, H, l)]);
    }
    else { const N = 14, nx = windows ? Math.max(3, Math.round(Math.PI * W / ex)) : N, ny = windows ? Math.max(1, Math.round(H / ey)) : H, ring = (i: number, h: number, k: number) => { const a = i / N * 2 * Math.PI; return at(Math.sin(a) * w * k, h, Math.cos(a) * w * k); }; for (let i = 0; i < N; i++) { if (shape === 'cone') this.face([ring(i + 1, 0, 1), ring(i, 0, 1), at(0, H, 0)]); else { this.face([ring(i + 1, 0, 1), ring(i, 0, 1), ring(i, H, 1), ring(i + 1, H, 1)], [[(i + 1) / N * nx, 0], [i / N * nx, 0], [i / N * nx, ny], [(i + 1) / N * nx, ny]]); this.face([ring(i + 1, H, 1), ring(i, H, 1), at(0, H, 0)]); } } }
  }
  get empty() { return !this.p.length; }
  done(): [part: Part, tags: Uint8Array, nearCount: number, farFirst: number] {
    const farFirst = this.relief.length, nearCount = farFirst + this.shared.length;
    const index = new Uint32Array(nearCount + this.flat.length);
    index.set(this.relief); index.set(this.shared, farFirst); index.set(this.flat, nearCount);
    return [{ material: '', position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.uv), color: null, index }, new Uint8Array(this.x), nearCount, farFirst];
  }
}

const VIEWS = 13, slotOf = (kind: 'main' | 'shadow' | 'probe', i: number) => kind === 'main' ? 0 : kind === 'shadow' ? 1 + i : 6 + i;
interface Block { mesh: Mesh; nearCount: number; farFirst: number; x: number; y: number; z: number; cx: number; cy: number; cz: number; r: number }

export class Masonry implements Drawable {
  private p: SurfacePrograms; private blocks: Block[] = []; private seen = new Uint8Array(0); private home = 0;
  constructor(private r: Renderer) { this.p = compileSurface(r.g, surface); }
  load(stage: StageData): void {
    this.unload(); this.home = this.r.air.windows ?? 0; for (const p of stage.props) if ((p.type === 'blocks' || p.type === 'snowbank') && p.path) {
      const shell = new Shell(stage.road, p.x, p.z);
      if (p.type === 'blocks') {
        for (let i = 0; i < p.path.length; i += PIECE) shell.piece(p.path, i);
        if (shell.empty) continue;
      }
      const [part, extra, nearCount = part.index.length, farFirst = 0] = p.type === 'snowbank' ? plough(p.path, p.x, p.y, p.z) : shell.done();
      const v = part.position, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < v.length; i++) { lo[i % 3] = Math.min(lo[i % 3]!, v[i]!); hi[i % 3] = Math.max(hi[i % 3]!, v[i]!); }
      this.blocks.push({ mesh: uploadPart(this.r.g, part, extra), nearCount, farFirst, x: p.x, y: p.y, z: p.z, cx: p.x + (lo[0]! + hi[0]!) / 2, cy: p.y + (lo[1]! + hi[1]!) / 2, cz: p.z + (lo[2]! + hi[2]!) / 2, r: Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 2 });
    } this.seen = new Uint8Array(VIEWS * this.blocks.length);
  }
  unload(): void { for (const b of this.blocks) this.r.g.freeMesh(b.mesh); this.blocks.length = 0; }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }): void {
    const { blocks } = this, slot = slotOf(kind, index) * blocks.length, { pos: eye, zoom } = this.r.view;
    const reach = kind === 'main' ? 9000 : kind === 'shadow' ? 420 : 320;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]!, distance = Math.hypot(b.cx - eye[0], b.cy - eye[1], b.cz - eye[2]) - b.r;
      const visible = distance < reach && sphereVisible(v.planes, v.planeCount, b.cx - v.pos[0]!, b.cy - v.pos[1]!, b.cz - v.pos[2]!, b.r);
      // The probe is small. Even up close a reveal is less than a pixel in most reflections.
      this.seen[slot + i] = !visible ? 0 : kind === 'probe' || distance > 100 * zoom ? 2 : 1;
    }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number): void {
    const { blocks } = this, slot = slotOf(pass === 'g' ? 'main' : pass, index) * blocks.length, g = this.r.g; let p: ReturnType<SurfacePrograms['g']['use']> | null = null;
    for (let i = 0; i < blocks.length; i++) {
      const level = this.seen[slot + i];
      if (!level) continue;
      const b = blocks[i]!;
      if (!p) { p = this.p[pass].use(); g.cull('none'); if (pass !== 'shadow') p.f('uHome', this.home); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); }
      p.f('uAt', b.x, b.y, b.z, 1);
      if (level === 1) g.draw(b.mesh, 1, 0, b.nearCount);
      else g.draw(b.mesh, 1, b.farFirst, b.mesh.count - b.farFirst);
    }
  }
}
