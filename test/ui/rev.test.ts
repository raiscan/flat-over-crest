import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { Prompts, type Ctx } from '../../src/ui/core.ts';

const lifted: ((e: unknown) => void)[] = [];
beforeAll(() => { open(); put({ addEventListener: (n: string, f: (e: unknown) => void) => { if (n === 'pointerup') lifted.push(f); }, removeEventListener: (n: string, f: (e: unknown) => void) => { if (n === 'pointerup') lifted.splice(lifted.indexOf(f), 1); } }); }); afterAll(close);

test('"Rev it!" is held down: it shows R or the right trigger, and ends when that finger is lifted, wherever it is by then', () => {
  const ctx = { device: 'keyboard', signs: 'letters', press: () => { throw new Error('a hold is no press'); } } as unknown as Ctx, did: boolean[] = [], row = new Prompts(ctx);
  const show = () => { row.set([{ nav: 'ok', label: 'Rev it!', hold: { key: 'R', button: 'go', press: on => did.push(on) } }]); return (row.el as unknown as El).querySelector('.hold')!; };
  let button = show(); expect(button.textContent).toBe('RRev it!'); button.click(); expect(did).toEqual([]);
  button.fire('pointerdown', { pointerId: 4 }); expect(did).toEqual([true]);
  ctx.device = 'gamepad'; row.draw(); button = (row.el as unknown as El).querySelector('.hold')!; expect(button.textContent).toBe('RTRev it!');
  for (const f of [...lifted]) f({ pointerId: 9 }); expect(did).toEqual([true]); for (const f of [...lifted]) f({ pointerId: 4 }); expect(did).toEqual([true, false]); expect(lifted.length).toBe(0);
});
