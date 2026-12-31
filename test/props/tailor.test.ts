import { expect, test } from 'bun:test';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { packNodes, unpackNodes } from '../../src/gfx/geo.ts';
import { make } from '../../src/gfx/people/make.ts';
import { cast, faces, silhouettes } from '../../src/gfx/props/faces.ts';
import { dyes } from '../../src/gfx/props/dyes.ts';
import { equip } from '../../src/gfx/props/handmesh.ts';
import type { Spectator } from '../../src/gfx/props/crowd.ts';
import type { PropInstance } from '../../src/gfx/props/layout.ts';
import { inHand, measurements } from '../../src/gfx/props/pose.ts';
import { dress, racks, tailor, Wear, type Wardrobe } from '../../src/gfx/props/tailor.ts';

// The hands everybody shares have tests of their own (hands.test.ts).
const file = parseGLB(await Bun.file(new URL('../../assets/props/crowd-wet.glb', import.meta.url)).arrayBuffer());
const wet = file.filter(n => n.name.startsWith('person')), hands = file.filter(n => n.name.startsWith('hand'));
const levels = make().levels.slice(1), coats = racks.wet;
const kept = faces(silhouettes(wet)), clothes = tailor(levels, 'wet'), dressed = dress(kept, clothes);
const all = [{ weather: 'wet' as Wardrobe, models: dressed, source: wet }];
for (const weather of ['warm', 'snow', 'market'] as const) {
  const src = weather === 'market' ? 'wet' : weather;
  const models = src === 'wet' ? wet : parseGLB(await Bun.file(new URL(`../../assets/props/crowd-${src}.glb`, import.meta.url)).arrayBuffer());
  const heads = faces(kept, src, cast(models, src));
  all.push({ weather, models: dress(heads, tailor(levels, weather)), source: models });
}
const count = (model: Node) => model.parts.reduce((n,p) => n+p.index.length/3,0);

test('the two close views keep the speaking faces and everything on the head', () => {
  const detail = (n: Node) => n.parts.reduce((sum, p) => {
    for (let j = 0; j < p.index.length; j += 3) {
      const i = 4*p.index[j], tile = p.color![i+3], bone = p.color![i+1] >> 4;
      if (tile === 64 && bone === 1 || tile === 65 || tile === 70 || tile === 71 || tile === 74 || tile === 79) sum++;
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

test('nobody can look into a head from the front, and no skin comes through a woolly hat', () => {
  // All weathers share one face, but not the hats: what lies open under one of them has to be there.
  const N = 88, cell = .0025, skin = (t: number) => t === 64 || t === 70, hat = (t: number) => t === 66 || t === 71;
  for (const { weather, models } of all) for (const n of models) {
    if (n.name.endsWith('/2')) continue;
    const middle = measurements(Number(n.name.slice(6).split('/')[0]))[2] + .16;
    for (let k = 0; k < (weather === 'snow' ? 12 : 3); k++) {
      const yaw = [0,.5,-.5][k] ?? (k-2)*Math.PI/6, c = Math.cos(yaw), s = Math.sin(yaw), near = new Float32Array(N*N).fill(-1), seen = new Int8Array(N*N);
      for (const p of n.parts) for (let j = 0; j < p.index.length; j += 3) {
        const tile = p.color![4*p.index[j]+3]; if (p.color![4*p.index[j]+1] >> 4 !== 1 || !skin(tile) && !hat(tile)) continue; // hair is full of gaps
        const [a,b,d] = [0,1,2].map(q => { const i = 3*p.index[j+q], x = p.position[i], z = p.position[i+2]; return [(-x*c-z*s)/cell + N/2, (middle - p.position[i+1])/cell + N/2, x*s-z*c]; });
        const area = (b[0]-a[0])*(d[1]-a[1]) - (d[0]-a[0])*(b[1]-a[1]); if (!area) continue;
        for (let y = Math.max(0,Math.ceil(Math.min(a[1],b[1],d[1]))); y <= Math.min(N-1,Math.max(a[1],b[1],d[1])); y++)
          for (let x = Math.max(0,Math.ceil(Math.min(a[0],b[0],d[0]))); x <= Math.min(N-1,Math.max(a[0],b[0],d[0])); x++) {
            const u = ((b[0]-x)*(d[1]-y) - (d[0]-x)*(b[1]-y))/area, v = ((d[0]-x)*(a[1]-y) - (a[0]-x)*(d[1]-y))/area, w = 1-u-v;
            if (u < 0 || v < 0 || w < 0) continue;
            const z = u*a[2]+v*b[2]+w*d[2], o = y*N+x; if (z > near[o]) { near[o] = z; seen[o] = area > 0 ? -1 : skin(tile) ? 1 : 2; }
          }
      }
      let inside = 0, through = 0;
      const wool = (o: number, by: number, most: number) => { while (most-- > 0) { o += by; if (seen[o] === 2) return true; if (seen[o] !== 1) return false; } return false; };
      seen.forEach((what, o) => {
        if (what < 0) inside++;
        if (what === 1 && wool(o,1,N-1-o%N) && wool(o,-1,o%N) && wool(o,N,20) && wool(o,-N,20)) through++;
      });
      const mm = (cells: number) => Math.round(cells*cell*cell*1e6);
      if (k < 3) expect(mm(inside)).toBeLessThan(2000); // the inside of a rim is allowed
      if (weather === 'snow') expect(mm(through)).toBeLessThan(100);
    }
  }
});

test('the next visit reuses the cloth and keeps the three triangle budgets', () => {
  const again = dress(kept, clothes);
  for (const { weather, models } of all) for (let i = 0; i < dressed.length; i++) {
    const n = models[i], lod = Number(n.name.split('/')[1]);
    expect(count(n)).toBeLessThan([7300, 2000, 320][lod]);
    expect(n.parts[0] === kept[i].parts[0]).toBe(true);
    if (weather === 'wet') expect(again[i].parts.at(-1) === n.parts.at(-1)).toBe(true);
    for (const p of n.parts) {
      expect(p.index.every(v => v*3 < p.position.length) && p.position.every(Number.isFinite) &&
        p.normal.every(Number.isFinite) && p.uv?.every(Number.isFinite)).toBe(true);
      expect(p.color?.every((c,j) => j%4 !== 1 || c >> 4 < 12 && (c & 15) < 12)).toBe(true);
      expect(p.color?.some((c,j) => c === Wear.Pocket && j%4 === 3 && p.position[(j-3)/4*3+2] > .05)).toBe(false); // the belt loops on the back of the drivers' jacket stay behind
    }
  }
});

test('hands and all, whatever somebody may hold is there, within the budget, and only faces open and close', () => {
  const what: Record<number, number[]> = { 1: [76], 2: [20,77], 3: [78], 4: [80], 5: [75], 6: [72], 7: [73] };
  for (const { weather, models } of all) for (const n of equip([...models, ...hands], weather === 'snow')) {
    if (!n.name.startsWith('person')) continue;
    const [style, lod] = n.name.slice(6).split('/').map(Number), tiles = new Set<number>();
    expect(count(n)).toBeLessThan([8100, 2000, 320][lod]);
    for (const { color, material } of n.parts) for (let i = 0; i < color!.length; i += 4) {
      const joint = color![i+1] >> 4; tiles.add(color![i+3]);
      // "Joint with itself" makes the third number a mouth (material.ts).
      if (material !== 'hands' && joint !== 1 && joint === (color![i+1] & 15) && color![i+2]) throw new Error(`${weather} ${n.name}: a mouth at joint ${joint}`);
    }
    if (lod < 2) for (let k = 0; k < 97; k++) {
      const has = inHand({ style, phase: k/97, act: k%6 } as Spectator); if (has && !what[has].every(t => tiles.has(t))) throw new Error(`${weather} ${n.name} may hold ${has} and has none`);
    }
  }
});

test('the two sides of every armhole meet and both arms go on into the hands', () => {
  for (const { weather, models } of all) for (const n of equip([...models, ...hands], weather === 'snow')) {
    if (!/^person.*\/[01]$/.test(n.name)) continue;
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
        const d = (u*(x-s*b[10]) + v*(y-b[11]) + w*(z-b[12]))/length;
        if (p.material === 'hands') start = Math.min(start,d);
        else if (tile >= Wear.Field && (weight > 127 ? other : a) === (s < 0 ? 3 : 5)) end = Math.max(end,d);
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

test('short sleeves and cropped trousers turn in over the skin, which starts only there, with ankles inside the shoes', () => {
  for (const { weather, models } of all) for (const n of models) {
    if (n.name.endsWith('/2')) continue;
    const id = Number(n.name.slice(6).split('/')[0]), top = racks[weather][id];
    const short = top === Wear.Tee || top === Wear.Polo, crop = weather === 'warm' && [4,5,10,14].includes(id);
    const b = measurements(id);
    for (const side of [-1,1]) {
      let arm = 1, hem = 0, shin = 0, ankle = 1, turn = 1, cuff = 0, shoe = 0, foot = 1, rim = 0, wide = 0;
      for (const p of n.parts) for (let i = 0; i < p.position.length / 3; i++) {
        if (side*p.position[3*i] < 0) continue;
        const tile = p.color![4*i+3], y = p.position[3*i+1];
        if (tile === Wear.Bare && y < b[0]) {
          shin = Math.max(shin,y); ankle = Math.min(ankle,y);
        } else if (tile === Wear.Bare || tile === Wear.Fold) {
          const x = b[7]-b[4], v = b[8]-b[5], z = b[9]-b[6];
          const along = (x*(side*p.position[3*i]-b[4])+v*(y-b[5])+z*(p.position[3*i+2]-b[6]))/Math.hypot(x,v,z);
          if (tile !== Wear.Fold) arm = Math.min(arm,along);
          else if (p.color![4*i+1] >> 4 === (side < 0 ? 2 : 4)) hem = Math.max(hem,along);
        } else if (tile === Wear.Turn) { turn = Math.min(turn,y); cuff = Math.max(cuff,y); }
        else if (tile === Wear.Shoe) shoe = Math.max(shoe,y);
        else if (tile === Wear.Jeans && p.uv![i*2+1] >= .76) {
          foot = Math.min(foot,y); rim = Math.max(rim,y);
          wide = Math.max(wide,Math.abs(side*p.position[3*i]-b[19]));
        }
      }
      expect(hem > 0 && arm < hem-.02).toBe(short);
      expect(turn < 1 && shin > turn+.015).toBe(crop);
      // Further up, the cloth gives way when the arm or the knee bends and the skin would come out through it.
      if (short) expect(arm).toBeGreaterThan(hem-.055);
      if (crop) expect(shin).toBeLessThan(cuff-.01);
      if (crop) expect(ankle > .024 && ankle < shoe-.01).toBe(true);
      else if (shoe) {
        expect(rim-foot).toBeLessThan(.006);
        expect(foot > .114 && foot < shoe-.006 && wide > .05).toBe(true);
      }
    }
  }
});

test('a rucksack is closed on top, and its straps lie on the clothes from one end in the bag to the other', () => {
  type Vec = number[];
  const less = (a: Vec, b: Vec) => a.map((v,j) => v-b[j]), dot = (a: Vec, b: Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a: Vec, b: Vec) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  /** the first of these faces that lies this way, how far off it is, and whether its outside looks at us */
  const first = (faces: Vec[][], from: Vec, way: Vec) => {
    let far = Infinity, outside = false;
    for (const [a,b,c] of faces) {
      const u = less(b,a), v = less(c,a), h = cross(way,v), det = dot(u,h); if (Math.abs(det) < 1e-12) continue;
      const o = less(from,a), s = dot(o,h)/det, q = cross(o,u), t = dot(way,q)/det, d = dot(v,q)/det;
      if (s >= 0 && t >= 0 && s+t <= 1 && d > 0 && d < far) { far = d; outside = det > 0; }
    }
    return { far, outside };
  };
  for (const { weather, models } of all) for (const n of models) {
    const armpit = measurements(Number(n.name.slice(6).split('/')[0]))[5]-.1, straps: Vec[][] = [], bag: Vec[][] = [], cloth: Vec[][] = [];
    for (const { position: p, color: c, index } of n.parts) for (let k = 0; k < index.length; k += 3) {
      const t = [index[k],index[k+1],index[k+2]], tile = c![4*t[0]+3], face = t.map(i => [p[3*i],p[3*i+1],p[3*i+2]]);
      if (tile === Wear.Strap) straps.push(face);
      else if (tile === Wear.Bag) bag.push(face);
      else if (tile >= Wear.Field && tile < Wear.Jeans && t.every(i => c![4*i+1] < 16)) cloth.push(face); // the sleeves swing out of the way
    }
    if (!straps.length) continue;
    const at = [0,1,2].map(d => bag.flat().map(q => q[d])), low = at.map(q => Math.min(...q)), high = at.map(q => Math.max(...q));
    let lid = 0;
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const { far, outside } = first(bag,[low[0]+(high[0]-low[0])*i/12,high[1]+.1,low[2]+(high[2]-low[2])*j/12],[0,-1,0]);
      if (far < 9) { expect(outside).toBe(true); lid++; }
    }
    expect(lid).toBeGreaterThan(60);
    const inside = (p: Vec) => first(bag,p,[0,0,1]).far < .2 && first(bag,p,[0,0,-1]).far < .2;
    /** how far the last cloth is above and below this spot, seen from the middle of the chest */
    const between = (p: Vec) => {
      const out = less(p,[p[0]/2,Math.min(p[1],armpit),0]), way = out.map(v => v/Math.hypot(...out));
      return { way, over: first(cloth,p,way).far, below: first(cloth,p,way.map(v => -v)).far };
    };
    let area = 0, under = 0, length = 0, loose = 0;
    const edges = new Map<string,Vec[]>();
    for (const face of straps) {
      const out = cross(less(face[1],face[0]),less(face[2],face[0])), size = Math.hypot(...out), spot = [0,1,2].map(d => (face[0][d]+face[1][d]+face[2][d])/3);
      for (let e = 0; e < 3; e++) {
        const ends = [face[e],face[(e+1)%3]], key = ends.map(String).sort().join(' ');
        if (!edges.delete(key)) edges.set(key,ends); // what only one face has is the edge of the strap
      }
      const { way, over } = between(spot);
      if (dot(out,way) < .75*size || inside(spot)) continue; // its slanting edges go into the cloth
      area += size; if (over > .004 && over < .08) under += size;
    }
    for (const [a,b] of edges.values()) {
      const spot = a.map((v,d) => (v+b[d])/2), long = Math.hypot(...less(a,b)), { over, below } = between(spot);
      if (inside(spot)) continue;
      length += long; if (over > .08 && below > (n.name.endsWith('/0') ? .006 : .025)) loose += long;
    }
    expect(area > .01 && length > 1).toBe(true);
    for (const side of [-1,1]) {
      const way = n.parts.flatMap(({ position: p, color: c, uv }) => Array.from({ length: p.length/3 }, (_,i) => i).filter(i => c![4*i+3] === Wear.Strap && p[3*i]*side > 0)
        .map(i => ({ at: [p[3*i],p[3*i+1],p[3*i+2]], v: uv![2*i+1] }))), v = way.map(q => q.v), low = Math.min(...v), high = Math.max(...v);
      expect(way.filter(q => q.v === low || q.v === high).every(q => inside(q.at))).toBe(true);
    }
    if (under > .05*area || loose > .1*length) throw new Error(`${weather} ${n.name}: ${Math.round(100*under/area)} % of the straps under the cloth, ${Math.round(100*loose/length)} % of their edge off it`);
  }
});

test('caps fit the person, and every hat, glove, flag and camera survives a change of weather', () => {
  function tally(n: Node) {
    const count = new Map<number,number>();
    for (const p of n.parts) for (let k = 0; k < p.index.length; k += 3) {
      const i = 4*p.index[k], tile = p.color![i+3], bone = p.color![i+1] >> 4;
      if (tile === 66 && bone === 0 || tile !== 20 && tile !== 65 && tile !== 66 && tile !== 71 && (tile < 74 || tile > 80 || tile === 75)) continue;
      count.set(tile,(count.get(tile) ?? 0)+1);
    }
    return count;
  }
  for (const { models, source } of all) for (const n of models) {
    if (n.name.endsWith('/2')) continue;
    const raw = source.find(q => q.name === n.name)!;
    const fitted = tally(n), original = tally(raw);
    for (const [tile, amount] of original) {
      if (tile === 65 || tile === 66 || tile === 71 || tile === 79) expect(fitted.get(tile)).toBe(amount);
      else expect(fitted.has(tile)).toBe(true);
    }
  }
});

test('a waistband sits inside the hem and over both thighs at each size', () => {
  for (const { models } of all) for (const n of models) {
    if (n.name.endsWith('/2')) continue;
    for (const side of [-1,1]) {
      const waist = measurements(Number(n.name.slice(6).split('/')[0]))[0];
      let seat = 2, belt = 0, hem = 2, thigh = 0, seam = 1, front = 2;
      for (const p of n.parts) for (let i = 0; i < p.position.length / 3; i++) {
        if (side*p.position[i*3] < 0) continue;
        const tile = p.color![4*i+3], joints = p.color![4*i+1], y = p.position[3*i+1];
        if (tile === Wear.Jeans && joints === 0) {
          seat = Math.min(seat,y); belt = Math.max(belt,y);
        } else if (tile === Wear.Jeans) {
          thigh = Math.max(thigh,y);
          if (y > waist-.085) seam = Math.min(seam,Math.abs(p.position[i*3]));
        } else if (tile >= Wear.Field && tile < Wear.Jeans && tile%2) {
          hem = Math.min(hem,y);
          if (p.position[3*i+2] < -.06) front = Math.min(front,y);
        }
      }
      expect(thigh-seat).toBeGreaterThan(.05);
      expect(belt-thigh).toBeGreaterThan(.01);
      expect(belt-hem).toBeGreaterThan(.06);
      expect(seam).toBeLessThan(.012);
      expect(waist-front).toBeGreaterThan(.051);
    }
  }
});

test('the open collar turns inward round the whole neck, including behind the head', () => {
  for (const { weather, models } of all) for (const n of models) {
    if (n.name.endsWith('/2')) continue;
    const id = Number(n.name.slice(6).split('/')[0]), top = racks[weather][id];
    if (![Wear.Field,Wear.Polo,Wear.Shirt,Wear.Cardigan].includes(top)) continue;
    const edge = new Set<string>(), turn = new Set<string>();
    let tucked = 0;
    for (const p of n.parts) for (let j = 0; j < p.position.length/3; j++) {
      const tile = p.color![4*j+3];
      if (tile !== top && tile !== Wear.Pique && tile !== Wear.Collar) continue;
      const v = p.uv![2*j+1], x = p.position[3*j];
      const key = [x,p.position[3*j+1],p.position[3*j+2]].map(q => Math.round(q*1e5)).join(',');
      if (tile === top && Math.abs(v-.565) < .0001) edge.add(key);
      else if (tile !== top) {
        turn.add(key);
        if (v > .12 && Math.abs(x) < .045) tucked++;
      }
    }
    expect(edge.size).toBe(n.name.endsWith('/0') ? 24 : 12);
    expect([...edge].every(p => turn.has(p))).toBe(true);
    expect(tucked).toBeGreaterThanOrEqual(edge.size);
  }
});

test('a summer cuff and sleeve share one level edge on the upper arm', () => {
  for (const { weather, models } of all) for (const n of models) {
    if (n.name.endsWith('/2')) continue;
    const id = Number(n.name.slice(6).split('/')[0]), top = racks[weather][id];
    if (top !== Wear.Tee && top !== Wear.Polo) continue;
    const b = measurements(id), x = b[7]-b[4], y = b[8]-b[5], z = b[9]-b[6];
    for (const side of [-1,1]) {
      const sleeve: number[][] = [], cuff: number[][] = [], depth: number[] = [];
      for (const p of n.parts) for (let j = 0; j < p.position.length/3; j++) {
        const c = p.color!, joint = c[j*4+1] >> 4, tile = c[j*4+3];
        if (joint !== (side < 0 ? 2 : 4) || tile !== Wear.Fold && tile !== top+1) continue;
        const at = [side*p.position[j*3],p.position[j*3+1],p.position[j*3+2]];
        if (tile === Wear.Fold) { cuff.push(at); continue; }
        expect(c[4*j+2]).toBe(0);
        sleeve.push(at);
        depth.push((x*(at[0]-b[4])+y*(at[1]-b[5])+z*(at[2]-b[6]))/Math.hypot(x,y,z));
      }
      expect(sleeve.length).toBe(n.name.endsWith('/0') ? 13 : 9);
      expect(Math.max(...depth)-Math.min(...depth)).toBeLessThan(.00001);
      expect(sleeve.every(p => cuff.some(q => p.every((v,j) => Math.abs(v-q[j]) < .000001)))).toBe(true);
    }
  }
});

test('the packed page needs only one set of faces and the hats and gloves for that road', () => {
  let old = 0, kept = 0;
  const trip = (weather: 'wet' | 'snow' | 'warm') => {
    const raw = all.find(a => a.weather === weather)!.source;
    const packed = unpackNodes(packNodes(cast(raw,weather),undefined,.0005,9));
    old += raw.reduce((sum,n) => sum+count(n),0);
    kept += packed.reduce((sum,n) => sum+count(n),0);
    expect(cast(packed,weather) === packed).toBe(true);
    if (weather !== 'wet') for (const n of packed) expect(n.parts.every(p => p.material === weather)).toBe(true);
    return packed;
  };
  const people = trip('wet');
  for (const weather of ['wet','warm','snow'] as const) {
    const hats = weather === 'wet' ? [] : trip(weather);
    const came = faces(people,weather,hats), raw = faces(wet,weather,all.find(a => a.weather === weather)!.source);
    expect(came.map(n => [n.name,count(n)])).toEqual(raw.map(n => [n.name,count(n)]));
    for (let i = 0; i < came.length; i++) {
      expect(came[i].parts[0] === people[i].parts[0]).toBe(true);
      expect(came[i].parts.map(p => p.color)).toEqual(raw[i].parts.map(p => p.color));
    }
  }
  expect(3*kept).toBeLessThan(old);
});
