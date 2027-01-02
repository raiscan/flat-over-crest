import { Bend, listen, type BodySound, type Steps } from '../shared/monster-sound.ts';
import { bodyNoise, hornGain } from './monster.ts';
import { knockSpeed } from '../shared/monster-impact.ts';
import { monster } from '../shared/monsters.ts';
import { Hit, isDragster, type AudioFrame, type CoDriverId, type Dragster, type GarageBike, type HornKind, type ShedCar, type SimEvent, type Trick, type Vec3, type VehicleState } from '../contracts';
import { frameOf } from '../shared/bikes';
import { sound, type Noise } from './foley';
import { pedalState } from '../shared/secondwind';
import { Valve } from './secondwind';
import { beds, Footsteps } from './footsteps';
import { Passenger } from './onesies';
import type { Horn } from './horn';
import type { AudioLibrary } from './library';
import { clamp, gain, panAt, steer } from './nodes';

// The first half of the crowd bed is people waiting. Start each cheer just before a different burst of applause.
const cheerAt = [4.09, 5.08, 4.63, 5.48];
const squeeze = [0, -49, 28, -21];
/** what the horn does as well; on a bike from the garage it is only a horn */
const button: Partial<Record<ShedCar | GarageBike | Dragster, Trick>> = { runnerbean: 'mop', royal: 'lean', potato: 'bounce', fishtank: 'fire', puddle: 'wheelie', margherita: 'pizza', longweekend: 'notch', fullenglish: 'sizzle', boilwash: 'spin', kettle: 'whistle', sidekick: 'push', piggyback: 'fly', dafter: 'steam', marketday: 'toss', greatgrandad: 'cap', centopiedi: 'wave', soupkitchen: 'dinner',
  soletrader: 'dash', collie: 'fetch', buspass: 'hare', stilts: 'jack', pogo: 'rearup', sixpence: 'crab' };
/** what is heard once the parachute has opened, and how loud: a book is shut, a ball bounces, elastic, and something in a frying pan */
const cloth: Record<Dragster, readonly [Noise, number]> = { longstory: ['page', 2.9], flipflop: ['ball', .85], shedload: ['twang', 1], earlyriser: ['sizzle', 1.9] };
// Use idle time in the garage and on the start line. A tap before then can still make its own sound immediately.
const dressed = ['call', 'fly', 'grunt', 'squeak', 'mount'] as const;
const loose: Record<ShedCar | GarageBike | Dragster, Noise[]> = {
  longstory: ['chute', 'page'], flipflop: ['chute', 'ball'], shedload: ['chute', 'twang'], earlyriser: ['chute', 'sizzle'],
  runnerbean: ['mop', 'twang', 'tip', 'wheel', 'bucket'], royal: ['lean', 'tip', 'wheel', 'right', 'chatter'],
  potato: ['pull', 'bounce', 'cups', 'recline', 'feathers', 'chatter', 'bravo'], fishtank: ['fire', 'slosh', 'slap', 'blub'],
  puddle: ['wheelie', 'thump', 'fall', 'mount', 'bravo', 'chatter'], margherita: ['pizza', 'fall', 'mount', 'chatter'],
  longweekend: ['notch', 'fall', 'mount', 'chatter'],
  fullenglish: ['sizzle', 'fall', 'mount', 'chatter'],
  boilwash: ['spin', 'fall', 'mount', 'chatter'],
  secondwind: ['fall', 'mount', 'pump', 'creak'],
  kettle: ['whistle', 'fall', 'mount', 'chatter'],
  billycan: ['fall', 'mount', 'chatter'], conker: ['fall', 'mount', 'chatter'], mousetrap: ['fall', 'mount', 'chatter'], lighthouse: ['fall', 'mount', 'chatter'], elbows: ['fall', 'mount', 'chatter'], carryon: ['fall', 'mount', 'chatter'], organetto: ['fall', 'mount', 'chatter'], teaspoon: ['fall', 'mount', 'chatter'], toaster: ['fall', 'mount', 'chatter'], settee: ['fall', 'mount', 'chatter'], tembo: ['fall', 'mount', 'chatter'], tabby: ['fall', 'mount', 'chatter'], carousel: ['fall', 'mount', 'chatter'], piggyback: ['fly', 'grunt', 'squeak', 'mount'],
  sidekick: ['push', 'sprint', 'fall', 'mount', 'page', 'lean', 'right', 'chatter'],
  buspass: ['hare', 'fall', 'mount', 'chatter'],
  collie: ['fetch', 'fall', 'mount', 'chatter'],
  bog: ['fall', 'mount', 'chatter'],
  six: ['fall', 'mount', 'chatter'],
  candles: ['fall', 'mount', 'chatter'],
  stilts: ['jack', 'wallop'], pogo: ['rearup', 'wallop'], sixpence: ['crab', 'wallop'],
  dafter: ['steam', 'chatter'], marketday: ['toss', 'chatter'], greatgrandad: ['cap', 'chatter'], centopiedi: ['wave', 'chatter'], soupkitchen: ['dinner', 'chatter', 'cups'],
  soletrader: ['pat', 'pebbles', 'bog', 'paddle', 'powder', 'pant', 'cool', 'dash', 'chatter'],
};

interface Bed { player: AudioBufferSourceNode; volume: GainNode }
interface Spot extends Bed { pan: StereoPannerNode; at: Vec3; amount: number }

/** One per machine, silent while parked. The horn already knows about the two hills and the glass of the cabin. */
export class ShedSound {
  private readonly pan: StereoPannerNode;
  private readonly out: GainNode;
  private readonly beds: Bed[] = [];
  private readonly spots: Spot[] = [];
  private readonly passenger?: Passenger;
  private readonly feet?: Footsteps;
  private readonly takes = new Map<Noise | 'call' | 'crowd', number>();
  private nextCall = 0;
  private hornLevel?: number;
  private readonly live = new Set<AudioBufferSourceNode>();
  private frame?: AudioFrame;
  private last = -1;
  private pitch = 1;
  private held = false;
  private toot = 0;
  private tapped = -1;
  private bearing = 0; private bend = new Bend();
  private machine?: VehicleState;
  private lifted = false;
  private canopy = false;
  private vertical = 0;
  private rattle = 0;
  private knock = 0;
  private crash = 0;
  private bravo = 0;
  private wheel?: AudioBufferSourceNode;
  private warming?: number;
  private preview?: GainNode;
  private valve?: Valve;
  private pedal = 0;

  constructor(
    private readonly id: ShedCar | GarageBike | Dragster, private readonly ctx: BaseAudioContext, private readonly horn: Horn, private readonly library: AudioLibrary,
    private readonly hills = horn, readonly mate: CoDriverId = 'rory', readonly shell?: BodySound,
  ) {
    this.pan = ctx.createStereoPanner();
    horn.carry(this.pan);
    this.out = gain(ctx, this.pan);
    if (id === 'fishtank') {
      this.loop('track', -.32); this.loop('crawl', -.32);
      this.loop('track', .32); this.loop('crawl', .32);
      this.loop('squeal'); this.loop('turret');
    } else if (id === 'soletrader') {
      for (const name of beds) this.loop(name);
      const ears = [.26, -.26].map(side => { const pan = ctx.createStereoPanner(); pan.pan.value = side; pan.connect(this.out); return pan; });
      this.feet = new Footsteps((name, at, loud, pitch, side) => {
        const step = this.play(name, at, loud, undefined, undefined, ears[side]);
        if (step) step.playbackRate.value = this.pitch * pitch;
      }, this.roll.bind(this));
    } else if (id === 'piggyback') {
      if (mate !== 'rory') this.passenger = new Passenger(ctx, mate);
      this.loop('tread'); this.loop('scrape'); this.loop('flap');
    } else if (id === 'secondwind') {
      this.valve = new Valve(ctx); this.loop('chain'); this.loop('squeal');
    } else if (isDragster(id)) this.loop('flap');
    else if (id === 'potato' || id === 'sidekick' || frameOf(id)?.chain) this.loop('chain');
    else if (id === 'royal') this.loop('door');
    else if (monster(id)) { this.loop('turret'); if (shell?.jet) this.loop('burner'); }
    if (typeof requestIdleCallback === 'function') {
      const wanted = this.passenger ? dressed : loose[id]; let i = 0;
      const next = () => {
        this.noise(wanted[i % wanted.length], Math.floor(i / wanted.length));
        this.warming = ++i < 4 * wanted.length ? requestIdleCallback(next) : undefined;
      };
      this.warming = requestIdleCallback(next);
    }
  }

  private noise(name: Noise | 'call', take: number) {
    if (name === 'call') return this.passenger?.get(name, take);
    if (this.passenger && (name === 'fly' || name === 'grunt' || name === 'squeak' || name === 'flap')) return this.passenger.get(name, take);
    return sound(this.ctx, name, take);
  }

  private loop(name: Noise, side = 0) {
    const player = this.ctx.createBufferSource(), volume = this.ctx.createGain();
    player.buffer = this.noise(name, 0)!; player.loop = true;
    volume.gain.value = 0; player.connect(volume);
    if (side) {
      const pan = this.ctx.createStereoPanner(); pan.pan.value = side; volume.connect(pan).connect(this.out);
    } else volume.connect(this.out);
    player.start(0, side > 0 ? .368 : 0);
    this.beds.push({ player, volume });
  }

  private roll(which: number, speed: number, loud: number, time: number) {
    const bed = this.beds[which];
    steer(bed.volume.gain, loud, time, .031, .001);
    if (loud) steer(bed.player.playbackRate, clamp(speed * this.pitch, .13, 4.8), time, .026);
  }

  /** At a walking pace the clanks are further apart but the iron still rings high. Crossfade two pitches of the same belt. */
  private belt(i: number, speed: number, ground: number, time: number) {
    const run = clamp((speed - 2.7) / 2.2), loud = clamp(speed * 1.5) * (.197 + .108 * clamp(speed / 19)) * ground;
    this.roll(i, speed / (.14 * 70), loud * run, time);
    this.roll(i + 1, speed / (.14 * 14), loud * (1 - run) * 1.54, time);
  }

  update(car: VehicleState, frame: AudioFrame, time: number, pitch: number, near: number, pan: number, horn: boolean, kind: HornKind) {
    if (this.preview) this.endShow(time);
    this.frame = frame; this.machine = car; this.pitch = pitch;
    steer(this.out.gain, near, time, .025); steer(this.pan.pan, pan, time, .031);
    for (let i = 0; i < this.spots.length; i++) this.place(this.spots[i], time);
    const dt = time - this.last, steady = this.last >= 0 && dt > 0 && dt < .16;
    const speed = Math.abs(car.speed), state = this.valve ? pedalState(car.shed, frame.hill) : car.shed;
    if (this.id === 'fishtank') {
      const turn = car.angVel[1], bearing = state?.[1] ?? 0, ground = car.airTime ? .17 : 1;
      const slew = steady ? Math.min(14, Math.abs(bearing - this.bearing) / dt) : 0;
      this.belt(0, Math.abs(car.speed - .89 * turn), ground, time);
      this.belt(2, Math.abs(car.speed + .89 * turn), ground, time);
      this.roll(4, .78 + .24 * Math.abs(turn), .21 * ground * clamp((Math.abs(turn) - .24) * 1.36), time);
      this.roll(5, .53 + slew * .068, .342 * clamp(slew / 2), time);
      this.bearing = bearing;
    } else if (this.id === 'piggyback') {
      const down = car.wheels[0].contact || car.wheels[2].contact, roll = down ? clamp(speed / 7) : 0;
      this.roll(0, speed / 11.5, .45 * roll, time);
      this.roll(1, .62 + speed / 42, .45 * roll * clamp((car.brake - .56) * 3), time);
      this.roll(2, 1, .58 * clamp(((state?.[2] ?? 0) - .4) / .6), time);
    } else if (this.valve) {
      const air = clamp(state?.[0] ?? 0), age = Math.max(0, state?.[3] ?? 0), foot = Math.ceil(state?.[2] ?? 0);
      if (steady && foot === this.pedal + 1) this.play('pump', time, .35 + .38 * air);
      this.pedal = foot;
      this.roll(0, speed / 12, .24 * clamp(speed / 3) * (speed > 14 ? 1 : 1 - .94 * car.throttle), time);
      this.roll(1, .73 + .38 * air, age ? 0 : .18 * clamp((air - .9) * 16), time);
      this.valve.run(this.out, time, air, age, frame.replaySpeed, frame.sought);
    } else if (monster(this.id)) {
      // The little pump runs only while the rear ram is moving.
      const bearing = car.wheels[2].steer, slew = steady ? clamp(Math.abs(bearing - this.bearing) / (dt * 1.57)) : 0;
      this.roll(0, .83 + .52 * slew, .27 * slew, time); this.bearing = bearing;
      if (this.shell?.jet) {
        const burn = state?.[2] ?? 0, heat = state?.[3] ?? 0;
        this.roll(1, .65 + .31 * burn + .24 * heat, .55 * burn + .11 * heat * heat, time);
      }
      for (let note = listen(car); note; note = listen(car)) this.play(note, time, .82);
      if (this.shell?.bend && this.bend.start(car, time, steady)) {
        const sound = this.shell.bend(speed); if (sound) this.play(sound, time);
      }
    } else if (isDragster(this.id)) {
      // It goes bang once, then flutters for as long as the wind holds it up.
      const open = state?.[2] ?? 0;
      if (steady && open && open < .5 && !this.canopy) { this.play('chute', time); const [name, loud] = cloth[this.id]; this.play(name, time + .66, loud); }
      this.canopy = open > 0; this.roll(0, .7 + speed / 110, .62 * open * clamp(speed / 55), time);
    } else if (this.feet) this.feet.update(car, time, steady);
    else if (this.id === 'royal') this.roll(0, .72 + car.rpm / 6100, state?.[3] ? .035 : .087 + .06 * clamp(speed / 21), time);
    else if (this.beds.length) this.roll(0, speed / 13, .178 * clamp(speed / 4) * (1 - .38 * car.throttle), time);

    if (this.id === 'potato') {
      const reclined = (state?.[2] ?? 0) > .18;
      if (steady && reclined && !this.lifted) this.play('recline', time);
      this.lifted = reclined;
    }
    // A run of sharp vertical jolts sets teeth, a pail or the commander's bowl going.
    if (steady && time >= this.rattle && !car.airTime && speed > 4 && Math.abs(car.vel[1] - this.vertical) > 24 * dt) {
      this.rattle = time + .62 + .04 * (this.takes.get('chatter') ?? 0);
      this.play(this.id === 'runnerbean' ? 'bucket' : this.id === 'fishtank' ? 'slosh' : this.id === 'soupkitchen' ? 'cups' : 'chatter', time, .5);
    }
    this.vertical = car.vel[1]; this.last = time;
    if (horn && !this.held) {
      this.tapped = time;
      // At either end of the reload a shot can already be on its way. A held button must never hoot at its own gun.
      const ready = state?.[0] ?? 1;
      const free = this.valve ? ready < .025 && !state?.[3] : this.id !== 'fishtank' || ready > .055 && ready < .98;
      if (free && (!this.shell?.jet || kind !== 'own')) this.honk(time, kind);
    }
    if (!horn) this.horn.release(time);
    this.held = horn;
  }

  private honk(time: number, kind: HornKind, to?: AudioNode) {
    if (this.feet && kind === 'own') return; // They need all the air they have for the shout.
    if ((this.passenger || this.shell?.horn) && kind === 'own') {
      if (!to && time < this.nextCall) return;
      const voice = this.play(this.shell?.horn ?? 'call', time, 1, to);
      if (!to && voice?.buffer) this.nextCall = time + voice.buffer.duration / this.pitch;
      return;
    }
    const cents = kind === 'own' ? squeeze[this.toot++ % 4] : 0;
    this.horn.press(kind === 'own' ? this.id : kind, time, to ?? this.out, cents + (to ? 0 : 1200 * Math.log2(this.pitch)));
  }

  /** The sofa has a cord where the starter motor would be, and the Kettle wants a match. */
  pull(time: number, to?: AudioNode) {
    if (this.id !== 'potato' && this.id !== 'kettle') return false;
    this.play(this.id === 'kettle' ? 'match' : 'pull', time, .74, to); return true;
  }

  private endShow(time: number) {
    if (this.preview) this.valve?.stop(time);
    if (this.preview) steer(this.preview.gain, 0, time, .014);
    this.preview = undefined;
  }

  /** A parked machine shows off once, on the same volume control as the garage horn. */
  show(time: number, door: AudioNode) {
    this.endShow(time);
    const to = this.preview = gain(this.ctx, door, 1);
    if (this.valve) { this.valve.run(to, time, 1, .001); return; }
    if (this.id !== 'fishtank') { this.honk(time, 'own', to); this.horn.release(time + (button[this.id] ? .1 : .42)); }
    const own = button[this.id]; if (own) this.trick(own, 1, time, undefined, to);
    if (this.id === 'runnerbean') this.play('twang', time + .91, .84, to);
    if (this.id === 'potato') this.play('cups', time + .84, .9, to);
    if (this.id === 'piggyback') this.play('flap', time + .08, .49, to);
    if (frameOf(this.id)?.wheelie) this.play('thump', time + .53, .83, to);
  }

  /** Things left by the road stay where they fell, including while the camera moves past. */
  private place(spot: Spot, time: number) {
    const { camera, car } = this.frame!, { at, player, volume, amount } = spot;
    const x = at[0] - camera.pos[0], y = at[1] - camera.pos[1], z = at[2] - camera.pos[2], d = Math.hypot(x, y, z);
    const ear = camera.mode === 'far' || camera.mode === 'replay' ? camera.vel : car.vel;
    const towards = (x * ear[0] + y * ear[1] + z * ear[2]) / Math.max(d, 1);
    steer(player.playbackRate, clamp(343 / (343 - towards), .76, 1.29), time, .023);
    steer(volume.gain, amount / (1 + (d / 15) ** 1.45), time, .024);
    steer(spot.pan.pan, panAt(at, camera, d), time, .024);
  }

  private play(name: Noise | 'call' | 'crowd' | Steps, time: number, amount = 1, to?: AudioNode, at?: Vec3, ear?: AudioNode) {
    const ctx = this.ctx, crowd = name === 'crowd';
    const own = typeof name !== 'string', take = own ? 0 : this.takes.get(name) ?? 0;
    const buffer = own ? bodyNoise(ctx, name) : crowd ? this.library.get('crowd') : this.noise(name, take);
    if (!buffer) return;
    if (own && name === this.shell?.horn) amount *= this.hornLevel ??= hornGain(buffer.getChannelData(0));
    if (!own) this.takes.set(name, (take + 1) % 4);
    const player = ctx.createBufferSource(), volume = ctx.createGain();
    player.buffer = buffer;
    const fixed = at && this.frame && !to;
    const spot = fixed ? { player, volume, at, amount, pan: ctx.createStereoPanner() } : undefined;
    if (spot) {
      volume.gain.value = 0; volume.connect(spot.pan); this.hills.carry(spot.pan);
      this.spots.push(spot); this.place(spot, this.last);
    } else {
      volume.gain.value = amount; volume.connect(to ?? ear ?? this.out); player.playbackRate.value = to ? 1 : this.pitch;
    }
    if (crowd) {
      const cheer = gain(ctx, volume);
      steer(cheer.gain, 1, time, .042); steer(cheer.gain, 0, time + .54, .09);
      player.connect(cheer);
    } else player.connect(volume);
    if (!to) this.live.add(player);
    player.onended = () => {
      this.live.delete(player); volume.disconnect();
      if (spot) { spot.pan.disconnect(); this.spots.splice(this.spots.indexOf(spot), 1); }
    };
    player.start(time, crowd ? cheerAt[take] : 0);
    if (crowd) player.stop(time + 1.08);
    return player;
  }

  event(e: SimEvent, time: number) {
    if (!this.frame) return;
    if (e.type === 'cheer' && e.shout === 'ooh') {
      const crowd = this.play('crowd', time, .81);
      if (crowd) crowd.playbackRate.value = .72;
    }
    if (e.type === 'smash' && this.crash <= time && (e.kind === Hit.China || e.kind === Hit.Garden || e.kind === Hit.House)) {
      this.crash = time + .22;
      this.play(e.kind === Hit.House ? 'tip' : 'cups', time, .67);
    }
    if (e.type === 'land' && e.speed >= 3 && this.shell?.landing) {
      const note = this.shell.landing(e.speed); if (note) this.play(note, time);
    }
    if (e.type === 'trick') {
      // The film remembers the trick, not the finger on the button. The second key does the trick too.
      if (e.what === button[this.id] && !this.held && time > this.tapped + .3 && this.id !== 'fishtank') {
        this.honk(time, 'own'); this.horn.release(time + .1);
      }
      this.trick(e.what, e.size, time, e.pos);
    } else if ((e.type === 'impact' || e.type === 'land') && time >= this.knock && e.speed > 3) {
      const speed = e.type === 'impact' && monster(this.id) ? knockSpeed(e) : e.speed;
      if (speed <= 3) return;
      this.knock = time + .34;
      const loud = clamp(speed / 10, .4, 1);
      if (this.id === 'potato') this.play(e.type === 'impact' && e.speed > 7 ? 'feathers' : 'cups', time + .064, loud);
      if (this.id === 'fishtank') this.play('slosh', time + .09, loud);
      if (monster(this.id)) this.play('wallop', time, loud);
      if (this.id === 'runnerbean') this.play('bucket', time + .052, loud);
    }
  }

  /** The picture can test the ground. We have the same launch, but only the height under the tank. */
  private fish(pos: Vec3, back: boolean, time: number) {
    const car = this.machine!, { vel, quat: q } = car, { camera } = this.frame!;
    const dx = 2 * (q[0] * q[2] + q[3] * q[1]), dy = 2 * (q[1] * q[2] - q[3] * q[0]), dz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
    const shot = Math.round(car.shed?.[2] ?? 0), out = back ? 20 : -18, side = shot % 2 ? -2.8 : 2.8;
    if (back && shot && shot % 3 === 0 && car === this.frame!.car && camera.mode === 'chase' && dx * camera.forward[0] + dz * camera.forward[2] < -.65) {
      this.play('slap', time + .18, 1.08);
      return;
    }
    const up = 2.65 + clamp(vel[1] + out * dy, -4, 5);
    const flight = (up + Math.sqrt(up * up + 19.62 * 1.75)) / 9.81, k = flight / (1 + .52 * flight);
    this.play('slap', time + flight, 1, undefined, [pos[0] + (vel[0] + out * dx + side * dz) * k, car.pos[1], pos[2] + (vel[2] + out * dz - side * dx) * k]);
  }

  private trick(what: Trick, size: number, time: number, pos?: Vec3, to?: AudioNode) {
    if (what === 'jack' && this.shell?.jet) {
      if (!to) this.honk(time, 'own');
      return;
    }
    const loud = .53 + .47 * size;
    switch (what) {
      case 'fire':
        // Even a long horn bought in the shop must give way to the next shot.
        this.horn.hush(time);
        this.play('fire', time, .95, to);
        this.play('slosh', time + .11, .91, to);
        if (pos) this.fish(pos, size > .9, time); else this.play('slap', time + .96, .84, to);
        this.play('blub', time + .67, .91, to);
        break;
      case 'tip':
        if (this.id === 'sidekick') { this.play('lean', time, .63); break; }
        this.play('tip', time, loud);
        this.wheel = this.play('wheel', time + .12, .89);
        break;
      case 'tipped':
        this.play('tip', time + .45, loud, to, pos);
        this.play('wheel', time + .56, .86, to, pos);
        break;
      case 'right':
        this.wheel?.stop(time + .095); this.wheel = undefined;
        this.play('right', time, loud);
        break;
      case 'bravo':
        // One landing can clear several posts. Give the cups a moment to settle.
        if (time >= this.bravo) {
          this.play('bravo', time + (this.id === 'potato' ? .17 : 0), loud);
          this.bravo = time + .25;
        }
        break;
      case 'parp': break; // the valve follows the tape, including when the button comes up
      case 'fall': this.play(this.id === 'piggyback' ? 'squeak' : 'fall', time, loud, to); break;
      case 'dash':
        this.play('dash', time, .93, to);
        if (to) { this.play('patter', time + .12, .53, to); this.play('pant', time + 1.07, .67, to); }
        break;
      case 'push': this.play(size < .75 ? 'sprint' : 'push', time, 1, to); break;
      case 'delivered': this.play('crowd', time, 1.1, to, pos); break;
      default: this.play(what, time, loud, to); break;
    }
  }

  hush(time: number) {
    if (!this.frame) return;
    this.valve?.stop(time);
    this.frame = undefined; this.machine = undefined; this.last = -1; this.held = false; this.nextCall = 0; this.bend.reset();
    steer(this.out.gain, 0, time, .009);
    for (const player of this.live) player.stop(time + .048);
    for (const spot of this.spots) steer(spot.volume.gain, 0, time, .009);
    for (const bed of this.beds) steer(bed.volume.gain, 0, time, .009);
    this.wheel = undefined;
  }

  retire(time: number) {
    if (this.warming !== undefined) cancelIdleCallback(this.warming);
    this.endShow(time); this.hush(time);
    for (const bed of this.beds) bed.player.stop(time + .07);
  }
}
