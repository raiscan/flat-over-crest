import { expect, spyOn, test } from 'bun:test';
import { liveryOf } from '../../src/contracts.ts';
import { Burner } from '../../src/gfx/fx/burner.ts';
import { Room } from '../../src/gfx/shed/room.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Showroom } from '../../src/game/showroom.ts';
import { drape } from '../../src/gfx/shed/sheet.ts';
import { World } from '../../src/gfx/world.ts';
import { card, line, plugIn, rest, unplug } from './fakecard.ts';

test('nothing comes over the line for the shed and it never waits for scenery', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), road = r.g.program('the road', '', ''), before = line.asked.length;
    const room = new Room(r), hall = { things: [], veils: [], indoors: true };
    await room.build(hall, false, true);
    expect(line.asked.slice(before)).toEqual([]); expect(road.ready).toBe(false);
    const original = r.sky;
    r.visit(room.guest!, () => { expect(r.sky).not.toBe(original); expect(r.things).toContain(room); });
    expect(r.sky).toBe(original); expect(hall.things).toEqual([]); expect(hall.veils).toEqual([]);
  } finally { unplug(); }
});

test('a broad roof and a narrow overhang both hold up the cloth, even when turned', async () => {
  const panel = (x: number, y: number, z: number, half: number, length: number): Parameters<typeof drape>[0][number] => ({
    translation: [x,y,z], rotation: [0,Math.SQRT1_2,0,Math.SQRT1_2],
    parts: [{ material: 'paint', color: null, uv: null, normal: new Float32Array(12), index: new Uint32Array([0,1,2,0,2,3]),
      position: new Float32Array([-length,0,-half, length,0,-half, length,0,half, -length,0,half]) }],
  });
  const panels = [panel(.1,1.2,0,.8,1), panel(.5,1.75,-1.1,.045,1.13)];
  for (const low of [false,true]) {
    const { vertices: v, index } = await drape(panels,low);
    expect(v.every(Number.isFinite)).toBe(true); expect(index.length).toBeGreaterThan(1000); expect(index.every(i => i*8<v.length)).toBe(true);
    const near = (x: number, z: number) => {
      let height = -1;
      for (const i of index) if (Math.abs(v[i*8]-x)<.075 && Math.abs(v[i*8+2]-z)<.075) height = Math.max(height,v[i*8+1]);
      return height;
    };
    expect(near(-.27,.13)).toBeGreaterThan(1.2); expect(near(-.27,.13)).toBeLessThan(1.32);
    expect(near(.5,-1.94)).toBeGreaterThan(1.75); expect(near(.5,-1.94)).toBeLessThan(1.84);
    expect(near(-1.08,0)).toBeGreaterThan(0); expect(near(-1.08,0)).toBeLessThan(.1);
    expect(near(-.4,-1.94)).toBe(-1);
  }
});

test('the garage does not wait for the program that shows other cars in our paint and mirrors, nor does it draw with it', async () => {
  const world = new World(plugIn()), room = new Showroom(), mirrored = world.r.g.all.find(p => p.name === 'car:probe')!;
  try {
    world.apply({ ...DEFAULTS, car: 'vesper' }); world.resize(640,360); await world.prepare(() => {}); expect(world.r.g.all.find(p => p.name === 'car:g')!.ready).toBe(true);
    for (let i = 0; i < 20; i++) expect(world.garage(room.update(1/60,'vesper',i < 10 ? 'menu' : 'round',16/9,false,DEFAULTS.cars.vesper.fit,'gravel',0))).toBe(true);
    expect(mirrored.ready).toBe(false); // somebody who waits for it, or draws with it, makes it ready
  } finally { unplug(); }
}, 15000);

test('when this card cannot draw the shed the garage stays as it is, and no road waits for the shed any more', async () => {
  const world = new World(plugIn()), room = new Showroom(), { g } = world.r, make = g.program.bind(g), warn = spyOn(console,'warn').mockImplementation(() => {});
  try {
    world.apply({ ...DEFAULTS, car: 'knucklebone' }); world.resize(640,360); await world.prepare(() => {}); await world.carReady(true);
    await g.finishPrograms(); const before = g.asked;
    spyOn(g,'program').mockImplementation((name, vs, fs) => { const p = make(name, vs, fs); if (name === 'shed:dust') p.finish = () => { throw new Error('no dust on this card'); }; return p; });
    const draw = () => world.garage(room.update(1/60,'knucklebone','round',16/9,false,DEFAULTS.cars.vesper.fit,'gravel',0));
    room.shed('knucklebone',false); draw(); expect(g.asked).toBeGreaterThan(before);
    for (let i=0; i<100 && !warn.mock.calls.length; i++) await rest(5);
    expect(warn.mock.calls[0]?.[0]).toBe('Cannot light the shed'); expect(g.asked).toBe(before);
    await g.finishPrograms(); expect(draw()).toBe(true); expect(card.wrong).toEqual([]);
  } finally { warn.mockRestore(); unplug(); }
}, 15000);

test('the last choice stays hidden while fitting, a late arrival cannot start the wrong reveal', async () => {
  const world = new World(plugIn()), room = new Showroom();
  const draw = () => {
    const frame = room.update(1/60,'knucklebone','round',16/9,false,DEFAULTS.cars.vesper.fit,'gravel',0);
    world.garage(frame); return frame.shed?.pull;
  };
  try {
    world.apply({ ...DEFAULTS, car: 'knucklebone' }); world.resize(640,360); await world.prepare(() => {}); await world.carReady(true);
    room.shed('knucklebone',true); draw(); await rest(20); draw();
    expect(world.car.where.on).toBe(false);
    room.reveal('bull'); expect(draw()).toBe(0); await rest(60);
    expect(draw()).toBe(0); expect(world.car.where.on).toBe(false);
    world.apply({ ...DEFAULTS, car: 'bull' }); await world.carReady(true);
    expect(draw()).toBe(0); expect(world.car.where.on).toBe(false);
    for (let i=0; i<100 && !draw(); i++) await rest(5);
    expect(draw()).toBeGreaterThan(0); expect(world.car.where.on).toBe(true);
    room.shed('knucklebone',false); draw(); expect(world.car.where.on).toBe(false);
    room.shed(); draw(); expect(world.car.where.on).toBe(true); expect(card.wrong).toEqual([]);
  } finally { unplug(); }
}, 15000);

test('the two coats on one frame need separate sheets, and a late delivery cannot give the surprise away', async () => {
  const world = new World(plugIn()), room = new Showroom(), fit = spyOn(world.car,'underSheet'), fire = spyOn(Burner.prototype,'draw');
  const draw = () => {
    const frame = room.update(1/60, 'stilts', 'round', 16/9, false, DEFAULTS.cars.stilts.fit, 'gravel', 0);
    world.garage(frame); return frame.shed?.pull;
  };
  try {
    world.apply({ ...DEFAULTS, car: 'stilts' }); world.resize(640,360); await world.prepare(() => {}); await world.carReady(true);
    room.shed('stilts',true); draw();
    for (let i=0; i<160 && !fit.mock.calls.length; i++) { await rest(5); draw(); }
    expect(fit.mock.calls).toHaveLength(1);
    room.shed('stilts',true,false,true); draw(); // the old pickup still stands there
    expect(fit.mock.calls).toHaveLength(1); expect(world.car.where.on).toBeFalse();
    world.drive('stilts',true,{ ...liveryOf(DEFAULTS, 'stilts'), body: 'matador' }); await world.carReady(true); draw();
    expect(fit.mock.calls).toHaveLength(2); expect(world.car.where.on).toBeFalse();
    const panels = fit.mock.results[1]!.value as ReturnType<typeof world.car.underSheet>;
    expect(panels.some(n => n.parts.some(p => p.material === 'mirror'))).toBeTrue();
    room.reveal('stilts',true);
    for (let i=0; i<150 && !draw(); i++) await rest(5);
    expect(draw()).toBeGreaterThan(0); expect(world.car.where.on).toBeFalse();
    expect(fire).not.toHaveBeenCalled();
    const outside = [...world.r.veils];
    const cape = world.car.model!.panels.find(p => p.name === 'spring_cape')!.parts;
    const smallCape = () => world.car.underSheet().some(p => p.parts === cape);
    for (let i = 0; i < 71; i++) draw();
    expect(world.car.where.on).toBeTrue(); expect(smallCape()).toBeFalse();
    expect(fire).toHaveBeenCalled();
    expect(world.r.veils).toEqual(outside);
    for (let i = 0; i < 90; i++) draw();
    expect(smallCape()).toBeTrue();
    fire.mockClear();
    world.drive(null); room.shed('stilts',false); draw();
    expect(world.car.where.on).toBeFalse();
    await world.carReady(true); draw(); expect(world.car.where.on).toBeTrue(); expect(card.wrong).toEqual([]);
    expect(fire).not.toHaveBeenCalled();
  } finally { fire.mockRestore(); fit.mockRestore(); unplug(); }
}, 15000);
