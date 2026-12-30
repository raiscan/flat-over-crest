import { expect, test } from 'bun:test';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { make } from '../../src/gfx/people/make.ts';
import { faces, silhouettes } from '../../src/gfx/props/faces.ts';
import { dyes } from '../../src/gfx/props/dyes.ts';
import type { Spectator } from '../../src/gfx/props/crowd.ts';
import type { PropInstance } from '../../src/gfx/props/layout.ts';
import { measurements } from '../../src/gfx/props/pose.ts';
import { coats, dress, tailor, Wear } from '../../src/gfx/props/tailor.ts';

const wet = parseGLB(await Bun.file(new URL('../../assets/props/crowd-wet.glb', import.meta.url)).arrayBuffer());
const kept = faces(silhouettes(wet)), clothes = tailor(make().levels), dressed = dress(kept, clothes);
const count = (model: Node) => model.parts.reduce((n,p) => n+p.index.length/3,0);

test('the two close views keep the speaking faces, hands and everything a spectator may be holding', () => {
  const detail = (n: Node) => n.parts.reduce((sum, p) => {
    for (let j = 0; j < p.index.length; j += 3) {
      const i = 4*p.index[j], tile = p.color![i+3], bone = p.color![i+1] >> 4;
      if (tile === 20 || tile === 64 && (bone === 1 || bone === 3 || bone === 5) ||
        tile === 65 || tile === 70 || tile === 71 || tile === 74 || tile >= 76 && tile <= 80) sum++;
    }
    return sum;
  },0);
  expect(dressed.filter(n => n.name.endsWith('/2')).map(n => n.name).sort()).toEqual(['person0/2','person1/2','person16/2'].sort());
  expect(dressed).toHaveLength(43);
  for (const n of kept) {
    if (n.name.endsWith('/2')) continue;
    const before = wet.find(m => m.name === n.name)!;
    expect(detail(n)).toBe(detail(before));
    expect(count(n)).toBeLessThan(count(before)*.72);
  }
});

test('the next visit reuses the cloth and keeps the three triangle budgets', () => {
  const again = dress(kept, clothes);
  for (let i = 0; i < dressed.length; i++) {
    const n = dressed[i], lod = Number(n.name.split('/')[1]);
    expect(count(n)).toBeLessThan([7300, 2200, 320][lod]);
    expect(again[i].parts.at(-1) === n.parts.at(-1)).toBe(true);
    for (const p of n.parts) {
      expect(p.index.every(v => v*3 < p.position.length) && p.position.every(Number.isFinite) &&
        p.normal.every(Number.isFinite) && p.uv?.every(Number.isFinite)).toBe(true);
      expect(p.color?.every((c,j) => j%4 !== 1 || c >> 4 < 12 && (c & 15) < 12)).toBe(true);
    }
  }
});

test('the two sides of every armhole meet and the sleeves reach the palms on both sides', () => {
  for (const n of dressed) {
    if (n.name.endsWith('/2')) continue;
    const b = measurements(Number(n.name.slice(6).split('/')[0]));
    for (const s of [-1,1]) {
      const u = s*(b[10]-b[7]), v = b[11]-b[8], w = b[12]-b[9], length = Math.hypot(u,v,w);
      let end = -1, start = 1, elbow = false, knee = false;
      const back = new Set<string>(), rim: string[] = [];
      for (const p of n.parts) for (let j = 0; j < p.position.length; j += 3) {
        const x = p.position[j], y = p.position[j+1], z = p.position[j+2];
        if (x*s < 0) continue;
        const c = p.color!, k = j/3*4, a = c[k+1] >> 4, other = c[k+1] & 15, weight = c[k+2], tile = c[k+3];
        if (tile >= Wear.Field && tile < Wear.Jeans && !a && !weight) {
          const key = [x,y,z].map(f => Math.round(f*1e5)).join(',');
          if (tile%2) back.add(key); else rim.push(key);
        }
        if (tile >= Wear.Field && other === a+1 && weight > 0 && weight < 255) {
          if (a === 2 || a === 4) elbow = true;
          if (a === 6 || a === 9) knee = true;
        }
        if ((weight > 127 ? other : a) !== (s < 0 ? 3 : 5)) continue;
        const d = (u*(x-s*b[10]) + v*(y-b[11]) + w*(z-b[12]))/length;
        if (tile === 64) start = Math.min(start,d);
        if (tile >= Wear.Field) end = Math.max(end,d);
      }
      expect(rim.length >= 8 && rim.every(k => back.has(k))).toBe(true);
      expect(elbow && knee).toBe(true);
      expect(end-start).toBeGreaterThan(.004);
      expect(end).toBeLessThan(.03);
    }
  }
});

test('the shade of the old scarf leaves the neck but the face keeps its own colouring and speech', () => {
  let bare = 0;
  for (const n of kept) {
    if (n.name.endsWith('/2')) continue;
    const neck = measurements(Number(n.name.slice(6).split('/')[0]))[2];
    let jaw = 0, lowest = 255;
    for (const p of n.parts) {
      const c = p.color!;
      for (let i = 0, j = 0; i < c.length; i += 4, j += 3) {
        if (c[i+3] !== 64 || Math.abs(p.position[j]) > .12 || p.position[j+1] > neck+.006) continue;
        jaw++;
        lowest = Math.min(lowest,c[i]);
      }
    }
    expect(lowest).toBeGreaterThanOrEqual(208);
    if (jaw) bare++;
  }
  expect(bare).toBe(40);
});

test('close neighbours wearing the same cut take different dyes without changing a flag, hat or pose', () => {
  const props = Array.from({length:12}, (_,i) => ({ person: i, seed: .047, x: -.6 + .6*(i%4), z: .68*Math.floor(i/4) })) as PropInstance[];
  const people = props.map(p => ({ style: 7, homeX: p.x, homeZ: p.z })) as Spectator[];
  const saved = structuredClone([people,props]);
  const chosen = dyes(people,props,coats);
  expect(new Set(chosen).size).toBe(12);
  expect(chosen[0]).toBe(0);
  expect(dyes(people,props,coats)).toEqual(chosen);
  expect([people,props]).toEqual(saved);
});
