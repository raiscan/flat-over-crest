import { World } from '../src/gfx/world.ts';
import { Opening } from '../src/gfx/opening/index.ts';
import { cue } from '../src/gfx/opening/score.ts';
import type { Look } from '../src/gfx/opening/flight.ts';
import { loadFonts } from '../src/ui/index.ts';
import { cast, titles, type Card, type Title } from '../src/ui/opening.ts';

export type Take = Look & { width: number; height: number; small: boolean; title: Title; cards?: Card[]; fps: number };

export async function setup(take: Take) {
  const { width, height, fps, small, work, cards = cast } = take;
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const sheet = document.createElement('canvas'); sheet.width = width; sheet.height = height;
  const ctx = sheet.getContext('2d', { alpha: false })!;
  const { r } = new World(c), film = new Opening(r, take);
  r.resize(width, height, 1);
  await Promise.all([film.build(small), work ? null : loadFonts()]);
  const credit = work ? null : titles(cards);
  const offset = work ? cue(work) : 0;
  return (at: number, warm: number) => {
    for (let i = warm; i >= 0; i--) film.show(at + offset - i / fps, 1/fps, warm > 0 && i === warm);
    const gl = r.g.gl;
    const error = gl.getError();
    if (gl.isContextLost() || error) throw new Error('WebGL error ' + error + ' at ' + at);
    ctx.drawImage(c, 0, 0);
    credit?.(ctx,at);
    return sheet.toDataURL('image/jpeg', .975).split(',')[1];
  };
}
