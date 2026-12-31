/** What happens to a race together when the line breaks, falls silent, or the host has gone. */
import { expect, test } from 'bun:test';
import { trouble } from '../../src/net/line.ts';
import { badLine, house, race, until } from './pretend.ts';

badLine();
test('the line breaks and comes back', async () => {
  const { v, me, visit, there } = house(); await there(); me.guest.send({ t: 'road', road: { stage: 3, back: false } }); const you = visit(); await until(() => you.guest.state === 'on' && you.got.party!.road); const n = await race(me, you);
  v.cut(); await until(() => you.guest.state === 'calling'); await until(() => !me.got.party!.seats[1]!.here); await until(() => you.guest.state === 'on', 2000); await until(() => me.got.party!.seats[1]!.here); expect(you.got.you).toBe(1); expect(you.got.party!.race).toBe(n); expect(you.got.party!.phase).toBe('race'); expect(me.guest.state).toBe('on');
}, 15_000);
test('silence is no goodbye', async () => {
  const { visit, there } = house(); await there(); const you = visit({ patience: 1500 }); await until(() => you.guest.state === 'on'); trouble.delay = 7000; await Bun.sleep(3000); expect(you.got.states).toEqual(['calling', 'on']);
}, 15_000);
test('the host leaves: said, or simply gone', async () => {
  for (const said of [true, false]) {
    const { v, host, visit, there } = house(); await there(); const you = visit({ patience: 1500 }); await until(() => you.guest.state === 'on');
    if (said) { host.close(); const ms = await until(() => you.guest.state === 'left'); expect(ms).toBeLessThan(300); expect(v.list()).toEqual([]); } else { v.cut(true); expect(await until(() => you.guest.state === 'left', 4000)).toBeGreaterThan(1400); }
    await Bun.sleep(900); expect(you.got.states.at(-1)).toBe('left'); expect(you.got.party).not.toBeNull(); // the last one stays, for the picture behind it
  }
}, 20_000);
test('a game that is not there any more', async () => { const { v, me, visit, there } = house(); await there(); void me; v.cut(true); const you = visit({ patience: 1500 }); expect(await until(() => you.guest.state === 'silent', 4000)).toBeGreaterThan(1400); /* nobody ever answered: that is not a host who has left */ expect(you.got.states).toEqual(['calling', 'silent']); }, 15_000);
