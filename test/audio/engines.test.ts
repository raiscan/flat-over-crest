import { describe, expect, test } from 'bun:test';
import { CAR_SPEC, ALL_CARS, GARAGE, type CarId } from '../../src/contracts';
import { engineVoices, makeEngineModel, makeModel, type EngineId } from '../../src/audio/engine-model';
import { MOTORS_APART } from '../../src/audio/motor-model';
import { engineInput, readEngine } from '../../src/audio/nodes';
import { vehicleState } from '../../src/game/pose';
import { apart, orders } from './orders';

/** the level of one order in what `orders` returns */
const at = (list: number[], order: number) => list[order * 2 - 1];

describe('every engine sounds like its layout', () => {
  test('the flat fours burble: one and a half, two and a half and three and a half times the crank, and hardly one, three or five', () => {
    // as in recordings of real ones: two beats through short pipes, two through long ones
    for (const id of ['fubuki', 'treeline'] as const) for (const [rpm, throttle] of [[3000, 0], [3000, 1], [3400, 0], [4200, 1]] as const) {
      const heard = orders(id, rpm, throttle);
      const burble = Math.min(at(heard, 1.5), at(heard, 2.5), at(heard, 3.5)), even = Math.max(at(heard, 1), at(heard, 3), at(heard, 5));
      expect(burble, `${id} ${rpm}`).toBeGreaterThan(-9);
      expect(burble - even, `${id} ${rpm}`).toBeGreaterThan(6);
    }
  });

  test('both fives howl at two and a half times the crank, with neighbours that make them warble', () => {
    for (const id of ['bock', 'luggage'] as const) for (const rpm of [3000, 4000, 5000, 6000, 7000]) for (const throttle of [0, 1]) {
      const heard = orders(id, rpm, throttle), howl = Math.max(at(heard, 2.5), at(heard, 5));
      for (let i = 0; i < heard.length; i++) if ((i + 1) % 5) expect(howl - heard[i], `${id} ${rpm} ${(i + 1) / 2}`).toBeGreaterThan(5);
      expect(at(heard, 2.5), `${id} ${rpm}`).toBeGreaterThan(-3);
      expect(Math.max(at(heard, 2), at(heard, 3)), `${id} ${rpm}`).toBeGreaterThan(-20);
    }
  });

  test('the angry four in a row has nothing but its even beats, and those far up', () => {
    for (const rpm of [3000, 5000, 7000]) {
      const heard = orders('oni', rpm, 1);
      expect(Math.min(at(heard, 2), at(heard, 4), at(heard, 6)), `${rpm}`).toBeGreaterThan(-10);
      for (const half of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5]) expect(at(heard, half), `${rpm} ${half}`).toBeLessThan(-22);
    }
  });

  /** the loudest of all that is no multiple of `beat` */
  const between = (heard: number[], beat: number) => Math.max(...heard.filter((_, i) => (i + 1) % (beat * 2)));

  test('the little twin fires once a turn, on the overrun as well as under load', () => {
    for (const rpm of [1800, 3000, 5000, 6000]) for (const throttle of [0, 1]) {
      const heard = orders('cattlegrid', rpm, throttle);
      expect(at(heard, 1)).toBeGreaterThan(-7);
      expect(at(heard, 3)).toBeGreaterThan(-5);
      for (const half of [.5, 1.5, 2.5, 3.5]) expect(at(heard, half)).toBeLessThan(-12);
    }
  });

  test('ten cylinders scream five times a turn, and under that each bank of five has its say', () => {
    for (const [rpm, throttle] of [[1300, 0], [3000, 1], [5000, 1], [6500, 0], [8400, 1]] as const) {
      const heard = orders('dorata', rpm, throttle, 20);
      expect(at(heard, 5), `${rpm}`).toBeGreaterThan(-4);
      expect(at(heard, 2.5), `${rpm}`).toBeGreaterThan(-18); expect(at(heard, 2.5), `${rpm}`).toBeLessThan(-5);
      expect(between(heard, 2.5), `${rpm}`).toBeLessThan(-20);
    }
  });

  test('the off-road ten still fires five times a turn with shorter, unequal pipes', () => {
    for (const rpm of [3000, 5000, 6600, 8400, 8900]) {
      const heard = orders('pietrisco', rpm, 1, 20);
      expect(at(heard, 5)).toBeGreaterThan(-3);
      expect(at(heard, 2.5)).toBeGreaterThan(-18);
    }
    expect(apart('pietrisco', 'dorata')).toBeGreaterThan(7);
  });

  test('six cylinders: three beats a turn, and one and a half because the banks breathe differently', () => {
    for (const [id, limit] of [['lama', 8500], ['tentpeg', 7500]] as const) for (const rpm of [3000, 5000, 7000, limit]) {
      const heard = orders(id, rpm, 1);
      expect(Math.max(at(heard, 3), at(heard, 6)), `${rpm}`).toBeGreaterThan(-1);
      expect(at(heard, 1.5), `${rpm}`).toBeGreaterThan(-16); expect(between(heard, 1.5), `${rpm}`).toBeLessThan(-14);
    }
  });

  test('the diesel knocks on every beat, with the foot off as well, and has a hard edge that no petrol van has', () => {
    for (const [rpm, throttle] of [[1500, 1], [2500, 1], [3800, 0]] as const) { const heard = orders('diesel', rpm, throttle); expect(Math.max(at(heard, 2), at(heard, 4)), `${rpm}`).toBeGreaterThan(-3); expect(between(heard, 2), `${rpm}`).toBeLessThan(-6); }
    const clatter = (id: EngineId) => { const rate = 24000, out = new Float32Array(rate * 2), inside = new Float32Array(rate * 2); makeModel(rate, engineVoices[id]).render(out, inside, 850, 0, 0, 0, false, 1); let high = 0, all = 0; for (let n = rate; n < inside.length; n++) { high += (inside[n]! - inside[n - 1]!) ** 2; all += inside[n]! ** 2; } return high / all; };
    for (const id of ['errand', 'dripper'] as const) expect(clatter('diesel')).toBeGreaterThan(clatter(id) * 2);
  });

  test('sixteen cylinders on four turbos: low and perfectly even', () => {
    for (const rpm of [3000, 5000, 6700]) {
      const heard = orders('trophee', rpm, 1);
      expect(Math.max(at(heard, 2), at(heard, 4)), `${rpm}`).toBe(0); expect(between(heard, 2), `${rpm}`).toBeLessThan(-30);
    }
  });

  test('three times four in a row: the warm one falls away upwards, the nervous one is all upper beats and not quite even', () => {
    for (const rpm of [3000, 5000, 7000]) {
      const warm = orders('dado', rpm, 1), nervous = orders('baram', rpm, 1);
      expect(at(warm, 2), `${rpm}`).toBe(0); expect(at(warm, 6), `${rpm}`).toBeLessThan(-8); expect(at(warm, 8), `${rpm}`).toBeLessThan(-14);
      expect(at(nervous, 4), `${rpm}`).toBeGreaterThan(-5); expect(at(nervous, 1), `${rpm}`).toBeGreaterThan(-20);
    }
  });

  test('the tractor burbles: each side of its eight fires unevenly', () => {
    for (const rpm of [700, 1500, 3000, 4500, 5700]) {
      const heard = orders('bull', rpm, rpm > 1000 ? 1 : 0);
      expect(Math.max(at(heard, 1.5), at(heard, 2.5)), `${rpm}`).toBeGreaterThan(-10); expect(at(heard, 4), `${rpm}`).toBeGreaterThan(-12); expect(at(heard, 2), `${rpm}`).toBeLessThan(-15);
    }
  });

  test('the two vans have the same six: one pipe puts three beats a turn in front, two pipes one and a half', () => {
    for (const rpm of [2300, 3800, 5700]) {
      const one = orders('errand', rpm, 1), two = orders('dripper', rpm, 1);
      expect(at(one, 3) - at(one, 1.5), `${rpm}`).toBeGreaterThan(2); expect(at(two, 1.5) - at(two, 3), `${rpm}`).toBeGreaterThan(-4);
      for (const heard of [one, two]) expect(between(heard, 1.5), `${rpm}`).toBeLessThan(-13);
    }
  });

  test('the old banger has four cylinders of its own mind, the quick one with two camshafts runs like silk', () => {
    const halves = (heard: number[]) => Math.max(...[1.5, 2.5, 3.5, 4.5, 5.5].map(order => at(heard, order)));
    for (const rpm of [1500, 3000, 5000]) { expect(halves(orders('pip', rpm, 1)), `${rpm}`).toBeGreaterThan(-13); expect(halves(orders('citizen', rpm, 1)), `${rpm}`).toBeLessThan(-28); }
  });

  test('the narrow six growls: three beats from one row, three from the other, so half and one and a half beats a turn come under the three', () => {
    for (const rpm of [1500, 2300, 3000, 5000, 7500]) {
      const heard = orders('teatime', rpm, 1);
      expect(at(heard, 3), `${rpm}`).toBeGreaterThan(-1); expect(at(heard, 1.5), `${rpm}`).toBeGreaterThan(-13); expect(at(heard, 0.5), `${rpm}`).toBeGreaterThan(-22);
      expect(Math.max(at(heard, 1), at(heard, 2), at(heard, 4), at(heard, 5)), `${rpm}`).toBeLessThan(-18);
    }
  });

  test('no two are alike', () => {
    for (const one of GARAGE) for (const two of GARAGE) if (one < two) expect(apart(one, two), `${one} ${two}`).toBeGreaterThan(7);
    expect(apart('fubuki', 'oni')).toBeGreaterThan(15);
    expect(apart('fubuki', 'vesper')).toBeGreaterThan(12);
    for (const other of GARAGE) if (other !== 'bock') expect(apart('bock', other), other).toBeGreaterThan(10);
  });
});

const rate = 48000;
/** flat out, and then the foot off for `seconds`: only what comes on top of the engine */
function lift(car: CarId, seconds: number) {
  const model = makeEngineModel(rate, engineVoices[car], true), limit = CAR_SPEC[car].limit;
  const outside = new Float32Array(64), inside = new Float32Array(64), air: number[] = [], bangs: number[] = [];
  let peak = 0;
  for (let n = -rate / 2; n < seconds * rate; n += 64) {
    const t = Math.max(0, n / rate), on = n < 0;
    model.render(outside, inside, limit * Math.max(0.35, 0.85 - 0.3 * t), on ? 1 : 0, 0.95 * Math.exp(-7 * t), 0, false, 1);
    if (on) { expect(outside.every(x => x === 0) && inside.every(x => x === 0), 'nothing on top while the foot is down').toBe(true); continue; }
    if (model.bangs.strength) bangs.push(t);
    model.bangs.strength = 0;
    let sum = 0; for (const x of inside) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
    air.push(Math.sqrt(sum / 64));
  }
  return { air, bangs, peak };
}

test('the second camshaft is a step that can be heard, on the way up and on the way down, and neither sooner nor twice', () => {
  const model = makeEngineModel(rate, engineVoices.citizen), [on, off] = engineVoices.citizen.cam!, outside = new Float32Array(2400), inside = new Float32Array(2400);
  const loud = (rpm: number) => { for (let i = 0; i < 6; i++) model.render(outside, inside, rpm, 1, 0, 200, false, 1); let sum = 0; for (const x of outside) sum += x * x; return 10 * Math.log10(sum / outside.length); };
  const before = loud(on - 100), after = loud(on + 100), held = loud(off + 100), gone = loud(off - 100);
  expect(after - before).toBeGreaterThan(2.5); expect(Math.abs(held - after)).toBeLessThan(2); expect(held - gone).toBeGreaterThan(2.5); expect(Math.abs(gone - before)).toBeLessThan(1.5);
});

test('the square hatchback starts to rasp at four thousand, and only with the foot down', () => {
  const sharp = (rpm: number, throttle: number) => {
    const model = makeEngineModel(rate, engineVoices.bogey), outside = new Float32Array(rate / 2); model.render(outside, new Float32Array(rate / 2), rpm, throttle, 0, 0, false, 1);
    let low = 0, high = 0, all = 0; for (let i = rate / 4; i < outside.length; i++) { low += (outside[i] - low) * 0.18; high += (outside[i] - low) ** 2; all += outside[i] ** 2; }
    return 10 * Math.log10(high / all);
  };
  expect(sharp(4700, 1) - sharp(3700, 1)).toBeGreaterThan(3); expect(Math.abs(sharp(3700, 1) - sharp(2700, 1))).toBeLessThan(2); expect(sharp(4700, 0) - sharp(3700, 0)).toBeLessThan(2);
});

describe('the turbocharger', () => {
  test('without a dump valve it surges in beats that get slower', () => {
    const { air } = lift('bock', 1.6), smooth = air.map((_, i) => (air[i - 1] ?? 0) + air[i] + (air[i + 1] ?? 0) + (air[i + 2] ?? 0)), beats: number[] = [];
    for (let i = 8; i < smooth.length - 8; i++) if (smooth[i] > 0.01 && smooth[i] === Math.max(...smooth.slice(i - 8, i + 9))) beats.push(i * 64 / rate);
    expect(beats.length).toBeGreaterThan(9);
    const first = beats[3] - beats[0], last = beats.at(-1)! - beats.at(-4)!;
    expect(first / 3).toBeLessThan(0.075); expect(last / 3).toBeGreaterThan(0.09);
  });

  test('a valve blows off once, and only petrol in the exhaust goes on banging', () => {
    const fubuki = lift('fubuki', 1), oni = lift('oni', 1.4);
    expect(fubuki.bangs).toEqual([]);
    expect(Math.max(...fubuki.air.slice(0, 40))).toBeGreaterThan(0.1);
    expect(Math.max(...fubuki.air.slice(-40))).toBeLessThan(0.002);
    expect(oni.bangs.length).toBeGreaterThan(9);
    expect(oni.bangs.at(-1)!).toBeGreaterThan(0.8);
  });

  test('the flames hear of every bang: with the foot off, and at an upshift where there is no boost to speak of', () => {
    expect(lift('tarn', 0.5).bangs.length).toBe(3); expect(lift('trophee', 0.5).bangs).toEqual([]);
    for (const [car, bang] of [['dorata', true], ['lama', true], ['oni', false]] as const) {
      const model = makeEngineModel(rate, engineVoices[car], true), sound = new Float32Array(4800), gear = (shift: number) => { model.render(sound, sound, 7000, 1, 0.8, 0, false, 1, shift); return model.bangs.strength; };
      expect(gear(0), car).toBe(0); expect(gear(1) > 0.25, car).toBe(bang); // under boost the game itself sees to the flame
    }
  });

  test('whatever the revs and the foot do, it stays finite, within bounds and dies away', () => {
    for (const car of ALL_CARS) {
      const model = makeEngineModel(rate, engineVoices[car]), outside = new Float32Array(128), inside = new Float32Array(128), limit = CAR_SPEC[car].limit;
      let bits = 1, worst = 0;
      const chance = () => (bits = Math.imul(bits, 1664525) + 1013904223 | 0) / 4294967296 + 0.5;
      let rpm = 1000, foot = 0, shift = 0, limited = false;
      for (let i = 0; i < 1500; i++) {
        if (i % 12 === 0) { rpm = 650 + chance() * limit; foot = chance() > 0.5 ? 1 : chance() * 0.4; shift = Math.round(chance() * 2) - 1; limited = chance() > 0.8; }
        model.render(outside, inside, rpm, foot, chance(), chance() * 900, limited, 0.8 + chance() * 0.45, shift);
        for (const x of outside) worst = Math.max(worst, Math.abs(x)); for (const x of inside) worst = Math.max(worst, Math.abs(x));
      }
      expect(worst, car).toBeLessThan(2.2);
      expect(outside.every(Number.isFinite) && inside.every(Number.isFinite), car).toBe(true);
    }
  }, 30_000); // every engine there is, and they become more
});

const loudness = (x: Float32Array, from = 0, to = x.length) => { const part = x.subarray(Math.round(from), Math.round(to)); let sum = 0; for (const v of part) sum += v * v; return Math.sqrt(sum / part.length); };

test('the round coupé opens its throat at four thousand', () => {
  const bright = (rpm: number) => { const heard = orders('teatime', rpm, 1, 40); let sum = 0; for (let i = 0; i < 40; i++) if ((i + 1) / 2 * rpm / 60 > 900) sum += 10 ** (heard[i] / 10); return 10 * Math.log10(sum); };
  expect(bright(5300) - bright(3700)).toBeGreaterThan(4);
});

test('at every upshift it says brap: a tenth of a second that rattles, no flame, and nothing of it at a downshift', () => {
  const pull = (shift: number, extras = false) => {
    const model = makeEngineModel(rate, engineVoices.teatime, extras), out = new Float32Array(rate / 2), body = new Float32Array(out.length), step = 120;
    for (let n = 0; n < out.length; n += step) { const t = n / rate - 0.25, on = t >= 0 && t < 0.06; model.render(out.subarray(n, n + step), body.subarray(n, n + step), t < 0 ? 7200 : 5500, on ? 0.13 : 1, 0, 0, false, 1, on ? shift : 0); }
    return { out, flames: model.bangs.strength };
  };
  const up = pull(1), down = pull(-1), only = pull(1, true), a = rate * 0.26, b = rate * 0.37;
  expect(loudness(up.out, a, b)).toBeGreaterThan(loudness(down.out, a, b) * 1.25); expect(up.flames).toBe(0);
  // it comes in beats: the loudest thousandths of a second are far above the quietest
  const beats: number[] = []; for (let n = a; n < b; n += rate / 250) beats.push(loudness(up.out, n, n + rate / 250)); beats.sort((x, y) => x - y);
  expect(beats.at(-3)! / beats[2]).toBeGreaterThan(2);
  // and the recordings have it without the engine
  expect(loudness(only.out, 0, rate / 5)).toBeLessThan(1e-4); expect(loudness(only.out, a, b)).toBeGreaterThan(0.05); expect(loudness(only.out, rate * 0.46, rate / 2)).toBeLessThan(0.01);
});

describe('electric', () => {
  const run = (rpm: number, power: number, front = rpm * MOTORS_APART) => {
    const model = makeModel(rate, engineVoices.twostep), out = new Float32Array(rate * 1.5), body = new Float32Array(out.length); model.render(out, body, rpm, power, 0, front, false, 1);
    const late = out.subarray(rate / 2);
    return { out, body, loud: loudness(late), hum: loudness(body.subarray(rate / 2)), tone(hz: number) { let re = 0, im = 0; for (let i = 0; i < late.length; i++) { const w = 2 * Math.PI * hz * i / rate; re += late[i] * Math.cos(w); im += late[i] * Math.sin(w); } return Math.hypot(re, im) * 2 / late.length; } };
  };

  test('standing still it is on and hardly more: two quiet notes', () => {
    const rest = run(2, 0), pull = run(4000, 1); expect(rest.hum).toBeGreaterThan(0.01); expect(rest.hum).toBeLessThan(0.04); expect(pull.loud).toBeGreaterThan(rest.loud * 10);
    const held = run(2, 0.55); expect(held.hum / rest.hum).toBeWithin(2.5, 5); expect(held.loud).toBeLessThan(pull.loud / 3); // on the line with the foot down: it wants to go
    expect(rest.tone(213 / 0.972)).toBeGreaterThan(rest.loud); expect(rest.tone(320 / 0.972)).toBeGreaterThan(rest.loud * 0.6);
  });

  test('more of it under power, less rolling free, and a song when it charges', () => {
    for (const rpm of [1000, 2500, 4500, 7000]) {
      const push = run(rpm, 1), roll = run(rpm, 0), charge = run(rpm, -1), turn = rpm / 60; expect(push.loud, `${rpm}`).toBeGreaterThan(roll.loud * 2.5); expect(charge.loud, `${rpm}`).toBeGreaterThan(roll.loud * 1.5); expect(charge.loud, `${rpm}`).toBeLessThan(push.loud);
      expect(charge.tone(8 * turn), `${rpm}`).toBeGreaterThan(8 * push.tone(8 * turn)); expect(push.tone(6 * turn), `${rpm}`).toBeGreaterThan(8 * charge.tone(6 * turn));
    }
  });

  test('two motors, two notes: a little apart when it rolls, far apart when the back wheels spin', () => {
    const rolls = run(3000, 1), spins = run(3000, 1, 2100); for (const heard of [rolls, spins]) expect(heard.tone(550)).toBeGreaterThan(0.02);
    expect(rolls.tone(550 * MOTORS_APART)).toBeGreaterThan(0.02); expect(spins.tone(385)).toBeGreaterThan(0.02); expect(rolls.tone(385)).toBeLessThan(0.004);
  });

  test('the foot goes down and it shoves: the first moment is the loudest', () => {
    const model = makeModel(rate, engineVoices.twostep), out = new Float32Array(rate), body = new Float32Array(rate / 2); model.render(out.subarray(0, rate / 2), body, 2500, 0, 0, 2532, false, 1); model.render(out.subarray(rate / 2), body, 2500, 1, 0, 2532, false, 1);
    expect(loudness(out, rate * 0.55, rate * 0.7)).toBeGreaterThan(1.12 * loudness(out, rate * 0.85, rate));
  });

  test('what it is doing follows from wheels and foot; in the garage the motors turn by themselves', () => {
    const car = vehicleState(), out = engineInput(), read = () => { readEngine(car, 8000, true, 1, out, true); return out; };
    car.speed = 25; car.throttle = 1; car.brake = 0; car.wheels.forEach((w, i) => { w.spinRate = i < 2 ? 75 : 100; });
    expect(read().rpm).toBe(4800); expect(out.gearHz).toBeCloseTo(3600 * MOTORS_APART); expect(out.throttle).toBe(1); expect(out.limiter).toBe(0);
    car.throttle = 0; expect(read().throttle).toBeCloseTo(-0.5); car.brake = 1; expect(read().throttle).toBeCloseTo(-1); car.speed = 0; expect(read().throttle).toBeCloseTo(0);
    car.throttle = 1; car.power = -0.3; expect(read().throttle).toBeCloseTo(-0.3); car.power = undefined; car.throttle = 0;
    car.gear = 0; car.rpm = 3000; for (const w of car.wheels) w.spinRate = 0; expect(read().rpm).toBe(3000); expect(out.throttle).toBeCloseTo(0); car.power = 0.35; expect(read().throttle).toBe(0.35);
  });
});
test('the Biscuit does not fall silent while a gear goes in', () => {
  const heard = (voice: (typeof engineVoices)[EngineId]) => {
    const m = makeEngineModel(48000, voice), out = new Float32Array(480), inside = new Float32Array(480);
    const loud = (steps: number, throttle: number, shift: number) => { let e = 0; for (let k = 0; k < steps; k++) { out.fill(0); inside.fill(0); m.render(out, inside, 6900 * (1 - 0.02 * k * shift), throttle, 0, 700, false, 1, shift); for (const x of out) e += x * x; } return 10 * Math.log10(e / steps / 480); };
    loud(80, 1, 0); const before = loud(40, 1, 0); return loud(12, 0, 1) - before;
  };
  expect(heard(engineVoices.biscuit)).toBeGreaterThan(-6); expect(heard({ ...engineVoices.biscuit, crack: 0 })).toBeLessThan(-6);
});

test('the Peregrine roars in two banks of five, blends into one scream at the top and does not thrash on the limiter', () => {
  const below = orders('peregrine', 12000, 1, 20), top = orders('peregrine', 17600, 1, 20);
  expect(at(below, 2.5)).toBeGreaterThan(-6); expect(at(below, 5)).toBeGreaterThan(-6); expect(at(top, 5)).toBe(0); expect(at(top, 2.5)).toBeLessThan(at(below, 2.5) - 3);
  // the spark is held back for a tenth of a second, let go for a tenth, and so on: how far apart loud and quiet are, dB
  const swing = (voice: typeof engineVoices.peregrine) => {
    const rate = 48000, m = makeEngineModel(rate, voice), out = new Float32Array(rate / 10), inside = new Float32Array(out.length), heard = [0, 0];
    for (let k = 0; k < 10; k++) { const cut = k % 2; m.render(out, inside, 17700, cut ? 0 : 1, 0.9, 0, !!cut, 1); if (k > 3) for (const v of out) heard[cut] += v * v; }
    return 10 * Math.log10(heard[0] / heard[1]);
  };
  const now = swing(engineVoices.peregrine); expect(now).toBeWithin(0.5, 3); expect(swing({ ...engineVoices.peregrine, soft: undefined })).toBeGreaterThan(now + 3);
});
