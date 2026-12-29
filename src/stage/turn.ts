import { Hit, type PropPlacement, type RoadData, type StageData } from '../contracts.ts';
import { RIGHT } from '../shared/lamps.ts';
import { clamp } from '../shared/mathx.ts';
import { dcos, dsin } from './dmath.ts';
import { writeNotes } from './notes.ts';
import type { Dressing, Kit } from './props.ts';

/** The finish of a generated road need not be on a whole metre. Keep the samples exactly where they are. */
export function turnedRoad(r: RoadData): RoadData {
  const flip = (a: Float32Array) => a.slice().reverse(), minus = (a: Float32Array) => flip(a).map(v => -v);
  return { ...r, s0: r.length - (r.s0 + r.count - 1), x: flip(r.x), y: flip(r.y), z: flip(r.z), psi: flip(r.psi).map(v => v + Math.PI),
    k: minus(r.k), grade: minus(r.grade), bank: minus(r.bank), surface: r.surface.slice().reverse(), halfL: flip(r.halfR), halfR: flip(r.halfL),
    ...r.wide && { wide: [flip(r.wide[1]), flip(r.wide[0])] as [Float32Array, Float32Array] } };
}

/** Work in the old coordinates while looking for places to stand. The land and everything planted on it are already finished. */
function dressBack(stage: StageData, k: Kit): PropPlacement[] {
  const { at, half, ix, L, track: { road } } = k, circles = stage.colliders.circles;
  const closed = !stage.props.some(p => p.type === 'start');
  const move = (p: PropPlacement, s: number, d: number) => {
    const a = at(s, d); p.x = a.x; p.y = a.y; p.z = a.z; p.yaw = a.psi; p.s = L - s; p.d = -d;
  };
  const stood = k.backBoards?.map(p => L - p.s) ?? []; let board = 0;
  return stage.props.map(old => {
    const { type, s, d, yaw } = old, p = { ...old, s: L - s, d: -d };
    if (k.backBoards && (type.startsWith('joker_') || type === 'crossing')) {
      const next = k.backBoards[board++]!, half = type === 'crossing' ? .8 : 1.45;
      for (const e of [-half, half]) {
        const x = Math.fround(old.x + dcos(yaw - Math.PI) * e), z = Math.fround(old.z - dsin(yaw - Math.PI) * e);
        for (let i = 0; i < circles.length; i += 5) if (circles[i + 4] === Hit.Post && circles[i] === x && circles[i + 1] === z) {
          circles[i] = next.x + dcos(next.yaw) * e; circles[i + 1] = next.z - dsin(next.yaw) * e; circles[i + 3] = next.y + 3; break;
        }
      }
      return next;
    }
    if (type === 'lamppost') p.n = old.n! ^ RIGHT;
    else if (type === 'murk') {
      const m = old.path!; p.path = [];
      for (let i = m.length - 2; i >= 0; i -= 2) p.path.push(L - m[i]!, m[i + 1]!);
    } else if (type === 'passer') move(p, s + 1400, d); // the same gap in the posts, 300 m behind it and 1700 m ahead
    else if (type === 'start' || type === 'finish') {
      p.type = closed || type === 'start' ? 'finish' : 'start'; if (closed) p.s = L; p.yaw += Math.PI;
    } else if (type === 'flags' && old.n === 3) {
      const q = s < 0 ? 12 : L + 8, side = Math.sign(d); move(p, q, side * (half(q, side) + 2.4)); p.yaw += Math.PI;
    } else if (type === 'sign_croc') {
      const water = k.carver.plan.pools.find(p => p.ford && !p.dry) ?? k.carver.plan.pools.find(p => !p.ford);
      const q = stage.shut ? stage.shut.to + 40 : (water?.s ?? s) + 85; move(p, q, Math.sign(d) * (half(q, d) + 2.4));
    } else if (type === 'sign_boomerang' || type === 'sign_nothing' && !stage.shut) {
      const boom = type === 'sign_boomerang', side = Math.sign(d), mark = stage.props.find(q => q.type === (boom ? 'boomerang' : 'roadhouse'))!;
      const at = mark.s + (boom ? 90 : -42);
      const q = [at, at + 8, at - 8, at + 16].find(t => k.free(t - 2, t + 2, side)) ?? at;
      move(p, q, side * (half(q, side) + 2.1));
    } else if (type === 'sign_roo' && stage.shut) move(p, 170, Math.sign(d) * (half(170, d) + 2.4));
    else if (type === 'crossing' && p.path) p.s = Math.max(0, p.s - 350 - 240); // the sleigh crosses 350 m after its cue, with 240 m to bring it into view
    else if (type === 'split' || type.startsWith('sign_')) p.yaw += Math.PI;
    else if (type === 'sign') move(p, s + 18, Math.sign(d) * (half(s + 18, d) + 1.6));
    else if (type === 'photographer') p.yaw = 2 * at(s, 0).psi + Math.PI - yaw;
    else if (type === 'arrow_L' || type === 'arrow_R') {
      const side = type === 'arrow_L' ? 1 : -1;
      const b = k.bends.find(b => b.dir === side && b.grade <= 3 && b.angle > .7 && s >= b.s0 - 15 && s <= b.s1 + 15);
      const first = b ? b.s1 - (s - b.s0) : s; let best = Infinity;
      for (let t = -15; t <= 15; t++) {
        const q = first + t, off = side * (half(q, side) + 2.7), a = at(q, off), up = a.y - road.y[ix(q)];
        const cost = Math.abs(up - .1) + .05 * Math.abs(t);
        if (cost >= best || up < -1.1 || k.clearOf(a.x, a.z) < 2 || k.onBranch(a.x, a.z, 1.4) || stood.some(u => Math.abs(u - q) < 4.5)) continue;
        best = cost; move(p, q, off); p.y += clamp(-.1 - up, up > .9 ? -.15 : -.42, .45);
      }
      stood.push(L - p.s); p.type = side === 1 ? 'arrow_R' : 'arrow_L'; p.yaw = at(L - p.s, 0).psi - side * .12;
      for (let i = 0; i < circles.length; i += 5) if (circles[i + 4] === Hit.Post && circles[i] === Math.fround(old.x) && circles[i + 1] === Math.fround(old.z)) {
        circles[i] = p.x; circles[i + 1] = p.z; circles[i + 3] = k.ground.height(p.x, p.z) + 1.2; break;
      }
    }
    return p;
  });
}

/** One turn, after the last die has been thrown. Tiles and things beside a circuit know only one lap. */
export function turned(stage: StageData, { kit, bridges, welcome }: Dressing): StageData {
  const original = stage.props.slice(); welcome?.();
  const road = turnedRoad(stage.road), { L } = kit, props = dressBack(stage, kit);
  for (const { s, d } of stage.terrain.levels) for (let i = 0; i < s.length; i++) { s[i] = L - s[i]; d[i] = -d[i]; }
  const { once, joker, crossing, shut } = stage;
  if (shut) {
    shut.side = shut.side === 0 ? 0 : shut.side > 0 ? -1 : 1;
    [shut.from, shut.to] = [L - shut.to, L - shut.from]; let i = 0;
    for (const p of shut.props) {
      if (p.type === 'shut') Object.assign(p, kit.backBoards![i++], { type: 'shut' });
      else { p.s = L - p.s; p.d = -p.d; }
    }
  }
  if (crossing) { crossing.road = L - crossing.road; crossing.lane = L - crossing.lane; }
  return { ...stage, road, props, ...once && { once: turnedRoad(once) }, ...joker && { joker: turnedRoad(joker) }, grazing: { road: stage.road, props: original },
    splits: stage.splits.map(s => road.length - s).reverse(), cameras: stage.cameras.map(c => ({ ...c, s: road.length - c.s })).reverse(),
    notes: stage.once ? [] : writeNotes(kit.carver, stage.colliders, bridges, road) };
}
