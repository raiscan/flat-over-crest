import { beforeAll, expect, test } from 'bun:test';
import type { PropPlacement, StageData } from '../../src/contracts.ts';
import { plough } from '../../src/gfx/desert/plough.ts';
import { generateStage, stageById } from '../../src/stage/index.ts';

// The walls of snow over The Pass used to begin as a straight block half a metre high, like concrete. What a car can hit is not asked here, only what one sees.
let stage: StageData, banks: { bank: PropPlacement; side: number; made: ReturnType<typeof plough> }[];
beforeAll(async () => { stage = await generateStage(stageById('pass-1')!); banks = stage.props.filter(p => p.type === 'snowbank').map(bank => ({ bank, side: Math.sign(bank.d), made: plough(bank.path!, bank.x, bank.y, bank.z) })); }, 60000);
/** how high above its own foot the snow stands, for every half metre along a bank */
const heights = ([{ uv }]: ReturnType<typeof plough>) => { const high: number[] = []; for (let i = 0; i + 1 < uv!.length && uv![i]! > 5; i += 24) { let top = 0; for (let k = 0; k < 24; k += 2) top = Math.max(top, uv![i + k + 1]!); high.push(top); } return high; };

test('the snow at the side of the road begins as a heap one could step over, and nowhere as a block', () => {
  for (const side of [-1, 1]) {
    const first = banks.filter(b => b.side === side).sort((a, b) => a.bank.s - b.bank.s)[0]!, high = heights(first.made).slice(0, 100);
    expect(high[0]!).toBeLessThan(0.12); expect(Math.max(...high.slice(0, 20))).toBeLessThan(0.35); expect(Math.max(...high)).toBeGreaterThan(0.45);
    for (let i = 1; i < high.length; i++) expect(Math.abs(high[i]! - high[i - 1]!)).toBeLessThan(0.2);
  }
});

test('a bank goes on where the one before it ends, looks up, and stays affordable', () => {
  let corners = 0;
  for (const { bank, side, made: [part] } of banks) {
    corners += part.index!.length; let up = 0; for (let k = 1; k < part.normal!.length; k += 3) up += part.normal![k]!; expect(up).toBeGreaterThan(0); for (const v of part.position) expect(Number.isFinite(v)).toBe(true);
    const next = banks.find(b => b.side === side && Math.abs(b.bank.s - bank.s - 120) < 0.01); if (!next) continue;
    const rows = 241, a = (i: number, k: number) => part.position[((rows - 1) * 12 + i) * 3 + k]! + [bank.x, bank.y, bank.z][k]!, b = (i: number, k: number) => next.made[0].position[i * 3 + k]! + [next.bank.x, next.bank.y, next.bank.z][k]!;
    for (let i = 0; i < 12; i++) expect(Math.hypot(a(i, 0) - b(i, 0), a(i, 1) - b(i, 1), a(i, 2) - b(i, 2))).toBeLessThan(0.02);
  }
  expect(corners / 3).toBeLessThan(260000);
});
