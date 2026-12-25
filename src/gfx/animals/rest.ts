import type { StageData, VehicleState } from '../../contracts.ts';
import { makeAnimal, type Animal } from './mind.ts';
import type { Species } from './species.ts';

/**
 * Animals that stay where the generator put them: lions asleep on a rock, hippos in their pool, crocodiles on the bank. They do not walk and nothing frightens them;
 * they notice the car, lift their heads, and go back to what they were doing. Placed as props called 'beast:<name>' (src/stage/place/safari.ts).
 */
const BEAST = 'beast:';
/** height of the water above a hippo's feet: back, eyes, ears and nostrils are out of it (art/place_savanna/beasts.py) */
const AFLOAT = 1.22;
export const resting = (k: Species) => k.feed === 'doze' || k.feed === 'wallow' || k.feed === 'bask';

export function restingOn(stage: StageData, species: Record<string, Species>, known: (name: string) => boolean): Animal[] {
  const out: Animal[] = [];
  for (const p of stage.props) {
    if (!p.type.startsWith(BEAST)) continue; const name = p.type.slice(BEAST.length), k = species[name]; if (!k || !known(name)) continue;
    const a = makeAnimal(k, p.seed ?? 0, p.x, p.z, p.yaw, [p.x, p.z], k.feed === 'wallow' ? p.y : NaN); a.y = k.feed === 'wallow' ? p.y - AFLOAT * a.scale : p.y; [a.sx, a.sz] = p.path ? [p.path[0], p.path[1]] : [0, 0];
    a.settled = true; a.act = 1; a.feed = (a.seed % 10) / 10 < k.hungry ? 1 : 0; out.push(a);
  }
  return out;
}

/** seconds of what a crocodile does when somebody honks: open, clap, open, clap */ const CLAPS = 1.5;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** in place of live(): it looks up when the car is near or somebody honks, and lays its head down again long after that */
export function rest(a: Animal, dt: number, car: VehicleState | null, horn: boolean) {
  const k = a.kind; let far = 1e9; if (car) { const dx = a.x - car.pos[0], dz = a.z - car.pos[2]; far = Math.hypot(dx, dz); const aim = Math.max(-k.turn, Math.min(k.turn, wrap(Math.atan2(dx, dz) - a.yaw))); if (far < 110) { a.aim += (aim - a.aim) * Math.min(1, dt * 2.6); a.lift = Math.atan2(car.pos[1] - a.y - 1, far); } }
  if (horn && far < 90) a.hold = 5 + a.seed % 4; else if (far < 48 + a.seed % 23) a.hold = Math.max(a.hold, 2.5 + a.seed % 3); a.hold = Math.max(0, a.hold - dt); // not all of them bother, and none is in a hurry
  const seen = a.hold > 0 && (a.seed % 7 > 1 || horn) ? 1 : 0; a.look += (seen - a.look) * Math.min(1, dt * (seen ? 2.2 : 0.5));
  a.wait -= dt; if (a.wait <= 0) { a.turn++; a.act = (a.seed + a.turn * 7) % 10 < k.hungry * 10 ? 1 : 0; a.wait = 7 + (a.seed + a.turn * 13) % 12; }
  const down = a.act === 1 && a.look < 0.3 ? 1 : 0; a.feed += Math.max(-0.45 * dt, Math.min(0.28 * dt, down - a.feed)); a.speed = 0; a.escaping = false;
  // a crocodile opens its mouth when it hears somebody coming, and shuts it with a clap when they are level with it; all of them together when somebody honks
  if (k.feed === 'bask') {
    if (horn && far < 130 && a.horn <= 0) a.horn = CLAPS + (a.seed % 6) * 0.03; const was = a.horn; a.horn = Math.max(0, a.horn - dt);
    const beat = CLAPS - a.horn, wide = a.horn > 0 ? beat < 0.55 || beat > 0.75 && beat < 1.25 ? 1 : 0 : far < 74 + a.seed % 20 && far > 17 + a.seed % 9 ? 1 : 0, before = a.fright;
    a.fright += Math.max(-11 * dt, Math.min((was > 0 ? 3.4 : 0.7 + (a.seed % 5) * 0.12) * dt, wide - a.fright)); if (before > 0 && a.fright <= 0) a.shut = true;
  }
  // a hippo is gone under water long before anything can come near it
  if (k.feed === 'wallow') a.fright += ((far < 24 ? 1 : 0) - a.fright) * Math.min(1, dt * (far < 24 ? 4 : 0.35));
}

type Turn = (bone: number, pitch: number, yaw: number, roll: number) => void;
/** bones as in pose.ts: 0 body, 1-3 neck and head, 4 jaw, 5 6 ears, 7 8 tail, 9-20 legs. Returns how far the whole animal is raised */
export function restPose(turn: Turn, a: Animal, t: number, own: number): number {
  const look = a.look, aim = a.aim * look, idle = 1 - look, about = Math.sin(t * 0.19 + own * 7) * 0.8 + Math.sin(t * 0.47) * 0.2, flick = (o: number) => { const q = (t * 0.40 + o) % 3.4; return q < 0.30 ? Math.sin(q / 0.30 * 9.42) * 0.5 : 0; };
  let up = 0;
  if (a.kind.feed === 'bask') { // the lower jaw stays on the ground, so it is the head that goes up; otherwise it lies like a log, and only the tip of its tail is awake
    const q = a.fright, wide = q * q * (3 - 2 * q), yawn = Math.max(wide, Math.max(0, Math.sin(t * 0.09 + own * 17) - 0.93) / 0.07 * 0.7), tail = Math.sin(t * 0.8 + own * 5) * Math.max(0, Math.sin(t * 0.17 + own * 11));
    turn(0, 0, 0, 0.012 * Math.sin(t * 0.7 + own * 4)); turn(1, 0.10 * yawn, aim * 0.4, 0); turn(2, 0.12 * yawn, aim * 0.4, 0); turn(3, 0.30 * yawn, aim * 0.2, 0); turn(4, -0.62 * yawn, 0, 0); turn(5, 0, 0, 0); turn(6, 0, 0, 0); turn(7, 0, 0.10 * tail, 0); turn(8, 0, 0.32 * tail + 0.10 * Math.sin(t * 0.8 + own * 5 - 1.1), 0);
    for (let n = 9; n < 24; n++) turn(n, 0, 0, 0); return 0.008 * Math.sin(t * 1.0 + own * 9);
  }
  if (a.kind.feed === 'wallow') {
    // breathes, sinks until only the eyes are left, comes up again
    const under = Math.max(0, Math.sin(t * 0.13 + own * 12) - 0.72) / 0.28 * idle, ear = (o: number) => { const q = (t * 0.7 + o) % 4.2; return q < 0.5 ? Math.sin(q / 0.5 * 25) * 0.6 : 0; }; up = 0.018 * Math.sin(t * 0.9 + own * 9) - 0.16 * under * under * (3 - 2 * under);
    turn(0, 0.012 * Math.sin(t * 0.6 + own * 4), 0, 0.010 * Math.sin(t * 0.43)); turn(1, 0.03 * look, aim * 0.35 + 0.10 * about * idle, 0); turn(2, 0.03 * look, aim * 0.30 + 0.10 * about * idle, 0); turn(3, 0.05 * look + 0.02 * Math.sin(t * 0.7), aim * 0.30, 0); turn(4, 0, 0, 0);
    turn(5, 0, ear(own * 5), 0); turn(6, 0, -ear(own * 5 + 0.08), 0); turn(7, 0, 0, 0); turn(8, 0, 0, 0); for (let n = 9; n < 24; n++) turn(n, 0, 0, 0); return up - 1.5 * a.fright;
  }
  // head on the forepaws, eyes shut; a yawn on the way down
  const f = a.feed * (1 - look), down = f * f * (3 - 2 * f), breath = Math.sin(t * 1.15 + own * 5) * 0.010, yawn = Math.max(0, Math.sin(t * 0.105 + own * 17) - 0.965) / 0.035 * idle * (1 - down);
  turn(0, 0, 0, 0.35 * breath); turn(1, -1.00 * down + 0.04 * look + breath, aim * 0.34 + 0.18 * about * idle * (1 - down), 0); turn(2, -0.52 * down + 0.05 * look, aim * 0.30 + 0.12 * about * idle * (1 - down), 0.05 * down * (own > 0.5 ? 1 : -1));
  turn(3, 1.30 * down + a.lift * look * 0.5 + 0.30 * yawn - breath, aim * 0.36 + 0.22 * about * idle * (1 - down), 0.10 * down * (own > 0.5 ? 1 : -1)); turn(4, -0.55 * yawn, 0, 0);
  turn(5, 0.10 * look, flick(own * 3), -0.05 * down); turn(6, 0.10 * look, -flick(own * 7 + 1.1), 0.05 * down);
  // the tail lies on the rock; its end beats now and then
  const beat = Math.max(0, Math.sin(t * 0.27 + own * 11) - 0.35), q = Math.sin(t * 2.3 + own * 3) * beat; turn(7, 0, 0.10 * q, 0); turn(8, 0.18 * Math.max(0, q), 0.45 * q, 0); for (let n = 9; n < 24; n++) turn(n, 0, 0, 0); return up;
}
