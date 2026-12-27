import { smoothstep } from '../../../shared/mathx.ts';
import { towards } from './air.ts';
import { attach, type Fitting, type Habits } from './habits.ts';

const { sin, cos, abs, PI } = Math;
// One clap over the crown before settling to work. The wings are behind the head.
const clap = (phase: number) => smoothstep(.106, .247, phase) * (1 - smoothstep(.27, .467, phase));
const angle = (f: Fitting) => f.k ? .09 * sin(43 * f.k) : .08 + 1.82 * clap(f.phase) + .41 * f.beat * smoothstep(.44, .58, f.phase);
const nod = (f: Fitting) => {
  const { speed, wheels } = f.m.car;
  return sin((wheels[0].spin + wheels[2].spin) * .5) * (1 - smoothstep(3, 6, abs(speed))) * (1 - f.spread);
};

export const pigeon: Habits = {
  toeRoom: .024,
  before(f) {
    const { pig, chest, spread } = f;
    pig.nod += .15 * nod(f);
    if (!spread) return;
    const a = angle(f), o = chest.at;
    for (let s = -1; s <= 1; s += 2) {
      towards(pig.handTarget(s), spread, o[0] + s * (.19 + .641 * cos(a)), o[1] + .45 + .641 * sin(a), o[2] - .086 + .259 * clap(f.phase));
    }
  },
  after(f) {
    if (f.parked) return;
    const { chest, head, parts, phase, spread, land, roll } = f;
    if (!f.standing) head.at[2] -= .057 * nod(f);
    const open = smoothstep(0, .83, spread), a = (1.57 + angle(f)) * open - .66 * (1 - open);
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1;
      attach(parts[i], chest, s * .219, .443, .073 + .131 * open, 1.47 * s * (1 - open), -.048, s * a);
    }
    const lag = sin(PI * smoothstep(.13, .54, phase)) + .97 * sin(PI * smoothstep(.06, .68, land));
    attach(parts[2], chest, 0, .473, -.062, 0, .48 * lag + .09 * abs(sin(12 * phase)) * spread, -.39 * roll);
  },
};
