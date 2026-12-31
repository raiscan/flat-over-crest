/**
 * The build code: the commit a game was made from, and whether anything has been changed since.   bun tools/stamp.ts says it
 * tools/build.ts and tools/dev.ts write it into the page, tools/lan.ts puts the game together again when it no longer fits.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildName, buildWords, readBuild, type Build } from '../src/shared/build.ts';

/** everything the finished game is made of. A note or another tool makes no difference to anybody who plays */
export const MADE_OF: readonly string[] = ['src', 'assets', 'docs/CREDITS.txt', 'docs/READ-ME.txt', ...['books', 'build', 'bundle', 'fineness', 'levels', 'lighter', 'portraits', 'recordings', 'stamp'].map(t => `tools/${t}.ts`)];

/** the notes that lie beside the source stay there: whoever writes in one still has the same game */
const NOTES = ['src', 'assets'].flatMap(d => ['md', 'txt'].map(e => `:(exclude,icase,glob)${d}/**/*.${e}`));

/** git asks about the folder it is started in. A hook of another repository would tell it to look there instead */
export const plainly = (): Record<string, string | undefined> => { const { GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, GIT_COMMON_DIR, GIT_OBJECT_DIRECTORY, GIT_PREFIX, ...rest } = process.env; return rest; };

/** what git says, or null: it is not there, or will not talk about this folder */
function git(home: string, args: string[], input = ''): string | null {
  try {
    const p = Bun.spawnSync(['git', ...args], { cwd: home, stdin: Buffer.from(input), stderr: 'ignore', env: { ...plainly(), GIT_OPTIONAL_LOCKS: '0' /* it only looks, and stays out of the way of whoever is working there */ } });
    return p.exitCode ? null : p.stdout.toString();
  } catch { return null; }
}

/** null without git, and for a copy that lies in the middle of somebody else's repository */
export function buildOf(home: string): Build | null {
  if (git(home, ['rev-parse', '--show-prefix'])?.trim() !== '') return null;
  const [hash, date] = git(home, ['show', '-s', '--no-show-signature', '--format=%H %cs', 'HEAD'])?.trim().split(' ') ?? [], said = hash && git(home, ['status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', ...MADE_OF, ...NOTES]); if (typeof said !== 'string') return null;
  const paths = said.split('\0').filter(Boolean).map(l => l.slice(3)).sort(), there = paths.filter(p => existsSync(join(home, p)));
  // git evens out the ends of the lines, so that the same change is the same one on Windows
  const prints = there.length ? git(home, ['hash-object', '--stdin-paths'], there.join('\n') + '\n')?.trim().split('\n') : []; if (!prints) return null;
  const change = paths.length ? createHash('sha256').update(paths.map(p => `${p} ${prints[there.indexOf(p)] ?? 'gone'}\n`).join('')).digest('hex').slice(0, 16) : '';
  return readBuild(buildWords({ hash: hash!, date: date!, change })); // what the page could not hold is no code at all, or the game would be put together at every start
}

const META = /\n<meta name="foc-build" content="([^"]*)">/;
export const stampOf = (html: string): Build | null => readBuild(META.exec(html)?.[1]);
export const stamped = (html: string, b: Build | null): string => { const bare = html.replace(META, ''); return b ? bare.replace('</title>', `</title>\n<meta name="foc-build" content="${buildWords(b)}">`) : bare; };

if (import.meta.main) console.log(buildName(buildOf(resolve(import.meta.dir, '..'))));
