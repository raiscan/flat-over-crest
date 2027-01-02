import { expect, test } from 'bun:test';
import { Surface, type CarId, type SimEvent, type SurfaceId } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { dt, fixture, gas } from './fixture';
import { slipAngle } from './measure';

const CARS = ['vesper','chaperone','pip'] as const, HELP = ['light','medium','strong'] as const; // driven by all four, by the back and by the front wheels

/** Throws the tail out on a flat plain, lets go of everything when it is `angle` degrees out, and then holds the stick at `after`, to the left below zero.
 * All in degrees to the left of where it came from: where the nose points at that moment, where nose and path point every half second from there, and where the car goes in the end. */
function thrown(id: CarId, help: typeof HELP[number], how: 'handbrake' | 'flick', speed: number, surface: SurfaceId, angle: number, after = 0) {
  const v = fixture(surface).vehicle(id), c = v.state, events: SimEvent[] = [], later: { nose: number; path: number }[] = [];
  v.setAids(LEVELS[help]); v.place(0,0,true,speed);
  let yaw = 0, nose = 0, t = 0, since = -1;
  for (; t < 9 && later.length < 6; t += dt) {
    const stick = since >= 0 ? after : t < .2 ? 0 : how === 'flick' && t < .65 ? .9 : -1;
    v.step(dt,gas(since >= 0 ? .8 : 0,stick,0,Number(how === 'handbrake' && since < 0 && t > .2)),events);
    yaw += c.angVel[1]*dt*180/Math.PI;
    if (since < 0 && slipAngle(c) >= angle) { since = t; nose = yaw; }
    if (since >= 0 && t-since >= (later.length+1)*.5) later.push({ nose:yaw, path:yaw-slipAngle(c) });
  }
  expect(later.length, `${id}, ${help}: the tail came out`).toBe(6);
  return { nose, later, leaves:later[5].path };
}

test('let go of the handbrake or out of a flick, the car leaves the way its nose points', () => {
  for (const id of CARS) for (const help of HELP) {
    const turn = thrown(id,help,'handbrake',16,Surface.Gravel,40), flick = thrown(id,help,'flick',22,Surface.Snow,24);
    expect(turn.leaves, `${id}, ${help}: handbrake`).toBeGreaterThan(turn.nose-2);
    expect(flick.leaves, `${id}, ${help}: flick`).toBeGreaterThan(flick.nose-3);
  }
});

test('from such a slide the stick still takes the nose back, and held into it the car tightens its line', () => {
  for (const id of CARS) for (const help of HELP) {
    const out = thrown(id,help,'handbrake',16,Surface.Gravel,40,.5), into = thrown(id,help,'handbrake',16,Surface.Gravel,40,-1);
    expect(out.later[1].nose, `${id}, ${help}: steered out of it`).toBeLessThan(out.nose-24);
    expect(into.later[3].path, `${id}, ${help}: held into it`).toBeGreaterThan(88);
  }
});

test('a slide that nobody asked for is held as tightly as ever', () => {
  for (const [help,most] of [['light',27],['medium',17],['strong',16]] as const) {
    const v = fixture().vehicle('chaperone'), c = v.state; let wide = 0;
    v.setAids(LEVELS[help]); v.place(0,0,true,15);
    for (let i = 0; i < 180; i++) { v.step(dt,gas(1,-1),[]); wide = Math.max(wide,slipAngle(c)); }
    expect(wide, help).toBeLessThan(most);
  }
});
