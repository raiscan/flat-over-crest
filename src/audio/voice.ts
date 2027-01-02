import type { CoDriverId } from '../contracts';
import { fetchBytes, fetchJSON } from '../shared/files';
import { DELAY, FRAME, packets, select, type Bank, type Track } from './packets';
import { Reel, shiftOf, trim } from './reel';
import { menuWords } from '../shared/words';

/** bank -> what is in it, joined clip ids -> where, in seconds. Made by art/audio/codriver/make.py */
export type VoiceSheet = Record<string, Record<string, [at: number, seconds: number]>>;
export interface VoicePiece { bank: string; key: string; at: number; seconds: number }

/** single words, remarks, the switch and the open line: always there */
export const VOICE_COMMON = 'voice-common';
/** whole notes and the likeliest calls of random stages */
export const VOICE_RANDOM = 'voice-random';
/** what stands in the menus, by its text (shared/words.ts) */
export const VOICE_WORDS = 'voice-words';
/** half the memory of the usual 48 kHz; there is nothing above 4 kHz on this radio */
const RATE = 24000;
/** seconds in a frame of a recording */
const TURN = FRAME / 16000;

/** the bank with every call of this stage, or the one for stages nobody has seen before */
export function stageBank(sheet: VoiceSheet, stage: string): string {
  const bank = 'voice-' + stage, there = bank.replace(/-back$/, '');
  return sheet[bank] ? bank : sheet[there] ? there : VOICE_RANDOM; // the welcome is the same, however one gets there
}

/** What is open on this road. Nobody has recorded the other way of a stage: the way there has some of its calls, and most of the rest are among those for roads nobody has seen before */
export function roadBanks(sheet: VoiceSheet, stage: string): string[] {
  const own = stageBank(sheet, stage);
  return stage.endsWith('-back') && own !== VOICE_RANDOM && sheet[VOICE_RANDOM] ? [own, VOICE_RANDOM] : [own];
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

/** The recordings of the co-driver who has been chosen. Only the banks of the stage being driven are kept decoded beside the common one. Nothing in here ever throws:
 *  what cannot be loaded is said with what is there. */
export class VoiceBanks {
  private who: CoDriverId = 'rory';
  private sheet: VoiceSheet = {};
  private sheetJob?: Promise<void>;
  private reel?: Reel;
  private bytes = new Map<string, Promise<Bank>>();
  private jobs = new Map<string, Promise<void>>();
  private sound = new Map<string, { buffer: AudioBuffer; shift: number }>();
  /** the banks in use beside the common one */
  private roads: string[] = [];

  /** Somebody else gets in: nothing of the last one stays, and what is still on its way comes too late. False if they sat there already. */
  use(who: CoDriverId): boolean {
    if (who === this.who) return false;
    this.reel = undefined;
    this.who = who; this.sheet = {}; this.sheetJob = undefined; this.roads = [];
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
    return planVoice(clips, this.sheet, [...this.roads, VOICE_COMMON].filter(name => this.sound.has(name)));
  }

  get(piece: VoicePiece): { buffer: AudioBuffer; from: number } | undefined {
    const sound = this.sound.get(piece.bank);
    return sound && { buffer: sound.buffer, from: Math.max(0, piece.at + sound.shift) };
  }

  private async each(stage: string | undefined, job: (name: string) => Promise<unknown>): Promise<void> {
    const { who, bytes } = this, dir = `audio/voices/${who}/`;
    const encoded = globalThis.__PACKS__?.[dir + 'radio.json'];
    // A late radio can join in once the car is moving. It must never hold up the start. One that has failed is switched on again for the next road.
    const loading = this.banks(dir, stage, job).catch(error => {
      if (bytes !== this.bytes) return;
      this.reel = undefined;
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
    if (bytes !== this.bytes) return;
    if (stage !== undefined) this.change(roadBanks(this.sheet, stage));
    await Promise.all([VOICE_COMMON, ...this.roads].map(job));
  }

  private change(banks: string[]): void {
    for (const old of this.roads) if (!banks.includes(old)) { this.sound.delete(old); this.bytes.delete(old); }
    this.roads = banks;
  }

  private read(name: string): Promise<Bank> {
    const { bytes } = this;
    let job = bytes.get(name);
    if (!job) {
      const dir = `audio/voices/${this.who}/`;
      job = globalThis.__PACKS__?.[dir + 'radio.json']
        ? (this.reel ??= new Reel(dir)).read(name)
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
        const ready = bank.spans ? await trim(ctx, decoded, bank.spans) : { buffer: decoded, shift: shiftOf(decoded) };
        bytes.delete(name);
        if (name === VOICE_COMMON || this.roads.includes(name)) sound.set(name, ready);
      }).finally(() => jobs.delete(name));
      jobs.set(name, job);
    }
    return job;
  }
}

/** a recording of some words, and where in it they are */
export interface Said { buffer: AudioBuffer; from: number; seconds: number }

/** The words that stand in the menus, read by one voice for everybody. They are fetched when the first one is wanted; whatever has not been recorded is not said.
 *  In the finished game only the lines of the page that is being read are decoded: all of them together would fill 60 MB and more. */
export class WordBook {
  private words: VoiceSheet[string] = {};
  private track?: Track;
  private sound?: { buffer: AudioBuffer; shift: number };
  private job?: Promise<void>;
  private open(ctx: BaseAudioContext): Promise<void> {
    return this.job ??= (async () => {
      const dir = 'audio/voices/rory/', words = (await fetchJSON<VoiceSheet>(dir + 'codriver.json'))[VOICE_WORDS]; if (!words) return;
      if (globalThis.__PACKS__?.[dir + 'radio.json']) this.track = packets(new Uint8Array(await fetchBytes(dir + VOICE_WORDS + '.webm')));
      else { const buffer = await decode(ctx, await fetchBytes(dir + VOICE_WORDS + '.mp3')); this.sound = { buffer, shift: shiftOf(buffer) }; }
      this.words = words;
    })().catch(error => { console.warn('Nobody reads the menus out', error); });
  }
  /** these texts one after the other, without those that nobody has recorded */
  async say(ctx: BaseAudioContext, texts: readonly string[]): Promise<Said[]> {
    await this.open(ctx);
    const { words, track } = this, spots = texts.flatMap(text => menuWords(text, id => !!words[id])).map(id => words[id]); if (!spots.length) return [];
    if (!track) { const { buffer, shift } = this.sound!; return spots.map(([start, seconds]) => ({ buffer, from: Math.max(0, start + shift), seconds })); }
    const cuts = [0, 7], starts: number[] = []; let frames = 7; // the tick goes first
    for (const [start, seconds] of spots) {
      const from = Math.floor(start / TURN), to = Math.ceil((start + seconds) / TURN + DELAY / FRAME);
      starts.push(start + (frames - from) * TURN); cuts.push(from, to); frames += to - from;
    }
    const { bytes, spans } = select(track, cuts), { buffer, shift } = await trim(ctx, await decode(ctx, bytes), spans!);
    return spots.map(([, seconds], i) => ({ buffer, from: starts[i] + shift, seconds }));
  }
}

async function decode(ctx: BaseAudioContext, bytes: ArrayBuffer): Promise<AudioBuffer> {
  try {
    return await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.slice(0));
  } catch {
    return ctx.decodeAudioData(bytes.slice(0));
  }
}
