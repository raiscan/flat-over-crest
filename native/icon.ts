/**
 * Makes the sign of the window (native/icon/icon.ico for Windows, icon.png for Linux) out of the two drawings beside it. Only after a drawing has changed:
 *   bun native/icon.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBlind } from '../tools/browser.ts';

const HERE = join(import.meta.dir, 'icon'), SIZES = [256, 64, 48, 40, 32, 24, 20, 16];
const browser = await launchBlind(), draw = async (size: number): Promise<Buffer> => {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${readFileSync(join(HERE, size < 48 ? 'small.svg' : 'large.svg'), 'utf8')}`);
  return page.screenshot({ omitBackground: true });
};
const drawn = await Promise.all(SIZES.map(draw)); await browser.close();

// an .ico is a list of what is in it, 16 bytes for each, and then the pictures as they are
const head = Buffer.alloc(6 + 16 * SIZES.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(SIZES.length, 4); let at = head.length;
SIZES.forEach((size, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = size & 255 /* 0 says 256 */; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(drawn[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += drawn[i].length; });
writeFileSync(join(HERE, 'icon.ico'), Buffer.concat([head, ...drawn])); writeFileSync(join(HERE, 'icon.png'), drawn[0]); console.log(`${SIZES.length} sizes, ${(at / 1e3).toFixed(0)} kB`);
