import { CAR_SPEC, CARS } from '../../src/contracts';
import type { CarId, PlaceId } from '../../src/contracts';
import { createAudio } from '../../src/audio';
import { AudioLibrary } from '../../src/audio/library';
import { RallyAudio } from '../../src/audio/mixer';
import { VOICE_COMMON } from '../../src/audio/voice';
import { setFileBase } from '../../src/shared/files';
import { calls, drive, moveCar, timedEvents } from './demo';
import { CAR_FLOATS, unpackCar } from '../../src/game/pose';
import { Popup } from '../../src/gfx/popup';
import { audition, FULL, garage, SHORT, type minute } from './audition';
import { enginePull, engineSeconds, pullSeconds } from './engine-demo';

const firefox = /Firefox/.test(navigator.userAgent);
const progress = (message: string) => {
  if (firefox) void fetch('/progress', { method: 'POST', body: message });
};
window.addEventListener('error', event => progress(event.message));
window.addEventListener('unhandledrejection', event => progress(String(event.reason)));
progress('loaded test module');

const sampleRate = 48000;
const hz = 30;
const fallbackRequests: string[] = [];
const request = globalThis.fetch;
Object.defineProperty(globalThis, 'fetch', {
  value(input: RequestInfo | URL, init?: RequestInit) {
    const fallback = /\/engine-([a-z]+)\.mp3$/.exec(String(input));
    if (fallback) fallbackRequests.push(fallback[1]);
    return request(input, init);
  },
});
const fallbackCount = () => fallbackRequests.length;

Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
setFileBase('/assets/');

const status = document.querySelector('pre')!;
const button = document.querySelector('button')!;
const live = createAudio('/assets/');
live.setCar('dorata');
button.addEventListener('click', () => {
  void live.unlock().then(() => {
    live.music('menu');
    live.ui('select');
    document.documentElement.dataset.live = 'ok';
  }).catch(error => { document.documentElement.dataset.live = String(error); });
});

interface Script { id: string; place: PlaceId; heard: string[] }

async function renderDrive(seconds: number, useFallback = false, muteVoice = false, car?: CarId, script?: Script) {
  const ctx = new OfflineAudioContext(2, seconds * sampleRate, sampleRate);
  if (useFallback) Object.defineProperty(ctx, 'audioWorklet', { value: undefined });
  const realClock = typeof ctx.suspend === 'function';
  let scheduledTime = 0;
  const library = new AudioLibrary();
  const audio = new RallyAudio(ctx, library, () => realClock ? ctx.currentTime : scheduledTime);
  await audio.prepare(drive.place, script?.id);
  // a stage's own calls, one after the other with a breath between them
  const lines: (readonly [number, string[], boolean?])[] = script ? [] : calls.map(([t, ids, urgent]) => [t, ids, urgent]);
  for (let t = 2.4, i = 0; script && i < script.heard.length && t < seconds - 5; i++) {
    const ids = script.heard[i].split('+');
    lines.push([t, ids]);
    t += library.voice.plan(ids).reduce((sum, piece) => sum + piece.seconds + 0.03, 1.1);
  }
  if (car) audio.setCar(car);
  progress(`decoded banks (fallback=${useFallback})`);
  if (muteVoice) audio.setVolumes({ master: 0.85, engine: 0.84, effects: 0.8, voice: 0, music: 0.6 });
  let cue = 0;
  let event = 0;
  let totalUpdate = 0;
  let maxUpdate = 0;
  drive.car.gear = 1;
  drive.car.s = 0;
  drive.car.boost = 0;
  let steps = 0;
  function step(t: number) {
    scheduledTime = t;
    const previous = moveCar(t, 1 / hz);
    const start = performance.now();
    audio.update(1 / hz, drive);
    const elapsed = performance.now() - start;
    totalUpdate += elapsed;
    maxUpdate = Math.max(maxUpdate, elapsed);
    steps++;
    if (drive.car.gear !== previous) audio.event({ type: 'shift', from: previous, to: drive.car.gear });
    while (cue < lines.length && lines[cue][0] <= t) {
      const [, ids, urgent] = lines[cue++];
      audio.speak(ids, urgent);
    }
    while (event < timedEvents.length && timedEvents[event][0] <= t) audio.event(timedEvents[event++][1]);
    if (t >= 31.6 && t < 31.6 + 1 / hz) audio.ui('split');
    if (t >= 58.7 && t < 58.7 + 1 / hz) audio.ui('finish');
    audio.drainCues();
  }

  const updates: Promise<void>[] = [];
  for (let i = 1; i < seconds * hz; i++) {
    const t = i / hz;
    if (realClock) updates.push(ctx.suspend(t).then(() => { step(t); return ctx.resume(); }));
    else step(t);
  }
  const [buffer] = await Promise.all([ctx.startRendering(), ...updates]);
  return { buffer, meanUpdateMs: totalUpdate / steps, maxUpdateMs: maxUpdate };
}

async function upload(name: string, buffer: AudioBuffer) {
  const interleaved = new Float32Array(buffer.length * 2);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  for (let i = 0; i < buffer.length; i++) {
    interleaved[i * 2] = left[i];
    interleaved[i * 2 + 1] = right[i];
  }
  const result = await fetch(`/capture/${name}`, { method: 'POST', body: interleaved });
  if (!result.ok) throw new Error('PCM transfer failed');
}

function stats(buffer: AudioBuffer) {
  let peak = 0;
  let energy = 0;
  let sum = 0;
  for (const sample of buffer.getChannelData(0)) {
    if (!Number.isFinite(sample)) throw new Error('Non-finite audio sample');
    peak = Math.max(Math.abs(sample), peak);
    energy += sample * sample;
    sum += sample;
  }
  const rms = Math.sqrt(energy / buffer.length);
  const dc = sum / buffer.length;
  if (peak > 0.98 || rms < 0.015 || Math.abs(dc) > 0.005) {
    throw new Error(`Unexpected mix peak/rms/DC: ${peak} / ${rms} / ${dc}`);
  }
  return { peak, rms, dc };
}

async function renderEngine(car: CarId, sampled: boolean) {
  const ctx = new OfflineAudioContext(2, Math.round(engineSeconds * sampleRate), sampleRate);
  if (sampled) Object.defineProperty(ctx, 'audioWorklet', { value: undefined });
  const realClock = typeof ctx.suspend === 'function';
  let clock = 0;
  const mixer = new RallyAudio(ctx, new AudioLibrary(), () => realClock ? ctx.currentTime : clock);
  const pull = enginePull(car);
  mixer.setCar(car);
  await mixer.prepare('glen');
  mixer.setVolumes({ master: 0.86, engine: 0.95, effects: 0.22, voice: 0, music: 0 });
  const times: number[] = [];
  function step(t: number) {
    clock = t;
    const event = pull.step(t, 1 / 60);
    const then = performance.now();
    mixer.update(1 / 60, pull.frame);
    times.push(performance.now() - then);
    if (event) mixer.event(event);
    mixer.drainCues();
  }
  const updates: Promise<void>[] = [];
  for (let i = 1; i < engineSeconds * 60; i++) {
    const t = i / 60;
    if (realClock) updates.push(ctx.suspend(t).then(() => { step(t); return ctx.resume(); }));
    else step(t);
  }
  const [buffer] = await Promise.all([ctx.startRendering(), ...updates]);
  times.sort((a, b) => a - b);
  return {
    buffer,
    time: {
      mean: times.reduce((sum, time) => sum + time, 0) / times.length,
      p99: times[Math.floor(times.length * 0.99)],
      max: times.at(-1),
    },
  };
}

async function verifySwitch(sampled: boolean) {
  const ctx = new OfflineAudioContext(2, 2 * sampleRate, sampleRate);
  if (sampled) Object.defineProperty(ctx, 'audioWorklet', { value: undefined });
  let clock = 0;
  const mixer = new RallyAudio(ctx, new AudioLibrary(), () => clock);
  await mixer.prepare('glen');
  const pull = enginePull('vesper');
  for (let i = 1; i < 120; i++) {
    clock = i / 60;
    if (i === 60) {
      mixer.setCar('trophee');
      mixer.setCar('dorata');
      await mixer.prepare('glen');
    }
    pull.step(0.94, 1 / 60);
    mixer.update(1 / 60, pull.frame);
  }
  const rendered = await ctx.startRendering();
  const signal = rendered.getChannelData(0);
  function rms(start: number) {
    let sum = 0;
    const begin = Math.round(start * sampleRate);
    const length = Math.round(0.26 * sampleRate);
    for (let i = begin; i < begin + length; i++) sum += signal[i] ** 2;
    return Math.sqrt(sum / length);
  }
  const a = rms(0.66);
  const b = rms(1.66);
  function order(start: number, hz: number) {
    let real = 0, imaginary = 0;
    const begin = Math.round(start * sampleRate);
    const length = Math.round(0.26 * sampleRate);
    for (let i = 0; i < length; i++) {
      const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / length);
      const phase = 2 * Math.PI * hz * i / sampleRate;
      real += signal[begin + i] * window * Math.cos(phase);
      imaginary += signal[begin + i] * window * Math.sin(phase);
    }
    return Math.hypot(real, imaginary) * 4 / length;
  }
  const crank = pull.frame.car.rpm / 60;
  const vesperBefore = order(0.66, crank * 2);
  const vesperAfter = order(1.66, crank * 2);
  const dorataBefore = order(0.66, crank * 5);
  const dorataAfter = order(1.66, crank * 5);
  const shift = { vesperBefore, vesperAfter, dorataBefore, dorataAfter };
  if (a < 0.016 || b < 0.016 || vesperBefore < 0.005 || dorataAfter < 0.005 ||
      dorataAfter * vesperBefore <= 3 * dorataBefore * vesperAfter) {
    throw new Error(`Car switch did not change the firing orders: ${JSON.stringify(shift)}`);
  }
  return shift;
}

async function verifyEngines(exportDemo: boolean) {
  const native: Record<string, object> = {};
  const fallback: Record<string, object> = {};
  for (const sampled of [false, true]) {
    for (const car of CARS) {
      const requestStart = fallbackRequests.length;
      const test = await renderEngine(car, sampled);
      const requested = fallbackRequests.slice(requestStart);
      if (sampled ? String(requested) !== car : requested.length) {
        throw new Error(`Wrong fallback bank for ${car}: ${requested}`);
      }
      const result = { ...stats(test.buffer), ...test.time };
      if (sampled) fallback[car] = result;
      else native[car] = result;
      if (exportDemo) await upload(`engine-${car}-${sampled ? 'sampled' : 'live'}`, test.buffer);
    }
  }
  const nativeSwitch = await verifySwitch(false);
  const fallbackSwitch = await verifySwitch(true);
  return { native, fallback, nativeSwitch, fallbackSwitch, secondsPerPerspective: pullSeconds };
}

/** The co-driver where it is loudest: outside the car, in the rain, beside a cheering crowd. For a speech recogniser. */
async function voices() {
  const cases = [['tarn', 'chase', 'col', 1, 0.6], ['trophee', 'chase', 'terra', 0, 1], ['dorata', 'chase', 'jarvi', 0, 1.5], ['dorata', 'cockpit', 'fjell', 0, 0.4], ['tarn', 'bumper', 'glen', 0.3, 1]] as const;
  for (const [car, mode, place, rain, crowd] of cases) {
    Object.assign(drive, { place, rain, crowd, crowdDistance: crowd > 0.9 ? 4 : 18 }); drive.camera.mode = mode;
    await upload(`voice-${car}-${mode}`, (await renderDrive(60, false, false, car)).buffer);
  }
  return {};
}

/** Real calls of real stages through the mixer; and whether the recordings lie where the index says in this browser. */
async function stageCalls() {
  const scripts = await (await fetch('/calls')).json() as (Script & { car: CarId })[];
  const heard: Record<string, object> = {};
  for (const script of scripts) {
    Object.assign(drive, { place: script.place, crowd: 0.4, crowdDistance: 25 });
    const { buffer } = await renderDrive(34, false, false, script.car, script);
    heard[script.id] = stats(buffer);
    await upload(`calls-${script.id}`, buffer);
  }
  return { heard, recordings: await verifyBanks(scripts.map(script => script.id)) };
}

async function verifyBanks(stages: string[]) {
  const sheet = await (await fetch('/assets/audio/voices/rory/codriver.json')).json() as Record<string, Record<string, [number, number]>>;
  const report: Record<string, object> = {};
  for (const stage of stages) {
    const { voice } = new AudioLibrary();
    await voice.prepare(new OfflineAudioContext(2, 1, sampleRate), stage);
    const own = Object.keys(sheet).find(name => name === `voice-${stage}`) ?? 'voice-random';
    for (const bank of [own, VOICE_COMMON]) {
      let gap = 0, quietest = 1, start = 0, rate = 0;
      for (const [key, [at, seconds]] of Object.entries(sheet[bank])) {
        const sound = voice.get({ bank, key, at, seconds })!;
        const data = sound.buffer.getChannelData(0);
        rate = sound.buffer.sampleRate;
        start = sound.from - at;
        const power = (a: number, b: number) => { let sum = 0; for (let i = Math.round(a * rate); i < Math.round(b * rate); i++) sum += data[i] ** 2; return Math.sqrt(sum / ((b - a) * rate)); };
        gap = Math.max(gap, power(sound.from - 0.03, sound.from - 0.005), power(sound.from + seconds + 0.005, sound.from + seconds + 0.03));
        if (!/^(switch|line)/.test(key)) quietest = Math.min(quietest, power(sound.from, sound.from + seconds));
      }
      if (gap > 0.012 || quietest < 0.05) throw new Error(`${bank}: recordings are not where the index says: ${gap} ${quietest}`);
      report[bank] = { gap, quietest, start, rate };
    }
  }
  return report;
}

/** ?audition=car,car  every car's engine as the mixer lets it out; &short for the few seconds that go into one file with the others, &sampled without a worklet */
async function auditions(cars: CarId[], short: boolean, sampled: boolean) {
  const heard: Record<string, object> = {};
  for (const id of cars) {
    const act = audition(id, short ? SHORT : FULL), lead = short ? 0 : 0.9;
    const ctx = new OfflineAudioContext(2, Math.round((act.seconds + lead + 0.4) * sampleRate), sampleRate);
    if (sampled) Object.defineProperty(ctx, 'audioWorklet', { value: undefined });
    const mixer = new RallyAudio(ctx, new AudioLibrary(), () => ctx.currentTime);
    mixer.setCar(id);
    await mixer.prepare('glen');
    mixer.setVolumes({ master: 0.85, engine: 0.84, effects: short ? 0 : 0.35, voice: 0, music: 0 });
    // in front of it all the starter, as when a stage begins: silence, and the engine catches
    act.frame.camera.mode = 'menu'; mixer.update(1 / 60, act.frame);
    const updates: Promise<void>[] = []; let flames = 0;
    for (let i = 1; i / 60 < act.seconds + lead; i++) {
      const t = i / 60;
      updates.push(ctx.suspend(t).then(() => {
        const events = act.step(Math.max(0, t - lead));
        mixer.update(1 / 60, act.frame); for (const event of events) mixer.event(event);
        mixer.drainCues(); if (mixer.bang() > 0.25) flames++; return ctx.resume();
      }));
    }
    const [buffer] = await Promise.all([ctx.startRendering(), ...updates]);
    heard[id] = { ...stats(buffer), flames };
    await upload(`audition-${id}${short ? '-short' : ''}${sampled ? '-sampled' : ''}`, buffer);
  }
  return { heard };
}

/** ?garage=car,car  the engines of the cars on show, revved on the spot; afterwards there has to be silence */
async function garages(cars: CarId[], sampled: boolean) {
  const heard: Record<string, object> = {};
  for (const id of cars) {
    const act = garage(id), ctx = new OfflineAudioContext(2, Math.round((act.seconds + 0.2) * sampleRate), sampleRate);
    if (sampled) Object.defineProperty(ctx, 'audioWorklet', { value: undefined });
    const mixer = new RallyAudio(ctx, new AudioLibrary(), () => ctx.currentTime);
    mixer.setCar(id); await mixer.prepare('glen'); mixer.setVolumes({ master: 0.85, engine: 0.84, effects: 0.35, voice: 0, music: 0 });
    const { frame } = audition(id, SHORT), updates: Promise<void>[] = []; frame.paused = true; const blade = new Popup();
    for (let i = 1; i / 60 < act.seconds; i++) updates.push(ctx.suspend(i / 60).then(() => {
      if (act.step(i / 60)) mixer.crank();
      if (CAR_SPEC[id].pops) blade.update(1 / 60, act.car.pos, 0, act.car.throttle > 0.04 || act.car.rpm > CAR_SPEC[id].limit * 0.5);
      mixer.rev(act.engine.loud ? id : null, act.car, act.engine.loud, blade.way); mixer.update(1 / 60, frame); mixer.drainCues(); return ctx.resume();
    }));
    const [buffer] = await Promise.all([ctx.startRendering(), ...updates]), signal = buffer.getChannelData(0);
    const loudest = (a: number, b: number) => { let top = 0; for (let i = Math.round(a * sampleRate); i < b * sampleRate; i++) top = Math.max(top, Math.abs(signal[i])); return top; };
    const before = loudest(0, 0.29), after = loudest(14.4, 15); heard[id] = { ...stats(buffer), before, after };
    if (before > 1e-4 || after > 2e-3) throw new Error(`${id} is heard in the garage while it is off: ${before} ${after}`);
    await upload(`garage-${id}${sampled ? '-sampled' : ''}`, buffer);
  }
  return { heard };
}

/** ?drive=car,car  a minute on a stage: from behind, from 30 to 42 seconds from the driver's seat; a touch of the horn on the line and a long one near the end */
async function drives(cars: CarId[], sampled: boolean) {
  const heard: Record<string, object> = {};
  for (const id of cars) {
    const { place, states, events } = await (await fetch(`/drive/${id}`)).json() as Awaited<ReturnType<typeof minute>>, data = Float32Array.from(states), frames = data.length / CAR_FLOATS;
    const ctx = new OfflineAudioContext(2, frames / 60 * sampleRate, sampleRate); if (sampled) Object.defineProperty(ctx, 'audioWorklet', { value: undefined });
    const mixer = new RallyAudio(ctx, new AudioLibrary(), () => ctx.currentTime); mixer.setCar(id); await mixer.prepare(place);
    const { frame } = audition(id, SHORT), { car, camera } = frame, updates: Promise<void>[] = []; Object.assign(frame, { place, wind: 0.25, forest: 0.4 }); camera.mode = 'menu'; mixer.update(1 / 60, frame);
    let next = 0; const blade = new Popup();
    for (let i = 1; i < frames; i++) updates.push(ctx.suspend(i / 60).then(() => {
      const t = i / 60; unpackCar(data, i * CAR_FLOATS, car); camera.mode = t > 30 && t < 42 ? 'cockpit' : 'chase';
      const [x, y, z, w] = car.quat, f = camera.forward; f[0] = -2 * (x * z + w * y); f[1] = -2 * (y * z - w * x); f[2] = -(1 - 2 * (x * x + y * y));
      for (let k = 0; k < 3; k++) { camera.pos[k] = car.pos[k] - (camera.mode === 'cockpit' ? 0 : f[k] * 5.2) + (k === 1 ? 1.3 : 0); camera.vel[k] = car.vel[k]; }
      frame.horn = t > 1.2 && t < 1.35 || t > 53 && t < 55.5; if (CAR_SPEC[id].pops) { blade.update(1 / 60, car.pos, car.speed); frame.servo = blade.way; }
      mixer.update(1 / 60, frame); for (; next < events.length && events[next][0] <= i; next++) mixer.event(events[next][1]); mixer.drainCues(); return ctx.resume();
    }));
    const [buffer] = await Promise.all([ctx.startRendering(), ...updates]); heard[id] = stats(buffer); await upload(`drive-${id}${sampled ? '-sampled' : ''}`, buffer);
  }
  return { heard };
}

async function verify() {
  const query = new URLSearchParams(location.search);
  if (query.has('audition')) return auditions((query.get('audition') || CARS.join()).split(',') as CarId[], query.has('short'), query.has('sampled'));
  if (query.has('garage')) return garages((query.get('garage') || CARS.join()).split(',') as CarId[], query.has('sampled'));
  if (query.has('drive')) return drives((query.get('drive') || CARS.join()).split(',') as CarId[], query.has('sampled'));
  if (query.has('calls')) return stageCalls();
  if (query.has('voices')) return voices();
  if (query.has('engines')) return verifyEngines(query.has('export'));
  const full = query.has('demo');
  const seconds = full ? 60 : 6;
  const native = await renderDrive(seconds);
  if (fallbackCount() !== 0) throw new Error('Native render unexpectedly fell back to the sampled engine');
  const nativeStats = stats(native.buffer);
  if (full) await upload('demo', native.buffer);
  const sampled = await renderDrive(6, true);
  if (fallbackCount() !== 1) throw new Error('Fallback engine was not requested');
  const sampledStats = stats(sampled.buffer);
  if (full) {
    const instrument = await renderDrive(60, false, true);
    await upload('world', instrument.buffer);
  }
  return { native: nativeStats, fallback: sampledStats, meanUpdateMs: native.meanUpdateMs, maxUpdateMs: native.maxUpdateMs };
}

void verify().then(
  data => output({ ok: true, ...data }),
  error => output({ ok: false, error: String(error), stack: error?.stack }),
);

function output(result: object) {
  status.textContent = JSON.stringify(result);
  return fetch('/result', { method: 'POST', body: JSON.stringify(result) });
}
