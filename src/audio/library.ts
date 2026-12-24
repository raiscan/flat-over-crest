import type { PlaceId } from '../contracts';
import { fetchBytes, fetchJSON } from '../shared/files';
import { factsOf } from '../shared/places';
import { VoiceBanks, WordBook } from './voice';

export type Slice = [file: string, offset: number, duration: number];
type Sprite = Partial<Record<string, Slice>>;

export const roadBeds = ['gravel', 'mud', 'tarmac', 'spray', 'snow', 'grass', 'squeal'] as const;
export const commonBanks = [
  ...roadBeds, 'crowd', 'rain', 'terra', 'events', 'ui', 'trophee-release',
] as const;

export class AudioLibrary {
  private readonly encoded = new Map<string, Promise<ArrayBuffer>>();
  private readonly decoding = new Map<string, Promise<AudioBuffer>>();
  private readonly buffers = new Map<string, AudioBuffer>();
  private manifest?: Promise<void>;
  readonly voice = new VoiceBanks();
  readonly words = new WordBook();
  effects: Sprite = {};

  private read(name: string): Promise<ArrayBuffer> {
    const cached = this.encoded.get(name);
    if (cached) return cached;
    const request = fetchBytes(`audio/${factsOf(name as PlaceId)?.bed ?? name}.mp3`).catch((error: unknown) => {
      this.encoded.delete(name);
      throw error;
    });
    this.encoded.set(name, request);
    return request;
  }

  private readManifest(): Promise<void> {
    return this.manifest ??= fetchJSON<Sprite>('audio/effects.json').then(effects => {
      this.effects = effects;
    }).catch((error: unknown) => {
      this.manifest = undefined;
      throw error;
    });
  }

  async prefetch(place: PlaceId, stage?: string): Promise<void> {
    const second = factsOf(place)?.heard?.clip;
    await Promise.all([this.readManifest(), ...commonBanks.map(name => this.read(name)), this.read(place), second && this.read(second), this.voice.prefetch(stage)]);
  }

  decode(ctx: BaseAudioContext, name: string): Promise<AudioBuffer> {
    const buffer = this.buffers.get(name);
    if (buffer) return Promise.resolve(buffer);
    const cached = this.decoding.get(name);
    if (cached) return cached;
    const request = this.read(name).then(bytes => ctx.decodeAudioData(bytes.slice(0)))
      .then(buffer => {
        this.buffers.set(name, buffer);
        this.encoded.delete(name);
        return buffer;
      }).finally(() => this.decoding.delete(name));
    this.decoding.set(name, request);
    return request;
  }

  get(name: string): AudioBuffer | undefined {
    return this.buffers.get(name);
  }

  async prepare(ctx: BaseAudioContext, place: PlaceId, stage?: string): Promise<void> {
    const second = factsOf(place)?.heard?.clip;
    await Promise.all([
      this.readManifest(), ...commonBanks.map(name => this.decode(ctx, name)), this.decode(ctx, place), second && this.decode(ctx, second), this.voice.prepare(ctx, stage),
    ]);
  }
}
