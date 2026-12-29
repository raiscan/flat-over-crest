/** One car as numbers for the line: 4 whole numbers in front (what it is, which race, signals, how often it was put somewhere else), the moment, then the state. */
import type { VehicleState } from '../contracts.ts';
import { CAR_FLOATS, packCar, unpackCar } from '../game/pose.ts';

export const POSE_BYTES = 8 + 8 + CAR_FLOATS * 4;
export const Signal = { Horn: 1, Lamps: 2, Brake: 4, Reverse: 8, Finished: 16, Cheer: 32 } as const;
export interface PoseHead { /** ms on the table's clock */ at: number; race: number; signals: number; /** changes when the car jumps: put back on the road */ jump: number }

const KIND = 77;
export function writePose(head: PoseHead, car: VehicleState, buffer = new ArrayBuffer(POSE_BYTES)): ArrayBuffer {
  const v = new DataView(buffer);
  v.setUint8(0, KIND); v.setUint8(1, head.signals); v.setUint16(2, head.race & 0xffff, true); v.setUint32(4, head.jump >>> 0, true);
  v.setFloat64(8, head.at, true);
  packCar(new Float32Array(buffer, 16, CAR_FLOATS), 0, car);
  return buffer;
}
/** false when these bytes are not a car */
export function readPose(buffer: ArrayBuffer, head: PoseHead, car: VehicleState): boolean {
  if (buffer.byteLength !== POSE_BYTES) return false;
  const v = new DataView(buffer), numbers = new Float32Array(buffer, 16, CAR_FLOATS);
  if (v.getUint8(0) !== KIND || !Number.isFinite(head.at = v.getFloat64(8, true))) return false;
  for (const x of numbers) if (!Number.isFinite(x)) return false;
  head.signals = v.getUint8(1); head.race = v.getUint16(2, true); head.jump = v.getUint32(4, true);
  unpackCar(numbers, 0, car);
  return true;
}
