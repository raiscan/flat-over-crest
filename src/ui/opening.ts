/** The recorder prints these on a clear sheet over the picture. Times count from black. */
export interface Card { from: number; to: number; name: string; line: string; side?: 'left' | 'right' }
export type { Title } from '../gfx/opening/works/badge.ts';
export const cast: Card[] = [
  { from: 2.25, to: 5.75, name: 'The Stavewick and District Motor Club', line: 'presents' },
];

export function lettering(c: CanvasRenderingContext2D, t: number, cards: Card[]) {
  let card: Card | undefined;
  for (let i = 0; i < cards.length; i++) if (t >= cards[i].from && t < cards[i].to) card = cards[i];
  if (!card) return;
  const { name,line,from:a,to:b } = card, w = 716, h = 130;
  const lift = Math.min(1, (t - a) * 5, (b - t) * 5);
  c.save(); c.scale(c.canvas.width / 1920, c.canvas.height / 1080);
  c.translate(card.side === 'right' ? 1478 : 442, 884 + 38 * (1-lift));
  c.globalAlpha = lift; c.textAlign = 'center'; c.textBaseline = 'middle';
  const gold = c.createLinearGradient(0, -h/2, 0, h/2);
  gold.addColorStop(0, '#cc8b3d'); gold.addColorStop(.38, '#ffebad'); gold.addColorStop(1, '#ba773b');
  c.shadowColor = '#100901c0'; c.shadowBlur = 18; c.shadowOffsetY = 13;
  c.fillStyle = '#102c32'; c.strokeStyle = gold; c.lineWidth = 5;
  c.beginPath(); c.roundRect(-w/2,-h/2,w,h,h*.14); c.fill(); c.shadowColor = 'transparent'; c.stroke();
  c.fillStyle = gold;
  for (const sign of [-1,1]) { c.beginPath(); c.arc(sign*(w/2 - h*.16), 0, h*.035, 0, Math.PI*2); c.fill(); }
  c.font = '900 ' + h*.43 + 'px sans-serif'; c.fillText(name, 0, -h*.115, w - h*.65);
  c.fillStyle = '#fff3d3'; c.font = 'italic ' + h*.23 + 'px serif'; c.fillText(line, 0, h*.218, w - h*.64);
  c.restore();
}
