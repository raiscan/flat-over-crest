/**
 * Everything that has to pass before a version goes to people, one after the other and unattended:  bun tools/gate.ts [--only build,shaders,lines,hurry,changes,carswap,web,offline] [--dry]
 * Writes shots/gate/summary.md (passed or failed, with the numbers) and what each step said beside it. A step that fails does not stop the others; only without a build there is nothing to try.
 * Where there is a queue for heavy work (agent-run), every step goes through it with what it needs; elsewhere it simply runs. Needs a graphics card and about 15 minutes. Ends with 1 when something failed.
 */
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './bundle.ts';
const args = process.argv.slice(2), dry = args.includes('--dry'), only = args.includes('--only') ? args[args.indexOf('--only') + 1]!.split(',') : null, dir = join(ROOT, 'shots/gate'), queue = Bun.which('agent-run'), windows = process.platform === 'win32'; /* there, `timeout` is another program */ mkdirSync(dir, { recursive: true });
type Row = Record<string, number>; interface Found { line: string; visit: number; r: Row; notes: string[] }
interface Step { id: string; what: string; run: string[]; cores: number; mem: string; vram?: string; est: string; minutes: number; /** what is wrong with it, although it ended well, and what is worth telling */ look?: (said: string, json: any) => { wrong: string[]; tell: string[] } }
const last = (said: string, what: RegExp) => said.split('\n').filter(l => what.test(l)).map(l => l.trim()), n = (x: number | undefined) => Number.isFinite(x) ? x!.toFixed(1) : '-';
/** the times before the loading was made faster, from docs/LOADING.md: line/visit -> title, car, scenery, drive */
const BEFORE = new Map<string, number[]>([...readFileSync(join(ROOT, 'docs/LOADING.md'), 'utf8').matchAll(/^\| (\d+) Mbit\/s, (\d+) ms \| (\d) \| \d \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|/gm)].map(m => [`${m[1]}/${m[2]} ${m[3]}`, m.slice(4, 8).map(Number)] as [string, number[]]));
const times = (found: Found[] | null, lines: number, compare: boolean) => {
  const wrong: string[] = [], tell: string[] = []; if ((found?.length ?? 0) < lines) wrong.push(`${found?.length ?? 0} of ${lines} visits were measured`);
  for (const f of found ?? []) {
    const old = compare ? BEFORE.get(`${f.line} ${f.visit}`) : undefined, now = ['title', 'car', 'scenery', 'drive'].map(k => f.r[k]); tell.push(`${f.line} visit ${f.visit}: ` + ['title', 'car', 'scenery', 'drive'].map((k, i) => `${k} ${n(now[i])}${old ? ` (was ${old[i]!.toFixed(1)})` : ''}`).join(', ') + `, ${n(f.r['MB all'])} MB fetched, ${f.r.card?.toFixed(0)} MB on the card`);
    wrong.push(...f.notes.filter(x => x.startsWith('error')).map(x => `${f.line} visit ${f.visit}: ${x}`)); if (!Number.isFinite(f.r.drive)) wrong.push(`${f.line} visit ${f.visit}: never came to the start line`);
    if (old) now.forEach((v, i) => { if (v! > old[i]! * 1.15 + 0.3) wrong.push(`${f.line} visit ${f.visit}: ${['title', 'car', 'scenery', 'drive'][i]} takes longer than before`); });
  } return { wrong, tell };
};
const three = { cores: 12, mem: '2700M', vram: '3600M' }, STEPS: Step[] = [
  { id: 'build', what: 'build for the web and for offline', run: ['bun', 'tools/build.ts'], cores: 2, mem: '1200M', est: '30s', minutes: 5, look: s => ({ wrong: [], tell: last(s, /^dist\/|^built/) }) },
  { id: 'shaders', what: 'every shader without a mistake', run: ['bun', 'tools/shaders.ts'], cores: 1, mem: '500M', est: '15s', minutes: 3, look: s => ({ wrong: [], tell: last(s, /programs/) }) },
  { id: 'lines', what: 'how long until one can drive: three lines, two visits', run: ['bun', 'tools/load.ts', '--json', 'shots/gate/lines.json'], ...three, est: '6m', minutes: 20, look: (_, j) => times(j, 6, true) },
  { id: 'hurry', what: 'another stage chosen while the first one loads', run: ['bun', 'tools/load.ts', '--hurry', '--visits', '1', '--lines', '100/20,10/60', '--json', 'shots/gate/hurry.json'], ...three, est: '2m', minutes: 10, look: (_, j) => times(j?.map((f: Found) => ({ ...f, r: { ...f.r, scenery: NaN } })), 2, false) },
  { id: 'changes', what: 'all five places and back, three changes of mind: graphics memory', run: ['bun', 'tools/changes.ts', '--out', 'shots/gate/changes', '--json', 'shots/gate/changes.json'], ...three, est: '4m', minutes: 12, look: s => ({ wrong: last(s, /^WRONG/), tell: last(s, /MB +on the card in all/) }) },
  { id: 'carswap', what: 'the light car beside the full one (shots/gate/carswap.jpg wants a look)', run: ['bun', 'tools/carswap.ts', '--out', 'shots/gate/carswap', '--json', 'shots/gate/carswap.json'], ...three, est: '2m', minutes: 8, look: (s, j) => ({ wrong: [...last(s, /^WRONG/), ...(j?.rows ?? []).filter((r: any) => r.stop > 250).map((r: any) => `${r.car}: the picture stops for ${r.stop} ms`)], tell: last(s, /differ by/) }) },
  ...(['web', 'offline'] as const).map((k): Step => ({ id: k, what: `the finished ${k} build, driven for six seconds`, run: ['bun', 'tools/publish-check.ts', k, '--shot', `shots/gate/${k}.png`], ...three, est: '1m', minutes: 5, look: s => ({ wrong: [], tell: last(s, /menu after|no errors/) }) })),
];
const rows: string[] = [], tail: string[] = []; let failed = 0, built = existsSync(join(ROOT, 'dist/web/index.html'));
const save = (over: boolean) => Bun.write(join(dir, 'summary.md'), `# ${over ? failed ? `${failed} of ${rows.length} failed` : 'All passed' : 'Still running'}\n\n${Bun.spawnSync(['git', 'log', '--oneline', '-1'], { cwd: ROOT }).stdout.toString().trim()}, ${new Date().toISOString().slice(0, 16)} UTC\n\n| | step | seconds |\n|---|---|---|\n${rows.join('\n')}\n${tail.join('\n')}\n`);
for (const s of STEPS) {
  if (only && !only.includes(s.id)) continue; const line = [...(queue ? ['agent-run', '--cores', String(s.cores), '--mem', s.mem, ...(s.vram ? ['--vram', s.vram] : []), '--est', s.est, '--label', `gate: ${s.id}`, '--'] : []), ...(windows ? [] : ['timeout', '-k', '10', `${s.minutes}m`]), ...s.run];
  if (dry) { console.log(line.join(' ')); continue; } if (!built && s.id !== 'build' && s.id !== 'shaders') { failed++; rows.push(`| FAILED | ${s.what} | - |`); tail.push(`\n**${s.id}**: there is no build`); await save(false); continue; }
  const json = join(dir, s.id + '.json'); rmSync(json, { force: true }); console.log(`${new Date().toISOString().slice(11, 19)} ${s.what} …`); const t = Date.now(), p = Bun.spawn(line, { cwd: ROOT, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', ...(windows ? { timeout: s.minutes * 60000 } : {}) }), [a, b, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]), said = a + b; await Bun.write(join(dir, s.id + '.txt'), said);
  let more = { wrong: [] as string[], tell: [] as string[] }; try { more = s.look?.(said, existsSync(json) ? JSON.parse(readFileSync(json, 'utf8')) : null) ?? more; } catch (e) { more.wrong.push('its report could not be read: ' + e); } if (code) more.wrong.push(code === 124 ? `stopped after ${s.minutes} minutes` : `ended with ${code}: ${last(said, /\S/).filter(l => !l.startsWith('agent-run')).slice(-3).join(' / ').slice(0, 400)}`);
  const ok = !more.wrong.length; if (!ok) failed++; if (s.id === 'build') built = !code; rows.push(`| ${ok ? 'passed' : 'FAILED'} | ${s.what} | ${((Date.now() - t) / 1000).toFixed(0)} |`); if (more.wrong.length + more.tell.length) tail.push(`\n**${s.id}**`, ...more.wrong.map(w => `- WRONG: ${w.replace(/^WRONG /, '')}`), ...more.tell.map(x => `- ${x}`));
  console.log(`         ${ok ? 'passed' : 'FAILED: ' + more.wrong[0]!.slice(0, 200)}`); await save(false);
}
if (!dry) { await save(true); console.log(`\n${readFileSync(join(dir, 'summary.md'), 'utf8')}`); } process.exit(failed ? 1 : 0);
