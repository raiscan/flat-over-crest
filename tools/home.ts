/**
 * Listens to the house and calls into it, for a page that cannot (src/net/home.ts): in the game's own window (native/main.ts) and behind the served page (lan.ts).
 *
 * Every computer has an ear, the same port for all, and a mouth with a port of its own. Whoever looks calls "who" once a second, whoever hosts calls out its game once
 * a second, both with the mouth and into every network at home. The notes go from mouth to mouth. A firewall that keeps strangers from the ear lets the answer to something
 * the mouth has just said through: so one computer that may be called is enough for two. Neither is open unless somebody hosts or looks.
 */
import { createSocket, type Socket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import { randomUUID } from 'node:crypto';
import { properNote } from '../src/net/line.ts';
import { properSign, type FromHouse, type Game, type Home, type Sign, type ToHouse } from '../src/net/home.ts';

/** the port on which everybody listens (UDP) */
export const EAR = 5207;
/** ms: how often one calls, after what silence a game is gone, how often and how long one knocks */
const BEAT = 1000, SILENT = 3500, AGAIN = 400, ENOUGH = 6000;
/** more than this is nobody's game: letters in one message, games in the list, knocks answered in ten seconds */
const LONG = 8192, GAMES = 20, KNOCKS = 20;

const mine = () => {
  const list = Object.entries(networkInterfaces()).flatMap(([name, all]) => (all ?? []).filter(a => a.family === 'IPv4' && !a.internal).map(a => ({ name, address: a.address, netmask: a.netmask })));
  const home = list.filter(({ name, address }) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(address) && !/^(docker|br-|veth|virbr|vmnet|vbox|virtualbox|vmware|tailscale|wg|tun|tap|zt|zerotier|lxc|podman)/i.test(name));
  return home.length ? home : list;
};
/** this computer's addresses at home: the ones a router gives out, not those of virtual machines and private networks across the world */
export const addresses = (): string[] => mine().map(a => a.address);
/** at home: this computer, and the addresses a router gives out. Private networks across the world (100.64 and up) are not, and some of them pass by the firewall */
export const near = (ip = ''): boolean => /^(::ffff:)?(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\.|^::1$/i.test(ip);

/** A browser does not say its address in a note but a made-up name, which not every network can look up. We know where the note has come from: each such line gets a twin that says it */
export function reachable(note: string, ip: string): string {
  const lines = note.split('\r\n'), HIDDEN = /^(a=candidate:\S+ \d+ \S+ \d+ )\S+\.local (\d+) /, port = (l: string) => /^a=candidate:\S+ \d+ (\S+) \d+ \S+ (\d+) /.exec(l)?.slice(1).join(), plain = new Set(lines.filter(l => !HIDDEN.test(l)).map(port));
  return lines.flatMap(l => HIDDEN.test(l) && !plain.has(port(l)) ? [l, l.replace(HIDDEN, `$1${ip} $2 `)] : [l]).join('\r\n');
}

export interface Net { ear: number; /** where a call goes: every network at home */ shout(): [address: string, port: number][] }
const everywhere = (): [string, number][] => [...new Set(mine().map(({ address, netmask }) => { const m = netmask.split('.').map(Number); return address.split('.').map((x, i) => Number(x) | ~m[i]! & 255).join('.'); }))].map(a => [a, EAR]);

export class House implements Home {
  /** our own game's, while there is one */ key: string | null = null;
  private readonly net: Net;
  private ear: Socket | null = null; private mouth: Socket | null = null; private beat: ReturnType<typeof setInterval> | null = null;
  private found: ((games: Game[]) => void) | null = null; private told = '';
  private sign: Sign | null = null; private open: ((note: string) => Promise<string>) | undefined;
  /** the games out there and where they can be reached; kept a while longer than they are shown, for whoever has to come back */
  private readonly games = new Map<string, { sign: Sign; at: number; address: string; port: number }>();
  /** who has asked for ours */ private readonly asked = new Map<string, [string, number]>();
  private readonly answers = new Map<string, Promise<string>>(); private knocks: number[] = [];
  private readonly waiting = new Map<string, (note: string) => void>();
  constructor(net: Partial<Net> = {}) { this.net = { ear: EAR, shout: everywhere, ...net }; }

  look(found: ((games: Game[]) => void) | null): void { this.found = found; this.told = ''; this.wake(); if (found) { this.show(); this.call(); } }
  host(sign: Sign | null, knock?: (note: string) => Promise<string>): void {
    if (knock) this.open = knock; const was = this.key;
    if (sign) { this.key ??= randomUUID(); this.sign = sign; this.wake(); this.call(); return; }
    if (was) for (const [address, port] of [...this.net.shout(), ...this.asked.values()]) this.say({ t: 'off', key: was }, address, port);
    this.key = this.sign = null; this.open = undefined; this.asked.clear(); this.answers.clear(); this.wake();
  }
  knock(id: string, note: string): Promise<string> {
    const game = this.games.get(id); if (!game) return Promise.reject(new Error('there is no such game')); const no = randomUUID(); let timer: ReturnType<typeof setInterval>;
    return new Promise<string>((yes, not) => {
      const from = performance.now(), say = () => { if (performance.now() - from > ENOUGH) { this.waiting.delete(no); not(new Error('nobody opens')); } else this.say({ t: 'knock', key: id, no, note }, game.address, game.port); };
      this.waiting.set(no, back => { if (back) yes(back); else not(new Error('they do not want us')); }); this.wake(); say(); timer = setInterval(say, AGAIN);
    }).finally(() => { clearInterval(timer); this.wake(); });
  }
  close(): void { this.host(null); this.found = null; this.waiting.clear(); this.wake(); }

  /** something was said in the house; `address` and `port` are the mouth it came from */
  hear(what: Uint8Array | string, address: string, port: number): void {
    if (!near(address) || what.length > LONG) return; let m: Record<string, unknown>;
    try { m = JSON.parse(typeof what === 'string' ? what : new TextDecoder().decode(what)); } catch { return; } if (typeof m !== 'object' || m === null || m.foc !== 1) return;
    const { key, no } = m, id = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64;
    if (m.t === 'who') { if (!this.sign) return; if (this.asked.size < 50) this.asked.set(`${address} ${port}`, [address, port]); this.say({ t: 'sign', key: this.key, sign: this.sign }, address, port); }
    else if (m.t === 'sign') {
      if (!id(key) || key === this.key || !properSign(m.sign)) return; const { name, build, road, players, seats, driving } = m.sign;
      if (this.games.size >= GAMES && !this.games.has(key)) return; this.games.set(key, { sign: { name, build, road, players, seats, driving }, at: performance.now(), address, port }); this.show();
    } else if (m.t === 'off') { if (id(key) && this.games.get(key)?.address === address) { this.games.get(key)!.at = -Infinity; this.show(); } }
    else if (m.t === 'knock') {
      if (key !== this.key || !this.key || !id(no) || !properNote(m.note) || !this.open) return; const who = `${address} ${port} ${no}`; let answer = this.answers.get(who);
      if (!answer) {
        const now = performance.now(); this.knocks = this.knocks.filter(t => now - t < 10000); if (this.knocks.length >= KNOCKS) return; this.knocks.push(now);
        this.answers.set(who, answer = this.open(reachable(m.note, address)).catch(() => '')); if (this.answers.size > KNOCKS) this.answers.delete(this.answers.keys().next().value!);
      }
      void answer.then(note => this.say({ t: 'answer', no, note }, address, port));
    } else if (m.t === 'answer') { if (!id(no) || m.note !== '' && !properNote(m.note)) return; const back = this.waiting.get(no); this.waiting.delete(no); back?.(m.note && reachable(m.note as string, address)); }
  }

  private say(m: object, address: string, port: number): void { const { mouth } = this; if (!mouth) return; try { mouth.send(JSON.stringify({ foc: 1, ...m }), port, address, () => { /* a network that has just gone */ }); } catch { /* the same */ } }
  private call(): void {
    if (!this.sign && !this.found) return;
    for (const [address, port] of this.net.shout()) { if (this.found) this.say({ t: 'who' }, address, port); if (this.sign) this.say({ t: 'sign', key: this.key, sign: this.sign }, address, port); }
  }
  private show(): void {
    if (!this.found) return; const now = performance.now(), games = [...this.games].filter(([, g]) => now - g.at < SILENT).map(([id, g]): Game => ({ id, ...g.sign })).sort((a, b) => a.name - b.name || (a.id < b.id ? -1 : 1)), text = JSON.stringify(games);
    if (text !== this.told) { this.told = text; this.found(games); }
  }
  /** opens and closes ear and mouth as they are needed */
  private wake(): void {
    const calls = !!this.sign || !!this.found, on = calls || this.waiting.size > 0;
    const socket = (port: number): Socket => { const s = createSocket({ type: 'udp4', reuseAddr: port > 0 }); s.on('message', (what, from) => this.hear(what, from.address, from.port)); return s; };
    if (on && !this.mouth) { const m = this.mouth = socket(0); m.on('error', () => { /* it goes on with whatever still works */ }); m.bind(0, () => { try { m.setBroadcast(true); } catch { /* closed again already */ } this.call(); }); }
    // without an ear, because another program has taken it for itself, the mouth still hears the answers
    if (calls && !this.ear) { const e = this.ear = socket(this.net.ear); e.on('error', () => { if (this.ear === e) try { e.close(); } catch { /* it was never open */ } }); e.bind(this.net.ear); }
    if (!calls && this.ear) { const e = this.ear; this.ear = null; try { e.close(); } catch { /* as above */ } }
    if (!on && this.mouth) { const m = this.mouth; this.mouth = null; setTimeout(() => { try { m.close(); } catch { /* as above */ } }, 100); } // the last word still has to go out
    if (calls && !this.beat) this.beat = setInterval(() => {
      const now = performance.now(); for (const [id, g] of this.games) if (now - g.at > 60000) this.games.delete(id); this.call(); this.show();
    }, BEAT); else if (!calls && this.beat) { clearInterval(this.beat); this.beat = null; }
  }
}

/**
 * The other end of `remote` (src/net/home.ts): a house for a page. Gives the ear for what the page says.
 * `from`: the address of the computer the page is open on. If that is another one, its notes must say so here already: they travel on from us, and would seem to come from us
 */
export function attend(house: House, send: (m: FromHouse) => void, from = ''): (m: unknown) => void {
  const ip = from.replace(/^::ffff:/i, ''), theirs = !ip || /^127\.|^::1$/.test(ip) ? (note: string) => note : (note: string) => reachable(note, ip);
  let no = 0; const asked = new Map<number, { yes(note: string): void; no(): void }>(), open = (note: string) => new Promise<string>((yes, not) => { asked.set(++no, { yes, no: () => not(new Error('they do not want them')) }); send({ t: 'knock', no, note }); });
  return what => {
    if (typeof what !== 'object' || what === null) return; const m = what as ToHouse;
    if (m.t === 'look') house.look(m.on ? games => send({ t: 'games', games }) : null);
    else if (m.t === 'host') { if (m.sign === null) house.host(null); else if (properSign(m.sign)) house.host(m.sign, open); }
    else if (m.t === 'knock') { const { no } = m; void (properNote(m.note) ? house.knock(String(m.id), theirs(m.note)) : Promise.reject()).then(note => send({ t: 'answer', no, note }), () => send({ t: 'answer', no, note: null })); }
    else if (m.t === 'answer') { const a = asked.get(m.no); asked.delete(m.no); if (properNote(m.note)) a?.yes(theirs(m.note)); else a?.no(); }
  };
}
