import { describe, expect, test } from 'bun:test';
import { CARS, PLACES } from '../../src/contracts';
import { engineVoices, makeEngineModel } from '../../src/audio/engine-model';
import { fallbackBank } from '../../src/audio/engine';
import { HORNS, overtones } from '../../src/audio/horn';
import { roadBeds } from '../../src/audio/library';
import type { Slice } from '../../src/audio/library';
import { planVoice, stageBank, VOICE_COMMON, VOICE_RANDOM, type VoiceSheet } from '../../src/audio/voice';
import { STAGES } from '../../src/stage';
import { VOICE_CLIPS } from '../../src/stage/voice';
import { callsOf } from '../../tools/calls';
import { calls } from './demo';

const voice = await Bun.file('assets/audio/codriver.json').json() as VoiceSheet;
const effects = await Bun.file('assets/audio/effects.json').json() as Record<string, Slice>;

describe('audio assets', () => {
  test('every clip and every remark of the co-driver is in the bank that is always there', () => {
    const clips = [
      ...VOICE_CLIPS, 'five', 'four', 'three', 'two', 'one', 'go', 'goodluck', 'splitup', 'splitdown',
      'newrecord', 'offroad', 'wrongway', 'reset', 'lastcorner', ...PLACES.map(place => 'welcome_' + place),
      ...[1, 2, 3, 4, 5, 6].flatMap(n => ['praise' + n, 'crash' + n]), 'switchon', 'switchoff', 'line',
    ];
    for (const clip of clips) expect(voice[VOICE_COMMON][clip], clip).toBeDefined();
    for (const [, ids] of calls) expect(said(ids, [VOICE_COMMON])).toBe(ids.join('+'));
  });

  test('interface and driving effects have valid indexed sound files', async () => {
    const keys = ['move', 'select', 'back', 'count', 'go', 'split', 'medal', 'finish', 'penalty',
      'record', 'shutter', 'stone', 'land', 'splash', 'backfire', 'flutter', 'shift', 'tree',
      'barrier', 'rock', 'bush', 'post', 'bale', 'scrape', 'ratchet', 'starter'];
    for (const key of keys) expect(effects[key], key).toBeDefined();

    const names = new Set<string>([...roadBeds, ...PLACES, 'menu', 'results', 'rain', 'crowd', 'trophee-release', ...CARS.map(fallbackBank)]);
    const spoken = Object.entries(voice).flatMap(([bank, slices]) => Object.values(slices).map(([at, seconds]): Slice => [bank, at, seconds]));
    for (const [bank, start, duration] of [...Object.values(effects), ...spoken]) {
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
    expect(bytes).toBeLessThanOrEqual(3_900_000 + 4_000_000);
  });
});

/** what a list of pieces says */
function said(clips: readonly string[], banks: string[]): string {
  return planVoice(clips, voice, banks).map(piece => piece.key).join('+');
}

describe('co-driver', () => {
  test('every call the ten stages can make is one recording', async () => {
    const stages = await callsOf(STAGES.map(spec => [spec.id]));
    expect(stages.map(stage => stage.id)).toEqual(STAGES.map(spec => spec.id));
    for (const { id, any } of stages) {
      const bank = stageBank(voice, id);
      expect(bank).toBe(`voice-${id}`);
      expect(any.length).toBeGreaterThan(15);
      for (const key of any) expect(planVoice(key.split('+'), voice, [bank, VOICE_COMMON]).map(piece => piece.key), id).toEqual([key]);
    }
  }, 60_000);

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
  }, 60_000);

  test('an unknown clip is left out, and no banks mean no pieces', () => {
    expect(said(['left4', 'nonsense', '50'], [VOICE_COMMON])).toBe('left4+50');
    expect(planVoice(['left4', '50'], voice, [])).toEqual([]);
    expect(planVoice([], voice, [VOICE_COMMON])).toEqual([]);
  });
});

describe('horns', () => {
  test('every car has its own horn, and none is louder than the others', () => {
    const chords = new Set(CARS.map(car => HORNS[car].chord.join()));
    expect(chords.size).toBe(CARS.length);
    for (const car of CARS) {
      const spec = HORNS[car];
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

  test('Dorata ignores boost and no two cars produce the same exhaust waveform', () => {
    const rate = 48000;
    const out = new Float32Array(rate / 2);
    const inner = new Float32Array(out.length);
    const same = new Float32Array(out.length);
    const sameInner = new Float32Array(out.length);
    const fingerprints = new Set<number>();
    for (const car of CARS) {
      makeEngineModel(rate, engineVoices[car]).render(out, inner, 5100, 0.91, 0.75, 220, false, 1);
      expect(out.every(Number.isFinite)).toBe(true);
      expect(rms(out)).toBeGreaterThan(0.06);
      fingerprints.add(Math.round(rms(out) * 1e4));
    }
    expect(fingerprints.size).toBe(CARS.length);
    makeEngineModel(rate, engineVoices.dorata).render(out, inner, 5100, 0.91, 0.75, 220, false, 1);
    makeEngineModel(rate, engineVoices.dorata).render(same, sameInner, 5100, 0.91, 0, 220, false, 1);
    expect(same).toEqual(out);
    expect(sameInner).toEqual(inner);
  });

});
