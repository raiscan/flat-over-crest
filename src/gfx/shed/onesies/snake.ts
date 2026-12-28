import { smoothstep } from '../../../shared/mathx.ts';
import { aloft, glide } from './air.ts';
import { attach, type Habits } from './habits.ts';

const { sin, PI } = Math;
export const snake: Habits = {
  helmet: [0],
  before(f) {
    glide(f, 1.12, .241, -.2, .113, -.93);
    f.pig.twist = .16 * f.spread * sin(13 * f.phase);
  },
  after({ parts, head, chest, land, ride, k, spread, phase, parked, wind, m }) {
    const hop = sin(PI * smoothstep(.097, 1, land)), wave = k ? k * 19 : 13 * phase;
    attach(parts[0], head, 0, .123 + .112 * hop, .013 + .039 * hop, 0, .12 * hop, -.15 * hop);
    if (parked) return;
    const t = k ? spread : aloft(ride), wag = (.06 + wind * .1) * sin(m.time * 5);
    for (let i = 0; i < 5; i++) {
      const bend = i === 0 ? -.71 + wag : i === 1 ? -.62 : i === 2 ? .69 : i === 3 ? 1.17 : .46 + wag;
      const a = bend * (1 - t) + t * (.68 * sin(wave - 1.47 * i) - .18 * sin(wave) - (i ? 0 : .385));
      if (!i) attach(parts[1], chest, -.011, .025, .106, a, .148 + .86 * t, 0);
      else attach(parts[i + 1], parts[i], 0, 0, .201, a, (i < 2 ? .19 : -.26) * (1 - t));
    }
  },
};
