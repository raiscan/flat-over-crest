import { expect, test } from 'bun:test';
import { Atlas } from '../../src/gfx/atlas/index.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { line, plugIn, unplug } from './fakecard.ts';

test('the club lights the model without waiting for the road or fetching any scenery', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), road = r.g.program('the road', '', ''), before = line.asked.length;
    await new Atlas(r).build(true);
    expect(road.ready).toBe(false);
    expect(line.asked.slice(before)).toEqual([]);
    await r.g.finishPrograms();
    expect(road.ready).toBe(true);
  } finally { unplug(); }
});
