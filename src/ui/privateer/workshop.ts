/** The garage: the cars and the job card. The set-up: tyres, springs, gears, and everything that helps by wire. */
import { CAR_SPEC, TYRES, type AidStep, type Fit, type StageSpec } from '../../contracts.ts';
import { suits, type Want } from '../../shared/fit.ts';
import { isStrip } from '../../shared/strip.ts';
import { ROOM, lineOf, rider } from '../../shared/privateer/cars.ts';
import { FAULT, TROUBLE, WEAR_WORD, repairMinutes } from '../../shared/privateer/faults.ts';
import { mileage, called, card, feelOf, fitOf, ill, nameOf, troubles, type Motor } from '../../shared/privateer/motor.ts';
import { COLOURS, DECALS, TRIMS, colourOf } from '../../shared/privateer/paint.ts';
import { ASKED, GOODWILL, dealer } from '../../shared/privateer/paper.ts';
import { RACK, GEARS, SPRINGS } from '../../shared/privateer/service.ts';
import { STRENGTH, SYSTEM, SYSTEMS, has, missing, purist, range, setting, type SystemId } from '../../shared/privateer/tech.ts';
import { DIALS, type Dial } from '../../shared/privateer/specials.ts';
import { adjustable, dial } from '../../sim/adjust.ts';
import { tuned } from '../../sim/workshop.ts';
import { RAMP } from '../../game/privateer.ts';
import { h, type Child } from '../dom.ts';
import { roll } from './rollers.ts';
import { Split, canPractise, capital, facts, groundOf, many, pounds, say, title, type Fact, type Line, type Row, type Shell } from './kit.ts';

const metres = (x: number) => (Number.isFinite(x) ? `${x.toFixed(0)} m` : 'never'), secs = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} s` : 'never');
/** measured on the bench of src/sim/workshop.ts: this car, and the same car with something else on it */
export function figures(sh: Shell, now: Motor, then?: Motor): HTMLElement {
  const a = sh.ctx.host.privateer.bench(now), b = then && sh.ctx.host.privateer.bench(then), miles = sh.ctx.settings().units === 'mph', row = (k: string, get: (x: typeof a) => number, show: (x: number) => string, up: boolean): Fact => ({ k, v: show(get(a)), ...(b ? { then: show(get(b)), better: get(b) === get(a) || get(b) > get(a) === up } : {}) });
  const [unit, k] = miles ? ['bhp', 1.341] : ['kW', 1], tenths = b && a.power !== b.power && Math.round(a.power * k) === Math.round(b.power * k) ? 1 : 0; // a race engine gains less than one
  return facts([row('Power', x => x.power, x => `${(x * k).toFixed(tenths)} ${unit}`, true), row('Weight', x => x.weight - rider(now.id), x => `${Math.round(x).toLocaleString('en-GB')} kg`, false), ...(CAR_SPEC[now.id].electric ? [] : [row('Gear change', x => x.shift, x => `${x.toFixed(2)} s`, false)]), ...(miles ? [row('0 to 60 mph, gravel', x => x.sixty.sprint, secs, false), row('60 to 0, gravel', x => x.sixty.stop, metres, false)] : [row('0 to 100 km/h, gravel', x => x.sprint, secs, false), row('100 to 0, gravel', x => x.stop, metres, false)]), row('Such stops until they fade', x => x.stops, x => String(x), true)]);
}
const none = (sh: Shell): Row[] => [{ head: 'The garage' }, { id: 'none', k: 'No car', note: 'The paper has some', ok: () => sh.go('paper'), card: () => ({ body: [title('An empty garage'), say(sh.book.broke ? `Nothing left to sell, and nothing in the paper for ${pounds(sh.book.money)}. Mr Frost still needs somebody for his van.` : 'It smells of oil and hope. The bicycle is not for sale.')], buttons: sh.book.broke ? [{ label: 'Drive for Mr Frost', act: () => sh.go('events', 'round') }, { label: 'Start over', act: () => sh.go('over') }] : [{ label: 'Read the paper', act: () => sh.go('paper') }] }) }];
/** nobody works on a car that is in the middle of a rally */
const away = (sh: Shell, m: Motor): Child => (sh.book.free(m) ? null : say('It is out on an event. The spanners have to wait.', 'dim'));

/** How much of the tread is left before the tyres are bald. Changing the compound does not buy a new set. */
export function tread(m: Motor): string {
  const left = 1 - ill(m,'tyres') / TROUBLE;
  return left <= 0 ? 'Bald tyres' : Math.max(1,Math.round(left*100)) + '% tread left';
}
export const keepTyres = (m: Motor): string => ill(m,'tyres') >= TROUBLE ? 'Keep them and there is less grip, especially in the wet.' : 'Keep them and there is a little less grip next time.';
export const newSet = (sh: Shell, m: Motor, minutes = repairMinutes('tyres',ill(m,'tyres'))): string => `New set ${pounds(sh.book.price(m,'tyres'))} · ${minutes} min`;

export class GaragePage extends Split {
  protected lines(): Row[] {
    const { sh, sh: { book, ctx } } = this, m = book.motor; if (!m) return none(sh);
    const free = book.free(m), jobs = card(m), known = troubles(m).filter(f => m.known.includes(f)), all = known.reduce((n, f) => n + book.price(m, f), 0), call = book.callerFor(m), done = (word: string) => { ctx.toast(word); sh.show(null); this.redraw(); };
    if (ill(m,'tyres') && !jobs.includes('tyres')) jobs.push('tyres');
    const row = (x: Motor, i: number): Row => ({ id: 'car' + i, k: `${x.year} ${nameOf(x.id)}`, note: `${capital(colourOf(x.paint))}, ${mileage(x, ctx.settings().units)}`, v: x === m ? 'In front' : pounds(book.worth(x)), cls: x === m ? 'on' : '',
      card: () => ({ body: [title(`${x.year} ${nameOf(x.id)}`, `Paid ${pounds(x.paid)}. Worth about ${pounds(book.worth(x))}.`), figures(sh, x), x.guarantee && x.guarantee >= book.week ? say(`Under guarantee through week ${x.guarantee}.`, 'sig') : null, x.door ? say('One door is from another car. They have got used to each other.', 'dim') : null, away(sh, x)], buttons: x === m ? [] : [{ label: 'Bring it to the front', act: () => { book.choose(i); sh.show(null); this.redraw(); } }] }) });
    return [{ head: 'Your cars', right: book.motors.length > ROOM ? `${book.motors.length}` : `${book.motors.length} of ${ROOM}` }, ...book.motors.map(row), { head: 'Service · Job card', right: jobs.length ? '' : 'Nothing on it' },
      ...(known.length > 1 ? [{ id: 'all', k: 'Put all of it right', v: pounds(all), card: () => ({ body: [title('All of it', capital(many(known.length, 'fault'))), say('The mechanic reads the card, breathes in slowly, and reaches for a pencil.'), away(sh, m)], buttons: free ? [{ label: `Go ahead, ${pounds(all)}`, sure: `Really? ${pounds(all)}`, off: book.money < all, act: () => { book.repairAll(m); done('Put right'); } }] : [] }) } satisfies Row] : []),
      ...jobs.map((f): Row => { const sev = ill(m, f), price = book.price(m, f), bad = sev >= TROUBLE; return { id: f, k: called(m, f), note: bad ? undefined : f === 'tyres' ? tread(m) : 'Only wear', v: h('span', '', h('i', bad ? 'bad' : '', WEAR_WORD(sev)), ` ${pounds(price)}`), cls: bad ? '' : 'mild',
        card: () => ({ body: [title(called(m, f), capital(WEAR_WORD(sev))), ...(f === 'tyres' ? [say(newSet(sh,m),'sig'), say(keepTyres(m))] : bad ? [say(feelOf(m, f)), say(FAULT[f].why)] : [say('Not a fault yet. It will be.')]), away(sh, m)], buttons: free ? [{ label: `${bad ? 'Put it right' : 'Make it new'}, ${pounds(price)}`, off: book.money < price, act: () => { if (book.repair(m, f)) done('Put right'); } }] : [] }) }; }),
      { id: 'ramp', k: 'Look underneath', note: 'Finds what cannot be felt', v: pounds(RAMP), card: () => ({ body: [title('An hour on the ramp'), say('Some things say nothing until a scrutineer puts a thumb through them. Rust, for one.'), away(sh, m)], buttons: free ? [{ label: `Up with it, ${pounds(RAMP)}`, off: book.money < RAMP, act: () => { const news = book.ramp(m); if (news) done(news.length ? `${capital(many(news.length, 'thing'))} nobody knew of` : 'Nothing new. A coin, though'); } }] : [] }) },
      ...this.paint(m, free), { head: 'Saying goodbye' },
      { id: 'sell', k: 'Sell it', note: call ? `${call.who} has rung up` : call === null ? 'In the paper. Nobody has rung yet' : 'To the dealer now, or through the paper', v: pounds(call ? call.sum : dealer(m)), card: () => ({ body: [title('Sell it', `Worth about ${pounds(book.worth(m))}`), call ? say(`${call.who} offers ${pounds(call.sum)}, in cash, and will give it a good home.`) : say(call === null ? 'It is in the paper. Somebody may ring next week.' : 'The dealer pays now, and too little. An ad costs a week, and usually brings more.'), m.outlay !== undefined ? say(`They read the same paper. Your receipts come to ${pounds(m.outlay)}. After ${many(ASKED, 'week')} a caller might go ${pounds(GOODWILL)} over.`, 'dim') : null, book.week - (m.since ?? -99) < ASKED ? say(`You have had it for ${m.since === book.week ? 'less than a week' : many(book.week - m.since!, 'week')}. People will ask why it is for sale again, and offer less.`, 'dim') : null, away(sh, m)], buttons: free ? [
        ...(call ? [{ label: `Accept ${pounds(call.sum)}`, sure: 'Sure? It is looking at you', act: () => { book.accept(m); sh.show(null); done('Sold'); } }] : []), { label: `Dealer, ${pounds(dealer(m))}`, sure: `Sure? Gone for ${pounds(dealer(m))}`, act: () => { book.sell(m); sh.show(null); done('Sold'); } }, call === undefined ? { label: 'Put it in the paper', act: () => { book.advertise(m); done('The ad is in'); } } : { label: call ? 'Wait for a better one' : 'Take the ad out', act: () => { book.advertise(m, !!call); done(call ? 'The ad stays in' : 'The ad is out'); } }] : [] }) }];
  }
  /** colours, trim and stickers: of no use at all, and the first thing anybody asks about */
  private paint(m: Motor, free: boolean): Row[] {
    const { sh, sh: { book } } = this, { paint } = m, next = <T,>(all: readonly T[], is: number, d: number): T => all[(is + d + all.length) % all.length]!, word = capital(colourOf(paint));
    if ((m.parts.body ?? 0) < 2) return [{ head: 'Paint' }, { id: 'paint', k: word, note: 'As it was bought', cls: 'mild', card: () => ({ body: [title('Paint', word), say('A car straight from the paper has one colour, if one does not count the rust. Stripes, a number and another colour come with the paint job, in the tuning shop.')], buttons: [{ label: 'To the tuning shop', act: () => sh.go('tuner', 'body') }] }) }];
    const line = (id: string, k: string, v: string, about: string, turn: (d: -1 | 1) => void): Row => ({ id, k, v, card: () => ({ body: [title(k, v), say(about), away(sh, m)] }), ...(free ? { turn: d => { turn(d); sh.show(null); this.redraw(); } } : {}) });
    const trim = TRIMS.findIndex(t => t[0] === paint.secondary && t[1] === paint.accent), decal = DECALS.findIndex(d => d[0] === (m.wrap ?? 'none'));
    return [{ head: 'Paint', right: 'The tin is still open' },
      CAR_SPEC[m.id].paint === 'colours' ? line('paint', 'Colour', word, 'The painter mixes any of them, and has an opinion about each.', d => book.respray(m, { primary: next(COLOURS, COLOURS.findIndex(c => c[0] === paint.primary), d)[0] })) : { id: 'paint', k: 'Colour', v: word, cls: 'mild', card: () => ({ body: [title('Colour', word), say('Nobody will paint over that. The painter has asked to be left alone with it for a minute.')] }) },
      line('trim', 'Trim', TRIMS[trim]?.[2] ?? 'As it was', 'Two more colours, for the stripes and the lettering.', d => { const [secondary, accent] = next(TRIMS, trim, d); book.respray(m, { secondary, accent }); }),
      line('stickers', 'Stickers', DECALS[decal]?.[1] ?? 'None', 'Each of them is worth ten horsepower to anybody standing by the road.', d => book.respray(m, {}, next(DECALS, decal, d)[0]))];
  }
}

const SETS = [...TYRES, 'team'] as const;
/** What this road asks of the car. On the drag strip that depends on everything somebody has built into it, so the club has had it down the runway */
export const wants = ({ book }: Shell, road: StageSpec, m: Motor): Want => ({ ...suits(road, m.id, true), ...(isStrip(road) && { gears: book.gearing(road, m).gears }) });
/** Tyres, springs and gears, as far as this car has any to choose from. `road`: what waits outside, so that a wrong set can be seen before it is driven on */
export function fittings(sh: Shell, m: Motor, changed: () => void, road?: StageSpec): Line[] {
  const { book } = sh, free = book.free(m), fit = fitOf(m), set = (x: Partial<Fit>) => { book.setup(m, x); sh.show(null); changed(); }, need = (what: string): Child => say(what, 'dim'), third = (v: number, d: number) => Math.max(-1, Math.min(1, v + d)) as -1 | 0 | 1;
  const { tyres = 0, suspension = 0, gearbox = 0 } = m.parts, rack = tyres > 1, knobs = suspension > 1, box = gearbox > 0, want = road && wants(sh, road, m), on = tyres ? RACK[fit.tyres] : 'Road tyres';
  const springs = knobs ? SPRINGS[fit.springs + 1]! : suspension ? 'Fast road' : 'As they came', gears = box ? GEARS[fit.gears + 1]! : CAR_SPEC[m.id].electric ? 'As it came' : 'As they came';
  const grip = !want ? undefined : fit.tyres === want.tyres && tyres ? 'Right for this road' : fit.tyres === 'team' && tyres ? 'Never wrong, never quite right' : !tyres && want.tyres === 'road' ? 'For once, the right place for them' : rack ? 'Wrong for this road' : `They will do their best on ${groundOf(road!)}`;
  const knob = (is: number, wish: number): string | undefined => (want ? (is === wish ? 'Right for this road' : is ? 'The other way would be quicker here' : 'As the works set them') : undefined);
  const ratios = want && isStrip(road!) && fit.gears !== want.gears ? `The stopwatch says ${GEARS[want.gears + 1]!.toLowerCase()}` : knob(fit.gears, want?.gears ?? 0);
  return [
    { id: 'tyres', k: 'Tyres', note: grip, v: h('span', grip === 'Wrong for this road' ? 'sig' : '', on), cls: rack ? '' : 'mild', ...(rack && free ? { turn: (d: -1 | 1) => set({ tyres: SETS[(SETS.indexOf(fit.tyres) + d + SETS.length) % SETS.length]! }) } : {}), card: () => ({ body: [title('Tyres', on), say(tread(m), 'sig'), say(!free && road ? 'Changing the compound leaves the same tread.' : 'Each set is better than the all-rounder on its own ground, and worse on every other. Four minutes to change all four.'), rack ? null : need(tyres ? 'A set for every road is in the tuning shop.' : 'What it came with. Gravel tyres are in the tuning shop.')] }) },
    { id: 'springs', k: 'Springs', note: knobs ? knob(fit.springs, want?.springs ?? 0) : undefined, v: springs, cls: knobs ? '' : 'mild', ...(knobs && free ? { turn: (d: -1 | 1) => set({ springs: third(fit.springs, d) }) } : {}), card: () => ({ body: [title('Springs', springs), say('Soft ones lie down on rough roads and find grip there. Stiff ones answer at once, on tarmac.'), knobs ? null : need('These have no knobs. Coil-overs are in the tuning shop.')] }) },
    { id: 'gears', k: CAR_SPEC[m.id].electric ? 'Final drive' : 'Gears', note: box ? ratios : undefined, v: gears, cls: box ? '' : 'mild', ...(box && free ? { turn: (d: -1 | 1) => set({ gears: third(fit.gears, d) }) } : {}), card: () => ({ body: [title('Final drive', gears), say('A short one pulls harder and runs out sooner. A long one is for roads where one can see the end.'), box ? null : need(m.id === 'quickmarch' ? 'Two ratios at the back. The motor in front keeps pulling through the change.' : CAR_SPEC[m.id].electric ? 'One fixed gear. A '+(lineOf(m.id).longer ? 'longer' : 'shorter')+' one is in the tuning shop.' : 'This box has one final drive. Close gears are in the tuning shop.')] }) },
  ];
}
/** Two pages in the glove box. Recalling one moves only the controls the car still has. */
export function controls(sh: Shell, m: Motor, changed: () => void, park = false): Row[] {
  const { book } = sh, free = book.free(m), keys = (Object.keys(DIALS) as Dial[]).filter(k => adjustable(m,k));
  const drag = keys.includes('wing') && !tuned(m).chassis.downforce;
  const dialName = (k: Dial) => k === 'wing' && drag ? 'Drag' : DIALS[k][0];
  const mode = (k: Dial, n: number) => DIALS[k][n+2];
  const dials: Line[] = keys.map(k => {
    const n = dial(m,k), name = dialName(k), value = mode(k,n);
    const about = k === 'wing' && drag ? 'No downforce here. Low lets it run on the straight. High slows it sooner when you lift.' :
      k === 'wing' && lineOf(m.id).last ? 'More downforce helps the back tyres hold on in fast bends. The extra drag costs speed on the straight.' : DIALS[k][4];
    const set = (d: -1 | 1) => { book.adjust(m,k,n+d > 1 ? -1 : n+d < -1 ? 1 : (n+d) as -1 | 0 | 1); changed(); };
    const figure = () => {
      const { drive: d, chassis: b } = tuned(m);
      switch (k) {
        case 'split': return Math.round(100*d.rearShare)+'% at the back';
        case 'steps': return n ? 'Seven changes under power' : 'Single reduction';
        case 'boost': return n === 1 ? '19% more rise' : n === -1 ? '19% less rise' : 'As supplied';
        case 'map': return n < 0 ? 'Gentler pedal, less power' : n ? 'Quicker pedal' : 'As supplied';
        case 'height': return Math.round(n*25)+' mm from standard';
        case 'bias': return Math.round(d.frontBias*100)+'% in front';
        case 'bars': return Math.round(b.antiRollFront/100)/10+' / '+Math.round(b.antiRollRear/100)/10+' kN/m, front and back';
        case 'damping': return Math.round(b.compression)+' / '+Math.round(b.rebound)+' Ns/m, bump and rebound';
        case 'wing': return drag ? Math.round(b.drag*10000/12.96)+' N of drag at 100 km/h' : Math.round(b.downforce*10000/12.96)+' N down at 100 km/h';
      }
    };
    const lean = () => { const car = tuned(m); return roll(m.id,car,car,sh.ctx.settings().units==='mph'); };
    return { id:k, k:name, v:value, ...(free && { turn:set }), card:() => ({ body:[title(name,value),say(about),say(figure(),'sig'),k==='height' || k==='bars' ? lean() : null,park ? null : away(sh,m)] }) };
  });
  const pages = (['A','B'] as const).map((name): Line => {
    const note = m.notes?.[name], then = note && { ...m, ...note }, label = 'Page '+name;
    const set = (save: boolean) => {
      book.settings(m,name,save); sh.show(null); changed(); sh.ctx.toast(label+(save ? ' saved' : ' in use'));
    };
    const a = fitOf(m), b = then && fitOf(then);
    const values = (fit: Fit) => [m.parts.tyres ? RACK[fit.tyres] : 'Road tyres',
      (m.parts.suspension ?? 0) >= 2 ? SPRINGS[fit.springs+1] : m.parts.suspension ? 'Fast road' : 'Standard',
      m.parts.gearbox ? GEARS[fit.gears+1] : 'Standard'];
    const compare = (now: Fit, after: Fit): Fact[] => ['Tyres','Springs','Gearing'].map((k,i) => ({ k, v:values(now)[i], then:values(after)[i] }));
    const same = then && b && values(a).join() === values(b).join() && keys.every(k => dial(m,k) === dial(then,k));
    return { id:'note'+name, k:label, note:b ? values(b).join(' · ') : undefined, v:same ? 'On the car' : b ? 'Saved' : 'Blank', card:() => ({
      body:[title(label,b ? 'On the car → On the page' : 'Blank'),...(then && b ? [
        facts([...compare(a,b),...keys.map(k => ({ k:dialName(k), v:mode(k,dial(m,k)), then:mode(k,dial(then,k)) }))]),
        figures(sh,m,then),say('Only the parts still on the car can be adjusted.','dim'),
      ] : [say(park ? 'Nothing written down here.' : 'Write down tyres, springs, gearing and every extra setting. You can keep another set on the other page.')]),park ? null : away(sh,m)],
      buttons:free ? [...(note ? [{ label:'Use '+name, act:() => set(false) }] : []),{ label:'Save here', ...(note && { sure:'Write over '+name+'?' }), act:() => set(true) }] : [],
    }) };
  });
  return [...dials,{ head:'In the glove box' },...pages];
}

export function systems(sh: Shell, m: Motor, changed: () => void, park = false): Row[] {
  const { book, ctx } = sh, free = book.free(m), need = (what: string): Child => say(what, 'dim');
    const system = (s: SystemId): Row => {
      const x = SYSTEM[s], there = has(m, s), all = range(m, s), now = setting(m, s), lacks = missing(m, s), word = all.length === 2 ? (now ? 'On' : 'Off') : STRENGTH[Math.min(now, 3)]!; const step = (d: -1 | 1) => { book.tune(m, s, all[(all.indexOf(now) + d + all.length) % all.length] as AidStep); changed(); };
      return { id: s, k: x.name, note: there ? (m.fitted.includes(s) ? 'Fitted by you' : `Came with the car, ${m.year}`) : m.year < x.born ? `Not invented in ${m.year}` : 'Not on this car', v: there ? word : pounds(x.price), cls: there ? '' : 'mild', ...(there ? { turn: step } : {}),
        card: () => ({ body: [title(x.name, `${x.short}, first seen in ${x.born}`), say(x.line), there ? need(all.length === 2 ? 'This one is of the first kind: on or off.' : 'This one has a knob.') : lacks.length ? need(`It needs ${lacks.map(l => SYSTEM[l].short).join(' and ')} first.`) : need('Can be fitted for rallying, with a knob.')],
          buttons: there || !free ? [] : [{ label: lacks.length ? `Needs ${lacks.map(l => SYSTEM[l].short).join(' and ')}` : book.money < x.price ? `${pounds(x.price - book.money)} short` : `Have it fitted, ${pounds(x.price)}`, off: !!lacks.length || book.money < x.price, sure: `Really? ${pounds(x.price)}`, act: () => { if (book.wire(m, s)) ctx.toast('Fitted, and it blinks'); changed(); } }] }) };
    };
  return SYSTEMS.filter(s => !park || has(m,s)).map(system);
}

export class SetupPage extends Split {
  protected lines(): Row[] {
    const { sh } = this, m = sh.book.motor; if (!m) return none(sh);
    return [{ head: 'Set-up', right: `${m.year} ${nameOf(m.id)}` }, ...fittings(sh, m, () => this.redraw()),
      ...(canPractise(sh) ? [{ id: 'track', k: 'Try it', v: 'Free', note: 'Test track · The Spare Mile', ok: () => sh.practise!() }] : []),
      ...controls(sh,m,() => this.redraw()),
      { head: 'What helps you', right: purist(m) ? 'Unaided: 10% extra' : '' }, ...systems(sh,m,() => this.redraw()),
      { id: 'why', k: 'Why are there no levels here?', cls: 'mild', card: () => ({ body: [title('No levels here'), say('In this career a car helps its driver with what it really has. The driving help under Options has no say.'), say('Old cars have nothing. Later ones came with more and more. Most of it can be fitted, and all of it can be switched off. If nothing helps for a whole event, the old hands pay a tenth more.')] }) }];
  }
}
