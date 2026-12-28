import { expect, test } from 'bun:test';
import { CAR_SPEC, SHED } from '../../src/contracts.ts';
import { Showroom, whole } from '../../src/game/showroom.ts';
import { roomFor } from '../../src/shared/shed.ts';

const room = new Showroom(), frame = (aspect = 16 / 9) => room.update(.05, 'vesper', 'round', aspect, false, { tyres: 'team', springs: 0, gears: 0, engine: 0 }, 'gravel', 0);

test('the whole machine clears the words, the edge of the picture and the walls on the way round', () => {
  for (const id of SHED) for (const aspect of [3 / 4, 4 / 3, 16 / 9, 3440 / 1440]) {
    room.shed(id, true);
    for (let i = 0; i < 900; i++) {
      const { pos } = frame(aspect).camera, [l, t, r, b] = room.box(aspect);
      if (l < .37 || t < (id === 'piggyback' ? .4 : .29) || r > .966 || b > .89 || Math.abs(pos[0]) > 5.26 * roomFor(id) || Math.abs(pos[2]) > 5.66 * roomFor(id)) throw new Error(`${id} at ${aspect}, picture ${i} has bounds ${[l, t, r, b]} from ${pos}`);
    }
  }
  room.shed();
});

test('everything stands under the beams, and only the trucks get a larger shed for that', () => {
  for (const id of SHED) { expect(whole(id).top, id).toBeLessThan(3.96 * roomFor(id)); expect(roomFor(id) > 1).toBe(CAR_SPEC[id].size[2] > 5); }
});

test('step back for the standing co-driver in the garage, then return to the helmet on the shelf', () => {
  for (const aspect of [3 / 4, 4 / 3, 16 / 9, 844 / 390, 32 / 9]) {
    room.shed('piggyback', false, true);
    expect(frame(aspect).shed?.standing).toBe(true);
    for (let i = 0; i < 900; i++) {
      frame(aspect);
      const [l, t, r, b] = room.box(aspect);
      if (l < .45 || t < .32 || r > .91 || b > .89) throw Error('The notes or the antlers meet the menu at ' + [aspect, i, l, t, r, b]);
    }
    room.shed('piggyback');
    expect(frame(aspect).shed?.standing).toBe(false); expect(room.box(aspect)[1]).toBeGreaterThan(.4);
  }
  room.shed();
});

test('the sheet waits for the right delivery, can come off again and can be skipped', () => {
  room.reveal('royal'); const late = frame().shed!;
  room.reveal('potato'); late.shown();
  for (let i = 0; i < 45; i++) { room.shed('potato', false); frame(); }
  expect(frame().shed?.pull).toBe(0); expect(room.revealing).toBe(true);
  frame().shed!.shown(); let dip = 0;
  for (let i = 0; i < 31; i++) { const car = frame().car!; dip = Math.min(dip, car.pos[1]); expect(car.pos[1] + car.wheels[0].travel).toBeCloseTo(0); }
  expect(dip).toBeLessThan(-.04); expect(room.revealing).toBe(false);
  room.reveal('potato'); const start = frame().camera.fov; room.scene.shed!.shown();
  for (let i=0; i<12; i++) frame();
  expect(room.scene.camera.fov).toBeGreaterThan(start);
  room.skip(); const end = frame(); expect(end.camera.cut).toBe(true); expect(end.shed!.pull).toBeUndefined();
  room.reveal('royal'); room.shed(); expect(frame().shed).toBeUndefined(); expect(room.revealing).toBe(false);
});
