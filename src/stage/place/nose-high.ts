/** Above the dam there are huts, people and then a great deal of nothing. */
import { Hit } from '../../contracts.ts';
import { smoothstep } from '../../shared/mathx.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';
import type { Mason, Piece } from './masonry.ts';
import { ladder } from './nose-party.ts';
import { snowbanks } from './pass.ts';

function pasture(k: Kit, m: Mason) {
  // With the cloud down the red tips mark how sharply the road turns.
  for (let s = 3134; s < 3800; s += s > 3290 && s < 3610 ? 14 : 26)
    for (const e of [-1, 1]) k.add('snowpole', s, e * (k.half(s, e) + 1.12), k.at(s, 0).psi);
  for (const [s, d, w] of [[3156, -14, 7], [3220, -34, 8.2], [3308, 16, 6.7], [3395, -12.5, 5.7], [3532, -21, 9], [3608, 13, 6.3], [3824, -17, 6.3]] as const) {
    const p = k.at(s, d), yaw = p.psi + Math.PI / 2, l = w * 1.23;
    m.put(p.x, -p.z, yaw, w, 5.7, l, { stuff: 'stone', tone: .41, up: -4.3, windows: 'doors' });
    m.house(p.x, -p.z, yaw, w + .78, 2.8, l + .4, { stuff: 'wood', tone: .39, up: 1.36, windows: 'small' }, { stuff: 'slate', shape: 'gable', high: 2.16, over: 1.22 });
    for (let j = -1; j <= 1; j++) {
      const a = s + w * .52 + 3.6, b = d + j * 2.45;
      k.add('bale', a, b, yaw, {}, 1.9);
    }
  }
  for (const [s, d, to] of [[3184, 11.6, 3240], [3356, -7.6, 3388], [3410, -9.4, 3484], [3540, 8.4, 3598]] as const) {
    const path = k.run(s, to, () => d, 3);
    k.add('fence', s, d, k.at(s, 0).psi, { path }); k.clearRun(path, .88); k.solidRun(path, .14, 1.05, Hit.Fence);
  }
}

/** Close banks where the snow lies deep, open to the lake and for a few metres beyond the last avalanche fence. */
function pass(k: Kit, m: Mason) {
  const spans = [[-1, 5560, 6045, 132, 37], [1, 5615, 5745, 57, 36], [1, 6040, 6388, 54, 86], [-1, 6080, 6465, 47, 62]] as const;
  const deep = (s: number, e: number) => (3.24 + .61 * dcos(s * .037 + e) + .42 * dcos(s * .084 - e)) * (1 - .45 * smoothstep(6290, 6555, s));
  for (const [e, from, to, rise, fall] of spans) {
    k.take(from, to, e);
    for (let s = from + rise * .61; s < to - fall * .61; s += 4.8) {
      const p = k.at(s, e * (k.half(s, e) + 1.55));
      m.put(p.x, -p.z, p.psi, 1.32, deep(s, e) - .51, 5.38, { stuff: 'snow', unseen: true, solid: true });
    }
  }
  snowbanks(k, spans, deep);
  // Between the two banks there is a good view of the ice, but nowhere to stand above it.
  k.take(5760, 6070, 1);
  for (let s = 5572; s < 6430; s += 27) for (const e of [-1, 1]) {
    if (e > 0 && s > 5760 && s < 6070) continue;
    k.add('snowpole', s, e * (k.half(s, e) + .74), k.at(s, 0).psi);
  }
  // The slats of the avalanche fences high on the far hillside, and a refuge by the ice.
  for (let s = 6090; s <= 6260; s += 5) {
    const a = k.at(s, -28);
    m.put(a.x, -a.z, a.psi, .35, 6.9, .3, { stuff: 'wood', up: -2, solid: false });
    for (let i = 0; i < 5; i++) m.put(a.x, -a.z, a.psi, .21, .42, 7.48, { stuff: 'wood', tone: .37, up: i * .64 + 1.5, solid: false });
  }
  m.house(968, 3119, .85, 6.9, 9.2, 10.6, { stuff: 'wood', tone: .74, windows: 'small', up: -5.7 }, { shape: 'gable', high: 3.6, stuff: 'snow' });
  for (let i = 0; i < 6; i++) {
    const a = k.at(5900 + i * 25, 6);
    m.put(a.x, -a.z, a.psi, .3, 1.18, .42, { stuff: 'stone', tone: .58, up: -.45 });
    m.put(a.x, -a.z, a.psi, .32, .28, .44, { stuff: 'paint', tone: .07, up: .71, solid: false });
  }
}

function observatory(k: Kit, m: Mason) {
  const cap = (up: number, stuff: Piece['stuff'], tone = .98, shape?: Piece['shape']): Piece => ({ up, level: true, stuff, tone, shape, solid: false });
  for (const [s, d, r, h] of [[k.L + 39, -27, 19, 726], [k.L + 82, 48, 12, 721]] as const) {
    // Turn the long opening in the dome towards the road. The shutters ride above the skin on two rails.
    const { x, z, psi } = k.at(s, d), n = -z, yaw = psi + Math.PI + d * .014, side = dcos(yaw), down = dsin(yaw);
    m.put(x, n, yaw, 2 * r - 1, h - 692, 2 * r - 1, { ...cap(692, 'shale', .83, 'round'), solid: true });
    m.put(x, n, yaw, 2 * r - .6, 5.6, 2 * r - .6, { ...cap(h - 7.8, 'concrete', .76, 'round'), windows: 'tall' });
    m.put(x, n, yaw, 2 * r + .45, .43, 2 * r + .45, cap(h - 8.2, 'steel', .26, 'round'));
    m.put(x, n, yaw, 2 * r + .48, 2.2, 2 * r + .48, cap(h - 2.2, 'steel', .18, 'round'));
    m.put(x, n, yaw, 2 * r, r, 2 * r, cap(h, 'paint', .97, 'dome'));
    for (let i = 0; i < 16; i++) {
      const a = i * .119, off = dcos(a) * r, y = h + dsin(a) * r;
      m.put(x - down * off, n + side * off, yaw, 4.1, 2.86, 2.84, cap(y - 1.61, 'steel', .04));
      for (const e of [-1, 1]) m.put(x - down * off + 2.36 * e * side, n + side * off + 2.36 * e * down, yaw, .61, 3.29, 3.28, cap(y - 1.78, 'paint'));
    }
  }
  const mast = k.at(k.L + 20, 24);
  for (let i = 0; i < 9; i++) {
    m.put(mast.x, -mast.z, 0, 1.3 - i * .117, 4, 1.3 - i * .117, cap(705 + i * 4, 'paint', i % 2 ? .94 : .05, 'round'));
    if (i > 6) m.put(mast.x, -mast.z, .29, 4, .17, .15, cap(705 + i * 4, 'steel'));
  }
  m.put(mast.x, -mast.z, 0, .58, .63, .58, cap(741, 'lamp', .1, 'round'));
  const hall = k.at(k.L + 119, 1);
  m.house(hall.x, -hall.z, hall.psi, 55, 17, 23, { stuff: 'stone', tone: .7, windows: 'doors', up: -6 }, { shape: 'gable', high: 5, stuff: 'snow' });
}

export function high(k: Kit, m: Mason) {
  pasture(k, m);
  // Room to cut the five hairpins. On the ridge, a handful of stones no higher than a boot.
  for (const side of [-1, 1]) k.take(4930, 5600, side);
  ladder(k, m);
  for (const [s, side] of [[4075, 1], [4270, -1], [4465, 1], [4660, -1], [4830, 1]] as const) k.take(s - 43, s + 43, side);
  for (const [a, e, b] of [[5016, 1, 5088], [5168, -1, 5200], [5376, -1, 5460], [5526, 1, 5588]] as const) for (let s: number = a; s < b; s += 14) {
    const p = k.at(s, e * 4.2);
    m.put(p.x, -p.z, p.psi, .35, 1.68, .48, { stuff: 'shale', tone: .71, up: k.at(s, 0).y - 1.21, level: true, solid: false });
  }
  pass(k, m); observatory(k, m);
}
