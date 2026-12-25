import { expect, test } from 'bun:test';
import { AIDS, CARS, HELP_LEVELS, type AidStep, type Aids } from '../../src/contracts';
import { aidsOf, LEVELS } from '../../src/shared/help';
import { feelOf, tuningFor } from '../../src/sim/tuning';

const steps = [0,1,2,3,4] as const, all = (n: AidStep) => Object.fromEntries(AIDS.map(a=>[a,n])) as Aids;

for (const id of CARS) test(`${id}: what the computer drives with, strong and full are what they were, and more help is never less`, () => {
  const t = tuningFor(id), {chassis:b,drive:d,steering:s} = t;
  const marks = (i: number) => ({abs:d.abs,tc:d.tc[i],yaw:s.yawHelp[i],slip:s.slipLimit[i],counter:s.counter[i],air:b.airAlign[i]});
  expect(feelOf(t,null)).toEqual({...marks(1),crawl:false,hold:0,ease:null,lift:1,pedals:false,lane:0});
  const crawl = d.rearShare===0; // only a car that is pulled by its front wheels may spin them at walking pace
  expect(feelOf(t,LEVELS.strong)).toEqual({...marks(2),crawl,hold:s.hold,ease:{from:.9,over:4,brakeFrom:1.05,brakeOver:6,most:.6},lift:1,pedals:false,lane:0});
  expect(feelOf(t,LEVELS.full)).toEqual({...marks(3),crawl,hold:0,ease:null,lift:0,pedals:true,lane:1});
  expect(feelOf(t,LEVELS.off)).toMatchObject({abs:0,tc:Infinity,yaw:0,counter:0,hold:0,ease:null,lift:0,pedals:false,lane:0});
  // every strength by itself
  const f = steps.map(n=>feelOf(t,all(n))), alone = steps.map(n=>feelOf(t,{...all(0),turning:n}).hold);
  for (let i=1; i<5; i++) {
    const less = f[i-1], more = f[i];
    expect(more.tc).toBeLessThan(less.tc); expect(more.yaw).toBeGreaterThan(less.yaw); expect(more.counter).toBeGreaterThan(less.counter);
    expect(more.air).toBeGreaterThan(less.air); expect(more.lane).toBeGreaterThan(less.lane); expect(alone[i]).toBeGreaterThan(alone[i-1]);
    if (i>1) { expect(more.slip).toBeLessThan(less.slip); expect(more.abs).toBeLessThanOrEqual(less.abs); }
    if (more.ease && less.ease) { expect(more.ease.from).toBeLessThan(less.ease.from); expect(more.ease.brakeFrom).toBeLessThan(less.ease.brakeFrom); expect(more.ease.most).toBeGreaterThan(less.ease.most); }
  }
});

test('no level gives less of any help than the one before, and custom is what the player set', () => {
  const levels = HELP_LEVELS.filter(l=>l!=='custom').map(l=>LEVELS[l]);
  levels.forEach((l,i)=>{ if (i) { for (const a of AIDS) expect(l[a]).toBeGreaterThanOrEqual(levels[i-1][a]); expect(l).not.toEqual(levels[i-1]); } });
  const aids = {...all(0),lane:3 as const};
  expect(aidsOf({help:'custom',aids})).toBe(aids); expect(aidsOf({help:'off',aids})).toBe(LEVELS.off);
});
