import { beforeAll, describe, expect, test } from 'bun:test';
import { CIRCUITS, Hit, Surface, type CarId, type Controls, type Ground, type SimEvent, type StageData } from '../../src/contracts.ts';
import { GRID } from '../../src/game/field.ts';
import { FORGOTTEN, fork, Laps } from '../../src/game/laps.ts';
import { Rescue, offLimits } from '../../src/game/rescue.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { heatOf, isShut, sharpest } from '../../src/stage/circuit.ts';
import { TRACKS, createGround, generateStage } from '../../src/stage/index.ts';
import { layOut, Motion } from '../../src/gfx/props/layout.ts';
import { LATER, type Later } from '../../src/stage/places.ts';

const UP = 90, SNOW: readonly string[] = ['globe'];
const hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel as number, wet: 0, s: 0, d: 0 } as Parameters<Ground['sample']>[2];

test('every circuit has its road, in the order in which they are driven', () => { expect(TRACKS.map(t => t.place)).toEqual([...CIRCUITS]); expect(TRACKS.map(t => t.id)).toEqual(CIRCUITS.map(p => p + '-1')); });

for (const spec of TRACKS) describe(spec.name, () => {
  const { plan, route } = (LATER[spec.place as keyof typeof LATER] as Later).circuit!, { from, to, out, half: lane, ease } = plan.joker, L = plan.length, snow = SNOW.includes(spec.place), side = out < 0 ? -1 : 1;
  let stage: StageData, ground: Ground; beforeAll(async () => { stage = await generateStage(spec); ground = createGround(stage); }, 60000);

  /** the computer drives so many laps and takes the longer way in this one (0: never) */
  const race = (car: CarId, when: number, laps = plan.laps) => {
    const v = createVehicle(stage, ground, car), c = v.state, main = createBot(stage, 0.92, car), aside = createBot({ ...stage, road: stage.joker! }, 0.92, car), rules = new Laps(stage), times: number[] = [0]; let t = 0, wide = 0, back = 0, air = 0;
    v.setAutoGears(true); v.place(0, 0); while (c.s < laps * L && t < 400) {
      const q = c.s % L, long = Math.floor(c.s / L) + 1 === when && q > from - 45 && q < to + 10, was = c.s; v.step(1 / 240, (long ? aside : main).control(c, 1 / 240), []); t += 1 / 240; back = Math.max(back, was - c.s); wide = Math.max(wide, Math.abs(c.d)); if (!long) air = Math.max(air, c.airTime); if (rules.step(c) === 'lap') times.push(t);
    }
    if (times.length === laps) times.push(t); return { rules, wide, back, air, laps: times.slice(1).map((x, i) => x - times[i]!) };
  };

  test('its laps are one road that lies on itself, and the picture has it once', () => {
    const { road, once } = stage; expect(road.length).toBe(plan.laps * L); expect(road.lap).toBe(L); expect(once!.length).toBe(L); expect(stage.splits).toEqual(Array.from({ length: plan.laps - 1 }, (_, i) => (i + 1) * L));
    for (const s of [0, 137, 584, 899]) for (const lap of [1, 2, 3]) for (const a of ['x', 'y', 'z', 'k', 'halfL'] as const) expect(Math.abs(road[a][s + UP]! - road[a][s + UP + lap * L]!)).toBeLessThan(1e-3);
    expect(Math.abs(once!.y[UP]! - once!.y[UP + L]!)).toBeLessThan(1e-3); let turn = 0; for (let i = 1; i < road.count; i++) turn = Math.max(turn, Math.abs(road.psi[i]! - road.psi[i - 1]!)); expect(turn).toBeLessThan(0.12);
  });

  test('five cars have room at the start, before the first corner and after the last, and between two parts of the lap', () => {
    const { x, z } = stage.once!, f = route.features, loose = plan.loose.reduce((n, [a, b]) => n + b - a, 0) / L; expect(Math.abs(L - 1000)).toBeLessThanOrEqual(60); expect(plan.grid).toBeGreaterThanOrEqual(6.6);
    expect(f[0]!.s0).toBeGreaterThan(90); expect(f[0]!.s0).toBeLessThan(150); expect(L - f[f.length - 1]!.s1).toBeGreaterThan(100); expect(loose).toBeGreaterThan(0.35); expect(loose).toBeLessThan(0.65);
    let near = 1e9; for (let i = 0; i < L; i += 3) for (let j = i + 60; j < L; j += 3) { const along = Math.min(j - i, L - j + i), d = Math.hypot(x[i + UP]! - x[j + UP]!, z[i + UP]! - z[j + UP]!); if (along > Math.max(70, d * 1.8)) near = Math.min(near, d); } expect(near).toBeGreaterThan(35);
  });

  test('part of it is hard and part is loose, for the wheels as for the eye; the longer way is loose and belongs to nobody else', () => {
    const at = (r: StageData['road'], s: number) => ground.sample(r.x[s + UP]!, r.z[s + UP]!, hit).surface, earth = plan.earth ?? Surface.Gravel, wet: number[] = [Surface.Water, Surface.Mud, Surface.Wood];
    expect(at(stage.road, 40)).toBe(stage.once!.surface[40 + UP] as 0); for (const [a, b, what] of plan.loose) expect([what, Surface.Mud] as number[]).toContain(at(stage.road, Math.round((a + b) / 2)));
    for (let s = from + ease; s < to - ease; s += 5) { if (stage.crossing && Math.abs(s - stage.crossing.lane) < 45) continue; /* test/game/crossing.test.ts */ const i = s + UP, what = at(stage.joker!, s); if (what !== earth && !wet.includes(what)) throw new Error(`the longer way is made of ${what} at ${s}`); expect(Math.hypot(stage.joker!.x[i]! - stage.road.x[i]!, stage.joker!.z[i]! - stage.road.z[i]!)).toBeGreaterThan(plan.half + lane + 4); }
    expect(1 / sharpest({ x: stage.joker!.x.slice(from + UP, to + UP), z: stage.joker!.z.slice(from + UP, to + UP), psi: stage.joker!.psi.slice(from + UP, to + UP), count: to - from })).toBeGreaterThan(11);
  });

  test('a lap takes a minute or less, the car flies once, the longer way costs two to six seconds and counts once, and whoever forgets it pays ten', () => {
    for (const car of ['vesper', 'pip'] as const) {
      const without = race(car, 0, 3), with_ = race(car, 2, 3); expect(without.laps).toHaveLength(3); expect(without.rules.jokers).toBe(0); expect(without.rules.penalty).toBe(FORGOTTEN); expect(with_.rules.jokers).toBe(1); expect(with_.rules.penalty).toBe(0);
      const cost = with_.laps[1]! - without.laps[1]!; expect(cost).toBeGreaterThan(2); expect(cost).toBeLessThan(6); expect(Math.abs(with_.laps[2]! - without.laps[2]!)).toBeLessThan(0.25);
      if (car === 'vesper') { expect(without.laps[1]).toBeGreaterThan(50); expect(without.laps[1]).toBeLessThan(snow ? 66 : 58); expect(without.air).toBeGreaterThan(0.5); expect(without.air).toBeLessThan(1); expect(cost).toBeGreaterThan(2.5); expect(cost).toBeLessThan(5.5); }
      for (const r of [without, with_]) { expect(r.wide).toBeLessThan(3); expect(r.back).toBeLessThan(2); }
    }
  }, 60000);

  test('nothing solid stands on the road or on the longer way, and a board says where it goes off', () => {
    const { circles, segments } = stage.colliders, clear = (r: StageData['road'], x: number, z: number) => { let d = 1e9; for (let i = UP; i < UP + L; i++) d = Math.min(d, Math.hypot(r.x[i]! - x, r.z[i]! - z) - (r === stage.joker && r.x[i] !== stage.road.x[i] ? r.halfL[i]! : Math.min(stage.road.halfL[i]!, stage.road.halfR[i]!))); return d; };
    for (let i = 0; i < circles.length; i += 5) for (const r of [stage.road, stage.joker!]) expect(clear(r, circles[i]!, circles[i + 1]!) - circles[i + 2]!).toBeGreaterThan(0.2);
    for (let i = 0; i < segments.length; i += 7) for (const q of [0, 0.5, 1]) for (const r of [stage.road, stage.joker!]) expect(clear(r, segments[i]! + (segments[i + 2]! - segments[i]!) * q, segments[i + 1]! + (segments[i + 3]! - segments[i + 1]!) * q) - segments[i + 4]!).toBeGreaterThan(0.2);
    const boards = stage.props.filter(p => p.type === (side > 0 ? 'joker_R' : 'joker_L')); expect(boards.length).toBeGreaterThan(1); expect(boards[0]!.s).toBeLessThan(from); expect(stage.props.filter(p => p.type === 'tyres').length).toBeGreaterThan(20); expect(stage.props.filter(p => p.type === 'stand').length).toBe(2);
  });

  test('whoever has the car do the rest is not taken round the longer way because somebody has pushed them towards it', () => {
    const v = createVehicle(stage, ground, 'pip'), c = v.state; v.setAids(LEVELS.full); v.setAutoGears(true); v.place(from + 14, side * 2); let t = 0, aside = 0; for (; t < 40 && c.s < to + 20; t += 1 / 120) { v.step(1 / 120, { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []); if (c.joker) aside++; } expect(c.s).toBeGreaterThan(to); expect(aside).toBe(0);
  });

  test('nothing grows on the longer way, and nothing stands right before the boards that show it', () => {
    const { joker, road } = stage, grown: string[] = []; for (const g of stage.scatter) for (let i = 0; i < g.count; i++) for (let s = from + UP; s < to + UP; s++) if (joker!.x[s] !== road.x[s] && Math.hypot(joker!.x[s]! - g.data[i * 8]!, joker!.z[s]! - g.data[i * 8 + 2]!) < lane - 0.2) { grown.push(g.kind); break; } expect(grown).toEqual([]);
    for (const b of stage.props.filter(p => /^(joker|crossing)/.test(p.type))) for (const p of stage.props) { const x = p.x - b.x, z = p.z - b.z, before = -x * Math.sin(b.yaw) - z * Math.cos(b.yaw); if (p !== b && !/^(tyres|stripes|garland|glow)/.test(p.type) && before > 0.2 && before < 6) expect([p.type, Math.abs(x * Math.cos(b.yaw) - z * Math.sin(b.yaw)) > 0.8]).toEqual([p.type, true]); }
  });

  test('the five cars at the line stand on the road, with nothing solid near them', () => {
    const { road, colliders: { circles, segments } } = stage; for (const [s, d] of GRID) { const i = s + UP, x = road.x[i]! + Math.cos(road.psi[i]!) * d, z = road.z[i]! - Math.sin(road.psi[i]!) * d; expect(Math.min(road.halfR[i]! - d, road.halfL[i]! + d)).toBeGreaterThan(2);
      let near = 1e9; for (let q = 0; q < circles.length; q += 5) near = Math.min(near, Math.hypot(circles[q]! - x, circles[q + 1]! - z) - circles[q + 2]!); for (let q = 0; q < segments.length; q += 7) { const [ax, az, bx, bz, r] = segments.slice(q, q + 5) as unknown as [number, number, number, number, number], u = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1))); near = Math.min(near, Math.hypot(ax + (bx - ax) * u - x, az + (bz - az) * u - z) - r); } expect(near).toBeGreaterThan(3); }
  });

  test('whoever only holds "go" and has the car do the rest is taken the longer way, once, and is not punished', () => {
    const v = createVehicle(stage, ground, 'vesper'), c = v.state, rules = new Laps(stage), in_: number[] = []; let t = 0; v.setAids(LEVELS.full); v.setAutoGears(true); v.place(1, 0);
    while (c.s < stage.road.length && t < 400) { v.turnOff(rules.due(c)); v.step(1 / 240, { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []); t += 1 / 240; if (rules.step(c) === 'joker') in_.push(rules.lap); }
    expect(t).toBeLessThan(snow ? 340 : 300); expect(in_).toEqual([2]); expect(rules.penalty).toBe(0);
  }, 60000);

  // ---- the heat: one lap, and nobody may go the longer way
  /** the gaps in the rows of barriers, for somebody who drives along the longer way at this end: metres from its middle where one would get through without touching any */
  const gaps = (end: 'in' | 'out') => {
    const { segments: w } = stage.shut!, j = stage.joker!, out: number[] = [];
    for (let d = -lane - 0.3; d <= lane + 0.3; d += 0.3) { let hit = false; for (let q = end === 'in' ? from + 4 : to - 4; !hit && (end === 'in' ? q < from + ease + 8 : q > to - ease - 8); q += end === 'in' ? 0.5 : -0.5) { const i = Math.round(q) + UP, x = j.x[i]! + Math.cos(j.psi[i]!) * d, z = j.z[i]! - Math.sin(j.psi[i]!) * d; for (let k = 0; k < w.length && !hit; k += 7) { const ax = w[k]!, az = w[k + 1]!, dx = w[k + 2]! - ax, dz = w[k + 3]! - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); hit = Math.hypot(ax + dx * u - x, az + dz * u - z) < 0.9 + w[k + 4]!; } } if (!hit) out.push(d); } return out;
  };
  test('in a heat the longer way is shut at both ends, and every board that speaks of it is crossed out; a final knows nothing of it', () => {
    const heat = heatOf(stage), { shut } = stage; expect(isShut(stage)).toBe(false); expect(isShut(heat)).toBe(true); expect(heat.road.length).toBe(L); expect(heat.whole).toBe(stage.road.length); expect(heat.splits).toEqual([]); expect(heat.joker).toBeUndefined(); expect(heat.crossing).toBeUndefined(); expect(fork(heat)).toBeNull();
    expect(gaps('in')).toEqual([]); expect(gaps('out')).toEqual([]); expect(shut!.props.filter(p => p.type === 'tape').length).toBe(stage.crossing ? 4 : 2); expect(shut!.props.filter(p => /^block/.test(p.type)).length).toBeGreaterThan(11);
    const boards = stage.props.filter(p => /^(joker_.|crossing)$/.test(p.type)), crosses = shut!.props.filter(p => p.type === 'shut'); expect(crosses.map(p => [p.x, p.y, p.z, p.yaw])).toEqual(boards.map(p => [p.x, p.y, p.z, p.yaw])); expect(boards.length).toBeGreaterThan(1);
    expect(stage.props.some(p => /^(shut|block)/.test(p.type))).toBe(false); for (let i = 6; i < stage.colliders.segments.length; i += 7) expect(stage.colliders.segments[i]).not.toBe(Hit.Block); expect(heat.colliders.segments.length - stage.colliders.segments.length).toBe(shut!.segments.length); expect(heat.colliders.circles).toBe(stage.colliders.circles);
    for (let i = 0; i < shut!.segments.length; i += 7) for (const q of [0, 1]) { let d = 1e9; for (let s = UP; s < UP + L; s++) d = Math.min(d, Math.hypot(stage.road.x[s]! - shut!.segments[i + q * 2]!, stage.road.z[s]! - shut!.segments[i + q * 2 + 1]!) - Math.max(stage.road.halfL[s]!, stage.road.halfR[s]!)); expect(d).toBeGreaterThan(1); } // whoever stays on the road touches none of it
  });

  test('what shuts it comes last in the picture, so that it can be left out, and nothing of it moves but the tape', () => {
    const { props, shut } = layOut(stage, ground), last = props.slice(shut); expect(shut).toBe(layOut({ ...stage, shut: undefined }, ground).props.length); expect(new Set(last.map(p => p.model))).toEqual(new Set(['block0', 'block1', 'stake', 'tape', 'shut']));
    for (const p of last) expect([p.model, p.mode]).toEqual([p.model, p.model === 'tape' ? Motion.Tape : Motion.Still]); // by the sea the cross once lay on the waves like a boat, and rocked through its board
    const boards = props.filter(p => /^(joker_.|crossing)$/.test(p.model)), crosses = last.filter(p => p.model === 'shut'); expect(crosses.map(p => [p.x, p.y, p.z, p.yaw])).toEqual(boards.map(p => [p.x, p.y, p.z, p.yaw])); expect(crosses.map(p => p.sx)).toEqual(boards.map(p => p.model === 'crossing' ? 0.56 : 1));
  });

  test('a heat is one lap: nobody pays for a joker, no help wants to turn off, and the computer stays on the road and touches nothing', () => {
    const heat = heatOf(stage); for (const help of [false, true]) {
      const v = createVehicle(heat, ground, 'vesper'), c = v.state, bot = createBot(heat, 0.92), rules = new Laps(heat), events: SimEvent[] = [], go: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }; let t = 0, wide = 0, due = false, news = 0; if (help) v.setAids(LEVELS.full); v.setAutoGears(true); v.place(1, 0);
      while (c.s < heat.road.length && t < 120) { due ||= rules.due(c); v.turnOff(rules.due(c)); v.step(1 / 240, help ? go : bot.control(c, 1 / 240), events); t += 1 / 240; wide = Math.max(wide, Math.abs(c.d)); if (rules.step(c)) news++; expect(c.joker).toBeFalsy(); }
      expect(c.s).toBeGreaterThanOrEqual(L); expect(t).toBeLessThan(snow ? 86 : 76); expect(wide).toBeLessThan(4); expect([rules.of, rules.lap, rules.jokers, rules.penalty, due, news]).toEqual([1, 1, 0, 0, false, 0]); expect(events.filter(e => e.type === 'impact' && e.kind === Hit.Block)).toHaveLength(0);
    }
  }, 60000);

  test('whoever drives into the barriers gets through them, slower, is fetched back onto the road before long, and never sticks', () => {
    const heat = heatOf(stage), line = createBot({ ...stage, road: stage.joker! }, 0.92, 'vesper'); for (const slow of [false, true]) {
      const v = createVehicle(heat, ground, 'vesper'), c = v.state, events: SimEvent[] = [], rescue = new Rescue(), still: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, own = { ...c }; v.setAutoGears(true); v.place(from - 30, 0, true, slow ? 0 : 14); let t = 0, fetched = 0, met = 0, before = 0;
      for (; t < 40 && !fetched; t += 1 / 120) { // along the longer way, as if it were open: where that is from here it has to be told, for in a heat nobody else knows
        const j = stage.joker!; let i = Math.round(c.s) + UP, d = 1e9; for (let q = from + UP - 40; q < to + UP; q++) { const e = (j.x[q]! - c.pos[0]) ** 2 + (j.z[q]! - c.pos[2]) ** 2; if (e < d) { d = e; i = q; } } const dx = c.pos[0] - j.x[i]!, dz = c.pos[2] - j.z[i]!, psi = j.psi[i]!; Object.assign(own, c, { s: i - UP - (dx * Math.sin(psi) + dz * Math.cos(psi)), d: dx * Math.cos(psi) - dz * Math.sin(psi), joker: true });
        const k = line.control(own, 1 / 120); if (slow && c.speed > 3) { k.throttle = 0; k.brake = 0.2; } events.length = 0; before = c.speed; v.step(1 / 120, k, events); if (events.some(e => e.type === 'impact' && e.kind === Hit.Block) && !met) { met = t || 1; expect(c.speed).toBeLessThan(before); }
        if (rescue.step(c, k, heat.road, ground, 1 / 120, offLimits(heat, c)) !== 'no') { fetched = t; expect(offLimits(heat, c)).toBe(true); v.place(Math.max(from, c.s)); }
      }
      expect(met).toBeGreaterThan(0); expect(fetched).toBeGreaterThan(met); expect(fetched - met).toBeLessThan(slow ? 14 : 7); expect(Math.abs(c.d)).toBeLessThan(1); expect(offLimits(heat, c)).toBe(false); for (let i = 0; i < 60; i++) v.step(1 / 120, still, []); expect(Math.abs(c.d)).toBeLessThan(2);
    }
    const c = { s: (from + to) / 2, d: side * 14 }; expect(offLimits(stage, c)).toBe(false); expect(offLimits(heat, { ...c, s: from - 5 })).toBe(false); expect(offLimits(heat, { ...c, s: to + 5 })).toBe(false); if (!stage.crossing) expect(offLimits(heat, { ...c, d: -side * 14 })).toBe(false);
  }, 60000);

  if (spec.place === 'soggy') test('the longer way goes through the duck pond', () => { expect(ground.sample(stage.joker!.x[205 + UP]!, stage.joker!.z[205 + UP]!, hit).surface).toBe(Surface.Water); expect(stage.props.filter(p => p.type === 'duck').length).toBeGreaterThan(3); });
  if (spec.place === 'moose') test('the longer way goes round the barn, and a moose looks on', () => { const barn = stage.props.find(p => p.type === 'barn')!; expect(barn.s).toBeGreaterThan(from); expect(barn.s).toBeLessThan(to); expect(barn.d * side).toBeGreaterThan(plan.half); expect(barn.d * side).toBeLessThan(Math.abs(out) - lane); expect(stage.props.some(p => p.type === 'moose')).toBe(true); });
  if (spec.place === 'turnip') test('lanterns hang over the longer way, and stalls stand round the largest turnip', () => {
    const lines = stage.props.filter(p => p.type === 'own:lamp_line'), over = lines.filter(p => { let near = 1e9; for (let i = from + UP; i < to + UP; i++) near = Math.min(near, Math.hypot(stage.joker!.x[i]! - (p.path![0]! + p.path![3]!) / 2, stage.joker!.z[i]! - (p.path![2]! + p.path![5]!) / 2)); return near < 1; });
    expect(over.length).toBeGreaterThan(5); expect(stage.props.filter(p => p.type === 'turnip')).toHaveLength(1); expect(stage.props.filter(p => /^stall/.test(p.type)).length).toBeGreaterThan(5);
  });
  if (spec.place === 'globe') test('the longer way goes in at one door of the workshop and out at the other: a floor of boards, walls on both sides, nothing in the doors', () => {
    const shop = stage.props.find(p => p.type === 'workshop')!, c = Math.cos(shop.yaw), s = Math.sin(shop.yaw), walls: number[] = [], { segments: w } = stage.colliders; for (let i = 0; i < w.length; i += 7) { const x = (w[i]! + w[i + 2]!) / 2 - shop.x, z = (w[i + 1]! + w[i + 3]!) / 2 - shop.z; if (Math.hypot(x, z) < 6 && w[i + 6] === Hit.Building) walls.push(x * c - z * s); }
    expect(walls.sort((a, b) => a - b).map(Math.round)).toEqual([-5, 5]); for (const v of [-7, 0, 7]) for (const u of [-3.5, 0, 3.5]) { const on = ground.sample(shop.x + c * u + s * v, shop.z - s * u + c * v, hit); expect(on.surface).toBe(Surface.Wood); expect(Math.abs(on.y - shop.y)).toBeLessThan(0.08); }
    expect(stage.props.filter(p => p.type === 'star')).toHaveLength(1);
  });
  if (spec.place === 'globe') test('whoever lands behind the bank of snow finds a gap in it, but not outside a bend', () => {
    const { once } = stage, { segments: w } = stage.colliders, shut = (s: number, e: number) => { const i = s + UP, d = e * ((e < 0 ? once!.halfL : once!.halfR)[i]! + 1.55), x = once!.x[i]! + Math.cos(once!.psi[i]!) * d, z = once!.z[i]! - Math.sin(once!.psi[i]!) * d; for (let q = 0; q < w.length; q += 7) if (w[q + 6] === Hit.SnowBank && Math.hypot((w[q]! + w[q + 2]!) / 2 - x, (w[q + 1]! + w[q + 3]!) / 2 - z) < 3.2) return true; return false; };
    for (const e of [-1, 1]) { let gaps = 0, was = true; for (let s = 0; s < L; s += 2) { const now = shut(s, e); if (was && !now) gaps++; was = now; } expect(gaps).toBeGreaterThan(8); } for (const b of route.features) { const middle = Math.round((b.s0 + b.s1) / 2); if (middle > to || middle < from) expect(shut(middle, b.dir)).toBe(true); }
  });
  if (spec.place === 'kettle') test('the road runs round a crater with lava in it, and the longer way round a geyser, on the other side of the road', () => {
    const lava = stage.props.find(p => p.type === 'lava')!, near = (r: StageData['road'], x: number, z: number, a = 0, b = L) => { let d = 1e9; for (let i = a + UP; i < b + UP; i++) d = Math.min(d, Math.hypot(r.x[i]! - x, r.z[i]! - z)); return d; }; let least = 1e9; for (let i = 0; i < lava.path!.length; i += 3) least = Math.min(least, near(stage.road, lava.path![i]!, lava.path![i + 2]!) - lava.wide![i / 3 * 2]!);
    expect(least).toBeGreaterThan(40); expect(ground.sample(lava.path![0]!, lava.path![2]!, hit).surface).toBe(Surface.DeepWater); const g = stage.props.find(p => p.type === 'geyser')!; expect(near(stage.joker!, g.x, g.z, from, to)).toBeGreaterThan(lane + 3); expect(near(stage.joker!, g.x, g.z, from, to)).toBeLessThan(20); expect(stage.crossing!.road).toBeGreaterThan(from); expect(stage.crossing!.road).toBeLessThan(to);
  });
  if (spec.place === 'croc') test('the longer way leads over planks, water is on both sides of them, and nobody with teeth lies in the way', () => {
    const { joker, props } = stage, planks = props.filter(p => p.type === 'planks'), crocs = props.filter(p => p.type === 'beast:croc'); expect(planks.length).toBeGreaterThan(10); expect(crocs.length).toBeGreaterThan(4);
    for (const p of planks) { const on = ground.sample(p.x, p.z, hit); expect(on.surface).toBe(Surface.Wood); expect(Math.abs(on.y - p.y)).toBeLessThan(0.06); const c = Math.cos(p.yaw), s = Math.sin(p.yaw); for (const d of [-6.8, 6.8]) if (Math.abs(p.s - planks[6]!.s) < 4) expect(ground.height(p.x + c * d, p.z - s * d)).toBeLessThan(p.y - 0.3); }
    for (const b of crocs) for (let i = from + UP; i < to + UP; i++) expect(Math.hypot(joker!.x[i]! - b.x, joker!.z[i]! - b.z)).toBeGreaterThan(lane + 2.5);
  });
});
