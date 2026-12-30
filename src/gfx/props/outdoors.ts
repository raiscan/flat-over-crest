import { Cloth } from '../people/cloth.ts';
import type { SurfaceDef } from '../surface.ts';
import { propSurface } from './material.ts';
import { Wear } from './tailor.ts';

// This is the same props program. Loose things and boats share its paint but have no use for the tailor's two rolls.
export const withCrowd: SurfaceDef = {
  ...propSurface,
  vertex: `${propSurface.vertex}
    if (uMode == 1 && vTile >= ${Wear.Field}) {
      vTint.g = .5 + 16.*fract(extra.w);
      if (vTile >= ${Wear.Distant}) vTile = int(extra.w) + vTile - ${Wear.Distant};
    }
  `,
  surfaceHead: `${propSurface.surfaceHead}
    uniform sampler2DArray uThread, uFolds;
    vec3 waterproof(int swatch) {
      const vec3 dye[12] = vec3[12](vec3(.035,.109,.281), vec3(.045,.146,.100), vec3(.474,.036,.021),
        vec3(.761,.189,.023), vec3(.078,.235,.337), vec3(.287,.034,.087), vec3(.081,.071,.149),
        vec3(.037,.158,.165), vec3(.712,.366,.044), vec3(.302,.337,.342), vec3(.411,.077,.049), vec3(.035,.059,.099));
      return dye[swatch];
    }
    float edging(float d, float r, float px) {
      return (1.-smoothstep(.42*r, r+px, abs(d))) * r / (r + px*.61);
    }
    float above(float d, float px) { return smoothstep(-px, px, d); }
  `,
  surface: `
#ifdef PASS_G
    if (vMode == 1 && vTile >= ${Wear.Field}) {
      bool top = vTile < ${Wear.Jeans}, arm = top && (vTile & 1) == 0, leg = vTile == ${Wear.Jeans};
      int coat = arm ? vTile - 1 : vTile;
      bool oil = coat == ${Wear.Field} || coat == ${Wear.Pocket}, knit = coat == ${Wear.Wool} || coat == ${Wear.Scarf} || coat == ${Wear.Cuff};
      bool boot = coat == ${Wear.Shoe} || coat == ${Wear.Sole} || coat == ${Wear.Boot};
      float px = max(.0001, length(fwidth(s.rel))*.56), u = vUV.x, v = vUV.y;
      float side = abs(vLocal.x), shade = vTint.r, seam = 1., relief = 0.;
      vec2 st = vec2(u*(leg ? .51 : arm ? .46 : 1.),v);
      vec3 navy = vec3(.012,.024,.049), bone = vec3(.94,.884,.717), red = vec3(.71,.038,.012);
      vec3 dye = waterproof(int(vTint.g)), trim = mix(navy, dye*.19, .56);
      vec3 base = dye;
      if (coat == ${Wear.Pull}) {
        s.model = MODEL_PLAIN; s.param = .74; s.albedo = vec3(.61,.54,.36)*shade; s.rough = .33; return;
      } else if (coat == ${Wear.Strap}) {
        base = mix(navy,vec3(.077,.089,.062),fract(6.*vSeed));
        seam = min(abs(abs(u)-.018),abs(v-.281));
        base = mix(base,bone*.5,edging(v-.289,.004,px));
      } else if (coat == ${Wear.Bag}) {
        base = mix(vec3(.107,.086,.046),trim,.37);
        seam = min(abs(v-.336),abs(v-.108));
      } else if (coat == ${Wear.Welt}) {
        base = mix(trim,dye,.59); seam = abs(u-.009); relief = edging(u,.013,px)*.003;
      } else if (leg) {
        // A worn stripe at the seam and below the knee, a little pale on the thigh.
        base = mix(vec3(.018,.038,.064),vec3(.092,.151,.232),fract(vSeed*3.3));
        if (fract(vSeed*11.6) < .27) base = mix(vec3(.06,.056,.034), vec3(.202,.169,.106),fract(vSeed*5.1));
        float wear = (.5+.5*cos(u*6.283)) * (.5+.5*sin(20.*v-.9));
        base *= .83 + .51*wear;
        seam = abs(fract(u+.25)-.5)*.51;
      } else if (boot) {
        base = coat == ${Wear.Sole} ? vec3(.016,.012,.009) : mix(vec3(.033,.021,.01),vec3(.15,.067,.025),fract(vSeed*15.3));
        if (coat == ${Wear.Boot}) { base = fract(vSeed*7.) < .35 ? red*.51 : vec3(.019,.037,.023); seam = abs(v-.35); }
      } else if (coat == ${Wear.Scarf}) {
        vec3 stripe = fract(vSeed*4.72) < .5 ? red : vec3(.022,.126,.166);
        float a = abs(fract((v-.01)*13.)-.5)/13.;
        base = mix(stripe, bone, above(.013-a,px));
        base = mix(base,navy,edging(a-.024,.0036,px));
      } else if (coat == ${Wear.Cuff} || coat == ${Wear.Collar} || coat == ${Wear.Placket}) {
        base = coat == ${Wear.Collar} ? mix(garment(vTint.g/12.),dye,.19)*.32 : trim;
        if (coat == ${Wear.Collar}) seam = abs(v-.009);
      } else if (oil) {
        base = mix(garment(vTint.g/12.),dye,.19)*.64;
        if (coat == ${Wear.Pocket}) base *= .84;
        else if (!arm) {
          float opening = .423*(v-.244) - side;
          if (vLocal.z < 0.) {
            vec2 check = abs(fract(vLocal.xy*13.)-.5)/13.;
            float crosshatch = edging(check.x,.005,px)+edging(check.y,.005,px);
            base = mix(base,mix(bone*.62,trim,.39*crosshatch),above(opening,px));
            base = mix(base,navy,edging(opening,.008,px));
          }
          seam = abs(v-.394+.087*side);
        }
      } else if (coat == ${Wear.Vest}) {
        if (arm) base = navy;
        else {
          float ring = abs(abs(v-.159)-.053), over = max(abs(side-.099), .213-v);
          float d = min(ring,over), tape = above(.024-d,px);
          base = mix(vec3(.92,.109,.004),bone*.86,tape); if (v>.48) base = navy;
          seam = abs(d-.028);
          if (tape > .5 && uLampCol.w > 0.) {
            vec3 L; float back = luma(lampAt(s.rel, L)); back *= smoothstep(.8,.99,dot(normalize(-s.rel), L)) * smoothstep(.02,.35,dot(s.geo,L));
            if (back > .004) { s.model = MODEL_GLOW; s.albedo = vec3(.92,.97,1.); s.param = clamp(back*.10,0.,.11); return; }
          }
        }
      } else if (knit) {
        float ring = arm ? v-.15 : v-.368-.17*side;
        float a = abs(fract(st.x*16.)-.5);
        float d = abs(abs(ring) - .059);
        base = mix(trim, dye, .74);
        base = mix(base,bone,.94*max(edging(d,.008,px),edging(abs(ring)-a*.066,.009,px)));
        base = mix(base,navy,.92*edging(d-.015,.005,px));
      } else {
        // A contrasting yoke with a welt set in it. On a padded jacket gather the cloth along the horizontal lines.
        float style = fract(vSeed*3.41);
        float cut = arm ? .148-v : style < .42 ? v-.281-.479*side : style < .71 ? v-.368 + .27*vLocal.x : v-.397+.10*side;
        if (coat == ${Wear.Down}) {
          float baffle = abs(fract((v+.023*sin(6.28*u+.77)+.022)*10.)-.5)*.1;
          float gather = edging(baffle,.027,px);
          shade *= 1.-.28*gather;
          relief -= .012*gather;
          seam = baffle;
          base = mix(dye,trim,above(cut-.053,px));
        } else {
          vec3 facing = style>.71 ? mix(dye,trim,.63) : fract(vSeed*7.13)<.52 ? trim : mix(bone,dye,.116);
          base = mix(dye,facing,above(cut,px));
          base = mix(base,navy,edging(cut-.006,.007,px));
          base = mix(base,bone,edging(cut+.024,style>.71?.003:.011,px));
          seam = abs(cut+.01);
        }
      }
      if ((top && !arm && coat != ${Wear.Wool} && vLocal.z < -.048 || coat == ${Wear.Placket}) && (!oil || v < .254)) {
        float zip = edging(side,.009,px), tooth = edging(side,.0023,px);
        base = mix(base,navy,zip);
        base = mix(base,bone*.67,tooth*(.69+.31*sin(1290.*v)));
        relief += .004*zip;
        seam = min(seam,abs(side-.013));
      }
      if (coat == ${Wear.Cuff}) base *= .87+.13*cos(113.*u)*(1.-smoothstep(.003,.01,px));
      if (arm) seam = min(seam, min(abs(v-.529),abs(fract(u+.176)-.5)*.46));
      float welt = edging(seam,.004,px), thread = edging(seam-.006,.0014,px);
      relief += .0009*thread-.0019*welt;
      base *= (1.-.36*welt+.48*thread)*shade;
      vec3 n = s.geo;
      if (px < .041) {
        float shell = knit ? ${Cloth.Knit}. : oil ? ${Cloth.Wax}. : leg ? ${Cloth.Denim}. : boot ? ${Cloth.Hide}. : ${Cloth.Nylon}.;
        vec4 roll = texture(uThread,vec3(st/(knit?.082:.045),shell))-.5;
        vec4 broad = texture(uThread,vec3(st*vec2(4.,2.9),${Cloth.Crease}.))-.5;
        if (top || leg) {
          vec3 t = vec3(u,leg ? (v+.09)/.96 : arm ? (v+.14)/.76 : v/.58,leg ? 2. : arm ? 1. : 0.);
          vec2 w = texture(uFolds,t).rg-.502;
          relief += .03*w.x;
          base *= clamp(1.+w.y,.54,1.13);
        }
        base *= 1.+roll.b*(knit?1.12:.77)+broad.b*.65;
        vec3 dx = dFdx(s.rel), dy = dFdy(s.rel), a = cross(dy,n), b = cross(n,dx);
        float det = dot(dx,a);
        vec2 slopes = .51*roll.rg+.22*broad.rg;
        vec3 rise = a*(dFdx(relief)-dot(slopes,dFdx(st))) + b*(dFdy(relief)-dot(slopes,dFdy(st)));
        s.normal = normalize(n - rise*(1.-smoothstep(.012,.041,px))*sign(det)/max(abs(det),1e-10));
      }
      s.ao = clamp(shade-.1*welt,.23,1.);
      s.albedo = base * (1. - .082*uWeather.x);
      s.rough = (knit ? .919 : leg ? .89 : oil ? .71 : boot ? .49 : .685) - .116*uWeather.x;
      if (!boot) { s.model = MODEL_CLOTH; s.param = knit ? .31 : leg ? .14 : oil ? .072 : .057; }
      return;
    }
#endif
    ${propSurface.surface}`,
};
