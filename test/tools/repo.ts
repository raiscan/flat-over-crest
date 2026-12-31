/** Small repositories to try things on, in a temporary folder that is gone afterwards. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { plainly } from '../../tools/stamp.ts';

export function put(home: string, files: Record<string, string>): void { for (const [f, text] of Object.entries(files)) { mkdirSync(dirname(join(home, f)), { recursive: true }); writeFileSync(join(home, f), text); } }
export function git(home: string, ...args: string[]): string {
  const day = '2026-12-31T23:30:00-0500', p = Bun.spawnSync(['git', '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: home, env: { ...plainly(), GIT_AUTHOR_DATE: day, GIT_COMMITTER_DATE: day } });
  if (p.exitCode) throw new Error(`git ${args.join(' ')}: ${p.stderr}`); return p.stdout.toString().trim();
}
export function commit(home: string, files: Record<string, string>): string { put(home, files); git(home, 'add', '-A'); git(home, 'commit', '-q', '-m', 'one more'); return git(home, 'rev-parse', 'HEAD'); }
export function begin(home: string, files: Record<string, string>): string { mkdirSync(home, { recursive: true }); git(home, 'init', '-q'); return commit(home, files); }
export function room(use: (dir: string) => void): void { const dir = mkdtempSync(join(tmpdir(), 'foc-repo-')); try { use(dir); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } }
