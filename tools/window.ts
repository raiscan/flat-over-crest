/**
 * The game in a window of its own: Firefox without tabs and address bar, over the whole screen.
 *   bun tools/window.ts [--framed] [--port 5201] [--dir dist/web] [--profile folder]        --framed: an ordinary window with a title bar
 * It builds the game first when something has changed since the last time. Firefox gets a profile that is only for the game: medals, cups and settings lie there, and nobody's own Firefox is touched.
 * "Quit" in the menu ends it. FIREFOX says where Firefox is, if it is somewhere unusual.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { FIREFOX } from './browser.ts';
import { serve, upToDate } from './lan.ts';

/** Where the profile lies. A Firefox from the Store or from snap may not keep things just anywhere: what it writes under AppData goes when it is removed, and hidden folders are closed to it */
export function keep(home = homedir(), windows = process.platform === 'win32'): string {
  if (windows) return join(home, 'Saved Games', 'Flat Over Crest'); const snap = join(home, 'snap/firefox/common');
  return existsSync(snap) ? join(snap, 'flat-over-crest') : join(process.env.XDG_DATA_HOME ?? join(home, '.local/share'), 'flat-over-crest');
}
const PREFS = { 'browser.shell.checkDefaultBrowser': false, 'browser.aboutwelcome.enabled': false, 'browser.startup.homepage_override.mstone': 'ignore', 'browser.sessionstore.resume_from_crash': false, 'datareporting.policy.dataSubmissionEnabled': false,
  'media.autoplay.default': 0, 'full-screen-api.warning.timeout': 0, /* or "Quit" could not close it */ 'dom.allow_scripts_to_close_windows': true, 'toolkit.legacyUserProfileCustomizations.stylesheets': true, /* the system's own title bar */ 'browser.tabs.inTitlebar': 0 };
/** no tabs, no address bar */
const BARE = '#TabsToolbar, #nav-bar, #PersonalToolbar { visibility: collapse !important; }\n';

if (import.meta.main) {
  const args = process.argv.slice(2), opt = (n: string, or: string) => { const i = args.indexOf('--' + n); return i < 0 ? or : args[i + 1]!; }, home = resolve(import.meta.dir, '..');
  const port = Number(opt('port', '5201')), dir = resolve(home, opt('dir', 'dist/web')), profile = resolve(opt('profile', join(keep(), 'firefox')));
  if (!upToDate(home, dir)) process.exit(1);
  let host: ReturnType<typeof serve>; try { host = serve({ port, dir, hostname: '127.0.0.1', own: true }); } catch (error) { console.log((error as { code?: string }).code === 'EADDRINUSE' ? 'The game is open already.' : String(error)); process.exit(1); }
  mkdirSync(join(profile, 'chrome'), { recursive: true }); writeFileSync(join(profile, 'user.js'), Object.entries(PREFS).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});\n`).join('')); writeFileSync(join(profile, 'chrome/userChrome.css'), BARE);
  // on Windows the Firefox one starts hands over to another one and ends at once, unless it is told to wait: the game would lose its server
  const url = `http://127.0.0.1:${port}/`, extra = [...(process.platform === 'win32' ? ['-wait-for-browser'] : []), ...(args.includes('--headless') ? ['-headless'] : [])];
  try {
    const fox = Bun.spawn([FIREFOX, ...extra, '-no-remote', '-profile', profile, ...(args.includes('--framed') ? ['-url'] : ['-kiosk']), url], { stdout: 'ignore', stderr: 'ignore' }); let stopped = false; process.on('SIGINT', () => { stopped = true; fox.kill(); });
    console.log('The game is open. Leave this window open while you play. "Quit" in the menu ends it.');
    const code = await fox.exited; if (code && !stopped) { console.log(`Firefox ended with an error (${code}). If no game came up, close every window of the game and try again. Its saved games are in ${profile}`); process.exitCode = 1; }
  } catch { console.log(`Firefox was not found at ${FIREFOX}. It can be had at https://www.mozilla.org/firefox, or FIREFOX says where it is.`); process.exitCode = 1; }
  host.stop(); process.exit();
}
