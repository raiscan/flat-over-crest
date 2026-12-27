import { describe, expect, test } from 'bun:test';
import { CAR_SPEC, type Vec3 } from '../../src/contracts.ts';
import { plugIn, unplug } from './fakecard.ts';
import { Device } from '../../src/gfx/gl.ts';
import { compileSurface, type SurfaceDef } from '../../src/gfx/surface.ts';
import { height } from '../../src/gfx/atlas/relief.ts';
import { cues } from '../../src/gfx/opening/cues.ts';
import { Flight } from '../../src/gfx/opening/flight.ts';
import { Pose } from '../../src/gfx/opening/motion.ts';
import { BAR, END, HEAD, PAPER, SCALE, cue, lands, score } from '../../src/gfx/opening/score.ts';
import { buildWorks } from '../../src/gfx/opening/works.ts';
import { badge } from '../../src/gfx/opening/works/badge.ts';
import { mesh, radius } from '../../src/gfx/opening/works/bench.ts';
import { programme } from '../../src/gfx/opening/works/index.ts';
import { cast } from '../../src/ui/opening.ts';

describe('the opening', () => {
  test('replay after a skip replaces just the programs of the visiting scene', () => {
    const g = new Device(plugIn());
    try {
      const map: SurfaceDef = { name:'map', passes:['g','shadow'], vertex:'', surface:'' };
      const table = { ...map, name:'table' }, stay = compileSurface(g,map), n = g.asked;
      for (let i=0; i<3; i++) {
        const p = compileSurface(g,table), release = g.ownPrograms(n);
        expect(p.g.disposed).toBe(false); expect(p.shadow.disposed).toBe(false);
        expect(compileSurface(g,table)).toBe(p);
        expect(g.asked).toBe(n+2);
        if (i) p.g.use();
        release();
        expect(g.asked).toBe(n);
        expect(p.g.disposed).toBe(true);
        expect(compileSurface(g,map)).toBe(stay);
        expect(stay.g.disposed).toBe(false);
      }
    } finally { unplug(); }
  });

  test('every land has a turn, with its last click inside the allotted bars', () => {
    const parts = programme();
    expect(new Set(parts.keys())).toEqual(new Set(lands));
    for (const [land, works] of parts) for (const work of works) {
      const limit = score[land].bars * BAR;
      expect(work.length).toBeGreaterThan(0); expect(work.length).toBeLessThanOrEqual(limit);
      for (const sound of work.sounds) {
        expect(sound.at).toBeGreaterThanOrEqual(0);
        expect(sound.at + (sound.long ?? 0)).toBeLessThanOrEqual(limit + 1e-6);
        expect(sound.weight).toBeGreaterThanOrEqual(0); expect(sound.weight).toBeLessThanOrEqual(1);
      }
    }
    const marks = cues();
    expect(marks.filter(m => m.kind === 'switch').map(m => m.at)).toEqual([1.5, 94.5]);
    expect(marks.every(m => m.at <= END && m.distance > 0 && Math.abs(m.x) <= 1)).toBe(true);
    expect(marks.find(m => m.kind === 'lighthouse')?.at).toBe(32.25);
  });

  test('the big sounds land on their beats with the source in shot and in focus', () => {
    const flight = new Flight(), marks = cues();
    for (const [at, kind] of [[1.5,'switch'],[32.25,'lighthouse'],[34.5,'splash'],[40.5,'slam'],[46.5,'bell'],
      [55.5,'door'],[56.25,'splash'],[62.25,'bell'],[65.25,'bell'],[82.5,'slam'],[91.5,'sheep'],[94.5,'switch']] as const) {
      const m = marks.find(m => m.at === at && m.kind === kind)!;
      expect(m).toBeDefined();
      const { eye, up, back, fov, focus } = flight.at(at);
      const along = (v: Vec3) => m.pos.reduce((s,p,i) => s + (p*SCALE - eye[i])*v[i],0);
      const depth = -along(back);
      expect(Math.abs(m.x)).toBeLessThan(.3);
      expect(Math.abs(along(up))).toBeLessThan(.7 * depth * Math.tan(fov/2));
      expect(Math.abs(depth/focus-1)).toBeLessThan(.17);
    }
  });

  test('seeking in either direction gives the same poses, including the previous picture', () => {
    for (const small of [true,false]) for (const [land, group] of programme()) {
      const { motion } = buildWorks(group, small);
      const t = score[land].bars * BAR * .43, earlier = t - 1/60, half = motion.count * 16;
      motion.at(t, earlier); const before = motion.data.slice();
      motion.at(END - cue(land), 0);
      motion.sample(earlier); expect(motion.data.slice(0,half)).toEqual(before.slice(half));
      motion.at(t, earlier); expect(motion.data).toEqual(before);
      expect(motion.data.every(Number.isFinite)).toBe(true);
    }
  });

  test('the whole board fits under the lamp for half a second before the dive', () => {
    const f = new Flight();
    for (let i=0; i<=30; i++) {
      f.at(7.92+i/60);
      for (const x of [-9.66,9.66]) for (const z of [-7.26,7.26]) {
        const along = (v: Vec3) => (x*SCALE-f.eye[0])*v[0] + (.11*SCALE-f.eye[1])*v[1] + (z*SCALE-f.eye[2])*v[2];
        const h = -along(f.back)*Math.tan(f.fov/2);
        expect(Math.abs(along(f.up))).toBeLessThan(h);
        expect(Math.abs(along(f.right))).toBeLessThan(h*16/9);
      }
    }
  });

  test('the post office and lighthouse lock on the original survey', () => {
    for (const [land, name, point] of [['village','slates',PAPER], ['coast','gallery',HEAD]] as const) {
      const { k, motion } = buildWorks(programme().get(land)!, false);
      const [x,z] = point, y = height(land,x,z) + .5, p: Vec3 = [0,0,0], piece = k.names.indexOf(name);
      motion.sample(0); expect(motion.put(piece).point(x,y,z,p)[1]).toBeLessThan(y-.45);
      motion.sample(2.25); motion.put(piece).point(x,y,z,p);
      expect(p[0]).toBeCloseTo(x,5); expect(p[1]).toBeCloseTo(y,5); expect(p[2]).toBeCloseTo(z,5);
    }
  });

  test('the gear train has equal and opposite pitch speeds, and a carried point follows its hinge', () => {
    const a = 22, b = 14, m = .0125, r = radius(a,m), s = radius(b,m);
    expect((mesh(a,b,.4)-mesh(a,b,0))*s).toBeCloseTo(-.4*r,9);
    const hinge = new Pose().turn('z', Math.PI/2, 2,3,0).shift(0,.5,0);
    const pin = new Pose().shift(1,0,0).follow(hinge);
    expect(pin.point(2,3,0,[0,0,0])).toEqual([2,4.5,0]);
  });

  test('the camera stays above the plaster, with a clear view into the two lakes', () => {
    const f = new Flight();
    for (let frame = 0; frame < END*60; frame += 5) {
      const t = frame/60; f.at(t);
      const [x,y,z] = f.eye.map(a => a/SCALE);
      if (y < height('village',x,z) + .01 || !Number.isFinite(y + f.focus)) throw Error('camera underground at ' + t);
      for (const land of ['jarvi', 'glen'] as const) {
        const local = t - cue(land), { centre: [u,v,w], bars } = score[land];
        if (local < .45 || local > bars*BAR-.45) continue;
        for (let i=1; i<40; i++) {
          const k = i/40;
          if (height(land, x+(u-x)*k, z+(w-z)*k) > y+(v-y)*k) throw Error(land + ' behind the ridge at ' + t);
        }
      }
    }
  });

  test('either badge locks to the lamp, with one sticking letter and a complete face after one beat', () => {
    for (const title of ['throttles', 'cones'] as const) {
      const { k,motion } = buildWorks([badge(title)], false);
      const last = k.names.findIndex(n => n.endsWith(' S')), first = k.names.findIndex(n => n.endsWith(' G'));
      motion.sample(88.5);
      expect(motion.put(first).row[5]).toBeCloseTo(1);
      expect(motion.put(last).row[5]).toBeLessThan(0);
      motion.sample(89.25);
      motion.put(last).row.forEach((x,i) => expect(x).toBeCloseTo(motion.put(first).row[i],6));
      motion.sample(86);
      expect(motion.put(first).row[0]).toBe(0);
    }
  });

  test('cards have time to be read and keep the surprises out', () => {
    for (const c of cast) {
      expect(c.to - c.from).toBeGreaterThanOrEqual(2.2);
      expect(c.line.split(/\s+/).length).toBeLessThanOrEqual(7);
      for (const spec of Object.values(CAR_SPEC)) if (spec.fan) expect((c.name + ' ' + c.line).toLowerCase()).not.toContain(spec.name.toLowerCase());
    }
  });
});
