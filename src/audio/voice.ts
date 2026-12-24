import { fetchBytes, fetchJSON } from '../shared/files';

/** bank -> what is in it, joined clip ids -> where, in seconds. Made by art/audio/codriver/make.py */
export type VoiceSheet = Record<string, Record<string, [at: number, seconds: number]>>;
export interface VoicePiece { bank: string; key: string; at: number; seconds: number }

/** single words, remarks, the switch and the open line: always there */
export const VOICE_COMMON = 'voice-common';
/** whole notes and the likeliest calls of random stages */
export const VOICE_RANDOM = 'voice-random';
/** in every bank a short tick sits at this second: decoders disagree about the silence an encoder puts in front */
const TICK = 0.1;
/** half the memory of the usual 48 kHz; there is nothing above 4 kHz on this radio */
const RATE = 24000;

/** the bank with every call of this stage, or the one for stages nobody has seen before */
export function stageBank(sheet: VoiceSheet, stage: string): string {
  return sheet[`voice-${stage}`] ? `voice-${stage}` : VOICE_RANDOM;
}

/** words that belong to the one before: a joint in front of them is heard more than others */
const TAIL = new Set(['long', 'short', 'tightens', 'opens', 'dontcut', 'cut', 'overcrest', 'intodip', 'late', 'narrows', 'maybe']);

/** The fewest recorded pieces that say these clips, looked up in `banks` in that order; an unknown clip is left out. */
export function planVoice(clips: readonly string[], sheet: VoiceSheet, banks: readonly string[]): VoicePiece[] {
  const best: { cost: number; from: number; piece?: VoicePiece }[] = [{ cost: 0, from: 0 }];
  for (let end = 1; end <= clips.length; end++) {
    let found = { cost: best[end - 1].cost + 100, from: end - 1 } as (typeof best)[number];
    let key = '';
    for (let from = end - 1; from >= 0; from--) {
      key = key ? `${clips[from]}+${key}` : clips[from];
      const cost = best[from].cost + (from && TAIL.has(clips[from]) ? 1.4 : 1);
      if (cost >= found.cost) continue;
      const bank = banks.find(name => sheet[name]?.[key]);
      if (!bank) continue;
      const [at, seconds] = sheet[bank][key];
      found = { cost, from, piece: { bank, key, at, seconds } };
    }
    best.push(found);
  }
  const out: VoicePiece[] = [];
  for (let end = clips.length; end > 0; end = best[end].from) {
    const { piece } = best[end];
    if (piece) out.unshift(piece);
  }
  return out;
}

/** The co-driver's recordings. Only the bank of the stage being driven is kept decoded beside the common one. Nothing in here ever throws:
 *  what cannot be loaded is said with what is there. */
export class VoiceBanks {
  private sheet: VoiceSheet = {};
  private sheetJob?: Promise<void>;
  private readonly bytes = new Map<string, Promise<ArrayBuffer>>();
  private readonly jobs = new Map<string, Promise<void>>();
  private readonly sound = new Map<string, { buffer: AudioBuffer; shift: number }>();
  /** the stage bank in use */
  private stage = '';

  /** fetch only, before there may be any sound */
  async prefetch(stage?: string): Promise<void> {
    await this.each(stage, name => this.read(name));
  }

  async prepare(ctx: BaseAudioContext, stage?: string): Promise<void> {
    await this.each(stage, name => this.load(ctx, name));
  }

  /** what is ready now: whole calls first, then ever smaller pieces */
  plan(clips: readonly string[]): VoicePiece[] {
    return planVoice(clips, this.sheet, [this.stage, VOICE_COMMON].filter(name => this.sound.has(name)));
  }

  get(piece: VoicePiece): { buffer: AudioBuffer; from: number } | undefined {
    const sound = this.sound.get(piece.bank);
    return sound && { buffer: sound.buffer, from: Math.max(0, piece.at + sound.shift) };
  }

  private async each(stage: string | undefined, job: (name: string) => Promise<unknown>): Promise<void> {
    try {
      await (this.sheetJob ??= fetchJSON<VoiceSheet>('audio/codriver.json').then(sheet => { this.sheet = sheet; }));
    } catch (error) {
      this.sheetJob = undefined;
      console.warn('The co-driver has lost his notes', error);
      return;
    }
    if (stage !== undefined) this.change(stageBank(this.sheet, stage));
    const names = this.stage ? [VOICE_COMMON, this.stage] : [VOICE_COMMON];
    await Promise.all(names.map(name => job(name).catch(error => console.warn(`${name} is missing`, error))));
  }

  private change(bank: string): void {
    if (bank === this.stage) return;
    this.sound.delete(this.stage);
    this.bytes.delete(this.stage);
    this.stage = bank;
  }

  private read(name: string): Promise<ArrayBuffer> {
    let job = this.bytes.get(name);
    if (!job) {
      job = fetchBytes(`audio/${name}.mp3`);
      this.bytes.set(name, job);
      job.catch(() => this.bytes.delete(name));
    }
    return job;
  }

  private load(ctx: BaseAudioContext, name: string): Promise<void> {
    if (this.sound.has(name)) return Promise.resolve();
    let job = this.jobs.get(name);
    if (!job) {
      job = this.read(name).then(bytes => decode(ctx, bytes)).then(buffer => {
        this.bytes.delete(name);
        if (name === VOICE_COMMON || name === this.stage) this.sound.set(name, { buffer, shift: shiftOf(buffer) });
      }).finally(() => this.jobs.delete(name));
      this.jobs.set(name, job);
    }
    return job;
  }
}

async function decode(ctx: BaseAudioContext, bytes: ArrayBuffer): Promise<AudioBuffer> {
  try {
    return await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.slice(0));
  } catch {
    return ctx.decodeAudioData(bytes.slice(0));
  }
}

/** seconds by which this browser's decoder puts everything later than it was made */
function shiftOf(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0), end = Math.min(data.length, Math.round(buffer.sampleRate * 0.25));
  let peak = 0, at = 0;
  for (let i = 0; i < end; i++) if (Math.abs(data[i]) > peak) { peak = Math.abs(data[i]); at = i; }
  return peak > 0.2 ? at / buffer.sampleRate - TICK : 0;
}
