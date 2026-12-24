/** Muted workbench review. Run from the project root. */
import { mkdir, writeFile } from 'node:fs/promises';
import { launch, openPage } from '../../tools/browser.ts';
import type { PropPlacement, StageData, Vec3, VehicleState, Ground } from '../../src/contracts.ts';
import type { Props } from '../../src/gfx/props/index.ts';
import type { Renderer } from '../../src/gfx/renderer.ts';

interface Bench {
  r: Renderer;
  stage: StageData;
  ground: Ground;
  scene: { car: VehicleState | null };
  parts: { props: Props };
  stand(s: number, d?: number, h?: number, yaw?: number, pitch?: number, fov?: number): void;
  pose(s: number, d?: number): VehicleState;
  frames(n: number, dt?: number, before?: (i: number) => void): Promise<void>;
  grab(): Promise<Blob>;
}

const args = process.argv.slice(2);
const perf = args.includes('--perf');
const extraPlaces = args.filter(a => a !== '--perf');
const scenarios = extraPlaces.length ? extraPlaces : ['glen-1'];
const width = perf ? 3840 : 1536, height = perf ? 2160 : 864;
const browser = await launch();
await mkdir('shots/props', { recursive: true });

try {
  for (const stage of scenarios) {
    const page = await openPage(browser, `http://127.0.0.1:5199/?bench=1&stage=${stage}&with=props&car=vesper&layers=512&w=${width}&h=${height}&scale=${perf ? .703125 : .9}`, width, height);
    const names = perf ? ['perf'] : stage === 'glen-1' ? ['arch', 'crowd', 'portrait', 'reaction', 'timber', 'control', 'croft'] : ['crowd', 'house'];
    for (const name of names) {
      const info = await page.evaluate(async ([mode, capture]) => {
        const b = (window as unknown as { bench: Bench }).bench;
        const { r, stage, ground } = b, props = stage.props;
        const kind = (...names: string[]) => props.find(p => names.includes(p.type))!;
        const crowd = props.filter(p => p.type === 'crowd').sort((a, c) => (c.n ?? 0) - (a.n ?? 0))[0];
        const look = (p: PropPlacement, away: number, along: number, up: number, focus: number, fov: number) => {
          const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), x = p.x + dx * away + dz * along, z = p.z + dz * away - dx * along;
          const pos: Vec3 = [x, ground.height(x, z) + up, z];
          r.view.fov = fov * Math.PI / 180;
          r.view.look(pos, [p.x, p.y + focus, p.z]);
        };
        b.scene.car = null;
        r.motionBlur = 0;
        if (mode === 'arch') b.stand(-21, 0, 1.42, 0, -.02, 44);
        if (mode === 'timber') {
          const p = kind('timber');
          b.stand(p.s - 8, p.d * .39, 1.52, -Math.sign(p.d) * .34, -.035, 52);
        }
        if (mode === 'control') {
          const p = props.filter(x => x.type === 'parked')[1];
          b.stand(p.s + 4, p.d * .58, 1.35, -Math.sign(p.d) * 2.18, -.05, 52);
        }
        if (mode === 'croft' || mode === 'house') look(kind('barn', 'cabin'), 12.5, -5, 1.73, 1.95, 43);
        if (mode === 'crowd') {
          look(crowd, 11.8, -4.0, 1.67, .97, 57);
          b.scene.car = b.pose(crowd.s - 12);
        }
        if (mode === 'perf') {
          look(crowd, 14.1, -3.12, 1.67, 1.05, 66);
          b.scene.car = b.pose(crowd.s - 11);
        }
        if (mode === 'portrait' || mode === 'reaction') {
          look(crowd, 6.2, -1.5, 1.45, 1.03, 40);
          b.scene.car = b.pose(crowd.s - 6, crowd.d * .48);
        }
        r.reset = true;
        if (mode === 'reaction') {
          await b.frames(26);
          const car = b.scene.car!;
          const x = crowd.x - car.pos[0], z = crowd.z - car.pos[2], distance = Math.hypot(x, z);
          car.vel[0] = x / distance * 12; car.vel[2] = z / distance * 12;
          await b.frames(13, 1 / 60, () => {
            car.pos[0] += car.vel[0] / 60; car.pos[2] += car.vel[2] / 60;
          });
        } else if (capture) await b.frames(36);
        const stats: Record<string, { draws: number; triangles: number }> = {};
        const peak = { draws: 0, triangles: 0 };
        if (!capture) {
          let draws = 0, triangles = 0;
          const device = r.g, time = device.time.bind(device), part = b.parts.props, draw = part.draw.bind(part);
          // Use GPU queries for the props alone. The renderer's enclosing queries must stay idle.
          device.time = (title, fn) => title.startsWith('props/') ? time(title, fn) : fn();
          part.draw = (pass, index, ids) => {
            const key = 'props/' + pass + '/' + index, oldDraws = device.stats.draws, oldTris = device.stats.triangles;
            device.time(key, () => draw(pass, index, ids));
            const slot = stats[key] ??= { draws: 0, triangles: 0 };
            const n = device.stats.draws - oldDraws, t = device.stats.triangles - oldTris;
            slot.draws = Math.max(slot.draws, n);
            slot.triangles = Math.max(slot.triangles, t);
            draws += n; triangles += t;
          };
          device.timing = true;
          await b.frames(128, 1 / 60, () => {
            peak.draws = Math.max(peak.draws, draws);
            peak.triangles = Math.max(peak.triangles, triangles);
            draws = 0; triangles = 0;
          });
        }
        if (!capture) return { peak, stats, times: Object.fromEntries(r.g.times), png: '', error: r.g.gl.getError() };
        const bytes = new Uint8Array(await (await b.grab()).arrayBuffer());
        let data = '';
        for (let i = 0; i < bytes.length; i += 32768) data += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return { stats, times: {}, png: btoa(data), error: r.g.gl.getError() };
      }, [name, !perf] as const);
      if (info.error) throw new Error('WebGL error ' + info.error);
      if (perf) console.log(stage, JSON.stringify(info));
      else {
        const path = `shots/props/${stage}-${name}.png`;
        await writeFile(path, Buffer.from(info.png, 'base64'));
        console.log(path);
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
