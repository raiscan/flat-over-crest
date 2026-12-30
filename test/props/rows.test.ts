import { expect, test } from 'bun:test';
import { Rows, type Seat } from '../../src/gfx/props/rows.ts';

const group = (counts: number[]) => ({
  lods: counts.map(triangles => ({ triangles })), selected: new Uint32Array(counts.length),
  scratch: counts.map(() => new Uint32Array(3000)),
});

test('the last family in a full stand still gets faces in a close photograph', () => {
  const rows = new Rows(), near = group([6940,1850]), family = group([6250,1690]), far = group([290]);
  const stand: Seat[] = Array.from({ length: 3000 }, (_, id) => ({ id, far }));
  for (const zoom of [1,2]) {
    for (const b of [near,family,far]) b.selected.fill(0);
    for (const p of stand) {
      const last = p.id >= 2994, distance = last ? 2+p.id%6 : 11+p.id%28;
      rows.enter(p,last ? family : near, distance*distance*zoom*zoom,zoom);
    }
    rows.pick();
    expect(family.selected[0]).toBe(6);
    let triangles = 0;
    const all = new Set<number>();
    for (const b of [near,family,far]) for (let i = 0; i < b.selected.length; i++) {
      if (b !== far) triangles += b.lods[i].triangles*b.selected[i];
      for (const id of b.scratch[i].subarray(0,b.selected[i])) all.add(id);
    }
    expect(all.size).toBe(3000);
    expect(triangles).toBeLessThanOrEqual(385000);
    expect(near.selected[0]).toBeGreaterThan(0);
    expect(near.selected[1]).toBeGreaterThan(0);
  }
  // What is left is not enough for the next one. A thinner coat further back mustn't have it.
  const thin = group([400,150]);
  for (const b of [near,far]) b.selected.fill(0);
  for (let i = 0; i < 209; i++) rows.enter(stand[i],near,20*20,1);
  rows.enter(stand[209],thin,30*30,1);
  rows.pick();
  expect([near.selected[1],thin.selected[1],far.selected[0]]).toEqual([208,0,2]);
  // Nor may it have the buttonholes somebody nearer missed.
  for (const b of [near,thin,far]) b.selected.fill(0);
  for (let i = 0; i < 56; i++) rows.enter(stand[i],near,10*10,1);
  rows.enter(stand[56],thin,12*12,1);
  rows.pick();
  expect([near,thin].map(b => Array.from(b.selected))).toEqual([[55,1],[0,1]]);
  near.selected.fill(0);
  rows.enter(stand[0],near,19*19,2);
  rows.enter(stand[1],near,35*35,2);
  rows.pick();
  expect(Array.from(near.selected)).toEqual([1,1]);
  rows.pick();
  expect(Array.from(near.selected)).toEqual([1,1]);
});
