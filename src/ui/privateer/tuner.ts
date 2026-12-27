/** One counter for parts sold in steps, alternatives and things in the paper. The same price and
 * change of car are worked out on the card and at the till. The rollers never touch the save. */
import { CAR_SPEC } from '../../contracts.ts';
import { CLASSES } from '../../shared/privateer/events.ts';
import { FAULT, TROUBLE } from '../../shared/privateer/faults.ts';
import { GROUNDS, ill, nameOf, troubles, withPart, withoutPart, type Motor } from '../../shared/privateer/motor.ts';
import { GROUPS, cures, groupOf, partPrice, partWorth, steps, type GroupId } from '../../shared/privateer/parts.ts';
import { seconds } from '../../shared/privateer/split-times.ts';
import { SHELVES, EXTRA, EXTRAS, extraPrice, offered, type Drawing, type Extra, type Rack } from '../../shared/privateer/specials.ts';
import { SYSTEMS, SYSTEM, has, missing, setting, type SystemId } from '../../shared/privateer/tech.ts';
import { bargain, beforeStripping, CEILINGS, rating, tuned } from '../../sim/workshop.ts';
import { risks } from '../../sim/adjust.ts';
import type { PromptDef } from '../core.ts';
import { Crossbar, type Shelf, type Tile } from '../crossbar.ts';
import { css } from '../css.ts';
import { add, clear, h, toggle, type Child } from '../dom.ts';
import type { NavInput } from '../types.ts';
import { firstBill } from './desk.ts';
import { Buttons, capital, leaf, listed, long, pounds, say, title, tick, type Page, type Press, type Shell } from './kit.ts';
import { diagram, instrument, sketch, ROLLERS_CSS } from './rollers.ts';
import { figures } from './workshop.ts';

const section: Record<GroupId, Drawing> = { engine:'piston', gearbox:'gears', diffs:'plates', suspension:'damper', brakes:'disc', body:'wing', tyres:'tyre', guard:'cage', lamps:'lamp', cage:'cage', harness:'cage', extinguisher:'cage' };
const rackOf = (g: GroupId): Rack => g === 'lamps' || g === 'harness' || g === 'cage' || g === 'extinguisher' ? 'guard' : g;
const view = (rack: string) => ['tyres','brakes','suspension'].includes(rack) ? 'wheel' : rack === 'body' || rack === 'pipe' ? 'tail' : ['gearbox','drive','diffs'].includes(rack) ? 'side' : ['guard','systems','setup'].includes(rack) ? 'whole' : 'nose';
type Stock = Tile & { line: string; drawing: Drawing; group?: GroupId; step?: number; extra?: Extra; system?: SystemId; there?: boolean };

function shelves(sh: Shell, m: Motor): Shelf[] {
  const electric = !!CAR_SPEC[m.id].electric;
  return (Object.keys(SHELVES) as Rack[]).flatMap((id): Shelf[] => {
    const tiles: Stock[] = []; let from: string | undefined;
    const name = id === 'engine' || id === 'gearbox' ? groupOf(m.id,id).name : id === 'guard' ? groupOf(m.id,'guard').name+' & safety' : SHELVES[id];
    for (const g of GROUPS.filter(g => rackOf(g) === id)) {
      const n = m.parts[g] ?? 0, used = sh.book.shelf.includes(g);
      groupOf(m.id,g).steps.forEach(({ name,line },i) => {
        const step = i+1, key = g+step, there = step <= n, next = i === n;
        if (next) from ??= key;
        const price = used ? partWorth(m.id,g,step) : partPrice(m.id,g,step);
        tiles.push({ id:key, name,line, group:g, step, there, drawing: electric && g === 'engine' ? 'motor' : section[g],
          note: there ? 'Fitted' : used ? 'Second-hand' : steps(g) > 1 ? 'Stage '+step : 'New', mark: there ? tick(true) : pounds(price) });
      });
    }
    for (const x of EXTRAS) {
      const { rack, socket, name, drawing, line } = EXTRA[x]; if (rack !== id || !offered(m.id,x)) continue;
      const there = m.kit?.[socket] === x;
      if (there && !from) from = x;
      tiles.push({ id:x, name,line,drawing, extra:x, there, note: there ? 'Fitted' : socket === 'charger' || socket === 'map' || socket === 'diff' || socket === 'drive' ? 'Alternative' : 'New', mark: there ? tick(true) : pounds(extraPrice(m.id,x)) });
    }
    if (id === 'systems') for (const x of SYSTEMS) {
      const { name,line,price } = SYSTEM[x], there = has(m,x);
      tiles.push({ id:x, name,line, system:x, drawing:'spark', there, note: there ? setting(m,x) ? 'On' : 'Off' : 'New', mark: there ? tick(true) : pounds(price) });
    }
    if (id === 'setup') tiles.push({ id:'setup', name:'Set-up book', note:'Two pages', drawing:'damper', line:'Tyres, springs and gearing. Turn the knobs on the parts you have fitted. Keep two sets of figures beside each car and try them on the road.' });
    const n = tiles.filter(t => t.there).length;
    const half = tiles.some(t => t.group && !t.there && sh.book.shelf.includes(t.group));
    return tiles.length ? [{ id, name, from, tiles, cls:'pv-row', mark: half ? h('b','used','½ price') : n ? n+' / '+tiles.length : String(tiles.length) }] : [];
  });
}

function clock(m: Motor, then: Motor, limit: number): Child {
  const result = seconds(m,then); if (!result || !result.seconds.some(s => Math.abs(s) >= .05)) return null;
  return h('div','tune-times',h('div','tune-label',(result.measured ? 'On the clock' : 'Estimate')+' · per mile'+(Math.max(rating(m),rating(then)) > limit ? ' · unrestricted' : '')),h('div','pv-gain',...GROUNDS.map((name,i) => {
    const n = Math.round(result.seconds[i]*10)/10;
    return h('span',n < 0 ? 'better' : n > 0 ? 'worse' : '',capital(name),h('b','',n ? (n < 0 ? '−' : '+')+Math.abs(n).toFixed(1)+' s' : 'Same'));
  })));
}

function inspection(sh: Shell, m: Motor, then: Motor) {
  const a = rating(m), b = rating(then), i = CEILINGS.findIndex(c => b <= c), band = CLASSES[i].name;
  const open = sh.book.open-1, limit = CEILINGS[open], word = b > limit ? band+' · '+CLASSES[open].name+' limits it to '+limit : CEILINGS[i]-b <= 3 ? band+', just' : band;
  return h('p','tune-class',h('b','',a === b ? String(b) : a+' → '+b),' kW/t · '+word);
}

export class TunerPage implements Page {
  readonly el: HTMLElement;
  private preview = false;
  private bar: Crossbar; private body = h('div','pv-body'); private buttons: Buttons;
  private card = h('div','pv-card'); private centre = h('div','tune-centre');
  constructor(private sh: Shell) {
    this.buttons = new Buttons(sh.ctx);
    this.bar = new Crossbar(sh.ctx,{ focus: (_,t) => this.focus(t as Stock), ok: () => this.into() });
    this.card.append(this.body,this.buttons.el);
    this.el = h('div','pv-page pv-tunerpage',this.bar.el,this.centre,this.card);
  }
  private focus(article?: Stock): void {
    const { sh } = this, m = sh.book.motor;
    this.buttons.focus(false); clear(this.body); clear(this.centre);
    for (const el of this.bar.el.querySelectorAll('.cross-row')) toggle(el,'is-focus',el.classList.contains('is-on'));
    if (!article || !m) return;
    const { group:g, step=0, extra:x, system:w, drawing, name } = article;
    let { line } = article;
    const free = sh.book.free(m), flags: Child[] = [], press: Press[] = [];
    let then: Motor | undefined, head = article.note ?? '';
    const offer = (price: number, act: () => void, label = 'Fit', reason = '') => {
      const short = price-sh.book.money;
      if (!free) return;
      const reserve = firstBill(sh.book);
      if (!reason && price > 0 && short <= 0 && -short < reserve) flags.push(say(pounds(-short)+' left. Tests and entry come to '+pounds(reserve)+'.','warning'));
      const text = reason || (short > 0 ? pounds(short)+' short' : label+' '+(price < 0 ? '+' : '')+pounds(Math.abs(price)));
      press.push({ label:text, act, off:!!reason || short > 0, sure:price < 0 || price > Math.max(100,sh.book.money*.3) ? 'Sure? '+(price < 0 ? '+' : '')+pounds(Math.abs(price)) : undefined });
    };
    const done = (ok: boolean, message: string) => {
      if (!ok) return;
      sh.ctx.toast(message); sh.show(null); this.bar.set(shelves(sh,m));
      // Leave the hand on the part just bought. A second press must not buy the next one.
      if (this.bar.tile?.id !== article.id) this.bar.go(this.bar.shelf!.id,article.id);
      sh.changed();
    };
    if (g) {
      const n = m.parts[g] ?? 0, own = groupOf(m.id,g), used = sh.book.shelf.includes(g);
      head = own.name+(steps(g)>1 ? ' · Stage '+step+' of '+steps(g) : '');
      if (step > n) {
        then = m; for (let i=n; i<step; i++) then = withPart(then,g);
        const need = step > n+1 ? 'Fit stage '+(step-1)+' first' : '';
        if (used) flags.push(say('Second-hand this week. Half price.','sig'));
        const repairs = cures(g,step).filter(f => m.known.includes(f) && ill(m,f) >= TROUBLE).map(f => FAULT[f].name.toLowerCase());
        if (repairs.length && !need) flags.push(say('Also puts right: '+listed(repairs)+'.','sig'));
        offer(sh.book.priceOf(m,g),() => done(sh.book.fit(m,g),used ? 'Second-hand, and fits' : 'Fitted'),'Fit',need);
      } else if (step === n) {
        then = withoutPart(m,g); head += ' · Fitted';
        const back = troubles(then).filter(f => ill(m,f) < TROUBLE).map(f => FAULT[f].name.toLowerCase());
        if (back.length) flags.push(say('Back on with the old part: '+listed(back)+'.','sig'));
        const need = beforeStripping(then);
        if (need) { flags.push(say(need,'sig')); then = undefined; }
        else offer(-Math.round(partWorth(m.id,g,n)*.8),() => done(!!sh.book.strip(m,g),'Taken off'),'Sell');
      } else flags.push(say('Take off stage '+n+' first.','dim'));
      if (own.safety) flags.push(say('The scrutineer asks for it.','dim'));
    } else if (x) {
      const sale = bargain(m,x), { need,price,was,remove } = sale;
      head = remove ? 'Fitted' : was ? 'Exchange · '+pounds(extraPrice(m.id,x)-price)+' back' : EXTRA[x].kg+' kg';
      if (need) flags.push(say(need,'sig'));
      else {
        then = sale.then;
        if (was && !remove) flags.push(say('In place of '+EXTRA[was].name.toLowerCase()+'.','dim'));
        offer(price,() => done(sh.book.change(m,x),remove ? 'Taken off' : 'Fitted'),remove ? 'Sell' : was ? 'Exchange' : 'Fit');
      }
    } else if (w) {
      const lacks = missing(m,w); head = has(m,w) ? 'Fitted · '+(setting(m,w) ? 'On' : 'Off') : 'Driver aids';
      if (has(m,w)) press.push({ label:'Set it up', act:() => sh.go('setup',w) });
      else offer(SYSTEM[w].price,() => done(sh.book.wire(m,w),'Fitted'), 'Fit', lacks.length ? 'Needs '+listed(lacks.map(l => SYSTEM[l].short)) : '');
    } else press.push({ label:'Open set-up', act:() => sh.go('setup') });
    if (!free) flags.push(say('It is out on an event. The spanners have to wait.','sig'));
    const next = then ?? m, now = tuned(m), trial = then ? tuned(then) : now;
    if (x && !article.there && !m.kit?.[EXTRA[x].socket] && then) {
      const kg = Math.round(trial.chassis.mass-now.chassis.mass);
      head = kg === 0 ? 'Same weight' : (kg > 0 ? '+' : '−')+Math.abs(kg)+' kg';
    }
    // The broken lines always belong to the car. Even on a sale the rollers run the selected part.
    const owned = article.there && then, fitted = owned ? now : trial;
    if (g === 'engine' && step === steps(g) && !fitted.electric) line += ' The cut is at '+fitted.drive.limit.toLocaleString('en-GB')+' rpm.';
    const before = risks(m), after = risks(next);
    if (before.engine !== after.engine) flags.push(say('Engine wear ×'+before.engine.toFixed(1)+' → ×'+after.engine.toFixed(1)+(after.engine > 2 && !next.kit?.forged ? '. Try forged pistons.' : '.'),'warning'));
    else if (before.clutch !== after.clutch) flags.push(say('Clutch wear ×'+after.clutch.toFixed(1)+'.','warning'));
    const camera = x === 'lip' || x === 'oil' || x === 'radiator' ? 'nose' : view(this.bar.shelf!.id), miles = sh.ctx.settings().units === 'mph';
    if (x === 'four' && !m.kit?.drive && !now.drive.rearShare && now.drive.centreLock) {
      line = 'The back helps when the front slips. With a centre differential both axles pull all the time.';
    }
    const preview = !!then && !owned && !!g && ['body','lamps','guard','cage','suspension','tyres'].includes(g);
    if (preview || this.preview) sh.show(preview ? next : null);
    this.preview = preview;
    const meter = instrument(this.bar.shelf!.id,x), engine = meter === 'engine';
    const compact = sh.ctx.root?.classList.contains('compact');
    const display = (go: boolean) => {
      sh.ctx.host.privateer.bay?.(camera,go && engine ? fitted : undefined);
      clear(this.centre);
      const show = go && compact, play = meter && (engine || compact) ? h('button','tune-run',
        h('span','',show ? 'Back to car' : !engine ? 'Diagram' : go ? 'Another run' : 'Rolling road'),h('b','',show ? '×' : '▶')) : null;
      if (play) { play.type = 'button'; play.addEventListener('click',() => display(!show)); }
      this.centre.append(h('div','tune-model',h('span','',m.year+' '+nameOf(m.id)),play));
      if (!meter || compact && !go) return;
      const key = h('div','tune-legend',then ? h('span','','┄ On the car') : null,h('span','',owned ? '━ Without it' : then ? '━ Fitted' : '━ On the car'));
      this.centre.append(h('div','tune-plot'+(show ? ' on' : ''),key,diagram(meter,m,next,now,trial,miles,go && engine ? fitted : undefined)));
    };
    display(false);
    if (engine || meter && compact) press.push({ label:engine ? 'Run it' : 'Diagram', act:() => display(true) });
    add(this.body,[h('div','tune-top',h('div','',h('div','tune-label',head),title(name)),sketch(drawing)),say(line),...flags,inspection(sh,m,next),owned ? h('div','tune-label','On the car → Without it') : null,figures(sh,m,then),then && clock(m,next,CEILINGS[sh.book.open-1])]);
    this.buttons.set(press); this.body.scrollTop = 0; toggle(this.card,'long',long(this.body)); sh.changed();
  }
  enter(row?: string): void {
    const m = this.sh.book.motor;
    this.buttons.focus(false); this.bar.set(m ? shelves(this.sh,m) : []);
    toggle(this.el,'empty',!m);
    if (!m) {
      clear(this.body); clear(this.centre); add(this.body,[title('No car'),say('He looks past you, for the car.')]);
      this.buttons.set([{ label:'Read the paper', act:() => this.sh.go('paper') }]); return;
    }
    if (row) {
      const g = GROUPS.find(k => k === row);
      if (g) this.bar.go(rackOf(g),g+Math.min((m.parts[g] ?? 0)+1,steps(g)));
      else if (EXTRAS.includes(row as Extra)) this.bar.go(EXTRA[row as Extra].rack,row);
      else this.bar.go(row);
    }
  }
  get deep() { return this.buttons.live; }
  private into() { if (!this.buttons.count && !long(this.body)) return; this.buttons.focus(true); this.sh.changed(); }
  nav(input: NavInput): boolean {
    if (!this.sh.book.motor && input === 'ok') { this.buttons.press(); return true; }
    if (!this.deep) return this.bar.nav(input);
    if (input === 'back') {
      this.buttons.focus(false); this.sh.ctx.host.sound('back');
      if (this.sh.ctx.root?.classList.contains('compact')) this.bar.go(this.bar.shelf!.id);
      this.sh.changed(); return true;
    }
    if (input === 'up' || input === 'down') {
      if (leaf(this.body,input === 'up' ? -1 : 1)) return true;
      this.buttons.focus(false); return this.bar.nav(input);
    }
    if (!this.buttons.count) return true;
    const done = this.buttons.nav(input); this.sh.changed(); return done;
  }
  prompts(): PromptDef[] {
    if (this.deep) return [{ nav:'left',label:'Choose' }, ...(long(this.body) ? [{ nav:'up',label:'Read on' } as const] : []),{ nav:'ok',label:'Do it',only:'keys' },{ nav:'back',label:'Back' }];
    return [{ nav:'up',label:'Shelf',only:'keys' },{ nav:'left',label:'Part',only:'keys' },{ nav:'ok',label:this.sh.book.motor ? 'Options' : 'Paper',only:'keys' }];
  }
}

export const TUNER_CSS = css`
${ROLLERS_CSS}
.foc-priv:has(.pv-tunerpage) > .foc-shade.wide { background: linear-gradient(90deg,rgba(6,8,10,.94) 0%,rgba(6,8,10,.86) 20%,transparent 45%,transparent 63%,rgba(6,8,10,.45) 80%),linear-gradient(180deg,rgba(6,8,10,.82),transparent 38%,rgba(6,8,10,.73) 80%); }
.pv-tunerpage { --rail-w: 356u; --card-w: 566u; --shelf-h: 144u; }
.pv-tunerpage .foc-cross { --rail: var(--rail-w); }
.pv-tunerpage .cross-row.pv-row { min-height: 57u; padding: 8u 13u 8u 19u; }
.pv-tunerpage .cross-row.pv-row .k { font: 600 30u/1.08 'FOC Cond', sans-serif; letter-spacing: .015em; }
.pv-tunerpage .cross-row.pv-row .v { font-size: 23u; padding: 0; }
.pv-tunerpage .cross-tile { width: 301u; min-height: 126u; }
.pv-tunerpage .cross-tile b { font-size: 28u; }
.pv-tunerpage .cross-tiles { left: calc(var(--rail) + 20u); }
.pv-tunerpage .pv-card { width: var(--card-w); bottom: var(--shelf-h); padding: 14u 23u; background: rgba(10,13,14,.94); }
.pv-tunerpage .pv-body { font-size: 23u; line-height: 1.23; }
.pv-tunerpage .pv-body > * + * { margin-top: 8u; }
.pv-tunerpage .tune-sketch { width: 116u; height: 78u; }
.pv-tunerpage .pv-buttons { margin-top: auto; padding-top: 12u; }
.pv-tunerpage .pv-press:first-child:not(.off):not(.is-focus):not(.armed) { border-color: var(--sig); color: var(--sig); }
.pv-tunerpage .pv-press:first-child:hover { color: var(--night) !important; }
.tune-label { color: var(--sig); font: 600 20u/1.1 'FOC Cond', sans-serif; letter-spacing: .1em; text-transform: uppercase; }
.tune-top { display: flex; align-items: center; gap: 10u; justify-content: space-between; }
.tune-top .pv-title b { font-size: 38u; margin-top: 5u; }
.tune-class { padding: 8u 0; color: var(--paper); border-block: var(--hairline) solid var(--hair); font: 500 25u/1 'FOC Cond', sans-serif; }
.tune-class b { color: var(--sig); }
.tune-times .tune-label { margin-bottom: 4u; color: var(--dim); }
.tune-times .pv-gain span { display: flex; align-items: baseline; gap: 10u; }
.tune-times .pv-gain b { font-size: 26u; }
.pv-tunerpage .pv-body .warning { color: #ffac77; font-size: 22u; }
.pv-tunerpage .pv-facts dt, .pv-tunerpage .pv-facts dd { padding: 2u 0; font-size: 22u; }
.pv-tunerpage .pv-facts .same { display: none; }
.tune-centre { position: absolute; left: calc(var(--rail-w) + 20u); right: calc(var(--card-w) + 20u); top: 0; bottom: var(--shelf-h); pointer-events: none; }
.tune-model, .tune-legend, .tune-run { display: flex; align-items: center; justify-content: space-between; }
.tune-model { padding-left: 14u; font: 600 32u/1.1 'FOC Cond', sans-serif; text-shadow: 0 1u 6u #070707; }
.tune-run { pointer-events: auto; padding: 12u 16u; gap: 20u; background: rgba(8,10,10,.85); color: var(--sig); font-size: 25u; }
.tune-run b { font-size: 17u; }
.tune-plot { position: absolute; left: 0; right: 0; bottom: 0; max-width: 840u; margin: auto; }
.tune-legend { justify-content: center; gap: 24u; padding: 6u 0; font-size: 20u; line-height: 1; background: rgba(9,12,13,.9); border-bottom: var(--hairline) solid var(--faint); }
.tune-legend span:first-child { color: var(--dim); }
.pv-tunerpage.empty .pv-card { bottom: auto; }
.foc.compact .pv-tunerpage { --rail-w: 258u; --card-w: 450u; --shelf-h: 116u; }
.foc.compact .pv-tunerpage .foc-cross { --rail: var(--rail-w); }
.foc.compact .pv-tunerpage .cross-row.pv-row { min-height: 49u; padding-left: 14u; }
.foc.compact .pv-tunerpage .cross-row.pv-row .k { font-size: 25u; }
.foc.compact .pv-tunerpage .cross-row.pv-row .v { font-size: 19u; }
.foc.compact .pv-tunerpage .cross-tile { min-height: 95u; width: 256u; }
.foc.compact .pv-tunerpage .pv-card { width: var(--card-w); padding: 9u 14u 13u; }
.foc.compact .tune-top .pv-title b { font-size: 31u; }
.foc.compact .tune-sketch { width: 92u; height: 62u; }
.foc.compact .tune-chart { height: 144u; }
.foc.compact .tune-plot { display: none; }
.foc.compact .tune-plot.on { display: block; background: #111415; }
.foc.compact .tune-times .pv-gain { gap: 5u; }
.foc.compact .tune-times .pv-gain span { font-size: 18u; gap: 5u; }
.foc.compact .tune-times .pv-gain b { font-size: 22u; }
.foc.compact .pv-tunerpage .pv-body { font-size: 21u; line-height: 1.17; }
.foc.compact .tune-model { font-size: 26u; } .foc.compact .tune-run { font-size: 21u; padding: 10u; }
.foc.compact .tune-legend { padding: 4u 0; } .foc.compact .tune-graph { padding: 8u 8u 2u; }
.foc.compact .tune-label { font-size: 18u; } .foc.compact .tune-class { font-size: 22u; }
.foc.compact .pv-tunerpage .pv-press { font-size: 23u; padding: 7u 11u; } .foc.compact .pv-tunerpage .pv-buttons { padding-top: 6u; }
`;
