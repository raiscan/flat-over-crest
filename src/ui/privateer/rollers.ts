/** Small sections from the workshop manual. Yellow moves, blue is the passing air or the road. */
import { Pressure, pull } from '../../sim/induction.ts';
import type { Tuning } from '../../sim/tuning.ts';
import { bump, gears, lean, shares, wind } from '../../sim/instruments.ts';
import { distance } from '../../sim/workshop.ts';
import type { Motor } from '../../shared/privateer/motor.ts';
import type { Drawing, Extra } from '../../shared/privateer/specials.ts';
import { s, svg, h } from '../dom.ts';
import { css } from '../css.ts';

const path = (d: string, cls = '') => s('path', { d, class: cls });
const circle = (cx: number, cy: number, r: number, cls = '') => s('circle', { cx, cy, r, class: cls });
const moving = (cls: string, ...els: SVGElement[]) => s('g', { class: cls }, ...els);
function wheel(x: number, y: number, r: number, teeth = false, back = false) {
  const blades = Array.from({ length: teeth ? 12 : 7 }, (_,i) => s('path', {
    d: teeth ? 'M-3 -17V-21H3V-17' : 'M-2 -4Q-2 -12 8 -15Q2 -10 3 -3Z', transform: 'rotate('+i*360/(teeth ? 12 : 7)+')', fill: 'currentColor',
  }));
  return s('g', { transform: 'translate('+x+' '+y+') scale('+r/20+')' },
    circle(0,0,teeth ? 17 : 20), moving(back ? 'wind back' : 'wind',circle(0,0,4),...blades));
}

export function sketch(kind: Drawing) {
  const a = svg('0 0 128 84','tune-sketch'), p = (d: string) => path(d), flow = (d: string) => path(d,'flow');
  switch (kind) {
    case 'pair': case 'turbo':
      a.append(p('M11 11H44V19M84 65V73H117M57 38H71M57 46H71'),wheel(35,42,22),wheel(93,42,22),flow('M1 16H25L35 22M93 62L103 68H127'));
      if (kind === 'pair') a.append(path('M6 60L17 71H45M83 13H111L122 24','blue')); break;
    case 'impeller':
      a.append(wheel(56,43,29),p('M56 8H112V22H84M20 43A36 36 0 0 0 91 48'),flow('M4 43H49M73 15H126')); break;
    case 'blower':
      a.append(p('M13 42Q13 12 40 12L88 12Q115 12 115 42T88 72H40Q13 72 13 42Z'),flow('M5 42Q5 5 40 5H89Q123 5 123 42M5 42Q5 79 40 79H89Q123 79 123 42'));
      for (const [x,n] of [[42,0],[86,1]]) a.append(s('g',{transform:'translate('+x+' 42) rotate('+90*n+')'},moving(n ? 'wind back' : 'wind',p('M-9 0C-9 -8 -16 -25 0 -25S9 -8 9 0S16 25 0 25S-9 8 -9 0Z'),circle(0,0,4)))); break;
    case 'gears':
      a.append(wheel(43,42,25,true),wheel(87,42,21,true,true)); break;
    case 'plates':
      a.append(p('M2 38H38V16H90V38H126M2 46H38V68H90V46H126M51 17V58M63 17V58M75 17V58'),moving('slide',p('M46 66V26M58 66V26M70 66V26M82 66V26')),flow('M4 32H31M97 52H124')); break;
    case 'axle':
      a.append(p('M26 18V66M102 18V66M34 39H94V45H34Z'),wheel(26,42,10),wheel(102,42,10),flow('M90 42H35M26 45V64M102 38V20'));
      for (const x of [10,86]) for (const y of [6,62]) a.append(s('rect',{ x,y,width:32,height:16,rx:4 })); break;
    case 'gate':
      a.append(p('M4 29H42L51 20H77L86 29H124M4 52H42L51 61H77L86 52H124M52 8V28M76 8V28'),moving('stroke',p('M64 2V34M43 34H85V40H43Z')),flow('M4 42H44L64 52L84 42H124')); break;
    case 'cooler':
      a.append(p('M18 15H110V69H18ZM28 15V69M100 15V69M3 24H18M110 60H125'));
      for (let y=21;y<69;y+=7) a.append(p('M28 '+y+'h72'));
      for (let x=40;x<100;x+=20) a.append(flow('M'+x+' 3v78')); break;
    case 'pipe':
      a.append(p('M16 15V34Q16 68 46 68H119V54H76Q64 54 64 39V15M32 15V34Q32 54 48 54H52M40 15V25M48 15V30M9 15H71'),flow('M24 6V34Q24 61 48 61H125')); break;
    case 'cam':
      a.append(moving('wind',circle(64,26,4),p('M51 26C51 8 77 8 77 26Q77 42 64 46Q51 42 51 26Z')),moving('stroke',p('M48 46H80M64 46V67M48 67H80')),p('M20 67H45M83 67H108')); break;
    case 'piston':
      a.append(p('M37 7V59M91 7V59M37 8H91'),moving('stroke',p('M42 19V40H86V19ZM42 26H86M64 40V62'),circle(64,33,3)),moving('wind',circle(64,64,12),circle(64,57,3)),flow('M46 13H82')); break;
    case 'damper':
      a.append(p('M29 9H99M64 9V46M55 36H73V64H55ZM35 16H93'),moving('stroke',p('M30 66H98M64 57V66')),moving('spring',p('M35 17L93 25L35 33L93 41L35 49L93 57L35 65'))); break;
    case 'disc': case 'tyre':
      a.append(circle(64,42,35),wheel(64,42,kind === 'tyre' ? 23 : 29,false));
      if (kind === 'disc') a.append(moving('slide',p('M78 19H99L103 34V50L99 65H78Z'))); else a.append(flow('M4 81H124')); break;
    case 'wing':
      a.append(p('M11 32Q11 50 107 54L118 53Q44 31 20 28Z'),flow('M3 17Q80 21 126 45M3 45Q40 66 126 62'),moving('stroke',p('M69 57V70M61 63L69 71L77 63'))); break;
    case 'cage':
      a.append(p('M12 70L34 14H83L115 70ZM34 14L81 70M83 14V70M12 70L82 14'),flow('M3 55L25 5H91L124 56')); break;
    case 'lamp':
      a.append(p('M66 11V73C18 73 18 11 66 11ZM56 16V68'),flow('M74 24L121 10M74 42H124M74 60L121 74')); break;
    case 'motor':
      a.append(wheel(64,42,23),p('M95 23A36 36 0 0 0 33 23M33 61A36 36 0 0 0 95 61'),flow('M8 59V25H29M120 25V59H99')); break;
    case 'spark':
      a.append(p('M22 12H106V72H22ZM41 26V58H87V26Z'),flow('M1 38H32V20H95V48H127M1 49H33V64H97V36H127'),path('M69 30L54 45H68L60 55L76 40H62Z','yellow')); break;
  }
  return a;
}

function text(x:number,y:number,word:string,cls='') {
  const el = s('text',{ x,y,class:cls,'font-size':cls==='brake' ? 23 : 18 }); el.textContent = word; return el;
}
const YELLOW = '#ffbc19', BLUE = '#62d8ee';
/** The same sheet of graph paper on every shelf. Grey grid, broken old lines, solid new ones.
 * Fit both runs to the same scales and only draw the second set of axes when it means something. */
type Points = number[][];
type Pair = [Points,Points];
const round = (n:number) => String(Math.round(n));
const change = (was:string,now:string) => was === now ? now : was+' → '+now;
function trace(d:string, was:boolean, colour = YELLOW, width = 4) {
  return s('path',{ d, stroke:colour, 'stroke-width':was ? width*.66 : width, class:was ? 'was' : 'now' });
}
function frame(plot:SVGSVGElement, left:string, middle:string, right:string, spinning = false) {
  return h('div','tune-graph'+(spinning ? ' pulling' : ''),
    h('div','graph-key',h('b','',left),h('span','',middle),h('b','',right)),plot);
}
const paper = () => svg('0 0 620 194','tune-chart');
function lines([a,b]: Pair, end:number, ticks:number, lo:number, hi:number, right = 0, scale = 1, rows = 4) {
  const plot = paper(), x = (n:number) => 55+510*n/end;
  const y = (n:number,i:number) => 155-136*(i === 1 ? (n-lo)/(hi-lo) : n/right);
  for (let j=0; j<=rows; j++) {
    const v = 155-j*136/rows, label = lo+(hi-lo)*j/rows;
    plot.append(path('M55 '+v+'H565',lo<0 && !label ? 'level' : ''),text(46,v+6,round(label),'kw'));
    if (right) plot.append(text(574,v+6,round(right*j/rows),'nm'));
  }
  for (let j=0; j*ticks<=end; j++) {
    const at = j*ticks;
    plot.append(path('M'+x(at)+' 19V155'),text(x(at),179,String(at/scale)));
  }
  for (const q of a===b ? [b] : [a,b]) for (const i of right ? [2,1] : [1]) {
    const d = q.map((p,j) => (j ? 'L' : 'M')+x(p[0]).toFixed(1)+' '+y(p[i],i).toFixed(1)).join('');
    plot.append(trace(d,q===a && a!==b,i===1 ? YELLOW : BLUE));
  }
  return plot;
}
const pair = (a:Tuning,b:Tuning,run:(t:Tuning)=>Points): Pair => {
  const was = run(a); return [was,a===b ? was : run(b)];
};
const peak = ([a,b]:Pair,i:number) => Math.ceil(Math.max(...a.map(q=>q[i]),...b.map(q=>q[i]))/20)*20;
function power(a:Tuning,b:Tuning,miles:boolean,run?:Tuning) {
  const pressure = new Pressure(), rpm = Math.max(a.drive.limit,b.drive.limit), hp = miles ? 1.341 : 1;
  const curves = pair(a,b,({drive:d,electric}) => {
    const points = [];
    for (let j=0; j<=110; j++) {
      const start = electric ? 0 : d.idle, at = start+(d.limit-start)*j/110, torque = pull(d,at,pressure);
      points.push([at,torque*at*Math.PI/30000*hp,torque]);
    }
    return points;
  });
  const plot = lines(curves,rpm,rpm>10000 ? 2000 : 1000,0,peak(curves,1),peak(curves,2),1000);
  if (run) {
    if (run!==b) plot.classList.add('as-fitted');
    const at = (n:number) => (55+510*n/rpm)/6.2+'%';
    plot.style.setProperty('--from',at(run.electric ? 0 : run.drive.idle));
    plot.style.setProperty('--to',at(run.drive.limit));
    plot.append(s('path',{ d:'M0 12V155', class:'sweep', stroke:'#fff' }));
  }
  return frame(plot,miles ? 'Power · bhp' : 'Power · kW','rpm × 1,000','Torque · Nm',!!run);
}

function speed(id:Motor['id'],a:Tuning,b:Tuning,miles:boolean,box:boolean) {
  const k = miles ? 1/1.609344 : 1, unit = miles ? 'mph' : 'km/h';
  const last = (t:Tuning) => t.drive.speeds.at(-1)!*k, step = Math.ceil(Math.max(last(a),last(b))/40)*10, end = 4*step;
  if (box) {
    const sets = pair(a,b,t => gears(t).map(([v,n]) => [v*k,n]));
    const top = Math.ceil(Math.max(a.drive.limit,b.drive.limit)/400)*400;
    const plot = lines(sets,end,step,0,top);
    for (let i=1; i<sets[1].length; i+=2) plot.append(text(55+510*sets[1][i][0]/end,14,String(1+(i-1)/2)));
    const label = a.electric && last(a) !== last(b) ? last(b) > last(a) ? 'Longer' : 'Shorter' : 'At the limit';
    return frame(plot,a.electric?.rearBox ? 'Rear motor · rpm' : a.electric ? 'Motor · rpm' : 'Engine · rpm',unit,label+' · '+change(round(last(a)),round(last(b)))+' '+unit);
  }
  const sets = pair(a,b,t => wind(id,t,end/k).map(([v,load,drag]) => [v*k,load,drag]));
  const low = Math.floor(Math.min(sets[0][0][1],sets[1][0][1])/20)*20;
  const plot = lines(sets,end,step,low,Math.max(low+20,peak(sets,1)),peak(sets,2));
  return frame(plot,'Load on tyres · kg',unit+' · level road','Drag · N');
}

function bounce(id:Motor['id'],a:Tuning,b:Tuning) {
  const sets = pair(a,b,t=>bump(id,t)), low = Math.floor(Math.min(...sets.flat().map(p=>p[1]))/20)*20;
  const high = peak(sets,1), step = high-low>120 ? 40 : 20;
  const first = Math.floor(low/step), last = Math.ceil(high/step);
  const plot = lines(sets,2,.5,first*step,last*step,0,1,last-first);
  const until = (q:Points) => { const i = q.findLastIndex(p=>Math.abs(p[1])>3); return q[i+1] ? q[i+1][0].toFixed(2) : '>2'; };
  return frame(plot,'Bump · nose in mm','Seconds','Within 3 mm · '+change(until(sets[0]),until(sets[1]))+' s');
}

export function roll(id:Motor['id'],a:Tuning,b:Tuning,miles:boolean) {
  const plot = paper();
  for (const t of a===b ? [b] : [a,b]) {
    const {degrees,lift} = lean(id,t), x = a===b ? 310 : t===a ? 155 : 465, y = 107-150*lift;
    plot.append(path('M'+(x-131)+' 144h262M'+(x-93)+' 100v42h27v-42zM'+(x+66)+' 100v42h27v-42z'),
      s('g',{transform:'translate('+x+' '+y+') rotate('+degrees+')'},
        trace('M-98 6V-23L-81-31L-62-65H62L81-31L98-23V6Z M-81-31H81M-86-15H-51M86-15H51M-32-11H32',a!==b && t===a),
        trace('M-46-30H46',a!==b && t===a,BLUE,2)),
      text(x,177,degrees.toFixed(1)+'°  ·  '+(lift>0 ? '+' : '')+round(lift*1000)+' mm'));
  }
  return frame(plot,'Peak lean',miles ? 'Turn in at 31 mph' : 'Turn in at 50 km/h','Ride height');
}

function share(id:Motor['id'],a:Tuning,b:Tuning) {
  const plot = paper();
  for (const bend of [false,true]) {
    const x = bend ? 465 : 155, left = shares(id,a,bend), right = a===b ? left : shares(id,b,bend);
    plot.append(text(x,19,bend ? 'Right bend · inside slips' : 'Straight ahead'),
      s('g',{transform:'translate('+x+' 105)'},
        path('M-34-52Q-32-75 0-76Q32-75 34-52V62Q33 74 24 74H-24Q-33 74-34 62Z M-27-29Q0-36 27-29L24-9Q0-16-24-9Z M-24 30H24L27 46H-27Z M-27-46H27M0-46V48M-27 48H27','outline')));
    for (let i=0; i<4; i++) {
      const sign = i%2 ? 1 : -1, y = i<2 ? 61 : 151, colour = i<2 ? YELLOW : BLUE;
      const bar = (n:number,old:boolean) => trace('M'+(x+sign*49)+' '+(y+(old ? 6 : 13))+'h'+(sign*n*1.47),old,colour,5);
      const n = (v:number) => String(Math.round(v*10)/10);
      plot.append(s('rect',{x:x+sign*35-5,y:y-16,width:10,height:32,rx:2,fill:right[i] ? colour : '#727373'}),
        text(x+sign*94,y-4,change(n(left[i]),n(right[i]))+'%'));
      if (a!==b) plot.append(bar(left[i],true));
      plot.append(bar(right[i],false));
    }
  }
  return frame(plot,'Front','Share of torque · full throttle','Rear');
}

/** Only the brake shelf needs six stops on each surface. Work in short spells and
 * leave it as soon as the driver moves to the next part. A repeat visit uses the bench cache. */
function brakes(now:Motor, candidate:Motor,miles:boolean) {
  const plot = paper(), wait = text(310,98,'Measuring the stops…'); plot.append(wait);
  function* run() {
    const a = yield* distance(now,miles), b = now===candidate ? a : yield* distance(candidate,miles);
    const longest = Math.max(1,...a.filter(Number.isFinite),...b.filter(Number.isFinite));
    const metres = (v:number) => Number.isFinite(v) ? v.toFixed(1) : '—';
    wait.remove();
    ['Gravel','Tarmac','Snow'].forEach((name,i) => {
      const y = 33+i*62;
      const bar = (v:number,old:boolean) => trace('M94 '+(y+(old ? -7 : 6))+'h'+(364*v/longest),old,YELLOW,8);
      plot.append(text(47,y+7,name,'brake'),path('M94 '+(y-16)+'v32'),text(538,y+7,change(metres(a[i]),metres(b[i]))+' m','brake'));
      if (now!==candidate && Number.isFinite(a[i])) plot.append(bar(a[i],true));
      if (Number.isFinite(b[i])) plot.append(bar(b[i],false));
    });
  }
  const test = run();
  const slice = () => {
    if (!plot.isConnected) return;
    const until = performance.now()+3;
    do { if (test.next().done) return; } while (performance.now()<until);
    requestAnimationFrame(slice);
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(slice);
  else for (const _ of test) { /* no drawing clock on the test bench */ }
  return frame(plot,miles ? 'From 60 mph' : 'From 100 km/h','Shortest of six stops','Metres');
}

export function instrument(rack:string,x?:Extra) {
  switch (rack) {
    case 'gearbox': case 'brakes': case 'body': return rack;
    case 'drive': case 'diffs': return 'drive';
    case 'suspension': return x ? 'lean' : 'bump';
    case 'engine': case 'charger': case 'control': case 'charge': case 'air': case 'pipe': case 'fuel': return 'engine';
  }
}
export function diagram(kind:NonNullable<ReturnType<typeof instrument>>,now:Motor,candidate:Motor,a:Tuning,b:Tuning,miles:boolean,run?:Tuning) {
  switch (kind) {
    case 'gearbox': case 'body': return speed(now.id,a,b,miles,kind==='gearbox');
    case 'brakes': return brakes(now,candidate,miles);
    case 'drive': return share(now.id,a,b);
    case 'lean': return roll(now.id,a,b,miles);
    case 'bump': return bounce(now.id,a,b);
    case 'engine': return power(a,b,miles,run);
  }
}

export const ROLLERS_CSS = css`
.tune-sketch { width: 142u; height: 94u; flex: none; fill: none; stroke: #dddcd6; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
.tune-sketch .flow, .tune-sketch .blue { stroke: #62d8ee; } .tune-sketch .flow { stroke-dasharray: 7 8; animation: tune-flow .75s linear infinite; }
.tune-sketch g[class], .tune-sketch .yellow { transform-box: fill-box; transform-origin: center; color: var(--sig); stroke: var(--sig); }
.tune-sketch .wind { animation: tune-wind 3.6s linear infinite; } .tune-sketch .back { animation-direction: reverse; }
.tune-sketch .stroke { animation: tune-down 1s ease-in-out infinite alternate; }
.tune-sketch .slide { animation: tune-slide 1s ease-in-out infinite alternate; }
.tune-sketch .spring { animation: tune-spring 1s ease-in-out infinite alternate; transform-origin: top; }
@keyframes tune-wind { to { transform: rotate(360deg); } }
@keyframes tune-down { to { transform: translateY(12%); } }
@keyframes tune-slide { to { transform: translateX(-8%); } }
@keyframes tune-spring { to { transform: scaleY(1.09); } }
@keyframes tune-flow { to { stroke-dashoffset: -30; } }
.tune-graph { color: var(--dim); font: 500 21u/1 'FOC Cond', sans-serif; background: rgba(9,12,13,.9); padding: 14u 15u 6u; }
.graph-key { display: flex; justify-content: space-between; margin: 0 4u 4u; } .graph-key b { font-weight: 600; color: #ffbc19; } .graph-key b:last-child { color: #62d8ee; }
.tune-chart { display: block; width: 100%; height: 190u; fill: none; }
.tune-chart path:not([stroke]) { stroke: rgba(243,240,232,.2); } .tune-chart text { text-anchor: middle; font-weight: 500; font-family: 'FOC Cond', sans-serif; fill: var(--dim); }
.tune-chart path.level { stroke: #aaa; } .tune-chart .brake { fill: #eeeae2; }
.tune-chart path.outline { stroke: #b4b6b8; stroke-width: 2; }
.tune-chart .kw { text-anchor: end; fill: #ffbc19; } .tune-chart .nm { text-anchor: start; fill: #62d8ee; }
.tune-chart .was { opacity: .72; stroke-dasharray: 7 5; } .tune-chart .now { stroke-linejoin: round; }
.pulling .tune-chart:not(.as-fitted) .now, .pulling .tune-chart.as-fitted .was { animation: tune-pull 4s linear both; }
.tune-chart path.sweep { stroke: #fff; stroke-width: 2; animation: tune-sweep 4s linear both; }
@keyframes tune-pull { from { clip-path: inset(0 calc(100% - var(--from)) 0 0) view-box; } to { clip-path: inset(0 calc(100% - var(--to) - 1%) 0 0) view-box; } }
@keyframes tune-sweep { from { transform: translateX(var(--from)); } 99% { opacity: .9; } to { transform: translateX(var(--to)); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .tune-sketch * { animation: none !important; } }
`;
