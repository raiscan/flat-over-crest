import type { Ground, StageData, PropPlacement, Vec3 } from '../../contracts.ts';
import { Rng } from '../../shared/rng.ts';
import { lateLook } from '../place/index.ts';
import { appoint } from './fair.ts';
import { SHOULDERS, spread, type Row } from './room.ts';
import type { Spectator } from './crowd.ts';

export interface PropInstance {
  model: string;
  x: number; y: number; z: number; yaw: number;
  sx: number; sy: number; sz: number; rise: number;
  seed: number; mode: number; leftFoot: number; rightFoot: number;
  person: number;
}

export const Motion = { Still: 0, Person: 1, Tape: 2, Flag: 3, Arch: 4, /** a boat on the water */ Afloat: 5 } as const;
export const crowdWardrobe = (place: StageData['spec']['place']) => lateLook(place)?.crowd ??
  (place === 'fjell' ? 'snow' : place === 'jarvi' || place === 'terra' ? 'warm' : 'wet');
/** model, place, heading, seed, size, how much it rises along its length, how it moves */
export type AddProp = (model: string, x: number, y: number, z: number, yaw: number, seed: number, sx?: number, sy?: number, sz?: number, rise?: number, mode?: PropInstance['mode']) => PropInstance;

/** The front step can be above the centre of the plot on a slope. Stand the house and its smoke on the same floor. */
function houseFloor(p: PropPlacement, ground: Ground, c = Math.cos(p.yaw), s = Math.sin(p.yaw)): number {
  if (p.type !== 'barn' && p.type !== 'cabin') return p.y;
  const depth = p.type === 'barn' ? 3.25 : 2.42;
  return Math.max(p.y - .12, ground.height(p.x - s * depth, p.z - c * depth) + .055);
}

/** Metres in the model, from art/props/dressing.py. The coast has its own taller houses. */
export function chimney(p: PropPlacement, ground: Ground, pot?: Vec3): Vec3 {
  const [x, y, z] = pot ?? (p.type === 'barn' ? [2.32, 5.5, .49] : [1.87, 5, .49]);
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return [p.x + c * x + s * z, houseFloor(p, ground, c, s) + y, p.z - s * x + c * z];
}

export function layOut(stage: StageData, ground: Ground) {
  const props: PropInstance[] = [], people: Spectator[] = [], rows: (Row | undefined)[] = [], own = lateLook(stage.spec.place);
  const add = (model: string, x: number, y: number, z: number, yaw: number, seed: number,
    sx = 1, sy = 1, sz = 1, rise = 0, mode: PropInstance['mode'] = Motion.Still) => {
    const instance = { model, x, y, z, yaw, sx, sy, sz, rise, seed, mode, person: -1, leftFoot: 0, rightFoot: 0 };
    props.push(instance);
    return instance;
  };
  const person = (style: number, x: number, z: number, yaw: number, rng: Rng, floor?: number, row?: Row) => {
    const small = style === 4 || style === 10 || style === 14;
    const y = floor ?? ground.height(x, z), scale = small ? rng.range(.67, .80) : rng.range(.89, 1.075);
    const instance = add('person' + style, x, y, z, yaw, rng.next(), scale, scale, scale, 0, Motion.Person);
    if (stage.spec.arena && instance.seed < .28) {
      // Groups who came together in the same colours.
      const shirt = [4, 5, 6, 9][Math.floor(16 + yaw * 2) % 4];
      instance.seed = (rng.int(1, 6) + (shirt + rng.range(.1, .9)) * .1 - .13) / 7.71;
    }
    instance.person = people.length;
    rows.push(row); people.push({
      style, scale, phase: rng.next(), act: rng.int(0, 5), homeX: x, homeZ: z, homeYaw: yaw,
      x, y, z, yaw, head: 0, look: 0, stride: 0, speed: 0, jump: 0, hold: 0, escaping: false, floor,
    });
  };
  const run = (p: PropPlacement, rng: Rng) => {
    const path = p.path;
    if (!path || path.length < 6) return;
    if (p.type === 'crowd') {
      let length = 0;
      const distance = [0];
      for (let j = 3; j < path.length; j += 3) {
        length += Math.hypot(path[j] - path[j - 3], path[j + 2] - path[j - 1]);
        distance.push(length);
      }
      const stand = p.floor !== undefined, asked = Math.floor(Math.max(0, p.n ?? 8));
      const count = stand ? Math.min(asked, Math.max(1, Math.round(length / SHOULDERS))) : asked; // no more than fit side by side
      const perRow = stand ? count : Math.min(Math.ceil(count * .62), Math.max(1, Math.floor(length / .99)));
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / perRow), inRow = Math.min(count - row * perRow, perRow);
        const pitch = length / inRow, off = rng.range(.16, .84);
        const along = (i % perRow + (stand ? .5 + (off - .5) * Math.max(0, 1 - SHOULDERS / pitch) / .68 : off)) * pitch;
        let j = 1;
        while (j < distance.length - 1 && distance[j] < along) j++;
        const t = (along - distance[j - 1]) / Math.max(.001, distance[j] - distance[j - 1]);
        const a = (j - 1) * 3, b = j * 3, yaw = p.yaw + rng.range(-.46, .46);
        const back = stage.spec.arena ? rng.range(-.15, .21) : stand ? .1 : rng.range(-.44, .66) + .32 * Math.sin(along * .64 + p.s) + row * .86;
        const x = path[a] + (path[b] - path[a]) * t + Math.sin(p.yaw) * back;
        const z = path[a + 2] + (path[b + 2] - path[a + 2]) * t + Math.cos(p.yaw) * back;
        const ax = (path[b] - path[a]) / Math.max(.001, distance[j] - distance[j - 1]), az = (path[b + 2] - path[a + 2]) / Math.max(.001, distance[j] - distance[j - 1]);
        person(rng.int(0, 15), x, z, yaw, rng, p.floor, { ax, az, from: Math.min(0, .2 - along), to: Math.max(0, length - along - .2), bx: Math.sin(p.yaw), bz: Math.cos(p.yaw), near: Math.min(0, -.76 - back), stand });
        if (stage.spec.arena && rng.chance(.32)) people[people.length - 1].sat = true;
      }
      return;
    }
    const posts = p.type === 'tape' ? 'stake' : p.type === 'fence' ? 'fence_post' : p.type === 'barrier' ? 'steel_post' : null;
    for (let j = 0; j < path.length; j += 3) {
      const x = path[j], y = path[j + 1], z = path[j + 2];
      const hasNext = j + 5 < path.length;
      const next = hasNext ? j + 3 : j - 3;
      const bx = path[next], by = path[next + 1], bz = path[next + 2];
      const yaw = hasNext ? Math.atan2(z - bz, bx - x) : Math.atan2(bz - z, x - bx);
      if (posts) add(posts, x, y - .04, z, yaw, rng.next());
      if (!hasNext) continue;
      const length = Math.hypot(bx - x, bz - z);
      if (length < .02) continue;
      add(p.type, (x + bx) / 2, (y + by) / 2 - .04, (z + bz) / 2, yaw, rng.next(),
        length, 1, 1, by - y, p.type === 'tape' ? Motion.Tape : Motion.Still);
    }
  };

  const put = (p: PropPlacement) => {
    const rng = new Rng(p.seed ?? stage.spec.seed, 982);
    const { x, y, z, yaw, n } = p;
    switch (p.type) {
      case 'cow': break; // Grazes where we put her, with the other animals.
      case 'wall': break; // Stage scatter is already responsible for the dry-stone walls.
      case 'tape': case 'crowd': case 'parapet': case 'barrier': case 'fence':
        run(p, rng); break;
      case 'start': case 'finish': {
        const i = Math.max(0, Math.min(stage.road.count - 1, Math.round(p.s - stage.road.s0)));
        const left = stage.road.halfL[i], right = stage.road.halfR[i];
        const c = Math.cos(yaw), s = Math.sin(yaw), middle = (right - left) / 2;
        const width = (n ?? left + right) + 2.2;
        const arch = add(p.type, x + c * middle, y, z - s * middle, yaw, rng.next(), width, 1, 1, 0, Motion.Arch);
        arch.leftFoot = ground.height(arch.x - c * width / 2, arch.z + s * width / 2) - y;
        arch.rightFoot = ground.height(arch.x + c * width / 2, arch.z - s * width / 2) - y;
        break;
      }
      case 'timber': add(p.type, x, y - .08, z, yaw, rng.next(), 1, 1, n ?? 6); break;
      case 'bale': {
        const scale = rng.range(.9, 1.10);
        add('bale' + rng.int(0, 1), x, y - .04, z, yaw + rng.range(-.37, .37), rng.next(), scale, scale, scale);
        break;
      }
      case 'parked': {
        const variant = Math.min(3, Math.max(0, Math.trunc(n ?? 0)));
        const c = Math.cos(yaw), s = Math.sin(yaw), halfTrack = variant === 2 ? .86 : .77;
        const halfBase = variant === 2 ? 1.45 : variant === 1 ? 1.35 : 1.22;
        const wheelHeight = (a: number, b: number) => ground.height(x + a * c + b * s, z - a * s + b * c);
        const lf = wheelHeight(-halfTrack, -halfBase), rf = wheelHeight(halfTrack, -halfBase);
        const lr = wheelHeight(-halfTrack, halfBase), rr = wheelHeight(halfTrack, halfBase);
        const roll = (rf + rr - lf - lr) / (4 * halfTrack);
        const pitch = (lr + rr - lf - rf) / (4 * halfBase);
        const center = (lf + rf + lr + rr) / 4;
        const parked = add('parked' + variant, x, center - .028, z, yaw, rng.next(), 1, 1, 1, roll);
        parked.leftFoot = pitch;
        break;
      }
      case 'flags': {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const count = Math.max(1, Math.trunc(n ?? 1));
        for (let j = 0; j < count; j++) {
          const offset = (j - (count - 1) / 2) * 1.05;
          const fx = x + offset * c, fz = z - offset * s;
          add('flags', fx, ground.height(fx, fz) - .09, fz, yaw + .20 * j, rng.next(), 1, 1, 1, 0, Motion.Flag);
        }
        break;
      }
      case 'catcher': case 'roller': case 'heaver': case 'starter':
        person(p.type === 'starter' ? 3 : p.type === 'catcher' || yaw > 0 ? 0 : 2, x, z, yaw, rng, p.type === 'catcher' ? y : undefined);
        appoint(people[people.length - 1], props[props.length - 1], p.type, n ?? 0); break;
      case 'marshal': case 'photographer': {
        const s = Math.sin(yaw), c = Math.cos(yaw), first = p.type === 'marshal' ? 16 : 18;
        person(rng.int(first, first + 1), x, z, yaw, rng, undefined, { ax: c, az: -s, from: -1.4, to: 1.4, bx: s, bz: c, near: 0, stand: false }); break;
      }
      case 'gate': add(p.type, x, y - .06, z, yaw + Math.PI / 2, rng.next()); break;
      case 'barn': case 'cabin': add(p.type, x, houseFloor(p, ground), z, yaw, rng.next()); break;
      case 'bridge': add(p.type, x, y - .01, z, yaw, rng.next(), (n ?? 6.6) / 6.6); break;
      case 'arrow_L': case 'arrow_R': case 'split': case 'sign': case 'snowpole': case 'tent':
        add(p.type, x, y - .044, z, yaw, rng.next()); break;
      default: if (own?.lay) own.lay(p, add, ground, rng); else if (own) add(p.type, x, y, z, yaw, rng.next());
    }
  };
  for (const p of stage.props) put(p);
  const shut = props.length; for (const p of stage.shut?.props ?? []) put(p); // at the end, so that all of it can be left out
  spread(people, rows, stage.colliders);
  for (const p of props) if (p.person >= 0) { const q = people[p.person]; if (p.x !== q.x || p.z !== q.z) { p.x = q.x; p.z = q.z; p.y = q.y = q.floor ?? ground.height(q.x, q.z); } }
  return { props, people, shut };
}
