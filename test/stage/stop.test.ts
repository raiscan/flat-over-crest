import { expect, test } from 'bun:test';
import { STAGES, generateStage } from '../../src/stage/index.ts';

test('a stage nobody wants any more stops at once and does not hang', async () => {
  const g = globalThis as any, before = g.Worker; let ended = 0; g.__WORKERS__ = { stage: '//' };
  g.Worker = class { onmessage: ((e: unknown) => void) | null = null; postMessage(j: { id: number; type: string }) { if (j.type === 'land') setTimeout(() => this.onmessage?.({ data: { id: j.id, result: null } }), 0); } terminate() { ended++; } };
  try {
    for (const when of ['route', 'before', 'alone']) {
      const stop = new AbortController(); if (when === 'before') stop.abort(); ended = 0; if (when === 'alone') delete g.__WORKERS__;
      const made = generateStage(STAGES[0], (_, label) => { if (when !== 'before' && label === 'Finding a good road') stop.abort(); }, stop.signal).then(() => 'made', e => (e as Error).message);
      expect(await made).toBe('stopped'); expect(ended > 0).toBe(when !== 'alone');
    }
  } finally { g.Worker = before; delete g.__WORKERS__; }
}, 20000);
