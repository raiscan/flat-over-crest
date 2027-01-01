import { STUFFS, type Stuff } from '../../stage/place/masonry.ts';
import type { Shell } from './masonry.ts';

export type Point = (right: number, up: number, forward: number) => number[];

/** A few fittings on a piece, in that piece's own axes. They share the walls' draw call. */
export function fittings(m: Shell, at: Point) {
  const seed = m.what[3];
  const finish = (material: Stuff, tone: number) => { m.what = [STUFFS.indexOf(material), 0, Math.round(tone * 255), seed]; };
  const box = (material: Stuff, tone: number, x: number, y: number, z: number, w: number, h: number, l: number) => {
    finish(material, tone);
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2, e = z - l / 2, f = z + l / 2;
    for (const u of [a, b]) m.face([at(u, c, e), at(u, c, f), at(u, d, f), at(u, d, e)]);
    for (const v of [c, d]) m.face([at(a, v, e), at(b, v, e), at(b, v, f), at(a, v, f)]);
    for (const t of [e, f]) m.face([at(a, c, t), at(b, c, t), at(b, d, t), at(a, d, t)]);
  };
  const steel = (tone: number, x: number, y: number, z: number, w: number, h: number, l: number) => box('alloy', tone, x, y, z, w, h, l);
  return { box, finish, steel };
}

/** The shop fronts and market tables have the same striped canvas, with a scallop to every stripe. */
export function sunshade(m: Shell, at: Point, width: number, height: number, length: number) {
  const cloth = m.what, { box } = fittings(m, at), l = length / 2;
  const bands = Math.round(width / .83) * 2 + 1, count = bands * 4;
  for (const e of [-1,1]) {
    const z = e*(l-.16);
    box('wood', .32, 0, (.5+z/length)*height-.042, z, width-.20,.10,.105);
  }
  m.what = cloth;
  m.what[1] = 6; // The striping follows the cloth UVs, not the wall behind it.
  const point = (i: number, v: number) => {
    const t = i/count, sag = Math.sin(Math.PI*t)*.06;
    const y = height*(1-v) - sag - .078*Math.sin(Math.PI*v);
    const fringe = .14 + .065*Math.sin((i%4)*Math.PI/4);
    return at((t-.5)*width, v > 1 ? -sag-fringe : y, v > 1 ? -l-.018 : l-v*length);
  };
  for (let i = 0; i < count; i++) {
    const a = i/8, b = (i+1)/8;
    for (const [from,to] of [[0,.5],[.5,1],[1,2]]) {
      m.face([point(i,from),point(i+1,from),point(i+1,to),point(i,to)], [[a,from],[b,from],[b,to],[a,to]]);
    }
  }
}

/** A cane rim and three coils, then either a scoop of spice or a pyramid of fruit. */
export function basket(m: Shell, at: Point, width: number, height: number, length: number) {
  const [what,, colour, seed] = m.what, { finish } = fittings(m, at);
  const w = width * .5, l = length * .5, h = .12;
  const p = (i: number, r: number, y: number) => at(w*r*Math.sin(i*Math.PI/6), y, l*r*Math.cos(i*Math.PI/6));
  const side = (r: number, y: number, s: number, z: number) => {
    for (let i = 0; i < 12; i++) {
      const face = [p(i,r,y),p(i+1,r,y),p(i+1,s,z)];
      if (s) face.push(p(i,s,z));
      m.face(face);
    }
  };
  for (let i = 0; i < 4; i++) {
    finish('wood', i%2 ? .87 : .26);
    side(.79+.05*i,.03*i,.84+.05*i,.03*(i+1));
  }
  finish('canvas', .68); side(.99,h,.88,h+.018);
  if (what === STUFFS.indexOf('spice')) {
    finish('spice', colour/255);
    side(.88,h+.018,.62,h+.05); side(.62,h+.05,0,h+height);
    return;
  }
  finish('wood', .18); side(.88,h+.018,0,h);
  for (const [n, r, up] of [[10,.66,.035],[5,.335,.111],[1,0,.183]]) {
    for (let i = 0; i < n; i++) {
      const a = seed + i*2*Math.PI/n, x = r*w*Math.sin(a), z = r*l*Math.cos(a);
      const y = h+up+.012*Math.cos(i*7), size = Math.min(w,l)*.213;
      const q = (j: number) => at(x+size*Math.sin(j*Math.PI/3), y, z+size*Math.cos(j*Math.PI/3));
      finish('fruit', Math.min(1,colour/255+.048*Math.sin(a*3)));
      for (let j = 0; j < 6; j++) {
        const b = q(j), c = q(j+1);
        m.face([b,c,at(x,y+size,z)]); m.face([b,c,at(x,y-size,z)]);
      }
    }
  }
}
