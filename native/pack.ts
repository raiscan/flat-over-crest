/**
 * The game in a window of its own as one folder that needs nothing else: no bun, no browser, no source. It can be copied anywhere, or onto a stick.
 *   bun native/pack.ts <folder> [--dir dist/web]        for the system it is made on: on Windows it makes one for Windows
 * In it: Play (or play), READ ME.txt and `program`, which is the engine with the game inside.
 */
import { chmodSync, constants, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { upToDate } from '../tools/lan.ts';
import { bundled, engine } from './run.ts';

const args = process.argv.slice(2), i = args.indexOf('--dir'), root = resolve(import.meta.dir, '..'), game = resolve(root, i < 0 ? 'dist/web' : args[i + 1]!), out = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : ''; if (!out) { console.log('Where to? bun native/pack.ts <folder>'); process.exit(1); }
const win = process.platform === 'win32', program = join(out, 'program'), app = join(program, 'resources/app'), copy = (from: string, to: string) => cpSync(from, to, { recursive: true, mode: constants.COPYFILE_FICLONE /* costs no room where the disk can share */ });
if (existsSync(out) && readdirSync(out).length && !existsSync(join(app, 'main.cjs'))) { console.log(`There is something else in ${out}. It stays as it is.`); process.exit(1); }
const from = await engine(), main = await bundled(); if (!upToDate(root, game)) process.exit(1);

rmSync(program, { recursive: true, force: true }); mkdirSync(program, { recursive: true }); copy(dirname(from), program); rmSync(join(program, 'resources/default_app.asar'), { force: true });
const name = win ? 'Flat Over Crest.exe' : 'flat-over-crest'; renameSync(join(program, win ? 'electron.exe' : 'electron'), join(program, name));
for (const f of ['main.cjs', 'page.cjs', win ? 'icon.ico' : 'icon.png']) copy(join(dirname(main), f), join(app, f)); for (const part of ['koffi', '@koromix']) copy(join(import.meta.dir, 'node_modules', part), join(app, 'node_modules', part));
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'flat-over-crest', productName: 'Flat Over Crest', version: '0.1.0', main: 'main.cjs' })); copy(game, join(program, 'resources/game'));

const play = join(out, win ? 'Play.cmd' : 'play');
writeFileSync(play, win ? `@start "" "%~dp0program\\${name}" %*\r\n` : `#!/bin/sh\n# Wayland tells nobody the number of a window, so the engine is asked for X11 (XWayland does it). FOC_TALK=1 lets it say everything\n[ -n "$FOC_TALK" ] || exec 2>/dev/null\nexec "$(dirname "$(readlink -f "$0")")/program/${name}" --ozone-platform=x11 "$@"\n`); if (!win) chmodSync(play, 0o755);
const start = win ? 'Play.cmd' : './play'; writeFileSync(join(out, 'READ ME.txt'), `FLAT OVER CREST, IN A WINDOW OF ITS OWN

  ${start}                      over the whole screen. F11: window and back. "Quit" in the menu, or Alt+F4, ends it
  ${start} --framed             in an ordinary window         --size 1600x900: in one of that size
  ${start} --screen 1           on the second screen
  ${start} --count              says every two seconds how many pictures there are
  ${start} --count --free       as many as the card can draw, not only as many as the screen shows
  ${start} --check              names every graphics call that the driver refuses (slow)

Nothing is installed: this folder is all there is, and it can lie anywhere.
Saved games are apart from the ones in a browser. They lie in ${win ? 'Saved Games\\Flat Over Crest' : '~/.local/share/flat-over-crest'}, not in here.
`.replaceAll('\n', win ? '\r\n' : '\n'));
console.log(`Done: ${play}`);
