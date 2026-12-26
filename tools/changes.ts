/**
 * Does the graphics card get back what a stage leaves behind? Goes to the start line of every place and back in the finished build (dist/web or --web), changes its mind
 * three times while a stage is loading, and watches how many megabytes the game has on the card. Ends with 1 when they only grow or when anything goes wrong.
 *   bun tools/changes.ts [--quality high|low] [--web <built folder>] [--out shots/changes] [--json file] [--chrome http://127.0.0.1:9334]        --chrome uses a running (Windows) Chrome, in a page of its own
 */
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { chromium } from 'playwright-core';
import { OPEN } from '../src/contracts.ts';
import { launch } from './browser.ts';
import { ROOT } from './bundle.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; };
const web = opt('web', join(ROOT, 'dist/web')), out = opt('out', 'shots/changes'), chrome = opt('chrome', ''), wrong: string[] = [], rows: { what: string; seconds: number; game: number; card: number }[] = []; mkdirSync(dirname(join(ROOT, out)), { recursive: true });
/** what everybody together has on the card, in MB, where Linux tells */
const inAll = () => { let most = 0; try { for (const c of readdirSync('/sys/class/drm')) if (/^card\d+$/.test(c)) try { most = Math.max(most, Number(readFileSync(`/sys/class/drm/${c}/device/mem_info_vram_used`, 'utf8')) / 1e6); } catch { /* another kind of card */ } } catch { /* not Linux */ } return Math.round(most); };
const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(q) { const p = posix.normalize(decodeURIComponent(new URL(q.url).pathname).replaceAll('\\', '/')), f = Bun.file(join(web, p === '/' ? 'index.html' : p)); return await f.exists() ? new Response(f) : new Response(null, { status: 404 }); } });
const browser = chrome ? await chromium.connectOverCDP(chrome) : await launch(), page = await (chrome ? browser.contexts()[0]!.newPage() : browser.newPage({ viewport: { width: 1600, height: 900 } }));
try {
  if (chrome) await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript(quality => { navigator.getGamepads = () => []; if (location.host) localStorage.setItem('foc.v1.settings', JSON.stringify({ quality, renderScale: 1, asked: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); }, opt('quality', 'high'));
  page.on('pageerror', e => wrong.push('error: ' + String(e.stack ?? e).slice(0, 300))); page.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /GL_INVALID|deleted object|CONTEXT_LOST/i.test(t)) && !/GPU stall|GroupMarkerNotSet|404/.test(t)) wrong.push(t.slice(0, 300)); });
  await page.goto(String(server.url)); await page.waitForFunction(() => (window as any).game?.state.ready || (window as any).game?.state.error, null, { timeout: 120000 });
  /** to the start line, and there half a second long; `instead`: this stage is chosen first and dropped after so many ms */
  const go = async (id: string, instead?: [string, number]) => {
    const t = Date.now(); if (instead) { await page.evaluate(i => { void (window as any).game.start(i); }, instead[0]); await page.waitForTimeout(instead[1]); }
    await page.evaluate(i => { void (window as any).game.start(i); }, id); await page.waitForFunction(i => { const s = (window as any).game.state; return s.error || s.ready && s.screen === 'drive' && s.stage?.id === i; }, id, { timeout: 120000, polling: 50 }); const seconds = (Date.now() - t) / 1000; await page.waitForTimeout(700);
    const now = await page.evaluate(() => ({ mb: Math.round((window as any).game.world.r.g.textureBytes / 1e6), error: (window as any).game.state.error as string | null })); if (now.error) throw new Error(now.error);
    rows.push({ what: instead ? `${instead[0]} for ${instead[1] / 1000} s, then ${id}` : id, seconds, game: now.mb, card: inAll() }); console.log(`${rows.at(-1)!.what.padEnd(34)} ${seconds.toFixed(1).padStart(5)} s   pictures of the game ${String(now.mb).padStart(5)} MB   on the card in all ${rows.at(-1)!.card} MB`); return now.mb;
  };
  await go('glen-1'); const pair = await go('jarvi-1'); for (const p of [...OPEN.slice(2), ...OPEN.slice(1, -1).reverse()]) await go(p + '-1');
  const again = await go('glen-1'), back = await go('jarvi-1'); if (back > pair * 1.03) wrong.push(`jarvi after glen: ${pair} MB at first, ${back} MB after the tour`);
  for (const ms of [150, 1500, 4000]) { const home = await go('glen-1'), mb = await go('jarvi-1', ['fjell-1', ms]); if (mb > pair * 1.03) wrong.push(`jarvi after a change of mind: ${mb} MB, without ${pair} MB`); if (home > again * 1.03) wrong.push(`glen after a change of mind: ${home} MB, before it ${again} MB`); }
  await page.screenshot({ path: join(ROOT, out + '.png') });
} catch (e) { wrong.push(String((e as Error).stack ?? e).slice(0, 500)); } finally { await page.close().catch(() => {}); if (!chrome) await browser.close(); server.stop(true); } // a borrowed Chrome stays open
if (args.includes('--json')) await Bun.write(opt('json', ''), JSON.stringify({ rows, wrong: [...new Set(wrong)] })); for (const w of new Set(wrong)) console.log('WRONG ' + w); process.exit(wrong.length ? 1 : 0);
