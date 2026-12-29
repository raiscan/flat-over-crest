/** Two generations of working quad. The footboards turn up to meet a full set of wings. */
import { blue, body, bright, dark, gold, paint, rubber, shell, sides, pipe, plate, board, label, white, ribs } from './motorcycle.ts';
import { rail } from './open.ts';
import { type Press, type V, Z } from './press.ts';

export function rack(p: Press, at: V, w: number, length: number) {
  const [, y, z] = at;
  for (const s of sides) {
    const x = s * w;
    rail(p, body, dark, .016, [[0,y,z-length],[x*.92,y,z-length],[x,y,z-length*.78],[x,y,z+length*.78],[x*.92,y,z+length],[0,y,z+length]]);
    for (const b of sides) p.tube(body, dark, [x*.62,y-.165,z+b*length*.61], [x*.72,y,z+b*length*.61], .019);
  }
  for (let i = -2; i <= 2; i++) p.tube(body, dark, [-w,y,z+i*length*.33],[w,y,z+i*length*.33],.012);
}

export function utility(p: Press, farm: boolean) {
  const n = p.count(20, 12, 6), high = farm ? -.083 : 0, f = farm ? -.983 : -1.067, end = farm ? 1.03 : 1.084;
  p.box(body, dark, [0,.51,.005], [.492,.319,1.563], .052);
  p.box(body, bright, [0,.343,0], [.571,.067,1.59], .024);
  for (const s of sides) {
    const panel = (rows: number[][], colour = blue) => shell(p, body, paint, rows.map(([z,w,b,t,x]) => [z,w,b+high,t+high,x*s]), colour, .36);
    panel([[f,.148,.723,.895,.322],[f+.084,.259,.825,.952,.393],[-.757,.289,.884,.989,.41],[-.523,.282,.832,.956,.411],[-.356,.231,.699,.866,.417],[-.293,.172,.421,.592,.391],[-.206,.145,.402,.448,.37]]);
    panel([[.178,.139,.405,.455,.359],[.266,.188,.466,.613,.403],[.41,.254,.719,.904,.421],[.586,.259,.863,.963,.431],[.865,.272,.881,.986,.416],[end,.228,.75,.935,.431],[end+.026,.191,.752,.835,.421]]);
    for (const b of sides) {
      const x = .677 * s;
      pipe(p, body, rubber, [[x*.87,.806+high,1.043*b],[x,.891+high,.794*b],[x*.98,.813+high,.481*b],[x*.78,.463+high,.274*b]], .024, n, 7);
      p.tube(body, dark, [s*.146,.644,b*.68],[s*.48,.889+high,b*.722],.022);
    }
    p.box(body, dark, [s*.36,.413+high,0],[.357,.061,.576],.027);
    for (let i = -4; i <= 4; i++) p.box(body, rubber, [s*.38,.449+high,.056*i],[.296,.025,.029]);
    rail(p, body, dark, .021, [[s*.182,.31,.312],[s*.329,.455+high,.312],[s*.448,.79+high,.537]]);
    for (let i = 0; i < 3; i++) p.box(body, paint, [s*.534,.682+high+i*.037,-.35-i*.023], [.119,.019,.052], .008, gold);
    p.box(body, paint, [s*.518,.64+high,end+.019], [.184,.027,.012], .004, gold);
    p.box(body, rubber, [s*.541,.674+high,end],[.253,.297,.026], .01);
    p.box(body, paint, [s*.69,.812+high,.546],[.024,.153,.208], .011, white);
    plate(p, body, [s*.704,.812+high,.546], [0,0,-s*.184], [0,.141,0], board);
  }
  for (const t of farm ? [0] : sides) ribs(p, bright, [0,.512,-.003], t*.58, [[0,.14,.072],[.224,.146,.091],[.281,.164,.095]]);
  p.tube(body, dark, [-.285,.53,.02],[.285,.53,.02],.135,n,true);
  p.lathe(body, bright, [.277,.711,.643], Z, [[0,.034],[.055,.079],[.379,.079],[.413,.041],[.436,.041],[.437,.026]],n);
  p.tube(body, rubber, [.277,.711,1.06], [.277,.711,1.079], .026,n,true);
  const centre = (rows: number[][], colour = blue) => shell(p, body, paint, rows.map(([z,w,b,t]) => [z,w,b+high,t+high]), colour, .44);
  centre([[f-.046,.299,.597,.867],[f,.451,.531,.927],[-.808,.456,.638,.958],[-.559,.35,.735,.968],[-.319,.217,.746,1.019],[-.12,.215,.712,1.035],[.197,.164,.742,.92],[.527,.272,.675,.921],[end,.339,.653,.942],[end+.017,.29,.749,.861]]);
  centre([[-.58,.286,.923,.967],[-.389,.217,.91,1.022],[-.143,.201,.924,1.045],[-.074,.16,.953,1.027]], white);
  shell(p, body, rubber, [[-.143,.109,.882,1.034],[.026,.167,.809,.971],[.169,.177,.854,.955],[.36,.181,.879,.994],[.612,.192,.904,1.036],[.761,.149,.936,1.012]].map(([z,w,b,t]) => [z,w,b+high,t+high]));
  p.box(body, dark, [0,.712+high,f-.062], [.472,.356,.089], .044);
  for (let i = 0; i < 7; i++) p.box(body, bright, [0,.609+high+i*.036,f-.109], [.405,.015,.017]);
  for (const s of sides) p.box(body, paint, [s*.367,.893+high,f-.052], [.12,.026,.023], .008, gold);
  p.box(body, dark, [0,.466+high,f-.074], [.344,.151,.176], .026);
  p.tube(body, bright, [-.109,.476+high,f-.162], [.109,.476+high,f-.162], .048,n,true);
  if (!p.lod) for (let i = -8; i <= 8; i++) p.tube(body, rubber, [i*.011,.476+high,f-.162],[i*.011+.007,.476+high,f-.162],.051,n);
  pipe(p, body, 'caliper', [[0,.476+high,f-.212],[0,.359+high,f-.187],[.06,.36+high,f-.201],[.055,.396+high,f-.206]],.013,12,6);
  for (const s of sides) rail(p, body, dark, .024, [[s*.183,.338,f+.219],[s*.22,.442,f-.142],[s*.39,.698+high,f-.105],[s*.533,.745+high,f+.012]]);
  rack(p,[0,1.049+high,-.815],.483,.209);
  plate(p, body, [0,.823+high,end+.021], [.412,0,0],[0,.12,0],label);
}
