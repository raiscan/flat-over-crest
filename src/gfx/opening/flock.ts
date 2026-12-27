import type { Vec3 } from '../../contracts.ts';
import { fetchImage, shut, together } from '../../shared/files.ts';
import { bring } from '../folded.ts';
import type { Device } from '../gl.ts';
import { loadGLB, uploadPart } from '../glb.ts';
import { acting, finale } from './actor.ts';
import { image, type Casting, type Sample } from './diecast.ts';
import type { Seat } from './drive.ts';
import { ease } from './motion.ts';
import { cue } from './score.ts';
import type { Land } from './work.ts';

/** Keep the game's weights on the neck, head and ears. The lower lip is a separate
 * hinge for this close-up. Elsewhere these are painted figures, pinned at the feet. */
export async function animal(g: Device, name: string, small: boolean): Promise<Casting> {
  const base = 'animals/'+name;
  const [nodes,b,bumps] = await together([
    loadGLB(base+'.glb'),fetchImage(base+'_col.webp'),bring([base+'_nrm.jpg']),
  ],shut);
  const p = nodes.find(n => n.name.endsWith(small?'/1':'/0'))!.parts[0];
  const colour = p.color!, extra = new Uint8Array(colour.length);
  const joint = (j:number) => name === 'sheep' && j <= 6 ? j : 0;
  for (let i = 0; i < colour.length; i+=4) {
    const y = p.position[i*.75+1], z = p.position[i*.75+2];
    const a = joint(colour[i]), b = joint(colour[i+1]);
    extra[i] = a; extra[i+1] = 3; extra[i+2] = b; extra[i+3] = a === b ? 0 : colour[i+2];
    if (a === 3 && z < -.625 && y < .782) {
      extra[i+2] = 4; extra[i+3] = 255*ease(z,-.625,-.708)*ease(y,.706+.6*(z+.75),.67+.6*(z+.75));
    }
  }
  const inside = bumps.make(g,{ levels:0,filter:'mip',aniso:4 })[0]; bumps.close();
  return { solid:uploadPart(g,p,extra), paint:image(g,b), inside, pivots:Array.from({length:7},(): Vec3=>[0,0,0]) };
}
export const last: Sample = (t,_prev,p) => {
  if (t < 89.93) return false;
  finale(t,p);
  return true;
};

export type Spot = [Land,string,Vec3,number,number?];
export const flock: Spot[] = [
  ['village','goods wagon',[2.32,.34,0],Math.PI,9.2],
  ['mainland','ferry',[-3.61,.125,1.689],Math.PI,3.75],
  ['jarvi','looking glass 1',[4.879,.175,-4.096],-2.8],
  ['col','eagles nest',[2.735,2.549,-1.313],-2.57],
  ['savanna','elephant 0',[-3.35,1.258,3.47],-1.84],
  ['lava','tea tray',[-7.24,1.032,-3.929],-2.08],
];
export function ride(seat: Seat, [land,,at,yaw,delay=0]: Spot): Sample {
  const start = cue(land)+delay;
  return (t,prev,p) => {
    if (!seat || t < start) return false;
    p[0].clear().scale(land === 'mainland' ? .134 : .162).turn('y',yaw).shift(at[0],at[1],at[2]).follow(seat[prev]);
    acting(t,p,false);
    return true;
  };
}
