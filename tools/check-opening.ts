/** Exercise the actual career, player, controller and WebGL in a fresh browser.
 * bun tools/check-opening.ts --port 5307 [--out shots/opening] [--url .../dist/web/index.html]
 * No clock or memory hooks in the game. Only this page's copy of the audio clock can seek.
 */
import assert from 'node:assert/strict';
import { launch } from './browser.ts';

const take = (key: string) => { const i = process.argv.indexOf('--' + key); return i < 0 ? undefined : process.argv[i+1]; };
const url = take('url') ?? `http://localhost:${take('port') ?? '5307'}/`, out = take('out');
const browser = await launch(), errors: string[] = [];
const width = 1280, height = 720;

async function visit(mode: 'off' | 'low' | 'blind' | 'quiet' | 'live') {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion:'reduce' });
  const files: string[] = [];
  page.on('request', req => { if (/opening\.(mp3|js)/.test(req.url())) files.push(req.url()); });
  page.on('pageerror', e => errors.push(e.stack ?? e.message));
  page.on('console', m => {
    if (m.type()==='warning' && !/GPU stall|GroupMarkerNotSet|favicon|WebGL:/.test(m.text())) console.log('warning',m.text().slice(0,220));
    if (/Skipping the opening|Could not load an opening model|GL_CONTEXT_LOST|GL_INVALID|WebGL: INVALID/.test(m.text()) ||
        m.type() === 'error' && !/GPU stall|GroupMarkerNotSet|favicon/.test(m.text())) errors.push(m.text().slice(0,700));
  });
  await page.addInitScript(mode => {
    const w = window as any;
    Document.prototype.hasFocus = () => true;
    localStorage.setItem('foc.v1.privateer',JSON.stringify({on: mode!=='off', begun:true, seed:7, week:5, money:50000, motors:[{id:'vesper',parts:{}}]}));
    localStorage.setItem('foc.v1.settings',JSON.stringify({quality: mode==='low' ? 'low' : mode==='quiet' ? 'medium' : 'high',
      renderScale:.75, volumes:{ master:.7, music:.4, engine:0, effects:0, voice:0 }}));
    const pad = w.pad = { index:0, id:'pad', mapping:'standard', connected:true, axes:[0,0,0,0],
      buttons:Array.from({length:19}, () => ({pressed:false,touched:false,value:0})) };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    if (mode === 'blind') {
      const context = (HTMLCanvasElement.prototype as any).getContext;
      (HTMLCanvasElement.prototype as any).getContext = function (kind: string,...options: unknown[]) {
        return kind === 'webgl2' ? null : context.call(this,kind,...options);
      };
    }

    // Count the game's live objects, including buffers belonging to meshes and shaders still linking on a skip.
    const gl = WebGL2RenderingContext.prototype as any, counts = w.counts = {} as Record<string,number>;
    const bound = new Map<number,WebGLBuffer>(), bytes = new WeakMap<WebGLBuffer,number>();
    const bind = gl.bindBuffer, data = gl.bufferData;
    counts.bufferBytes = 0;
    gl.bindBuffer = function (target: number, buffer: WebGLBuffer) {
      if (this.canvas.id === 'view') bound.set(target,buffer);
      return bind.call(this,target,buffer);
    };
    gl.bufferData = function (target:number, value:number|ArrayBufferView, ...args:unknown[]) {
      const b = bound.get(target);
      if (b && this.canvas.id === 'view') {
        const n = typeof value === 'number' ? value : value.byteLength;
        counts.bufferBytes += n - (bytes.get(b) ?? 0);
        bytes.set(b,n);
      }
      return data.call(this,target,value,...args);
    };
    for (const type of ['Texture','Buffer','VertexArray','Framebuffer','Program','Shader','Sampler','Renderbuffer']) {
      const make = gl['create'+type], free = gl['delete'+type], live = new WeakSet();
      counts[type] = 0;
      gl['create'+type] = function (...args: unknown[]) {
        const obj = make.apply(this,args);
        if (obj && this.canvas.id === 'view') { live.add(obj); counts[type]++; }
        return obj;
      };
      gl['delete'+type] = function (obj: object) {
        if (live.delete(obj)) {
          counts[type]--;
          if (type === 'Buffer') counts.bufferBytes -= bytes.get(obj) ?? 0;
        }
        return free.call(this,obj);
      };
    }
    const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
    w.plays = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && Math.abs(this.buffer.duration-96) < .15) {
        w.playing = this; w.start = args[0]; w.at = 0; w.wall = performance.now(); w.plays++;
      }
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this === w.playing) w.playing = null;
      return stop.apply(this,args);
    };
    const time = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'currentTime')!.get!;
    Object.defineProperty(AudioContext.prototype,'currentTime',{ get() {
      return w.playing ? w.start + w.at + Math.min(w.pose ? .12 : Infinity,(performance.now()-w.wall)/1000) : time.call(this);
    } });
    if (mode === 'live') {
      const observer = new MutationObserver(() => {
        if (!document.querySelector('#opening')) return;
        observer.disconnect(); w.before = true;
        window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true}));
      });
      observer.observe(document,{childList:true,subtree:true});
    }
  }, mode);
  await page.goto(url + '?opening');
  return {page,files};
}

try {
  for (const mode of ['off','low','blind','quiet'] as const) {
    const {page,files} = await visit(mode);
    try {
      if (mode === 'off') await page.waitForFunction(() => window.game?.state.screen === 'title');
      else if (mode === 'blind') await page.waitForFunction(() => document.querySelector('.pv-mood')?.textContent?.includes('out of order'));
      else if (mode === 'low') {
        await page.waitForSelector('.pv-map.painted');
        await page.waitForFunction(() => document.body.textContent?.includes('Quality on Medium'));
      }
      else {
        await page.waitForSelector('#opening canvas');
        assert.equal(files.filter(f=>f.includes('.mp3')).length,0,'no gesture, no music');
        await page.keyboard.press('g');
        await page.waitForSelector('.pv-map.painted');
      }
      assert.equal(await page.locator('#opening').count(),0);
      assert.equal(await page.evaluate(()=>window.game?.state.error),null);
      if (mode !== 'quiet') assert.deepEqual(files,[]);
      console.log(mode,'ok',files.length,'opening files');
    } finally { await page.close(); }
  }
  const {page,files} = await visit('live');
  const wait = (ms:number) => page.waitForTimeout(ms);
  const shot = async (name:string) => {
    if (out) await page.screenshot({path:out+'-'+name+'.jpg',type:'jpeg',quality:90});
  };
  const counts = ():Promise<Record<string,number>> => page.evaluate(() => {
    const g = (window.game!.world as any).r.g;
    return { ...((window as any).counts as Record<string,number>), programs:g.asked as number,
      textureBytes:Math.round(g.textureBytes), error:g.gl.getError() as number };
  });
  const map = async () => {
    await page.waitForFunction(()=>!document.getElementById('opening') && !document.getElementById('ui')!.inert);
    await wait(250);
    assert.equal(await page.evaluate(()=>window.game?.state.screen),'privateer');
    assert.equal(await page.locator('.foc-priv.is-in .pv-map.painted').count(),1,'skip acted on the map');
    assert.equal(await page.evaluate(()=>!!(window as any).playing),false,'music still running');
  };
  const row = page.locator('.pv-map .pv-row').filter({hasText:'Play the opening'});
  const play = async () => {
    await row.scrollIntoViewIfNeeded();
    await row.click();
    await page.waitForSelector('#opening',{timeout:6000});
  };
  const seek = async (at:number,pose=false) => {
    await page.evaluate(({at,pose}) => { const w = window as any; w.at=at; w.pose=pose; w.wall=performance.now(); },{at,pose});
    await wait(190);
  };
  const started = async () => {
    await play(); await page.waitForFunction(()=>!!(window as any).playing,null,{timeout:10000});
    assert.equal(await page.locator('#opening span').isVisible(),false,'skip hint before two seconds');
  };
  await page.waitForSelector('.pv-map',{state:'attached'});
  await page.waitForSelector('.pv-map.painted',{timeout:20000});
  assert(await page.evaluate(()=>(window as any).before));
  await page.waitForFunction(()=>window.game?.state.ready,null,{timeout:60000});
  await map();
  assert.equal(files.length,0,'skip before loading fetched a file');
  console.log('before loading ok');
  await row.hover(); await wait(800);
  const before = await counts();
  function sameMemory(name:string, first:Record<string,number>, after:Record<string,number>) {
    const change = Object.fromEntries(Object.keys(first).filter(k=>after[k]!==first[k]).map(k=>[k,after[k]-first[k]]));
    if (Object.keys(change).length || after.error) errors.push(name+' '+JSON.stringify(change)+' gl='+after.error);
    else console.log(name,'ok');
  }

  // Hold the same recording in either build until after the tap, even if it came from the cache.
  await page.evaluate(() => {
    const ctx = AudioContext.prototype, decode = ctx.decodeAudioData;
    ctx.decodeAudioData = async function (...args) {
      const buffer = await decode.apply(this,args);
      if (Math.abs(buffer.duration-96) < .15) {
        ctx.decodeAudioData = decode;
        await new Promise<void>(done => { (window as any).release = done; });
      }
      return buffer;
    };
  });
  await play();
  await page.waitForFunction(()=>!!(window as any).release,null,{timeout:15000});
  await page.waitForFunction(n => (window as any).counts.Texture >= n + 10, before.Texture,{timeout:10000});
  const loading = await counts();
  await page.touchscreen.tap(50,55); await map();
  await page.evaluate(()=>(window as any).release());
  await wait(650);
  const base = await counts();
  console.log('map',before,'during loading',loading,'back on map',base);
  sameMemory('while loading',before,base);
  assert(loading.textureBytes > base.textureBytes && loading.programs > base.programs);
  const clean = async (name:string) => {
    await map();
    const after = await counts();
    sameMemory(name,base,after);
  };

  await started();
  assert(await page.evaluate(()=>performance.now() - (window as any).wall < 1000),'missed the first second');
  await page.keyboard.press('Enter'); await clean('first second');
  await started(); await seek(48);
  assert.equal(await page.locator('#opening span').isVisible(),true);
  await page.evaluate(()=>{(window as any).pad.buttons[18].pressed=true;});
  await clean('middle, unmapped pad button');
  await page.evaluate(()=>{(window as any).pad.buttons[18].pressed=false;});

  await started(); await seek(95);
  await page.mouse.click(445,55); await clean('last second');
  await started();
  const views = [[1280,720],[1024,768],[844,390],[3440,1440]];
  for (const [t,name] of [[15.6,'card'],[89.26,'title']] as const) {
    if (name === 'title') {
      await page.setViewportSize({width,height});
      await seek(83); await wait(1500);
      console.log('last act',await counts());
    }
    for (const [i,[w,h]] of views.entries()) {
      await page.setViewportSize({width:w,height:h});
      await seek(t+i*.16,true);
      assert(await page.locator('#opening canvas').isVisible());
      await shot(w+'-'+name);
    }
  }
  await page.setViewportSize({width,height});
  await seek(96.1); await clean('complete and back to the map');
  await shot('map');
  assert.equal(files.filter(f=>f.endsWith('opening.js')).length,1,'second script');
  assert.equal(await page.evaluate(()=>(window as any).plays),4);
  const settings = await page.evaluate(()=>window.game!.settings({}));
  await page.evaluate(volumes=>window.game!.settings({volumes:{...volumes,music:0}}),settings.volumes);
  const requests = files.length;
  await play(); await page.waitForSelector('#opening canvas');
  assert.equal(files.length,requests,'music requested while muted');
  await page.evaluate(()=>{(window as any).pad.buttons[13].pressed=true;});
  await clean('sound off, held arrow');
  assert.equal(await row.evaluate(el=>el.classList.contains('is-focus')),true,'skip moved the map selection');
  await page.close();
} catch (error) {
  for (const context of browser.contexts()) for (const p of context.pages()) {
    console.log('stopped',await p.evaluate(()=>({screen:window.game?.state.screen,
      ready:window.game?.state.ready, opening:!!document.querySelector('#opening'), before:(window as any).before,
      map:document.querySelector('.pv-map')?.className, controls:document.querySelector('.pv-map .pv-row.is-focus')?.textContent,
      film:document.getElementById('opening')?.innerHTML?.slice(0,180), plays:(window as any).plays })));
    if (out) await p.screenshot({path:out+'-stopped.jpg',type:'jpeg',timeout:3000}).catch(()=>{});
  }
  throw error;
} finally {
  await browser.close();
  if (errors.length) console.error(errors.slice(0,6));
}
assert.deepEqual(errors,[]);
console.log('Opening, all green');
