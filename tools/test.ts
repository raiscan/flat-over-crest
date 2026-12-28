/**
 * The tests, every file in a process of its own, several at once, and the types beside them.
 *   bun run test [files or folders …] [--jobs 4]
 * `bun test` puts all files into one process. What one of them leaves behind then lies in the way of the next, and every road that was ever built stays in memory.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, relative } from 'node:path';
import { ROOT } from './bundle.ts';

/** starts up to six builders of its own, so it comes when the others are through */
const LARGE = 'test/stage/stage.test.ts';
const args = process.argv.slice(2), at = args.indexOf('--jobs'), jobs = at < 0 ? Math.max(1, Math.min(6, availableParallelism() >> 2)) : Number(args[at + 1]), named = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
const walk = (path: string): string[] => statSync(path).isDirectory() ? readdirSync(path).sort().flatMap(f => walk(join(path, f))) : path.endsWith('.test.ts') ? [relative(ROOT, path).replaceAll('\\', '/')] : [];
const files = [...new Set((named.length ? named : ['test']).flatMap(f => walk(join(ROOT, f))))], t0 = performance.now(), red: string[] = []; if (!files.length) { console.log('no tests there'); process.exit(1); }
/** how long each of them took the last time: the slowest and the new ones go first, so that nobody waits for a single one at the end */
const NOTES = join(ROOT, 'cache/tests.json'), took = ((): Record<string, number> => { try { return JSON.parse(readFileSync(NOTES, 'utf8')); } catch { return {}; } })();

async function run(name: string, ...command: string[]): Promise<void> {
  const t = performance.now(), p = Bun.spawn([process.execPath, ...command], { cwd: ROOT, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' }), [a, b, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]), said = a + b;
  const seconds = (performance.now() - t) / 1000; took[name] = +seconds.toFixed(1);
  const count = (what: string) => Number(new RegExp(`^ *(\\d+) ${what}$`, 'm').exec(said)?.[1] ?? 0), tests = count('pass') + count('fail'), left = count('skip') + count('todo'), wrong = code || name !== 'types' && !tests && !left; // a file that tests nothing is not in order either
  console.log(`${wrong ? 'RED  ' : 'ok   '}${name.padEnd(36)} ${tests ? `${tests} tests${left ? `, ${left} left out` : ''}, ` : name === 'types' ? '' : 'no tests, '}${seconds.toFixed(1)} s, ${((p.resourceUsage()?.maxRSS ?? 0) / 2 ** 20).toFixed(0)} MB`);
  if (wrong) { red.push(name); console.log(said.split('\n').filter(l => l && !l.startsWith('(pass)')).slice(-60).map(l => '     ' + l.slice(0, 400)).join('\n')); }
}
/** Five seconds, the usual limit for one test, are too few when several files run at once and somebody else needs the computer as well */
const LIMIT = '20000';
const queue = files.filter(f => f !== LARGE).sort((a, b) => (took[b] ?? 1e9) - (took[a] ?? 1e9)), work = async () => { for (let f = queue.shift(); f; f = queue.shift()) await run(f, 'test', '--timeout', LIMIT, `./${f}`); };
await Promise.all([run('types', join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p', '.'), ...Array.from({ length: jobs }, work)]);
if (files.includes(LARGE)) await run(LARGE, 'test', '--timeout', LIMIT, `./${LARGE}`);
mkdirSync(join(ROOT, 'cache'), { recursive: true }); writeFileSync(NOTES, JSON.stringify(took));
console.log(`${files.length} file${files.length > 1 ? 's' : ''} in ${((performance.now() - t0) / 1000).toFixed(0)} s: ${red.length ? `red: ${red.join(', ')}` : 'all green'}`); process.exit(red.length ? 1 : 0);
