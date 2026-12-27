/** The sheep on the counterweight. The cord and the casting are sampled separately
 * but refer to the very same point on her lower lip. All pivots here are in model metres. */
import type { Vec3 } from '../../contracts.ts';
import { catchAt, ease, Pose } from './motion.ts';
import { CORD } from './score.ts';

const { sin, cos, PI } = Math;
const yaw = 2.035, size = .505;
export const lip: Vec3 = [-.015,.667,-.754];
export const perch: Vec3 = [CORD[0]-size*lip[2]*sin(yaw)-size*lip[0]*cos(yaw),CORD[1]-size*lip[1],CORD[2]-size*lip[2]*cos(yaw)+size*lip[0]*sin(yaw)];
export const rise = (t: number) => 1.35*(catchAt(t,89.93,91.25,.009)-1);
export const bite = (t: number) => ease(t,92.96,93.24);
export const pull = (t: number) => ease(t,94.13,94.5)-.38*ease(t,94.52,94.85);
export function acting(t: number, p: Pose[], last: boolean) {
  const stare = last ? ease(t,91.29,91.84)-ease(t,92.44,93.12) : 0;
  const baa = last ? ease(t,91.41,91.56)-ease(t,91.7,91.87) : 0;
  const nibble = (t-93.25)*PI*3.55;
  const chew = (1-cos(nibble))*.5*(1-.92*stare)*(1-(last?ease(t,94.01,94.23):0));
  const lift = last ? .155*stare + .072*(1-bite(t)) - .46*pull(t) : 0;
  const pitch = lift+.024*chew;
  p[1].clear().turn('x',pitch*.38,0,.64,-.35).turn('y',stare*.24,0,.64,-.35).follow(p[0]);
  p[2].clear().turn('x',pitch*.32,0,.78,-.46).turn('y',stare*.28,0,.78,-.46).follow(p[1]);
  p[3].clear().turn('x',pitch*.3,0,.857,-.526).turn('y',stare*.29,0,.857,-.526)
    .turn('z',.052*stare+.022*sin(nibble),0,.857,-.526).follow(p[2]);
  p[4].clear().turn('x',-.14*chew-.23*baa,0,.764,-.63).shift(.011*sin(nibble),0,0).follow(p[3]);
  const ear = last ? Math.max(0,1-Math.abs(t-92.29)*8) : 0;
  p[5].clear().turn('z',-.48*ear,-.046,.866,-.533).follow(p[3]);
  p[6].clear().follow(p[3]);
}

export function finale(t: number, p: Pose[]) {
  p[0].clear().scale(size).turn('y',yaw).shift(perch[0],perch[1]+rise(t),perch[2]);
  acting(t,p,true);
}
export function endOfCord() {
  const p = Array.from({length:7}, () => new Pose()), v: Vec3 = [0,0,0];
  return (t: number) => {
    const grip = bite(t);
    if (grip) { finale(t,p); p[4].point(lip[0],lip[1],lip[2],v); }
    const a = .073*sin(t*3.04+.3)*Math.exp(-Math.max(0,t-1.5)*.51) + .008*sin(t*3.1);
    const drop = .068*(ease(t,1.15,1.5)-ease(t,1.5,1.86));
    v[0] = (CORD[0]+3.1*sin(a))*(1-grip)+v[0]*grip;
    v[1] = (CORD[1]+3.1*(1-cos(a))-drop)*(1-grip)+v[1]*grip;
    v[2] = CORD[2]*(1-grip)+v[2]*grip;
    return v;
  };
}
