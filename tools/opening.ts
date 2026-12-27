/**
 * bun tools/dev.ts --port 5307, then in the same tree
 * bun tools/opening.ts --at 12,13.5,21 --out shots/opening/green
 * bun tools/opening.ts --work coast --at 0,.75,1.5,2.25,3 --angle -25 --size 960x540
 * bun tools/opening.ts --from 12 --to 24 --fps 60 --film shots/green.mp4 [--sound opening.wav]
 * bun tools/opening.ts --cues shots/cues.json   (no server or graphics card needed)
 */
import { parseArgs } from 'node:util';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, MONTAGE } from './browser.ts';
import { END, lands, cue } from '../src/gfx/opening/score.ts';
import type { Land } from '../src/gfx/opening/work.ts';
import { cues } from '../src/gfx/opening/cues.ts';
import type { Take } from './opening-view.ts';
import type { Vec3 } from '../src/contracts.ts';

const str = { type: 'string' } as const;
// parseArgs otherwise takes a negative bearing or a point west of the green for a new option.
const args = process.argv.slice(2);
for (let i = 1; i < args.length; i++) if (/^-(?:\d|\.\d)/.test(args[i]) && args[i-1].startsWith('--'))
  args.splice(i-1, 2, args[i-1] + '=' + args[i]);
const { values: a } = parseArgs({ args, options: {
  port: str, out: str, at: str, from: str, to: str, film: str, sound: str, size: str, fps: str, work: str, angle: str,
  pitch: str, span: str, aim: str, title: str, cast: str, cues: str, low: { type: 'boolean' },
} });
const work = a.work as Land | undefined;
if (work && !lands.includes(work)) throw Error('Choose a work from ' + lands.join(', '));
if (a.cues) {
  const marks = cues(work); await Bun.write(a.cues, JSON.stringify(marks, null, 2) + '\n');
  console.log(marks.length, 'cues in', a.cues);
  if (!a.at && !a.film) process.exit(0);
}
const [width, height] = (a.size ?? '1920x1080').split('x').map(Number);
const fps = Number(a.fps ?? 60), from = Number(a.from ?? 0), to = Number(a.to ?? END), title = a.title ?? 'throttles';
const at = a.at?.split(',').map(Number) ?? [], out = a.out ?? 'shots/opening/frame';
if (!at.length && !a.film) throw Error('Give --at seconds, --film file.mp4 or --cues file.json');
if (![width, height].every(n => Number.isInteger(n) && n >= 64 && n % 2 === 0)) throw Error('Use even dimensions, at least 64x64');
if (!(fps > 0 && fps <= 240 && to > from) || ![from, to, ...at].every(Number.isFinite)) throw Error('Check the frame rate and times');
if (title !== 'cones' && title !== 'throttles') throw Error('Choose cones or throttles');
const rad = (s?: string) => s === undefined ? undefined : Number(s) * Math.PI / 180;
const aim = a.aim?.split(',').map(Number) as Vec3 | undefined;
if (aim && (aim.length !== 3 || !aim.every(Number.isFinite))) throw Error('Use --aim x,y,z in map units');
if (a.span !== undefined && !(Number(a.span) > 0 && Number.isFinite(Number(a.span))) ||
    [a.angle, a.pitch].some(s => s !== undefined && !Number.isFinite(Number(s)))) throw Error('Check camera span, angle and pitch');
const take: Take = { width, height, work, fps, small: !!a.low, angle: rad(a.angle), pitch: rad(a.pitch), aim,
  span: a.span ? Number(a.span) : undefined, title, cards: a.cast ? await Bun.file(a.cast).json() : undefined };
if (take.cards && (!Array.isArray(take.cards) || take.cards.length > 14 || take.cards.some(c =>
  !Number.isFinite(c.from) || !Number.isFinite(c.to) || c.to - c.from < 2.2 || !c.name || typeof c.line !== 'string')))
  throw Error('Cast is an array of up to fourteen {from, to, name, line} cards of at least 2.2 seconds');

const began = performance.now(), b = await launch();
try {
  const page = await b.newPage({ viewport: { width, height } });
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  let problem = '';
  page.on('pageerror', e => { problem = e.message; });
  page.on('console', m => { if (m.type() === 'warning' && /WebGL:/.test(m.text())) console.warn(m.text()); if (m.type() === 'error') { problem = m.text(); console.error(problem); } });
  await page.route('**/opening.html', route => route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }));
  await page.goto('http://localhost:' + (a.port ?? '5307') + '/opening.html');
  await page.evaluate(async options => {
    const entry = '/part/tools/opening-view.ts';
    (window as any).picture = await (await import(entry)).setup(options);
  }, take);
  const picture = async (t: number, warm = 10) => {
    const raw: string = await page.evaluate(([t, n]) => (window as any).picture(t, n), [t, warm]);
    if (problem) throw Error(problem);
    return Buffer.from(raw, 'base64');
  };
  const files: string[] = [];
  for (const t of at) {
    const name = out + '-' + String(files.length + 1).padStart(2,'0') + '-' + t + '.jpg';
    await Bun.write(name, await picture(t)); files.push(name); console.log(name);
  }
  if (files.length) {
    const cols = Math.min(4, Math.ceil(Math.sqrt(files.length)));
    const result = Bun.spawnSync([...MONTAGE, '-font', 'DejaVu-Sans', '-pointsize', '15', '-fill', '#ead8ae', '-label', '%t',
      ...files, '-tile', cols + 'x', '-geometry', Math.min(width, Math.floor(1680 / cols)) + 'x+4+5', '-background', '#1a1917', out + '.jpg']);
    if (result.exitCode) throw Error(result.stderr.toString());
    console.log(out + '.jpg');
  }
  if (a.film) {
    mkdirSync(dirname(a.film), { recursive: true });
    const frames = Math.ceil((to-from)*fps - 1e-8), offset = from + (work ? cue(work) : 0);
    const sound = a.sound ? ['-ss', String(offset), '-i', a.sound, '-c:a', 'aac', '-b:a', '256k'] : [];
    const encoder = Bun.spawn(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
      '-c:v', 'mjpeg', '-threads', '1', '-i', 'pipe:0', ...sound, '-t', String(frames / fps), '-c:v', 'libx264',
      '-preset', 'fast', '-crf', '16', '-threads', '2', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', a.film],
      { stdin: 'pipe', stdout: 'ignore', stderr: 'inherit' });
    try {
      for (let i = 0; i < frames; i++) {
        encoder.stdin.write(await picture(from + i/fps, i ? 0 : 10)); await encoder.stdin.flush();
        if ((i+1) % 120 === 0) console.log(i+1, '/', frames);
      }
    } finally { await encoder.stdin.end(); }
    if (await encoder.exited) throw Error('ffmpeg could not finish the film');
    console.log(frames, 'pictures in', a.film);
  }
} finally { await b.close(); }
console.log(((performance.now() - began) / 1000).toFixed(2), 's');
