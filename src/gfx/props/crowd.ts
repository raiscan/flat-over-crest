import type { Ground, VehicleState } from '../../contracts.ts';

/** They run from wherever the car may be within so many seconds. That is enough for a small child in front of a car at 160 km/h. */
export const LOOK_AHEAD = 1.4;
export const CLEARANCE = 4;
// The extra space is for an outstretched arm or a handheld flag.
const BODY_MARGIN = 0.65;
const RUN_SPEED = 5.3;
const WALK_SPEED = 1.4;
const REACTION_PADDING = 1.15;

export const jumpLength = (phase: number) => .42 + phase * .20;

export interface Spectator {
  duty?: import('./fair.ts').Duty;
  point?: number;
  style: number;
  scale: number;
  phase: number;
  act: number;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  head: number;
  look: number;
  stride: number;
  speed: number;
  jump: number;
  hold: number;
  escaping: boolean;
  /** sitting on a step until the action comes near */ sat?: boolean;
  /** seconds until they come back up after the bang */ duck?: number;
  /** the height of whatever they stand on, when it is not the ground. They need not run from there */ floor?: number;
  /** who stands next to them at home, the nearest first, and who else is there now that somebody has run off */ near?: number[]; beside?: number[];
  /** the car they have to keep away from, how far its path is, and the walls and trees next to their place: from here to there and half as thick */ car?: VehicleState | null; clear?: number; walls?: number[][];
  /** how often others have been in their way home. In the end they go first */ tried?: number;
}

const wrap = (a: number) => Math.abs(a) < Math.PI ? a : Math.atan2(Math.sin(a), Math.cos(a));

/** Nobody is where the car is, whatever happens: after a teleport, a sharp reversal, or a push from somebody else. `ahead`: so many seconds of its way belong to it as well. */
export function keepClear(p: Spectator, car: VehicleState, awayX = Math.sin(p.homeYaw), awayZ = Math.cos(p.homeYaw), ahead = 0) {
  const vx = car.vel[0] * ahead, vz = car.vel[2] * ahead, cx = car.pos[0], cz = car.pos[2], safe = CLEARANCE + BODY_MARGIN;
  const t = Math.max(0, Math.min(1, ((p.x - cx) * vx + (p.z - cz) * vz) / Math.max(1e-8, vx * vx + vz * vz)));
  const qx = cx + t * vx, qz = cz + t * vz, x = p.x - qx, z = p.z - qz, gap = Math.hypot(x, z); if (gap >= safe) return false;
  p.x = qx + (gap > .001 ? x / gap : awayX) * (safe + .015); p.z = qz + (gap > .001 ? z / gap : awayZ) * (safe + .015);
  return true;
}

/** Crowd only reads the vehicle. Its render positions never enter sim or collider data. */
export function updateSpectator(p: Spectator, ground: Ground, dt: number, car: VehicleState | null, horn = false) {
  const safe = CLEARANCE + BODY_MARGIN, oldX = p.x, oldZ = p.z;
  let danger = false, awayX = 0, awayZ = 0, distance = Infinity;
  const cx = car?.pos[0] ?? 0, cz = car?.pos[2] ?? 0; let vx = 0, vz = 0, inv = 0;
  if (car && p.floor === undefined) {
    vx = car.vel[0] * LOOK_AHEAD; vz = car.vel[2] * LOOK_AHEAD;
    inv = 1 / Math.max(1e-8, vx * vx + vz * vz);
    const t = Math.max(0, Math.min(1, ((p.x - cx) * vx + (p.z - cz) * vz) * inv));
    awayX = p.x - cx - t * vx; awayZ = p.z - cz - t * vz;
    distance = Math.sqrt(awayX * awayX + awayZ * awayZ);
    danger = distance < safe + REACTION_PADDING; p.clear = distance;
    if (danger) {
      if (distance > 0.01) { awayX /= distance; awayZ /= distance; }
      else {
        // Exactly on the predicted path: pick the side toward the spectator's original bank.
        const x = Math.sin(p.homeYaw), z = Math.cos(p.homeYaw);
        const length = Math.hypot(vx, vz);
        if (length > 0.01) {
          const side = x * vz - z * vx < 0 ? -1 : 1;
          awayX = vz / length * side; awayZ = -vx / length * side;
        } else { awayX = x; awayZ = z; }
      }
      if (!p.escaping && !p.jump) p.jump = .022 - .27 * p.phase;
      p.hold = 0.57 + p.phase * 0.33;
    }
  }

  const homeX = p.homeX - p.x, homeZ = p.homeZ - p.z;
  const fromHome = Math.sqrt(homeX * homeX + homeZ * homeZ);
  let dx = 0, dz = 0;
  if (danger) {
    const run = RUN_SPEED * dt * (0.78 + 0.12 * p.scale + .14 * p.phase), ahead = (awayX * vx + awayZ * vz) * inv;
    let x = awayX, z = awayZ;
    if (ahead > 0) { // to the side, not on ahead of the car
      const side = (awayZ * vx - awayX * vz || Math.cos(p.homeYaw) * vx - Math.sin(p.homeYaw) * vz) < 0 ? -.3 : .3;
      x -= (.85 * vx + vz * side) * ahead; z -= (.85 * vz - vx * side) * ahead;
      const l = 1 / Math.sqrt(x * x + z * z); x *= l; z *= l;
    }
    dx = x * run; dz = z * run;
  } else if (p.hold <= 0 && fromHome > 0) {
    const step = WALK_SPEED * dt * (0.86 + 0.14 * p.scale);
    const walk = Math.min(fromHome, step) / fromHome;
    dx = homeX * walk; dz = homeZ * walk;
    if (step >= fromHome) { p.x = p.homeX; p.z = p.homeZ; dx = 0; dz = 0; }
  }
  p.x += dx; p.z += dz;
  // Their own legs take them out of its way. When a car turns up in a picture that stands still they are out of its whole way at once; whoever was running already stays put in one.
  p.car = car && p.floor === undefined && distance < safe + REACTION_PADDING + 0.5 ? car : null;
  if (p.car) keepClear(p, p.car, awayX, awayZ, dt || p.escaping ? 0 : LOOK_AHEAD);

  p.escaping = danger;
  p.hold = Math.max(0, p.hold - dt);
  if (p.jump !== 0) p.jump = p.jump + dt < jumpLength(p.phase) ? p.jump + dt : 0;
  const speed = dt > 0 ? Math.sqrt(dx * dx + dz * dz) / dt : 0;
  p.speed += (speed - p.speed) * Math.min(1, dt * (speed > p.speed ? 12 : 8));
  p.stride += p.speed * dt * (p.speed > 2 ? 5.5 : 6.1);
  if (oldX !== p.x || oldZ !== p.z) p.y = p.floor ?? ground.height(p.x, p.z);
  const carDist = car ? Math.sqrt((cx - p.x) ** 2 + (cz - p.z) ** 2) : Infinity;
  // They love the horn: up in the air, one after the other, for as long as it sounds.
  let called = horn && carDist < 62;
  if (p.duck) {
    p.duck = danger ? 0 : Math.max(0, p.duck - dt);
    called = !p.duck && !danger;
  }
  if (called && !p.jump && !p.escaping) p.jump = .02 - .5 * ((p.phase * 7.3 + p.stride * .37 + p.look) % 1);
  const cheer = called ? 1 : Math.max(0, Math.min(1, (48 - carDist) / 34));
  p.look += (cheer - p.look) * Math.min(1, dt * 5);
  const toCar = carDist > 0.1 && carDist < 55 ? Math.atan2(p.x - cx, p.z - cz) : p.homeYaw;
  const travelYaw = speed > 0.2 ? Math.atan2(-dx, -dz) : p.homeYaw + wrap(toCar - p.homeYaw) * 0.49;
  p.yaw += wrap(travelYaw - p.yaw) * Math.min(1, dt * (danger ? 12 : 5));
  const aim = Math.max(-1.16, Math.min(1.16, wrap(toCar - p.yaw)));
  p.head += (aim - p.head) * Math.min(1, dt * 8);
}
