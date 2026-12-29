/** One count is both feet of one runner. Nothing wraps on the tape. */
import type { VehicleState } from '../contracts.ts';
import { lerp, smoothstep } from './mathx.ts';

export const AGAIN = 12, DASH = 3;
export const sprinting = (car: VehicleState) => car.gear > 0 && (car.shed?.[0] ?? 1) < DASH / AGAIN;
export const stride = (speed: number) => speed < 0 ? .68 : lerp(1.32, 2.46, smoothstep(3, 10, speed));
/** Almost a quarter turn out until they have agreed who goes first. Leave a little daylight between the heels at full tilt. */
export const partner = (pace: number) => .23 * (1 - smoothstep(2.8, 6.8, pace)) + .12 * smoothstep(13, 24, pace);
export const paceOf = (car: VehicleState) => Math.max(Math.abs(car.speed), 31 * (car.shed?.[3] ?? 0), sprinting(car) && car.throttle > .1 ? 35 : 0);
