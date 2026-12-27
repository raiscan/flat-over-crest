import { expect, test } from 'bun:test';
import { gameScripts } from '../../tools/bundle.ts';

test('the game keeps its renderer and the optional script keeps the opening', async () => {
  for (const entry of ['src/main.ts', 'src/play.ts'] as const) {
    const {app, opening} = await gameScripts(entry, entry === 'src/play.ts');
    for (const s of ['opening:beam','audio/opening.mp3','Any key to skip','GAME OF THROTTLES']) {
      expect(app.includes(s)).toBe(false);
      expect(opening.includes(s)).toBe(true);
    }
    for (const s of ['atlas:window','sky:copy','car:paint']) {
      expect(app.includes(s)).toBe(true);
      expect(opening.includes(s)).toBe(false);
    }
  }
});
