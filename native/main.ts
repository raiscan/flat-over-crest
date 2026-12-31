/**
 * The program: a window, the game's page beside it that nobody sees, and what goes to and fro between them.
 * The page draws its picture into a pane of the window by itself (page.ts). Its menus are painted by the engine and handed over here; keys and mouse go the other way.
 */
import { useBridge } from './card/calls.ts';
import type { Painted } from './card/menus.ts';
import * as linux from './card/linux.ts';
import * as windows from './card/windows.ts';
import { attend, House } from '../tools/home.ts';
import { keep } from '../tools/keep.ts';
import { roomsOn, sizeOf, wishOf, type Wish } from './wish.ts';

declare function require(name: string): any;
const { app, BrowserWindow, ipcMain, Menu, net, protocol, screen, session } = require('electron'), path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');

/** what the page has to know */
export interface Plan { system: string; /** which process the menus are painted for */ program: number; pane: number; /** the window, dot for dot; the page can come out one smaller where a screen is enlarged */ size: [number, number]; front: boolean; free: boolean; count: boolean; check: boolean; share: boolean; /** over the whole screen now */ full: boolean; /** what the options offer */ rooms: string[] }
/** the program ends with this when it has to begin again: how the menus come is settled when their page is made */
const AGAIN = 75;
const told = process.env.FOC_NATIVE, wish = told ? JSON.parse(told) as Wish : wishOf(process.argv, pathToFileURL(path.join((process as unknown as { resourcesPath: string }).resourcesPath, 'game')).href, path.join(keep(), 'native')), SLOW = path.join(wish.home ?? '.', 'menus-through-memory.txt'), HOME = 'app://game/'; fs.mkdirSync(wish.home, { recursive: true }); app.setPath('userData', wish.home);

// a dot is a dot, whatever the system enlarges: the menus grow with the window by themselves
app.commandLine.appendSwitch('force-device-scale-factor', '1'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
// medals and settings belong to an address: this one never changes
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
/** whoever started us may have stopped listening; saying something must not end the game then */ for (const out of [process.stdout, process.stderr]) out.on('error', () => {});
if (!app.requestSingleInstanceLock()) { console.log('The game is open already.'); app.exit(1); }

const KEYS: Record<string, string> = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', NumpadEnter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Control', ControlRight: 'Control', AltLeft: 'Alt', AltRight: 'Alt', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`' };
const keyOf = (code: string): string => KEYS[code] ?? code.replace(/^(Key|Digit|Numpad)(?=.$)/, '');

app.whenReady().then(() => {
  Menu.setApplicationMenu(null); useBridge(require('koffi'));
  protocol.handle('app', async (q: Request) => {
    const u = new URL(q.url), got: Response = wish.from.startsWith('file:') ? await net.fetch(wish.from + (u.pathname === '/' ? '/index.html' : u.pathname)).catch(() => new Response('not found', { status: 404 })) : await net.fetch(wish.from + u.pathname + u.search); /* who asks is nobody's business: with it the files of the game would be refused */ if (u.pathname !== '/' || !got.ok) return got;
    return new Response((await got.text()).replace(/<meta name="foc-(window|table)"[^>]*>/g, '').replace(/<head>/i, '<head><meta name="foc-window" content="">'), { headers: { 'content-type': 'text/html; charset=utf-8' } });
  });
  session.defaultSession.setPermissionRequestHandler((_: unknown, what: string, done: (yes: boolean) => void) => done(what === 'fullscreen' || what === 'pointerLock'));

  // the whole screen or a size of its own: what was chosen last, unless the command line says something else
  const all = screen.getAllDisplays(), where = (all[wish.screen] ?? screen.getPrimaryDisplay()).bounds, KEPT = path.join(wish.home, 'window.txt'), kept = sizeOf(fs.existsSync(KEPT) ? fs.readFileSync(KEPT, 'utf8').trim() : ''), framed = wish.framed || !!kept, [w, h] = wish.size ?? kept ?? [Math.min(1600, where.width), Math.min(900, where.height)];
  const host = new BrowserWindow({ x: where.x + (where.width - w >> 1), y: where.y + (where.height - h >> 1), width: w, height: h, useContentSize: true, minWidth: 640, minHeight: 360, show: false, backgroundColor: '#000000', title: 'Flat Over Crest', icon: path.join(app.getAppPath(), process.platform === 'win32' ? 'icon.ico' : 'icon.png'), autoHideMenuBar: true, enableLargerThanScreen: true, webPreferences: { sandbox: true, backgroundThrottling: false } });
  host.loadURL('data:text/html,<title>Flat Over Crest</title><body style="margin:0;height:100vh;background:black">'); host.on('page-title-updated', (e: Event) => e.preventDefault()); if (!framed) host.setFullScreen(true);
  const size = (): [number, number] => host.getContentSize(), raw = host.getNativeWindowHandle() as Buffer, parent = raw.length === 8 ? raw.readBigUInt64LE() : BigInt(raw.readUInt32LE()), win = process.platform === 'win32', pane = win ? windows.pane(parent) : null, share = !wish.slow && !fs.existsSync(SLOW);
  const plan: Plan = { size: size(), system: process.platform, program: process.pid, pane: pane?.handle ?? Number(parent), front: true, free: wish.free, count: wish.count, check: wish.check, share, full: !framed, rooms: roomsOn(where.width, where.height) }; ipcMain.on('plan', (e: { returnValue: string }) => { e.returnValue = JSON.stringify({ ...plan, size: size(), full: host.isFullScreen(), front: host.isFocused() || wish.hidden }); });

  const page = new BrowserWindow({ width: size()[0], height: size()[1], show: false, frame: false, transparent: true, enableLargerThanScreen: true, webPreferences: { preload: path.join(app.getAppPath(), 'page.cjs'), contextIsolation: false, nodeIntegration: false, sandbox: false, backgroundThrottling: false, offscreen: share ? { useSharedTexture: true } : true } }), inside = page.webContents;
  inside.setFrameRate(60); inside.setWindowOpenHandler(() => ({ action: 'deny' })); inside.on('will-navigate', (e: Event & { url: string }) => { if (!e.url.startsWith(HOME)) e.preventDefault(); });
  const lie = () => { if (!host.isDestroyed()) pane?.lie(host.getContentBounds()); }, fit = () => { if (host.isDestroyed() || page.isDestroyed()) return; const [a, b] = size(); page.setContentSize(a, b); lie(); if (!inside.isDestroyed()) inside.send('size', a, b, host.isFullScreen()); }; host.on('resize', () => { tries = 0; fit(); settle(); }); host.on('move', lie); fit();
  // X11 can tell the older size after the newer one has been asked for, and the page would keep it: once all is quiet the two are compared
  let tries = 0, quiet: ReturnType<typeof setTimeout> | undefined; const settle = (): void => { clearTimeout(quiet); quiet = setTimeout(() => { if (host.isDestroyed() || page.isDestroyed()) return; const [a, b] = size(), [c, d] = page.getContentSize(); if ((Math.abs(a - c) > 1 || Math.abs(b - d) > 1) && tries++ < 8) { fit(); settle(); } }, 150); }; page.on('resize', settle);
  for (const [when, yes] of [['show', true], ['restore', true], ['hide', false], ['minimize', false]] as const) host.on(when, () => { pane?.show(yes); if (yes) lie(); });

  let before = `${w}x${h}`; const resize = (to: string): void => {
    const s = sizeOf(to), frame = () => { if (!s || host.isDestroyed()) return; host.setContentSize(s[0], s[1]); host.center(); }; if (!wish.framed) fs.writeFileSync(KEPT, to);
    if (!s) host.setFullScreen(true); else if (host.isFullScreen()) { host.once('leave-full-screen', () => setTimeout(frame, 50)); host.setFullScreen(false); } else frame();
  }; ipcMain.on('room', (_: unknown, to: string) => resize(to));

  // ---- the other games in the house: a page cannot listen for them
  const house = new House(), tell = attend(house, m => { if (!page.isDestroyed() && !inside.isDestroyed()) inside.send('house', m); }); ipcMain.on('house', (_: unknown, m: unknown) => tell(m)); inside.on('did-start-navigation', (e: { isMainFrame: boolean; isSameDocument: boolean }) => { if (e.isMainFrame && !e.isSameDocument) house.close(); });

  // ---- the menus, from the page to its picture
  const lent = new Map<number, { release(): void }>(); let count = 0, lend: ((h: any) => string) | null = null, of = 0, missed = 0;
  inside.on('paint', (e: any, box: Painted['box'], image: any) => {
    const t = e.texture; if (t) {
      const at = inside.getOSProcessId(); if (at !== of) { of = at; lend = (win ? windows : linux).lender(at); } const { codedSize, handle } = t.textureInfo, id = ++count, key = lend!(handle); if (!key) { t.release(); if (++missed < 5) inside.invalidate(); else slowly(); return; } missed = 0;
      lent.set(id, t); inside.send('painted', { id, handle: key, width: codedSize.width, height: codedSize.height, box }); return;
    }
    const s = image.getSize(); inside.send('painted', { id: 0, width: s.width, height: s.height, box, dots: (box.width === s.width && box.height === s.height ? image : image.crop(box)).toBitmap() });
  });
  ipcMain.on('returned', (_: unknown, id: number) => { lent.get(id)?.release(); lent.delete(id); }); inside.on('did-start-navigation', (e: { isMainFrame: boolean; isSameDocument: boolean }) => { if (e.isMainFrame && !e.isSameDocument) { for (const t of lent.values()) t.release(); lent.clear(); } });
  /** how the program ends; closing its windows on the way out must not make a goodbye of it */ let last = 0;
  // not every driver can take over a picture that lies on the card, and not every system lends one out: then they come through memory, from now on and by themselves
  const slowly = (): void => { fs.writeFileSync(SLOW, 'This graphics driver cannot take the menus over as they lie on the card. After a new driver this file may go.\n'); if (!told) app.relaunch(); last = told ? AGAIN : 0; app.exit(last); };
  ipcMain.on('ready', (_: unknown, shares: boolean) => { if (!share || shares) inside.invalidate(); else slowly(); }); for (const say of ['about', 'count']) ipcMain.on(say, (_: unknown, text: string) => console.log(text));
  inside.on('console-message', (e: { level: string; message: string }) => { if (e.level === 'error' || process.env.FOC_TALK) console.log('page:', e.message); }); inside.on('render-process-gone', (_: unknown, why: { reason: string }) => { console.log('The game has stopped:', why.reason); app.exit(1); });

  // ---- keys and mouse, from the window to its page
  /** the page may be gone already while the window still hears the mouse: whoever quits from the menu closes the page first */
  const there = () => !page.isDestroyed() && !inside.isDestroyed(), hand = (e: object) => { if (there()) inside.sendInputEvent(e); }, front = (now: boolean) => { if (there()) inside.send('front', now || wish.hidden); }; host.on('focus', () => { host.webContents.focus(); front(true); }); host.on('blur', () => front(false));
  host.webContents.on('before-input-event', (e: Event, k: { type: string; key: string; code: string; isAutoRepeat: boolean; alt: boolean; control: boolean; meta: boolean; modifiers: string[] }) => {
    if (k.alt && k.code === 'F4') return; e.preventDefault(); if (k.type === 'keyDown' && !k.isAutoRepeat && (k.code === 'F11' || k.alt && k.code === 'Enter')) { if (host.isFullScreen()) resize(before); else { before = size().join('x'); resize('full'); } return; }
    const modifiers = k.isAutoRepeat ? [...k.modifiers, 'isAutoRepeat'] : k.modifiers; hand({ type: k.type, keyCode: keyOf(k.code), modifiers }); if (k.type === 'keyDown' && [...k.key].length === 1 && !k.control && !k.meta) hand({ type: 'char', keyCode: k.key, modifiers });
  });
  // a pointer that is not moved is in the way of the road, so it goes until the mouse moves again
  let look = 'default', shown = '', rest: ReturnType<typeof setTimeout> | undefined; const point = (css: string) => { if (css === shown || host.isDestroyed()) return; shown = css; host.webContents.executeJavaScript(`document.body.style.cursor = ${JSON.stringify(css)}; 0`).catch(() => {}); }, moved = () => { point(look); clearTimeout(rest); rest = setTimeout(() => point('none'), 2500); };
  host.webContents.on('before-mouse-event', (e: Event, m: { type: string }) => { if (m.type !== 'mouseMove' && m.type !== 'mouseEnter') e.preventDefault(); /* those two reach the window's own empty page as well, or it never changes its pointer */ hand(m); moved(); }); host.on('focus', moved);
  inside.on('cursor-changed', (_: unknown, kind: string) => { look = ({ pointer: 'default', hand: 'pointer', none: 'none', text: 'text', crosshair: 'crosshair', grab: 'grab', grabbing: 'grabbing' } as Record<string, string>)[kind] ?? 'default'; if (shown !== 'none') point(look); });
  for (const [when, yes] of [['enter', true], ['leave', false]] as const) inside.on(`${when}-html-full-screen`, () => { if (!host.isDestroyed()) host.setFullScreen(yes); });

  host.on('closed', () => app.exit(last)); page.on('closed', () => app.exit(last)); inside.once('did-finish-load', () => { if (!wish.hidden) { host.show(); host.webContents.focus(); } }); inside.loadURL(HOME + wish.query);
  if (process.env.FOC_ASK) (globalThis as { probe?: unknown }).probe = require(process.env.FOC_ASK)({ host, page, app });
}).catch((e: Error) => { console.log('The game could not start:', e.stack ?? e); app.exit(1); });
