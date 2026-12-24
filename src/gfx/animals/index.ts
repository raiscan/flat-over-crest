import type { Ground, StageData, VehicleState } from '../../contracts.ts';
import { fetchImage, fetchJSON } from '../../shared/files.ts';
import { sphereVisible } from '../frame.ts';
import type { Mesh, Tex } from '../gl.ts';
import { loadGLB, uploadPart } from '../glb.ts';
import type { IdList } from '../ids.ts';
import { LAMP_VIEW } from '../lamps.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface } from '../surface.ts';
import { createBirds, type Birds } from './birds.ts';
import { live, type Animal } from './mind.ts';
import { settle, type Group } from './place.ts';
import { makeRig, POSE_STRIDE, POSE_WIDTH, strideRate, writePose, type Rig } from './pose.ts';
import type { RigFile, Species } from './species.ts';
import { animalSurface } from './surface.ts';

export interface Animals extends Drawable {
  load(stage: StageData, ground: Ground, progress?: (done: number) => void): Promise<void>;
  update(dt: number, time: number, car: VehicleState | null, horn: boolean): void;
  /** for tests and pictures */ readonly herds: readonly Group[]; readonly all: readonly Animal[]; readonly birds: Birds;
}

const VIEWS = 12, LODS = 3;
/** one kind of animal: meshes, coat, who is of this kind, and for each view which of them at which detail */
interface Kind { species: Species; rig: Rig; lods: Mesh[]; coat: Tex; bumps: Tex; ids: number[]; high: number; near: number; mid: number; range: number; pick: Uint32Array[]; base: Uint32Array; count: Uint32Array }
interface State { ground: Ground; kinds: Kind[]; of: Kind[]; animals: Animal[]; groups: Group[]; poses: Float32Array; tex: Tex; shown: Uint8Array; size: { height: number }; snowy: number }

const slotOf = (kind: 'main' | 'shadow' | 'probe', i: number) => (kind === 'main' ? 0 : kind === 'shadow' ? 1 + i : 6 + i) * LODS;

/** Animals beside the stage: only in the picture, never in the simulation. */
export function createAnimals(r: Renderer): Animals {
  const g = r.g, programs = compileSurface(g, animalSurface), birds = createBirds(r), none: never[] = []; let state: State | null = null, turn = 0;
  const free = (s: State) => { for (const k of s.kinds) { k.lods.forEach(m => g.freeMesh(m)); g.freeTexture(k.coat); g.freeTexture(k.bumps); } g.freeTexture(s.tex); };
  async function picture(path: string, colour: boolean): Promise<Tex> {
    const b = await fetchImage(path), t = g.texture({ width: b.width, height: b.height, format: colour ? 'srgb8a' : 'rgba8', levels: 7, filter: 'mip', aniso: 4, name: path }); g.upload(t, b); g.mips(t); b.close(); return t;
  }
  return {
    get herds() { return state?.groups ?? none; }, get all() { return state?.animals ?? none; }, birds,

    async load(stage, ground, progress) {
      const mine = ++turn, rigs = await fetchJSON<Record<string, RigFile>>('animals/animals.json'), { animals, groups, roosts, hides } = settle(stage, ground, name => name in rigs), names = [...new Set(animals.map(a => a.kind.name))]; let done = 0;
      const kinds = await Promise.all(names.map(async (name): Promise<Kind> => {
        const [nodes, coat, bumps] = await Promise.all([loadGLB(`animals/${name}.glb`), picture(`animals/${name}_col.webp`, true), picture(`animals/${name}_nrm.jpg`, false)]);
        const species = animals.find(a => a.kind.name === name)!.kind, ids = animals.flatMap((a, i) => a.kind.name === name ? [i] : []), high = rigs[name].height, lods = [0, 1, 2].map(i => uploadPart(g, nodes.find(n => n.name === `${name}/${i}`)!.parts[0])); progress?.(++done / names.length);
        return { species, rig: makeRig(rigs[name], species), lods, coat, bumps, ids, high, near: 9 + high * 7, mid: 22 + high * 19, range: 190 + high * 130, pick: lods.map(() => new Uint32Array(ids.length)), base: new Uint32Array(VIEWS * LODS), count: new Uint32Array(VIEWS * LODS) };
      }));
      const rows = Math.max(1, animals.length), next: State = { ground, kinds, of: animals.map(a => kinds.find(k => k.species === a.kind)!), animals, groups, poses: new Float32Array(rows * POSE_STRIDE), tex: g.texture({ width: POSE_WIDTH, height: rows, format: 'rgba32f', filter: 'nearest', name: 'animal poses' }), shown: new Uint8Array(rows), size: { height: rows }, snowy: stage.spec.place === 'fjell' ? 0.55 : 0 };
      if (mine !== turn) { free(next); return; }
      if (state) free(state); state = next; birds.load(stage, ground, roosts, hides); animals.forEach((a, i) => { live(a, ground, 0, null, false); writePose(next.poses, i, a, next.of[i].rig, 0, true); }); g.upload(next.tex, next.poses);
    },

    update(dt, time, car, horn) {
      birds.update(dt, time, car, horn); const s = state; if (!s || !s.animals.length) return; const eye = r.view.pos; let some = false;
      for (let i = 0; i < s.animals.length; i++) {
        const a = s.animals[i], k = s.of[i], x = a.x - eye[0], z = a.z - eye[2], far = x * x + z * z, reach = k.range + 40, near = far < reach * reach;
        if (near || a.hold > 0 || (car && Math.abs(a.x - car.pos[0]) < 110 && Math.abs(a.z - car.pos[2]) < 110)) { if (dt > 0) { live(a, s.ground, Math.min(dt, 0.1), car, horn); a.stride += a.speed * dt * strideRate(a.kind, k.rig, a.scale, a.speed); } }
        if (near) { writePose(s.poses, i, a, k.rig, time, !s.shown[i] || r.reset); some = true; } s.shown[i] = near ? 1 : 0;
      }
      if (some) g.upload(s.tex, s.poses, s.size);
    },

    collect(kind, index, view, ids) {
      birds.collect!(kind, index, view, ids); const s = state; if (!s) return; const slot = slotOf(kind, index), main = kind === 'main', lamps = kind === 'shadow' && index === LAMP_VIEW, eye = r.view.pos, zoom = main ? Math.max(0.2, Math.tan(r.view.fov / 2) / 0.6) : 1, c = view.pos;
      for (const k of s.kinds) {
        const p = k.pick; let n0 = 0, n1 = 0, n2 = 0; const most = main ? k.range / zoom : kind === 'probe' ? 40 + k.high * 22 : lamps ? 120 : index < 2 ? 130 : k.high > 1.4 ? 60 + k.high * 90 : 160;
        for (const i of k.ids) {
          if (!s.shown[i]) continue; const a = s.animals[i], dx = a.x - eye[0], dy = a.y - eye[1], dz = a.z - eye[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), h = k.high * a.scale; if (d > most || !sphereVisible(view.planes, view.planeCount, a.x - c[0], a.y + h * 0.5 - c[1], a.z - c[2], h * 0.72 + 0.35)) continue;
          const q = d * zoom, lod = main ? (q < k.near ? 0 : q < k.mid ? 1 : 2) : kind === 'probe' ? 2 : q < k.near * 1.3 ? 1 : 2; if (lod === 0) p[0][n0++] = i; else if (lod === 1) p[1][n1++] = i; else p[2][n2++] = i;
        }
        for (let l = 0; l < LODS; l++) { const n = l === 0 ? n0 : l === 1 ? n1 : n2; k.count[slot + l] = 0; if (!n || !ids.room(n)) continue; k.base[slot + l] = ids.mark; k.count[slot + l] = n; for (let i = 0; i < n; i++) ids.push(p[l][i]); }
      }
    },

    draw(pass, index, ids: IdList) {
      birds.draw(pass, index, ids); const s = state; if (!s) return; const slot = slotOf(pass === 'g' ? 'main' : pass, index); let p: ReturnType<typeof programs.g.use> | null = null;
      for (const k of s.kinds) {
        if (!(k.count[slot] | k.count[slot + 1] | k.count[slot + 2])) continue;
        if (!p) { p = programs[pass].use().t('uBeasts', s.tex).f('uShine', r.lamps.on && pass === 'g' ? 1 : 0); g.cull('back'); if (pass === 'probe') bindShadow(g, p, r.shadows.target.depth); }
        if (pass !== 'shadow') p.t('uCoat', k.coat).t('uCoatN', k.bumps).f('uHide', k.species.fuzz, 1, s.snowy, 0);
        for (let l = 0; l < LODS; l++) { const n = k.count[slot + l]; if (n) { ids.bind(p, k.base[slot + l]); g.draw(k.lods[l], n); } }
      }
    },
  };
}
