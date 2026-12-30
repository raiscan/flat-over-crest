/**
 * What a hand can do. All spectators share one right hand, and a left one is its mirror image; here its fingers are bent.
 * Axes from the wrist, in metres: x to the thumb's side, y towards the fingers, z out of the palm.
 * The numbers come from a search that closed every finger until its skin lay on the thing.
 */
export type V3 = readonly [number, number, number];

export enum Grip { Rest, Loose, Flat, Wave, Fist, Point, Pole, Can, Cup, Phone, Side, Shutter, Cradle, Pinch, Hold, Clasp,
  /** in a pocket: nothing left of it but the wrist */ Pocket }
export const GRIPS = 17;

/** The palm, then three joints for the thumb and for each finger, from the hand outwards. */
export const JOINTS: V3[] = [[0, 0, 0],
  [.0266, .0412, .0034], [.0477, .0528, .0271], [.0695, .0799, .0471],
  [.0283, .1124, .0055], [.0321, .1392, .0140], [.0343, .1616, .0264],
  [0, .1118, 0], [-.0052, .1463, .0134], [-.0074, .1727, .0268],
  [-.0211, .1051, -.0004], [-.0312, .1343, .0105], [-.0371, .1582, .0218],
  [-.0414, .0947, .0055], [-.0507, .1139, .0143], [-.0564, .1275, .0230]];
/** Where thumb and fingers end. */
export const TIPS: V3[] = [[.0762, .1040, .0639], [.0366, .1847, .0434], [-.0104, .1968, .0430], [-.0451, .1814, .0372], [-.0640, .1441, .0346]];

/**
 * One grip to a row, in degrees. Four fingers: the bend of their three joints, and how far they lean to the thumb's side.
 * The thumb: where its first bone points, how far that is rolled, and the bend of the other two joints.
 */
const BENDS: readonly (readonly number[])[] = [
  [14,18,10,3, 18,24,14,0, 22,28,16,-3, 26,28,16,-8, .55,.72,.42,0,14,12],                                             // rest
  [28,36,20,2, 33,42,24,0, 37,46,26,-3, 40,46,26,-7, .46,.68,.57,8,20,20],                                             // loose
  [2,3,2,3, 2,3,2,0, 2,3,2,-3, 3,3,2,-7, .6,.7,.3,0,8,6],                                                              // flat
  [0,7,4,11, 0,7,4,1, 0,8,4,-9, 2,9,4,-21, .8,.5,.3,0,4,2],                                                            // wave
  [72.7,104.5,59.8,10.4, 78.9,93.2,59.4,0, 85.5,89.4,54.5,-.5, 84.7,89.6,54.5,-5.7, .177,.696,.696,28.5,38.7,49.7],    // fist
  [3,5.8,3.3,1, 77.2,93.3,59.2,0, 84.7,89.4,54.6,-.4, 84.5,89.9,53.9,-5.7, .174,.714,.678,27.9,34.2,48],               // point
  [45.6,73.6,32.3,.3, 69.7,68.8,56.2,1.6, 63.3,70.9,44.8,-2, 55.6,58.9,37.8,-5, .15,.626,.765,24,34.2,32],             // pole
  [46,45.6,30.1,2, 58.3,48.1,29.1,.4, 48,52,32.5,-2, 38.7,46.4,29.2,-5, .697,.395,.599,22.1,24.7,34.5],                // can
  [37.6,29.4,27.9,1.7, 46.5,44.1,26.3,0, 42.8,46.9,27,-2, 32.5,52.2,27.5,-4.9, .646,.217,.732,44,15.3,25.5],           // cup
  [10.3,13,3.3,6.4, 11.2,42.3,30.9,-1.7, 26.1,51.5,33.6,-1.8, 29.7,57.1,36.2,-4.8, .586,.655,.478,9.8,9.8,20],         // phone
  [82.5,22.5,7,1.9, 84.9,20.1,6.1,0, 72.9,29.5,10.9,-2, 62.8,33.9,17,-5, .388,.475,.79,9.6,8.3,8.2],                   // side
  [65.8,50,31.8,8.3, 68.1,42,23.8,0, 61.6,34.3,22.8,-2.1, 34.6,43,27.1,-4.9, .333,.386,.86,12,19.3,19.2],              // shutter
  [5,38.3,20.6,1.8, 40.1,39.8,20.7,.5, 46,45.4,23.8,-1.7, 28,35.2,20.3,-5, .777,.298,.555,8.4,5.6,14.1],               // cradle
  [42.2,34.2,19.5,-.1, 59,56.4,33.9,0, 66.5,64.4,37.2,-2, 69.1,65.9,37.6,-5, .399,.607,.688,19.1,15.7,10.8],           // pinch
  [17.6,21.6,12.1,2, 22,27.1,7.3,.2, 20.8,19.3,10.8,-2, 13.4,16.4,9.8,-5, .842,.533,.085,-.5,-1.2,5.6],                // hold
  [17.3,40.6,16.9,2, 21.1,50.1,19.6,0, 21.3,33,15.7,-2, 13.3,22,12.4,-5, .844,.342,.413,2.9,-2.7,12.4],                // clasp
];

const { sin, cos, hypot, atan2 } = Math, rad = Math.PI / 180;
const unit = (v: V3): V3 => { const l = hypot(...v) || 1; return [v[0]/l, v[1]/l, v[2]/l]; };
const sub = (a: V3, b: V3): V3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a: V3, b: V3) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a: V3, b: V3): V3 => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
/** what is left of a beside the direction d */
const beside = (a: V3, d: V3): V3 => { const k = dot(a,d); return unit([a[0]-k*d[0], a[1]-k*d[1], a[2]-k*d[2]]); };
const spin = (v: V3, about: V3, angle: number): V3 => {
  const c = cos(angle), s = sin(angle), k = dot(about,v)*(1-c), x = cross(about,v);
  return [v[0]*c + x[0]*s + about[0]*k, v[1]*c + x[1]*s + about[1]*k, v[2]*c + x[2]*s + about[2]*k];
};

/** Three rows of a matrix with its shift for each of the sixteen joints. */
export function bend(row: readonly number[], out = new Float64Array(16*12)) {
  out.fill(0); out[0] = out[5] = out[10] = 1; // the palm stays
  for (let f = 0; f < 5; f++) {
    const first = 1 + f*3, end = (k: number) => k < 2 ? JOINTS[first+k+1] : TIPS[f];
    const bones = [0,1,2].map(k => unit(sub(end(k),JOINTS[first+k])));
    // The hinge all three joints of a finger turn on. The thumb has its own.
    const x = TIPS[f][0]-JOINTS[first][0], y = TIPS[f][1]-JOINTS[first][1];
    const rest = f ? unit([y,-x,0]) : unit(cross(bones[1],bones[2]));
    let to: V3[], hinge: V3;
    if (f) {
      const [a,b,c,lean] = row.slice(f*4-4), l = lean*rad;
      hinge = [cos(l),-sin(l),0];
      to = [a,a+b,a+b+c].map(d => [sin(l)*cos(d*rad), cos(l)*cos(d*rad), sin(d*rad)]);
    } else {
      const [i,j,k,roll,b,c] = row.slice(16), d = unit([i,j,k]), axis = cross(bones[0],d), s = hypot(...axis);
      const carried = s > 1e-6 ? spin(beside(rest,bones[0]),unit(axis),atan2(s,dot(bones[0],d))) : rest;
      hinge = beside(spin(carried,d,roll*rad),d);
      to = [d,spin(d,hinge,b*rad),spin(d,hinge,(b+c)*rad)];
    }
    let at = JOINTS[first];
    for (let k = 0; k < 3; k++) {
      const j = first+k, a = bones[k], n = beside(rest,a), c = cross(a,n), p = to[k], m = beside(hinge,p), q = cross(p,m), o = j*12, from = JOINTS[j];
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 3; i++) out[o+r*4+i] = p[r]*a[i] + m[r]*n[i] + q[r]*c[i];
        out[o+r*4+3] = at[r] - out[o+r*4]*from[0] - out[o+r*4+1]*from[1] - out[o+r*4+2]*from[2];
      }
      const next = end(k), go = (r: number) => out[o+r*4]*next[0] + out[o+r*4+1]*next[1] + out[o+r*4+2]*next[2] + out[o+r*4+3];
      at = [go(0),go(1),go(2)];
    }
  }
  return out;
}
export const bent = BENDS.map(row => bend(row));
/** In every grip: the middle of the palm, then the ends of thumb, first, middle and little finger. */
export const ENDS = bent.map(m => [[0, .085, .015], ...[0, 1, 2, 4].map(f => [0, 1, 2].map(r => { const o = (3 + 3*f)*12 + 4*r, t = TIPS[f]; return m[o]*t[0] + m[o+1]*t[1] + m[o+2]*t[2] + m[o+3]; }))]);

/** Where a thing sits in the hand that holds it: its middle and two of its directions. */
export interface Seat { o: V3; a: V3; b: V3 }
/** A point beside its middle: so far along a, b and across both. */
export const along = ({ o, a, b }: Seat, x: number, y: number, z: number): V3 => { const c = cross(a,b); return [0,1,2].map(i => o[i] + a[i]*x + b[i]*y + c[i]*z) as unknown as V3; };
/** Something round lies across the palm: how far up the hand, how far off the palm (millimetres), its slope in the hand and out of it (degrees). a runs to the thumb's side, b as far along the fingers as it can. */
function round([up,off,lean,out]: number[]): Seat {
  const a: V3 = [cos(lean*rad)*cos(out*rad), sin(lean*rad)*cos(out*rad), sin(out*rad)];
  return { o: [0,up/1e3,off/1e3], a, b: beside([0,1,0],a) };
}
/** Something flat: its middle in millimetres, turned about z, y and x. a and b are its own x and y. */
function square([x,y,z,i,j,k]: number[]): Seat {
  const turn = (v: V3) => spin(spin(spin(v,[0,0,1],k*rad),[0,1,0],j*rad),[1,0,0],i*rad);
  return { o: [x/1e3,y/1e3,z/1e3], a: turn([1,0,0]), b: turn([0,1,0]) };
}
export const SEATS: Partial<Record<Grip, Seat>> = {
  [Grip.Pole]: round([94.6, 32.2, 12.4, 5]),
  [Grip.Can]: round([83.5, 48.3, 13.3, 1.3]),
  [Grip.Cup]: round([85, 58.2, 17.8, 2]),
  [Grip.Cradle]: round([67.1, 68.4, 44.3, -5.2]),
  [Grip.Hold]: round([88, 137.8, 0, -.1]),
  [Grip.Clasp]: round([102.3, 44.4, 0, 0]),
  [Grip.Phone]: square([3.8, 97.6, 35.9, 2.9, 3.1, -38.1]),
  [Grip.Side]: square([-2.1, 86.2, 102.2, 6, -2.5, 1]),
  [Grip.Shutter]: square([-22.6, 69.9, 101.5, -2.4, .2, -3.6]),
  [Grip.Pinch]: { o: [.0309, .1178, .0685], a: [1, 0, 0], b: [0, 1, 0] },
};
