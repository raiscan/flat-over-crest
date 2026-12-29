/** Keep the village in sight beyond the drop. At the chalk, swing out past a shoulder to watch the catch. */
import type { Ground, Vec3, VehicleState } from '../contracts.ts';
import type { CheeseFrame } from '../shared/cheese.ts';
import { landing, slide } from '../shared/climb.ts';
import { lerp, smoothstep } from '../shared/mathx.ts';

export function follow(race: CheeseFrame, car: VehicleState, ground: Ground, arm: Vec3, aim: Vec3, far: boolean, back: boolean) {
  const t = car.shed?.[1] ?? 0, fallen = Math.max(0, t);
  const after = Math.max(0, (race.tick - race.finish) / 120), catchUp = smoothstep(.02, 2.62, after);
  const speed = smoothstep(5, 33, car.speed), p = car.pos, side = race.side;
  let x = p[0], y = p[1], z = p[2];
  if (fallen && car.shed) {
    const hold = smoothstep(.23, 1.38, fallen);
    const px = landing('cheese', car.shed[2], car.shed[3], fallen), pz = slide(car.shed[3], fallen);
    x = lerp(x, px, hold); y = lerp(y, ground.height(px, pz), hold); z = lerp(z, pz, hold);
  }
  const behind = Math.atan2(car.vel[0], Math.max(2, car.vel[2]));
  // A rider who slid home can be a whole bike length from the bars. Frame the two finishers themselves.
  const winner = race.winner < 0 ? null : race.wheels[race.winner];
  const close = winner ? smoothstep(1.5, 2.48, after) : 0;
  const apart = winner ? lerp(1.12 * catchUp * side, .52 * (winner.x - x), close) : 0;
  if (winner) z += close * .5 * (winner.z - z);
  const angle = back ? 0 : Math.PI + .72 * behind + (.17 - .19 * speed) * (1 - catchUp) - side * 2.71 * catchUp;
  const away = lerp(far ? 8.3 : 5.2, winner ? 5.21 : 4.27, catchUp);
  arm[0] = x + apart + Math.sin(angle) * away; arm[2] = z + Math.cos(angle) * away;
  const rise = Math.max(0, ground.height(arm[0], arm[2]) - y);
  // Swing over the shoulders of the catching party. Look down a little more at a rider who slid home.
  const over = !back && winner ? catchUp * (11.4 * (1 - catchUp) + (fallen ? 1.21 : 0)) : 0;
  arm[1] = y + rise + over + lerp(back ? 1.6 : far ? 4.7 : 3.51, 1.85, catchUp);
  const dx = Math.sin(behind), dz = Math.cos(behind), ahead = 12;
  const slope = (ground.height(x + dx * ahead, z + dz * ahead) - y) / ahead;
  aim[0] = x + apart + 3.4 * dx * (1 - catchUp); aim[2] = z + (back ? -1 : 3.4 * dz) * (1 - catchUp);
  aim[1] = y + lerp(back ? 1.65 : 1.83 + 1.9 * slope, 1.16, catchUp);
  return lerp((far ? 56 : 62) + 10 * speed, 46, catchUp);
}
