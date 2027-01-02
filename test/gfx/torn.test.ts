import { expect, test } from 'bun:test';
import type { Node } from '../../src/gfx/glb.ts';
import { fresh, news, notes, torn, type Model, type Place } from '../../tools/torn.ts';

type V = [number, number, number];
/** a sheet as thin as paper that looks up, from its four corners: left front, right front, right back, left back */
const sheet = (name: string, material: string, ...corners: V[]): Node => ({
  name, translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1,
  parts: [{ material, position: Float32Array.from(corners.flat()), normal: Float32Array.from(corners.flatMap(() => [0, 1, 0])), uv: null, color: null, index: Uint32Array.of(0, 2, 1, 0, 3, 2) }],
});
const look = (...nodes: Node[]) => torn({ args: 'box', nodes, table: { paint: { base: [.6, .1, .1] }, trim: { base: [.02, .02, .02] } }, coats: new Map(), paint: [] } satisfies Model).filter(p => p.sure);

test('a lining that comes through the paint is found, one that stays under it is not', () => {
  const lid = sheet('bonnet', 'paint', [-.5, 1, -.8], [.5, 1, -.8], [.5, 1, .8], [-.5, 1, .8]), lining = (corner: number) => sheet('body', 'trim', [-.45, .99, -.75], [.45, .99, -.75], [.45, 1 + corner, .75], [-.45, .99, .75]);
  expect(look(lid, lining(-.001))).toEqual([]);
  const [place, ...more] = look(lid, lining(.001)); expect(more).toEqual([]); expect(place.what).toBe('body/trim > bonnet/paint');
  expect(place.at[0]).toBeWithin(.38, .45); expect(place.at[1]).toBeCloseTo(1, 2); expect(place.at[2]).toBeWithin(.65, .75);
});

test('two panels that drift apart are found, unless they close or have something behind them', () => {
  const left = sheet('body', 'paint', [-.5, 1, -.5], [0, 1, -.5], [0, 1, .5], [-.5, 1, .5]), right = (open: number) => sheet('door_FR', 'paint', [0, 1, -.5], [.5, 1, -.5], [.5, 1, .5], [open, 1, .5]);
  expect(look(left, right(0))).toEqual([]);
  const [place] = look(left, right(.004)); expect(place.what).toBe('body/paint | door_F/paint'); expect(place.size).toBeWithin(1500, 2500);
  expect(look(left, right(.004), sheet('underbody', 'trim', [-.1, .995, -.5], [.1, .995, -.5], [.1, .995, .5], [-.1, .995, .5]))).toEqual([]);
});

test('what is known stays quiet on both sides of the car until it grows', () => {
  const place = (x: number, size: number, sure = true): Place => ({ what: 'body/trim > body/paint', at: [x, .8, -1.2], size, from: [0, 30], sure, args: 'box' }), known = { is: '', places: notes([place(.4, 90)]) };
  expect(known.places).toEqual({ 'body/trim > body/paint': [[40, 80, -120, 90]] });
  expect(fresh([place(.4, 90), place(-.43, 150), place(.6, 500, false)], known)).toEqual([]);
  expect(fresh([place(-.4, 400)], known)).toHaveLength(1); expect(fresh([place(.6, 90), place(-.6, 90)], known)).toHaveLength(1);
});

/** Nothing is measured as long as no shape has changed. Each one that has takes a few seconds, and all of them together a few minutes */
test('nothing in the garage is torn that nobody has looked at', async () => {
  const told = await news(); if (told.length) throw Error(`\n${told.join('\n\n')}\n`);
}, 900_000);
