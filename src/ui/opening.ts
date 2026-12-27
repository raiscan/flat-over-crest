import { MAKERS } from '../shared/privateer/makers.ts';
import { ease } from '../gfx/opening/motion.ts';

export interface Card { from: number; to: number; name: string; line: string; side?: 'left' | 'right'; sign?: keyof typeof marks }
export type { Title } from '../gfx/opening/works/badge.ts';
export const cast: Card[] = [
  { from: 2.25, to: 5.75, name: 'The Stavewick and District Motor Club', line: 'presents', sign: 'club' },
  { from: 14.5, to: 17.5, name: 'House Wade', line: 'Everybody had one. Nobody remembers buying it.', side: 'right' },
  { from: 19.5, to: 22.5, name: 'Mr Frost', line: 'In charge of the soft compound.', sign: 'cone' },
  { from: 25.5, to: 28.5, name: 'The crossing patrol', line: 'By appointment to the ferry.', sign: 'anchor' },
  { from: 30.16, to: 32.84, name: 'House Lambkin', line: 'Farm machinery. They know it’s too fast.', side: 'right' },
  { from: 37.5, to: 40.5, name: 'House Norrbo', line: 'Square, because snow is easier to push.', side: 'right' },
  { from: 43.5, to: 46.5, name: 'Nick Snow', line: 'The bell’s on loan till December.', sign: 'bell' },
  { from: 49.5, to: 52.5, name: 'Arthur', line: 'One hundred, square left. Mind the tea.', sign: 'cup', side: 'right' },
  { from: 55.5, to: 58.5, name: 'House Maypole', line: 'No engine. They call that progress.' },
  { from: 63, to: 66, name: 'House Kitami', line: 'Four-wheel drive since before it was needed.', side: 'right' },
  { from: 69, to: 72, name: 'House Brenta', line: 'Wins everything. Rusts on the way home.' },
  { from: 73.5, to: 76.5, name: 'A sheep', line: 'As itself.', sign: 'sheep', side: 'right' },
];

const marks = {
  bell: 'M28 11V9A4 4 0 0 1 36 9V11Q47 15 48 31L49 39L55 46V49H9V46L15 39L16 31Q17 15 28 11Z M26 52A6 6 0 0 0 38 52Z M23 21L20 35H23L27 20Z',
  cup: 'M8 19H45V22H49Q58 22 58 31Q58 41 44 40L43 43Q42 48 36 48H18Q8 48 8 37Z M45 26V36Q53 36 53 31Q53 26 45 26Z M9 50H52L47 54H14Z M19 15Q21 11 17 6Q24 10 22 15Z M28 15Q30 11 26 6Q33 10 31 15Z',
  sheep: 'M16 37Q4 36 8 27Q9 21 14 22Q13 14 21 16Q27 8 34 15Q43 13 43 20L35 31L38 39H22V50H16Z M33 42H39V50H33Z M38 27L44 21L54 19L50 25L57 36L49 40Z M46 29A2 2 0 1 0 50 29A2 2 0 1 0 46 29Z',
  club: 'M10 16H54V20H10Z M13 23h10v8H13zm20 0h10v8H33z M23 31h10v8H23zm20 0h10v8H43z M13 39h10v8H13zm20 0h10v8H33z M10 50H54V54H10Z',
  cone: 'M30 6Q42 13 41 19Q48 25 45 32L48 33V37H16V33L20 32Q18 27 24 22Q23 18 30 14Z M20 40H44L32 59Z',
  anchor: 'M29 21A8 8 0 1 1 35 21V26H47V31H35V48Q45 47 49 40L44 39L57 32L56 47L53 44Q48 54 32 58Q16 54 11 44L8 47L7 32L20 39L15 40Q19 47 29 48V31H17V26H29Z M29 14A3 3 0 1 0 35 14A3 3 0 1 0 29 14Z',
};
type Pen = CanvasRenderingContext2D;
const tau = Math.PI*2;

// A moving brass rim and a still enamel centre. The two layers are painted once. For recording there are two samples on each axis.
function sheet(width: number, height: number, samples: number) {
  const c = document.createElement('canvas'); c.width = samples*width; c.height = samples*height;
  const pen = c.getContext('2d')!; pen.scale(samples,samples); return pen;
}
function alloy(c: Pen, y: number, h: number) {
  const g = c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#fff9dc'); g.addColorStop(.39,'#ffdb82'); g.addColorStop(.56,'#c18a45');
  g.addColorStop(.9,'#ffda84'); g.addColorStop(1,'#ffe7ad'); return g;
}
function gear(samples: number) {
  const c = sheet(128,128,samples); c.translate(64,64);
  c.beginPath();
  for (let i=0; i<22; i++) for (const [j,r] of [[-.5,53],[-.29,53],[-.19,61],[.19,61],[.29,53]]) {
    const a = tau*(i+j)/22; c.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  c.closePath(); c.fillStyle = alloy(c,-61,122); c.fill();
  c.lineWidth = 2; c.strokeStyle = '#79831e'; c.stroke();
  c.beginPath(); c.arc(0,0,50,0,tau); c.stroke();
  return c.canvas;
}
function impression(card: Card, samples: number) {
  const m = MAKERS.find(m => 'House '+m.name === card.name), c = sheet(1220,202,samples);
  const name = card.name.toUpperCase(), club = card.sign === 'club';
  const font = club ? '600 48px "FOC Cond"' : '700 59px "FOC Cond"';
  c.font = font; c.letterSpacing = club ? '2px' : '3px';
  const top = Math.min(983,c.measureText(name).width);
  c.font = '500 49px "FOC Text"'; c.letterSpacing = '.4px';
  const bottom = Math.min(983,c.measureText(card.line).width);
  const width = Math.max(top,bottom), gold = alloy(c,31,61);
  c.save(); c.translate(106,101); c.scale(1.375,1.375);
  c.beginPath(); c.arc(0,0,46,0,tau);
  const enamel = c.createLinearGradient(0,-45,0,44);
  enamel.addColorStop(0,m?.ink ?? (card.sign === 'cone' ? '#9a3a2a' : '#155362')); enamel.addColorStop(1,'#101419');
  c.fillStyle = enamel; c.fill(); c.strokeStyle = '#513018'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.arc(0,0,41,0,tau); c.lineWidth = 1; c.strokeStyle = '#ffea97'; c.stroke();
  c.translate(-40,-40); c.scale(1.25,1.25);
  c.fillStyle = alloy(c,6,56); c.shadowColor = '#000a'; c.shadowOffsetY = 4;
  c.fill(new Path2D(m?.sign ?? marks[card.sign ?? 'club']),'evenodd'); c.restore();
  c.translate(213,0);
  c.shadowColor = '#160f07'; c.shadowOffsetY = 4; c.shadowBlur = 6;
  c.fillStyle = gold; c.font = font; c.letterSpacing = club ? '2px' : '3px';
  c.fillText(name,0,86,983);
  c.fillStyle = '#ecc56e'; c.fillRect(1,99,width,2);
  c.fillStyle = '#fff5d7'; c.font = '500 49px "FOC Text"'; c.letterSpacing = '.4px';
  c.fillText(card.line,0,154,983);
  return { card, print:c.canvas, reach:width+213 };
}

export function titles(cards: Card[] = cast, samples = 2, stop?: AbortSignal) {
  const rim = gear(samples), prints = cards.map(card => impression(card,samples));
  stop?.addEventListener('abort', () => {
    rim.width = 0;
    for (const {print} of prints) print.width = 0;
  }, {once:true});
  return (c: Pen, t: number) => {
    for (let i=0; i<prints.length; i++) {
      const {card, print, reach} = prints[i];
      if (t <= card.from || t >= card.to) continue;
      const a = ease(t,card.from,card.from+.26), b = ease(t,card.to-.23,card.to), right = card.side === 'right';
      const shut = 1-a+b, scale = Math.min(c.canvas.width/1920,c.canvas.height/1080);
      c.save(); c.scale(scale,scale);
      c.translate(right ? c.canvas.width/scale-64-reach : 48,c.canvas.height/scale-234);
      c.globalAlpha = 1-shut;
      c.save(); c.translate(reach*.47,101); c.scale(reach*1.01,266);
      const shade = c.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'#080e11c0'); shade.addColorStop(.5,'#0c10148f'); shade.addColorStop(1,'#060a0e00');
      c.fillStyle = shade; c.fillRect(-1,-1,2,2); c.restore();
      c.translate(106,101); c.rotate((a+b)*Math.PI*.68);
      c.drawImage(rim,-88,-88,176,176); c.rotate(-(a+b)*Math.PI*.68);
      c.scale(1,Math.cos(1.54*shut)); c.drawImage(print,-106,-101,1220,202);
      c.restore();
    }
  };
}
