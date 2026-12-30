import { cityKit, marketModels } from '../loosemarket.ts';
import type { Ground, LookId, RivalFrame, SimEvent, StageData, VehicleState } from '../../contracts.ts';
import { fetchImage, spawnWorker } from '../../shared/files.ts';
import { sphereVisible } from '../frame.ts';
import { REAR_VIEW } from '../rear.ts';
import type { Device, Mesh, Tex } from '../gl.ts';
import { loadGLB, mergeParts, uploadPart, type Node, type Part } from '../glb.ts';
import type { IdList } from '../ids.ts';
import { nearer } from '../nearer.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface } from '../surface.ts';
import { direct } from './fair.ts';
import { LOOK_AHEAD, updateSpectator, type Spectator } from './crowd.ts';
import { crowdWardrobe, layOut, Motion, type PropInstance } from './layout.ts';
import { PLACE } from '../../stage/places.ts';
import { lateLook } from '../place/index.ts';
import { AIRS } from '../places.ts';
import { withCrowd } from './outdoors.ts';
import { dyes } from './dyes.ts';
import { Jostle } from './room.ts';
import { CLOSE, FAR, Rows, type Seat } from './rows.ts';
import { patterns, type People } from '../people/index.ts';
import { faces as keepFaces } from './faces.ts';
import { figures } from './figure.ts';
import { equip, gripTable, sizeByte } from './handmesh.ts';
import { dress, racks, tailor, type Wardrobe } from './tailor.ts';
import { Poses, POSE_WIDTH, flagged, inHand } from './pose.ts';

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
  joints?: Tex;
  props: readonly PropInstance[]; people: readonly Spectator[]; /** the models as they came, until somebody has taken what they need */ catalog: ReadonlyMap<string, Node> | null; snowy: boolean; atlas: Tex;
  /** 1 = not there any more */ gone: Uint8Array; /** from this one on: what stands there only when the longer way of a circuit is shut */ shut: number;
  /** how far the two feet of an arch are pushed aside, in its own axes (x and z of the left one, x and z of the right one) */ sway(id: number, feet: ArrayLike<number>): void;
}
export interface Props extends Drawable {
  readonly site: Site | null;
  /** metres that the arches over the road stand higher than usual, for whoever would not fit under them */ tall: number;
  load(stage: StageData, ground: Ground, progress: (done: number) => void): Promise<void>;
  update(dt: number, time: number, car: VehicleState | null, horn?: boolean, other?: RivalFrame | null, events?: readonly SimEvent[], cheese?: import('../../shared/cheese.ts').CheeseFrame): void;
}

interface Instance extends PropInstance, Seat {
  d2: number;
  far?: Batch;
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
  rows: Rows;
  people: Spectator[];
  poses: Poses;
  jostle: Jostle;
  poseTex: Tex;
  /** what a hand looks like in each of its grips */ handTex: Tex | undefined;
  placementTex: Tex;
  atlas: Tex;
  /** the picture of the place's own things */ own: Tex | undefined;
  folk: Tex | undefined;
  site: Site;
}

/** the picture, four shadow maps and the lamps, six sides of the light probe, the rear mirrors */
const VIEWS = 13;
const LEVELS = 3;
const PEOPLE_RANGE = 160;
/** where somebody has the lights on: how bright the windows of the houses are, against middle grey */
const HOMELY: Partial<Record<LookId, number>> = { fjell_night: 7, fjell_dusk: 5, col_storm: 3.4, glen_rain: 2.6, glen_mist: 2.2 };
const PROP_RECORD_WIDTH = 4;
const PROP_RECORDS_PER_ROW = 32;
const PROP_WIDTH = PROP_RECORD_WIDTH * PROP_RECORDS_PER_ROW;

function resources(g: Device, state: StageProps) {
  for (const batch of state.batches) for (const mesh of batch.lods) g.freeMesh(mesh);
  g.freeTexture(state.poseTex);
  g.freeTexture(state.handTex);
  g.freeTexture(state.placementTex);
  g.freeTexture(state.atlas);
  g.freeTexture(state.own);
  g.freeTexture(state.folk);
}

/**
 * People keep their skin weights in the vertex colour, which the packed models store byte by byte: red = how open to the sky,
 * green = the two joints (upper and lower half), blue = share of the second one, alpha = what it is made of.
 */
function person(part: Part, model: string): [Part, Uint8Array] {
  const size = sizeByte(Number(model.slice(6).split('/')[0]));
  const from = part.color!, color = new Uint8Array(from.length), extra = new Uint8Array(from.length);
  for (let i = 0; i < from.length; i += 4) {
    color[i] = color[i + 1] = color[i + 2] = from[i]; color[i + 3] = from[i + 3];
    extra[i] = from[i + 1] >> 4; extra[i + 1] = from[i + 1] & 15; extra[i + 2] = from[i + 2];
    if (extra[i] > 11) { color[i + 1] = size; color[i + 2] = from[i + 3] === 64 ? 0 : 255; } // a hand, or what it holds
  }
  return [{ ...part, color }, extra];
}

/** At a distance one man, one woman (for the children too) and one marshal stand for everybody, in three draws. */
const SLIGHT = new Set([1, 4, 5, 7, 9, 10, 12, 14, 19]);
/** Whose waterproof has a hood to put up, and when they do. */
const HOODED = new Set([3, 5, 10, 12, 13, 16]);

function buildBatch(g: Device, instances: Instance[], models: Node[], crowdBatch: Batch['crowdBatch'] = 'regular') {
  const near = models[0];
  if (!near) throw new Error('Missing props mesh: ' + instances[0].model);
  const mode = instances[0].mode, human = mode === Motion.Person;
  // All three cuts and the shadow share a sphere, scaled with the person.
  // Otherwise the last hat fitted moves its centre for every view. A raised flag reaches further than any arm.
  let x = 0, z = 0, bottom = human ? 0 : Infinity, top = human ? 1.8 : -Infinity;
  if (!human) for (const part of near.parts) {
    const p = part.position;
    for (let j = 0; j < p.length; j += 3) {
      x = Math.max(x, Math.abs(p[j]));
      z = Math.max(z, Math.abs(p[j + 2]));
      bottom = Math.min(bottom, p[j + 1]);
      top = Math.max(top, p[j + 1]);
    }
  }
  const center = (top + bottom) * .5, yh = (top - bottom) * .5;
  for (const p of instances) {
    p.boundsY = center * p.sy;
    p.radius = human ? (flagged(Number(p.model.slice(6))) ? 2.4 : 1.55) * p.sy : Math.hypot(x * p.sx, yh * p.sy + Math.abs(p.rise) * .5, z * p.sz)
      + Math.max(Math.abs(p.leftFoot), Math.abs(p.rightFoot)) + .14;
  }
  const sample = instances[0];
  const hx = x * sample.sx, hy = yh * sample.sy, hz = z * sample.sz;
  const market = instances[0].model.startsWith('market:');
  const big = !market && !human && mode !== Motion.Tape && mode !== Motion.Flag
    && Math.max(hx * hy, hx * hz, hy * hz) > .83;
  const name = instances[0].model;
  const range = market ? 125 : human ? PEOPLE_RANGE : big ? 870 : name === 'snowpole' ? 220 : 285;
  const batch: Batch = {
    mode, lods: [], instances, range, big, crowdBatch, own: false,
    scratch: Array.from({ length: LEVELS }, () => new Uint32Array(instances.length)),
    selected: new Uint32Array(LEVELS), bases: new Uint32Array(VIEWS * LEVELS), counts: new Uint32Array(VIEWS * LEVELS),
  };
  if (crowdBatch === 'far') for (const p of instances) p.far = batch;
  try {
    for (const model of models) {
      const part = model.parts.length === 1 ? model.parts[0] : mergeParts(model.parts);
      // The shared shader needs an integer stream even for static meshes.
      const [body, extra] = human ? person(part, model.name) : [part, new Uint8Array(part.position.length / 3 * 4)] as const;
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
  const rack = racks[clothesAt(stage.spec.place)];
  const catalog = new Map([...models, ...things].map(node => [node.name, node])), theirs = new Set(picture ? things.map(node => node.name) : []);
  const poses = new Poses(people, figures(catalog)), batches: Batch[] = [], colours = dyes(people, props, rack);

  for (let id = 0; id < props.length; id++) {
    const p = props[id], offset = id * PROP_RECORD_WIDTH * 4;
    placements.set([p.x, p.y, p.z, p.yaw, p.sx, p.sy, p.sz, p.rise, p.seed, p.person, p.leftFoot, p.rightFoot], offset);
    if (p.mode === Motion.Person) {
      const style = people[p.person].style;
      placements[offset + 11] = rack[style] + colours[p.person]/16 + (style === 8 || style === 14 ? 1/32 : 0);
      placements[offset + 10] = inHand(people[p.person]) + (rack === racks.wet && AIRS[stage.spec.look].rain > 0 && HOODED.has(style) ? 8 : 0);
    }
    const instance = { ...p, id, d2: 0, boundsY: 0, radius: 0 };
    const group = groups.get(p.model);
    if (group) group.push(instance);
    else groups.set(p.model, [instance]);
  }
  let atlas: Tex | undefined, own: Tex | undefined, folk: Tex | undefined, placementTex: Tex | undefined, poseTex: Tex | undefined, handTex: Tex | undefined;
  try {
    const spectators: Instance[] = [];
    for (const [name, instances] of groups) {
      const lods: Node[] = [];
      const count = instances[0].mode === Motion.Person ? 2 : LEVELS;
      for (let i = 0; i < count; i++) {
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
        const representative = style === 16 || style === 17 ? 16 : SLIGHT.has(style) ? 1 : 0;
        const list = distant.get(representative);
        if (list) list.push(p);
        else distant.set(representative, [p]);
      }
      for (const [style, instances] of distant) {
        const model = catalog.get('person' + style + '/2')!;
        batches.push(buildBatch(g, instances, [model], 'far'));
      }
    }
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
      const { data, width, height } = gripTable(catalog);
      handTex = g.texture({ width, height, format: 'rgba32f', filter: 'nearest', name: 'hands' });
      g.upload(handTex, data);
    }
    placementTex = g.texture({ width: PROP_WIDTH, height: rows, format: 'rgba32f', filter: 'nearest', name: 'prop placements' });
    g.upload(placementTex, placements);
    poseTex = g.texture({ width: POSE_WIDTH, height: Math.max(1, people.length), format: 'rgba32f', filter: 'nearest', name: 'spectator poses' });
    g.upload(poseTex, poses.data);
    const gone = new Uint8Array(props.length), placed = placementTex, row = { y: 0, height: 1 };
    const site: Site = { props, people, joints: poseTex, shut: layout.shut, catalog, snowy: PLACE[stage.spec.place].snow, atlas, gone, sway(id, feet) {
      placements.set(feet, id * PROP_RECORD_WIDTH * 4 + 12); row.y = Math.floor(id / PROP_RECORDS_PER_ROW); g.upload(placed, placements.subarray(row.y * PROP_WIDTH * 4, (row.y + 1) * PROP_WIDTH * 4), row);
    } };
    return { ground, site, snowy: site.snowy, look: stage.spec.look, batches, people, rows: new Rows(), poses, jostle: new Jostle(people), poseTex, handTex, placementTex, atlas, own, folk };
  } catch (error) {
    for (const batch of batches) for (const mesh of batch.lods) g.freeMesh(mesh);
    g.freeTexture(placementTex); g.freeTexture(poseTex); g.freeTexture(handTex); g.freeTexture(atlas); g.freeTexture(own); g.freeTexture(folk);
    throw error;
  }
}

function viewSlot(kind: 'main' | 'shadow' | 'probe', index: number): number {
  return (kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index) * LEVELS;
}

type Place = StageData['spec']['place'];
function clothesAt(place: Place): Wardrobe {
  return place === 'turnip' || place === 'sakura' ? 'market' : crowdWardrobe(place);
}

export function crowdFiles(place: Place) {
  const weather = crowdWardrobe(place), files = ['props/crowd-wet.glb'];
  if (weather !== 'wet') files.push('props/crowd-' + weather + '.glb');
  return files;
}

// Start while the landscape is loading. A second player can use the same cuts.
const ready = new Map<Wardrobe, Promise<ReturnType<typeof tailor>>>();
export function crowdClothes(place: Place) {
  const weather = clothesAt(place);
  if (!ready.has(weather)) ready.set(weather, patterns().then(rolls => {
    // The driver's two smaller patterns already have knees, elbows and cuffs.
    // Send copies so a second trip to the workshop never detaches the crew.
    const levels = rolls.levels.slice(1), worker = spawnWorker('crowd');
    if (!worker) return tailor(levels, weather);
    return new Promise<ReturnType<typeof tailor>>((done, fail) => {
      worker.onmessage = e => { worker.terminate(); done(e.data); };
      const local = () => {
        worker.terminate();
        try { done(tailor(levels, weather)); } catch (e) { fail(e); }
      };
      worker.onerror = worker.onmessageerror = local;
      try { worker.postMessage({ levels, weather }); } catch { local(); }
    });
  }));
  return ready.get(weather)!;
}

export function createProps(r: Renderer, cloth: People): Props {
  const g = r.g, programs = compileSurface(g, withCrowd);
  let state: StageProps | null = null, loadId = 0;
  return {
    get site() { return state?.site ?? null; }, tall: 0,
    async load(stage, ground, progress) {
      const id = ++loadId, layout = layOut(stage, ground);
      const stageFiles: Promise<Node[]>[] = [], look = lateLook(stage.spec.place), { things } = look ?? {};
      if (stage.spec.practice) stageFiles.push(loadGLB('props/practice.glb'));
      if (stage.spec.place === 'medina') stageFiles.push(cityKit(stage).then(marketModels));
      if (layout.props.some(p => p.mode !== Motion.Person && p.model !== 'barn' && p.model !== 'cabin')) stageFiles.push(loadGLB('props/dressing.glb'));
      if (layout.props.some(p => p.model === 'barn' || p.model === 'cabin')) stageFiles.push(loadGLB('props/homes-' + (look?.homes ?? stage.spec.place) + '.glb'));
      if (layout.people.length) {
        const place = stage.spec.place, cast = Promise.all(crowdFiles(place).map(f => loadGLB(f)));
        stageFiles.push(Promise.all([cast, crowdClothes(place)]).then(([[nodes, hats], suits]) =>
          equip(dress(keepFaces(nodes, crowdWardrobe(place), hats), suits), crowdWardrobe(place) === 'snow')));
      }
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

    update(dt, time, own, ownHorn, other, events, cheese) {
      if (!state || !state.people.length) return;
      const s = state; s.poses.begin(time);
      if (events?.length) cheer(s.people, events);
      if (other?.events.length) cheer(s.people, other.events);
      // The car can come from behind the camera. Always test its whole sweep, even after a cut.
      for (let i = 0; i < s.people.length; i++) {
        const p = s.people[i], car = own && other ? nearer(p.x, p.z, own, other.car) : own;
        if (car && Math.abs(p.x - car.pos[0]) < Math.abs(car.vel[0]) * LOOK_AHEAD + 63
          && Math.abs(p.z - car.pos[2]) < Math.abs(car.vel[2]) * LOOK_AHEAD + 63
          || p.x !== p.homeX || p.z !== p.homeZ || p.pushX || p.pushZ || p.jump || p.duck || p.hold || p.escaping || p.look > .001 || p.speed > .001 || Math.abs(p.head) > .001 || Math.abs(p.yaw - p.homeYaw) > .001) {
          updateSpectator(p, s.ground, dt, car, car === own ? ownHorn : other?.horn);
        }
        if (cheese) {
          direct(p, cheese, car, s.ground, dt);
          // The hats and aprons have their own draw and can come into view before a shirt.
          if (p.duty) s.poses.show(i, 60, true, r.reset);
        }
      }
      s.jostle.step();
    },

    collect(kind, index, view, ids) {
      if (!state) return;
      const slot = viewSlot(kind, index), main = kind === 'main', probe = kind === 'probe';
      const cx = view.pos[0], cy = view.pos[1], cz = view.pos[2], eye = r.view.pos, zoom = main ? Math.min(2, r.view.zoom) : 1;
      for (const b of state.batches) b.selected.fill(0);
      for (const b of state.batches) {
        const human = b.mode === Motion.Person;
        b.counts.fill(0, slot, slot + LEVELS);
        // In a mirror a person is only a few pixels high. Use the three silhouettes
        // and their own colours. The six slower pictures of the sky still leave people out.
        const mirror = human && probe && index === REAR_VIEW && b.crowdBatch === 'far';
        if (human && !mirror && (b.crowdBatch === 'shadow' ? kind !== 'shadow' : !main)) continue;
        if (probe && !b.big && !mirror || kind === 'shadow' && index > 1 && index < 4 && !b.big) continue;
        const range = mirror ? 84 : probe ? Math.min(430, b.range) : kind === 'shadow' ? Math.min(b.range, index < 2 || index === 4 ? 115 : 520) : b.range * zoom;
        const l0 = (human ? CLOSE : b.big ? 35 : 23) * zoom, l1 = (human ? FAR : b.big ? 95 : 58) * zoom;
        if (mirror || b.crowdBatch !== 'far') for (const p of b.instances) {
          if (state.site.gone[p.id]) continue;
          const person = human ? state.people[p.person] : null;
          const x = person ? person.x : p.x, y = person ? person.y : p.y, z = person ? person.z : p.z;
          if (main || !human) {
            const ex = x - eye[0], ey = y - eye[1], ez = z - eye[2];
            p.d2 = ex * ex + ey * ey + ez * ez;
          }
          const d2 = p.d2, far = main && d2 >= l1 * l1 && p.far;
          if (d2 > range * range || !sphereVisible(view.planes, view.planeCount, x - cx, y + p.boundsY - cy, z - cz, p.radius)) continue;
          if (person) state.poses.show(p.person, mirror ? 6 : !main ? 8 : d2 >= l1 * l1 ? 12 : d2 >= l0 * l0 ? 24 : 60, main, r.reset);
          if (main && p.far) {
            if (far) far.scratch[0][far.selected[0]++] = p.id;
            else state.rows.enter(p,b,d2,zoom);
            continue;
          }
          let lod = Math.min(b.lods.length - 1, d2 < l0 * l0 ? 0 : d2 < l1 * l1 ? 1 : 2);
          if (!main) lod = Math.min(b.lods.length - 1, lod + 1);
          const at = b.selected[lod]++;
          b.scratch[lod][at] = p.id;
        }
      }
      if (main) state.rows.pick();
      for (const b of state.batches) {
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
      state.poses.upload(g, state.poseTex);
      const slot = viewSlot(pass === 'g' ? 'main' : pass, index);
      const p = programs[pass].use().t('uProps', state.placementTex).t('uPoses', state.poseTex).t('uHands', state.handTex ?? state.poseTex)
        .t('uPropAtlas', state.atlas).t('uPeople', state.folk ?? state.atlas).f('uSnowProps', state.snowy ? 1 : 0).f('uHomely', (HOMELY[state.look] ?? AIRS[state.look].windows ?? 0) * 0.18 / r.air.exposure);
      if (pass === 'g') cloth.threads(p);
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
