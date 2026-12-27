import { MAKERS } from '../shared/privateer/makers.ts';
import { ease } from '../gfx/opening/motion.ts';

export interface Card { from: number; to: number; name: string; line: string; side?: 'left' | 'right'; sign?: 'club' | 'cone' | 'anchor' }
export type { Title } from '../gfx/opening/works/badge.ts';
export const cast: Card[] = [
  { from: 2.25, to: 5.75, name: 'The Stavewick and District Motor Club', line: 'presents', sign: 'club' },
  { from: 14.5, to: 17.5, name: 'House Wade', line: 'Everybody had one. Nobody remembers buying it.', side: 'right' },
  { from: 19.5, to: 22.5, name: 'Mr Frost', line: 'In charge of the soft compound.', sign: 'cone' },
  { from: 25.5, to: 28.5, name: 'The crossing patrol', line: 'By appointment to the ferry.', sign: 'anchor' },
  { from: 30.75, to: 33.75, name: 'House Lambkin', line: 'Farm machinery. They know it’s too fast.', side: 'right' },
];

const marks = {
  club: 'M10 16H54V20H10Z M13 23h10v8H13zm20 0h10v8H33z M23 31h10v8H23zm20 0h10v8H43z M13 39h10v8H13zm20 0h10v8H33z M10 50H54V54H10Z',
  cone: 'M30 6Q42 13 41 19Q48 25 45 32L48 33V37H16V33L20 32Q18 27 24 22Q23 18 30 14Z M20 40H44L32 59Z',
  anchor: 'M29 21A8 8 0 1 1 35 21V26H47V31H35V48Q45 47 49 40L44 39L57 32L56 47L53 44Q48 54 32 58Q16 54 11 44L8 47L7 32L20 39L15 40Q19 47 29 48V31H17V26H29Z M29 14A3 3 0 1 0 35 14A3 3 0 1 0 29 14Z',
};
type Pen = CanvasRenderingContext2D;
const tau = Math.PI*2;

// A moving brass rim and a still enamel centre. The two layers are painted once, at twice print size.
function sheet(width: number, height: number) {
  const c = document.createElement('canvas'); c.width = 2*width; c.height = 2*height;
  const pen = c.getContext('2d')!; pen.scale(2,2); return pen;
}
function alloy(c: Pen, y: number, h: number) {
  const g = c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#fff9dc'); g.addColorStop(.39,'#ffdb82'); g.addColorStop(.56,'#c18a45');
  g.addColorStop(.9,'#ffda84'); g.addColorStop(1,'#ffe7ad'); return g;
}
function gear() {
  const c = sheet(128,128); c.translate(64,64);
  c.beginPath();
  for (let i=0; i<22; i++) for (const [j,r] of [[-.5,53],[-.29,53],[-.19,61],[.19,61],[.29,53]]) {
    const a = tau*(i+j)/22; c.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  c.closePath(); c.fillStyle = alloy(c,-61,122); c.fill();
  c.lineWidth = 2; c.strokeStyle = '#77401e'; c.stroke();
  c.beginPath(); c.arc(0,0,50,0,tau); c.stroke();
  return c.canvas;
}
function impression(card: Card) {
  const m = MAKERS.find(m => 'House '+m.name === card.name), c = sheet(970,172);
  const name = card.name.toUpperCase(), club = card.sign === 'club';
  const font = club ? '600 42px "FOC Cond"' : '700 54px "FOC Cond"';
  c.font = font; c.letterSpacing = club ? '2px' : '3px';
  const top = Math.min(787,c.measureText(name).width);
  c.font = '500 35px "FOC Text"'; c.letterSpacing = '.4px';
  const bottom = Math.min(740,c.measureText(card.line).width);
  const width = Math.max(top,bottom), gold = alloy(c,27,55);
  c.save(); c.translate(84,86);
  c.beginPath(); c.arc(0,0,46,0,tau);
  const enamel = c.createLinearGradient(0,-45,0,44);
  enamel.addColorStop(0,m?.ink ?? (card.sign === 'cone' ? '#9a3a2a' : '#155362')); enamel.addColorStop(1,'#101419');
  c.fillStyle = enamel; c.fill(); c.strokeStyle = '#513018'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.arc(0,0,41,0,tau); c.lineWidth = 1; c.strokeStyle = '#ffea97'; c.stroke();
  c.translate(-40,-40); c.scale(1.25,1.25);
  c.fillStyle = alloy(c,6,56); c.shadowColor = '#000a'; c.shadowOffsetY = 4;
  c.fill(new Path2D(m?.sign ?? marks[card.sign ?? 'club']),'evenodd'); c.restore();
  c.translate(167,0);
  c.shadowColor = '#160f07'; c.shadowOffsetY = 4; c.shadowBlur = 6;
  c.fillStyle = gold; c.font = font; c.letterSpacing = club ? '2px' : '3px';
  c.fillText(name,0,77,787);
  c.fillStyle = '#ecc56e'; c.fillRect(1,89,width,1.5);
  c.fillStyle = '#fff5d7'; c.font = '500 35px "FOC Text"'; c.letterSpacing = '.4px';
  c.fillText(card.line,0,130,740);
  return { card, print:c.canvas, reach:width+167 };
}

export function titles(cards: Card[] = cast) {
  const rim = gear(), prints = cards.map(impression);
  return (c: Pen, t: number) => {
    for (let i=0; i<prints.length; i++) {
      const {card, print, reach} = prints[i];
      if (t <= card.from || t >= card.to) continue;
      const a = ease(t,card.from,card.from+.26), b = ease(t,card.to-.23,card.to), right = card.side === 'right';
      const shut = 1-a+b, x = right ? 1846-reach : 58;
      c.save(); c.scale(c.canvas.height/1080,c.canvas.height/1080);
      c.translate(x+(right ? c.canvas.width/c.canvas.height*1080-1920 : 0),873);
      c.globalAlpha = 1-shut;
      c.save(); c.translate(reach*.47,84); c.scale(reach*1.03,259);
      const shade = c.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'#080e11c0'); shade.addColorStop(.5,'#0c10148f'); shade.addColorStop(1,'#060a0e00');
      c.fillStyle = shade; c.fillRect(-1,-1,2,2); c.restore();
      c.translate(84,86); c.rotate((a+b)*Math.PI*.68);
      c.drawImage(rim,-64,-64,128,128); c.rotate(-(a+b)*Math.PI*.68);
      c.scale(1,Math.cos(1.54*shut)); c.drawImage(print,-84,-86,970,172);
      c.restore();
    }
  };
}
