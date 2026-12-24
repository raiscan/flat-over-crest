/** The small pictures in the list of places, assets/ui/places/<place>.webp, made from the photographs of their first roads: bun tools/thumbs.ts [place ...]        needs ImageMagick */
import { existsSync, mkdirSync } from 'node:fs';
import { PLACES } from '../src/contracts.ts';

const ui = new URL('../assets/ui/', import.meta.url).pathname, asked = process.argv.slice(2); mkdirSync(ui + 'places', { recursive: true });
for (const p of asked.length ? asked : PLACES) {
  const from = `${ui}stages/${p}-1.webp`, to = `${ui}places/${p}.webp`; if (!existsSync(from)) { console.log(`${p}: no photograph yet`); continue; }
  const r = Bun.spawnSync(['magick', from, '-resize', '264x190^', '-gravity', 'center', '-extent', '264x190', '-modulate', '108', '-quality', '78', to]); console.log(r.exitCode ? r.stderr.toString() : `${to} ${Bun.file(to).size} bytes`);
}
