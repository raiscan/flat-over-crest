import { TWIN } from '../../src/shared/dressed';
import { describe, expect, test } from 'bun:test';
import { impactSample } from '../../src/audio/mixer';
import { Hit, ALL_CARS, CAR_SPEC, GARAGE, FIRST, PLACES } from '../../src/contracts';
import { factsOf } from '../../src/shared/places';
import { CO_DRIVER, coDrivers } from '../../src/shared/codrivers';
import { engineVoices, makeEngineModel, makeModel } from '../../src/audio/engine-model';
import { HORNS, overtones } from '../../src/audio/horn';
import { roadBeds } from '../../src/audio/library';
import type { Slice } from '../../src/audio/library';
import { planVoice, stageBank, VOICE_COMMON, VOICE_RANDOM, type VoiceSheet } from '../../src/audio/voice';
import { STAGES } from '../../src/stage';
import { VOICE_CLIPS } from '../../src/stage/voice';
import { callsOf } from '../../tools/calls';
import { calls } from './demo';

const voices = await Promise.all(coDrivers().map(async who => ({ who, folder: `assets/audio/voices/${who}`, sheet: await Bun.file(`assets/audio/voices/${who}/codriver.json`).json() as VoiceSheet })));
const voice = voices[0].sheet;
/** Roads nobody has been recorded for yet, none at present: until then their calls are put together from the general ones (stageBank), and nobody says welcome. art/audio/codriver/README.md tells how they get their own; then they leave this list */
const WAITING: readonly string[] = [];
const effects = await Bun.file('assets/audio/effects.json').json() as Record<string, Slice>;

describe('audio assets', () => {
  test('every sort of impact has a sound in the bank', () => {
    for (const [name, kind] of Object.entries(Hit)) expect(effects[impactSample[kind]], name).toBeDefined();
  });
  test('every clip and every remark of the co-driver is in the bank that is always there', () => {
    const clips = [
      ...VOICE_CLIPS, 'five', 'four', 'three', 'two', 'one', 'go', 'goodluck', 'splitup', 'splitdown',
      'newrecord', 'offroad', 'wrongway', 'reset', 'lastcorner', ...FIRST.map(place => 'welcome_' + place),
      ...[1, 2, 3, 4, 5, 6].flatMap(n => ['praise' + n, 'crash' + n]), 'air1', 'air2', 'switchon', 'switchoff', 'line',
    ];
    for (const { who, sheet } of voices) for (const clip of clips) expect(sheet[VOICE_COMMON][clip], `${who}: ${clip}`).toBeDefined();
    for (const [, ids] of calls) expect(said(ids, [VOICE_COMMON])).toBe(ids.join('+'));
  });

  test('interface and driving effects have valid indexed sound files', async () => {
    const keys = ['move', 'select', 'back', 'count', 'go', 'split', 'medal', 'finish', 'penalty',
      'record', 'shutter', 'stone', 'land', 'splash', 'shift', 'tree',
      'barrier', 'rock', 'bush', 'post', 'bale', 'scrape', 'ratchet', 'starter'];
    for (const key of keys) expect(effects[key], key).toBeDefined();

    const names = new Set<string>([...roadBeds, ...PLACES.map(place => factsOf(place)?.bed ?? place), 'menu', 'results', 'rain', 'crowd']);
    for (const [bank, start, duration] of Object.values(effects)) {
      expect(start).toBeGreaterThanOrEqual(0);
      expect(duration).toBeGreaterThan(0.03);
      names.add(bank);
    }
    let bytes = 0;
    for (const name of names) {
      const file = Bun.file(`assets/audio/${name}.mp3`);
      expect(await file.exists(), name).toBe(true);
      bytes += file.size;
    }
    expect(bytes).toBeLessThanOrEqual(2_600_000);
  });

  test('every co-driver has the same recordings, says hello and is not heavier than the others', () => {
    const calls = (bank: string) => bank !== 'voice-words'; // the menu is read by one for all of them
    for (const { who, folder, sheet } of voices) {
      let bytes = 0;
      expect(Object.keys(sheet).filter(calls).sort(), who).toEqual([VOICE_COMMON, VOICE_RANDOM, ...STAGES.filter(stage => !WAITING.includes(stage.id)).map(stage => `voice-${stage.id}`)].sort());
      for (const [bank, slices] of Object.entries(sheet)) {
        expect(Object.keys(slices).sort(), `${who} ${bank}`).toEqual(Object.keys(voice[bank] ?? slices).sort());
        for (const [key, [start, duration]] of Object.entries(slices)) { expect(start, `${who} ${key}`).toBeGreaterThanOrEqual(0); expect(duration, `${who} ${key}`).toBeGreaterThan(0.03); }
        const file = Bun.file(`${folder}/${bank}.mp3`);
        expect(file.size, `${who} ${bank}`).toBeGreaterThan(20_000);
        if (bank === 'voice-words') expect(file.size).toBeLessThanOrEqual(5_200_000); else bytes += file.size; // the finished game has three quarters of both
      }
      expect(bytes, who).toBeLessThanOrEqual(7_200_000);
      expect(Bun.file(`${folder}/hello.mp3`).size, who).toBeGreaterThan(8_000);
      expect(Bun.file(`${folder}/hello.mp3`).size, who).toBeLessThan(90_000);
    }
  });

  test('whoever takes longer to say a corner begins sooner', () => {
    // the first voice the game had took so long for a whole call; the time from the note to the corner was made for it
    const usual = 1.51;
    for (const { who, sheet } of voices) {
      const whole = Object.entries(sheet).filter(([bank]) => /-[12]$/.test(bank)).flatMap(([, slices]) => Object.values(slices).map(([, seconds]) => seconds));
      const later = whole.reduce((sum, seconds) => sum + seconds, 0) / whole.length - usual + Math.max(0, sheet[VOICE_COMMON].switchon[1] - 0.032);
      expect(Math.abs(CO_DRIVER[who].early - later), `${who} needs ${later.toFixed(2)} s`).toBeLessThan(0.15);
    }
  });
});

/** what a list of pieces says */
function said(clips: readonly string[], banks: string[]): string {
  return planVoice(clips, voice, banks).map(piece => piece.key).join('+');
}

describe('co-driver', () => {
  // Whoever changes a road makes calls that nobody has said yet. Those are put together from pieces, as on a random road, until the co-drivers have said them: art/audio/codriver/README.md
  test('no call loses a word, and on a road with recordings of its own nearly all are said in one go, and so is the welcome to a place', async () => {
    let whole = 0, all = 0;
    const stages = await callsOf(STAGES.map(spec => [spec.id]));
    expect(stages.map(stage => stage.id)).toEqual(STAGES.map(spec => spec.id));
    for (const { id, place, any } of stages) {
      const bank = stageBank(voice, id);
      if (WAITING.includes(id)) { expect(bank).toBe(VOICE_RANDOM); for (const key of any) expect(said(key.split('+'), [VOICE_RANDOM, VOICE_COMMON]), id).toBe(key); continue; }
      expect(bank).toBe(`voice-${id}`);
      expect(any.length).toBeGreaterThanOrEqual(15);
      for (const key of any) { const pieces = planVoice(key.split('+'), voice, [bank, VOICE_COMMON]); expect(pieces.map(piece => piece.key).join('+'), id).toBe(key); all++; if (pieces.length === 1) whole++; }
      expect(planVoice(['welcome_' + place], voice, [bank, VOICE_COMMON]).map(piece => piece.key), id).toEqual(['welcome_' + place]);
    }
    console.log(`${all - whole} of ${all} calls come in pieces`); expect(whole / all).toBeGreaterThan(0.93);
  }, 180_000);

  test('random stages lose no word, and mostly hear whole notes', async () => {
    const stages = await callsOf([0.1, 0.4, 0.6, 0.9].map((road, i) => [`never seen ${i}`, '--road', String(road)]));
    let pieces = 0;
    let count = 0;
    for (const { id, any } of stages) {
      expect(stageBank(voice, id)).toBe(VOICE_RANDOM);
      for (const key of any) {
        const clips = key.split('+');
        expect(said(clips, [VOICE_RANDOM, VOICE_COMMON])).toBe(key);
        expect(said(clips, [VOICE_COMMON])).toBe(key); // when the bank is late
        pieces += planVoice(clips, voice, [VOICE_RANDOM, VOICE_COMMON]).length;
        count++;
      }
    }
    expect(pieces / count).toBeLessThan(2.4);
  }, 180_000);

  test('an unknown clip is left out, and no banks mean no pieces', () => {
    expect(said(['left4', 'nonsense', '50'], [VOICE_COMMON])).toBe('left4+50');
    expect(planVoice(['left4', '50'], voice, [])).toEqual([]);
    expect(planVoice([], voice, [VOICE_COMMON])).toEqual([]);
  });
});

describe('horns', () => {
  test('every car has its own horn, and none is louder than the others', () => {
    const sounds = new Set(ALL_CARS.map(car => HORNS[car].chord.join() || HORNS[car].tune.join() || HORNS[car].kettle?.join())); // two of them whistle, each at its own pitch
    expect(sounds.size).toBe(ALL_CARS.length);
    for (const car of ALL_CARS) {
      const spec = HORNS[car];
      if (!spec.chord.length) continue; // the tractor bellows, the ice-cream van plays a tune: how loud those are was measured by itself
      let power = 0;
      for (const hz of spec.chord) {
        const strength = overtones(spec, hz);
        const sum = strength.reduce((a, x) => a + x * x, 0);
        expect(sum).toBeCloseTo(1, 4);
        expect((strength.length - 1) * hz).toBeLessThan(12000);
        power += sum * spec.level ** 2;
      }
      expect(Math.sqrt(power)).toBeGreaterThan(0.14);
      expect(Math.sqrt(power)).toBeLessThan(0.19);
    }
  });
});

function rms(samples: Float32Array): number {
  let energy = 0;
  for (const x of samples) energy += x * x;
  return Math.sqrt(energy / samples.length);
}

describe('engine pressure model', () => {
  test('generates finite, repeatable exhaust and mechanical channels across the rev range', () => {
    const rate = 48000;
    for (const rpm of [920, 2800, 4800, 7400, 8200]) {
      const exhaust = new Float32Array(rate / 3);
      const body = new Float32Array(exhaust.length);
      const same = new Float32Array(exhaust.length);
      const sameBody = new Float32Array(exhaust.length);
      makeEngineModel(rate, engineVoices.vesper).render(exhaust, body, rpm, 0.84, 0.74, 240, false, 1);
      makeEngineModel(rate, engineVoices.vesper).render(same, sameBody, rpm, 0.84, 0.74, 240, false, 1);
      expect(exhaust).toEqual(same);
      expect(body).toEqual(sameBody);
      expect(rms(exhaust)).toBeGreaterThan(0.052);
      expect(rms(body)).toBeGreaterThan(0.035);
      expect(exhaust.every(value => Number.isFinite(value) && Math.abs(value) < 1)).toBe(true);
    }
  });

  test('throttle and limiter change exhaust pressure', () => {
    const rate = 48000;
    const exhaust = new Float32Array(rate);
    const body = new Float32Array(rate);
    const model = makeEngineModel(rate, engineVoices.vesper);
    model.render(exhaust, body, 7800, 1, 0.94, 610, false, 1);
    const fullLoad = rms(exhaust);
    model.render(exhaust, body, 7800, 1, 0.94, 610, true, 1);
    expect(rms(exhaust)).toBeLessThan(fullLoad * 0.83);
    model.render(exhaust, body, 7800, 0, 0, 610, false, 1);
    expect(rms(exhaust)).toBeLessThan(fullLoad * 0.56);
  });

  test('Dorata ignores boost and no two engines produce the same exhaust waveform', () => {
    const rate = 48000;
    const out = new Float32Array(rate / 2);
    const inner = new Float32Array(out.length);
    const same = new Float32Array(out.length);
    const sameInner = new Float32Array(out.length);
    const fingerprints = new Set<number>();
    for (const car of ALL_CARS) {
      makeModel(rate, engineVoices[car]).render(out, inner, 5100, 0.91, 0.75, 220, false, 1);
      expect(out.every(Number.isFinite)).toBe(true);
      if (car === 'secondwind' || car === 'soletrader') {
        expect(rms(out)).toBe(0);
        if (car === 'soletrader') expect(rms(inner)).toBe(0);
        continue;
      }
      expect(rms(out)).toBeGreaterThan(0.06);
      fingerprints.add(Math.round(rms(out) * 1e6));
    }
    expect(fingerprints.size).toBe(ALL_CARS.filter(id => id !== 'secondwind' && id !== 'soletrader' && (!(id in TWIN) || id === 'dafter')).length); // a truck in fancy dress has the engine of its brother in the garage, but for the Dafter: that one bangs
    makeEngineModel(rate, engineVoices.dorata).render(out, inner, 5100, 0.91, 0.75, 220, false, 1);
    makeEngineModel(rate, engineVoices.dorata).render(same, sameInner, 5100, 0.91, 0, 220, false, 1);
    expect(same).toEqual(out);
    expect(sameInner).toEqual(inner);
  });

});
