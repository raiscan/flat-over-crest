import { afterAll, beforeAll, expect, test } from 'bun:test';
import { bring, dataTex } from '../../src/gfx/folded.ts';
import { Device } from '../../src/gfx/gl.ts';
import { loadLayers } from '../../src/gfx/ground.ts';
import { GROUNDS } from '../../src/gfx/places.ts';
import { GROUND_POINTS, pointsOf } from '../../src/gfx/roads.ts';
import { fetchImage, foldOf, isFine, listing, room } from '../../src/shared/files.ts';
import { card, line, pictures, plugIn, unplug } from './fakecard.ts';

// a finished build has one grey picture where there were two; a colour picture stands in for it here, for this card does not look at what is in it
const g = globalThis as any, sheet = 'ground/mud_track_col.webp', nrh = 'ground/mud_track_nrh.jpg', ra = 'ground/mud_track_ra.jpg'; let gl: Device;
beforeAll(() => {
  gl = new Device(plugIn()); g.__PRINTS__ = { [sheet]: 'x' }; g.__PACKS__ = {}; g.__TWINS__ = { 'ground/other_nrh.jpg': nrh };
  g.__FOLDS__ = { [nrh]: [sheet, 2048, 2048, [0, 0, 2048, 2048], [2048, 0, 2048, 2048], [0, 2048, 1024, 1024]], [ra]: [sheet, 1024, 1024, [1024, 2048, 1024, 1024], [2048, 2048, 1024, 1024], 0] };
});
afterAll(() => { delete g.__FOLDS__; delete g.__TWINS__; delete g.__PRINTS__; delete g.__PACKS__; room.small = false; unplug(); });

test('two pictures out of one: brought once, as large as they should be, and only they stay on the card', async () => {
  const before = card.alive('Texture'), frames = card.alive('Framebuffer'); /* another test file may have left some */ line.asked = []; const b = await bring([nrh, ra]); expect(line.asked).toEqual([sheet]); expect(pictures.size).toBe(1);
  const [n, r] = b.make(gl, { levels: 0, filter: 'mip', wrap: 'repeat' }); b.close(); expect([n.width, n.height, r.width, r.height]).toEqual([2048, 2048, 1024, 1024]); expect(card.alive('Texture').length).toBe(before.length + 2); expect(card.alive('Framebuffer')).toEqual(frames); expect(pictures.size).toBe(0);
  gl.freeTexture(n); gl.freeTexture(r); expect(card.alive('Texture')).toEqual(before); expect(card.wrong).toEqual([]);
});

test('on Low it comes at half its size; the same content under another name and the names of the old files lead to it', async () => {
  room.small = true; const t = await dataTex(gl, 'ground/other_nrh.jpg'); expect([t.width, t.height]).toEqual([1024, 1024]); gl.freeTexture(t); room.small = false;
  expect(await fetchImage(nrh).then(() => 'came', e => String(e))).toContain('is folded'); // whoever took the grey picture for the real one would see nonsense
  expect(['car/x/tex/paint_nrm.webp', 'car/x/tex/paint_nrm.jpg', 'car/x/tex/suit_nrm.webp', 'car/x/tex/suit_nrm.jpg', 'car/x/full.txt', 'car/x/full.book.webp', 'car/x/model.txt', 'car/x/model.book.webp'].map(isFine)).toEqual([false, false, true, true, true, true, false, false]);
  expect(foldOf('ground/other_nrh.jpg')?.[0]).toBe(sheet); expect(listing(nrh)).toEqual([sheet]); expect(listing('ground/other')).toEqual([sheet]); expect(foldOf(sheet)).toBeUndefined();
});

test('what is not folded comes as it is, and a ground made of both leaves nothing but its two stacks', async () => {
  const before = card.alive('Texture'); const t = await dataTex(gl, 'ground/moss_nrh.jpg'); expect(t.width).toBe(256); gl.freeTexture(t);
  const { color, normal } = await loadLayers(gl, GROUNDS.glen, 512); expect(card.alive('Texture').length).toBe(before.length + 2); expect(pictures.size).toBe(0); gl.freeTexture(color); gl.freeTexture(normal); expect(card.wrong).toEqual([]);
  for (const [look, wide] of [[GROUNDS.sakura, GROUND_POINTS], [GROUNDS.glen, Math.max(...GROUNDS.glen.layers.map(l => pointsOf(l.name)))]] as const) { const large = await loadLayers(gl, look, 4096); expect([large.color.width, large.normal.width, color.width]).toEqual([wide, wide, 512]); gl.freeTexture(large.color); gl.freeTexture(large.normal); } // no larger than the finest of its pictures, whatever is asked for
  expect(await bring([nrh, 'ground/nothing_ra.jpg']).then(() => 'came', () => 'failed')).toBe('failed'); expect(pictures.size).toBe(0);
});

test('whether formats go together is asked once, for the page waits for the answer', async () => {
  const fresh = new Device(plugIn()), now = fresh.gl as any, real = now.checkFramebufferStatus; let asked = 0; now.checkFramebufferStatus = () => { asked++; return real(); };
  for (let i = 0; i < 3; i++) fresh.target([fresh.texture({ width: 8, height: 8, format: 'rgba8' })], null); expect(asked).toBe(1);
  fresh.target([fresh.texture({ width: 8, height: 8, format: 'srgb8a' })], null); expect(asked).toBe(2); now.checkFramebufferStatus = () => 0; fresh.target([fresh.texture({ width: 8, height: 8, format: 'rgba8' })], null); expect(() => fresh.target([fresh.texture({ width: 8, height: 8, format: 'r8' })], null)).toThrow('incomplete');
});
