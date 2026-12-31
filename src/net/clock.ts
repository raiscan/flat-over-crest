/** ms by which two honest clocks may drift apart in a few answers */
const DRIFT = 5;
/** the host's clock, found by asking what time it is: the quickest answer of the last few is the best one */
export class Clock {
  private asks: { round: number; ahead: number }[] = [];
  /** ms to add to this computer's clock */ ahead = 0;
  /** ms there and back */ round = 0;
  get known(): boolean { return this.asks.length > 0; }
  answer(sent: number, got: number, theirs: number): void {
    const round = got - sent, ahead = theirs - (sent + got) / 2;
    // An answer is wrong by half its way at most. Two that cannot both be right: one of the computers has slept in between, and the older ones are worth nothing.
    if (this.asks.some(a => Math.abs(a.ahead - ahead) > (a.round + round) / 2 + DRIFT)) this.asks.length = 0;
    this.asks.push({ round, ahead }); if (this.asks.length > 24) this.asks.shift();
    const best = this.asks.reduce((a, b) => b.round < a.round ? b : a); this.ahead = best.ahead; this.round = best.round;
  }
  /** another line: ask anew. Until there is an answer the time stays what it was */
  clear(): void { this.asks.length = 0; }
}
