/** A host and a guest meet over a bad line and race. Several games in this one process, with clocks that differ by far. */
import { expect, test } from 'bun:test';
import { POSE_BYTES, writePose } from '../../src/net/wire.ts';
import { vehicleState } from '../../src/shared/pose.ts';
import { badLine, BUILD, house, OTHER, race, until } from './pretend.ts';

badLine();
test('two meet, race and say goodbye', async () => {
  const { v, host, me, visit, there } = house(); await there(); expect(v.list()[0]).toMatchObject({ name: 7, build: BUILD, road: null, players: 1, seats: 2, driving: false });
  me.guest.send({ t: 'road', road: { stage: 3, back: true } }); const you = visit(); await until(() => you.got.party); expect(you.got.states).toEqual(['calling', 'on']); expect([me.got.you, you.got.you]).toEqual([0, 1]); expect(you.got.party!.road).toEqual({ stage: 3, back: true }); await until(() => v.list()[0]!.players === 2);
  await Bun.sleep(1200); const n = await race(me, you); expect(v.list()[0]!.driving).toBe(true); const { go } = me.got.party!; expect(Math.abs((go - me.guest.now()) - (go - you.guest.now()))).toBeLessThan(12); expect(Math.abs(me.guest.clock.ahead)).toBeLessThan(2);
  const pose = new ArrayBuffer(POSE_BYTES), car = vehicleState(); for (let i = 0; i < 120; i++) { me.guest.sendPose(writePose({ at: i, race: n, signals: 0, jump: 0, no: i }, car, pose)); you.guest.sendPose(writePose({ at: i, race: n, signals: 0, jump: 0, no: i + 1000 }, car, pose)); await Bun.sleep(4); } await Bun.sleep(150);
  for (const [p, from, first] of [[me, 1, 1000], [you, 0, 0]] as const) { expect(p.got.poses.length).toBeGreaterThan(105); expect([...p.got.from]).toEqual([from]); expect(Math.min(...p.got.poses)).toBeGreaterThanOrEqual(first); expect(new Set(p.got.poses).size).toBe(p.got.poses.length); }
  you.guest.send({ t: 'event', race: n, event: { type: 'splash', size: 1, pos: [1, 2, 3] } }); await until(() => me.got.events.length); expect(me.got.events).toEqual([[n, 1, { type: 'splash', size: 1, pos: [1, 2, 3] }]]); expect(you.got.events).toEqual([]);
  me.guest.send({ t: 'done', race: n, time: 81 }); you.guest.send({ t: 'done', race: n, time: 80.5 }); await until(() => [me, you].every(p => p.got.party!.phase === 'lobby')); expect(me.got.party!.seats.map(s => s!.wins)).toEqual([0, 1]); expect(you.got.party).toEqual(me.got.party);
  you.guest.close(); expect(you.guest.state).toBe('off'); await until(() => !me.got.party!.seats[1], 400); await until(() => v.list()[0]!.players === 1); void host;
}, 15_000);
test('another build is told which', async () => {
  const { me, visit, there } = house(); await there(); const you = visit({ build: OTHER }); await until(() => you.guest.state === 'build'); expect(you.guest.theirBuild).toBe(BUILD); await Bun.sleep(1200); expect(you.got.states).toEqual(['calling', 'build']); expect(me.got.party!.seats[1]).toBeNull();
}, 15_000);
test('a third one is told, and is in as soon as a place is free', async () => {
  const { visit, there } = house(); await there(); const you = visit(); await until(() => you.guest.state === 'on'); const third = visit({ name: 11 }); await until(() => third.guest.state === 'full'); you.guest.close(); await until(() => third.guest.state === 'on', 4000); expect(third.got.states).toEqual(['calling', 'full', 'on']); expect(third.got.you).toBe(1);
}, 15_000);
test('a table for five', async () => {
  const { me, visit, there } = house(BUILD, 5); await there(); const all = [0, 1, 2, 3].map(i => visit({ name: 20 + i })); await until(() => all.every(p => p.guest.state === 'on')); me.guest.send({ t: 'road', road: { stage: 0, back: false } }); await until(() => all.every(p => p.got.party!.road)); expect(new Set(all.map(p => p.got.you)).size).toBe(4);
  const n = await race(me, ...all); for (const p of [me, ...all]) p.guest.send({ t: 'done', race: n, time: 50 + p.got.you }); await until(() => all.every(p => p.got.party!.phase === 'lobby')); expect(all[0]!.got.party!.seats.map(s => s!.wins)).toEqual([1, 0, 0, 0, 0]);
}, 15_000);
test('the same page twice: the older one is somebody else from then on', async () => {
  const kept = new Map<string, string>(), before = globalThis.sessionStorage; (globalThis as { sessionStorage: unknown }).sessionStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  try {
    const { me, visit, there } = house(BUILD, 3); await there(); const key = kept.get('foc.party.key')!; expect(key.length).toBeGreaterThan(8);
    const one = visit(); await until(() => one.guest.state === 'on'); expect(one.got.you).toBe(1); expect(kept.get('foc.party.key')).not.toBe(key); // the host itself has that key: whoever comes with it is told it is taken
    const two = visit({ name: 12 }); await until(() => two.guest.state === 'on'); await until(() => one.got.states.length > 2 && one.guest.state === 'on', 4000); expect([one.got.you, two.got.you].sort()).toEqual([1, 2]); expect(me.got.you).toBe(0); expect(me.guest.state).toBe('on');
  } finally { (globalThis as { sessionStorage: unknown }).sessionStorage = before; }
}, 15_000);
test('rubbish on a line stops nothing, and a hundred times in a row ends it', async () => {
  const { v, me, visit, there } = house(); await there(); const you = visit(); await until(() => you.guest.state === 'on'); const home = v.home(); let said = '', gone = false;
  const line = v.exchange.call(note => home.knock(v.list()[0]!.id, note)); line.hear({ open() { for (const bad of ['', 'null', '5', '{', '{"t":"ready","on":true}', '{"t":"hello"}', '{"t":"bye"}']) line.say(bad); line.pose(new ArrayBuffer(POSE_BYTES)); line.pose(new ArrayBuffer(9)); }, word(t) { said += t; }, pose() {}, gone() { gone = true; } });
  await Bun.sleep(400); expect(said).toBe(''); expect(gone).toBe(false); expect(me.got.poses).toEqual([]); expect(me.got.party!.seats[1]!.here).toBe(true); for (let i = 0; i < 100; i++) line.say('nonsense'); await until(() => gone); expect(you.guest.state).toBe('on');
}, 15_000);
