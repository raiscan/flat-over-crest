/** The straps of a rucksack: which way they run round a body, and how they, and the flaps of pockets, come to lie on what their owner is wearing. */
import type { Part } from '../glb.ts';
import { coat } from '../people/body.ts';
import { Panel, Piece, stitch, unit, type Cut } from '../people/cut.ts';

const { abs, max, min, hypot, PI } = Math;
type Vec = [number, number, number];
const norm = (v: Vec): Vec => { const l = hypot(...v); return [v[0]/l,v[1]/l,v[2]/l]; };

/** A strap is laid on from inside the chest outwards: from half the way to its side, and from this height upwards over the shoulder. */
export const inner = (x: number, y: number): Vec => [x*.5, min(y,.42), 0];
/** How far a corner stands off the cloth, in metres, travels in its wear. */
export const raised = (off: number) => unit(.5+off/.04), standing = (byte: number) => (byte/255-.5)*.04;

/** Webbing from the bag's lower corner round under the arm, then from its buckle the padded strap up the chest,
 * inside the armhole, and over the shoulder back into the bag. Each row: the angle from the front, the height, half the width. */
export function straps(k: Cut, near: boolean) {
  const way = near ? [[2.65,.158,.012],[2.17,.17,.012],[1.66,.183,.012],[1.17,.209,.012],[.87,.248,.013],[.79,.27,.024],[.67,.322,.025],[.585,.378,.026],
    [.565,.432,.027],[.63,.478,.028],[.8,.505,.028],[PI/2,.53,.027],[PI-.8,.505,.026],[PI-.5,.39,.02]] :
    [[2.65,.158,.013],[2.1,.172,.013],[1.5,.189,.013],[.87,.248,.017],[.64,.337,.026],[.565,.432,.027],[.76,.5,.028],[PI/2,.53,.028],[PI-.72,.495,.026],[PI-.5,.39,.02]];
  const line = way.map(([a,h]) => coat(a,h).p), far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i-1] + hypot(...line[i].map((q,j) => q-line[i-1][j])));
  for (const s of [-1,1]) k.sew(Piece.Harness, Panel.Webbing, near ? [-1,-.78,.78,1] : [-1,1], way.map((_,i) => i), (u,i) => {
    const p = line[i], from = inner(p[0],p[1]), to = line[min(i+1,line.length-1)], last = line[max(i-1,0)], wide = way[i][2];
    const o = norm([p[0]-from[0],p[1]-from[1],p[2]-from[2]]), r = norm([to[0]-last[0],to[1]-last[1],to[2]-last[2]]);
    const across = [o[1]*r[2]-o[2]*r[1],o[2]*r[0]-o[0]*r[2],o[0]*r[1]-o[1]*r[0]];
    // The two edges go into the cloth, so that no fold lets daylight in under them.
    const rim = near && abs(u) === 1, off = rim ? -.005 : !near ? .007 : wide < .02 ? .004 : .009;
    const [x,y,z] = p.map((q,j) => q + across[j]*wide*u + o[j]*off);
    return stitch([x*s,y,z], wide*u, .289+far[i]-far[near ? 5 : 3], 0, 0, 0, rim ? .6 : .88, raised(off));
  }, s>0, false);
}

const ROW = 13;
/** The cloth on somebody's trunk as far as the caps of the sleeves: a corner, two edges, how much each corner goes along with a thigh, and with which. */
export function trunk({ position: p, color, index }: Part, loose: (tile: number) => boolean) {
  const out: number[] = [], c = color!, thigh = (i: number) => (c[4*i+1]&15) > 5;
  for (let k = 0; k < index.length; k += 3) {
    const t = [index[k],index[k+1],index[k+2]];
    if (t.some(i => loose(c[4*i+3]) || c[4*i+1] > 15 || !thigh(i) && c[4*i+2] > 63)) continue;
    const [a,b,d] = t.map(i => 3*i);
    out.push(p[a],p[a+1],p[a+2], p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2], p[d]-p[a],p[d+1]-p[a+1],p[d+2]-p[a+2],
      ...t.map(i => thigh(i) ? c[4*i+2] : 0), max(...t.map(i => thigh(i) ? c[4*i+1] : 0)));
  }
  return Float32Array.from(out);
}

/** Put every corner on the last cloth on its way out of the chest, and let it move with that. A strap runs over a turned-down
 * collar too, but not up one that stands. And it is stiff: where a fold or a flap stands up between two corners, both go over it. */
export function lay({ position: p, color, index }: Part, corners: number[], from: Float32Array, off: Float32Array, cloth: Float32Array, collar: Float32Array, stiff: boolean) {
  let share = 0, joint = 0;
  const reach = (on: Float32Array, x: number, y: number, z: number, [dx,dy,dz]: Vec) => {
    let far = 0;
    for (let k = 0; k < on.length; k += ROW) {
      const ux = on[k+3], uy = on[k+4], uz = on[k+5], vx = on[k+6], vy = on[k+7], vz = on[k+8];
      const hx = dy*vz-dz*vy, hy = dz*vx-dx*vz, hz = dx*vy-dy*vx, det = ux*hx+uy*hy+uz*hz;
      const X = x-on[k], Y = y-on[k+1], Z = z-on[k+2], a = (X*hx+Y*hy+Z*hz)/det;
      if (!(a >= 0 && a <= 1)) continue;
      const qx = Y*uz-Z*uy, qy = Z*ux-X*uz, qz = X*uy-Y*ux, b = (dx*qx+dy*qy+dz*qz)/det, t = (vx*qx+vy*qy+vz*qz)/det;
      if (b < 0 || a+b > 1 || t <= far) continue;
      far = t; share = on[k+9]*(1-a-b)+on[k+10]*a+on[k+11]*b; joint = on[k+12];
    }
    return far;
  };
  /** which way is out between two corners, how far it is to the last cloth there, and how far they have got */
  const out = (i: number, j: number) => {
    const [x,y,z] = [0,1,2].map(e => (from[3*i+e]+from[3*j+e])/2), to: Vec = [(p[3*i]+p[3*j])/2-x,(p[3*i+1]+p[3*j+1])/2-y,(p[3*i+2]+p[3*j+2])/2-z];
    const way = norm(to), over = reach(collar,x,y,z,way), under = reach(cloth,x,y,z,way);
    return { way, short: under && max(under,min(over,under+.02)) - hypot(...to) };
  };
  const push = (i: number, [x,y,z]: Vec, by: number) => { p[3*i] += x*by; p[3*i+1] += y*by; p[3*i+2] += z*by; };
  const ways: Vec[] = [];
  for (const i of corners) {
    const { way, short } = out(i,i); ways[i] = way;
    if (!short) continue;
    push(i,way,short+off[i]); color![4*i+1] = share ? joint : 0; color![4*i+2] = Math.round(share);
  }
  if (stiff) for (let pass = 0; pass < 2; pass++) for (let k = 0; k < index.length; k++) {
    const i = index[k], j = index[k%3 < 2 ? k+1 : k-2];
    if (i > j || !(off[i] > 0 && off[j] > 0)) continue;
    const { short } = out(i,j), by = short + min(off[i],off[j]);
    if (short && by > 0) { push(i,ways[i],by); push(j,ways[j],by); }
  }
}
