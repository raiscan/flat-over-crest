import { expect, test } from 'bun:test';
import { createEngine } from '../../src/audio/engine';
import { engineBanks } from '../../tools/books';

test('the recordings set aside by the build are the ones the home server can offer', () => {
  const found = Array.from(new Bun.Glob('audio/engine-*.mp3').scanSync('assets'), f => f.replaceAll('\\', '/'));
  expect([...engineBanks].sort()).toEqual(found.sort());
});

test('when a hosted worklet cannot start, the other sounds can still get ready', async () => {
  const prints = globalThis.__PRINTS__;
  try {
    globalThis.__PRINTS__ = {};
    let calls = 0;
    const engine = await createEngine({} as BaseAudioContext, {} as AudioNode, {} as AudioNode, async () => { calls++; throw Error('no recordings'); });
    engine.setCar('vesper', 0); await engine.ready();
    expect(calls).toBe(0);
  } finally { globalThis.__PRINTS__ = prints; }
});
