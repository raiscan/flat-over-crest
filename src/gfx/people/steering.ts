import { Cut, Panel, Piece, grip, hill, samples, stitch, unit } from './cut.ts';
import type { Vec3 as V } from '../../contracts.ts';

const { sin, cos, hypot, PI } = Math;
const cross = (a: V, b: V): V => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const normal = ([x,y,z]: V): V => { const d = hypot(x,y,z); return [x/d,y/d,z/d]; };

/** A steering wheel fits across a hand at an angle. In the frame of the grip, in millimetres,
 * X runs down the rim, Y comes towards the driver and Z goes in towards the hub.
 * The small change of reach from one wheel to the next runs out at the knuckles. */
export function driving(k: Cut) {
  for (const s of [-1, 1]) {
    const bone = s < 0 ? 12 : 13;
    function point(x: number, y: number, z: number, u: number, v: number, shade: number, wear: number, flex = 0, along = v) {
      const t = unit((along-22) / 116);
      return stitch([s * (.19 + .001*x), grip + .001*y, .001*z], .001*u, .001*v, bone, bone, t*t*(3-2*t), shade, wear, .44, flex);
    }
    // Distance along the back of the hand, centre, half-width and depth, sweep of the thumb side.
    const palm = [
      [-11, 0, 0, -31, 1, .7, .04], [-6, 0, 6, -33, 33, 5, .04], [0, 0, 11, -34, 40, 9, .06], [10, 2, 18, -34, 43, 13, .08],
      [22, 5, 27, -32, 45, 15, .13], [36, 10, 37, -28, 43, 17, .23], [49, 18, 46, -24, 41, 19, .33],
      [61, 29, 56, -22, 38, 20, .45], [73, 39, 65, -19, 36, 21, .56], [84, 51, 77, -16, 32, 22, .67],
      [93, 61, 86, -15, 32, 23, .73], [103, 70, 94, -14, 33, 25, .78], [113, 81, 100, -14, 35, 26, .83],
      [127, 94, 108, -13, 36, 28, .86], [139, 104, 114, -12, 36, 29, .89], [161, 121, 127, -9, 32, 28, .9],
    ];
    const around = samples(k.pick(24, 12, 7), -PI, PI);
    const sew = (panel: Panel, rows: number[][]) => k.sew(Piece.Wheel, panel, around, rows.map((_, j) => j), (a, i) => {
      const [v, x, y, z, w, h, r] = rows[i], f = sin(a), back = cos(a), band = panel === Panel.Wristband;
      // Creases across the wrist and the tendons fanning out towards the knuckles.
      const grab = hill((v - 27) / 31), dart = hill((v - 74 + 3 * f) / 3);
      const welt = band ? 0 : Math.max(0, back) * grab * cos(PI * (f * 4 - .017 * v)) - dart * .77;
      const gusset = band ? 0 : hill((v-56)/22) * Math.max(0,-f)**3;
      const edge = f * w, dark = .984 - .19 * hill((v-88)/5) - .23 * hill((v-124)/5) + .068 * welt;
      return point(x + edge*cos(r), y - edge*sin(r) - 7*gusset, z - back*h - 1.7*welt + 9*gusset, 36*a, v, dark, .31 + .41 * hill((v - 9)/21) * back*back);
    }, s > 0);
    sew(Panel.Driving, palm.filter((_, j) => !k.level || (k.level === 1 ? j % 2 === 1 || !j : [0,3,7,11,15].includes(j))));
    if (k.level === 2) continue;
    const strap = [[87,57,83,-16,30,23,.7], [89,59,85,-16,35,27,.72], [93,62,87,-15,37,28,.73],
      [107,75,96,-14,38,30,.8], [111,79,99,-14,37,29,.82], [113,81,100,-14,33,25,.83]];
    sew(Panel.Wristband, k.level ? strap.slice(2,4) : strap);

    // Sweep a round section along each finger. Its narrow end doubles back against the inside of the rim.
    const ring = samples(k.pick(12, 7, 4), -PI, PI);
    function digit(path: number[][], side: V) {
      const rows = path.filter((_, j) => !k.level || j % 2 === 0 || j === path.length-1);
      let distance = 0;
      const bends = rows.map(([x,y,z,r], j) => {
        const a = rows[Math.max(0,j-1)], b = rows[Math.min(rows.length-1,j+1)];
        const t = normal([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), u = normal(cross(t,side)), v = cross(t,u);
        distance += hypot(a[0] - x, a[1] - y, a[2] - z);
        return { x, y, z, r, u, v, d: distance };
      });
      k.sew(Piece.Wheel, side[2] ? Panel.Thumb : Panel.Finger, ring, bends.map((_, i) => i), (a,i) => {
        const {x,y,z,r,u,v,d} = bends[i], dx = r*cos(a), dy = r*sin(a);
        const shade = .946 + .059 * cos(2*a) - .19 * hill((d-66)/5) - .118 * hill((d-104)/5);
        // Bend the roots with the back of the hand. The grain still runs along each finger.
        const along = .6*x + .8*y - 9;
        return point(x + dx*u[0] + dy*v[0], y + dx*u[1] + dy*v[1], z + dx*u[2] + dy*v[2], a*11, -d, shade, .39 + .19 * cos(d * .146), side[2] ? 0 : unit((z+7)/21), along);
      }, s < 0);
    }
    for (let i = 0; i < 4; i++) {
      const offset = (i - 1.5)*20.3, w = [10.5,10.9,10.3,9.35][i];
      const path = [[32,39,1.17],[17,40.4,1.1],[0,40,1.0],[-21,39,.98],[-39,38.2,1.08],[-62,35.6,1.02],
        [-79,33.1,.94],[-101,30.1,1.02],[-119,28.5,1],[-141,27.2,.95],[-161,26,.9],[-174,25.5,.82],[-184,25.5,.54],[-191,25.6,.08]];
      const joints = path.map(([deg,d,r], j) => {
        const t = (deg + [2,0,3,9][i] + (i === 3 ? Math.max(0, j-8)*2 : 0)) * PI/180;
        const x = offset * (1-.007*j), curve = x/162, radius = 162 + d*cos(t);
        return [radius*sin(curve), d*sin(t), 162-radius*cos(curve), r*w];
      });
      // Let the top of the finger run on into the back of the hand. The four roots
      // disappear inside the same curved palm, well behind the line of the knuckles.
      digit([[40 + offset*.37,66 - offset*.21,-18,.65],
        [27 + offset*.6,54 - offset*.2,-24 + Math.abs(offset)*.1,11.2],
        [11 + offset*.88,39 - offset*.15,-30 + Math.abs(offset)*.11,12.3], ...joints], [1,0,0]);
    }
    digit([[61,85,-14,.4],[46,76,-16,13],[31,66,-16,16.3],[19,56,-14,17.1],[7,46,-8,16.6],[-3,39,-1,14.8],
      [-15,36,6,13.2],[-26,32,12,12.8],[-38,29,16,11.7],[-50,27,21,10.9],[-60,26,27,10.6],
      [-66,25,30,8.1],[-70,25,32,4.6],[-71,25,33,.9]], [0,0,1]);
  }
}
