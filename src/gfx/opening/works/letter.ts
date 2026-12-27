/** The club's boot badge. All the outlines use the same 100 divisions from foot to cap.
 * A second outline is a hole. Keep the saw kerf on the outside of the ink. */
import { brass, type Bench } from './bench.ts';
type Point = [number, number];
const cuts: Record<string, number[][]> = {
  G: [[66,70,46,70,46,78,42,82,24,82,19,77,19,23,24,18,42,18,47,23,47,39,34,39,34,55,66,55,66,13,53,0,13,0,0,13,0,87,13,100,53,100,66,87]],
  A: [[0,0,21,100,48,100,69,0,49,0,46,20,23,20,20,0],[26,37,43,37,35,82,34,82]],
  M: [[0,0,0,100,21,100,39,48,57,100,78,100,78,0,60,0,60,64,45,21,33,21,18,64,18,0]],
  E: [[0,0,0,100,60,100,60,83,20,83,20,60,52,60,52,43,20,43,20,17,60,17,60,0]],
  O: [[0,13,0,87,13,100,53,100,66,87,66,13,53,0,13,0],[19,23,24,18,42,18,47,23,47,77,42,82,24,82,19,77]],
  F: [[0,0,0,100,59,100,59,83,20,83,20,58,51,58,51,41,20,41,20,0]],
  T: [[0,83,0,100,66,100,66,83,43,83,43,0,23,0,23,83]],
  H: [[0,0,0,100,20,100,20,60,46,60,46,100,66,100,66,0,46,0,46,43,20,43,20,0]],
  R: [[0,0,0,100,53,100,66,87,66,53,53,40,69,0,48,0,33,39,20,39,20,0],[20,56,42,56,47,61,47,78,42,83,20,83]],
  L: [[0,0,0,100,20,100,20,17,57,17,57,0]],
  S: [[0,13,0,31,19,31,19,22,24,17,42,17,47,22,47,37,9,52,0,63,0,87,13,100,53,100,66,87,66,71,47,71,47,78,42,83,24,83,19,78,19,66,57,51,66,40,66,13,53,0,13,0]],
  C: [[66,65,47,65,47,77,42,82,24,82,19,77,19,23,24,18,42,18,47,23,47,35,66,35,66,13,53,0,13,0,0,13,0,87,13,100,53,100,66,87]],
  N: [[0,0,0,100,20,100,48,39,48,100,66,100,66,0,46,0,18,61,18,0]],
  D: [[0,0,0,100,48,100,66,82,66,18,48,0],[20,17,40,17,47,24,47,76,40,83,20,83]],
  I: [[0,0,0,100,20,100,20,0]],
  Y: [[0,100,21,100,35,60,49,100,70,100,45,39,45,0,25,0,25,39]],
};

export const width = (ch: string) => ch === ' ' ? 37 : Math.max(...cuts[ch][0].filter((_, i) => !(i%2)));

// Both faces are sawn across at the corners. Pairing the crossings also leaves the centres of A, O and R open.
function fill(k: Bench, paths: Point[][], z: number, colour: number) {
  const levels = Array.from(new Set(paths.flat().map(p => p[1]))).sort((a,b) => a-b);
  for (let i = 1; i < levels.length; i++) {
    const low = levels[i-1], high = levels[i], middle = (low+high)/2, edges: Point[] = [];
    for (const path of paths) for (let j=0; j<path.length; j++) {
      const [x,y] = path[j], [u,v] = path[(j+1)%path.length];
      if ((y > middle) === (v > middle)) continue;
      const slope = (u-x)/(v-y);
      edges.push([x+(low-y)*slope, x+(high-y)*slope]);
    }
    edges.sort((a,b) => a[0]+a[1]-b[0]-b[1]);
    for (let j=0; j<edges.length; j+=2) {
      const [a,b] = edges[j], [c,d] = edges[j+1];
      const p = k.vertex(a,low,z,colour);
      k.vertex(c,low,z,colour); k.vertex(d,high,z,colour); k.vertex(b,high,z,colour);
      k.face(p,p+1,p+2,p+3);
    }
  }
}

function normal([x,y]: Point, [u,v]: Point): Point {
  const l = Math.hypot(u-x,v-y);
  return [(y-v)/l,(u-x)/l];
}
export function letter(k: Bench, ch: string, x: number, y: number, z: number, unit: number, engraved = false) {
  const paths = cuts[ch].map(outline => {
    const path: Point[] = [];
    for (let i = 0; i < outline.length; i+=2) path.push([x+unit*outline[i], y+unit*outline[i+1]]);
    return path;
  });
  if (engraved) {
    fill(k,paths,z,0x251709);
    return;
  }
  const back = brass(0x9a5928), edge = brass(0xffeb9e);
  for (const path of paths) {
    const count = path.length;
    for (let i=0; i<count; i++) {
      const p = path[i], [a,b] = normal(path[(i+count-1)%count],p), [c,d] = normal(p,path[(i+1)%count]);
      const m = 2.45*unit/Math.max(.4,1+a*c+b*d), u = p[0]+(a+c)*m, v = p[1]+(b+d)*m;
      const j = k.vertex(u,v,z,back), next = j+(i+1<count ? 3 : 3-3*count);
      k.vertex(u,v,z+.047,edge); k.vertex(p[0],p[1],z+.059,edge);
      k.face(j,j+1,next+1,next); k.face(j+1,j+2,next+2,next+1);
    }
  }
  fill(k,paths,z+.059,brass(0xffc867));
  fill(k,paths,z,back);
}
