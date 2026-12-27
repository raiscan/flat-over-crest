import { expect, test } from 'bun:test';
import { Room } from '../../src/gfx/shed/room.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { line, plugIn, unplug } from './fakecard.ts';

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
