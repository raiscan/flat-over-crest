import { CARS, CAR_SPEC, CO_DRIVERS, HELP_LEVELS, HOUSE_CARS, HORN_KINDS, INSTRUMENTS, NAVIGATION, TRUCKS, TYRES, WRAPS, isTruck, type Aids, type AidId, type CarId, type CarPose, type OwnCar, type RoadData, type Settings, type StageSpec } from '../contracts.ts';
import { noseKey } from '../shared/nose.ts';
import { MONSTERS, bodyKey, monster } from '../shared/monsters.ts';
import { CO_DRIVER } from '../shared/codrivers.ts';
import { base64ToBytes } from '../shared/files.ts';
import { LEVELS } from '../shared/help.ts';
import { clamp, lerp } from '../shared/mathx.ts';
import { gradeOf } from '../shared/prizes.ts';
import { MOTORBIKES, motorbike } from '../shared/shed.ts';
import type { StageRecord } from '../ui/types.ts';
import { blendRotation, carPose, type RunTape, vehicleState } from './pose.ts';

export const DEFAULTS: Settings = {
  quality: 'high', renderScale: 0, rayTracing: true, motionBlur: 0.25, cameraShake: 0.45, grain: true,
  help: 'strong', aids: LEVELS.medium, asked: false, autoGears: true, real: false, volumes: { master: 0.7, engine: 0.74, effects: 0.66, voice: 0.84, music: 0.42 },
  coDriver: 'rory', aloud: true, units: 'mph', instruments: 'car', satnav: 'car', camera: 'chase',
  car: 'vesper', taken: { rally: 'vesper', cross: 'biscuit' }, metal: 0, number: 21, horn: 'own', rumble: true,
  cars: Object.fromEntries(HOUSE_CARS.map(id => [id, { ...(monster(id) ? { body: 'pickup' } : {}), paint: { ...CAR_SPEC[id].works }, plain: CAR_SPEC[id].works.primary, wrap: 'none', fit: { tyres: 'team', springs: 0, gears: 0, engine: 0 } } satisfies OwnCar])) as Record<CarId, OwnCar>,
};

const PREFIX = 'foc.v1.';
/** the help used to have four levels, by number */
const OLD_LEVELS = ['off', 'light', 'strong', 'full'] as const;
const RECORDS = PREFIX + 'records', ASCENT = PREFIX + 'ascent', MOUNTAIN = noseKey('');
const bookOf = (id: string) => id.startsWith(MOUNTAIN) ? ASCENT : RECORDS;
const emptyBooks = (): Record<string, Record<string, StageRecord>> => ({ [RECORDS]: Object.create(null), [ASCENT]: Object.create(null) });
const SETTINGS = PREFIX + 'settings';
/** when the graphics card last gave up */
const SHAKY = PREFIX + 'graphics-lost';
const ghostKey = (id: string) => PREFIX + 'ghost.' + id;
/** under which name a stage's best time and its ghost are kept: real cars have their own */
export const kept = (id: string, real: boolean) => (real ? id + '.real' : id);
/** Separate lists for random roads and the mountain, newest last. */
const MOST_RECENT = 5, RANDOM = 'random-';
const recentKey = (prefix: string) => prefix === MOUNTAIN ? ASCENT + '.ghosts' : PREFIX + 'random';

/** what was stored, as far as it is of the right kind; the normal value everywhere else */
function sane<T extends object>(saved: unknown, normal: T): T {
  const out = structuredClone(normal);
  if (!saved || typeof saved !== 'object') return out;
  for (const key of Object.keys(normal) as (keyof T)[]) {
    const value = (saved as T)[key], usual = normal[key];
    if (typeof value !== typeof usual || (typeof value === 'number' && !Number.isFinite(value))) continue;
    out[key] = usual && typeof usual === 'object' ? sane(value, usual) : value;
  }
  return out;
}

/** A circuit win or a medal with a slower machine can come after the fastest run. */
const withMedal = (fast: StageRecord, other?: StageRecord): StageRecord => other && gradeOf(other.medal) > gradeOf(fast.medal) ? { ...fast, medal: other.medal } : fast;

export class Records {
  private books = emptyBooks();

  constructor(private readonly storage: () => Storage = () => localStorage) { this.look(RECORDS); this.look(ASCENT); }

  /** takes in what lies in the store: at the start, and before every write, for the game may be open twice. The faster run stays */
  private look(key: string): void {
    try {
      const entries = this.books[key]!, data: unknown = JSON.parse(this.storage().getItem(key) ?? '{}');
      if (!data || typeof data !== 'object') return;
      for (const [id, value] of Object.entries(data)) {
        const r = value as StageRecord | null, mine = entries[id];
        if (r && Number.isFinite(r.best) && r.best >= 0 && Array.isArray(r.splits) && r.splits.every(t => Number.isFinite(t) && t >= 0)) entries[id] = mine && mine.best <= r.best ? withMedal(mine, r) : withMedal(r, mine);
      }
    } catch { /* Storage may be blocked or contain older data. */ }
  }

  /** For the small books of the hills and the shed. Only the long mountain films make room for them. */
  readonly nook: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = { getItem: key => this.storage().getItem(key), setItem: (key, text) => this.put(key, text), removeItem: key => this.storage().removeItem(key) };

  /** the store for others who keep something there: they get room made for them as well */
  readonly store: Pick<Storage, 'getItem' | 'setItem'> = { getItem: key => this.storage().getItem(key), setItem: (key, text) => this.write(key, text) };

  settings(): Settings {
    let saved: unknown;
    try { saved = JSON.parse(this.storage().getItem(SETTINGS) ?? '{}'); } catch { /* Defaults still work. */ }
    const s = sane(saved, DEFAULTS), old = saved as { cars?: unknown; livery?: object; coDriver?: unknown; help?: unknown; assist?: number } | null;
    // there used to be one co-driver, who was there or not
    if (old?.coDriver === false) s.coDriver = 'off';
    if (!old?.help) s.help = OLD_LEVELS[old?.assist ?? -1] ?? s.help;
    if (!INSTRUMENTS.includes(s.instruments)) s.instruments = 'car';
    if (!NAVIGATION.includes(s.satnav)) s.satnav = 'car';
    if (!HELP_LEVELS.includes(s.help)) s.help = DEFAULTS.help;
    for (const id in s.aids) s.aids[id as AidId] = clamp(Math.round(s.aids[id as AidId]), 0, 4) as Aids[AidId];
    if (s.coDriver !== 'off' && (!CO_DRIVERS.includes(s.coDriver) || CO_DRIVER[s.coDriver].soon)) s.coDriver = DEFAULTS.coDriver;
    // at first there was one livery for both painted cars
    if (old?.livery && !old.cars) { const { number, ...paint } = sane(old.livery, { ...CAR_SPEC.vesper.works, number: s.number }); s.number = number; s.cars.vesper.paint = paint; s.cars.tarn.paint = { ...paint }; }
    for (const own of Object.values(s.cars)) { const { fit } = own; if (!WRAPS.includes(own.wrap)) own.wrap = 'none'; if (fit.tyres !== 'team' && !TYRES.includes(fit.tyres)) fit.tyres = 'team'; fit.springs = clamp(Math.round(fit.springs), -1, 1) as OwnCar['fit']['springs']; fit.gears = clamp(Math.round(fit.gears), -1, 1) as OwnCar['fit']['gears']; fit.engine = clamp(Math.round(fit.engine), 0, 3) as OwnCar['fit']['engine']; }
    // A newer page may know another name. Only the drawing falls back to the pickup in that case.
    for (const id of MONSTERS) if (!bodyKey(s.cars[id].body)) s.cars[id].body = 'pickup';
    // there used to be one car for everything
    for (const kind of ['rally', 'cross'] as const) if (!HOUSE_CARS.includes(s.taken[kind])) s.taken[kind] = DEFAULTS.taken[kind]; if (!(old as { taken?: unknown } | null)?.taken && HOUSE_CARS.includes(s.car)) s.taken[CAR_SPEC[s.car].cross ? 'cross' : 'rally'] = s.car;
    return { ...s, car: HOUSE_CARS.includes(s.car) ? s.car : DEFAULTS.car, horn: HORN_KINDS.includes(s.horn) ? s.horn : 'own' };
  }

  /** the graphics card gave up just now: notes it, and says whether that is the second time within a quarter of an hour */
  graphicsLost(now = Date.now()): boolean {
    const again = this.graphicsShaky(now);
    try { this.storage().setItem(SHAKY, String(now)); } catch { /* Then nobody remembers. */ }
    return again;
  }
  graphicsShaky(now = Date.now()): boolean {
    try { const last = Number(this.storage().getItem(SHAKY) ?? 0); return last > 0 && now - last < 15 * 60e3; } catch { return false; }
  }

  saveSettings(settings: Settings): void {
    if (this.trying) return;
    try {
      const text = JSON.stringify(settings);
      if (CAR_SPEC[settings.car]?.shed) this.put(SETTINGS, text); // even a full shed may not displace a ghost
      else this.write(SETTINGS, text);
    } catch { /* Keep the live settings. */ }
  }

  /** somebody only tries a car that is not theirs (`lend` in index.ts): nothing that happens now is kept */ trying = false;
  /** Times, options, coins and careers come first. The long mountain films make room, then the random roads, then the shortest of the others. */
  private write(key: string, text: string): void {
    if (this.trying) return;
    const storage = this.storage();
    try { this.put(key, text); return; } catch (full) { if (key.startsWith(ghostKey(MOUNTAIN))) throw full; }
    try { this.forget(RANDOM); storage.setItem(key, text); return; } catch (full) { if (key.startsWith(ghostKey(''))) throw full; }
    const ghosts = Array.from({ length: storage.length }, (_, i) => storage.key(i)!).filter(k => k.startsWith(ghostKey(''))), size = (k: string) => storage.getItem(k)!.length;
    if (ghosts.length) storage.removeItem(ghosts.reduce((a, b) => (size(b) < size(a) ? b : a)));
    storage.setItem(key, text);
  }

  /** Everything else comes before the long films from the mountain. They only take the place of one another. */
  private put(key: string, text: string): void {
    try { this.storage().setItem(key, text); }
    catch (full) {
      if (key.startsWith(ghostKey(MOUNTAIN)) || key === recentKey(MOUNTAIN)) throw full;
      this.forget(MOUNTAIN); this.storage().setItem(key, text);
    }
  }

  /** Only drop ghosts in this list. An older game may have left films outside the book. */
  private forget(prefix: string, keep: string[] = []): void {
    const storage = this.storage(), list = recentKey(prefix), kept = new Set(keep.map(ghostKey));
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key?.startsWith(ghostKey(prefix)) && !kept.has(key)) storage.removeItem(key);
    }
    if (keep.length) this.put(list, JSON.stringify(keep)); else storage.removeItem(list);
  }

  private recent(prefix: string, id: string): string[] {
    let list: unknown;
    try { list = JSON.parse(this.storage().getItem(recentKey(prefix)) ?? '[]'); } catch { /* Start a new list. */ }
    return [...(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && x.startsWith(prefix) && x !== id) : []), id].slice(-MOST_RECENT);
  }

  get(id: string): StageRecord | null { return this.books[bookOf(id)]![id] ?? null; }
  /** for the menus: the time with the cars as they are set now, NaN when there is none, and the better medal of both kinds. null: nobody has driven here yet */
  shown(id: string, real: boolean): StageRecord | null {
    const mine = this.get(kept(id, real)), other = this.get(kept(id, !real)); if (!other) return mine;
    const platinum = mine?.platinum ?? other.platinum;
    return { best: NaN, splits: [], ...mine, medal: gradeOf(mine?.medal) > gradeOf(other.medal) ? mine!.medal : other.medal, ...(platinum && { platinum }) };
  }

  save(id: string, record: StageRecord, ghost: string | null): void {
    if (this.trying) return;
    const book = bookOf(id), entries = this.books[book]!;
    const before = entries[id]; this.look(book); const now = entries[id];
    const keep = now && now !== before && now.best <= record.best; // a faster run from another tab, with its own ghost
    entries[id] = keep ? withMedal(now, record) : withMedal(record, now);
    try {
      if (keep) { if (entries[id] !== now) this.write(book, JSON.stringify(entries)); return; }
      const storage = this.storage(), key = ghostKey(id);
      storage.removeItem(key);
      this.write(book, JSON.stringify(entries));
      if (!ghost) return;
      const prefix = book === ASCENT ? MOUNTAIN : id.startsWith(RANDOM) ? RANDOM : null;
      if (!prefix) return this.write(key, ghost);
      const recent = this.recent(prefix, id);
      while (recent.length) {
        try { this.forget(prefix, recent); this.put(key, ghost); return; }
        catch { recent.shift(); } // trade only the oldest film on the same list
      }
    } catch { /* A full store should never interrupt results. */ }
  }

  ghost(id: string): string | null {
    try { return this.storage().getItem(ghostKey(id)); } catch { return null; }
  }

  reset(): void {
    this.books = emptyBooks();
    try {
      const storage = this.storage();
      storage.removeItem(RECORDS); storage.removeItem(ASCENT); storage.removeItem(recentKey(MOUNTAIN)); storage.removeItem(recentKey(RANDOM));
      for (let i = storage.length - 1; i >= 0; i--) {
        const key = storage.key(i);
        if (key?.startsWith(ghostKey(''))) storage.removeItem(key);
      }
    } catch { /* Reset the session even without storage. */ }
  }
}

const STRIDE = 26;
/** The Matador can have a tail after all the old positions, with a signed angle, clock, flame and heat.
 * With neither extra control in use the old ghost is byte for byte the same. */
const BURNER = 4;
/** Motorbikes have the four numbers of `car.shed` behind every step: whether the rider sits, falls or stands on one wheel. */
const RIDER = 8, FIRST_BIKE = 4096, FIRST_TRUCK = 200, SHARE = 8000;
const codeOf = (id: CarId) => motorbike(id) ? FIRST_BIKE + (MOTORBIKES as readonly CarId[]).indexOf(id) : isTruck(id) ? FIRST_TRUCK + TRUCKS.indexOf(id) : CARS.indexOf(id);
const carOf = (code: number): CarId | undefined => code >= FIRST_BIKE ? MOTORBIKES[code - FIRST_BIKE] : CARS[code] ?? TRUCKS[code - FIRST_TRUCK];
/** Of the falls only how far the present one is, and not where a pizza lands: a ghost throws nothing. */
const ownNumber = (id: CarId, shed: readonly number[] | undefined, i: number) => !shed || id === 'margherita' && i > 1 ? 0 : i === 1 && id !== 'sidekick' ? shed[1]! % 1 : shed[i]!;
const HZ = 30;
const HEADER = 20;
const SPIN_WRAP = Math.PI * 32;
const SPIN_SCALE = 65536 / SPIN_WRAP;
const roadIndex = (road: RoadData, s: number) => clamp(Math.round(s - road.s0), 0, road.count - 1);
const signed = (n: number) => clamp(Math.round(n), -32768, 32767);
function bytesToBase64(bytes: Uint8Array): string {
  const fast = (bytes as Uint8Array & { toBase64?: () => string }).toBase64;
  if (fast) return fast.call(bytes);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

/** steps to a metre in which a ghost keeps its place on the road; on a road longer than 13 km they have to be coarser */
const fine = (road: RoadData) => (road.count > 13_000 ? 2 : 5);

/** the number a car has on a ghost: its place in CARS; the trucks have a row of their own further on, so that both lists can grow */

/** The same piece of land has the same seed. A ghost only fits its own direction. */
const ghostSeed = (s: StageSpec) => s.back ? ~s.seed >>> 0 : s.seed;
export function packGhost(tape: RunTape, road: RoadData, spec: StageSpec, id: CarId = 'vesper'): string | null {
  // A shed ride on a hill has no ghost. Its landing point cannot go in a ghost's pedal track.
  if (spec.hill && id === 'secondwind') return null;
  const count = Math.ceil(tape.duration * HZ) + 1;
  if (count < 2 || count > 60_000) return null;
  const stride = STRIDE + (motorbike(id) ? RIDER : 0), end = HEADER + count * stride;
  const bytes = new Uint8Array(end + (id === 'moonster' ? count * BURNER : 0)), data = new DataView(bytes.buffer), car = vehicleState();
  let extended = false;
  data.setUint32(0, ghostSeed(spec), true); data.setFloat64(4, tape.duration, true);
  data.setUint32(12, road.count, true);
  data.setUint32(16, codeOf(id), true);
  for (let i = 0; i < count; i++) {
    tape.sample(Math.min(i / HZ, tape.duration), car);
    const at = HEADER + i * stride;
    const s = clamp(Math.round((car.s - road.s0) * fine(road)), 0, 65535), ir = roadIndex(road, s / fine(road) + road.s0);
    data.setUint16(at, s, true);
    data.setInt16(at + 2, signed((car.pos[0] - road.x[ir]) * 100), true);
    data.setInt16(at + 4, signed((car.pos[1] - road.y[ir]) * 100), true);
    data.setInt16(at + 6, signed((car.pos[2] - road.z[ir]) * 100), true);
    for (let q = 0; q < 4; q++) data.setInt8(at + 8 + q, Math.round(clamp(car.quat[q], -1, 1) * 127));
    for (let w = 0; w < 4; w++) {
      const p = at + 12 + w * 3, wheel = car.wheels[w];
      data.setUint16(p, Math.round(wheel.spin * SPIN_SCALE), true);
      data.setInt8(p + 2, clamp(Math.round(wheel.travel * 500), -128, 127));
    }
    data.setInt8(at + 24, Math.round(clamp(car.wheels[0].steer * 150, -127, 127)));
    data.setInt8(at + 25, Math.round(clamp(car.wheels[1].steer * 150, -127, 127)));
    if (id === 'moonster' && (car.shed || car.wheels[2].steer)) {
      const p = end + i * BURNER, state = car.shed;
      data.setInt8(p, clamp(Math.round(car.wheels[2].steer * 600), -127, 127));
      bytes[p + 1] = Math.round(clamp(state?.[1] ?? 0, 0, 4) * 60);
      bytes[p + 2] = Math.round(clamp(state?.[2] ?? 0, 0, 1) * 255);
      bytes[p + 3] = Math.round(clamp(state?.[3] ?? 0, 0, 1) * 255);
      extended = true;
    }
    if (stride > STRIDE) for (let k = 0; k < 4; k++) data.setInt16(at + STRIDE + 2 * k, signed(ownNumber(id, car.shed, k) * SHARE), true);
  }
  return bytesToBase64(extended ? bytes : bytes.subarray(0, end));
}

export class Ghost {
  readonly pose = carPose();
  private readonly a = carPose();
  private readonly b = carPose();
  private readonly progress: Float32Array;
  s = NaN;

  private constructor(private readonly data: DataView, private readonly road: RoadData, readonly duration: number, private readonly count: number, private readonly stride: number) {
    const car = this.pose.car = carOf(data.getUint32(16, true)) ?? 'vesper';
    if (motorbike(car) || car === 'moonster' && data.byteLength > HEADER + count * stride) { this.pose.shed = [1, 0, 0, 0]; this.a.shed = [1, 0, 0, 0]; this.b.shed = [1, 0, 0, 0]; }
    this.progress = new Float32Array(count);
    let furthest = 0;
    for (let i = 0; i < count; i++) this.progress[i] = furthest = Math.max(furthest, this.distance(i));
  }

  /** which car drove it, from its first bytes alone */
  static carOf(text: string | null): CarId | null {
    if (!text) return null; try { const bytes = base64ToBytes(text.slice(0, 28)); return carOf(new DataView(bytes.buffer, bytes.byteOffset).getUint32(16, true)) ?? null; } catch { return null; }
  }
  static open(text: string | null, road: RoadData, spec: StageSpec): Ghost | null {
    if (!text || text.length > 2_400_032) return null;
    try {
      const data = new DataView(base64ToBytes(text).buffer);
      if (data.getUint32(0, true) !== ghostSeed(spec) || data.getUint32(12, true) !== road.count) return null;
      const duration = data.getFloat64(4, true), count = Math.ceil(duration * HZ) + 1, code = data.getUint32(16, true);
      const stride = STRIDE + (code >= FIRST_BIKE ? RIDER : 0), extra = data.byteLength - HEADER - count * stride;
      if (!(duration > 0) || count > 60_000 || extra !== 0 && !(code === codeOf('moonster') && extra === count * BURNER)) return null;
      return new Ghost(data, road, duration, count, stride);
    } catch { return null; }
  }

  private distance(i: number): number { return this.road.s0 + this.data.getUint16(HEADER + i * this.stride, true) / fine(this.road); }
  private read(i: number, out: CarPose): void {
    const { road, data } = this, at = HEADER + i * this.stride, ir = roadIndex(road, this.distance(i));
    out.pos[0] = road.x[ir] + data.getInt16(at + 2, true) / 100;
    out.pos[1] = road.y[ir] + data.getInt16(at + 4, true) / 100;
    out.pos[2] = road.z[ir] + data.getInt16(at + 6, true) / 100;
    for (let q = 0; q < 4; q++) out.quat[q] = data.getInt8(at + 8 + q) / 127;
    for (let w = 0; w < 4; w++) {
      const p = at + 12 + w * 3, wheel = out.wheels[w];
      wheel.spin = data.getUint16(p, true) / SPIN_SCALE;
      wheel.travel = data.getInt8(p + 2) / 500;
      wheel.steer = w < 2 ? data.getInt8(at + 24 + w) / 150 : 0;
    }
    if (out.shed && this.stride === STRIDE) {
      const p = HEADER + this.count * STRIDE + i * BURNER;
      out.wheels[2].steer = out.wheels[3].steer = data.getInt8(p) / 600;
      out.shed[1] = data.getUint8(p + 1) / 60;
      out.shed[2] = data.getUint8(p + 2) / 255;
      out.shed[3] = data.getUint8(p + 3) / 255;
      out.shed[0] = 1 - out.shed[3];
    } else if (out.shed) for (let k = 0; k < 4; k++) out.shed[k] = data.getInt16(at + STRIDE + 2 * k, true) / SHARE;
  }

  sample(time: number): CarPose {
    const at = clamp(time, 0, this.duration) * HZ, a = Math.floor(at);
    const b = Math.min(a + 1, this.count - 1), span = Math.min(1, this.duration * HZ - a);
    const t = span > 0 ? (at - a) / span : 0;
    this.read(a, this.a); this.read(b, this.b);
    this.s = lerp(this.distance(a), this.distance(b), t);
    const jumped = Math.hypot(this.a.pos[0] - this.b.pos[0], this.a.pos[2] - this.b.pos[2]) > 5;
    const mix = jumped && t < 1 ? 0 : t;
    for (let i = 0; i < 3; i++) this.pose.pos[i] = lerp(this.a.pos[i], this.b.pos[i], mix);
    blendRotation(this.pose.quat, this.a.quat, this.b.quat, mix);
    for (let w = 0; w < 4; w++) {
      const x = this.a.wheels[w], y = this.b.wheels[w], out = this.pose.wheels[w];
      const spinDelta = y.spin - x.spin;
      out.spin = x.spin + (spinDelta > SPIN_WRAP / 2 ? spinDelta - SPIN_WRAP : spinDelta < -SPIN_WRAP / 2 ? spinDelta + SPIN_WRAP : spinDelta) * mix;
      out.travel = lerp(x.travel, y.travel, mix); out.steer = lerp(x.steer, y.steer, mix);
    }
    // a fall that is over does not run backwards
    if (this.pose.shed) for (let k = 0; k < 4; k++) { const x = this.a.shed![k]!, y = this.b.shed![k]!; this.pose.shed[k] = Math.abs(y - x) > .5 ? mix < .5 ? x : y : lerp(x, y, mix); }
    return this.pose;
  }

  atDistance(s: number): number {
    if (s <= 0) return 0;
    if (s >= this.progress[this.count - 1]) return this.duration;
    let low = 0, high = this.count - 1;
    while (low + 1 < high) {
      const mid = (low + high) >>> 1;
      if (this.progress[mid] < s) low = mid; else high = mid;
    }
    const t = (s - this.progress[low]) / (this.progress[high] - this.progress[low]);
    return lerp(low / HZ, Math.min(high / HZ, this.duration), t);
  }
}
