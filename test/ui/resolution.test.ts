import { expect, test } from 'bun:test';
import { shares } from '../../src/ui/fullscreen.ts';

test('the options offer resolutions people know, from four tenths of the screen up to all of it', () => {
  const on = (w: number, h: number) => shares(h).map(s => `${Math.round(w * s)}x${Math.round(h * s)}`);
  expect(on(1920, 1080)).toEqual(['768x432', '853x480', '1067x600', '1280x720', '1600x900', '1920x1080']);
  expect(on(3440, 1440)).toEqual(['1376x576', '1720x720', '2150x900', '2580x1080', '2867x1200', '3440x1440']);
  for (const h of [300, 768, 1289, 1440, 2160, 4320]) { const all = shares(h); expect(all[0]).toBe(0.4); expect(all.at(-1)).toBe(1); expect([...all].sort((a, b) => a - b)).toEqual(all); expect(new Set(all).size).toBe(all.length); }
});
