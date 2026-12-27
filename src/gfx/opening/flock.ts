import type { Vec3 } from '../../contracts.ts';
import { fetchImage, shut, together } from '../../shared/files.ts';
import { bring } from '../folded.ts';
import type { Device } from '../gl.ts';
import { stand } from './stands.ts';
import { loadGLB, mergeParts, uploadPart } from '../glb.ts';
import { acting, finale } from './actor.ts';
import { image, type Casting, type Sample } from './diecast.ts';
import type { Seat } from './drive.ts';
import { ease, type Pose } from './motion.ts';
import { cue } from './score.ts';
import type { Land } from './work.ts';

/** Keep the game's weights on the neck, head and ears. The lower lip is a separate
 * hinge for this close-up. Elsewhere these are painted figures, pinned at the feet. */
export async function animal(g: Device, name: string, small: boolean, radius = 0, stop?: AbortSignal): Promise<Casting> {
  const base = 'animals/'+name;
  const [nodes,b,bumps] = await together([
    loadGLB(base+'.glb'),fetchImage(base+'_col.webp'),bring([base+'_nrm.jpg']),
  ],shut);
  if (stop?.aborted) { b.close(); bumps.close(); throw stop.reason; }
  const p = nodes.find(n => n.name.endsWith(small?'/1':'/0'))!.parts[0];
  const baseplate = radius ? stand(radius,small) : undefined;
  const colour = p.color!, extra = new Uint8Array(colour.length+(baseplate?.extra.length ?? 0));
  if (baseplate) extra.set(baseplate.extra,colour.length);
  const joint = (j:number) => name === 'sheep' && j <= 20 && (j <= 6 || j >= 9) ? j : 0;
  for (let i = 0; i < colour.length; i+=4) {
    const y = p.position[i*.75+1], z = p.position[i*.75+2];
    const a = joint(colour[i]), b = joint(colour[i+1]);
    extra[i] = a; extra[i+1] = 3; extra[i+2] = b; extra[i+3] = a === b ? 0 : colour[i+2];
    if (a === 3 && z < -.625 && y < .782) {
      extra[i+2] = 4; extra[i+3] = 255*ease(z,-.625,-.708)*ease(y,.706+.6*(z+.75),.67+.6*(z+.75));
    }
  }
  const inside = bumps.make(g,{ levels:0,filter:'mip',aniso:4 })[0]; bumps.close();
  return { solid:uploadPart(g,baseplate?mergeParts([p,baseplate.part]):p,extra), paint:image(g,b), inside, pivots:Array.from({length:name === 'sheep'?21:1},(): Vec3=>[0,0,0]) };
}
export const last: Sample = (t,_prev,p) => {
  if (t < 89.93) return false;
  finale(t,p);
  feet(p);
  return true;
};

// Three little links on each leg, using the game's shoulder and knee pivots.
// During contact, pay out the same .49 units of tread per second as the wheel.
const phase = [0,.5,.75,.25], duty = .59, stride = .81;
export function feet(p: Pose[], distance?: number) {
  for (let j=0; j<4; j++) {
    const i = 9+3*j;
    if (distance === undefined) {
      for (let d=0; d<3; d++) p[i+d].clear().follow(p[0]);
      continue;
    }
    const f = (distance/stride+phase[j])%1, u = Math.max(0,(f-duty)/(1-duty));
    const lift = Math.sin(Math.PI*u), step = f<duty ? f/duty : 1-u*u*(3-2*u);
    const h = j<2?.5775:.583, z = j<2?-.2735:.3027, pitch = Math.asin((.5-step)*duty*stride/h);
    p[i].clear().turn('x',pitch,0,h,z).shift(0,h*(Math.cos(pitch)-1),0).follow(p[0]);
    p[i+1].clear().turn('x',-.33*lift,0,j<2?.418:.407,j<2?-.2185:.2285).follow(p[i]);
    p[i+2].clear().turn('x',.79*lift,0,j<2?.234:.248,j<2?-.234:.341).follow(p[i+1]);
  }
}

export type Spot = [Land,string,Vec3,number,number?,number?];
export const flock: Spot[] = [
  ['village','goods wagon',[2.32,.34,0],Math.PI,9.2],
  ['mainland','ferry',[-3.61,.125,1.689],Math.PI,3.75,.134],
  ['coast','lifeboat',[-7.069,.916,-.808],Math.PI/2,.8,.133],
  ['glen','tread',[-4.286,.397,-3.187],Math.PI,.43,.155],
  ['fjell','return',[-1.037,1.065,-4.64],-Math.PI/2,1.4],
  ['noel','sleigh',[3.3875,.704,-3.9563],-Math.PI/2,3.2,.129],
  ['jarvi','looking glass 1',[4.879,.175,-4.096],-2.8],
  ['col','eagles nest',[2.735,2.549,-1.313],-2.57],
  ['sakura','gate',[6.98,1.746,-.304],-2.74],
  ['outback','rainwater',[5.95,1.62,3.957],-1.96],
  ['terra','millstone',[2.169,.489,3.099],-2.58,.25,.135],
  ['island','thumb',[-6.14,.939,2.71],-2.39],
  ['savanna','elephant 0',[-3.35,1.258,3.47],-1.84],
  ['lava','tea tray',[-7.24,1.032,-3.929],-2.08],
];
export const sleigh: Spot = ['noel','sleigh',[3.595,.653,-4.0906],-.4208,3.2,.094];
export function ride(seat: Seat, [land,,at,yaw,delay=0,size=.162]: Spot): Sample {
  const start = cue(land)+delay;
  return (t,prev,p) => {
    if (!seat || t < start) return false;
    p[0].clear().scale(size).turn('y',yaw).shift(at[0],at[1],at[2]).follow(seat[prev]);
    if (p.length > 1) {
      acting(t,p,false);
      feet(p,land === 'glen' ? .49*(t-start)/size : undefined);
    }
    return true;
  };
}
