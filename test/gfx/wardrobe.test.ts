import { expect, test } from 'bun:test';
import { liveryOf } from '../../src/contracts.ts';
import { carPose } from '../../src/game/pose.ts';
import { Showroom } from '../../src/game/showroom.ts';
import type { Act } from '../../src/gfx/shed/index.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Guest } from '../../src/gfx/guest.ts';
import { World } from '../../src/gfx/world.ts';
import { card, line, plugIn, rest, unplug } from './fakecard.ts';

test('only fetch the chosen reader, leave the board in view on a change and dress the other player independently', async () => {
  const world = new World(plugIn()), board = { ...DEFAULTS, car: 'piggyback', coDriver: 'gran' } as const;
  try {
    world.apply({ ...DEFAULTS, coDriver: 'gran', car: 'knucklebone' }); world.resize(640, 360);
    await world.prepare(() => {}); await world.carReady(true);
    world.drive('piggyback', true); await world.carReady(true);
    expect(line.asked.filter(p => p.startsWith('onesies/'))).toEqual([]);
    const pig = world.car.model!;
    expect(pig.mate).toBe('rory'); expect(pig.index.has('ear_L')).toBe(true);
    world.apply(board);
    const gate = Promise.withResolvers<void>();
    line.before = p => p.startsWith('onesies/') ? gate.promise : undefined;
    world.drive(null); const changing = world.carReady(true);
    try {
      await rest(25); expect(world.car.model).toBe(pig);
      world.apply({ ...board, coDriver: 'off' });
    } finally { line.before = null; gate.resolve(); }
    await changing; expect(world.car.model).toBe(pig);
    world.apply(board); await world.carReady(true);
    const hen = world.car.model!;
    expect(hen.mate).toBe('gran'); expect(hen.index.has('ear_L')).toBe(false);
    expect(hen.index.has('suit_0')).toBe(true); expect(hen.names).toContain('russet'); expect(hen.names).not.toContain('rose');
    expect(new Set(line.asked.filter(p => p.startsWith('onesies/')))).toEqual(new Set(['gran.json', 'gran.glb', 'gran_lod1.glb', 'gran_lod2.glb'].map(p => 'onesies/' + p)));
    // Shed runs do not make record ghosts. Supply a bare pose to the renderer as a film or a test page can.
    const scene = new Showroom().scene; scene.ghost = carPose(); scene.car!.shed = [.24, 0, 1, 0]; scene.camera.mode = 'cockpit';
    world.car.update(scene);
    const ghost = world.car as unknown as { ghostOn: typeof hen; passenger: { act: Act } };
    expect(ghost.ghostOn).toBe(hen);
    expect(ghost.passenger.act.pose('suit_0', [0, 0, 0, 1], [0, 0, 0])!.at[1]).toBeGreaterThan(1);
    expect(ghost.passenger.act.headlamp!.at[1]).toBeLessThan(world.car.headlamp!.at[1] - .6);
    scene.car = null; scene.ghost.wheels[0].travel = .04; world.car.update(scene);
    expect(ghost.passenger.act.headlamp!.at[1]).toBeGreaterThan(1);
    const visitor = new Guest(world.r, world.car), look = { id: board.car, metal: board.metal, livery: liveryOf(board) };
    await visitor.load(look); expect(visitor.car.model!.of).toBeNull(); expect(visitor.car.model!.index.has('ear_L')).toBe(true);
    await visitor.load({ ...look, mate: 'gran' }); expect(visitor.car.model!.of).toBe(hen);
    await visitor.load(null); world.apply({ ...board, coDriver: 'off' }); await world.carReady(true);
    expect(world.car.model!.mate).toBe('rory'); world.car.update(scene);
    expect(ghost.ghostOn.mate).toBe('rory');
    // Even when our car changes, an independent ghost board wears the current choice.
    world.apply({ ...board, car: 'knucklebone' }); await world.carReady(true);
    scene.ghost.car = 'piggyback';
    for (let n = 0; n < 100; n++) { world.car.update(scene); if (ghost.ghostOn.id === 'piggyback') break; await rest(20); }
    expect(ghost.ghostOn.mate).toBe('gran'); await ghost.ghostOn.whole; await ghost.ghostOn.dry();
    expect(card.wrong).toEqual([]);
  } finally { unplug(); }
}, 10000);
