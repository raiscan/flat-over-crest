import { Hit, Surface } from '../../src/contracts';
import type { AudioFrame, SimEvent, WheelState } from '../../src/contracts';

function wheel(): WheelState {
  return {
    steer: 0, spin: 0, spinRate: 0, travel: 0, contact: true, surface: Surface.Gravel,
    wet: 0.28, load: 3060, slipLong: 0, slipLat: 0, px: 0, py: 0, pz: 0,
  };
}

export const drive: AudioFrame = {
  car: {
    pos: [0, 0, 0], quat: [0, 0, 0, 1], vel: [0, 0, 0], angVel: [0, 0, 0],
    wheels: [wheel(), wheel(), wheel(), wheel()], speed: 0, rpm: 1010, throttle: 0,
    brake: 0, handbrake: 0, boost: 0, limiter: false, gear: 1, shifting: false,
    airTime: 0, upsideDown: false, handwheel: 0, s: 0, d: 0,
  },
  camera: { pos: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], vel: [0, 0, 0], mode: 'cockpit' },
  place: 'glen', rain: 0.28, wind: 0.24, forest: 0.83, crowdDistance: 18,
  crowd: 0.45, horn: false, paused: false,
};

interface Section {
  end: number;
  gear: number;
  rpm: [number, number];
  speed: [number, number];
  pedal: number;
}

const sections: Section[] = [
  { end: 2.2, gear: 1, rpm: [1050, 3150], speed: [0, 0], pedal: 0.29 },
  { end: 4.7, gear: 1, rpm: [3600, 7700], speed: [0, 16], pedal: 0.92 },
  { end: 7.9, gear: 2, rpm: [4700, 7580], speed: [16, 25], pedal: 0.97 },
  { end: 11.3, gear: 3, rpm: [5150, 7520], speed: [25, 35], pedal: 0.93 },
  { end: 14.8, gear: 4, rpm: [5300, 7550], speed: [35, 45], pedal: 0.93 },
  { end: 16.4, gear: 3, rpm: [6660, 4310], speed: [45, 27], pedal: 0.08 },
  { end: 19.3, gear: 3, rpm: [4310, 7420], speed: [27, 36], pedal: 0.90 },
  { end: 23.9, gear: 4, rpm: [5310, 7510], speed: [36, 45], pedal: 0.96 },
  { end: 27.1, gear: 5, rpm: [5660, 7010], speed: [45, 52], pedal: 0.88 },
  { end: 29.2, gear: 4, rpm: [7290, 4770], speed: [52, 32], pedal: 0.05 },
  { end: 31.7, gear: 3, rpm: [5290, 6880], speed: [32, 35], pedal: 0.64 },
  { end: 34.8, gear: 4, rpm: [5470, 7130], speed: [35, 44], pedal: 0.82 },
  { end: 36.1, gear: 3, rpm: [5550, 3960], speed: [44, 27], pedal: 0.12 },
  { end: 39.9, gear: 2, rpm: [5090, 7270], speed: [23, 28], pedal: 0.73 },
  { end: 43.5, gear: 3, rpm: [4930, 7660], speed: [28, 39], pedal: 0.92 },
  { end: 47.6, gear: 4, rpm: [5530, 7480], speed: [39, 46], pedal: 0.94 },
  { end: 50.9, gear: 5, rpm: [5870, 7330], speed: [46, 56], pedal: 0.94 },
  { end: 53.1, gear: 4, rpm: [6960, 4360], speed: [56, 31], pedal: 0.07 },
  { end: 56.5, gear: 3, rpm: [4550, 7020], speed: [31, 39], pedal: 0.87 },
  { end: 58.6, gear: 4, rpm: [5600, 6380], speed: [39, 44], pedal: 0.68 },
  { end: 60.1, gear: 4, rpm: [6380, 3080], speed: [44, 20], pedal: 0.04 },
];

export const calls: ReadonlyArray<readonly [time: number, ids: string[], urgent?: boolean]> = [
  [0.24, ['goodluck']],
  [2.16, ['go'], true],
  [6.7, ['right5', 'long', '100']],
  [10.08, ['left4', 'tightens', '50', 'into', 'right3']],
  [17.2, ['overcrest', 'into', 'dip', '80']],
  [19.32, ['caution', 'bigjump', '150']],
  [25.2, ['left4', 'overcrest', 'water', 'dontcut']],
  [31.62, ['splitup']],
  [33.68, ['right2', 'tightens', 'into', 'hairpinleft']],
  [37.72, ['praise2', 'left3', 'opens', '80']],
  [41.35, ['right6', 'long', '200']],
  [51.25, ['lastcorner', 'left3', 'dontcut'], true],
  [57.2, ['finish']],
];

export const timedEvents: ReadonlyArray<readonly [number, SimEvent]> = [
  [14.93, { type: 'backfire' }],
  [15.04, { type: 'backfire' }],
  [21.63, { type: 'land', speed: 7.2 }],
  [27.27, { type: 'backfire' }],
  [30.06, { type: 'splash', size: 0.92, pos: [0, 0, -860] }],
  [34.93, { type: 'backfire' }],
  [36.29, { type: 'scrape', surface: Surface.Forest, speed: 9, pos: [2, 0, -1100] }],
  [36.62, { type: 'impact', kind: Hit.Bush, speed: 4.9, pos: [2, 0, -1100], normal: [-1, 0, 0] }],
  [51, { type: 'backfire' }],
];

export function moveCar(time: number, dt: number): number {
  const { car, camera } = drive;
  let index = 0;
  while (index < sections.length - 1 && time > sections[index].end) index++;
  const leg = sections[index];
  const start = sections[index - 1]?.end ?? 0;
  const p = (time - start) / (leg.end - start);
  const legRPM = leg.rpm[0] + (leg.rpm[1] - leg.rpm[0]) * p;
  const shifting = index > 1 && leg.gear !== sections[index - 1].gear && time - start < 0.088;
  const previous = car.gear;
  const corner = time > 14.85 && time < 17 || time > 34.9 && time < 38 ||
    time > 51.05 && time < 54.1;
  const slide = corner ? 0.72 + Math.sin(time * 3.8) * 0.22 : 0.04;
  const wet = time > 29.4 && time < 30.5;
  const airborne = time > 20.82 && time < 21.63;
  const nearFinish = Math.max(0, 1 - Math.abs(time - 57) / 5);
  const drivePedal = leg.pedal + Math.sin(5.4 * time) * 0.045;
  car.speed = leg.speed[0] + (leg.speed[1] - leg.speed[0]) * p;
  car.gear = leg.gear;
  car.rpm = legRPM + Math.sin(time * 33) * (corner ? 92 : airborne ? 122 : 24);
  car.throttle = shifting ? 0.1 : drivePedal;
  car.brake = leg.pedal < 0.2 ? 0.68 : 0;
  car.boost += (Math.max(0, drivePedal * 1.1 - 0.11) - car.boost) * (leg.pedal < 0.2 ? 0.12 : 0.045);
  car.limiter = time > 4.45 && time < 4.69;
  car.shifting = shifting;
  car.handbrake = time > 36.15 && time < 36.55 ? 0.83 : 0;
  car.airTime = airborne ? time - 20.82 : 0;
  car.s += car.speed * dt;
  car.d = corner ? Math.sin(time * 2) * 1.7 : 0.1;
  car.pos[0] = car.d;
  car.pos[1] = airborne ? Math.sin((time - 20.82) * Math.PI / 0.81) : 0;
  car.pos[2] = -car.s;
  car.vel[0] = car.d;
  car.vel[2] = -car.speed;
  for (let i = 0; i < 4; i++) {
    const wheel = car.wheels[i];
    wheel.contact = !airborne;
    wheel.load = 3100 + Math.sin(time * 19 + i) * 650;
    wheel.surface = wet ? Surface.Water : corner ? Surface.LooseGravel : Surface.Gravel;
    wheel.wet = wet ? 1 : 0.22;
    wheel.slipLat = slide * (8.7 + i * 0.3);
    wheel.slipLong = slide * 3 + (shifting ? 1.6 : 0.1);
  }
  const trackside = time > 44.8 && time < 48.85;
  camera.mode = trackside ? 'replay' : time > 39.4 && time < 44.8 ? 'bonnet' :
    time >= 48.85 ? 'chase' : 'cockpit';
  camera.pos[0] = trackside ? 7 : 0;
  camera.pos[1] = trackside ? 1.5 : 0.94;
  camera.pos[2] = trackside ? -1503 : car.pos[2] + (camera.mode === 'chase' ? 6 : 0);
  if (trackside) {
    camera.forward[0] = -0.83;
    camera.forward[2] = -0.56;
  } else {
    camera.forward[0] = 0;
    camera.forward[2] = -1;
  }
  camera.vel[2] = trackside ? 0 : -car.speed;
  drive.rain = time > 26 && time < 39 ? 0.65 : 0.22;
  drive.crowdDistance = Math.min(100, (1 - nearFinish) * 100 + 6);
  drive.crowd = nearFinish * 0.87;
  return previous;
}
