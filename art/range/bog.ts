import { quad } from './quad.ts';
import { utility, rack } from './utility.ts';
import { body, bright, dark, rubber, pipe } from './motorcycle.ts';

await quad('bog', [.346,.812,-1.108], [.391,.853,1.112], p => {
  utility(p, false);
  rack(p,[0,1.055,.919],.49,.179);
  pipe(p, body, rubber, [[.188,.72,-.537],[.251,.957,-.585],[.282,1.099,-.586],[.282,1.34,-.626],[.282,1.362,-.727]],.044,p.count(18,9,6),10);
  p.box(body, dark, [.282,1.36,-.714], [.145,.092,.167],.029);
  for (let i = 0; i < 4; i++) p.box(body, bright, [.282,1.337+.016*i,-.798],[.113,.006,.005]);
}, 'wax');
