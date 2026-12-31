/**
 * The table in the host's own game: lets the others in, tells everybody how things stand, and calls out in the house what is on (home.ts).
 * The host sits at it like everybody else, on a line that does not leave the computer (`own`), so there is one kind of player and not two.
 */
import type { Home, Sign } from './home.ts';
import { RUBBISH } from './guest.ts';
import { inside, type Exchange, type Line } from './line.ts';
import { PartyHost, type ToGuest } from './party.ts';
import { properFromGuest } from './proper.ts';
import { POSE_BYTES } from './wire.ts';

/** ms: a line on which nobody has sat down by then is closed */ const DUMB = 10000;
export interface HostNeeds { home: Home; exchange: Exchange; build: string; /** this computer's clock, ms; it is everybody's */ time: () => number; seats?: number; /** see party.ts */ lead?: number }

export class Host {
  /** the host's own way to the table */ readonly own: Line;
  private readonly party: PartyHost;
  /** who sits where */ private readonly lines: (Line | null)[] = [];
  /** has come, and has not sat down yet */ private readonly strangers = new Map<Line, number>();
  private readonly clock: ReturnType<typeof setInterval>;
  private key = ''; private sign = ''; private closed = false;
  constructor(private readonly o: HostNeeds) {
    this.party = new PartyHost(o.time, (seat, m) => this.tell(this.lines[seat], m), o.build, o.seats, o.lead);
    const [own, table] = inside(); this.own = own; this.serve(table, true); this.clock = setInterval(() => { this.party.tick(); for (const [line, since] of this.strangers) if (o.time() - since > DUMB) line.close(); this.call(); }, 1000);
  }
  close(): void {
    if (this.closed) return; this.closed = true; clearInterval(this.clock); this.party.leave(0); this.o.home.host(null); for (const l of [...this.lines, ...this.strangers.keys()]) l?.close();
  }

  private tell(line: Line | null | undefined, m: ToGuest): void { line?.say(JSON.stringify(m)); }
  private serve(line: Line, own = false): void {
    if (!own) this.strangers.set(line, this.o.time()); let seat = -1, wrong = 0; const { party, lines } = this, sits = () => seat >= 0 && lines[seat] === line;
    line.hear({
      open() {},
      word: text => {
        let m: unknown; try { m = JSON.parse(text); } catch { /* not proper either */ }
        if (!properFromGuest(m)) { if (++wrong >= RUBBISH) line.close(); return; } wrong = 0; if (this.closed || (m.t === 'hello' ? seat >= 0 : !sits())) return;
        if (m.t === 'hello') {
          if (own) this.key = m.key; else if (m.key === this.key) { this.tell(line, { t: 'taken' }); line.close(); return; } // the host's page, opened a second time: that one is somebody else
          let old: Line | null | undefined; const got = party.enter(m, at => { old = lines[at]; lines[seat = at] = line; this.strangers.delete(line); });
          if (typeof got !== 'number') { this.tell(line, { t: 'no', why: got, build: this.o.build }); line.close(); return; } if (old) { this.tell(old, { t: 'taken' }); old.close(); }
        } else { party.hear(seat, m); if (m.t === 'bye') { lines[seat] = null; line.close(); } }
        this.call();
      },
      pose: bytes => { if (sits() && bytes.byteLength === POSE_BYTES) for (let i = 0; i < lines.length; i++) if (i !== seat) lines[i]?.pose(bytes); },
      gone: () => { this.strangers.delete(line); if (this.closed || !sits()) return; lines[seat] = null; party.lost(seat); this.call(); },
    });
  }
  private call(): void {
    const { seats, road, phase } = this.party.party, me = seats[0]; if (!me || this.closed) return; const sign: Sign = { name: me.name, build: this.o.build, road, players: seats.filter(Boolean).length, seats: seats.length, driving: phase !== 'lobby' }, text = JSON.stringify(sign);
    if (text !== this.sign) { this.sign = text; this.o.home.host(sign, async note => { const got = await this.o.exchange.answer(note); if (this.closed) got.line.close(); else this.serve(got.line); return got.note; }); }
  }
}
