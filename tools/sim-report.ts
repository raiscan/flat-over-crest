// bun tools/sim-report.ts [output.svg] [--stages] [--stage=glen-1]
// The stage sweep runs real generation: heavy.
import { Surface, type Ground, type StageData, type StageSpec, type VehicleState } from '../src/contracts';
import { dt, fixture, gas, run } from '../test/sim/fixture';
import { frameCost, jump, lap, slide, slipAngle, sprint, tree, windingLap } from '../test/sim/measure';

const args = process.argv.slice(2);
const file = args.find(a=>!a.startsWith('--')) ?? 'test/sim/traces.svg';
const round = (n: number) => +n.toFixed(2);
class Trace {
  speed: number[] = [];
  slip: number[] = [];
  front: number[] = [];
  rear: number[] = [];
  constructor(readonly title: string) {}
  record = (c: VehicleState) => {
    this.speed.push(c.speed*3.6); this.slip.push(slipAngle(c));
    this.front.push(1000*c.wheels[0].travel); this.rear.push(1000*c.wheels[2].travel);
  };
}
const straight = new Trace('Launch and braking'), drift = new Trace('Handbrake and opposite lock'), air = new Trace('1.5 m ramp');
const gravel = sprint(Surface.Gravel,straight.record), dry = sprint(Surface.Tarmac), wet = sprint(Surface.WetTarmac);
console.table([gravel,dry,wet].map((r,i)=>({
  surface:['gravel','dry tarmac','wet tarmac'][i], '0–100 km/h (s)':round(r.time), '100–0 (m)':round(r.distance),
  'rear squat (mm)':round(r.squat*1000), 'front dive (mm)':round(r.dive*1000),
})));

const skid = slide(drift.record), j = jump(air.record), square = tree(0), glance = tree(1.13);
const car = fixture(Surface.Tarmac).vehicle();
let top = 0;
const full = gas();
for (let i=0; i<2400; i++) {
  car.step(dt,full,[]);
  top = Math.max(top,car.state.speed*3.6);
}
const turn = fixture().vehicle();
run(turn,165,gas()); run(turn,360,gas(.22,-.32));
console.table({
  'Dry top speed (km/h)':round(top),
  'Steady gravel corner (g)':round(turn.state.speed*turn.state.angVel[1]/9.81),
  'Peak slip angle (°)':round(skid.peak), 'Time at 20–35° (s)':round(skid.held),
  'Ramp entry (km/h)':round(j.takeoff), 'Time airborne (s)':round(j.airtime),
  'Peak height (m)':round(j.peak), 'Landing (m/s)':round(j.landing),
  'Bump travel (mm)':round(j.compression*1000), 'Slowest after touchdown (km/h)':round(j.exit),
  'Square tree exit (km/h)':round(square.after*3.6), 'Glancing speed retained (%)':round(100*glance.after/glance.before),
  'Physics per 60 Hz frame (µs)':round(frameCost()*1000),
});
const rows = [.5,.8,1,2].map(skill=>{
  const r = windingLap(skill===2?.5:skill,Surface.Gravel,skill===2);
  return { '1.5 km gravel':skill===2?'easy, throttle only':skill, 'time (s)':round(r.time),'max offset (m)':round(r.maxD) };
});
console.table(rows);

function draw() {
  const ink = '#eaf0ee', muted = '#a8b8b5', green = '#59dfbb', orange = '#ffaa61';
  const w = 328, h = 124;
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="724" viewBox="0 0 1240 724"><rect width="1240" height="724" fill="#101c21"/>';
  function label(x: number,y: number,s: string,size=13,fill=ink,anchor='start') {
    svg += `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-family="DejaVu Sans,sans-serif">${s}</text>`;
  }
  function line(x: number,y: number,x2: number,y2: number,stroke='#34464d') {
    svg += `<path d="M${x} ${y}L${x2} ${y2}" stroke="${stroke}"/>`;
  }
  label(36,45,'FLAT OVER CREST',24,green);
  label(36,73,'Gravel tests   /   240 Hz physics   /   sampled at 60 Hz',15,muted);
  label(1205,45,'Corran Vesper',19,ink,'end');
  label(1205,73,'1,230 kg   /   all-wheel drive',15,muted,'end');
  line(36,94,1205,94);
  const groups = [straight,drift,air];
  for (let col=0; col<3; col++) {
    const t = groups[col], x = 89+col*391;
    label(x,130,t.title,17);
    function chart(row: number,title: string,lo: number,hi: number,series: number[][]) {
      const y = 173+row*168;
      label(x,y-11,title,12,muted);
      if (row===2) {
        label(x+w-82,y-11,'Front',12,green); label(x+w-34,y-11,'Rear',12,orange);
      }
      const project = (n: number)=>y+h*(hi-n)/(hi-lo);
      const length = (series[0].length-1)*dt;
      for (const v of [lo,(lo+hi)/2,hi]) {
        line(x,project(v),x+w,project(v));
        label(x-9,project(v)+4,String(v),12,muted,'end');
      }
      if (lo<0 && hi>0) line(x,project(0),x+w,project(0),'#64767b');
      for (let s=0; s<=length; s+=length>6?2:1) {
        const xx = x+w*s/length;
        line(xx,y,xx,y+h,'#23363d');
        if (row===2) label(xx,y+h+22,s+' s',12,muted,'middle');
      }
      for (let i=0; i<series.length; i++) {
        const d = series[i].map((v,j)=>`${j?'L':'M'}${round(x+j*dt*w/length)} ${round(project(v))}`).join('');
        svg += `<path d="${d}" fill="none" stroke="${i?orange:green}" stroke-width="1.8" stroke-linejoin="round"/>`;
      }
    }
    chart(0,'Speed (km/h)',0,140,[t.speed]);
    chart(1,'Body slip (degrees)',-10,40,[t.slip]);
    chart(2,'Travel (mm)',-120,120,[t.front,t.rear]);
  }
  label(36,697,'Slip is positive when the car slides right. Positive travel means compression. The slide has no driving help, the other runs have what the computer drives with.',13,muted);
  return svg+'</svg>';
}
await Bun.write(file,draw());
console.log('Wrote '+file);

const selected = args.find(a=>a.startsWith('--stage='))?.slice(8);
if (selected || args.includes('--stages')) {
  const modulePath = '../src/stage/index.ts';
  const stageApi: {
    STAGES: StageSpec[];
    generateStage(spec: StageSpec): Promise<StageData>;
    createGround(stage: StageData): Ground;
  } = await import(modulePath);
  const specs = stageApi.STAGES.filter(s=>!selected || selected===s.id);
  if (!specs.length) throw Error('Unknown stage '+selected);
  let failures = 0;
  for (const spec of specs) {
    const stage = await stageApi.generateStage(spec), ground = stageApi.createGround(stage);
    const results = [];
    for (const skill of [.5,.8,1,2]) {
      try {
        const r = lap(stage,ground,skill===2?.5:skill,skill===2);
        if (r.off>2) failures++;
        results.push({stage:spec.id, skill:skill===2?'easy':skill, 'time (s)':round(r.time),
          'top (km/h)':round(r.maxSpeed*3.6), 'max |d| (m)':round(r.maxD), 'at (m)':round(r.worstAt),
          'off (m)':round(r.off), 'air (s)':round(r.maxAir), hits:r.impacts});
      } catch (error) { console.error(error); failures++; }
    }
    console.table(results);
  }
  if (failures) process.exitCode = 1;
}
