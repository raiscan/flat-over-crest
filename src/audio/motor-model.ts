/** What an electric car sounds of. The orders are whole numbers: so many waves for one turn of a motor. */
export interface MotorVoice {
  /** the motor's own growl while it pushes: orders, how loud */ growl: [number, number, number, number];
  /** the gear wheel behind it: teeth, how loud */ mesh: [number, number];
  /** the thin note above */ whine: [number, number];
  /** what sings while it slows the car down and charges the battery: two orders, how loud */ sing: [number, number, number];
  /** air */ rush: number;
  /** a push in the back when the foot goes down */ shove: number;
  /** two quiet notes that say "I am on", and swell when it is held and wants to go: Hz, Hz, level. They go round in the 0.972 seconds of a recording without a seam */ hum: [number, number, number];
  /** how loud the front motor is beside the rear one */ front: number;
  level: number;
}

/** the front motor turns this much faster than the rear one, wheels alike: another gear wheel, and the two beat against each other */
export const MOTORS_APART = 1.013;

/**
 * Two electric motors, in place of `makeEngineModel` and with the same way of asking: `rpm` is the rear motor's, `throttle` is the power from
 * -1 (it brakes and charges) to 1, and where a gearbox would whine comes the front motor's rpm. Self-contained for the same reason.
 * `extras`: nothing but the hum.
 */
export function makeMotorModel(rate: number, voice: MotorVoice, extras = false) {
  const { growl, mesh, whine, sing, hum, front, level } = voice;
  const blend = (ms: number) => 1 - Math.exp(-1000 / (rate * ms));
  const revRate = blend(16);
  const loadRate = blend(45);
  const slowRate = blend(210);
  const shoveUp = blend(9);
  const lowBlend = 1 - Math.exp(-2 * Math.PI * 30 / rate);
  const revs = [0, 0];
  const turn = [0, 0.37];
  const share = [1, front];
  // per motor, looked at seven hundred times a second: how loud each part is
  const pushes = [0, 0];
  const teeth = [0, 0];
  const thin = [0, 0];
  const songs = [0, 0];
  let started = false;
  let clock = 0;
  let load = 0;
  let used = 0;
  let shove = 0;
  let drive = 0;
  let distanceRate = 1;
  let humLevel = 0;
  let humTarget = 0;
  let one = 0;
  let two = 0;
  let breath = 0;
  let rumble = 0;
  let waver = 0;
  let airLow = 0;
  let airBand = 0;
  let airTune = 0;
  let air = 0;
  let mean = 0;
  let bits = 0x2f6e2b1;

  /** a sine near enough; any phase from 0 up */
  function wave(phase: number): number {
    const p = (phase - Math.floor(phase)) * 2 - 1;
    const y = -4 * p * (1 - Math.abs(p));
    return y * (0.775 + 0.225 * Math.abs(y));
  }

  function look() {
    const push = Math.max(0, load);
    const brake = Math.max(0, -load);
    let fastest = 0;
    for (let m = 0; m < 2; m++) {
      const rev = revs[m];
      const awake = Math.min(1, rev / 420) * share[m];
      const pace = Math.min(1.25, rev / 6400);
      fastest = Math.max(fastest, rev);
      pushes[m] = awake * growl[3] * push * (1 - 0.3 * pace);
      teeth[m] = awake * mesh[1] * (0.2 + 0.8 * push) * (0.45 + 0.55 * Math.sqrt(pace));
      // nothing that hurts: above two and a half kilohertz it steps back
      const high = whine[0] * rev / 60 / 2500;
      thin[m] = awake * whine[1] * (0.12 + 0.88 * push + 0.3 * brake) / (1 + high * high * high);
      songs[m] = awake * sing[2] * brake * (1 - 0.25 * pace);
    }
    drive = 0.7 + 1.9 * push + 1.4 * shove;
    const pace = Math.min(1.25, fastest / 6400);
    air = voice.rush * pace * Math.sqrt(pace) * (0.35 + 0.65 * Math.abs(load));
    airTune = 2 * Math.sin(Math.PI * (420 + 1100 * pace) * distanceRate / rate);
    humTarget = hum[2] * (1 - Math.min(1, fastest / 1100)) * (1 + 5 * push);
  }

  return {
    /** it never bangs */
    bangs: { strength: 0 },
    render(
      exterior: Float32Array, mechanical: Float32Array,
      rpm: number, throttle: number, _boost: number, frontRpm: number,
      _limit: boolean, doppler: number, _shift = 0,
    ) {
      if (!started) { revs[0] = rpm; revs[1] = frontRpm; started = true; }
      for (let n = 0; n < exterior.length; n++) {
        revs[0] += (rpm - revs[0]) * revRate;
        revs[1] += (frontRpm - revs[1]) * revRate;
        load += (throttle - load) * loadRate;
        used += (load - used) * slowRate;
        distanceRate += (doppler - distanceRate) * revRate;
        const jolt = load > 0 ? Math.max(0, load - Math.max(0, used)) : 0;
        shove += (jolt - shove) * shoveUp;
        if (!(clock++ & 63)) look();

        humLevel += (humTarget - humLevel) * loadRate;
        let quiet = 0;
        if (humLevel > 1e-5) {
          one = (one + hum[0] / rate) % 1;
          two = (two + hum[1] / rate) % 1;
          breath = (breath + 1 / (0.972 * rate)) % 1;
          quiet = (wave(one) + 0.7 * wave(two)) * humLevel * (0.8 + 0.2 * wave(breath));
        }
        if (extras) { exterior[n] = quiet * 0.5; mechanical[n] = quiet; continue; }

        bits ^= bits << 13;
        bits ^= bits >>> 17;
        bits ^= bits << 5;
        const hiss = bits / 2147483648;
        waver += (hiss - waver) * 0.0012;
        let rough = 0;
        let gears = 0;
        let song = 0;
        for (let m = 0; m < 2; m++) {
          const t = turn[m] = (turn[m] + revs[m] * distanceRate / (60 * rate)) % 1;
          if (pushes[m] > 1e-4) {
            const x = (wave(growl[0] * t) + 0.7 * wave(growl[1] * t + 0.2) + 0.5 * wave(growl[2] * t + 0.6)) * drive;
            rough += x / (1 + Math.abs(x)) * pushes[m];
          }
          if (teeth[m] > 1e-4) {
            // no wheel is perfectly round: every turn swells and fades
            const round = 1 + 0.3 * wave(t) + 0.16 * wave(3 * t + 0.4) + 2.4 * waver;
            gears += (wave(mesh[0] * t) + 0.34 * wave(2 * mesh[0] * t + 0.3)) * teeth[m] * round + wave(whine[0] * t) * thin[m] * round;
          }
          if (songs[m] > 1e-4) song += (wave(sing[0] * t) + 0.55 * wave(sing[1] * t)) * songs[m];
        }
        airLow += airTune * airBand;
        airBand += airTune * (hiss - airLow - 0.9 * airBand);
        const wind = airBand * air;
        // the push in the back: a low, soft blow that goes up a little with the revs
        rumble = (rumble + (44 + 26 * shove + 0.004 * revs[0]) / rate) % 1;
        const blow = wave(rumble) * shove * voice.shove * Math.min(1, revs[0] / 160);

        const out = (rough * (1 + 0.9 * shove) + gears * 0.8 + song * 0.85 + wind + blow) * level;
        mean += (out - mean) * lowBlend;
        const loud = (out - mean) * 1.4;
        exterior[n] = loud / (1 + Math.abs(loud) * 0.6) + quiet * 0.5;
        mechanical[n] = (rough * 0.35 + gears + song + wind * 0.4) * level + quiet;
      }
    },
  };
}
