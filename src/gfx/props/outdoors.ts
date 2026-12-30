import { LAMP_GLSL } from '../glsl.ts';
import { Cloth } from '../people/cloth.ts';
import type { SurfaceDef } from '../surface.ts';
import { propSurface } from './material.ts';
import { sundayClothes } from '../sunday.ts';
import { Wear } from './tailor.ts';
import { cotton, skin, thread, waterproof } from './dyes.ts';

// Bake the safe pairs into the shader once. No search for a thread per pixel.
const rgb = (colour: number[]) => 'vec3(' + colour.join(',') + ')';
const palette = (colours: number[][]) => 'vec3[12](' + colours.map(rgb).join(',') + ')';

// This is the same props program. Loose things and boats share its paint but have no use for the tailor's two rolls.
export const withCrowd: SurfaceDef = {
  ...propSurface,
  vertex: `${propSurface.vertex}
    if (uMode == 1 && (vTile >= ${Wear.Field} || vTile == 79)) {
      vTint.g = .5 + floor(16.*fract(extra.w));
      vTint.b = 2.*fract(16.*extra.w);
      if (vTile == 79) vTile = ${Wear.Hood};
      if (vTile >= ${Wear.Distant}) vTile = int(extra.w) + vTile - ${Wear.Distant};
    }
  `,
  surfaceHead: `${propSurface.surfaceHead}
    uniform sampler2DArray uThread, uFolds;
    ${LAMP_GLSL}
    ${sundayClothes}
    vec3 waterproof(int swatch) {
      const vec3 dye[12] = ${palette(waterproof)};
      return dye[swatch];
    }
    vec3 cottonDye(int swatch) {
      const vec3 dye[12] = ${palette(cotton)};
      return dye[swatch];
    }
    vec3 shirt(int swatch) {
      const vec3 shirtColour[12] = ${palette(cotton.map((_,i) => thread(i)))};
      return shirtColour[swatch];
    }
    float edging(float d, float r, float px) {
      return (1.-smoothstep(.42*r, r+px, abs(d))) * r / (r + px*.61);
    }
    float above(float d, float px) { return smoothstep(-px, px, d); }
  `,
  surface: `
#ifdef PASS_PROBE
    if (vMode == 1 && vTile >= ${Wear.Field}) {
      bool vest = vTile == ${Wear.Vest} || vTile == ${Wear.Vest + 1};
      s.albedo = vTile >= ${Wear.Jeans} ? vec3(.039,.062,.085) : vSeed >= 2. ? sunday(vTile == ${Wear.Shell} || vTile == ${Wear.Placket}) :
        vest ? vec3(.94,.22,.014) : waterproof(int(vTint.g));
      s.ao = vTint.r;
      return;
    }
#else
    if (vMode == 1 && vTile >= ${Wear.Field}) {
      bool top = vTile < ${Wear.Jeans}, arm = top && (vTile & 1) == 0, leg = vTile == ${Wear.Jeans};
      int coat = arm ? vTile - 1 : vTile;
      bool cotton = coat == ${Wear.Tee} || coat == ${Wear.Shirt} || coat == ${Wear.Polo} || coat == ${Wear.Pique} || coat == ${Wear.Fold} || coat == ${Wear.Rib};
      bool cardigan = coat == ${Wear.Cardigan};
      bool oil = coat == ${Wear.Field} || coat == ${Wear.Pocket}, knit = coat == ${Wear.Wool} || coat == ${Wear.Scarf} || coat == ${Wear.Cuff} || cardigan;
      bool boot = coat == ${Wear.Shoe} || coat == ${Wear.Sole} || coat == ${Wear.Boot};
      float px = max(.0001, length(fwidth(s.rel))*.56), u = vUV.x, v = vUV.y;
      float side = abs(vLocal.x), shade = vTint.r, seam = 1., relief = 0.;
      vec2 st = vec2(u*(leg ? .51 : arm ? .46 : 1.),v);
      vec3 navy = vec3(.012,.024,.049), bone = vec3(.94,.884,.717), red = vec3(.71,.038,.012);
      vec3 dye = cotton || cardigan ? cottonDye(int(vTint.g)) : waterproof(int(vTint.g));
      vec3 trim = mix(navy, dye*.19, .56);
      vec3 base = dye;
      if (coat == ${Wear.Bare} || (arm && (coat == ${Wear.Tee} || coat == ${Wear.Polo}) && v > .193)) {
        // The same two complexions as the backs of the hands on the cast sheet.
        vec3 skin = mix(${rgb(skin[0])},${rgb(skin[1])},vTint.b);
        float palm = mix(.90,1.06,fract(vSeed*9.13));
        s.albedo = skin*palm*mix(.62,1.,shade);
        s.ao = shade; s.rough = .66; return;
      }
      if (coat == ${Wear.Button}) {
        s.model = MODEL_PLAIN; s.param = .21; s.albedo = bone*.67*shade; s.rough = .45; return;
      } else if (coat == ${Wear.Hood}) {
        base = mix(trim,dye,.71);
        st = vLocal.xy;
        seam = abs(side-.08);
      } else if (coat == ${Wear.Turn}) {
        base = mix(vec3(.041,.064,.084),bone,.088);
        seam = abs(v-.565); st.x *= .5;
      } else if (coat == ${Wear.Pull}) {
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
        float shadeOfCloth = fract(vSeed*11.6);
        base = shadeOfCloth < .11 ? vec3(.032,.034,.039) : shadeOfCloth < .22 ? vec3(.259,.221,.164) :
          shadeOfCloth < .33 ? vec3(.089,.103,.047) : shadeOfCloth < .44 ? vec3(.124,.068,.036) :
          shadeOfCloth < .55 ? navy : mix(vec3(.018,.038,.064),vec3(.092,.151,.232),fract(vSeed*3.3));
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
          float opening = min(.423*(v-.244),.087-.48*max(0.,v-.457)) - side;
          if (vLocal.z < 0.) {
            vec2 check = abs(fract(vLocal.xy*13.)-.5)/13.;
            float crosshatch = edging(check.x,.005,px)+edging(check.y,.005,px);
            base = mix(base,mix(bone*.62,trim,.39*crosshatch),above(opening,px));
            base = mix(base,navy,edging(opening,.008,px));
          }
          seam = max(abs(v-.394+.087*side),vLocal.z < 0. ? opening+.008 : 0.);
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
      } else if (cotton || cardigan) {
        // Plain cotton, a ribbed rugby shirt or a checked shirt under a cardigan.
        float style = fract(vSeed*5.63);
        vec3 linen = mix(shirt(int(vTint.g)),dye,.31);
        base = linen;
        if (coat == ${Wear.Rib} || coat == ${Wear.Fold} || coat == ${Wear.Pique}) {
          base = style < .36 ? mix(linen,bone,.64) : mix(linen,dye,.53);
          seam = abs(v-(coat == ${Wear.Pique} ? .009 : coat == ${Wear.Fold} ? .166 : .552));
          if (coat == ${Wear.Fold}) st.x *= .46;
        } else if (coat == ${Wear.Shirt} || cardigan) {
          vec2 check = abs(fract(st*13.5)-.5)/13.5;
          float line = edging(check.x,.006,px);
          vec3 cottonCheck = mix(linen,trim,.44*line);
          cottonCheck = mix(cottonCheck,bone,.67*edging(check.x-.009,.0028,px));
          if (style < .61 || cardigan) cottonCheck = mix(cottonCheck,dye*.5,.64*edging(check.y,.011,px));
          float flap = vLocal.z < -.02 && !arm ? .56*(v-.245)-side : -1.;
          if (cardigan) {
            base = mix(mix(trim,dye,.58),cottonCheck,above(flap,px));
            base = mix(base,trim,edging(flap+.009,.014,px));
          } else {
            base = mix(cottonCheck,bone*.47,above(flap-.088,px));
          }
          if (!arm && vLocal.z < -.05) {
            base = mix(base,cardigan ? trim : linen,above(.016-side,px));
            seam = abs(side-.016);
          }
        } else {
          float line = arm ? .173-v : v-.328;
          if (style < (coat == ${Wear.Polo} ? .43 : .14)) {
            float band = abs(fract((v+.021)*6.)-.5)/6.;
            base = mix(dye,style < .54 ? bone*.82 : trim,above(.033-band,px));
            base = mix(base,navy,edging(band-.039,.004,px));
          } else if (style < .55) {
            float raglan = arm ? 1. : v-.514+side*.632;
            base = mix(linen,dye*.75,above(raglan,px));
            seam = abs(raglan);
          } else {
            base = mix(linen,dye,.58);
            if (style < .79) base = mix(base,bone,edging(abs(line)-.019,.007,px));
          }
          if (coat == ${Wear.Polo} && !arm && vLocal.z < -.03 && v > .401) {
            base = mix(base,trim,above(.015-side,px));
            float button = length(vec2(side,fract((v-.036)*21.)/21.-.024));
            base = mix(base,bone,above(.005-button,px));
            seam = abs(side-.015);
          }
        }
      } else if (coat == ${Wear.Parka}) {
        float yoke = arm ? .134-v : v-.43+.195*side;
        base = mix(dye,trim,above(yoke,px)*.61);
        seam = min(abs(yoke),abs(v-.197));
        base = mix(base,bone,edging(yoke-.007,.0039,px));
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
      if (vSeed >= 2. && (top || coat == ${Wear.Collar} || coat == ${Wear.Pique} || coat == ${Wear.Pocket} || coat == ${Wear.Placket})) {
        base = sunday(coat == ${Wear.Shell} || coat == ${Wear.Placket});
      } else if ((top && !arm && !cotton && !knit && vLocal.z < -.048 || coat == ${Wear.Placket}) && (!oil || v < .254)) {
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
        float shell = cotton ? ${Cloth.Cotton}. : knit ? ${Cloth.Knit}. : oil ? ${Cloth.Wax}. : leg ? ${Cloth.Denim}. : boot ? ${Cloth.Hide}. : ${Cloth.Nylon}.;
        vec3 dx = dFdx(s.rel), dy = dFdy(s.rel);
        // When a sleeve turns up, the cloth under the arm can turn right
        // over. Its old normal would light the inside of the jacket.
        if (arm && v < .218) {
          vec3 face = normalize(cross(dx,dy));
          n = normalize(mix(face,n,smoothstep(.08,.73,dot(face,n))));
        }
        vec4 roll = texture(uThread,vec3(st/(knit?.082:.045),shell))-.5;
        vec4 broad = texture(uThread,vec3(st*vec2(4.,2.9),${Cloth.Crease}.))-.5;
        if (top || leg) {
          vec3 t = vec3(u,leg ? (v+.09)/.96 : arm ? (v+.14)/.76 : v/.58,leg ? 2. : arm ? 1. : 0.);
          // Take a single diagonal from the bottom of the roll for the
          // front. How high and how taut depends on the wearer and the side.
          float tension = 1.;
          if (!arm && !leg && abs(u) < .25 && v < .367) {
            float pull = fract(vSeed*13.37+.413*step(0.,u));
            t.y = clamp((v-.057-.072*pull)*.68,0.,.153)/.58;
            tension = (.27+.63*pull)*(1.-smoothstep(.164,.25,abs(u)))*(1.-smoothstep(.318,.367,v));
          }
          vec2 w = tension * (texture(uFolds,t).rg-.502);
          relief += .03*w.x;
          base *= clamp(1.+w.y,.54,1.13);
        }
        base *= 1.+roll.b*(knit?1.12:.77)+broad.b*.65;
        vec3 a = cross(dy,n), b = cross(n,dx);
        float det = dot(dx,a);
        vec2 slopes = .51*roll.rg+.22*broad.rg;
        vec3 rise = a*(dFdx(relief)-dot(slopes,dFdx(st))) + b*(dFdy(relief)-dot(slopes,dFdy(st)));
        s.normal = normalize(n - rise*(1.-smoothstep(.012,.041,px))*sign(det)/max(abs(det),1e-10));
      }
      s.ao = clamp(shade-.1*welt,.23,1.);
      s.albedo = base * (1. - .082*uWeather.x);
      s.rough = (knit ? .919 : cotton ? .88 : leg ? .89 : oil ? .71 : boot ? .49 : .685) - .116*uWeather.x;
      if (!boot) { s.model = MODEL_CLOTH; s.param = knit ? .31 : cotton ? .22 : leg ? .14 : oil ? .072 : .057; }
      return;
    }
#endif
    ${propSurface.surface}`,
};
