import type { CoDriverId } from '../contracts';
import { fetchBytes, fetchJSON } from '../shared/files';
import type { Bank } from './packets';
import { Radio, trim } from './radio';
import { wordId } from '../shared/words';

/** bank -> what is in it, joined clip ids -> where, in seconds. Made by art/audio/codriver/make.py */
export type VoiceSheet = Record<string, Record<string, [at: number, seconds: number]>>;
export interface VoicePiece { bank: string; key: string; at: number; seconds: number }

/** single words, remarks, the switch and the open line: always there */
export const VOICE_COMMON = 'voice-common';
/** whole notes and the likeliest calls of random stages */
export const VOICE_RANDOM = 'voice-random';
/** what stands in the menus, by its text (shared/words.ts) */
export const VOICE_WORDS = 'voice-words';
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

/** The recordings of the co-driver who has been chosen. Only the bank of the stage being driven is kept decoded beside the common one. Nothing in here ever throws:
 *  what cannot be loaded is said with what is there. */
export class VoiceBanks {
  private who: CoDriverId = 'rory';
  private sheet: VoiceSheet = {};
  private sheetJob?: Promise<void>;
  private radio?: Radio;
  private silent = false;
  private bytes = new Map<string, Promise<Bank>>();
  private jobs = new Map<string, Promise<void>>();
  private sound = new Map<string, { buffer: AudioBuffer; shift: number }>();
  /** the stage bank in use */
  private stage = '';

  /** Somebody else gets in: nothing of the last one stays, and what is still on its way comes too late. False if they sat there already. */
  use(who: CoDriverId): boolean {
    if (who === this.who) return false;
    this.radio?.close(); this.radio = undefined; this.silent = false;
    this.who = who; this.sheet = {}; this.sheetJob = undefined; this.stage = '';
    this.bytes = new Map(); this.jobs = new Map(); this.sound = new Map();
    return true;
  }

  /** somebody says who they are, whether they have been chosen or not */
  async hello(ctx: BaseAudioContext, who: CoDriverId): Promise<AudioBuffer> { return decode(ctx, await fetchBytes(`audio/voices/${who}/hello.mp3`)); }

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
    if (this.silent) return;
    const { who, bytes } = this, dir = `audio/voices/${who}/`;
    const encoded = globalThis.__PACKS__?.[dir + 'radio.json'];
    // A late radio can join in once the car is moving. It must never hold up the start.
    const loading = this.banks(dir, stage, job).catch(error => {
      if (bytes !== this.bytes || this.silent) return;
      if (encoded) { this.silent = true; this.radio?.close(); }
      console.warn('The co-driver has lost the notes', error);
    });
    if (!encoded) await loading;
  }

  private async banks(dir: string, stage: string | undefined, job: (name: string) => Promise<unknown>): Promise<void> {
    const { bytes } = this;
    try {
      await (this.sheetJob ??= fetchJSON<VoiceSheet>(dir + 'codriver.json').then(sheet => { if (bytes === this.bytes) this.sheet = sheet; }));
    } catch (error) {
      if (bytes === this.bytes) this.sheetJob = undefined;
      throw error;
    }
    if (bytes !== this.bytes || this.silent) return;
    if (stage !== undefined) this.change(stageBank(this.sheet, stage));
    const names = this.stage ? [VOICE_COMMON, this.stage] : [VOICE_COMMON];
    await Promise.all(names.map(job));
  }

  private change(bank: string): void {
    if (bank === this.stage) return;
    this.sound.delete(this.stage);
    this.bytes.delete(this.stage);
    this.stage = bank;
  }

  private read(name: string): Promise<Bank> {
    const { bytes } = this;
    let job = bytes.get(name);
    if (!job) {
      const dir = `audio/voices/${this.who}/`;
      job = globalThis.__PACKS__?.[dir + 'radio.json']
        ? (this.radio ??= new Radio(dir)).read(name)
        : fetchBytes(dir + name + '.mp3').then(bytes => ({ bytes }));
      bytes.set(name, job);
      job.catch(() => bytes.delete(name));
    }
    return job;
  }

  private load(ctx: BaseAudioContext, name: string): Promise<void> {
    const { sound, jobs, bytes } = this;
    if (sound.has(name)) return Promise.resolve();
    let job = jobs.get(name);
    if (!job) {
      job = this.read(name).then(async bank => {
        const decoded = await decode(ctx, bank.bytes);
        const buffer = bank.spans ? await trim(ctx, decoded, bank.spans) : decoded;
        bytes.delete(name);
        if (name === VOICE_COMMON || name === this.stage) sound.set(name, { buffer, shift: shiftOf(buffer) });
      }).finally(() => jobs.delete(name));
      jobs.set(name, job);
    }
    return job;
  }
}

/** The words that stand in the menus, read by one voice for everybody. They are fetched when the first one is wanted; whatever has not been recorded is not said. */
export class WordBook {
  private words: VoiceSheet[string] = {};
  private sound?: { buffer: AudioBuffer; shift: number };
  private job?: Promise<void>;
  open(ctx: BaseAudioContext): Promise<void> {
    return this.job ??= (async () => {
      const words = (await fetchJSON<VoiceSheet>('audio/voices/rory/codriver.json'))[VOICE_WORDS]; if (!words) return;
      const buffer = await decode(ctx, await fetchBytes(`audio/voices/rory/${VOICE_WORDS}.mp3`)); this.words = words; this.sound = { buffer, shift: shiftOf(buffer) };
    })().catch(error => { console.warn('Nobody reads the menus out', error); });
  }
  find(text: string): { buffer: AudioBuffer; from: number; seconds: number } | undefined {
    const at = this.words[wordId(text)];
    return at && this.sound && { buffer: this.sound.buffer, from: Math.max(0, at[0] + this.sound.shift), seconds: at[1] };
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
  const data = new Float32Array(Math.min(buffer.length, Math.round(buffer.sampleRate * 0.25)));
  buffer.copyFromChannel(data, 0);
  let peak = 0, at = 0;
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]) > peak) { peak = Math.abs(data[i]); at = i; }
  return peak > 0.2 ? at / buffer.sampleRate - TICK : 0;
}
