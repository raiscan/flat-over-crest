import { fittings, type Point } from './fittings.ts';
import type { Shell } from './masonry.ts';

/** The same winged drop appears on the tall sign and on both sides of each pump. */
export function petrol(m: Shell, at: Point, shape: 'pump' | 'sign', width: number, height: number, length: number) {
  const { box, finish, steel } = fittings(m, at);
  const badge = (x: number, y: number, scale: number) => {
    const p = (u: number, v: number) => at(x, y + scale * v, scale * u);
    finish('enamel', 1);
    const drop = [[0, .97], [.32, .46], [.51, .11], [.55, -.19], [.47, -.43], [.28, -.61], [0,-.68]];
    for (const s of [-1, 1]) {
      for (let i = 1; i < drop.length; i++) {
        const [a,b] = drop[i-1]!, [c,d] = drop[i]!;
        m.face([p(0,0), p(s*a,b), p(s*c,d)]);
      }
      for (let i = 0; i < 3; i++) {
        const u = 1.62 - i * .21, v = .25 - i * .23;
        m.face([p(s*.66, v), p(s*u, v+.14), p(s*(u-.11), v-.02), p(s*.66, v-.15)]);
      }
    }
  };
  if (shape === 'sign') {
    steel(.62, 0, height / 2, 0, width, height, length);
    for (const s of [-1,1]) {
      box('enamel', .08, s * width / 2, height / 2, 0, .11, height - .16, length - .16);
      badge(s * (width / 2 + .065), height / 2 - .07, 1);
    }
    return;
  }
  // Mounted on a 25 cm concrete island. A red skirt, two steel bands and the cream head.
  const w = width / 2, h = height - .35;
  steel(.18, 0,.33,0, width,.16,length);
  box('enamel', .08, 0,.78,0, width-.08,.88,length-.09);
  box('enamel', 1, 0,h,0, width,.70,length);
  for (const y of [.44, h-.33, h+.32]) steel(.87, 0,y,0, width+.024,.047,length+.025);
  box('enamel', .08, 0,h+.43,0, width-.055,.18,length-.046);
  steel(.77, 0,h+.56,0, .35,.10,.38);
  // The milky globe on top is visible from the road after dark.
  const glass = (a: number, b: number) => {
    const r = .235*Math.cos(b);
    return at(r*Math.sin(a), h+.81+.235*Math.sin(b), r*Math.cos(a));
  };
  for (let j = -3; j < 3; j++) {
    const u = j*Math.PI/6, v = (j+1)*Math.PI/6;
    finish('lamp', .85);
    for (let i = 0; i < 12; i++) {
      const a = i*Math.PI/6, b = (i+1)*Math.PI/6;
      const q = [glass(a,u),glass(b,u),glass(b,v),glass(a,v)];
      if (j === -3) q.shift();
      if (j === 2) q.pop();
      m.face(q);
    }
  }
  for (const s of [-1,1]) {
    badge(s*(w-.034), .805,.257);
    steel(.17, s*w,h,0, .04,.50,.89);
    box('glass', .4, s*(w+.023),h,0, .012,.436,.82);
    // A swept dial, its needle and a row of mechanical counter wheels below.
    const dial = (a: number, r: number) => at(s*(w+.034), h-.093+r*Math.cos(a), r*1.38*Math.sin(a));
    finish('enamel', 1);
    for (let i = -6; i <= 6; i++) {
      const a = .19*i, r = i%3 ? .225 : .201;
      m.face([dial(a-.021,r), dial(a-.021,.255), dial(a+.021,.255), dial(a+.021,r)]);
    }
    finish('enamel', .08);
    m.face([dial(-.16,.022),dial(.49,.219),dial(.98,.022)]);
    for (let i = -2; i <= 2; i++) box('enamel', i === 2 ? .08 : 1, s*(w+.035),h-.139,i*.064, .01,.073,.051);

    // The hose hangs in a U from the shoulder to the handle. Share a ring at each bend.
    const bend = [[.52,1.67],[.72,1.64],[.80,1.52],[.86,.79],[.85,.55],[.80,.43],[.69,.40],[.61,.48],[.59,.61],[.63,1.04]];
    const ring = (i: number) => {
      const [z,y] = bend[i]!, [a,b] = bend[Math.max(0,i-1)]!, [c,d] = bend[Math.min(i+1,bend.length-1)]!;
      const k = .032/Math.hypot(c-a,d-b);
      return Array.from({length: 6}, (_,j) => {
        const t = j*Math.PI/3, q = k*Math.sin(t);
        return at(s*(.23+.032*Math.cos(t)),y+(c-a)*q,s*(z-(d-b)*q));
      });
    };
    finish('rubber', .18);
    let prev = ring(0);
    for (let i = 1; i < bend.length; i++) {
      const next = ring(i);
      for (let j = 0; j < 6; j++) m.face([prev[j]!,next[j]!,next[(j+1)%6]!,prev[(j+1)%6]!]);
      prev = next;
    }
    steel(.45, s*.23,1.23,s*.531,.18,.38,.12);
    box('rubber', .4, s*.23,1.15,s*.61, .091,.29,.096);
    box('enamel', .08, s*.23,1.31,s*.60, .122,.118,.218);
    steel(.86, s*.23,1.035,s*.63,.106,.063,.11);
  }
}
