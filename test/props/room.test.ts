import { expect, test } from 'bun:test';
import { Hit, type Ground, type StageData, type VehicleState } from '../../src/contracts.ts';
import { updateSpectator, type Spectator } from '../../src/gfx/props/crowd.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { Jostle, share } from '../../src/gfx/props/room.ts';

const flat = { height: () => 0 } as unknown as Ground;
const crowd = (z0: number, z1: number, n: number, seed: number, more = {}) =>
  ({ type: 'crowd', n, seed, s: 0, d: 6, x: 0, y: 0, z: 0, yaw: Math.PI/2, path: [6,0,z0, 6,0,z1], ...more });
const alone = (type: string, seed: number) => ({ type, seed, s: 0, d: 6, x: 5.2, y: 0, z: -9, yaw: Math.PI/2 });
const lay = (props: object[], circles: number[] = [], segments: number[] = []) => layOut({
  spec: { place: 'glen', seed: 110 }, props, colliders: { circles: new Float32Array(circles), segments: new Float32Array(segments) },
} as unknown as StageData, flat).people;

/** how much of the room two people need is there: 1 = shoulder to shoulder */
function tightest(people: readonly Spectator[]) {
  let least = Infinity;
  for (let i = 0; i < people.length; i++) for (let j = i+1; j < people.length; j++) {
    const p = people[i], q = people[j], x = q.x-p.x, z = q.z-p.z, d = Math.hypot(x,z) || 1e-9;
    if (d < 2) least = Math.min(least, d/(share(p,x/d,z/d) + share(q,-x/d,-z/d)));
  }
  return least;
}

test('two crowds, a marshal and a photographer at one place all find room, beside the tree and the wall', () => {
  const tree = [6.3,-12,.3,5,Hit.Tree], wall = [6.6,-22, 9,-22, .4,2,Hit.Wall];
  const people = lay([crowd(0,-30,26,1),crowd(-6,-18,9,2),alone('marshal',3),alone('photographer',4)],tree,wall);
  expect(people).toHaveLength(37);
  expect(tightest(people)).toBeGreaterThan(.93);
  for (const p of people) {
    expect(Math.hypot(p.x-6.3,p.z+12)).toBeGreaterThan(.55);
    expect(Math.hypot(p.x-Math.max(6.6,Math.min(9,p.x)),p.z+22)).toBeGreaterThan(.65);
    expect(p.x).toBeGreaterThan(5.19); // and nobody has stepped towards the road for it
    expect([p.homeX,p.homeZ]).toEqual([p.x,p.z]);
  }
});

test('a balcony holds as many as can stand side by side, at its rail and nowhere else', () => {
  const people = lay([crowd(0,-9,30,5,{ floor: 7 }),crowd(0,-9,30,6,{ floor: 3 })]);
  expect(people.map(p => p.y).filter(y => y === 7)).toHaveLength(16);
  for (const floor of [3,7]) expect(tightest(people.filter(p => p.y === floor))).toBeGreaterThan(.86);
  for (const p of people) { expect(p.x).toBeCloseTo(6.1,9); expect(p.z).toBeLessThan(0); expect(p.z).toBeGreaterThan(-9); }
});

/** A car goes by at 110 km/h, with so many pictures a second. How many ran at once, and how near two of them came: a half for each, in metres. */
function rush(people: Spectator[], x: number, hz: number, seconds = 25) {
  const jostle = new Jostle(people), car = { pos: [x,0,90], vel: [0,0,-31] } as unknown as VehicleState; let ran = 0, least = 9;
  for (let frame = 0; frame < seconds*hz; frame++) {
    car.pos[2] -= 31/hz;
    for (const p of people) updateSpectator(p,flat,1/hz,car.pos[2] > -200 ? car : null);
    jostle.step(flat);
    ran = Math.max(ran,people.filter(p => p.escaping).length);
    for (let i = 0; i < people.length; i++) for (let j = i+1; j < people.length; j++) {
      const p = people[i], q = people[j]; least = Math.min(least,Math.hypot(p.x-q.x,p.z-q.z)/(p.scale+q.scale));
    }
  }
  return { ran, least };
}

test('when a car comes nobody runs through anybody, and they all find their way back', () => {
  for (const seed of [5,7,18,43]) {
    const people = lay([crowd(0,-24,30,seed)]), { ran, least } = rush(people,4.2,60);
    expect(ran).toBeGreaterThan(8);
    expect(least).toBeGreaterThan(.22); // two adults come no nearer than 44 cm, not for a single picture
    for (const p of people) expect(Math.hypot(p.x-p.homeX,p.z-p.homeZ)).toBeLessThan(.01);
  }
});

test('two who are in each other\'s way beside a tree let one another by in the end', () => {
  for (const [seed,hz] of [[5,60],[86,30]]) {
    const people = lay([crowd(0,-9,18,seed)],[6.9,-4,.2,5,Hit.Tree, 6.7,-7,.12,3,Hit.Post]);
    expect(rush(people,4.2,hz,45).least).toBeGreaterThan(.22);
    expect(people.filter(p => p.x !== p.homeX || p.z !== p.homeZ)).toEqual([]);
  }
});

test('nor do two rows of them on a slow computer', () => {
  for (const [seed,hz,x] of [[63,30,5.4],[69,30,5.4],[70,20,4.2],[99,20,5.4],[96,20,2]]) {
    const { ran, least } = rush(lay([crowd(0,-24,30,seed),crowd(2,-20,15,seed+100,{ d: 7.6, path: [7.6,0,2,7.6,0,-20] })]),x,hz);
    expect(ran).toBeGreaterThan(8);
    expect(least).toBeGreaterThan(.22);
  }
});

/** A wall along the road, 20 cm thick. People keep 30 cm off it, or stay as near to it as their own place is. */
const WALL = [7,3,7,-12,.1,2,Hit.Wall], off = (p: Spectator) => (7-p.x)*Math.sign(7-p.homeX), kept = (p: Spectator) => Math.min(Math.abs(p.homeX-7),.4)-.01;
const home = (p: Spectator) => p.x === p.homeX && p.z === p.homeZ;

test('whoever stands at a wall steps along it when others squeeze past on their way home, never into it', () => {
  const people = lay([crowd(0,-9,18,3)],[],WALL), jostle = new Jostle(people), there = people.filter(p => Math.abs(p.homeX-7) < .7); let least = 9, aside = 0;
  expect(there.length).toBeGreaterThan(4);
  for (const p of there) for (const q of p.near!.map(i => people[i])) {
    q.x = p.x-.3*Math.sign(7-p.homeX); q.z = p.z; // somebody else comes back right in front of them
    for (let i = 0; i < 3000 && !people.every(home); i++) {
      for (const o of people) updateSpectator(o,flat,1/60,null);
      jostle.step(flat);
      if (!home(p)) aside++;
      for (const o of there) if (o !== q) least = Math.min(least,off(o)-kept(o));
    }
    expect(people.filter(o => !home(o))).toEqual([]);
  }
  expect(aside).toBeGreaterThan(100);
  expect(least).toBeGreaterThanOrEqual(0);
});

test('a push in the corner of two walls takes nobody nearer to either', () => {
  const [p,q] = lay([crowd(0,-9,2,1)]), walls = [[.4,-2,.4,2,.1,2],[-1.932,.6536,1.532,-1.3464,.1,2]];
  Object.assign(p,{ x: 0, z: 0, homeX: 0, homeZ: 0, walls }); Object.assign(q,{ x: 0, z: .3, homeX: 0, homeZ: .8 });
  new Jostle([p,q]).step(flat);
  expect(Math.hypot(p.x-q.x,p.z-q.z)).toBeGreaterThan(.3);
  expect(.4-p.x).toBeGreaterThan(.399); expect(.5*p.x+Math.sqrt(.75)*p.z+.4).toBeGreaterThan(.399);
});

test('whoever runs from a car pushes nobody through the wall behind them, and nobody is left standing in anybody else', () => {
  let ran = 0, pictures = 0, most = 9, pushed = 0, through = 0;
  for (const [seed,x,hz] of [[1,.9,60],[1,2,60],[5,.9,60],[5,2,60],[35,1.5,60],[112,.9,20],[4,1.9,20]]) {
    const people = lay([crowd(0,-9,18,seed)],[],WALL), jostle = new Jostle(people), car = { pos: [x,0,90], vel: [0,0,-31] } as unknown as VehicleState, fled = new Set<Spectator>(); let least = 9;
    for (let frame = 0; frame < 45*hz; frame++) {
      car.pos[2] -= 31/hz;
      for (const p of people) updateSpectator(p,flat,1/hz,car.pos[2] > -200 ? car : null);
      const before = people.map(off); jostle.step(flat);
      for (const [i,p] of people.entries()) {
        if (off(p) !== before[i]) { pushed++; if (before[i] > 0 && off(p) < 0) through++; }
        if (p.escaping) { fled.add(p); ran++; } else if (home(p)) fled.delete(p);
        for (let j = i+1; j < people.length; j++) { const q = people[j]; least = Math.min(least,Math.hypot(p.x-q.x,p.z-q.z)/(p.scale+q.scale)); }
        if (!p.walls || fled.has(p)) continue;
        pictures++; most = Math.min(most,off(p)-kept(p));
      }
    }
    expect(least).toBeGreaterThan(.22);
    expect(people.filter(p => !home(p))).toEqual([]);
  }
  expect(ran).toBeGreaterThan(500);
  expect(pictures).toBeGreaterThan(5000);
  expect(most).toBeGreaterThanOrEqual(0);
  expect(pushed).toBeGreaterThan(300);
  expect(through).toBe(0);
});

test('whoever stands at the foot of some low steps runs into nobody on them, now or on the way home, and those up there stay where they are', () => {
  for (const seed of [1,2,3]) {
    const people = lay([crowd(0,-9,14,seed),crowd(0,-9,30,seed+100,{ floor: .5, d: 7.2, path: [7.2,0,0,7.2,0,-9] })]), up = people.filter(p => p.floor !== undefined), down = people.filter(p => p.floor === undefined);
    const jostle = new Jostle(people), car = { pos: [1,0,90], vel: [0,0,-31] } as unknown as VehicleState; let ran = 0, least = 9;
    for (let frame = 0; frame < 45*60; frame++) {
      car.pos[2] -= 31/60;
      for (const p of people) updateSpectator(p,flat,1/60,car.pos[2] > -200 ? car : null);
      jostle.step(flat);
      for (const p of down) { if (p.escaping) ran++; for (const q of up) least = Math.min(least,Math.hypot(p.x-q.x,p.z-q.z)/(p.scale+q.scale)); }
    }
    expect(ran).toBeGreaterThan(50);
    expect(least).toBeGreaterThan(.22);
    for (const p of up) expect(p.y).toBe(.5);
    expect(people.filter(p => !home(p))).toEqual([]);
  }
});
