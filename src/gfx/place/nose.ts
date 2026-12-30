import { Spray } from './nose-water.ts';
import { grade, ground } from '../roads.ts';
import type { LaterLook } from './index.ts';
import { pass } from './journey.ts';

/** Six rows of a brush stencil, written head first, for the crowds on the ladder. */
const marks: Record<string, string> = {
  B: '1e111e11111e', E: '1f101e10101f', F: '1f101e101010', I: '1f040404041f',
  L: '10101010101f', M: '111b15111111', O: '0e111111110e', P: '1e11111e1010', U: '11111111110e',
  Z: '1f010204081f', '!': '040404040004',
};
const cheer = (x: number, n: number, c: number, s: number, word: string, tint: string) => {
  const rows = [...word].map(ch => marks[ch]!.match(/../g)!.reduceRight((a, v) => a * 32 + parseInt(v, 16), 0));
  return `ink(c, p - vec2(${x}, ${n}), vec2(${c}, ${s}), ivec4(${rows.join(', ')}), vec3(${tint}), brush);`;
};
const painted = `
void ink(inout vec3 c, vec2 q, vec2 a, ivec4 stencil, vec3 colour, float brush) {
  if (dot(q,q) > 20.0) return;
  vec2 v = vec2(dot(q,a), dot(q,vec2(a.y,-a.x)));
  v.x += v.y*.22 + .052 * sin(v.y * 9.3); v.y += .063 * sin(v.x * 4.6);
  ivec2 cell = ivec2(floor(v * vec2(4.06,1.58) + vec2(11.5,3.0)));
  if (cell.x < 0 || cell.x >= 23 || cell.y < 0 || cell.y > 5 || cell.x%6 == 5) return;
  int glyph = cell.x < 6 ? stencil.x : cell.x < 12 ? stencil.y : cell.x < 18 ? stencil.z : stencil.w;
  if ((glyph & (1 << (cell.y*5 + (4 - cell.x%6)))) != 0) c = mix(c, colour, brush);
}
void fans(inout vec3 c, inout float r, vec2 p, float chaff, float px) {
  if (p.y < 2138.0 || p.y > 2486.0 || px > .43) return;
  float brush = smoothstep(.12,.65,chaff+.08) * (1.0 - smoothstep(.09,.425,px));
  ${cheer(464.269, 2145.75, .20904, .97791, 'PIP!', '1.0, .86, .224')}
  ${cheer(538.66, 2235.52, .28525, -.95845, 'LULU', '1.0, .9, .84')}
  ${cheer(450.71, 2292.87, .18933, .98191, 'BEEP', '1.0, .16, .08')}
  ${cheer(501.87, 2363.47, .29386, -.95585, 'FIZZ', '.99, .93, .94')}
  ${cheer(455.77, 2448.56, .31509, .94906, 'MOO!', '1.0, .82, .12')}
  // Rain runs across the last turn into this grille between two narrow iron straps.
  vec2 d = p - vec2(419.242,2476.731);
  float along = abs(dot(d,vec2(.14711,.98912)));
  if (along < .59 && dot(d,d) < 25.0) {
    float bar = mix(.46,step(.55,fract(dot(d,vec2(.98912,-.14711))*9.1)),1.0-smoothstep(.025,.12,px));
    float metal = along < .26 ? bar : along < .33 ? 1.0 : .36;
    c = mix(vec3(.012,.014,.017),vec3(.24,.26,.29),metal*(.57+.78*chaff));
    r = .22 + .42*(1.0-metal);
  }
}`;

/** The road changes at the bend beyond the dam. Only d, the distance across it, reaches the painter. Use the landmarks in the map for the joins. */
const stone = pass.ground.head.replace('void groundPaint(', 'void mountainPaint(').replace('void groundWeights(', 'void mountainWeights(');
const climb = `${stone}
${painted}
bool pastWall(vec2 p) { return p.x > 334.0 || (p.x > 300.0 && p.y < 1727.4) || p.y > 1807.0; }
bool cobbles(vec2 p) { return (p.y < 190.0 && p.y > 77.0 && p.x > -109.0) || (p.x < 425.0 && p.y > 2280.0 && p.y < 2350.0); }
bool packed(vec2 p) { return p.y > 2870.0 && p.y < 3380.0 && (p.x > 852.0 || dot(p-vec2(832.7,3365.9),vec2(-0.69,0.725)) < 0.0); }
bool shade(vec2 p) { return p.y > 3140.0 && p.y < 3180.0 && abs(dot(p-vec2(962.7,3158.7),vec2(0.978,0.208))) < 22.5; }
// The road is still as wide under the wheels. At the edge the loose rock and gravel run into one another.
float looseEdge(vec2 p, float e, float n1, float n2, float n3) {
  if (abs(e) > 2.4 || !pastWall(p) || packed(p) || cobbles(p)) return e;
  return e + (n1-0.5)*1.45 + (n2-0.5)*0.93 + (n3-0.5)*0.64;
}
float tarn(vec2 p) { vec2 q = (p - vec2(949.0, 3084.0)) / vec2(60.0, 37.0); return dot(q, q); }

void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  vec2 p = xz * vec2(1,-1);
  e = looseEdge(p,e,n1,n2,n3);
  mountainWeights(w,puddle,d,e,wetMask,canopy,rocky,growth,N,xz,n1,n2,n3);
  if (!pastWall(p)) return;
  if (tarn(p) < 0.97) {
    for (int i=0; i<LAYERS; i++) w[i] = 0.0;
    w[9] = 1.0; return;
  }
  if (abs(d) < 99.0 && e < 0.75 && !cobbles(p)) {
    float road = w[0] + w[1], verge = smoothstep(-1.35, 0.0, e + (n2-0.5)*0.56);
    w[0] = 0.0; w[1] = 0.0;
    if (packed(p)) { if (shade(p)) w[9] = road; else w[8] = road; }
    else { w[2] = road * (1.0-verge*0.65); w[5] += road * verge * 0.65; }
  }
}
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 p = world.xz * vec2(1,-1); float px = max(0.002, length(fwidth(p)));
  float lake = tarn(p);
  if (lake < 1.10 && abs(world.y - 587.0) < 0.7) {
    float ice = 1.0-smoothstep(0.65,1.00,lake+0.24*(n3-0.5)), cracks = 1.0-smoothstep(0.0, 0.025+px*0.10, crazed(p*0.16+0.12*n2));
    c = mix(vec3(0.84,0.86,0.91), mix(vec3(0.095,0.22,0.29), vec3(0.34,0.52,0.57), n3*0.74+0.26*n1)+0.28*cracks,ice);
    r = mix(0.7,0.12,ice); return;
  }
  e = looseEdge(p,e,n1,n2,n3);
  bool on = abs(d)<99.0 && e<0.17;
  float chaff = n3*0.6+n1*0.4;
  if ((cobbles(p) && on) || (p.x < -4.0 && p.x > -89.0 && p.y > 103.0 && p.y < 167.0)) {
    vec2 q = (p.y < 200.0 ? p : p.yx)/vec2(0.29,0.18); q.x+=0.5*mod(floor(q.y),2.0);
    float nearby = 1.0-smoothstep(0.056,0.24,px), stone=hash21(floor(q));
    vec2 j = (0.5-abs(fract(q)-0.5))*vec2(0.29,0.18);
    float edge = 1.0-smoothstep(0.001,0.016+px*0.45,min(j.x,j.y));
    c = mix(vec3(0.095,0.092,0.092),vec3(0.21,0.19,0.165),mix(0.44,stone,nearby)) * (0.77+0.50*n2) * (1.0-0.71*edge*nearby);
    r = 0.36+0.30*n2; return;
  }
  if (on && p.x > -110.0 && p.x < 294.0 && abs(p.y-1800.0)<6.0) {
    float joint = abs(fract((p.x+110.0)/10.5+0.5)-0.5)*10.5;
    float seal = (1.0-smoothstep(0.01,0.026+px,joint)) * min(1.0,0.052/px);
    float edge = (1.0-smoothstep(3.93,4.06,abs(d))) * smoothstep(3.72,3.83,abs(d));
    c = mix(vec3(0.180,0.165,0.145),vec3(0.29,0.28,0.265),chaff) * (1.0-0.34*seal) * (1.0-0.21*exp(-5.0*sq(abs(d)-0.96)));
    // Silt washes down the joints. Tyres have scrubbed patches off the yellow paint.
    float grit = mix(0.5,vnoise(p*10.3),1.0-smoothstep(0.04,0.19,px));
    float dirt = smoothstep(3.33,4.63,abs(d)+(n1-0.5)*0.93+(n2-0.5)*0.76+(grit-0.5)*0.46+0.4*seal);
    c = mix(c,mix(vec3(0.039,0.025,0.016),vec3(0.28,0.21,0.14),grit),dirt);
    float worn = smoothstep(0.30,0.58,grit*0.53+n2*0.32+n1*0.15);
    c = mix(c,vec3(0.96,0.65,0.13),edge*(0.16+0.73*worn)); r=0.69; return;
  }
  if (on && pastWall(p)) {
    float track = exp(-3.6*sq(abs(d)-0.94-(n3-0.5)*0.32));
    if (packed(p)) {
      bool glaze = shade(p); c *= mix(vec3(0.80,0.86,0.98),vec3(0.55,0.74,0.92),track * 0.54);
      if (glaze) { c=mix(c,vec3(0.035,0.072,0.12),0.42); r=0.13; } else r=mix(0.83,0.36,track*0.89);
    } else {
      c *= vec3(1.09,1.00,0.90)*(0.99-0.25*track+0.28*(chaff-0.5)); r=mix(0.9,0.6,track);
      fans(c,r,p,chaff,px);
    }
    return;
  }
  mountainPaint(c,r,d,e,world,N,n1,n2,n3,dist);
  if (on && p.y>690.0 && p.y<1735.0 && p.x<0.0) {
    float film=smoothstep(0.29,0.67,chaff); c*=0.81-0.20*film; r=mix(0.36,0.17,film);
    // The bend under the gallery gets its light through the open side.
    float roof = smoothstep(1552.0,1560.0,p.y) * (1.0-smoothstep(1624.0,1637.0,p.y));
    c *= 1.0 - roof*0.68; r += roof*0.18;
    if (p.y<1310.0) {
      float scatter=smoothstep(-1.47,-0.10,e+n3*0.32)*smoothstep(0.42,0.72,n1)*(1.0-smoothstep(0.04,0.20,px));
      vec2 q=p*7.0; float leaf=1.0-smoothstep(0.18,0.33,length((fract(q)-0.5)*vec2(1.0,1.8)));
      c=mix(c,mix(vec3(0.17,0.055,0.008),vec3(0.44,0.24,0.026),hash21(floor(q))),leaf*scatter);
    }
  }
  if (!on) {
    float scree=smoothstep(349.0,402.0,world.y+35.0*(chaff-0.5))*(1.0-smoothstep(545.0,590.0,world.y));
    c=mix(c,mix(vec3(0.068,0.057,0.055),vec3(0.45,0.41,0.38),n2)*(.79+0.53*n3),scree*0.77);
    // On the steep faces work in metres up the rock. A bed can be traced across whole gullies.
    float face = (1.0 - smoothstep(0.48,0.82,N.y)) * smoothstep(86.0,145.0,world.y);
    if (face > 0.01) {
      vec2 q = vec2(p.x*0.72-p.y*0.61, world.y+0.28*p.x+0.12*p.y);
      float fold = vnoise(q * vec2(0.019,0.033)), grit = vnoise(q * vec2(0.24,0.095));
      q += vec2(2.4,6.2) * (fold-0.5) + 0.86 * grit + 0.415 * n1;
      float rift = vnoise3(world * vec3(0.13,0.066,0.16) + 0.72*grit);
      float chip = fbm2(q * vec2(1.18,1.76) + rift*1.4);
      float seam = q.y * 0.42 + 0.16*chip + 0.83*rift, line = abs(fract(seam) - 0.5);
      float fault = vnoise(vec2(q.x * 0.11, floor(seam)));
      float shale = 0.18*fault + 0.27*fold + 0.19*chip + 0.36*rift;
      float crag = (1.0 - smoothstep(0.005,0.08+px*0.06,line)) * (1.0-smoothstep(0.25,1.35,px));
      vec3 rock = mix(vec3(0.047,0.054,0.061),vec3(0.27,0.245,0.208),smoothstep(0.28,0.73,shale));
      rock *= (0.29+0.36*n3+0.54*grit+0.46*chip) * (1.0-0.44*crag*grit);
      c = mix(c,rock,face*0.78); r = mix(r,0.67,face);
    }
  }
}
`;
const layers = pass.ground.layers.slice();
layers[2] = { name: 'gravel_loose', size: 2.2, bump: 1.03, tint: [.88, .83, .74] };
layers[4] = { name: 'forest_floor_leaves', size: 2.6, bump: .94 };
layers[5] = { ...layers[5]!, road: true }; // loose stones along the edge of the gravel
layers.push({ name: 'snow_packed', size: 2.5, bump: 1, road: true }, { name: 'ice', size: 2.4, bump: .94, road: true });

const sky = pass.airs.pass_dusk!;
export const nose: LaterLook = {
  ...pass, ground: { ...ground([.20, .22, .19], .75, layers, climb, { TARMAC: 1, SILT: 'vec3(0.007, 0.056, 0.077)' }), snow: -146 },
  herds: [{ who: [['cow', 5, 8]], off: [16, 31], room: 3.4, kind: 'open', want: .57, opens: [3170, 3332] }],
  extras: r => [new Spray(), ...pass.extras!(r)],
  airs: { nose_cloud: { ...sky, inversion: [301, 348, 19, .2], sky: 'col_clear', sunSide: -.78, skyGain: 1.08, sunGain: 3.1, sun: [1.13, 1.03, .92], sunElevation: .67,
    fog: { ...sky.fog, density: .00035, falloff: .005, haze: .00008, tint: [.88, .96, 1.08], banks: .08 }, grade: grade(1.35, 1.1, .01), lamps: 0, windows: 0 } },
};
