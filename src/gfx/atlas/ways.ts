/** The roads and crossings are laid out once. The red wool takes the shortest way along them. */
import { type Isle, type Point } from '../../shared/privateer/world.ts';
import { burn, beck } from './coast.ts';
import { Kit, Material } from './kit.ts';
import { bend } from './village.ts';

export const STOP: Record<Isle, Point> = {
  village: [0, .19], mainland: [-3.68, .19], coast: [-7.08, -.39], lava: [-7.13, -4.27],
  glen: [-4.04, -2.67], fjell: [-.54, -4.33], noel: [2.28, -4.54], jarvi: [4.55, -3.09],
  col: [3.23, -1.02], island: [-6.22, 2.45], savanna: [-2.26, 3.64], terra: [2.57, 3.55],
  sakura: [7.08, -.03], outback: [6.58, 4.22],
};

function stretch(from: Isle, to: Isle, ...points: Point[]) {
  const path = [STOP[from], ...points, STOP[to]];
  let length = 0;
  for (let i = 1; i < path.length; i++) length += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return { from, to, path, length };
}
const lanes = [
  stretch('village','mainland',[-.65,.2],[-1.48,.01],[-2.21,-.16],[-2.93,-.12]),
  stretch('village','col',[.81,.04],[1.54,-.15],[2.24,-.16],[2.72,-.26],[3.51,-.51]),
  stretch('village','savanna',[-1.1,.11],[-1.21,.71],[-1.13,1.51],[-1.31,1.87],[-1.77,2.14],[-1.66,2.67],[-2.31,3.07]),
  stretch('village','terra',[.83,.07],[1.07,.62],[1.4,1.62],[1.92,1.94],[2.18,2.71]),
  stretch('mainland','glen',[-3.18,-.28],[-3.25,-.83],[-2.96,-1.61],[-3.26,-2.14]),
  stretch('glen','fjell',[-4.51,-3.08],[-4.53,-3.73],[-4.09,-4.15],[-3.22,-3.8],[-2.82,-3.33],[-2.14,-3.44],[-1.19,-4.14]),
  stretch('fjell','noel',[.32,-4.28],[1.01,-4.1],[1.69,-4.38]),
  stretch('noel','jarvi',[3.09,-4.5],[3.47,-3.68],[3.99,-3.05]),
  stretch('col','jarvi',[2.77,-1.33],[3.32,-1.49],[2.49,-1.68],[2.93,-1.94],[2.59,-2.15],[2.83,-2.61],[3.76,-2.57]),
  stretch('col','terra',[3.63,-.26],[3.01,.13],[2.83,.89],[3.19,1.62],[2.94,2.11],[3.13,2.85]),
  stretch('mainland','coast',[-4.31,.06],[-4.99,.33],[-5.61,.08],[-6.27,-.31]),
  stretch('coast','lava',[-6.55,-1.52],[-6.29,-2.54],[-6.64,-3.69]),
  stretch('coast','island',[-7.24,.39],[-7.31,1.26],[-6.64,1.83]),
  stretch('mainland','island',[-3.47,.94],[-3.76,1.56],[-4.59,2.23],[-5.36,2.63]),
  stretch('jarvi','sakura',[4.78,-2.21],[5.65,-2.16],[6.28,-1.61],[6.55,-.65]),
  stretch('sakura','outback',[7.59,.64],[7.83,1.71],[7.37,2.93]),
  stretch('terra','outback',[3.36,3.44],[3.93,3.74],[4.64,3.58],[5.75,4.27]),
];

export function itinerary(from: Isle, to: Isle): Point[] {
  const reached = new Map<Isle, { cost: number; path: Point[] }>([[from, { cost: 0, path: [STOP[from]] }]]);
  const done = new Set<Isle>();
  for (;;) {
    let here: Isle | undefined, least = Infinity;
    for (const [id, { cost }] of reached) if (!done.has(id) && cost < least) { here = id; least = cost; }
    if (!here) return [];
    const visit = reached.get(here)!;
    if (here === to) return visit.path;
    done.add(here);
    for (const edge of lanes) {
      if (edge.from !== here && edge.to !== here) continue;
      const ahead = edge.from === here, next = ahead ? edge.to : edge.from, cost = least + edge.length;
      if (cost < (reached.get(next)?.cost ?? Infinity)) {
        const path = ahead ? edge.path : edge.path.slice().reverse();
        reached.set(next, { cost, path: visit.path.concat(path.slice(1)) });
      }
    }
  }
}

export function* ways(k: Kit, ground: (x: number, z: number) => number, bare = false) {
  for (const west of [false, true]) {
    const river = west ? burn : beck, a = west ? -2.51 : -1.77, b = west ? 1.58 : 2.71;
    // A narrow tongue of blue glass in the low part of the cast.
    let last = 0;
    for (let i = 0; i <= 162; i++) {
      const t = i / 162, z = a + (b - a) * t, x = river(z), y = ground(x, z) + .021;
      const width = .031 + t * .045 + .103 * Math.max(0, 11 * (t - .91));
      const n = k.vertex(x - width, y, z, 0x327c96); k.vertex(x + width, y, z, 0x48a7b3);
      if (i) k.face(last, last + 1, n + 1, n);
      last = n;
    }
  }
  let layer = 0;
  for (const { path } of lanes) {
    // In close-up give the card roads an edge and let one lie over another at a crossing.
    const edge = bare ? 3 : 2, lift = bare ? layer++ * .00012 : 0;
    let last = -1, step = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!, [a, b] = path[i]!, d = Math.hypot(a - x, b - z), n = Math.ceil(d / .047);
      const nx = (b - z) / d, nz = (x - a) / d;
      for (let j = 0; j <= n; j++) {
        const f = j / n, u = x * (1 - f) + a * f, v = z * (1 - f) + b * f, h = ground(u, v);
        if (h <= .018) {
          if (step++ % 4 === 0) k.lathe(u, .001, v, .043, .014, .042, 0xfff2b6, Material.Paint, 6);
          last = -1; continue;
        }
        const y = .038 + lift + Math.max(h, ground(u - nx * .044, v - nz * .044), ground(u + nx * .044, v + nz * .044));
        for (let p = -edge; p <= edge; p++) {
          const side = Math.abs(p) === 3, w = side ? Math.sign(p) * .113 : p * (bare ? .052 : .028);
          const q = k.vertex(u + nx * w, side ? y - .066 : y, v + nz * w, side ? 0x755133 : Math.abs(p) === 2 ? 0xfee4a8 : 0x856145);
          if (last >= 0 && p > -edge) k.face(last + p + edge - 1, last + p + edge, q, q - 1);
          if (p === edge) last = q - 2 * edge;
        }
      }
    }
    yield;
  }
  if (bare) return;
  // A broomstick and a twist of green paper. No ferry stops here.
  k.rod([.29,.13,4.91], [.16,.76,4.92], .039, 0x835629);
  for (let i = 0; i < 7; i++) {
    const a = i * .898;
    bend(k, 12, t => [.16 + t * .39 * Math.cos(a), .76 + .12 * Math.sin(4 * t), 4.92 + t * .39 * Math.sin(a)], .11, i % 2 ? 0x44761d : 0x77a232);
  }
}
