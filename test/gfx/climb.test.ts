import { expect, test } from 'bun:test';
import { hillPost } from '../../src/gfx/climb.ts';
import { HILLS, room, shelf } from '../../src/shared/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { Tracks, TRACK_SIZE } from '../../src/gfx/fx/tracks.ts';
import type { Renderer } from '../../src/gfx/renderer.ts';

test('the same picture keeps the grooves up the whole hill, and no stroke joins one try to the next', () => {
  let clears = 0, stamps = 0;
  const rect: number[][] = [];
  const program = { use() { return this; }, f() { return this; } };
  const g = {
    program: () => program, target() {}, texture() {}, setTarget() {}, blend() {}, depth() {}, cull() {}, scissor() {},
    clearColor() { clears++; }, drawEmpty() { stamps++; },
  };
  const tracks = new Tracks({ g, main: { set4: (_: string, ...args: number[]) => rect.push(args) } } as unknown as Renderer);
  const roll = (s: number) => { tracks.begin(2, -s, 0); tracks.mark(2, 2, -s, s, .15, 1, 0, 0, 0); tracks.end(); };
  tracks.stage(146);
  roll(0); roll(1); roll(143); roll(144);
  expect(stamps).toBe(2); expect(clears).toBe(1);
  expect(rect[0]).toEqual(rect.at(-1)!); expect(1 / rect[0][2]).toBeGreaterThan(146);
  tracks.clear(); roll(145); roll(0);
  expect(stamps).toBe(2); expect(clears).toBe(1);
  tracks.stage(146); roll(0);
  expect(clears).toBe(2);
  tracks.stage(); roll(0); roll(144); tracks.clear(); roll(144);
  expect(clears).toBe(5); expect(rect.at(-1)).toEqual([2, -144, 1 / TRACK_SIZE, 1]);
});

test('on the ledge even a best mark at the top flies over the drop, with the boards against the wall', async () => {
  const rock = HILLS.find(h => h.hill === 'rock')!, g = createGround(await generateStage(rock));
  for (const height of [rock.bronze, rock.silver, 66, 71, rock.rise]) {
    const board = hillPost(rock, g, 5, height, false)!;
    expect(board.x - shelf(-board.z)).toBeCloseTo(-room(-board.z), 3);
    for (const s of [undefined, 80]) {
      const flag = hillPost(rock, g, -3, height, true, s)!;
      expect(flag.x - shelf(-flag.z)).toBeCloseTo(room(-flag.z) - .14, 3);
      expect(g.height(flag.x, flag.z)).toBeCloseTo(height, 2);
    }
  }
});
