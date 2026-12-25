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
