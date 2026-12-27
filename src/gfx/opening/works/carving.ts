/** Cross-sections of a turning, listed from the sole up. Use unequal radii for the carved bits. */
import { tau, type Bench } from './bench.ts';

export function turned(k: Bench, x: number, y: number, z: number, paint: number, rings: [number, number, number?, number?][], n = k.small ? 10 : 22) {
  let last = -1;
  for (const [h,r,d=r,dz=0] of rings) {
    let row = 0;
    for (let i=0; i<n; i++) {
      const a = i*tau/n;
      row = k.vertex(x+r*Math.cos(a),y+h,z+dz+d*Math.sin(a),paint)-i;
    }
    for (let i=0; i<n; i++) {
      const j = (i+1)%n;
      if (last >= 0) k.face(last+i,row+i,row+j,last+j);
      else if (i>0 && j) k.face(row,row+i,row+j);
    }
    last = row;
  }
  for (let i=1; i<n-1; i++) k.face(last,last+i+1,last+i);
}

// The signwriter uses the same square-ended brush on the paddle and the road boards.
// Each pair of figures is a point on a four by six grid, read from the foot of the letter.
const letters: Record<string,string> = {
  A:'002640 1232', C:'461605011040', E:'46060040 0333', G:'4516050110404222',
  I:'062646 2026 0040', M:'0006234640', N:'00064046', O:'011030414536160501',
  P:'00063645443303', R:'00063645443303 2340', S:'46160504133342413000',
  T:'0646 2620', W:'0600224046', Y:'062346 2320',
};

export function signwrite(k: Bench, word: string, x: number, y: number, z: number, width: number, height: number, paint: number) {
  const unit = width/(word.length*6.8-2.8), stroke = Math.min(unit*1.28,height*.21);
  for (let i=0; i<word.length; i++) for (const run of (letters[word[i]] ?? '').split(' ')) {
    const left = x-width/2+i*unit*6.8;
    for (let j=2; j<run.length; j+=2) {
      const a = +run[j-2]*unit, b = +run[j-1]*height/6, u = +run[j]*unit, v = +run[j+1]*height/6;
      k.at(left+(a+u)/2,y+(b+v-height)/2,z,'z',Math.atan2(v-b,u-a), () =>
        k.box(0,-stroke/2,0,Math.hypot(u-a,v-b)+stroke*.75,stroke,.006,paint));
    }
  }
}
