import type { Body, BodyKit, Pair, V } from '../body.ts';
import { add, cross, normal, sub, tau } from '../kit.ts';
import { tattoo, width, height } from '../skin.ts';
import { cage, count, faces, nails, seams } from '../hand.ts';

const { sin, cos, abs, min, max, exp } = Math;
const zero = (): V => [0, 0, 0];
const mix = (a: V, b: V, t: number) => add(a, sub(b, a), t);
const dot = (a: V, b: V) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const ring = (n: number, at: (s: number, c: number) => V) => Array.from({ length: n }, (_, i) => at(sin(tau*i/n), cos(tau*i/n)));

// Catmull-Clark. Each old corner gets its own quad. Keep them in the original
// face order so the four joints can share normals with the rest of the hand.
function refine(p: V[], f: number[], rims: number[][][]) {
  const edges = new Map<number, number>(), q = p.map(zero), n = new Uint8Array(p.length), g: number[] = [];
  const m = p.length, around = [0,0,0,0];
  const key = (a: number, b: number) => min(a,b)*m + max(a,b);
  for (let i = 0; i < f.length; i += 4) {
    const centre = zero();
    for (let j = i; j < i+4; j++) for (let d = 0; d < 3; d++) centre[d] += p[f[j]][d]*.25;
    const middle = p.push(centre)-1;
    for (let j = 0; j < 4; j++) {
      const a = f[i+j], b = f[i+(j+1)%4], k = key(a,b);
      let edge = edges.get(k);
      if (edge === undefined) { edge = p.push(mix(p[a], p[b], .5))-1; edges.set(k, edge); }
      for (let d = 0; d < 3; d++) {
        p[edge][d] += (centre[d] - (p[a][d] + p[b][d])*.5)*.25;
        q[a][d] += centre[d] + p[b][d];
      }
      n[a]++;
      around[j] = edge;
    }
    for (let j = 0; j < 4; j++) g.push(f[i+j], around[j], middle, around[(j+3)%4]);
  }
  for (let i = 0; i < m; i++) if (n[i] >= 3) {
    for (let d = 0; d < 3; d++) p[i][d] += (q[i][d]/n[i] - 2*p[i][d])/n[i];
  }
  for (const part of rims) for (const [i, loop] of part.entries()) {
    part[i] = loop.flatMap((a,j) => [a, edges.get(key(a,loop[(j+1)%loop.length]))!]);
  }
  return g;
}

const bell = (x: number) => exp(-x*x);
const joints: V[] = [[-1.03,3.31,-1.84], [-.27,3.316,-2.074], [.67,3.235,-1.733], [1.267,3.083,-1.17]];
const ends: V[] = [[-1.13,2.82,-2.46], [-.32,2.66,-2.74], [.72,2.67,-2.31], [1.38,2.64,-1.54]];
const grid = (w: number, h: number, at: (u: number, v: number) => V) =>
  Array.from({ length: h+1 }, (_, j) => Array.from({ length: w+1 }, (_, i) => at(i/w, j/h)));

// Each plate has its own bed in the original mesh. Bow it between the folds,
// leaving a crescent at the root and a grubby sliver under the free edge.
function nail(k: BodyKit, p: V[], digit: number) {
  const [root, left, right, mid, end] = nails[digit].map(i => p[i]);
  const along = sub(end, root), width = sub(right, left);
  const out = normal(cross(width, along));
  if (dot(out, digit ? [0,0,-1] : [-1,0,0]) < 0) { for (let i = 0; i < 3; i++) out[i] *= -1; }
  const across = normal(cross(out, along));
  const rows = grid(k.pick(8,5,3), k.pick(7,5,3), (u,v) => {
    const t = 2*u-1, r = v + (.18-.286*v)*t*t;
    const c = add(mix(root,end,r), sub(mid,mix(root,end,.5)), 4*r*(1-r));
    return add(add(c, across, Math.hypot(...width)*.51*t*(.95+.09*sin(v*3))), out, .018 + .012*v - .049*t*t);
  });
  k.drape(rows, [.38,.46], 'secondary', pen => {
    pen.disc('#f0d5bf', 50, -6, 32, 16);
    pen.line('#b87c68', 2.5, [0,52], [0,0], [100,0], [100,45]);
    pen.fill('#ede0c5', [0,78], [21,83], [66,84], [100,76], [100,100], [0,100]);
    pen.fill('#503726', [0,81], [16,88], [26,85], [31,92], [54,89], [65,92], [87,85], [100,82], [100,99], [0,99]);
    for (let i = 0; i < 23; i++) pen.disc(i%3 ? '#36261d' : '#976e47', 3 + i*4.23, 91 + 5*sin(i*5), 2.5, 3);
  }, .014);
  if (!k.lod) for (let i = 1; i < 8; i++) {
    const tip = mix(rows[6][i], rows[7][i], .28+.45*sin(i*8)**2);
    k.tube(i%3 ? '#493221' : '#735239', add(tip,out,-.004), add(tip,out,.012+.007*sin(i*13)), .021, .016, 4);
  }
}

const vein = (u: number, v: number) => bell(u/.086)*bell(v);
const fold = (w: number) => bell((w-.031)/.018)+.8*bell((w+.049)/.022)+.45*bell((w-.106)/.018);

function relief(p: V, normal: V) {
  const [x,y,z] = p, [,b,c] = normal;
  let h = 0, tint = .35, light = .99;
  // Four raised cords diverge as the wrist widens. Shade both gutters, then
  // let the finer veins wind over the cords, crossing the dips between them.
  if (b > 0 && z > -1.83 && z < 1.6) {
    const back = b*min(1,max(0,(y-3.06+.16*z)*4), (1.6-z)*4, (z+1.83)*3);
    const fan = (1.65-z)/2.7;
    // The plaster draws the skin taut across the back of the hand.
    const taut = 1 - .64*bell(((z-.17+.12*x)/.31)**2)*bell((x/.74)**4);
    const span = bell((z-.01)/1.47);
    for (let i = 0; i < 4; i++) {
      const dx = x - (joints[i][0]*(.31+.54*fan)-.073+.02*sin(z*4+i));
      const t = z+1.09-.069*(i-1)**2+.87*dx*dx+.011*sin(29*x);
      const joint = bell(t/.238)*bell(dx/.244);
      const cord = bell(dx/.112)*span;
      const groove = bell((abs(dx)-.167)/.091)*span;
      const wrinkle = joint*(.3+.7*sin(49*t+1.3*i)**4);
      h += back*taut*(.089*cord - .022*groove + .064*joint - .019*wrinkle);
      light += back*(.118*cord - .225*groove - .289*wrinkle);
      tint += back*(.29*joint - .071*cord + .067*groove);
    }
    const v = back*min(1.1, vein(x+.55+.22*z+.072*sin(7*z+1), (z-.26)/1.02)
      + vein(x-.51+.135*z+.094*sin(4.9*z+.4*sin(8*z)), (z-.22)/1.09)
      + vein(x+.15-.73*z+.059*sin(7*z), (z-.24)/.74));
    h += .042*v*taut; tint -= .34*v; light -= .097*v;
  }
  for (let i = 0; i < 4; i++) {
    const d = joints[i], e = ends[i], dx = x-d[0];
    if (abs(dx) > .46 || z > d[2]+.41) continue;
    const t = .5*(y-d[1])+.86*(z-d[2]), u = .88*(y-e[1])+.47*(z-e[2]);
    const top = .87*b - .5*c, knuckle = bell(dx/.23)*bell(t/.2);
    const joint = bell((x-e[0])/.19)*bell(u/.14);
    const ripple = .008*sin(38*x+6*z);
    const crease = knuckle*fold(t+.65*dx*dx+ripple) + joint*fold(u+.54*dx*dx-ripple);
    h += (.037*knuckle+.026*joint)*max(0,top) - .018*crease;
    light -= .53*crease + .071*joint + .052*knuckle;
    tint += .269*knuckle+.2*joint+.195*max(0,min(1,(e[1]-y)*2));
    light -= .105*max(0,-c)*bell((u+.28)/.245)*bell((x-e[0])/.21);
    tint += .13*max(0,-top);
  }
  if (x < -1 && y < 1.96 && z > -.81) {
    const joint = bell((y-1.76)/.14);
    h += .013*joint*sin(68*y+3*x); light -= .09*joint; tint += .22*joint + .22*max(0,1.68-y);
  }
  if (b < -.45 && z > -1.3 && y > 2.25) {
    const line = bell((z+.31+.19*x-.35*x*x)/.044) + bell((x+.43+.21*sin(3*z))/.047);
    const palm = min(1,(-b-.45)*2.3, (z+1.3)*3, (y-2.25)*3);
    h -= .024*line*palm; light -= .25*line*palm;
    tint += (.807-tint)*palm;
  }
  // A little blue in the hollows and warm light through the web.
  if (z < -.63 && z > -1.4 && y > 2.95) {
    const web = bell((z+1.04)/.26)*(1-abs(b))*min(1,(y-2.95)*5);
    tint += .105*web; light -= .25*web;
  }
  const grain = sin(15*x+9*z)*sin(19*y+3*x) + .55*cos(46*z+11*x)*sin(32*x-16*y);
  light -= .16*max(0,-b)*bell((y-2.9)/.46);
  return { point: add(p, normal, h+.002*grain), light: light+.044*grain, uv: [(z+.83*x+.36*y)*.37, .5+.5*min(.94,max(.04,tint+.055*grain))] as Pair };
}

// Average the area-weighted normals on the uncut surface. The second pass
// sees the ridges that were displaced along the first set of normals.
function smooth(p: V[], f: number[], ns: V[]) {
  for (const n of ns) n[0] = n[1] = n[2] = 0;
  for (let i = 0; i < f.length; i += 4) {
    const a = p[f[i]], b = p[f[i+1]], c = p[f[i+2]], d = p[f[i+3]];
    const u = c[0]-a[0], v = c[1]-a[1], w = c[2]-a[2];
    const r = d[0]-b[0], s = d[1]-b[1], t = d[2]-b[2];
    const x = v*t-w*s, y = w*r-u*t, z = u*s-v*r;
    for (let j = i; j < i+4; j++) {
      const n = ns[f[j]];
      n[0] += x; n[1] += y; n[2] += z;
    }
  }
  for (const n of ns) {
    const l = Math.sqrt(dot(n,n)) || 1;
    n[0] /= l; n[1] /= l; n[2] /= l;
  }
}

function hand(k: BodyKit) {
  const data = atob(cage), word = (i: number) => (data.charCodeAt(2*i) | data.charCodeAt(2*i+1) << 8) << 16 >> 16;
  const p: V[] = [], n = 2-k.lod;
  for (let i = 0; i < 3*count; i += 3) p.push([word(i)/1000, word(i+1)/1000, word(i+2)/1000]);
  let f: number[] = [], last = 0;
  for (let i = 3*count; i < data.length/2; i++) f.push(last += word(i));
  const rims = seams.map(part => part.slice());
  for (let i = 0; i < n; i++) f = refine(p, f, rims);
  const normals = p.map(zero), shade: number[] = [], tex: Pair[] = [];
  smooth(p, f, normals);
  for (let i = 0; i < p.length; i++) {
    const { point, light, uv } = relief(p[i], normals[i]);
    p[i] = point; shade.push(light); tex.push(uv);
  }
  smooth(p, f, normals);
  plaster(k,p,f);
  let start = 0;
  faces.forEach((size, digit) => {
    const end = start + size*4*4**n;
    const ids = new Int32Array(p.length).fill(-1);
    const uv: Pair[] = [], pts: V[] = [], ns: V[] = [], ao: number[] = [], indices: number[] = [];
    for (let i = start; i < end; i += 4) {
      for (let j = i; j < i+4; j++) {
        const a = f[j];
        if (ids[a] >= 0) continue;
        ids[a] = pts.length;
        pts.push(p[a]); ns.push(normals[a]); ao.push(shade[a]); uv.push(tex[a]);
      }
      const a = ids[f[i]], b = ids[f[i+1]], c = ids[f[i+2]], d = ids[f[i+3]];
      indices.push(a,b,c,a,c,d);
    }
    start = end;
    for (const rim of rims[digit]) {
      const loop = rim.map(a => ids[a]);
      const centre = loop.reduce((s, i) => add(s, pts[i], 1/loop.length), zero());
      // A short return into the next fold closes both sides of a hinge.
      // The two lips share their normals at rest and slide past each other on a tap.
      if (centre[2] < 0) {
        const d: V = digit ? [0,.025,.061] : [0,-.025,-.061];
        const first = pts.length;
        loop.forEach(a => {
          pts.push(add(mix(pts[a],centre,.052), d));
          ns.push(ns[a]); ao.push(.68); uv.push(uv[a]);
        });
        loop.forEach((a,i) => {
          const j = (i+1)%loop.length;
          indices.push(a,first+i,first+j, a,first+j,loop[j]);
        });
        for (let i = 0; i < loop.length; i++) loop[i] = first+i;
      }
      const tip = pts.push(centre)-1; ns.push([0,1,0]); ao.push(.45); uv.push([0,.38]);
      loop.forEach((a, j) => indices.push(a, tip, loop[(j+1)%loop.length]));
    }
    const draw = () => {
      const original = pts.length;
      if (!digit) sign(pts, ns, indices, ao, uv);
      k.mesh('skin', pts, ns, indices, ao, uv);
      nail(k,p,digit);
      if (!digit && !k.lod) {
        // Use individual follicles from the refined surface, including its fine wrinkles.
        let hairs = 0, spots = 0;
        for (let j = 0; j < original; j++) {
          const root = pts[j], [x,y,z] = root, seed = sin(629*x + 295*z);
          if (ns[j][1] < .69 || y < 3.25 || abs(x) > 1.27) continue;
          if ((z < -1.28 || z > .45 && abs(x) > .58) && seed > .989 && hairs++ < 41) {
            const tip = add(root,[.033*sin(197*j),.032+.017*cos(j),.077]);
            k.path('#875942',[add(root,ns[j],-.005),add(mix(root,tip,.51),ns[j],.017),tip],.0034,3,.0009);
          }
          if (seed < -.9997 && (abs(z-.17) > .35 || abs(x) > .72) && spots++ < 17) {
            const r = .013+.009*sin(39*j);
            k.tube('#956445', add(root,ns[j],-.01), add(root,ns[j],.003),r*1.25,r,6);
          }
        }
      }
      if (digit === 1 || digit === 3) jewel(k,digit-1);
    };
    if (!digit) k.spring('palm', [0,3.35,0], { seatOffset: [0,.24,0] }, draw);
    else {
      const i = digit-1, side = i-1.5;
      k.spring(['index','middle','ring','little'][i], joints[i], {
        axis: [1,0,.42*side], outside: i === 1 || i === 2, seatOffset: i === 0 ? [-.42,.24,0] : [0,.24,0],
        idle: true, hz: 5.8, damping: .59, low: -.042, limit: .146, force: [0,-.014,0], horn: .137, delay: .052*(3-i),
        move(m) {
          const t = m.time%3.2-.127*(3-i);
          const tap = t > 0 && t < .205 && abs(m.speed) < .6 ? .108*sin(15.32*t) : 0;
          const bump = max(0, m.frontLeft+m.frontRight-.38);
          return tap + .13*min(1,m.air*5) - .04*m.brake - .13*bump;
        },
      }, draw);
    }
  });
}

const cloth = 'crepe', silver = 'metal_bright', gold = 'brass';
const centre: V = [-.11, 2.85, 2.48];

// The end is padded under the last turn. Two diagonal strips cross over it.
function dressing(k: BodyKit) {
  const n = k.pick(32,22,12);
  const band = (z: number, r: number, tilt: number, cant: number) => ring(n, (s,c) => {
    const a = z + tilt*c + cant*s, tuck = .012*sin(17*c+2*z)*sin(12*s-3*z);
    const width = .94 + .19*(2-a) + r + tuck;
    return [-.11 + c*width, 2.85 + .19*(2-a) + s*(.58 + r + tuck - .04*c), a];
  });
  k.dark(.61, () => k.skin(cloth, [band(1.49,-.033,.03,0), band(2.27,0,0,0), band(2.42,-.06,0,0)]));
  // First tuck the selvedge in, then roll the lip out over the cloth below.
  for (const [z, tilt, cant, depth, w] of [[1.35,.13,.036,.036,.59], [1.665,-.147,.056,.082,.544], [1.965,.106,-.079,.119,.368]]) {
    const rows = [[0,-.065,.44],[.036,-.013,.52],[.095,.017,1.04],[.235,.008,1],[.49,-.005,.82],[.74,-.008,.67],[.94,-.017,.66],[1,-.073,.46]]
      .filter((_,i) => !k.lod || i !== 3 && i !== 5 && (k.lod < 2 || i !== 1 && i !== 6));
    const turns = rows.map(([v,r]) => band(z+v*w, depth+r, tilt*(1-.52*v),cant));
    k.skin(cloth, turns, rows.map(row => row[2]));
    if (!k.lod && tilt < 0) for (let i = 0; i < 19; i++) {
      const a = turns[2][i+1], b = turns[2][i+2], p = mix(a,b,.47+.39*sin(i*17));
      const r = normal([p[0]+.11,p[1]-2.85,0]);
      const tip = add(add(p,r,.011+.018*sin(7*i)**2), [.021*cos(i),.013*sin(5*i),-.046-.066*cos(19*i)**2]);
      k.path(cloth,[add(p,r,-.009),add(mix(p,tip,.6),r,.016),tip],.0058,3,.0019);
    }
  }
  k.dark(.73, () => k.skin(cloth, [band(2.205,.05,-.043,.09), band(2.299,.092,-.054,.059), band(2.412,.046,-.06,.028),
    band(2.449,-.012,0,0), band(2.457,-.104,0,0)], [.51,1,1.29,1.18,.7]));
  for (const s of [-1,1]) {
    const m = k.pick(14,10,6);
    k.rotate(centre, [0,0,.45*s], () => {
      const strip = Array.from({ length: m+1 }, (_, i) => ring(k.pick(10,8,4), (a,b) => {
        const u = i/m*2-1, y = .19*b, x = .8*u;
        return [x-.11, 2.83+y-.057*cos(4*u+s), 2.489+.027*s+.05*a+.012*sin(15*u+5*b)-.23*u**6-.05*s*u*b];
      }));
      k.dark(s < 0 ? .86 : 1.04, () => k.skin(cloth, strip));
    });
  }
  // A double turn of sprung wire. One leg goes through the cloth and into a folded brass hood.
  k.rotate(centre, [0,0,-.42], () => {
    const v = (x: number, y: number, z = .112): V => add(centre,[x,y,z]);
    const m = k.pick(8,6,4), loops = k.pick(28,14,7);
    const path = Array.from({ length: loops+1 }, (_, i) => {
      const u = i/loops, t = tau*(.18+u*(k.lod === 2 ? .64 : 1.64));
      return v(-.36+.092*cos(t), .086*sin(t), .094+.046*u);
    });
    k.path(silver, [v(.339,.064), v(-.19,.058), ...path, v(-.17,-.088,.144), v(.34,-.071,.048)], .022, m);
    k.box(gold,v(.341,0),[.183,.211,.088],.04);
    if (k.lod < 2) {
      k.box('bronze',v(.289,-.034,.167),[.043,.121,.014],.005);
      k.oval(silver,v(.355,.032,.162),[.03,.03,.009],8,4);
      k.path(silver, [v(.428,.062),v(.456,.04),v(.456,-.039),v(.421,-.08)],.023,6);
    }
  });
}

const tag: V = [.43, 3.31, 2.12];
function ribbon(k: BodyKit, extra = false) {
  const m = k.pick(14,9,4);
  const section = (u: number, a: number, b: number): V => [
    tag[0]+.33*u+.19*b+.05*sin(6*u),
    tag[1]-.35*u+.075*sin(7*u) - .09*b + .024*a + .027*cos(6*b+3*u),
    tag[2]+.91*u+.06*b*sin(6*u)+.02*a,
  ];
  if (extra) {
    // Another metre unrolls from under the last fold. It hangs down when the truck stops.
    k.skin(cloth, Array.from({length:m+1}, (_,i) => ring(k.pick(10,6,4), (a,b) => {
      const u = i/m;
      return add(section(1,a,b), [.16*u+.052*sin(6*u), -u+.008*sin(5*u), .144*u+.091*sin(8*u)]);
    })));
    return;
  }
  k.skin(cloth, Array.from({length:m+1}, (_,i) => ring(k.pick(12,8,4), (a,b) => section(i/m,a,b))));
  if (!k.lod) for (let i = 0; i < 15; i++) {
    const b = i/7-1;
    k.tube(cloth, section(.976,0,b), add(section(1,0,b),[.026*sin(4*i),-.027*cos(7*i),.015+.064*sin(i*45)**2]), .006,.002,3);
  }
}

function jewel(k: BodyKit, i: number) {
  const p = mix(joints[i], ends[i], .49), [x,y,z] = p, m = k.pick(16,12,7);
  k.rotate(p, [-.68,0,0], () => {
    k.skin('bronze', [-.132,-.105,.105,.132].map(t => ring(m, (s,c) => add(p, [(.348-.25*abs(t))*c,(.32-.26*abs(t))*s,t]))));
    if (k.lod < 2) k.both(s => k.tube(gold, add(p,[0,0,s*.091]), add(p,[0,0,s*.111]),.335,.329,m));
  });
  const at = (d: number): V => [x, y+.096, z-d];
  k.tube('bronze', at(.164), at(.326), .188, .207, m);
  k.tube(gold, at(.32), at(.352), .207, .188, m);
  k.rail('lamp_head', [[.348,.165],[.409,.124],[.434,.082]].map(([t,r]) =>
    ring(k.pick(10,8,6), (s,c) => add(at(t),[c*r,-s*r,0]))));
  if (!k.lod) for (let i = 0; i < 6; i++) {
    const a = i*tau/6;
    k.tube(gold, add(at(.332),[.166*cos(a),.166*sin(a),0]), add(at(.393),[.145*cos(a),.145*sin(a),0]),.024,.018,5);
  }
}

const tape = '#ca9667';
function tailLights(k: BodyKit) {
  k.both(s => {
    const at: V = [-.11+s*.57,2.61,2.445];
    k.rotate(at, [.1,.25*s,.24*s], () => {
      const place = (x: number,y: number,z: number) => add(at,[x*s,y,z]);
      k.box('trim', at,[.4,.21,.112],.032);
      k.box('lamp_tail',place(-.036,0,.064),[.234,.151,.057],.022);
      k.box('lamp_brake',place(-.036,.024,.094),[.208,.072,.022],.006);
      k.box('lamp_reverse',place(.124,-.04,.062),[.076,.071,.058]);
      k.box('lamp_indicator',place(.124,.04,.062),[.076,.071,.058]);
      k.both(q => {
        const v = place(q*.181,0,.064);
        k.rotate(v,[0,0,.14*s*q], () => {
          k.box(tape, v,[.059,.311,.029],.012);
          if (!k.lod) for (const t of [-1,1]) k.tube('bronze',add(v,[0,t*.119,0]),add(v,[0,t*.119,.017]),.009,.009,5);
        });
      });
    });
  });
}

// Unwrap the flank directly on the triangles of the hand. Only the texture
// coordinates change at the edge of the chart. No extra surface over the skin.
function sign(pts: V[], ns: V[], indices: number[], ao: number[], uv: Pair[]) {
  const copy = new Int32Array(pts.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2];
    const side = Math.sign(pts[a][0]);
    if (side*ns[a][0] < .025 || (ns[a][0]+ns[b][0]+ns[c][0])*side < .27 || abs(pts[a][0]) < .54 || pts[a][1] < 2.4 || abs(pts[a][2]) > 1.52) continue;
    const ab = sub(pts[b],pts[a]), ac = sub(pts[c],pts[a]);
    if (side*(ab[1]*ac[2]-ab[2]*ac[1]) <= 0) continue;
    for (let j = i; j < i+3; j++) {
      const m = indices[j];
      if (!copy[m]) {
        const [,y,z] = pts[m];
        const mid = side < 0 ? 3.26-.15*z : 3.14-.168*z-.232*bell((z+1.13)/.318)+.052*bell((z+.58)/.258);
        const u = .5 - side*(z-.055)/2.21, v = .5 - (y-mid)/(.447-.097*bell((z+1.11)/.31));
        copy[m] = pts.length;
        pts.push(pts[m]); ns.push(ns[m]); ao.push(ao[m]);
        uv.push([min(.994,max(.006,(tattoo.x+tattoo.w*u)/width)), min(.487,max(.013,(tattoo.y+tattoo.h*v)/height))]);
      }
      indices[j] = copy[m];
    }
  }
}

// Fit the sticking plaster to the actual surface at this distance.
// Sort corners into narrow slices, then intersect each row of the print with the skin.
function plaster(k: BodyKit, p: V[], f: number[]) {
  function fit(rows: V[][]) {
    const samples = rows.flat().sort((a,b) => a[2]-b[2]), reach = samples.map(() => -Infinity);
    const minX = min(...samples.map(a => a[0])), maxX = max(...samples.map(a => a[0]));
    function first(z: number) {
      let l = 0, r = samples.length;
      while (l < r) {
        const i = (l+r) >> 1;
        if (samples[i][2] < z) l = i+1;
        else r = i;
      }
      return l;
    }
    for (let i = 0; i < faces[0]*4*4**(2-k.lod); i += 4) {
      const a = p[f[i]], c = p[f[i+2]];
      if (a[1] < 3) continue;
      const du = c[2]-a[2], dv = c[0]-a[0];
      for (let j = 1; j <= 3; j += 2) {
        const b = p[f[i+j]];
        if (max(a[0],b[0],c[0]) < minX || min(a[0],b[0],c[0]) > maxX) continue;
        const x = b[2]-a[2], y = b[0]-a[0], det = x*dv-y*du;
        if (abs(det) < 1e-10) continue;
        const lo = min(a[2],b[2],c[2]), hi = max(a[2],b[2],c[2]);
        for (let l = first(lo); l < samples.length && samples[l][2] <= hi; l++) {
          const point = samples[l];
          const dx = point[2]-a[2], dy = point[0]-a[0], s = (dx*dv-dy*du)/det, t = (dy*x-dx*y)/det;
          if (s >= 0 && t >= 0 && s+t <= 1) reach[l] = max(reach[l], a[1] + s*(b[1]-a[1]) + t*(c[1]-a[1]));
        }
      }
    }
    samples.forEach((point,i) => {
      if (!Number.isFinite(reach[i])) throw Error('Print misses the hand at ' + point);
      point[1] = reach[i]+k.pick(.016,.025,.05);
    });
  }
  const pin: V = [0,3.7,.17];
  const patch = (width: number, depth: number) => grid(k.pick(width>1 ? 19 : 10,9,4),k.pick(5,3,2), (u,v) => {
    const a = (u-.5)*width, b = (v-.5)*depth;
    return [a+.12*b,3.69,pin[2]+b-.12*a];
  });
  const plaster = patch(1.33,.464), number = patch(.62,.426), kiss = patch(.44,.26);
  fit([...plaster,...number,...kiss]);
  for (const row of plaster) for (const p of row) p[1] += .006;
  for (const row of number) for (const p of row) p[1] += k.pick(.031, .031, .067);
  k.spring('plaster', pin, { lose: 9, toss: [-2,3,2.7], float: true }, () => {
    k.drape(plaster, [1.33,.464], tape, pen => {
      for (const x of [4,9,14,19,81,86,91,96]) for (const y of [12,31,50,69,88]) pen.disc('#956344', x,y,1,2.7);
    },.016);
    k.drape(number, [.62,.426], tape, pen => { pen.numbered = true; });
  });
  k.reveal('plaster', () => k.drape(kiss, [.44,.26], 'primary', pen => {
    const rose = '#ae3659';
    pen.fill(rose,[1,29],[16,25],[32,8],[50,21],[64,9],[81,24],[99,29],[70,49],[50,43],[32,49]);
    pen.fill(rose,[4,36],[32,57],[50,56],[69,56],[96,36],[74,79],[51,90],[29,80]);
    for (let i = 0; i < 8; i++) pen.line('primary',1.3,[22+i*8,82],[25+i*7,67+9*sin(i)]);
  }));
}

export default {
  id: 'helpinghand', name: 'Helping Hand', frames: ['pogo'],
  line: 'Many hands make light work. This one weighs five tonnes.',
  horn: [[0,.074,821,224,.63,'clack'], [.089,.063,658,238,.53,'clack'], [.198,.081,1143,172,.59,'clack'],
    [.319,.088,562,113,.82,'clack'], [.33,.19,137,41,.42,'thump'], [.43,.64,121,78,.55,'horn'], [.47,.69,62,39,.48,'sine']],
  paint: ['#ce987f', '#dbaca1', '#1d3740'],
  rim: 'accent',
  draw(k) {
    k.box('trim',[0,2.09,.22],[1.33,.10,3.63],.018);
    // Fasten the heel and the knuckles to the rails. Leave the sight line through the two middle fingers.
    k.both(s => {
      k.tube('metal_dark', [s*.51,2.07,1.67],[s*.51,2.54,1.86],.056,.069,6);
      k.tube('metal_dark', [s*.51,2.07,-.58],[s*.81,3.29,-.92],.046,.057,6);
      k.box('accent', [s*.675,2.094,.22], [.061,.108,3.65]);
      if (k.lod < 2) {
        k.tube('metal_dark', [s*.49,2.08,.86],[s*.75,2.82,.28],.045,.045,6);
        k.tube('accent', [s*.54,2.12,1.88],[s*.66,2.75,.79],.035,.035,6);
        for (let j = 0; j < 7; j++) k.tube(silver, [s*.702,2.095,1.82-.53*j],[s*.714,2.095,1.82-.53*j],.024,.024,6);
      }
    });
    hand(k);
    dressing(k);
    tailLights(k);
    k.spring('loose', tag, { hz: 3.4, damping: .41, force: [.03,.056,-.12], flutter: .26, wind: -.19, low: -.49, limit: .14 }, () => ribbon(k));
    const hem: V = [.75,2.99,3.03];
    k.spring('tuck', hem, { parent: 'loose', lose: 9, hit: 2 }, () => k.rotate(hem, [0,0,-.442], () => k.box(cloth, hem, [.39,.037,.072])));
    k.spring('unrolled', hem, { parent: 'loose', show: 'tuck', wind: -1.12, flutter: .21,
      hz: 2.7, damping: .44, low: -1.45, limit: .055 }, () => ribbon(k,true));
  },
} satisfies Body;
