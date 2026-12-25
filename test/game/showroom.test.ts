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
