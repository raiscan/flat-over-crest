/**
 * How does somebody get on who is six, holds "go" all the time, presses left or right a bit late and reads only the red signs?
 * The same steering keys, driving help and rescue as in the game; no picture. One process per stage.
 *   bun tools/clumsy.ts [--car vesper] [--stages glen-1,col-2] [--late 0.3] [--assist 2]
 * Drivers: child = never lets go of "go", steers only once the nose points the wrong way; learner = brakes for the orange and red signs and half foresees where the nose will be;
 * grown-up = brakes for the yellow ones too and foresees the turn of the car.
 */
import type { AssistLevel, CarId, Controls, SimEvent } from '../src/contracts.ts';
import { smoothSteering } from '../src/game/input.ts';
import { knownMedals } from '../src/game/medals.ts';
import { Rescue } from '../src/game/rescue.ts';
import { awardMedal } from '../src/game/rules.ts';
import { createVehicle } from '../src/sim/index.ts';
import { createGround, generateStage, STAGES } from '../src/stage/index.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, car = opt('car', 'vesper') as CarId, late = Number(opt('late', '0.3')), assists = opt('assist', '2').split(',').map(Number), one = opt('one', '');
if (!one) {
  const todo = opt('stages', STAGES.map(s => s.id).join(',')).split(','), out: Record<string, string> = {}, order = [...todo];
  await Promise.all(Array.from({ length: 5 }, async () => { for (let id = todo.shift(); id; id = todo.shift()) { const p = Bun.spawn(['bun', import.meta.path, ...args, '--one', id], { stdout: 'pipe', stderr: 'inherit' }); out[id] = await new Response(p.stdout).text(); await p.exited; } }));
  console.log('stage     help driver   time     medal    rescues  hits  off the road'); for (const id of order) process.stdout.write(out[id]);
} else {
  const spec = STAGES.find(s => s.id === one)!, stage = await generateStage(spec), ground = createGround(stage), road = stage.road, medals = knownMedals(spec)!, DT = 1 / 120;
  const slow = (grade: number) => [9, 11, 14, 17.5, 22, 28, 60][grade] ?? 60; // m/s that a sign asks for
  for (const assist of assists) for (const [driver, foresight, reads, late, least] of [['child', 0, -1, 0.35, 0.10], ['learner', 0.4, 3, 0.3, 0.08], ['grown-up', 1, 4, 0.25, 0.06], ['gamer', 1, 4, 0.18, 0.05]] as const) {
    const v = createVehicle(stage, ground, car), c = v.state, events: SimEvent[] = [], rescue = new Rescue(); v.setAssist(assist as AssistLevel); let steer = 0, time = 0, resets = 0, hits = 0, off = 0, resetAt = 0, calm = 0; const seen: { key: number; go: boolean; brake: boolean }[] = [], where: number[] = [];
    v.place(0); const n = Math.round(late / DT);
    while (c.s < road.length && time < 900) {
      const at = Math.min(road.count - 1, Math.max(0, Math.round(c.s - road.s0))), speed = Math.hypot(c.vel[0], c.vel[2]), [x, y, z, w] = c.quat, psi = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y));
      const j = Math.min(road.count - 1, at + Math.round(Math.max(9, speed * 0.95))), want = Math.atan2(-(road.x[j] - c.pos[0]), -(road.z[j] - c.pos[2])), err = Math.atan2(Math.sin(want - psi), Math.cos(want - psi)) - c.angVel[1] * (late + 0.12) * foresight;
      const sign = stage.notes.find(q => q.kind === 'corner' && q.apex > c.s - 4 && q.s < c.s + Math.max(25, speed * 2.2)), must = !sign || sign.grade! > reads ? 99 : slow(sign.grade!);
      seen.push({ key: err > least ? -1 : err < -least ? 1 : 0, go: speed < must, brake: speed > must + 4 }); const act = seen[Math.max(0, seen.length - 1 - n)];
      steer = smoothSteering(steer, act.key, c.speed, DT); const k: Controls = { throttle: act.go ? 1 : 0, brake: act.brake ? 1 : 0, handbrake: 0, steer, shiftUp: false, shiftDown: false }; // the angle grows to the left, the stick to the right
      events.length = 0; v.step(DT, k, events); time += DT; calm -= DT; for (const e of events) if (e.type === 'impact' && e.speed > 3 && calm <= 0) { hits++; calm = 1; }
      const near = c.d >= -road.halfL[at] && c.d <= road.halfR[at]; if (near && !c.upsideDown && c.airTime === 0) resetAt = c.s; if (!near) off += DT;
      if (rescue.step(c, k, road, ground, DT) !== 'no') { resets++; where.push(Math.round(c.s)); v.place(resetAt); rescue.clear(); seen.length = 0; steer = 0; }
    }
    const done = c.s >= road.length; console.log(`${spec.id.padEnd(9)} ${assist}    ${driver.padEnd(8)} ${done ? `${Math.floor(time / 60)}:${(time % 60).toFixed(1).padStart(4, '0')}` : 'never  '}  ${String(done ? awardMedal(time, medals) ?? 'none' : '-').padEnd(8)} ${String(resets).padStart(4)}   ${String(hits).padStart(4)}   ${off.toFixed(0).padStart(4)} s   ${where.slice(0, 12).join(' ')}`);
  }
}
