import type { CarId } from '../contracts';

interface EngineVoice {
  cylinders: number;
  runners: number[];
  transmission: number[];
  pulseMs: number;
  pressureScale: number;
  riseMs: number;
  decayMs: number;
  reboundMs: number;
  pipeMs: number;
  shellMs: number;
  pipeReflect: number;
  collectorDamping: number;
  intake: number;
  jitter: number;
  roughness: number;
  loadMs: number;
  spoolMs: number;
  turbos: number;
  mesh: number;
  bass: number;
}

const vesper: EngineVoice = {
  cylinders: 4, runners: [0.92, 2.53, 1.13, 2.21], transmission: [1.13, 0.79, 1.08, 0.85],
  pulseMs: 4.8, pressureScale: 1, riseMs: 0.13, decayMs: 0.66, reboundMs: 1.65,
  pipeMs: 4.9, shellMs: 2.55, pipeReflect: 0.61, collectorDamping: 0.56, intake: 0.67,
  jitter: 108, roughness: 0.14, loadMs: 11, spoolMs: 65, turbos: 1, mesh: 1, bass: 0,
};

export const engineVoices: Record<CarId, EngineVoice> = {
  vesper,
  tarn: {
    ...vesper, runners: [0.68, 3.53, 0.94, 2.94], transmission: [1.26, 0.72, 1.12, 0.77],
    pressureScale: 1.11, pipeMs: 5.8, pipeReflect: 0.72, jitter: 165, roughness: 0.21,
    mesh: 0.94, bass: 0.13,
  },
  trophee: {
    cylinders: 16, runners: [1.1, 1.81, 2.22, 1.72], transmission: [1.59, 0.86, 0.51, 0.9],
    pulseMs: 1.42, pressureScale: 1.16, riseMs: 0.25, decayMs: 0.62, reboundMs: 1.35,
    pipeMs: 7.6, shellMs: 4.35, pipeReflect: 0.53, collectorDamping: 0.94, intake: 0.21,
    jitter: 37, roughness: 0.046, loadMs: 21, spoolMs: 128, turbos: 4, mesh: 0.48, bass: 1.62,
  },
  dorata: {
    cylinders: 10,
    runners: [0.82, 0.86, 0.93, 0.85, 0.87, 0.9, 0.82, 0.96, 0.89, 0.85],
    transmission: [1.02, 0.96, 1.04, 1, 0.99, 1.02, 0.98, 1.04, 0.96, 0.99],
    pulseMs: 1.65, pressureScale: 1.17, riseMs: 0.054, decayMs: 0.41, reboundMs: 0.78,
    pipeMs: 2.75, shellMs: 1.41, pipeReflect: 0.56, collectorDamping: 0.39, intake: 0.63,
    jitter: 51, roughness: 0.06, loadMs: 4.5, spoolMs: 65, turbos: 0, mesh: 0.59, bass: 0.02,
  },
  // Six cylinders across the car, open trumpets behind the seats: hoarse below, a howl above.
  lama: {
    cylinders: 6, runners: [0.8, 1.42, 0.88, 1.36, 0.84, 1.48], transmission: [1.12, 0.84, 1.06, 0.88, 1.09, 0.82],
    pulseMs: 2.55, pressureScale: 1.2, riseMs: 0.062, decayMs: 0.46, reboundMs: 0.92,
    pipeMs: 3.3, shellMs: 1.62, pipeReflect: 0.63, collectorDamping: 0.42, intake: 0.86,
    jitter: 86, roughness: 0.1, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 0.72, bass: 0.06,
  },
  // Four equal pipes: a tight, even growl.
  dado: {
    ...vesper, runners: [1.32, 1.46, 1.4, 1.37], transmission: [1.03, 0.96, 1.02, 0.97],
    pulseMs: 4.3, pressureScale: 1.05, riseMs: 0.11, decayMs: 0.61, pipeMs: 4.15, shellMs: 2.2, pipeReflect: 0.66,
    collectorDamping: 0.48, intake: 0.74, jitter: 72, roughness: 0.1, mesh: 0.9, bass: 0.04,
  },
  // Five cylinders never come out even: the warble everybody knows.
  bock: {
    cylinders: 5, runners: [0.86, 2.18, 1.22, 1.94, 1.04], transmission: [1.24, 0.74, 1.1, 0.8, 1.02],
    pulseMs: 3.7, pressureScale: 1.2, riseMs: 0.085, decayMs: 0.57, reboundMs: 1.3,
    pipeMs: 4.5, shellMs: 2.05, pipeReflect: 0.74, collectorDamping: 0.44, intake: 0.7,
    jitter: 128, roughness: 0.17, loadMs: 9, spoolMs: 90, turbos: 1, mesh: 0.86, bass: 0.1,
  },
  // A flat four breathing through pipes of very different length: a slow, deep rumble.
  fubuki: {
    ...vesper, runners: [0.62, 4.1, 0.96, 3.62], transmission: [1.34, 0.7, 1.2, 0.74],
    pressureScale: 1.13, pipeMs: 6.6, shellMs: 2.95, pipeReflect: 0.7, collectorDamping: 0.63, intake: 0.52,
    jitter: 140, roughness: 0.17, mesh: 0.8, bass: 0.27,
  },
  // Four in a row with fuel burning in the manifold: hard edges, nervous.
  oni: {
    ...vesper, runners: [1.02, 1.3, 1.12, 1.24], transmission: [1.12, 0.92, 1.06, 0.94],
    pulseMs: 4, pressureScale: 1.17, riseMs: 0.078, decayMs: 0.53, reboundMs: 1.4, pipeMs: 5.3, shellMs: 2.4, pipeReflect: 0.77,
    collectorDamping: 0.4, intake: 0.6, jitter: 188, roughness: 0.25, spoolMs: 40, mesh: 1.05, bass: 0.08,
  },
  // Small, highly strung, half of the song is gears and an electric motor.
  baram: {
    ...vesper, runners: [0.94, 1.12, 1.02, 1.08], transmission: [1.06, 0.95, 1.03, 0.97],
    pulseMs: 3.3, pressureScale: 1.1, riseMs: 0.07, decayMs: 0.5, reboundMs: 1.1, pipeMs: 3.7, shellMs: 1.85, pipeReflect: 0.69,
    collectorDamping: 0.42, intake: 0.5, jitter: 66, roughness: 0.12, loadMs: 7, spoolMs: 45, mesh: 1.75, bass: 0.03,
  },
};

// Kept self-contained so the worklet and the sampled fallback use exactly the same pressure model.
export function makeEngineModel(rate: number, voice: EngineVoice) {
  const length = 4096;
  const mask = length - 1;
  const exhaustLine = new Float32Array(length);
  const intakeLine = new Float32Array(length);
  const tailpipe = new Float32Array(length);
  const shell = new Float32Array(length);
  const pulse = new Float32Array(Math.round(rate * voice.pulseMs * 0.001));
  const pipeDelay = Math.round(rate * voice.pipeMs * 0.001);
  const shellDelay = Math.round(rate * voice.shellMs * 0.001);
  const mechanicsDecay = Math.exp(-1 / (rate * 0.0013));
  const exhaustDC = 1 - Math.exp(-2 * Math.PI * 28 / rate);
  const rpmRate = 1 - Math.exp(-1 / (rate * 0.014));
  const loadRate = 1 - Math.exp(-1 / (rate * voice.loadMs * 0.001));
  const spoolRate = 1 - Math.exp(-1 / (rate * voice.spoolMs * 0.001));
  const runnerBlend = 1 - voice.collectorDamping ** (48000 / rate);
  const casingBlend = 1 - 0.74 ** (48000 / rate);
  const bassBlend = 1 - Math.exp(-2 * Math.PI * 245 / rate);
  const chamberBlend = 1 - Math.exp(-2 * Math.PI * 610 / rate);
  const chamberResonance = 2 * Math.sin(Math.PI * 154 / rate);
  const airBlend = 1 - Math.exp(-2 * Math.PI * 980 / rate);
  const twoPi = 2 * Math.PI;
  for (let n = 0; n < pulse.length; n++) {
    const ms = n * 1000 / rate;
    pulse[n] = (1 - Math.exp(-ms / voice.riseMs)) * (
      1.31 * Math.exp(-ms / voice.decayMs) - 0.48 * Math.exp(-ms / voice.reboundMs)
    ) * (1 - n / pulse.length);
  }

  let head = 0;
  let rev = 1020;
  let load = 0;
  let combustionJitter = 0;
  let crankRipple = 0;
  let spool = 0;
  let teethHz = 0;
  let distanceRate = 1;
  let firing = 0;
  let cylinder = 0;
  let skipped = 0;
  let runnerState = 0;
  let casingState = 0;
  let exhaustMean = 0;
  let turbulenceLow = 0;
  let turbulenceHigh = 0;
  let chamber = 0;
  let bass = 0;
  let chamberPressure = 0;
  let chamberVelocity = 0;
  let chargeAir = 0;
  let sharpPulse = 0;
  let dash = 0;
  let meshPhase = 0;
  let turboPhase = 0;
  let turboWobble = 0;
  let bits = 0x5eedc123;
  const quadTurbo = voice.turbos === 4;
  const cycleRate = voice.cylinders / (120 * rate);

  function noise(): number {
    bits ^= bits << 13;
    bits ^= bits >>> 17;
    bits ^= bits << 5;
    return bits / 2147483648;
  }

  function fire(limit: boolean) {
    const local = cylinder % voice.runners.length;
    if (++cylinder === voice.cylinders) cylinder = 0;
    const variation = noise();
    combustionJitter = variation * Math.max(0, 1 - rev / 2600) * (1 - 0.7 * load) * voice.jitter;
    const amount = limit && (skipped++ & 7) < 4 ? 0.09 : 1;
    // Longer runners disperse more of the pressure front before it reaches the collector.
    const boostPressure = voice.turbos ? 0.13 * spool : 0;
    const lostHeat = 1 + variation * (voice.roughness - load * voice.roughness * 0.46) +
      (voice.cylinders === 4 ? local === 1 ? 0.065 : -0.02 : 0);
    const pressure = (0.18 + 0.61 * load + boostPressure) * voice.transmission[local] *
      lostHeat * amount * voice.pressureScale;
    const travel = Math.round(rate * voice.runners[local] * (1 - 0.13 * load) * 0.001);
    const echo = Math.round(rate * voice.runners[local] * 0.00125);
    const start = head + travel;
    for (let n = 0; n < pulse.length; n++) {
      exhaustLine[(start + n) & mask] += pressure * pulse[n];
      exhaustLine[(start + n + echo) & mask] -= pressure * 0.21 * pulse[n];
      intakeLine[(head + n) & mask] += (0.15 + load * 0.58) * pulse[n];
    }
    dash += (0.08 + load * 0.14) * (1 + variation * 0.4) * 4 / voice.cylinders;
  }

  return {
    render(
      exterior: Float32Array, mechanical: Float32Array,
      rpm: number, throttle: number, boost: number, gearHz: number,
      limit: boolean, doppler: number,
    ) {
      const boostTarget = voice.turbos ? boost : 0;
      for (let n = 0; n < exterior.length; n++) {
        rev += (rpm - rev) * rpmRate;
        load += (throttle - load) * loadRate;
        spool += (boostTarget - spool) * spoolRate;
        teethHz += (gearHz - teethHz) * rpmRate;
        distanceRate += (doppler - distanceRate) * rpmRate;
        crankRipple += (combustionJitter - crankRipple) * rpmRate;
        firing += (rev + crankRipple) * distanceRate * cycleRate;
        if (firing >= 1) {
          firing -= 1;
          fire(limit);
        }

        const runner = exhaustLine[head];
        const intake = intakeLine[head];
        exhaustLine[head] = 0;
        intakeLine[head] = 0;
        const pipeEcho = tailpipe[(head - pipeDelay) & mask];
        const shellEcho = shell[(head - shellDelay) & mask];
        runnerState += (pipeEcho - runnerState) * runnerBlend;
        casingState += (shellEcho - casingState) * casingBlend;
        const pressure = runner - voice.pipeReflect * runnerState;
        tailpipe[head] = pressure;
        shell[head] = intake + runner * 0.17 - casingState * 0.48;

        const hiss = noise();
        turbulenceLow += (hiss - turbulenceLow) * 0.08;
        turbulenceHigh += (hiss - turbulenceHigh) * 0.48;
        const flow = turbulenceHigh - turbulenceLow;
        const gas = flow * (0.021 + 0.075 * load) * (0.28 + 1.8 * Math.abs(pressure));
        let pipe = pressure * 2.0 + pipeEcho * 0.47;
        let rush = 0;
        if (quadTurbo) {
          chamber += (pipe - chamber) * chamberBlend;
          chamberPressure += chamberResonance * chamberVelocity;
          chamberVelocity += chamberResonance * (pressure * 2 - chamberPressure - 0.91 * chamberVelocity);
          pipe = pipe * 0.16 + chamber * 0.76 + chamberVelocity * voice.bass;
          chargeAir += (flow - chargeAir) * airBlend;
          rush = spool * spool * (1.03 * chargeAir + 0.32 * flow + 0.074 * (hiss - turbulenceHigh));
        } else if (voice.bass) {
          bass += (pressure * 3 + pipeEcho - bass) * bassBlend;
          pipe += (bass - exhaustMean * 1.4) * voice.bass;
        }
        if (!voice.turbos) {
          sharpPulse += (runner - sharpPulse) * 0.23;
          const openExhaust = Math.max(0, (rev - 3650) / 5000) * load;
          pipe += (runner - sharpPulse) * openExhaust * 2.1;
        }
        const openPipe = pipe + gas + rush * 0.64;
        exhaustMean += (openPipe - exhaustMean) * exhaustDC;
        const saturated = (openPipe - exhaustMean) * 1.5;
        exterior[n] = saturated / (1 + Math.abs(saturated) * 0.85);

        dash *= mechanicsDecay;
        let turbo = 0;
        if (voice.turbos) {
          turboWobble += (hiss - turboWobble) * 0.0015;
          turboPhase = (turboPhase + (440 + (2030 + 155 * load) * spool + 390 * turboWobble) / rate) % 1;
          const blade = Math.sin(twoPi * turboPhase);
          turbo = (blade + 0.27 * Math.sin(twoPi * 2 * turboPhase)) *
            (0.031 * spool * spool) + (hiss - turbulenceHigh) * 0.023 * spool;
          if (quadTurbo) turbo = turbo * (0.43 + 3 * Math.abs(turboWobble)) + rush * 0.93;
        }
        meshPhase = (meshPhase + Math.max(0, teethHz) * distanceRate / rate) % 1;
        const mesh = (Math.sin(twoPi * meshPhase) +
          0.29 * Math.sin(twoPi * (2 * meshPhase + 0.075 * Math.sin(twoPi * firing)))) *
          Math.min(1, teethHz / 360) * (0.021 + load * 0.043) * voice.mesh;
        mechanical[n] = (intake - casingState * 0.32) * voice.intake +
          dash * (hiss - turbulenceLow) * 0.34 + turbo + mesh + gas * 0.2;
        head = (head + 1) & mask;
      }
    },
  };
}

// The relief valve vents a finite charge. Falling pressure darkens the escaping air.
export function renderPressureRelease(rate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(rate * 0.73));
  let state = 41873;
  let low = 0;
  let high = 0;
  let dc = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const pressure = (1 - Math.exp(-t / 0.019)) * Math.exp(-t / 0.16);
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const turbulence = state / 2147483648;
    low += (turbulence - low) * 0.042;
    high += (turbulence - high) * (0.19 + pressure * 0.69);
    const output = (high - low) * 0.96 * pressure;
    dc += (output - dc) * 0.004;
    const tail = Math.min(1, (samples.length - i - 1) / (rate * 0.08));
    samples[i] = (output - dc) * tail;
  }
  return samples;
}
