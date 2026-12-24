import type { CarId, GameAudio, PlaceId, Volumes } from '../contracts';
import { setFileBase } from '../shared/files';
import { AudioLibrary } from './library';
import { RallyAudio } from './mixer';

export function createAudio(baseUrl: string): GameAudio {
  if (baseUrl) setFileBase(baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  const library = new AudioLibrary();
  const pendingPlaces = new Set<PlaceId>();
  let stage: string | undefined;
  let ctx: AudioContext | undefined;
  let mixer: RallyAudio | undefined;
  let volumes: Volumes | undefined;
  let car: CarId = 'vesper';
  let track: 'menu' | 'results' | 'none' = 'none';

  return {
    async unlock() {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        const resume = ctx.resume();
        mixer = new RallyAudio(ctx, library);
        mixer.setCar(car);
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

    async prepare(place, id) {
      pendingPlaces.add(place);
      stage = id ?? stage;
      if (mixer) await mixer.prepare(place, stage);
      else await library.prefetch(place, stage);
    },

    setCar(next) {
      car = next;
      mixer?.setCar(next);
    },

    update(dt, frame) { mixer?.update(dt, frame); },
    event(event) { mixer?.event(event); },
    speak(clips, urgent) { mixer?.speak(clips, urgent); },
    ui(sound) { mixer?.ui(sound); },
    honk() { mixer?.honk(); },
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
