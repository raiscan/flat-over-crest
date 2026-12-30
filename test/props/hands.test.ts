import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { mergeParts, parseGLB, type Node, type Part } from '../../src/gfx/glb.ts';
import { make } from '../../src/gfx/people/make.ts';
import type { Ground, StageData, VehicleState } from '../../src/contracts.ts';
import { updateSpectator, type Spectator } from '../../src/gfx/props/crowd.ts';
import { cast, faces, silhouettes } from '../../src/gfx/props/faces.ts';
import { figures } from '../../src/gfx/props/figure.ts';
import { along, ENDS, Grip, GRIPS, bent, SEATS, TIPS } from '../../src/gfx/props/grip.ts';
import { equip, gripTable, skinned } from '../../src/gfx/props/handmesh.ts';
import { arm, begin, border, handSize, head as nod, reach, relax, shoulder } from '../../src/gfx/props/hands.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { inHand, measurements, POSE_STRIDE, writePose } from '../../src/gfx/props/pose.ts';
import { Jostle } from '../../src/gfx/props/room.ts';
import { dress, tailor, Wear } from '../../src/gfx/props/tailor.ts';
import { things, Tile } from '../../src/gfx/props/things.ts';
import { toLetters } from '../../src/shared/letters.ts';
import { unpack } from '../../src/shared/unpack.ts';
import { lightModel } from '../../tools/lighter.ts';

const raw = (weather: string) => readFileSync(new URL(`../../assets/props/crowd-${weather}.glb`, import.meta.url));
const parse = (b: Buffer) => parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
const wet = parse(raw('wet')), kept = faces(silhouettes(wet)), levels = make().levels.slice(1);
/** Everybody dressed for that weather, with their hands on. */
function crowd(weather: 'wet' | 'warm' | 'snow') {
  const heads = weather === 'wet' ? kept : faces(kept, weather, cast(parse(raw(weather)), weather));
  return new Map(equip(dress(heads, tailor(levels, weather)), weather === 'snow').map(n => [n.name, n]));
}
const table = gripTable(new Map(wet.map(n => [n.name, n])));

type V = [number, number, number];
const turn = (d: Float32Array, o: number, [x, y, z]: V): V => {
  const [a, b, c, w] = d.subarray(o, o + 4), u = 2*(b*z-c*y), v = 2*(c*x-a*z), t = 2*(a*y-b*x);
  return [x + w*u + b*t - c*v, y + w*v + c*u - a*t, z + w*t + a*v - b*u];
};
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, a[2] + (b[2]-a[2])*t];
/** One corner as the shader moves it (material.ts), in the spectator's own frame. */
function corner(p: Part, i: number, d: Float32Array, size: number): V {
  const c = p.color!, joint = c[4*i+1] >> 4, at = 4 + joint*8, rest = p.position.subarray(3*i, 3*i+3) as unknown as V;
  const go = (o: number, v: V) => { const q = turn(d, o, v); return [q[0]+d[o+4], q[1]+d[o+5], q[2]+d[o+6]] as V; };
  if (p.material !== 'hands') { const other = c[4*i+1] & 15; return other === joint ? go(at, rest) : mix(go(at, rest), go(4 + other*8, rest), c[4*i+2]/255); }
  const held = d[at+7], number = (c[4*i+1] & 15)*256 + c[4*i+2], glove = c[4*i+3] === 64 ? 0 : .0035, side = joint === 13 ? 1 : -1;
  const row = (r: number) => [0,1,2,3].map(k => { const get = (g: number) => table.data[((g*2+r)*table.width + number)*4 + k]; return get(held >> 5)*(1-held%1/.999) + get(held & 31)*(held%1/.999); });
  const [x, y, z] = row(0), [a, b, e, fore] = row(1);
  return mix(go(at, [side*(x+a*glove)*size, (y+b*glove)*size, (z+e*glove)*size]), go(at - 64 - (joint === 12 ? 8 : 0), rest), fore);
}

let state = 1; const random = () => (state = state * 48271 % 2147483647) / 2147483647;
/** Anybody at any moment. */
function somebody(mood: 'calm' | 'glad' | 'walk' | 'run'): Spectator {
  const speed = mood === 'walk' ? .9 + .5*random() : mood === 'run' ? 3 + 2.4*random() : 0;
  return { style: Math.floor(random()*20), act: Math.floor(random()*6), phase: random(), scale: 1, x: 0, y: 0, z: 0, homeX: 0, homeZ: 0, yaw: 0, homeYaw: 0,
    head: mood === 'glad' ? random()*1.6 - .8 : 0, look: mood === 'glad' ? .4 + .6*random() : 0, stride: random()*40, speed, jump: 0, hold: 0, escaping: false };
}

const THINGS: Record<number, number> = { 72: 6, 73: 7, 75: 5, 76: 1, 77: 2, 78: 3, 80: 4 };
/** The surface of a part of the body, and how deep a point is under it. */
class Body {
  private p: number[] = []; private at: number[] = [];
  add(a: V, b: V, c: V) {
    const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], v = [c[0]-a[0], c[1]-a[1], c[2]-a[2]], n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]], l = Math.hypot(...n);
    if (l < 1e-9) return; this.p.push(...a, ...u, ...v, ...n.map(x => x/l));
  }
  /** Only what is near these points counts. */
  near(points: V[]) {
    const lo = [0,1,2].map(k => Math.min(...points.map(q => q[k])) - .06), hi = [0,1,2].map(k => Math.max(...points.map(q => q[k])) + .06), p = this.p; this.at = [];
    for (let o = 0; o < p.length; o += 12) if ([0,1,2].every(k => p[o+k] + Math.max(0,p[o+3+k],p[o+6+k]) > lo[k] && p[o+k] + Math.min(0,p[o+3+k],p[o+6+k]) < hi[k])) this.at.push(o);
  }
  deep([x, y, z]: V, within = false) {
    let best = .0036, dx = 0, dy = 0, dz = 0, nx = 0, ny = 0, nz = 0; const p = this.p;
    for (const o of this.at) {
      const px = x-p[o], py = y-p[o+1], pz = z-p[o+2], ux = p[o+3], uy = p[o+4], uz = p[o+5], vx = p[o+6], vy = p[o+7], vz = p[o+8];
      const h = px*p[o+9] + py*p[o+10] + pz*p[o+11]; if (h*h > best) continue;
      const uu = ux*ux+uy*uy+uz*uz, uv = ux*vx+uy*vy+uz*vz, vv = vx*vx+vy*vy+vz*vz, pu = px*ux+py*uy+pz*uz, pv = px*vx+py*vy+pz*vz, d = uu*vv-uv*uv;
      let s = (vv*pu-uv*pv)/d, t = (uu*pv-uv*pu)/d;
      if (s < 0 || t < 0 || s+t > 1) { // the nearest place on an edge
        let least = Infinity; const k = Math.max(0,Math.min(1,pu/uu)), m = Math.max(0,Math.min(1,pv/vv)), e = Math.max(0,Math.min(1,(pv-pu-uv+uu)/(uu-2*uv+vv)));
        for (const [a, b] of [[k,0],[0,m],[1-e,e]]) { const w = (px-a*ux-b*vx)**2 + (py-a*uy-b*vy)**2 + (pz-a*uz-b*vz)**2; if (w < least) { least = w; s = a; t = b; } }
      }
      const x1 = px-s*ux-t*vx, y1 = py-s*uy-t*vy, z1 = pz-s*uz-t*vz, w = x1*x1 + y1*y1 + z1*z1;
      if (w < best - 1e-10) { best = w; dx = x1; dy = y1; dz = z1; nx = ny = nz = 0; }
      if (w < best + 1e-10) { nx += p[o+9]; ny += p[o+10]; nz += p[o+11]; } // at a corner or an edge all the faces that meet there have a say
    }
    return within || dx*nx + dy*ny + dz*nz < -.6*Math.sqrt(best*(nx*nx+ny*ny+nz*nz)) ? Math.sqrt(best) : 0;
  }
  /** Whether a point is inside, however many holes there are for neck and arms: how much of the view from there the surface fills. */
  holds([x, y, z]: V) {
    let sum = 0; const p = this.p;
    for (let o = 0; o < p.length; o += 12) {
      const ax = p[o]-x, ay = p[o+1]-y, az = p[o+2]-z, bx = ax+p[o+3], by = ay+p[o+4], bz = az+p[o+5], cx = ax+p[o+6], cy = ay+p[o+7], cz = az+p[o+8], a = Math.sqrt(ax*ax+ay*ay+az*az), b = Math.sqrt(bx*bx+by*by+bz*bz), c = Math.sqrt(cx*cx+cy*cy+cz*cz);
      sum += Math.atan2(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx),a*b*c+(ax*bx+ay*by+az*bz)*c+(bx*cx+by*cy+bz*cz)*a+(cx*ax+cy*ay+cz*az)*b);
    }
    return Math.abs(sum) > Math.PI;
  }
}

for (const weather of ['warm', 'wet', 'snow'] as const) test(`${weather}: a thigh that comes up lifts the skirt of the coat with it, and nobody can see through anybody from the hips down`, () => {
  type Face = [V, V, V];
  const less = (a: V, b: V): V => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], dot = (a: V, b: V) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a: V, b: V): V => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  /** how far off the first of these faces is from here */
  const see = (faces: Face[], from: V, way: V) => {
    let far = Infinity;
    for (const [a, b, c] of faces) {
      const u = less(b,a), v = less(c,a), h = cross(way,v), det = dot(u,h); if (Math.abs(det) < 1e-12) continue;
      const o = less(from,a), s = dot(o,h)/det, q = cross(o,u), t = dot(way,q)/det, d = dot(v,q)/det;
      if (s >= 0 && t >= 0 && s+t <= 1 && d > 0) far = Math.min(far, d);
    }
    return far;
  };
  const people = crowd(weather), fit = figures(people), d = new Float32Array(POSE_STRIDE), cell = .0125, wide = 96, high = 80, seen = new Uint8Array(wide*high);
  let out = 0, open = 0, runners = 0, pictures = 0, off = 0;
  // Each at four moments of a stride, and three of them together at twelve. Then on the way down to one knee.
  for (let style = 0; style < 18; style += 2) for (let step = style/2%3; step < 18; step += 3) {
    const node = people.get(`person${style}/0`)!, hip = measurements(style)[0], coat: Face[] = [], legs: Face[] = [], flaps: Face[] = [], all: Face[] = [], run = step < 12;
    const p = run ? { ...somebody('run'), phase: 0, speed: 5, stride: step*Math.PI/6 } : { ...somebody('calm'), act: 3, duty: { bend: step < 15 ? .5 : 1, role: 'roller', wheel: null, signal: 0 } } as unknown as Spectator;
    writePose(d, 0, { ...p, style }, 40, true, fit);
    for (const part of node.parts) if (part.material === 'cloth') for (let t = 0; t < part.index.length; t += 3) {
      const c = part.color!, three = [...part.index.subarray(t, t+3)], tile = c[4*three[0]+3], top = Math.max(...three.map(i => part.position[3*i+1]));
      const cloth = tile >= Wear.Field && tile < Wear.Jeans && tile%2 || tile === Wear.Cuff || tile === Wear.Fold;
      if (top > hip+.2 || c[4*three[0]+1] >> 4 > 1 && c[4*three[0]+1] >> 4 < 6) continue; // from the hips down, without the arms
      const face = three.map(i => corner(part, i, d, 1)) as Face; all.push(face); if (top > hip-.3) (cloth ? coat : tile === Wear.Jeans ? legs : tile === Wear.Welt ? flaps : []).push(face);
    }
    const on = new Body(), rim = new Map<string, V>(); // the edge of a pocket's flap: what only one face has
    for (const face of coat) on.add(...face);
    for (const f of flaps) for (let e = 0; e < 3; e++) { const a = f[e], b = f[(e+1)%3], key = [a, b].map(String).sort().join(' '); if (!rim.delete(key)) rim.set(key, mix(a, b, .5)); }
    on.near([...rim.values()]);
    for (const q of rim.values()) if (!on.deep(q)) off = Math.max(off, on.deep(q, true));
    if (run) for (const [a, b, c] of legs) {
      const n = cross(less(b,a), less(c,a)), size = Math.hypot(...n), way = n.map(x => x/size) as V, spot = [0,1,2].map(k => (a[k]+b[k]+c[k])/3) as V;
      if (see(coat, spot, way.map(x => -x) as V) < .06 && see(coat, spot, way) > .3) out += size/2;
    }
    runners += +run; pictures++; seen.fill(0);
    // Runners from behind, the others from the front. The backs of faces are not drawn: where there is nothing else, one looks through.
    for (const [a, b, c] of all) {
      const [x, y, z, v, u, w] = [a, b, c].flatMap(q => [(run ? q[0] : -q[0])/cell + wide/2, q[1]/cell]), size = (z-x)*(w-y)-(u-x)*(v-y); if (!size) continue;
      for (let j = Math.max(0, Math.ceil(Math.min(y,v,w))); j <= Math.min(high-1, (hip+.02)/cell, Math.max(y,v,w)); j++) for (let i = Math.max(0, Math.ceil(Math.min(x,z,u))); i <= Math.min(wide-1, Math.max(x,z,u)); i++) {
        const s = ((z-i)*(w-j)-(u-i)*(v-j))/size, t = ((u-i)*(y-j)-(x-i)*(w-j))/size; if (s >= 0 && t >= 0 && s+t <= 1) seen[j*wide+i] |= size > 0 ? 1 : 2;
      }
    }
    for (const s of seen) if (s === 2) open += cell*cell;
  }
  expect(1e4*out/runners).toBeLessThan(2);
  expect(1e4*open/pictures).toBeLessThan(.8);
  expect(off).toBeLessThan(.008); // the flap of a pocket stays on the coat
});

test('whoever ducks or goes down on one knee has both feet on the ground all the way, tall or short', () => {
  const fit = figures(crowd('wet')), d = new Float32Array(POSE_STRIDE);
  for (const style of [2,7,9,13]) for (const phase of [.07,.4,.93]) for (const head of [-1.16,0,1.16]) for (const duck of [.03,.05,.1,.15,.3,.42,.48]) {
    writePose(d, 0, { ...somebody('calm'), style, act: 3, phase, look: 1, head, duck }, 40, true, fit);
    const b = measurements(style);
    for (const side of [0,1]) { const o = 4+(8+3*side)*8, high = d[1]+d[o+5]+turn(d, o, [side ? b[19] : -b[19], b[20], b[21]])[1]-b[20]; expect(high).toBeGreaterThan(-.02); expect(high).toBeLessThan(.05); }
  }
});

test('whoever turns after a car takes the hips along, standing or kneeling, and both feet stay where they are, flat on the ground', () => {
  const fit = figures(crowd('wet')), d = new Float32Array(POSE_STRIDE);
  for (const style of [2, 7, 10, 18, 19]) for (const phase of [.07, .4, .93]) {
    const b = measurements(style), stand = (head: number) => { writePose(d, 0, { ...somebody('calm'), style, act: 3, phase, look: 1, head }, 40, true, fit); };
    const at = (joint: number, side: number, k: number): V => { const o = 4+joint*8, q = turn(d, o, [side ? b[k] : -b[k], b[k+1], b[k+2]]); return [q[0]+d[o+4], q[1]+d[o+5], q[2]+d[o+6]]; };
    const ground = () => [at(8, 0, 19), at(11, 1, 19), ...style === 19 ? [at(7, 0, 16)] : []], far = (a: V, c: V) => Math.hypot(a[0]-c[0], a[1]-c[1], a[2]-c[2]);
    stand(0); const before = ground();
    for (const head of [-1.16, -.6, .6, 1.16]) {
      stand(head);
      for (const side of [0,1]) { const leg = at(6+3*side, side, 13), hip = at(0, side, 13); expect(Math.hypot(leg[0]-hip[0], leg[2]-hip[2])).toBeLessThan(.025); }
      for (const [i, v] of ground().entries()) expect(far(v, before[i])).toBeLessThan(.03);
      if (style < 19) for (const v of ground()) expect(Math.abs(v[1]-b[20])).toBeLessThan(.006);
    }
  }
});

test('whatever people do, no hand and nothing they hold goes into a coat, a leg, a face or the other hand', () => {
  const bad: string[] = [];
  for (const weather of ['warm', 'wet', 'snow'] as const) {
    const all = crowd(weather), fit = figures(all), d = new Float32Array(POSE_STRIDE), glove = weather === 'snow' ? .008 : 0;
    for (const mood of ['calm', 'glad', 'walk', 'run'] as const) for (let k = 0; k < 24; k++) {
      const p = somebody(mood), time = 30 + 40*random(), has = inHand(p) & 7, size = handSize(p.style), node = all.get(`person${p.style}/1`)!;
      writePose(d, 0, p, time, true, fit);
      const bodies = new Map<string, Body>(), points = new Map<string, V[]>(), hidden = (joint: number) => { const g = d[4+joint*8+7]; return (g%1 < .5 ? g >> 5 : g & 31) === Grip.Pocket; };
      for (const part of node.parts) {
        const c = part.color!, moved = Array.from({ length: part.position.length/3 }, (_, i) => corner(part, i, d, size)), used = new Set<number>();
        for (let t = 0; t < part.index.length; t += 3) {
          const [i, j, e] = part.index.subarray(t, t+3), tile = c[4*i+3], joint = c[4*i+1] >> 4; let name = '';
          if (part.material === 'hands') { if (hidden(joint)) continue; name = joint === 12 ? 'left hand' : 'right hand'; }
          else if (part.material === 'things') { if (THINGS[tile] !== has) continue; name = 'thing'; }
          else name = joint === 1 ? tile === 64 || tile === 65 ? 'head' : '' : joint > 5 ? 'legs' : joint > 3 ? 'right sleeve' : joint > 1 ? 'left sleeve' : tile === Wear.Pocket || tile === Wear.Welt || tile === Wear.Bag || tile === Wear.Strap ? '' : 'trunk';
          if (!name) continue;
          if (part.material) for (const v of [i,j,e]) if (!used.has(v)) { used.add(v); let l = points.get(name); if (!l) points.set(name, l = []); l.push(moved[v]); }
          let b = bodies.get(name); if (!b) bodies.set(name, b = new Body()); b.add(moved[i], moved[j], moved[e]);
        }
      }
      for (const who of ['left hand', 'right hand', 'thing']) for (const [into, body] of bodies) {
        if (into === who || into === 'thing' || who === 'thing' && into === 'right hand' || into.slice(0, 5) === who.slice(0, 5)) continue;
        const list = points.get(who); if (!list) continue; body.near(list);
        const deep = Math.max(...list.map(q => body.deep(q)));
        if (deep > .018 + glove) bad.push(`${weather} ${mood}: ${who} ${Math.round(deep*1000)} mm in the ${into} (style ${p.style}, act ${p.act}, phase ${p.phase.toFixed(5)}, at ${time.toFixed(2)})`);
      }
    }
  }
  expect(bad).toEqual([]);
});

const LENS = along(SEATS[Grip.Shutter]!,0,.083,.015);
/** How far apart the two hands of somebody think the thing is that they hold in both, or nothing. */
function astray(d: Float32Array, base: number, p: Spectator) {
  const has = inHand(p) & 7, k = handSize(p.style); if (has !== 3 && has !== 5) return -1;
  const at = (side: number, [x, y, z]: readonly number[]) => { const o = base+4+(12+side)*8, q = turn(d,o,[(side ? x : -x)*k,y*k,z*k]); return [q[0]+d[o+4],q[1]+d[o+5],q[2]+d[o+6]]; };
  const a = at(1,has === 5 ? SEATS[Grip.Side]!.o : LENS), b = at(0,SEATS[has === 5 ? Grip.Side : Grip.Cradle]!.o); return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
}

test('a telephone held across and a long lens stay in both hands, however far the head turns', () => {
  const fit = figures(crowd('wet')), d = new Float32Array(POSE_STRIDE); let seen = 0, worst = 0;
  for (let style = 0; style < 20; style++) for (let k = 1; k < 40; k++) for (const head of [-1.16,-.6,0,.6,1.16]) {
    const p = { ...somebody('calm'), style, act: 3, phase: k/40, look: 1, head }; writePose(d,0,p,40,true,fit);
    const gap = astray(d,0,p); if (gap >= 0) { seen++; worst = Math.max(worst,gap); }
  }
  expect(seen).toBeGreaterThan(1000);
  expect(worst).toBeLessThan(.012);
});

test('whoever films or takes photographs has both arms before the chest and none in it, however far the head turns', () => {
  const all = crowd('warm'), fit = figures(all), d = new Float32Array(POSE_STRIDE), bad: string[] = []; let seen = 0;
  for (const style of [2,7,10,14,18,19]) for (const phase of [.06,.35,.59,.85]) for (const head of [-1.1,-.5,.5,1.1]) {
    const p = { ...somebody('calm'), style, act: 3, phase, look: 1, head }, has = inHand(p) & 7, trunk = new Body(); if (has !== 1 && has !== 3 && has !== 5) continue;
    writePose(d,0,p,40,true,fit); seen++;
    for (const part of all.get(`person${style}/1`)!.parts) {
      const c = part.color!; if (part.material === 'hands' || part.material === 'things') continue;
      for (let t = 0; t < part.index.length; t += 3) {
        const [i,j,e] = part.index.subarray(t,t+3), tile = c[4*i+3]; if (c[4*i+1] >> 4 || tile < Wear.Field || tile >= Wear.Jeans) continue;
        trunk.add(corner(part,i,d,1),corner(part,j,d,1),corner(part,e,d,1));
      }
    }
    for (const side of [0,1]) {
      const b = measurements(style), o = 4+(2+side*2)*8, q = turn(d,o,[(side ? 1 : -1)*b[4],b[5],b[6]]), top: V = [q[0]+d[o+4],q[1]+d[o+5],q[2]+d[o+6]], mid = elbow(d,0,style,side), end = wrist(d,0,side);
      const arm = [.5,.6,.7,.8,.9,1].map(t => mix(top,mid,t)).concat([.2,.4,.6,.8].map(t => mix(mid,end,t))).filter(v => trunk.holds(v)); if (!arm.length) continue; trunk.near(arm);
      const deep = Math.max(...arm.map(v => trunk.deep(v))); if (deep > .022) bad.push(`${side ? 'right' : 'left'} arm ${Math.round(deep*1000)} mm (style ${style}, holds ${has}, phase ${phase}, head ${head})`);
    }
  }
  expect(seen).toBeGreaterThan(60);
  expect(bad).toEqual([]);
});

/** A row of people, and whoever else is there, while a car goes by, picture by picture: through their middle, or far enough away for nobody to run. */
function* rally(seed: number, fit: Float32Array, n = 30, long = 24, x = 4.2, frames = 1000, others: object[] = [], hz = 60) {
  const flat = { height: () => 0 } as unknown as Ground, nothing = new Float32Array(0), row = { type: 'crowd', n, seed, s: 0, d: 6, x: 0, y: 0, z: 0, yaw: Math.PI/2, path: [6,0,0,6,0,-long] };
  const { people } = layOut({ spec: { place: 'glen', seed: 110 }, props: [row,...others], colliders: { circles: nothing, segments: nothing } } as unknown as StageData,flat);
  const jostle = new Jostle(people), car = { pos: [x,0,95], vel: [0,0,-31] } as unknown as VehicleState, d = new Float32Array(people.length*POSE_STRIDE);
  for (let frame = 0; frame < frames; frame++) {
    car.pos[2] -= 31/hz;
    for (const p of people) updateSpectator(p,flat,1/hz,car.pos[2] > -200 ? car : null);
    jostle.step(flat);
    for (let i = 0; i < people.length; i++) writePose(d,i,people[i],40+frame/hz,!frame,fit,people);
    yield { frame, people, d };
  }
}
/** Elbow and wrist in the spectator's own frame, and what of it is in the world. */
const elbow = (d: Float32Array, base: number, style: number, side: number): V => {
  const b = measurements(style), o = base+4+(3+side*2)*8, q = turn(d,o,[(side ? 1 : -1)*b[7],b[8],b[9]]); return [q[0]+d[o+4],q[1]+d[o+5],q[2]+d[o+6]];
};
const wrist = (d: Float32Array, base: number, side: number) => [...d.subarray(base+4+(12+side)*8+4,base+4+(12+side)*8+7)] as V;
const outside = (p: Spectator, [x,y,z]: V): V => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x+(x*c+z*s)*p.scale,y*p.scale,p.z+(z*c-x*s)*p.scale]; };
const inside = (p: Spectator, [x,y,z]: V): V => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), a = (x-p.x)/p.scale, b = (z-p.z)/p.scale; return [a*c-b*s,y/p.scale,b*c+a*s]; };
/** How far out somebody's trunk a point is: 0 in the middle, 1 on the skin. */
function chest(d: Float32Array, base: number, style: number, at: V) {
  const o = base+4, b = measurements(style), [x,y,z] = turn(new Float32Array([-d[o],-d[o+1],-d[o+2],d[o+3]]),0,[at[0]-d[o+4],at[1]-d[o+5],at[2]-d[o+6]]);
  if (y < b[5]-.42 || y > b[5]+.02) return 9;
  const up = Math.max(0,y-b[5]+.16)/.18; return Math.hypot(x/(b[4]-.02-.02*up),(z-.005)/(.115-.03*up));
}

/** How deep the hands of somebody, or what they hold in them, are in their own trunk or head. A hand in its pocket does not count, nor one on its way out. */
function buried(all: Map<string, Node>) {
  const kept = new Map<number, { bodies: Body[]; box: number[][]; held: Map<number, V[]> }>();
  const rest = (style: number) => {
    let r = kept.get(style); if (r) return r;
    kept.set(style, r = { bodies: [new Body(), new Body()], box: [0,1].map(() => [9,9,9,9,9,9]), held: new Map() });
    for (const { color: c, index, position, material } of all.get(`person${style}/1`)!.parts) if (material !== 'hands') for (let t = 0; t < index.length; t += 3) {
      const three = [...index.subarray(t,t+3)], [a,b,e] = three.map(i => [...position.subarray(3*i,3*i+3)] as V), tile = c![4*three[0]+3], joint = c![4*three[0]+1] >> 4;
      if (material === 'things') { const has = THINGS[tile]; if (has) r.held.set(has,[...r.held.get(has) ?? [],a,b,e]); }
      else if (joint === 1 ? tile === 64 : !joint && tile >= Wear.Field && tile < Wear.Jeans && tile%2) { r.bodies[joint].add(a,b,e); r.box[joint].forEach((v,k,box) => { box[k] = Math.min(v,...[a,b,e].map(q => k < 3 ? q[k] : -q[k-3])); }); }
    }
    return r;
  };
  return (d: Float32Array, base: number, p: Spectator) => {
    const { bodies, box, held } = rest(p.style), k = handSize(p.style), has = inHand(p) & 7; let worst = 0;
    for (const side of [0,1]) {
      const o = base+4+(12+side)*8, w = d[o+7], grip = w%1 < .5 ? w >> 5 : w & 31; if (w >> 5 === Grip.Pocket || (w & 31) === Grip.Pocket) continue;
      const points = ENDS[grip].map(([x,y,z]) => [(side ? x : -x)*k,y*k,z*k] as V).concat(side && held.get(has) || []).map(v => { const q = turn(d,o,v); return [q[0]+d[o+4],q[1]+d[o+5],q[2]+d[o+6]] as V; });
      for (const [joint, body] of bodies.entries()) {
        const j = base+4+joint*8, back = new Float32Array([-d[j],-d[j+1],-d[j+2],d[j+3]]), at = points.map(v => turn(back,0,[v[0]-d[j+4],v[1]-d[j+5],v[2]-d[j+6]])).filter(v => box[joint].every((far,k) => (k < 3 ? v[k] : -v[k-3]) > far));
        if (at.length) body.near(at); for (const v of at) if (body.holds(v)) worst = Math.max(worst,body.deep(v,true));
      }
    }
    return worst;
  };
}

test('when a car comes and on the way home arms never jump, and stay out of every chest', () => {
  const all = crowd('wet'), fit = figures(all), deep = buried(all); let pictures = 0, ran = 0, far = 0, bent = 0, turned = 0, own = 0, other = 9, looks = 0, sunk = 0;
  for (const seed of [5,43]) {
    const last: { wrist: V; elbow: V; q: number[] }[] = [];
    for (const { frame, people, d } of rally(seed,fit)) for (let i = 0; i < people.length; i++) for (const side of [0,1]) {
      if (side && frame%6 === 0) { looks++; if (deep(d,i*POSE_STRIDE,people[i]) > .025) sunk++; }
      const p = people[i], base = i*POSE_STRIDE, o = base+4+(12+side)*8, was = last[2*i+side], now = last[2*i+side] = { wrist: wrist(d,base,side), elbow: elbow(d,base,p.style,side), q: [...d.subarray(o,o+4)] };
      pictures++; if (p.escaping) ran++;
      const half = mix(now.elbow,now.wrist,.5); if (Math.min(chest(d,base,p.style,now.elbow),chest(d,base,p.style,half)) < .8) own++;
      for (const at of [now.elbow,half,now.wrist].map(v => outside(p,v))) for (let j = 0; j < people.length; j++) {
        const q = people[j]; if (j !== i && Math.abs(q.x-p.x) < 1 && Math.abs(q.z-p.z) < 1) other = Math.min(other,chest(d,j*POSE_STRIDE,q.style,inside(q,at)));
      }
      if (!frame) continue;
      const step = (a: V, b: V) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
      far = Math.max(far,step(now.wrist,was.wrist)); bent = Math.max(bent,step(now.elbow,was.elbow));
      turned = Math.max(turned,2*Math.acos(Math.min(1,Math.abs(now.q.reduce((s,v,k) => s+v*was.q[k],0)))));
    }
  }
  expect(ran).toBeGreaterThan(500);
  expect(far).toBeLessThan(.10);
  expect(bent).toBeLessThan(.18);
  expect(turned).toBeLessThan(.35);
  expect(own/pictures).toBeLessThan(.0002); // a tenth of a second here and there, while an elbow finds its way from the front to the back between two others
  expect(other).toBeGreaterThan(.55);
  expect(sunk/looks).toBeLessThan(.0015); // a hand that has just left its pocket
});

test('on a slow computer too, when two rows run at once, everybody keeps their arms out of the others', () => {
  const fit = figures(crowd('wet'));
  for (const [seed,x] of [[7,2],[17,2],[14,4.2]]) {
    let other = 9, ran = 0;
    for (const { people, d } of rally(seed,fit,30,24,x,160,[{ type: 'crowd', n: 15, seed: seed+100, s: 0, d: 7.6, x: 0, y: 0, z: 0, yaw: Math.PI/2, path: [7.6,0,2, 7.6,0,-20] }],20)) for (let i = 0; i < people.length; i++) {
      const p = people[i], base = i*POSE_STRIDE; if (p.escaping) ran++;
      for (const side of [0,1]) for (const t of [0,.5,1]) {
        const at = outside(p,mix(elbow(d,base,p.style,side),wrist(d,base,side),t));
        for (const [j,q] of people.entries()) if (j !== i && Math.abs(q.x-p.x) < 1 && Math.abs(q.z-p.z) < 1) other = Math.min(other,chest(d,j*POSE_STRIDE,q.style,inside(q,at)));
      }
    }
    expect(ran).toBeGreaterThan(120);
    expect(other).toBeGreaterThan(.8);
  }
});

test('shoulder to shoulder everybody keeps their arms to themselves', () => {
  const fit = figures(crowd('wet')); let pairs = 0, least = 9;
  for (const seed of [7,43]) for (const { frame, people, d } of rally(seed,fit,34,11,-16,420)) {
    if (frame%6) continue;
    const arms = people.map((p,i) => [0,1].map(side => [0,.25,.5,.75,1].map(t => outside(p,mix(elbow(d,i*POSE_STRIDE,p.style,side),wrist(d,i*POSE_STRIDE,side),t)))));
    for (let i = 0; i < people.length; i++) for (let j = i+1; j < people.length; j++) if (Math.hypot(people[i].x-people[j].x,people[i].z-people[j].z) < .8) {
      pairs++; for (const a of arms[i].flat()) for (const b of arms[j].flat()) least = Math.min(least,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));
    }
  }
  expect(pairs).toBeGreaterThan(1000);
  expect(least).toBeGreaterThan(.08); // two sleeves side by side
});

test('between neighbours a telephone and a camera stay in both hands too, and no hand or horn goes into the own coat or face', () => {
  const all = crowd('wet'), fit = figures(all), deep = buried(all); let seen = 0, off = 0, worst = 0, sunk = 0;
  for (const seed of [6,8]) for (const { frame, people, d } of rally(seed,fit,34,11,-16,420,[2.3,5.2,8.4].map((z,i) => ({ type: 'photographer', seed: seed*7+i, s: 0, d: 6, x: 6.2, y: 0, z: -z, yaw: Math.PI/2 })))) {
    if (frame%3) continue;
    if (frame%6 === 0) for (const [i,p] of people.entries()) sunk = Math.max(sunk,deep(d,i*POSE_STRIDE,p));
    for (const [i,p] of people.entries()) { const gap = p.speed || p.escaping ? -1 : astray(d,i*POSE_STRIDE,p)*p.scale; if (gap < 0) continue; seen++; worst = Math.max(worst,gap); if (gap > .015) off++; }
  }
  expect(seen).toBeGreaterThan(1000);
  expect(off/seen).toBeLessThan(.005);
  expect(worst).toBeLessThan(.05); // for a moment, while an arm swings
  expect(sunk).toBeLessThan(.028);
});

test('a hand that has no room to the side goes up past its shoulder without a leap', () => {
  const d = new Float32Array(POSE_STRIDE), [x, y, z] = [0,1,2].map(k => shoulder(2, k)); let was: V | null = null; d[7] = 1; nod([0,0,0,1], y+.06, z, 1);
  for (let up = -.3; up < .3; up += .002) {
    begin(9, 2, .17, .13, .17, .95); border(1, 0, 0, x+.05, 0); // so long since the last picture that nothing holds it back
    relax(1); reach(1, 1, x+.12, y+up, z-.14, .2, -1, .3); arm(d, 0, 2, 1);
    const now = [...d.subarray(4+13*8+4, 4+13*8+7)] as V; expect(now[0]).toBeLessThan(x+.05+.012); if (was) expect(Math.hypot(now[0]-was[0], now[1]-was[1], now[2]-was[2])).toBeLessThan(.012);
    was = now;
  }
});

test('a flag keeps its own colours and its waves, and only a hand is told its size and its glove', () => {
  for (const weather of ['warm','snow'] as const) for (const style of [3,8,12]) for (const lod of [0,1]) {
    const part = mergeParts(crowd(weather).get(`person${style}/${lod}`)!.parts), [{ color }] = skinned(part,style), size = Math.round((handSize(style)-.75)*510); let hands = 0;
    for (let i = 0; i < color!.length; i += 4) {
      const hand = part.color![i+1] >> 4 > 11 && [64,66,71].includes(part.color![i+3]); if (hand) hands++;
      expect([...color!.subarray(i,i+4)]).toEqual(hand ? [part.color![i],size,color![i+3] === 64 ? 0 : 255,part.color![i+3]] : [part.color![i],part.color![i],part.color![i],part.color![i+3]]);
    }
    expect(hands).toBeGreaterThan(200);
  }
  const { position: p, normal: n, index } = things('flag',0,1).find(q => q.color![3] === Tile.Flag)!, met = new Float32Array(n.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a,b,c] = [...index.subarray(t,t+3)].map(i => [...p.subarray(3*i,3*i+3)]), u = b.map((v,k) => v-a[k]), v = c.map((w,k) => w-a[k]), m = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    for (const i of index.subarray(t,t+3)) for (let k = 0; k < 3; k++) met[3*i+k] += m[k];
  }
  for (let i = 0; i < n.length; i += 3) expect((n[i]*met[i]+n[i+1]*met[i+1]+n[i+2]*met[i+2])/Math.hypot(met[i],met[i+1],met[i+2])).toBeGreaterThan(.97);
});

test('a bare arm and its hand are one piece: they meet corner for corner and catch the light alike, however the wrist bends', () => {
  const all = crowd('warm'), fit = figures(all), d = new Float32Array(POSE_STRIDE); let met = 0;
  for (const style of [1, 3, 8, 14, 19]) {
    const p = { ...somebody('calm'), style, phase: .26996 }, node = all.get(`person${style}/0`)!, size = handSize(style);
    writePose(d, 0, p, 34.7, true, fit);
    const hand = node.parts.find(q => q.material === 'hands')!, arm = node.parts.flatMap(q => q.material === 'hands' ? [] : Array.from({ length: q.position.length/3 }, (_, i) => i).filter(i => q.color![4*i+3] === Wear.Bare && q.position[3*i+1] > .7).map(i => ({ q, i, at: corner(q, i, d, size) })));
    for (let i = 0; i < hand.position.length/3; i++) {
      const number = (hand.color![4*i+1] & 15)*256 + hand.color![4*i+2]; if (table.data[(table.width+number)*4+3] < 1) continue; // only its open end
      const at = corner(hand, i, d, size), side = hand.color![4*i+1] >> 4, near = arm.filter(a => a.q.position[3*a.i] > 0 === (side === 13)).map(a => ({ a, far: Math.hypot(a.at[0]-at[0], a.at[1]-at[1], a.at[2]-at[2]) })).sort((x, y) => x.far - y.far)[0];
      expect(near.far).toBeLessThan(.0025); met++;
      const n = hand.normal.subarray(3*i, 3*i+3), m = near.a.q.normal.subarray(3*near.a.i, 3*near.a.i+3);
      expect((n[0]*m[0]+n[1]*m[1]+n[2]*m[2]) / Math.hypot(...n) / Math.hypot(...m)).toBeGreaterThan(.97);
    }
  }
  expect(met).toBeGreaterThanOrEqual(100);
});

test('in every grip the fingers bend towards the palm', () => {
  for (let g = 0; g < GRIPS-1; g++) for (const [f, tip] of TIPS.entries()) {
    const m = bent[g], z = [0,1,2].reduce((s, k) => s + m[(3+3*f)*12+8+k]*tip[k], m[(3+3*f)*12+11]);
    expect(z).toBeGreaterThan(0);
  }
});

test('the finished page has the same hands, and one set of grips fits all four skins', async () => {
  const packed = await lightModel('props/crowd-wet.glb', raw('wet')), [nodes] = await unpack({ text: toLetters(packed) as Uint8Array<ArrayBuffer>, size: packed.length, model: true }) as Node[][];
  const page = new Map(nodes.map(n => [n.name, n]));
  const grips = gripTable(page), first = page.get('hand.m1/0')!.parts[0].position.length/3;
  expect(grips.width).toBe(table.width);
  for (const lod of [0,1]) for (const skin of ['m1','m5','dark','wool']) {
    const a = page.get(`hand.m1/${lod}`)!.parts[0], b = page.get(`hand.${skin}/${lod}`)!.parts[0];
    expect(b.index).toEqual(a.index);
    for (let i = 0; i < a.color!.length; i++) if (i%4 !== 3) expect(b.color![i]).toBe(a.color![i]);
    // The same corners as before, in another order.
    const off = lod*first, n = a.position.length/3, row = Grip.Cup*2;
    for (let i = 0; i < n; i++) {
      const at = (t: typeof table, k: number) => t.data.subarray((row*t.width+off+k)*4, (row*t.width+off+k)*4+3), q = at(grips, i); let least = 1;
      for (let k = 0; k < n; k++) { const o = at(table, k); least = Math.min(least, Math.hypot(q[0]-o[0], q[1]-o[1], q[2]-o[2])); }
      expect(least).toBeLessThan(.001);
    }
  }
});
