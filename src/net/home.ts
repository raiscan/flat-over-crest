/**
 * The games in this house: what one computer calls out about its own, and the one note each way that two of them need before they can talk directly (line.ts).
 * A page cannot listen to the house. The program around it does (native/main.ts), or the computer that serves the page (tools/lan.ts); both with tools/home.ts. Where neither is there, nobody plays together.
 */
import { isName } from '../shared/names.ts';
import { readBuild } from '../shared/build.ts';
import { MOST } from './party.ts';
import { properRoad, type Road } from './road.ts';

/** what the house hears about a game */
export interface Sign { /** the host's, as a number (shared/names.ts) */ name: number; build: string; road: Road | null; players: number; seats: number; /** a race is on */ driving: boolean }
export interface Game extends Sign { id: string }
export interface Home {
  /** the games as they come and go, from now on; null: enough */
  look(found: ((games: Game[]) => void) | null): void;
  /** calls out our own game, and gives the answer to a note that comes; null: no longer */
  host(sign: Sign | null, knock?: (note: string) => Promise<string>): void;
  /** takes a note to that game and comes back with the answer. Rejects when nobody opens */
  knock(id: string, note: string): Promise<string>;
}

const whole = (x: unknown, from: number, to: number) => typeof x === 'number' && Number.isInteger(x) && x >= from && x <= to;
export function properSign(x: unknown): x is Sign {
  if (typeof x !== 'object' || x === null) return false; const s = x as Record<string, unknown>;
  return isName(s.name) && typeof s.build === 'string' && s.build.length < 80 && readBuild(s.build) !== null && (s.road === null || properRoad(s.road)) && whole(s.players, 1, MOST) && whole(s.seats, 2, MOST) && typeof s.driving === 'boolean';
}

/** what goes between a page and whoever listens to the house for it */
export type ToHouse = { t: 'look'; on: boolean } | { t: 'host'; sign: Sign | null } | { t: 'knock'; no: number; id: string; note: string } | { t: 'answer'; no: number; note: string | null };
export type FromHouse = { t: 'games'; games: Game[] } | { t: 'knock'; no: number; note: string } | { t: 'answer'; no: number; note: string | null };
/** the page's end of that */
export function remote(send: (m: ToHouse) => void): { home: Home; hear(m: FromHouse): void; /** the way there was broken: says once more what still counts */ again(): void } {
  let found: ((games: Game[]) => void) | null = null, open: ((note: string) => Promise<string>) | undefined, sign: Sign | null = null, no = 0; const asked = new Map<number, { yes(note: string): void; no(e: Error): void }>();
  return {
    home: {
      look(f) { found = f; send({ t: 'look', on: !!f }); },
      host(s, knock) { if (knock) open = knock; if (!s) open = undefined; sign = s; send({ t: 'host', sign: s }); },
      knock: (id, note) => new Promise((yes, not) => { asked.set(++no, { yes, no: not }); send({ t: 'knock', no, id, note }); }),
    },
    hear(m) {
      if (m.t === 'games') found?.(m.games);
      else if (m.t === 'answer') { const a = asked.get(m.no); asked.delete(m.no); if (m.note === null) a?.no(new Error('nobody opens')); else a?.yes(m.note); }
      else void (open ? open(m.note) : Promise.reject()).then(note => send({ t: 'answer', no: m.no, note }), () => send({ t: 'answer', no: m.no, note: null }));
    },
    again() { for (const a of asked.values()) a.no(new Error('nobody opens')); asked.clear(); if (found) send({ t: 'look', on: true }); if (sign) send({ t: 'host', sign }); },
  };
}

/** over the computer that serves this page */
function served(url: string): Home {
  let socket: WebSocket | null = null; const wire = remote(m => { if (socket?.readyState === 1) socket.send(JSON.stringify(m)); });
  const call = () => { const s = socket = new WebSocket(url); s.onopen = () => wire.again(); s.onmessage = e => { if (typeof e.data === 'string') wire.hear(JSON.parse(e.data) as FromHouse); }; s.onclose = () => { setTimeout(call, 1000); }; }; call();
  return wire.home;
}
/** the way into the house from this page; null: there is none, and nothing about playing together is shown */
export function homeHere(): Home | null {
  const own = (globalThis as { atHome?: Home }).atHome; if (own) return own;
  return document.querySelector('meta[name="foc-home"]') ? served(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/home`) : null;
}
