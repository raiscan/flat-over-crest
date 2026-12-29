/** The Plinth's running gear. One short sound per footfall until they run together. */
import { Surface, type SurfaceId, type VehicleState } from '../contracts.ts';
import { saturate, smoothstep } from '../shared/mathx.ts';
import { paceOf, partner, stride } from '../shared/soletrader.ts';
import type { parts } from './foley.ts';

export const FOOT = { pat: .18, pebbles: .21, bog: .245, paddle: .27, powder: .24, pant: .43, cool: .68, dash: .88,
  grinding: 1, patter: 1, whirr: 1, heels: 1 };
export type Step = keyof typeof FOOT;
export const isStep = (name: string): name is Step => name in FOOT;
export const beds = ['grinding', 'patter', 'whirr', 'heels'] as const;
export const revolving = (name: string) => name === 'grinding' || name === 'patter' || name === 'whirr' || name === 'heels';

export function underfoot(surface: SurfaceId, wet: number): Step {
  switch (surface) {
    case Surface.Water: case Surface.DeepWater: return 'paddle';
    case Surface.Mud: case Surface.Grass: case Surface.Forest: return 'bog';
    case Surface.Snow: case Surface.DeepSnow: case Surface.Ice: return 'powder';
    case Surface.Tarmac: case Surface.WetTarmac: case Surface.Wood: case Surface.Rock: return wet > .5 ? 'paddle' : 'pat';
    default: return wet > .68 ? 'bog' : 'pebbles';
  }
}

export function soles(name: Step, p: ReturnType<typeof parts>, rate: number) {
  const { out, air, ring, k, rand, drops } = p;
  function step(t: number, w: number, pitch: number) {
    // A blunt thud under the heel, then the little slap as the ball of the foot comes down.
    ring(t, 91 * pitch, .029, .66 * w, 283 * pitch, .008);
    air(t, 87, 587, .026, 1.3 * w); air(t + .019, 670, 4640, .009, .85 * w);
    ring(t + .02, 283 * pitch, .013, .316 * w, 571 * pitch, .007);
  }
  switch (name) {
    case 'pat':
      step(0, 1, k); air(.047, 1040, 5200, .012, .34); break;
    case 'pebbles':
      step(0, .82, k);
      for (let i = 0; i < 26; i++) {
        const at = .021 + .104 * rand() ** 2;
        air(at, 890, 6100, .004, .16); ring(at, 1320 + rand() * 2100, .008, .074 * rand());
      }
      break;
    case 'bog':
      step(0, .61, .76 * k); air(.013, 61, 814, .062, 1.5);
      for (let i = 0; i < 8; i++) ring(.036 + .126 * rand(), 365 + rand() * 391, .023, .128, 87, .015);
      break;
    case 'paddle':
      step(0, .56, k); air(.009, 280, 5900, .043, 1.21); drops(.03, 27, .094);
      break;
    case 'powder':
      step(0, .48, .71 * k); air(.008, 95, 1450, .045, 1.08);
      for (let i = 0; i < 33; i++) air(rand() * .128, 1704, 6810, .006, .175);
      break;
    case 'grinding':
      for (let i = 0; i < 56; i++) {
        const at = i / 56, heavy = i % 7 ? .18 : .46;
        air(at, 48, 256, .032, .94); ring(at, 63 + rand() * 43, .018, heavy * rand(), 151, .003);
        air(at, 414, 2030, .012, .16 * rand());
      }
      break;
    case 'patter':
      for (let i = 0; i < 12; i++) {
        step(i / 12, .61, 1.11); step(i / 12 + .018, .49, .89);
      }
      break;
    case 'whirr':
      for (let i = 0; i < 24; i++) {
        const at = i / 24, w = .77 + rand() * .17;
        air(at, 87, 1180, .018, 1.25 * w, .005); air(at + .004, 590, 4540, .014, .36 * w);
        ring(at, 123, .017, .31 * w, 301, .013);
      }
      break;
    case 'heels':
      for (let i = 0; i < 47; i++) {
        air(i / 47, 347, 4660, .023, .58);
        ring(i / 47, 588 + 70 * Math.sin(.27 * i), .011, .118, 801, .005);
      }
      break;
    case 'cool':
      air(0, 450, 3300, .14, 1.3, .031); air(.19, 490, 3100, .117, .81, .044);
      break;
    case 'pant':
      air(0, 640, 4100, .061, .74, .021);
      air(.144, 243, 1820, .102, 1.16, .035); ring(.146, 156 * k, .085, .16, 288, .05);
      break;
    case 'dash':
      // Two people take a very small breath and shout together. Different throats, the same vowel.
      for (const high of [false, true]) {
        const start = high ? .097 : .025, n = Math.round(start * rate);
        air(start, 200, 3500, .109, .91, .028);
        let phase = 0;
        for (let i = n; i < out.length; i++) {
          const t = (i - n) / rate, a = Math.min(1, t * 23) * (1 - smoothstep(.28, .7, t));
          const hz = (high ? 263 : 184) * k * (1 - .28 * t + .16 * Math.sin(8 * t) + .021 * Math.sin(51 * t) + .06 * rand());
          phase += 2 * Math.PI * hz / rate;
          const rough = Math.sin(phase) + .71 * Math.sin(2 * phase) + .45 * Math.sin(3 * phase) + .29 * Math.sin(5 * phase);
          out[i] += a * (.19 * rough + .049 * (rand() - .5));
        }
      }
  }
}

type Play = (step: Step, time: number, level: number, pitch: number, runner: number) => void;
type Roll = (which: number, pitch: number, level: number, time: number) => void;

export class Footsteps {
  private last = [0, 0];
  private breath = 0;
  private braking = false;
  constructor(private readonly play: Play, private readonly roll: Roll) {}

  update(car: VehicleState, time: number, steady: boolean) {
    const state = car.shed, cycle = state?.[1] ?? 0, tired = 1 - (state?.[2] ?? 1);
    const speed = Math.abs(car.speed), pace = paceOf(car), moving = smoothstep(.12, 4, speed);
    const heels = Math.max(0, -(state?.[3] ?? 0)), ground = car.airTime || car.upsideDown ? 0 : 1;
    const run = smoothstep(8, 14, pace), blur = smoothstep(17, 26, pace), weight = ground * (1 - heels);
    const sideways = saturate((Math.abs(car.wheels[0].slipLat) + Math.abs(car.wheels[1].slipLat)) / 8);
    this.roll(0, .35 + speed / 22, ground * moving * (.34 + .51 * sideways), time);
    this.roll(1, pace / stride(car.speed) / 6, weight * run * (1 - blur) * .57, time);
    this.roll(2, pace / 29, weight * blur * .52, time);
    this.roll(3, .56 + speed / 41, ground * moving * heels * .61, time);
    for (let i = 0; i < 2; i++) {
      // The animation starts a plant on the whole and half beats. Ignore a cut in the replay.
      const beat = (cycle + (i ? partner(pace) : 0)) * 2, last = this.last[i];
      if (steady && weight && run < 1 && beat > last && beat - last < 1 && Math.floor(beat) !== Math.floor(last)) {
        const w = car.wheels[1 - i], l = (1 - run) * weight * (.59 + .21 * moving);
        this.play(underfoot(w.surface, w.wet), time, l, i ? 1.12 : .91, i);
      }
      this.last[i] = beat;
    }
    if (steady && this.braking && speed < .6 && heels > .5) this.play('cool', time, .65, 1, 0);
    this.braking = heels > .65 && speed >= .6;
    if (!steady) this.breath = time + .15;
    if (tired > .43 && time >= this.breath) {
      const level = .49 * smoothstep(.43, .93, tired);
      this.play('pant', time, level, 1.04, 0); this.play('pant', time + .141, level * .87, 1.28, 1);
      this.breath = time + .79 - .32 * tired;
    }
  }
}
