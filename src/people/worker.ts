import { make } from '../gfx/people/make.ts';

const rolls = make();
self.postMessage(rolls, { transfer: [rolls.tiles.buffer, rolls.relief.buffer, ...rolls.levels.flatMap(l => [l.index.buffer, l.vertices.buffer])] });
