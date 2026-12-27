/** The program with a window of its own (native/) hands every graphics call of the game to the driver itself. Whoever uses a new one in src/gfx hears of it here, not from somebody whose picture is missing. */
import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'node:path';
import { useBridge } from '../../native/card/calls.ts';
import { driver, Picture, webgl } from '../../native/card/gl.ts';
import { Menus } from '../../native/card/menus.ts';
import { install } from '../../native/card/pictures.ts';
import * as windows from '../../native/card/windows.ts';
import { roomsOn, sizeOf, wishOf } from '../../native/wish.ts';

const ROOT = join(import.meta.dir, '../..'), sent: [string, unknown[]][] = [];
/** a driver that says yes to everything and remembers what it was asked */
/** what the driver answers when it is asked whether something went wrong */ let trouble = 0; let given = 100; const names: string[] = []; useBridge({ load: () => ({ func: () => () => 0 }), proto: (t: string) => t, decode: (at: bigint) => { const name = names[Number(at) - 1]!; return (...a: unknown[]) => { sent.push([name, a]); if (name === 'glGetProgramiv') (a[2] as Int32Array)[0] = 1; if (name.startsWith('glGen') && a[0] === 1) (a[1] as Uint32Array)[0] = ++given; if (name === 'glGetError') { const t = trouble; trouble = 0; return t; } if (name === refuses) trouble = 0x502; return 0; }; } }); let refuses = '';
const make = () => webgl(driver(n => names.push(n)), { width: 64, height: 32 }, { FRAMEBUFFER: 0x8D40 });
const text = async (): Promise<string> => { let all = ''; for await (const f of new Glob('src/gfx/**/*.ts').scan(ROOT)) all += await Bun.file(join(ROOT, f)).text() + '\n'; return all; };

test('every call the game makes is there', async () => {
  const { gl } = make(), used = new Set([...(await text()).matchAll(/\bgl\.([a-z][A-Za-z0-9]+)\(/g)].map(m => m[1]!)); expect(used.size).toBeGreaterThan(80);
  expect([...used].filter(n => typeof (gl as unknown as Record<string, unknown>)[n] !== 'function')).toEqual([]);
});
test('every extension the game asks for has an answer', async () => {
  const { gl } = make(), asked = new Set([...(await text()).matchAll(/getExtension\('([^']+)'\)/g)].map(m => m[1]!)); expect(asked.size).toBeGreaterThan(4);
  for (const n of asked) expect(gl.getExtension(n)).not.toBeUndefined(); expect(gl.getExtension('EXT_color_buffer_float')).toBeTruthy();
});
test('the game never draws into the window itself, and finds everything as it left it when the menus have been laid over its picture', () => {
  const { gl, show, screen } = make(); gl.useProgram(7 as never); gl.bindVertexArray(9 as never); gl.activeTexture(0x84C3); gl.enable(0xB71); gl.enable(0xBE2); gl.disable(0xBE2); gl.viewport(1, 2, 3, 4); gl.colorMask(true, false, true, false); expect(screen.drawn).toBe(false);
  sent.length = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); expect(screen.drawn).toBe(true); expect([screen.w, screen.h]).toEqual([64, 32]); expect(screen.target).toBeGreaterThan(100); expect(sent.at(-1)).toEqual(['glBindFramebuffer', [gl.FRAMEBUFFER, screen.target]]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, 5 as never); sent.length = 0; show(3, 64, 32); expect(screen.drawn).toBe(false);
  const last = sent.findLastIndex(([n]) => n === 'glDrawArrays'), after = sent.slice(last + 1).map(([n, a]) => `${n} ${a.map(Number)}`); expect(last).toBeGreaterThan(0);
  for (const want of ['glActiveTexture 33987', 'glUseProgram 7', 'glBindVertexArray 9', 'glBindFramebuffer 36160,5', 'glViewport 1,2,3,4', 'glColorMask 1,0,1,0', 'glEnable 2929']) expect(after).toContain(want); expect(after).not.toContain('glEnable 3042');
});
test('what the game has thrown away is not set again when the menus have been laid over its picture', () => {
  const { gl, show } = make(); gl.useProgram(7 as never); gl.bindVertexArray(9 as never); gl.bindFramebuffer(gl.FRAMEBUFFER, 5 as never); gl.deleteProgram(7 as never); gl.deleteVertexArray(9 as never); gl.deleteFramebuffer(5 as never);
  sent.length = 0; show(3, 64, 32); const after = sent.slice(sent.findLastIndex(([n]) => n === 'glDrawArrays') + 1).map(([n, a]) => `${n} ${a.map(Number)}`);
  for (const gone of ['glUseProgram 7', 'glBindVertexArray 9', 'glBindFramebuffer 36160,5']) expect(after).not.toContain(gone); expect(after).toContain('glUseProgram 0');
});
test('the menus are taken over as the drivers want it, and a driver that refuses the first of them is found out at once', () => {
  const lent = (id: number) => ({ id, handle: '77', width: 8, height: 4, box: { x: 0, y: 0, width: 8, height: 4 } }), run = (no: string) => {
    let refused = 0; const m = new Menus(driver(n => names.push(n)), n => names.push(n), 0x84E9, () => {}, windows.taker(n => names.push(n)), () => {}, () => refused++); refuses = no; sent.length = 0; m.paint(lent(1)); m.take(); m.paint(lent(2)); m.take(); refuses = ''; return { refused, sizes: sent.filter(([n]) => n === 'glImportMemoryWin32HandleEXT').map(([, a]) => a[1]) };
  };
  expect(run('')).toEqual({ refused: 0, sizes: [0, 0] }); for (const no of ['glImportMemoryWin32HandleEXT', 'glTexStorageMem2DEXT', 'glCopyImageSubData']) expect(run(no).refused).toBe(1);
});
test('a picture gives a texture only the channels it has', () => {
  const { gl } = make(), p = new Picture(2, 1, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])); sent.length = 0;
  gl.texSubImage2D(0xDE1, 0, 0, 0, 0x8227, 0x1401, p as never); gl.texSubImage3D(0x8C1A, 0, 0, 0, 1, 2, 1, 1, 0x1903, 0x1401, p as never); expect(sent.map(([n, a]) => [n, [...a.at(-1) as Uint8Array]])).toEqual([['glTexSubImage2D', [1, 2, 5, 6]], ['glTexSubImage3D', [1, 5]]]);
});
test('there are only two ways in the game to a picture for the card, and the window knows both', async () => {
  const all = await text() + await Bun.file(join(ROOT, 'src/shared/files.ts')).text(), own = await Bun.file(join(ROOT, 'native/card/pictures.ts')).text();
  for (const way of ['createImageBitmap', 'transferToImageBitmap']) { expect(all).toContain(way); expect(own).toContain(way); } expect(all).not.toMatch(/new VideoFrame|texImage2D|HTMLVideoElement/);
});
test('a picture is made smaller channel by channel, as a browser does when it is told not to premultiply: the fourth one may be roughness', async () => {
  class Canvas { transferToImageBitmap(): void {} } class Pen { drawImage(): void {} } const page: Record<string, any> = { createImageBitmap: async () => null, OffscreenCanvas: Canvas, CanvasRenderingContext2D: Pen, OffscreenCanvasRenderingContext2D: Pen }; install(page);
  const red = [255, 0, 0, 0], green = [0, 255, 0, 255], p = await page.createImageBitmap(new Picture(2, 2, new Uint8Array([...red, ...green, ...red, ...green])), { premultiplyAlpha: 'none', resizeWidth: 1, resizeHeight: 1 });
  expect([...p.data]).toEqual([128, 128, 0, 128]);
});
test('a program that nobody starts reads its flags off its own command line', () => {
  const plain = wishOf(['flat-over-crest', '--ozone-platform=x11'], 'file:///somewhere/game', 'home'); expect(plain).toEqual({ from: 'file:///somewhere/game', home: 'home', framed: false, size: null, free: false, count: false, check: false, slow: false, hidden: false, screen: 0, query: '' });
  expect(wishOf(['x', '--size', '1600x900', '--screen', '1', '--count', '--free'], '', '')).toMatchObject({ framed: true, size: [1600, 900], screen: 1, count: true, free: true });
});
test('the options offer the whole screen and the sizes that fit on it with a frame', () => {
  expect(roomsOn(3440, 1440)).toEqual(['full', '1280x720', '1600x900', '1920x1080', '2560x1080']); expect(roomsOn(1920, 1080)).toEqual(['full', '1280x720', '1600x900']); expect(roomsOn(1024, 600)).toEqual(['full']);
  expect(sizeOf('1600x900')).toEqual([1600, 900]); expect(sizeOf('100x100')).toEqual([640, 360]); for (const no of ['full', '', '1600x', 'x900', '../1x1']) expect(sizeOf(no)).toBeNull();
});
