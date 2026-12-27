import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = join(import.meta.dir, '..');

export async function bundle(entry: string, options: { minify?: boolean; format?: 'esm' | 'iife'; sourcemap?: boolean } = {}): Promise<string> {
  const result = await Bun.build({
    entrypoints: [join(ROOT, entry)], target: 'browser', format: options.format ?? 'esm', minify: options.minify ?? false,
    sourcemap: options.sourcemap ? 'inline' : 'none', loader: { '.glsl': 'text', '.svg': 'text', '.css': 'text' },
  });
  if (!result.success) throw new Error(result.logs.map(String).join('\n'));
  return await result.outputs[0].text();
}

/** every src/<part>/worker.ts becomes an entry in __WORKERS__ */
export async function workerScript(minify = false): Promise<string> {
  const table: Record<string, string> = {};
  for (const part of readdirSync(join(ROOT, 'src')).sort()) { // in the same order on every computer, or equal sources give unequal files
    const file = `src/${part}/worker.ts`;
    if (existsSync(join(ROOT, file))) table[part] = await bundle(file, { minify, format: 'iife' });
  }
  return `globalThis.__WORKERS__=${JSON.stringify(table).replaceAll('</', '<\\/')};`;
}

/** The game and the optional opening must share the actual classes, file cache and paint programs.
 * Split once to learn what they have in common. Fold that part into the game, so even an offline
 * file: page needs just two ordinary scripts and can leave the second on the shelf. */
export async function gameScripts(entry: 'src/main.ts' | 'src/play.ts', minify = false) {
  const parts = await Bun.build({
    entrypoints: [join(ROOT, entry), join(ROOT, 'src/gfx/opening/live.ts')], target: 'browser', splitting: true,
    loader: { '.glsl': 'text', '.svg': 'text', '.css': 'text' },
    naming: { chunk: 'common.js', entry: '[name].js' },
  });
  if (!parts.success) throw Error(parts.logs.join('\n'));
  const source = async (name: string) => {
    const part = parts.outputs.find(p => p.path.endsWith('/' + name + '.js'));
    if (!part) throw Error('Missing game script ' + name);
    return part.text();
  };
  const common = await source('common'), names = new Bun.Transpiler({ loader: 'js' }).scan(common).exports;
  const script = async (main: boolean) => {
    const body = await source(main ? entry.slice(4,-3) : 'live');
    const second = await Bun.build({
      entrypoints: ['entry.js'], target: 'browser', format: 'iife', minify,
      plugins: [{ name: 'game', setup(b) {
        b.onResolve({ filter: /(?:entry|common)\.js$/ }, ({ path }) => ({ path: path.endsWith('entry.js') ? 'entry' : 'common', namespace: 'game' }));
        b.onLoad({ filter: /.*/, namespace: 'game' }, ({ path }) => ({ loader: 'js', contents: path === 'entry'
          ? (main ? 'import * as common from "./common.js"; globalThis.__BENCH__ = common;\n' : '') + body
          : main ? common : 'export const {' + names.join(',') + '} = globalThis.__BENCH__;' }));
      } }],
    });
    if (!second.success) throw Error(second.logs.join('\n'));
    return second.outputs[0].text();
  };
  return { app: await script(true), opening: await script(false) };
}
