// A bank may have hundreds of people in shot. Spend the detail budget
// from the lens outwards, even if the nearest person is in the last batch.
export const CLOSE = 17, FAR = 39;
const LIMIT = 385000;

interface Group {
  lods: { triangles: number }[];
  selected: Uint32Array;
  scratch: Uint32Array[];
}

export interface Seat {
  id: number;
  front?: Group;
  far?: Group;
  next?: Seat;
}

export class Rows {
  private first: (Seat | undefined)[] = new Array(FAR);
  private needed = 0;

  enter(p: Seat, group: Group, d2: number, zoom: number) {
    const row = Math.min(FAR-1, Math.floor(Math.sqrt(d2) / zoom));
    this.needed += group.lods[1].triangles;
    p.front = group; p.next = this.first[row]; this.first[row] = p;
  }

  pick() {
    if (!this.needed) return;
    // Keep at least a third for close-ups. After that, put a face on
    // everybody in the next rows before sewing any more buttonholes.
    let budget = LIMIT, spare = Math.max(LIMIT/3, LIMIT-this.needed);
    this.needed = 0;
    for (let i = 0; i < FAR; i++) {
      for (let p = this.first[i]; p; p = p.next) {
        let b = p.front!, lod = 1;
        const extra = b.lods[0].triangles - b.lods[1].triangles;
        // Once somebody has to go without, so does everybody behind them, even with fewer pleats.
        if (i < CLOSE && extra <= spare) { spare -= extra; lod = 0; } else spare = 0;
        const cost = b.lods[lod].triangles;
        if (budget < cost) { b = p.far!; budget = lod = 0; }
        else budget -= cost;
        b.scratch[lod][b.selected[lod]++] = p.id;
      }
      this.first[i] = undefined;
    }
  }
}
