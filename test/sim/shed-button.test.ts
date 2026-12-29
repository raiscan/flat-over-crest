import { expect, test } from 'bun:test';
import { SHED, type ShedCar, type SimEvent, type Trick } from '../../src/contracts';
import { fixture, gas, run } from './fixture';

/** what says that a press has been taken */
const taken: Record<ShedCar, Trick> = { runnerbean: 'mop', royal: 'lean', potato: 'bounce', fishtank: 'fire', puddle: 'wheelie', margherita: 'pizza', longweekend: 'notch', fullenglish: 'sizzle', boilwash: 'spin', kettle: 'whistle', sidekick: 'push', piggyback: 'fly', dafter: 'steam', marketday: 'toss', greatgrandad: 'cap', centopiedi: 'wave', soupkitchen: 'dinner', secondwind: 'parp',
  soletrader: 'dash', collie: 'fetch', buspass: 'hare', stilts: 'jack', pogo: 'rearup', sixpence: 'crab' };

for (const id of SHED) test(`${id}: a button that is still down after being put back is no new press`, () => {
  const v = fixture().vehicle(id), down = { ...gas(.2), aero: true }, events: SimEvent[] = [];
  const tricks = () => events.filter(e => e.type === 'trick' && e.what === taken[id]).length;
  run(v, 12, gas(.2)); run(v, 12, down);
  // twice, because somebody may be put back while still being put back
  v.place(2, 0, false); run(v, 30, down, events); v.place(2, 0, false); run(v, 240, down, events);
  expect(tricks()).toBe(0);
  if (id === 'secondwind') run(v, 36, gas(0, 0, 1), events); // put some air in it first
  run(v, 2, gas(.2), events); run(v, 240, down, events);
  expect(tricks()).toBeGreaterThan(0);
});
