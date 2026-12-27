import type { Part } from '../glb.ts';
import type { Sample } from './diecast.ts';
import type { Seat } from './drive.ts';
import { cue } from './score.ts';
import { catchAt } from './motion.ts';

/** A brass ferrule on a turned green base. Share the animal's one body
 * transform and its draw, but use solid colours and a polished metal lip. */
export function stand(r: number, small: boolean) {
  const n = small ? 10 : 24, body = 0x17433b, brass = 0xe5a754;
  const position: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = [], extra: number[] = [];
  const section = [[.66,-.264],[.99,-.18,body],[1,-.092,brass],[.96,-.03,body],[.93,-.013,brass],[.87,0,brass],[0,0,0x6f8457]];
  for (let j=1; j<section.length; j++) {
    const [a,b] = section[j-1], [c,d,metal] = section[j], len = Math.hypot(c-a,d-b);
    for (let i=0; i<n; i++) {
      const u = Math.PI*2*i/n, x = Math.cos(u), z = Math.sin(u), p = position.length/3;
      position.push(x*r*a,b,z*r*a,x*r*c,d,z*r*c);
      for (let h=0; h<2; h++) {
        normal.push(x*(d-b)/len,(a-c)/len,z*(d-b)/len);
        color.push(metal>>16,metal>>8&255,metal&255,255);
        extra.push(0,0,83,metal===brass?211:44);
      }
      const q = p+(i<n-1?2:2-2*n);
      index.push(p,p+1,q+1,p,q+1,q);
    }
  }
  const part: Part = {material:'foot',position:new Float32Array(position),normal:new Float32Array(normal),
    index:new Uint32Array(index),uv:null,color:new Uint8Array(color)};
  return {part,extra};
}
export const beasts = [
  { name:'cow', land:'village', piece:'green', x:-.802,y:.241,z:.568, size:.109, yaw:-1.94, radius:.92 },
  { name:'kangaroo', land:'outback', piece:'croc pit', x:6.305,y:.653,z:4.729, size:.111, yaw:2.74, radius:.77 },
] as const;
export function pin(seat: NonNullable<Seat>, {land,x,y,z,size,yaw}: typeof beasts[number]): Sample {
  const start = cue(land);
  return (t,prev,p)=>{
    if (t<start) return false;
    const a = t-start;
    const turn = land==='outback' ? .33*(catchAt(a,1.64,2.14)-catchAt(a,2.22,2.7)) : 0;
    p[0].clear().scale(size).turn('y',yaw+turn).shift(x,y,z).follow(seat[prev]);
    return true;
  };
}
