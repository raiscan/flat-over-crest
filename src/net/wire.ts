/** One car as numbers for the line: 5 whole numbers in front (what it is, signals, which race, how often it was put somewhere else, how many were sent before it), the moment, then the state. */
import type { VehicleState } from '../contracts.ts';
import { CAR_FLOATS, packCar, unpackCar } from '../game/pose.ts';

export const POSE_BYTES = 8 + 8 + CAR_FLOATS * 4;
export const Signal = { Horn: 1, Lamps: 2, Brake: 4, Reverse: 8, Finished: 16, Cheer: 32 } as const;
export interface PoseHead { /** ms on the table's clock */ at: number; race: number; signals: number; /** changes when the car jumps: put back on the road */ jump: number; /** counts what was sent, 0 to 65535 and round again */ no: number }

const KIND = 78;
/** no car is further away, faster (m/s) or turns quicker (rad/s) */ const FAR = 1e5, FAST = 300, ROUND = 100;
export function writePose(head: PoseHead, car: VehicleState, buffer = new ArrayBuffer(POSE_BYTES)): ArrayBuffer {
  const v = new DataView(buffer);
  v.setUint8(0, KIND); v.setUint8(1, head.signals); v.setUint16(2, head.race & 0xffff, true); v.setUint16(4, head.jump & 0xffff, true); v.setUint16(6, head.no & 0xffff, true);
  v.setFloat64(8, head.at, true);
  packCar(new Float32Array(buffer, 16, CAR_FLOATS), 0, car);
  return buffer;
}
/** false when these bytes are not a car, or one that cannot be: whoever sends them may be a stranger */
export function readPose(buffer: ArrayBuffer, head: PoseHead, car: VehicleState): boolean {
  if (buffer.byteLength !== POSE_BYTES) return false;
  const v = new DataView(buffer), numbers = new Float32Array(buffer, 16, CAR_FLOATS);
  if (v.getUint8(0) !== KIND || !Number.isFinite(head.at = v.getFloat64(8, true))) return false;
  for (const x of numbers) if (!Number.isFinite(x)) return false;
  head.signals = v.getUint8(1); head.race = v.getUint16(2, true); head.jump = v.getUint16(4, true); head.no = v.getUint16(6, true);
  unpackCar(numbers, 0, car); const { pos, vel, angVel, quat: [x, y, z, w] } = car, turn = Math.hypot(x, y, z, w);
  for (let i = 0; i < 3; i++) if (Math.abs(pos[i]!) > FAR || Math.abs(vel[i]!) > FAST || Math.abs(angVel[i]!) > ROUND) return false;
  return turn > 0.9 && turn < 1.1;
}
