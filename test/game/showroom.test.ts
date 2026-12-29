import { expect, test } from 'bun:test';
import { CAR_SPEC, CARS, type CarId, type Fit } from '../../src/contracts.ts';
import { Showroom, whole, type Look } from '../../src/game/showroom.ts';

const fit: Fit = { tyres: 'team', springs: 0, gears: 0, engine: 0 };
/** one visit, all the way round the car: the picture at the front, the widest the car ever gets in it, and the furthest the camera goes out */
function visit(id: CarId, look: Look, aspect: number) {
  const room = new Showroom(), first = room.update(0, id, look, aspect, false, fit, 'gravel', 0), front = room.box(aspect), pose = [...first.camera.pos, ...first.camera.back, first.camera.fov], most = [...front], out = [0, 0];
  for (let i = 0; i < 1300; i++) { const { pos } = room.update(1 / 30, id, look, aspect, false, fit, 'gravel', 0).camera; room.box(aspect).forEach((v, k) => { most[k] = k < 2 ? Math.min(most[k]!, v) : Math.max(most[k]!, v); }); out[0] = Math.max(out[0]!, Math.abs(pos[0])); out[1] = Math.max(out[1]!, Math.abs(pos[2])); }
  return { front, most, out, pose };
}

test('the parked board and the pig’s ears turn clear of the paint menu and caption', () => {
  for (const aspect of [4 / 3, 16 / 9, 844 / 390]) {
    const { most: [left, top, right, bottom] } = visit('piggyback', 'round', aspect);
    expect(left).toBeGreaterThan(.52); expect(top).toBeGreaterThan(.41);
    expect(right).toBeLessThan(.94); expect(bottom).toBeLessThan(.94);
  }
});

test('every car is in the picture with all it carries and all it pulls, and stays clear of the words', () => {
  for (const id of CARS) {
    const menu = visit(id, 'menu', 16 / 9), garage = visit(id, 'round', 16 / 9); for (const { front, most } of [menu, garage]) { expect(front[2]).toBeLessThan(.95); expect(most[2]).toBeLessThan(1); expect(front[0]).toBeGreaterThan(.4); }
    expect(menu.most[1]).toBeGreaterThan(.25); expect(garage.most[1]).toBeGreaterThan(.41); // above that the garage page has the car's name
  }
  expect(whole('bull').z[1]).toBeGreaterThan(3); expect(whole('dripper').top).toBeGreaterThan(CAR_SPEC.dripper.size[1]); expect(whole('vesper')).toEqual({ x: [-.885, .885], top: 1.39, z: [-2.175, 2.175] });
});

test('the camera never leaves the hall, on a narrow screen either', () => {
  for (const id of ['vesper', 'errand', 'dripper', 'bull'] as const) for (const look of ['menu', 'round', 'beside', 'stickers'] as const) for (const aspect of [16 / 9, 4 / 3, 3 / 4]) { const { out } = visit(id, look, aspect); expect(out[0]).toBeLessThan(11.3); expect(out[1]).toBeLessThan(12.3); }
});

test('ordinary cars are seen from where they always were', () => {
  const near = (id: CarId, look: Look, want: number[]) => visit(id, look, 16 / 9).pose.forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 6));
  near('vesper', 'menu', [-5.0908737, 1.18, -5.5754376, -0.8256958, -0.0277841, -0.563431, 0.68]); near('vesper', 'round', [-4.5901778, 1.62, -6.4296398, -0.7523649, 0.0249325, -0.6582746, 0.68]); near('errand', 'round', [-5.0840577, 1.87, -7.1214365, -0.7524893, 0.0170613, -0.6583834, 0.68]);
});

test('the window holds still while the car turns, and an old arrival cannot raise the blind', async () => {
  const room = new Showroom(), here: CarId[] = [];
  let release!: () => void;
  const world = { standing: 'vesper' as CarId, carReady: () => new Promise<void>(done => { release = done; }) };
  room.display('pip', world, () => here.push('pip'), []);
  room.display('vesper', world, () => here.push('vesper'), []);
  release(); await Promise.resolve(); expect(here).toEqual(['vesper']);
  const frame = () => room.update(0.1, 'vesper', 'beside', 16 / 9, false, fit, 'gravel', 0);
  const window = frame(), pose = [...window.camera.pos, ...window.camera.back], start = [...window.car!.quat];
  for (let i = 0; i < 70; i++) frame();
  expect(window.car!.quat).not.toEqual(start); expect([...window.camera.pos, ...window.camera.back]).toEqual(pose);
  room.close(); expect(frame().dealer).toBeUndefined(); expect(window.car!.quat).toEqual([0, 0, 0, 1]);
});

test('the turntable clears the makers, ticket and row of models, even with a horse in tow', () => {
  const room = new Showroom();
  for (const id of CARS) if (!CAR_SPEC[id].fan && !CAR_SPEC[id].soon) {
    room.display(id, { standing: id, carReady: async () => {} }, () => {}, []);
    for (const aspect of [16 / 9, 3440 / 1440]) {
      const bounds = [1, 1, 0, 0];
      for (let i = 0; i < 100; i++) {
        room.update(0.45, id, 'beside', aspect, false, fit, 'gravel', 0);
        room.box(aspect).forEach((v, k) => { bounds[k] = k < 2 ? Math.min(bounds[k], v) : Math.max(bounds[k], v); });
      }
      /* 568 of 1920 is the edge of the list, 1384 that of the ticket */ expect(bounds[0]).toBeGreaterThan(0.296); expect(bounds[1]).toBeGreaterThan(0.2);
      expect(bounds[2]).toBeLessThan(0.7208); expect(bounds[3]).toBeLessThan(0.75);
    }
  }
  room.close(); const scene = room.update(0, 'vesper', 'menu', 16 / 9, false, fit, 'gravel', 0);
  expect(scene.car!.pos).toEqual([0, 0, 0]);
});

test('the red cover waits for its truck, then the fire stays in the shed when the driver leaves', () => {
  const room = new Showroom();
  const draw = () => room.update(1 / 60, 'stilts', 'round', 16 / 9, false, fit, 'gravel', 0);
  room.shed('stilts', true, false, true);
  expect(draw().shed?.pull).toBe(-1); expect(draw().car?.shed).toBeUndefined();
  room.reveal('stilts', true);
  for (let j = 0; j < 120; j++) draw();
  expect(room.scene.shed!.pull).toBe(0);
  room.scene.shed!.shown();
  const rear = () => room.scene.camera.pos[2];
  expect(rear()).toBeLessThan(0);
  for (let j = 0; j < 29; j++) draw();
  expect(room.scene.car?.shed?.[2] ?? 0).toBe(0);
  for (let j = 0; j < 37; j++) draw();
  expect(room.scene.car?.shed?.[2]).toBeGreaterThan(.9);
  for (let j = 0; j < 88; j++) draw();
  expect(room.revealing).toBeTrue(); expect(rear()).toBeGreaterThan(0);
  for (let j = 0; j < 120; j++) draw();
  expect(room.revealing).toBeFalse(); expect(room.scene.car!.shed![2]).toBeGreaterThan(.9);
  room.shed('royal', true); const other = draw();
  expect(other.shed?.red).toBeFalse(); expect(other.car!.shed).toBeUndefined();
  room.reveal('royal'); room.scene.shed!.shown();
  for (let j = 0; j < 91; j++) draw();
  expect(room.revealing).toBeFalse(); expect(room.scene.car!.shed).toBeUndefined();
});

test('there is room for the flame at the side and the hem in front', () => {
  for (const ratio of [4 / 3, 16 / 9, 844 / 390]) {
    const room = new Showroom(); room.reveal('stilts', true); room.scene.shed!.shown();
    const draw = () => room.update(1 / 60, 'stilts', 'round', ratio, false, fit, 'gravel', 0);
    const point = (x: number, y: number, z: number) => {
      const { pos, right, up, back, fov } = room.scene.camera;
      const dot = (v: typeof pos) => (x - pos[0]) * v[0] + (y - pos[1]) * v[1] + (z - pos[2]) * v[2];
      const depth = -dot(back) * Math.tan(fov / 2);
      return [.5 + .5 * dot(right) / depth / ratio, .5 - .5 * dot(up) / depth];
    };
    draw();
    expect(point(-1.33, 0, -3.26)[1]).toBeLessThan(.98);
    expect(point(1.3, 3.26, -2.93)[0] - point(-1.3, 3.26, -2.93)[0]).toBeLessThan(-.1);
    for (let i = 1; i < 240; i++) {
      draw();
      if (i > 105 && i % 10 === 0) expect(point(0, 3.16, 7.1)[0]).toBeLessThan(.99);
    }
  }
});
