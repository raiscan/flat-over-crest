import type { Ground, LookId, RivalFrame, SimEvent, StageData, VehicleState } from '../../contracts.ts';
import { fetchImage } from '../../shared/files.ts';
import { sphereVisible } from '../frame.ts';
import type { Device, Mesh, Tex } from '../gl.ts';
import { loadGLB, mergeParts, uploadPart, type Node, type Part } from '../glb.ts';
import type { IdList } from '../ids.ts';
import { LAMP_VIEW } from '../lamps.ts';
import { nearer } from '../nearer.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface } from '../surface.ts';
import { updateSpectator, type Spectator } from './crowd.ts';
import { crowdWardrobe, layOut, Motion, type PropInstance } from './layout.ts';
import { PLACE } from '../../stage/places.ts';
import { lateLook } from '../place/index.ts';
import { AIRS } from '../places.ts';
import { propSurface } from './material.ts';
import { POSE_STRIDE, POSE_WIDTH, writePose, inHand } from './pose.ts';

/** A row of happy customers, just as the pizza comes down. */
function cheer(people: Spectator[], events: readonly SimEvent[]) {
  for (const e of events) {
    if (e.type !== 'trick' || e.what !== 'delivered') continue;
    for (const p of people) if (!p.escaping && (e.pos[0] - p.x) ** 2 + (e.pos[2] - p.z) ** 2 < 22) {
      p.look = 1; p.jump = .022 - .22 * p.phase;
    }
  }
}

/** the things on this stage, for whoever knocks them over (src/gfx/loose.ts) */
export interface Site {
  props: readonly PropInstance[]; people: readonly Spectator[]; /** the models as they came, until somebody has taken what they need */ catalog: ReadonlyMap<string, Node> | null; snowy: boolean; atlas: Tex;
  /** 1 = not there any more */ gone: Uint8Array; /** from this one on: what stands there only when the longer way of a circuit is shut */ shut: number;
  /** how far the two feet of an arch are pushed aside, in its own axes (x and z of the left one, x and z of the right one) */ sway(id: number, feet: ArrayLike<number>): void;
}
export interface Props extends Drawable {
  readonly site: Site | null;
  /** metres that the arches over the road stand higher than usual, for whoever would not fit under them */ tall: number;
  load(stage: StageData, ground: Ground, progress: (done: number) => void): Promise<void>;
  update(dt: number, time: number, car: VehicleState | null, horn?: boolean, other?: RivalFrame | null, events?: readonly SimEvent[]): void;
}

interface Instance extends PropInstance {
  id: number;
  boundsY: number;
  radius: number;
}

interface Batch {
  mode: number;
  lods: Mesh[];
  instances: Instance[];
  scratch: Uint32Array[];
  selected: Uint32Array;
  bases: Uint32Array;
  counts: Uint32Array;
  range: number;
  big: boolean;
  crowdBatch: 'regular' | 'far' | 'shadow';
  /** painted from the place's own picture */ own: boolean;
}

interface StageProps {
  ground: Ground;
  snowy: boolean;
  look: LookId;
  batches: Batch[];
  people: Spectator[];
  visible: Uint8Array;
  poses: Float32Array;
  poseTex: Tex;
  placementTex: Tex;
  atlas: Tex;
  /** the picture of the place's own things */ own: Tex | undefined;
  folk: Tex | undefined;
  uploadBounds: { height: number };
  site: Site;
  stands?: ReturnType<typeof seats>;
}

/** The stands are laid out in seating order. Send one block of bones at a time, often for the neighbours and
 * less often in the distance. A long step there mustn't smear a raised arm across the next eight pictures. */
function seats(poses: Float32Array, people: Spectator[]) {
  const blocks = [];
  for (let i = 0; i < people.length; i += 64) {
    const end = Math.min(people.length, i + 64);
    blocks.push({ y: i, height: end - i, poses: poses.subarray(i * POSE_STRIDE, end * POSE_STRIDE), elapsed: 0 });
  }
  return { blocks, frame: 0 };
}

/** the picture, four shadow maps and the lamps, six sides of the light probe, the rear mirrors */
const VIEWS = 13;
const LEVELS = 3;
const PEOPLE_RANGE = 160;
const PEOPLE_FAR = 39;
/** where somebody has the lights on: how bright the windows of the houses are, against middle grey */
const HOMELY: Partial<Record<LookId, number>> = { fjell_night: 7, fjell_dusk: 5, col_storm: 3.4, glen_rain: 2.6, glen_mist: 2.2 };
const PROP_RECORD_WIDTH = 4;
const PROP_RECORDS_PER_ROW = 32;
const PROP_WIDTH = PROP_RECORD_WIDTH * PROP_RECORDS_PER_ROW;
const CAP_MAIN_TRIANGLES = 385000;

function resources(g: Device, state: StageProps) {
  for (const batch of state.batches) for (const mesh of batch.lods) g.freeMesh(mesh);
  g.freeTexture(state.poseTex);
  g.freeTexture(state.placementTex);
  g.freeTexture(state.atlas);
  g.freeTexture(state.own);
  g.freeTexture(state.folk);
}

/**
 * People keep their skin weights in the vertex colour, which the packed models store byte by byte: red = how open to the sky,
 * green = the two joints (upper and lower half), blue = share of the second one, alpha = what it is made of.
 * The distant pair is a man (the first `men` vertices) and a woman in one mesh; everybody folds one of them away.
 */
function person(part: Part, men = 0): [Part, Uint8Array] {
  const from = part.color!, color = new Uint8Array(from.length), extra = new Uint8Array(from.length);
  for (let i = 0; i < from.length; i += 4) {
    color[i] = color[i + 1] = color[i + 2] = from[i]; color[i + 3] = from[i + 3];
    extra[i] = from[i + 1] >> 4; extra[i + 1] = from[i + 1] & 15; extra[i + 2] = from[i + 2];
    if (men) extra[i + 3] = i < men * 4 ? 1 : 2;
  }
  return [{ ...part, color }, extra];
}

/** At a distance one man, one woman (for the children too) and one marshal stand for everybody, in two draws. */
const SLIGHT = new Set([1, 4, 5, 7, 9, 10, 12, 14, 19]);
/** Whose waterproof has a hood to put up, and when they do. */
const HOODED = new Set([3, 5, 10, 12, 13, 16]);

function buildBatch(g: Device, instances: Instance[], models: Node[], crowdBatch: Batch['crowdBatch'] = 'regular', men = 0) {
  const near = models[0];
  if (!near) throw new Error('Missing props mesh: ' + instances[0].model);
  let x = 0, z = 0, bottom = Infinity, top = -Infinity;
  for (const part of near.parts) {
    const p = part.position;
    for (let j = 0; j < p.length; j += 3) {
      x = Math.max(x, Math.abs(p[j]));
      z = Math.max(z, Math.abs(p[j + 2]));
      bottom = Math.min(bottom, p[j + 1]);
      top = Math.max(top, p[j + 1]);
    }
  }
  const mode = instances[0].mode;
  const human = mode === Motion.Person;
  const center = (top + bottom) * .5, yh = (top - bottom) * .5;
  for (const p of instances) {
    p.boundsY = center * p.sy;
    p.radius = human ? 1.55 * p.sy : Math.hypot(x * p.sx, yh * p.sy + Math.abs(p.rise) * .5, z * p.sz)
      + Math.max(Math.abs(p.leftFoot), Math.abs(p.rightFoot)) + .14;
  }
  const sample = instances[0];
  const hx = x * sample.sx, hy = yh * sample.sy, hz = z * sample.sz;
  const big = !human && mode !== Motion.Tape && mode !== Motion.Flag
    && Math.max(hx * hy, hx * hz, hy * hz) > .83;
  const name = instances[0].model;
  const range = human ? PEOPLE_RANGE : big ? 870 : name === 'snowpole' ? 220 : 285;
  const batch: Batch = {
    mode, lods: [], instances, range, big, crowdBatch, own: false,
    scratch: Array.from({ length: LEVELS }, () => new Uint32Array(instances.length)),
    selected: new Uint32Array(LEVELS), bases: new Uint32Array(VIEWS * LEVELS), counts: new Uint32Array(VIEWS * LEVELS),
  };
  try {
    for (const model of models) {
      const part = model.parts.length === 1 ? model.parts[0] : mergeParts(model.parts);
      // The shared shader needs an integer stream even for static meshes.
      const [body, extra] = human ? person(part, men) : [part, new Uint8Array(part.position.length / 3 * 4)] as const;
      batch.lods.push(uploadPart(g, body, extra));
    }
  } catch (error) {
    for (const mesh of batch.lods) g.freeMesh(mesh);
    throw error;
  }
  return batch;
}

function makeStage(g: Device, stage: StageData, ground: Ground, layout: ReturnType<typeof layOut>,
  models: Node[], bitmap: ImageBitmap, faces: ImageBitmap | null, things: Node[], picture: ImageBitmap | null): StageProps {
  const { people, props } = layout, groups = new Map<string, Instance[]>();
  const rows = Math.max(1, Math.ceil(props.length / PROP_RECORDS_PER_ROW));
  const placements = new Float32Array(PROP_WIDTH * rows * 4);
  const poses = new Float32Array(POSE_STRIDE * Math.max(1, people.length));
  const batches: Batch[] = [];
  const visible = new Uint8Array(people.length);

  for (let id = 0; id < props.length; id++) {
    const p = props[id], offset = id * PROP_RECORD_WIDTH * 4;
    placements.set([p.x, p.y, p.z, p.yaw, p.sx, p.sy, p.sz, p.rise, p.seed, p.person, p.leftFoot, p.rightFoot], offset);
    if (p.mode === Motion.Person) {
      placements[offset + 10] = inHand(people[p.person]) + (AIRS[stage.spec.look].rain > 0 && HOODED.has(people[p.person].style) ? 8 : 0);
      placements[offset + 11] = SLIGHT.has(people[p.person].style) ? 2 : 1;
    }
    const instance = { ...p, id, boundsY: 0, radius: 0 };
    const group = groups.get(p.model);
    if (group) group.push(instance);
    else groups.set(p.model, [instance]);
  }
  for (let i = 0; i < people.length; i++) writePose(poses, i, people[i], 0, true);
  const catalog = new Map([...models, ...things].map(node => [node.name, node])), theirs = new Set(picture ? things.map(node => node.name) : []);
  let atlas: Tex | undefined, own: Tex | undefined, folk: Tex | undefined, placementTex: Tex | undefined, poseTex: Tex | undefined;
  try {
    const spectators: Instance[] = [];
    for (const [name, instances] of groups) {
      const lods: Node[] = [];
      for (let i = 0; i < LEVELS; i++) {
        const model = catalog.get(name + '/' + i);
        if (model) lods.push(model);
      }
      const batch = buildBatch(g, instances, lods); batch.own = theirs.has(name + '/0'); const reach = lateLook(stage.spec.place)?.things?.reach; batch.range = reach?.[name] ?? Math.max(batch.range, (batch.range === PEOPLE_RANGE ? reach?.people : reach?.rest) ?? 0); batches.push(batch);
      if (instances[0].mode === Motion.Person) spectators.push(...instances);
    }
    // A distant spectator silhouette is enough for soft sun and headlight shadows.
    // Every instance uses its own live pose, size and position in this single batch.
    if (spectators.length) {
      batches.push(buildBatch(g, spectators, [catalog.get('person0/2')!], 'shadow'));
      const distant = new Map<number, Instance[]>();
      for (const p of spectators) {
        const style = people[p.person].style;
        const representative = style === 16 || style === 17 ? 16 : stage.spec.arena && SLIGHT.has(style) ? 1 : 0;
        const list = distant.get(representative);
        if (list) list.push(p);
        else distant.set(representative, [p]);
      }
      for (const [style, instances] of distant) {
        const model = catalog.get('person' + style + '/2')!;
        if (style || stage.spec.arena) batches.push(buildBatch(g, instances, [model], 'far'));
        else batches.push(buildBatch(g, instances, [{ ...model, parts: [...model.parts, ...catalog.get('person1/2')!.parts] }], 'far',
          model.parts.reduce((n, part) => n + part.position.length / 3, 0)));
      }
    }
    if (stage.spec.arena) for (const b of batches) if (b.crowdBatch === 'far') b.range = 315;
    // Draw solid roadside furniture first and keep the crowd's triangle budget separate.
    batches.sort((a, b) => Number(a.mode === Motion.Person) - Number(b.mode === Motion.Person));
    atlas = g.texture({ width: bitmap.width, height: bitmap.height, format: 'srgb8a', levels: 6, filter: 'mip', aniso: 4, name: 'props atlas' });
    g.upload(atlas, bitmap);
    g.mips(atlas);
    if (picture) {
      own = g.texture({ width: picture.width, height: picture.height, format: 'srgb8a', levels: 6, filter: 'mip', aniso: 4, name: 'own things' });
      g.upload(own, picture);
      g.mips(own);
    }
    if (faces) {
      folk = g.texture({ width: faces.width, height: faces.height, format: 'srgb8a', levels: 7, filter: 'mip', aniso: 4, name: 'people' });
      g.upload(folk, faces);
      g.mips(folk);
    }
    placementTex = g.texture({ width: PROP_WIDTH, height: rows, format: 'rgba32f', filter: 'nearest', name: 'prop placements' });
    g.upload(placementTex, placements);
    poseTex = g.texture({ width: POSE_WIDTH, height: Math.max(1, people.length), format: 'rgba32f', filter: 'nearest', name: 'spectator poses' });
    g.upload(poseTex, poses);
    const gone = new Uint8Array(props.length), placed = placementTex, row = { y: 0, height: 1 };
    const site: Site = { props, people, shut: layout.shut, catalog, snowy: PLACE[stage.spec.place].snow, atlas, gone, sway(id, feet) {
      placements.set(feet, id * PROP_RECORD_WIDTH * 4 + 12); row.y = Math.floor(id / PROP_RECORDS_PER_ROW); g.upload(placed, placements.subarray(row.y * PROP_WIDTH * 4, (row.y + 1) * PROP_WIDTH * 4), row);
    } };
    return { ground, site, stands: stage.spec.arena ? seats(poses, people) : undefined, snowy: site.snowy, look: stage.spec.look, batches, people, visible, poses, poseTex, placementTex, atlas, own, folk, uploadBounds: { height: people.length } };
  } catch (error) {
    for (const batch of batches) for (const mesh of batch.lods) g.freeMesh(mesh);
    g.freeTexture(placementTex); g.freeTexture(poseTex); g.freeTexture(atlas); g.freeTexture(own); g.freeTexture(folk);
    throw error;
  }
}

function viewSlot(kind: 'main' | 'shadow' | 'probe', index: number): number {
  return (kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index) * LEVELS;
}

export function createProps(r: Renderer): Props {
  const g = r.g, programs = compileSurface(g, propSurface);
  let state: StageProps | null = null, loadId = 0;
  return {
    get site() { return state?.site ?? null; }, tall: 0,
    async load(stage, ground, progress) {
      const id = ++loadId, layout = layOut(stage, ground);
      const stageFiles: Promise<Node[]>[] = [], look = lateLook(stage.spec.place), { things } = look ?? {};
      if (layout.props.some(p => p.mode !== Motion.Person && p.model !== 'barn' && p.model !== 'cabin')) stageFiles.push(loadGLB('props/dressing.glb'));
      if (layout.props.some(p => p.model === 'barn' || p.model === 'cabin')) stageFiles.push(loadGLB('props/homes-' + (look?.homes ?? stage.spec.place) + '.glb'));
      if (layout.people.length) stageFiles.push(loadGLB('props/crowd-' + crowdWardrobe(stage.spec.place) + '.glb'));
      const img = fetchImage('props/surfaces.webp'), ownModels = things ? Promise.all([things.models, ...[things.also ?? []].flat()].map(f => loadGLB(`props/${f}.glb`))).then(l => l.flat()) : Promise.resolve([]), ownPicture = things?.picture ? fetchImage(`props/${things.picture}.webp`) : Promise.resolve(null);
      let done = 0;
      const people = layout.people.length ? fetchImage('props/people.webp') : Promise.resolve(null);
      const pending = await Promise.allSettled([img, people, ownPicture, ownModels, ...stageFiles.map(async file => {
        const result = await file;
        if (id === loadId) progress(++done / (stageFiles.length + 1));
        return result;
      })]);
      const [bitmap, faces, picture] = pending.slice(0, 3).map(p => p.status === 'fulfilled' ? p.value as ImageBitmap | null : null), bad = pending.find(p => p.status === 'rejected');
      try {
        if (bad) throw bad.reason;
        if (id !== loadId) return;
        const [own, ...models] = pending.slice(3).map(p => (p as PromiseFulfilledResult<unknown>).value as Node[]);
        const next = makeStage(g, stage, ground, layout, models.flat(), bitmap!, faces, own, picture);
        if (state) resources(g, state);
        state = next;
        progress(1);
      } finally {
        bitmap?.close();
        faces?.close();
        picture?.close();
      }
    },

    update(dt, time, own, ownHorn, other, events) {
      if (!state || !state.people.length) return;
      const s = state, eye = r.view.pos;
      if (events?.length) cheer(s.people, events);
      if (other?.events.length) cheer(s.people, other.events);
      if (s.stands) {
        const { blocks, frame } = s.stands;
        for (let j = 0; j < blocks.length; j++) {
          const b = blocks[j], mid = s.people[b.y + (b.height >> 1)];
          const d2 = (mid.x - eye[0]) ** 2 + (mid.z - eye[2]) ** 2;
          const every = d2 < 27 ** 2 ? 1 : d2 < 50 ** 2 ? 4 : 10;
          b.elapsed += dt;
          if (frame && !r.reset && (frame + j * 3) % every) continue;
          for (let i = b.y; i < b.y + b.height; i++) {
            const p = s.people[i], car = own && other ? nearer(p.x, p.z, own, other.car) : own;
            updateSpectator(p, s.ground, b.elapsed, car, car === own ? ownHorn : other?.horn);
            writePose(s.poses, i, p, time, !frame || r.reset || every > 1 || b.elapsed > dt);
          }
          b.elapsed = 0;
          g.upload(s.poseTex, b.poses, b);
        }
        s.stands.frame++;
        return;
      }
      const poseRange = PEOPLE_RANGE * Math.min(2, r.view.zoom) + 19;
      let upload = false;
      for (let i = 0; i < s.people.length; i++) {
        const p = s.people[i], x = p.x - eye[0], z = p.z - eye[2];
        const nearView = x * x + z * z < poseRange * poseRange;
        const car = own && other ? nearer(p.x, p.z, own, other.car) : own, horn = car === own ? ownHorn : other?.horn;
        const nearCar = car && Math.abs(p.x - car.pos[0]) < Math.abs(car.vel[0]) * 1.2 + 63
          && Math.abs(p.z - car.pos[2]) < Math.abs(car.vel[2]) * 1.2 + 63;
        if (nearView || nearCar || p.x !== p.homeX || p.z !== p.homeZ || p.look > .001) {
          updateSpectator(p, s.ground, dt, car, horn);
        }
        if (nearView) {
          writePose(s.poses, i, p, time, !s.visible[i] || r.reset);
          upload = true;
        }
        s.visible[i] = Number(nearView);
      }
      if (upload) g.upload(s.poseTex, s.poses, s.uploadBounds);
    },

    collect(kind, index, view, ids) {
      if (!state) return;
      const slot = viewSlot(kind, index), main = kind === 'main', probe = kind === 'probe';
      const lamps = kind === 'shadow' && index === LAMP_VIEW;
      const cx = view.pos[0], cy = view.pos[1], cz = view.pos[2], eye = r.view.pos, zoom = main ? Math.min(2, r.view.zoom) : 1;
      const detail = state.stands ? 21 : PEOPLE_FAR;
      let triangles = 0;
      for (const b of state.batches) {
        const human = b.mode === Motion.Person;
        b.counts.fill(0, slot, slot + LEVELS);
        if (human && (b.crowdBatch === 'shadow' ? kind !== 'shadow' : !main)) continue;
        if (probe && !b.big || kind === 'shadow' && index > 1 && index < 4 && !b.big) continue;
        b.selected.fill(0);
        for (const p of b.instances) {
          if (state.site.gone[p.id]) continue;
          const person = human ? state.people[p.person] : null;
          const x = person ? person.x : p.x, y = person ? person.y : p.y, z = person ? person.z : p.z;
          const ex = x - eye[0], ey = y - eye[1], ez = z - eye[2];
          const d2 = ex * ex + ey * ey + ez * ez;
          if (human && main && ((b.crowdBatch === 'far') !== (d2 >= detail * detail * zoom * zoom))) continue;
          const range = probe ? Math.min(430, b.range) : kind === 'shadow' ? Math.min(b.range, index < 2 || index === 4 ? 115 : 520) : b.range * zoom;
          if (d2 > range * range || !sphereVisible(view.planes, view.planeCount, x - cx, y + p.boundsY - cy, z - cz, p.radius)) continue;
          const l0 = (human ? state.stands ? 10 : 17 : b.big ? 35 : 23) * zoom, l1 = (human ? detail : b.big ? 95 : 58) * zoom;
          let lod = Math.min(b.lods.length - 1, d2 < l0 * l0 ? 0 : d2 < l1 * l1 ? 1 : 2);
          if (!main) lod = Math.min(b.lods.length - 1, lod + 1);
          if (main && human && triangles + b.lods[lod].triangles > CAP_MAIN_TRIANGLES) lod = b.lods.length - 1;
          if (main && human) triangles += b.lods[lod].triangles;
          const at = b.selected[lod]++;
          b.scratch[lod][at] = p.id;
        }
        for (let lod = 0; lod < b.lods.length; lod++) {
          const n = b.selected[lod];
          if (!n || !ids.room(n)) continue;
          b.bases[slot + lod] = ids.mark;
          b.counts[slot + lod] = n;
          const scratch = b.scratch[lod];
          for (let i = 0; i < n; i++) ids.push(scratch[i]);
        }
      }
    },

    draw(pass, index, ids: IdList) {
      if (!state) return;
      const slot = viewSlot(pass === 'g' ? 'main' : pass, index);
      const p = programs[pass].use().t('uProps', state.placementTex).t('uPoses', state.poseTex)
        .t('uPropAtlas', state.atlas).t('uPeople', state.folk ?? state.atlas).f('uSnowProps', state.snowy ? 1 : 0).f('uHomely', (HOMELY[state.look] ?? AIRS[state.look].windows ?? 0) * 0.18 / r.air.exposure);
      if (pass === 'probe') bindShadow(g, p, r.shadows.target.depth);
      g.cull('back');
      let own = false;
      for (const b of state.batches) {
        for (let lod = 0; lod < b.lods.length; lod++) {
          const count = b.counts[slot + lod];
          if (!count) continue;
          if (b.own !== own) p.t('uPropAtlas', (own = b.own) ? state.own! : state.atlas);
          p.i('uMode', b.mode); if (b.mode === Motion.Arch) p.f('uTall', this.tall);
          ids.bind(p, b.bases[slot + lod]);
          g.draw(b.lods[lod], count);
        }
      }
    },
  };
}
