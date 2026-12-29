import type { CarId, CoDriverId, GameAudio, HornKind, OwnEngine, PlaceId, Volumes } from '../contracts';
import { setFileBase } from '../shared/files';
import { AudioLibrary } from './library';
import { RallyAudio } from './mixer';

export function createAudio(baseUrl: string): GameAudio & { readonly musicBus?: AudioNode } {
  if (baseUrl) setFileBase(baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  const library = new AudioLibrary();
  const pendingPlaces = new Set<PlaceId>();
  let stage: string | undefined;
  let ctx: AudioContext | undefined;
  let mixer: RallyAudio | undefined;
  let volumes: Volumes | undefined;
  let car: CarId = 'vesper', body: string | undefined, real = false, engine: OwnEngine | null = null, horn: HornKind = 'own', mate: CoDriverId = 'rory';
  let track: 'menu' | 'results' | 'none' = 'none';
  let settling: ReturnType<typeof setTimeout> | undefined;

  return {
    get musicBus() { return mixer?.musicBus; },
    async unlock() {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        const resume = ctx.resume();
        mixer = new RallyAudio(ctx, library);
        mixer.mate = mate; mixer.setCar(car, real, engine, body); mixer.setHorn(horn);
        if (volumes) mixer.setVolumes(volumes);
        const visibility = () => mixer?.setHidden(document.hidden);
        if (typeof document !== 'undefined') {
          document.addEventListener('visibilitychange', visibility);
          visibility();
        }
        await resume;
      } else {
        await ctx.resume();
      }
      const active = mixer!;
      active.music(track);
      if (!pendingPlaces.size) pendingPlaces.add('glen');
      await Promise.all(Array.from(pendingPlaces, place => active.prepare(place, stage)));
    },

    wake() { if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}); },

    async prepare(place, id) {
      pendingPlaces.add(place);
      stage = id ?? stage;
      if (mixer) await mixer.prepare(place, stage);
      else await library.prefetch(place, stage);
    },

    setCar(next, like = false, own = null, shell) {
      car = next; real = like; engine = own; body = shell;
      mixer?.setCar(next, like, own, body);
    },

    setHorn(kind) { horn = kind; mixer?.setHorn(kind); },
    setMate(id) { mate = id; if (mixer) mixer.mate = id; },

    update(dt, frame) { mixer?.update(dt, frame); },
    event(event) { mixer?.event(event); },
    thud(thud) { mixer?.thud(thud); },
    speak(clips, urgent, beat) { mixer?.speak(clips, urgent, beat); },
    setCoDriver(id: CoDriverId) {
      if (!library.voice.use(id) || !pendingPlaces.size) return; // the first prepare() brings the voice along
      // whoever flicks through the voices only gets the one they stay with
      clearTimeout(settling);
      settling = setTimeout(() => { void (ctx ? library.voice.prepare(ctx, stage) : library.voice.prefetch(stage)); }, 700);
    },
    hello(id) { mixer?.hello(id); },
    read(texts) { mixer?.read(texts); },
    ui(sound) { mixer?.ui(sound); },
    honk(kind) { mixer?.honk(kind); },
    rev(id, car, loud, servo, own) { mixer?.rev(id, car, loud, servo, own); },
    crank() { mixer?.crank(); },
    bang(other) { return mixer?.bang(other) ?? 0; },
    music(next) {
      track = next;
      mixer?.music(next);
    },
    setVolumes(next) {
      volumes = next;
      mixer?.setVolumes(next);
    },
  };
}
