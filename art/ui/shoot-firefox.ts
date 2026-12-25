/**
 * The same pictures in the system's Firefox, headless, driven over Marionette (Playwright has no Firefox build here).
 *   bun art/ui/shoot-firefox.ts [--port 5311] [--only title,hud] [--profile <empty folder>]
 * Pictures go to art/ui/shots/<scene>-<width>-firefox.png. Uses its own empty profile and never touches a running Firefox.
 */
import { connect, type Socket } from 'node:net';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIREFOX } from '../../tools/browser.ts';

const arg = (name: string, fallback: string) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const port = arg('port', '5311');
const only = arg('only', 'title,menu,stages,howto,loading,countdown,hud,split,pause,results,options,touch').split(',');
const profile = arg('profile', '');
if (!profile) throw new Error('give --profile <an empty folder outside the project>');
mkdirSync(profile, { recursive: true });
writeFileSync(join(profile, 'user.js'), [
  'user_pref("marionette.port", 28411);', 'user_pref("media.volume_scale", "0.0");', 'user_pref("dom.gamepad.enabled", false);',
  'user_pref("browser.shell.checkDefaultBrowser", false);', 'user_pref("datareporting.policy.dataSubmissionEnabled", false);', 'user_pref("toolkit.telemetry.enabled", false);',
  'user_pref("app.update.enabled", false);', 'user_pref("browser.aboutwelcome.enabled", false);',
].join('\n'));
const out = join(import.meta.dir, 'shots');
const fx = Bun.spawn([FIREFOX, '--headless', '--no-remote', '--marionette', '--profile', profile, '--width', '1920', '--height', '1080', 'about:blank'], { stdout: 'ignore', stderr: 'ignore' });

let sock!: Socket, buffer = Buffer.alloc(0), nextId = 1;
const waiting = new Map<number, (v: unknown) => void>();
function feed(chunk: Buffer) {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const colon = buffer.indexOf(58);
    if (colon < 0) return;
    const len = Number(buffer.subarray(0, colon).toString());
    if (buffer.length < colon + 1 + len) return;
    const msg = JSON.parse(buffer.subarray(colon + 1, colon + 1 + len).toString());
    buffer = buffer.subarray(colon + 1 + len);
    if (Array.isArray(msg) && msg[0] === 1) { if (msg[2]) console.error('  ! firefox:', msg[2].message ?? msg[2]); waiting.get(msg[1])?.(msg[3]); waiting.delete(msg[1]); }
  }
}
function send(command: string, params: object = {}): Promise<any> {
  const id = nextId++, text = JSON.stringify([0, id, command, params]);
  return new Promise(done => { waiting.set(id, done); sock.write(`${Buffer.byteLength(text)}:${text}`); });
}
try {
  for (let attempt = 0; ; attempt++) {
    try { await new Promise<void>((ok, bad) => { sock = connect(28411, '127.0.0.1', ok); sock.once('error', bad); }); break; }
    catch (problem) { if (attempt > 60) throw problem; await Bun.sleep(500); }
  }
  sock.on('data', feed);
  await send('WebDriver:NewSession', { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  await send('WebDriver:SetWindowRect', { width: 1920, height: 1080 });
  const SCENES: Record<string, string> = { hud: 't=7.2', countdown: 't=0', split: 't=79', pause: 't=52&device=gamepad', touch: 't=14&device=touch', options: 'tab=1', garage: 'device=gamepad&car=trophee&metal=1' };
  for (const scene of only) {
    await send('WebDriver:Navigate', { url: `http://127.0.0.1:${port}/art/ui/mock.html?scene=${scene}${SCENES[scene] ? '&' + SCENES[scene] : ''}` });
    for (let i = 0; i < 60; i++) { const r = await send('WebDriver:ExecuteScript', { script: 'return window.__ready === true', args: [] }); if (r?.value) break; await Bun.sleep(250); }
    await Bun.sleep(scene === 'title' ? 2600 : 1900);
    const size = await send('WebDriver:ExecuteScript', { script: 'return [innerWidth, innerHeight]', args: [] });
    const shot = await send('WebDriver:TakeScreenshot', { full: false });
    const file = join(out, `${scene}-1920-firefox.png`);
    writeFileSync(file, Buffer.from(shot.value, 'base64'));
    console.log(file, size?.value);
  }
  await send('Marionette:Quit', { flags: ['eForceQuit'] });
} finally {
  await Bun.sleep(500);
  try { fx.kill(); } catch { /* already gone */ }
}
