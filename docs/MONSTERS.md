# Making a monster truck body

Draw one file in [the body folder](../src/gfx/monsters/bodies/). The wheels, frame, engine, seat and driver come with the truck. Your file says what goes on top. The filename and the `id` must match. Keep the id short, lower case and permanent. Here's `tophat.ts`.

```ts
import type { Body } from '../body.ts';
import { pickup } from '../tin.ts';

export default {
  id: 'tophat', name: 'Top Hat', frames: ['pogo'],
  draw(k) {
    pickup(k);
    const y = k.roof, z = k.cab, n = k.pick(32, 18, 10);
    k.spring('hat', [0, y, z], {
      axis: [0, 0, 1], force: [.48, .13, 0], limit: .31,
      hz: 2, damping: .23, hang: 9, lose: 17,
    }, () => {
      k.oval('matt', [0, y, z], [.82, .06, .72], n);
      k.tube('matt', [0, y, z], [0, y + .56, z], .47, .54, n);
      k.tube('accent', [0, y + .07, z], [0, y + .22, z], .49, .51, n);
    });
  },
} satisfies Body;
```

Run these from the project root. They read your file directly, including before it has a place on the shelf.

```sh
bun tools/monster-check.ts tophat
bun art/range/look.ts pogo --body tophat --proof --size 420x300 --out shots/hat.jpg
bun test ./test/gfx/monster-bodies.test.ts
```

Once it is on the shelf, `bun tools/torn.ts tophat` looks for parts that poke through each other, on all its frames and at all three distances. [The cars' guide](CARS.md#3-how-to-go-about-it) says what to do with what it finds.

**One name, both sides, no other words.** Use a bold drawing of the same short name the garage shows. Leave a clean panel at least 2.2 m long and .45 m high on each side. The start number stays. An object, a colour or the way it moves can tell the joke.

For a new idea give the default export a `line`, three `paint` colours, a `horn` and the shape in `draw`. Keep the id for the life of the drawing, including future changes of name.

The first command checks every frame in `frames` at all three distances. It takes a path too. The second gives you twelve views. Look from the seat first. Then check the underside on full lock, the truck taking a landing and the same truck in the air. Look once more in somebody else's colours.

![A top hat on a spring, the bare underside and the view from behind](monster-example.webp)

Follow [the pickups](../src/gfx/monsters/bodies/pickup.ts) if you need working lamps, a number and doors. Start with `k.deck()`, `k.lights()` and `k.number()` for a different shape. Use [the tinwork](../src/gfx/monsters/tin.ts) for whatever parts of a pickup you want to keep. Leave catalogue changes to whoever puts the bodies on the shelf.

## Where things go

All measurements are in metres. X goes to the driver's right, Y goes up, Z goes **back**. The road is at zero. The origin is halfway between the front axle and the rear pivot. `V` is `[x,y,z]`. Use radians.

| Frame | Left and right hub X | Axle Z from nose to tail | Radius × half tread | Droop / bump | Front / rear lock |
| --- | ---: | --- | --- | --- | --- |
| `stilts` | ±1.19 | −1.86, 1.86 | .79 × .46 | .18 / .218 | .54 / .192 |
| `pogo` | ±1.25 | −1.79, 1.79 | .80 × .47 | .36 / .39 | .63 / .192 |
| `sixpence` | ±1.20 | −2.02, 1.15, 2.89 | .74 × .43 | .25 / .31 | .55 / .192 |
| `moonster` | ±1.14 | −1.50, 1.50 | .725 × .30 | .143 / .16 | .62 / .192 |

The last one is the prize Matador. Draw its body just once on Stilts. The kit scales it to the shorter wheelbase, draws the axles to the car’s own track and moves the driver to the right to make room for a reader. Try `bun art/range/look.ts moonster --views three,seat,side`. Running `bun tools/monster-check.ts matador` checks the two sizes, including the second seat and the four narrower tyres.

Fit **Matador** to **Stilts** and the horn lights the afterburner. Tap it for a nudge or hold it for up to four seconds, even with your foot off the pedal. When the nozzle glows red, let it cool for four seconds and press again. Both **R1** and **R3** work, as do **B** on the keyboard and the horn on the screen.

The **Lambkin Matador** in the garage is smaller and takes a co-driver on a rally. Its jet gives one hard shove, even if you let go straight away. The ring takes nine seconds to fill from the moment you press. Press again for another shove. You can use the jet and rear steering on a timed run and keep your medal.

The shed's guide and the front page keep quiet about this one. It's a present, so leave it for the driver to find.

L3 or L switches rear steering on. It starts off on every run. The rear wheels then turn against the front at one ninth of their angle. On Pogo only, above 60 km/h this tapers to one forty-fifth at 90. The right stick takes over by up to 11° either way. J and K do the same on a keyboard. The horn does the trick. Allow the full 11° on all three frames.

The two back wheels each side of Sixpence ride on a beam. Allow another .19 up at one end and down at the other. The middle pair steers less. `k.arch(z, low)` gives the height you need above the swept tread at that Z, down to `low`. Leave a couple of centimetres for the straight line between adjacent sections. See `skirts` in the tinwork.

| Frame | `k.front` / `k.tail` | `k.floor` | `k.belt` | `k.roof` | Eye Y / `k.cab` (Z) | Max width |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Stilts | −2.69 / 2.69 | 2.24 | 2.659 | 3.46 | 3.01 / .08 | 3.30 |
| Pogo | −2.58 / 2.58 | 2.04 | 2.459 | 3.26 | 2.81 / −.12 | 3.44 |
| Sixpence | −3.57 / 3.57 | 2.10 | 2.519 | 3.32 | 2.87 / −.65 | 3.26 |

- Four pins, `k.pins`, are at X ±.52, Y `k.floor`, Z `k.cab ± .52`. Put the underside of a fixed part on them. The roof figures are for the cab. A decoration can go as high as 3.92. Keep the ends within .75 of the drawing.
- The driver sits in the middle. Keep the space within .224 of centre clear from `floor + .239` to `eye Y + .181`, .477 ahead of the eye to .186 behind it. The checker looks out from the seat at all three distances. Leave at least 55% of a 33 by 9 grid clear, from 40° left to 40° right and from 10° down to 6° up. At the horizon and 3° below it, keep every degree clear out to 25° on both sides. Glass and the driver don’t count.
- Keep big things out of the way of the wheels. The checker clips triangles against the swept tread, including the whole suspension stroke, a growing tyre, full steering in both directions and the walking beams. It inflates the tyre between steering samples. It checks a hinge at rest, both stops and halfway to each. With several hinges in a chain it tries the combinations of rest and both stops. A pin with `hop` gets the same checks at half and full travel. Look at moving parts in between too.

## Shapes and fittings

![The twenty drawing tools, rendered by the range camera](monster-parts.webp)

The [kit](../src/gfx/monsters/kit.ts) closes the solids, shades the corners and gives each smooth surface its normals. The [body builder](../src/gfx/monsters/body.ts) adds fittings and paint. `m` below means a material, `p` a point, `a` and `b` two ends.

| Call | What it draws |
| --- | --- |
| `k.box(m,p,[width,height,length],bevel)` | A solid centred at p. Try a .022 edge on big panels and .005 on small trim. |
| `k.loft(m,sections,cuts?)` | Rounded rectangles joined in increasing Z, with a cap at each end. Each section is `[z,bottom,top,halfWidth,cornerRadius?,centreX?]`. Keep every section a positive size. |
| `k.oval(m,p,[rx,ry,rz],sides?,bands?)` | Ellipsoid. All three numbers are radii. |
| `k.tube(m,a,b,r,endRadius?,sides?)` | A bar, taper or bolt. Give even a pointed end a small radius. |
| `k.path(m,points,r,sides?,endRadius?)` | A bent tube. Avoid a reversal in one bend. |
| `k.panel(m,axis,at,thickness,outline,...holes)` | A sheet with straight cuts. For axis `'x'`, use pairs [Z,Y]. For `'y'` use [X,Z], and for `'z'` use [X,Y]. Pass a separate closed outline for each hole. No need to repeat the first point. |
| `k.rail(m, rings)` | Join any matching convex sections with crisp edges. Each section is an array of points, anticlockwise looking back from the far end. |
| `k.skin(m, rings, shade?)` | Join the same sections with a continuous curve around each ring. Use distinct corners, with no repeat at the seam. Both caps are flat. For a shadow under a fold, give a shade per ring. |
| `k.mesh(m, points, normals, indices, shade, uv)` | Supply corners and triangles by index. Give each corner a unit normal, a shade and a pair of texture coordinates. Use this when two moving parts need to share normals at a fold. |
| `k.curve(m,[a,p,q,b],r,endRadius?,cuts?)` | A bar along a cubic curve with controls p and q. |
| `k.hoop(m,axis,p,radius,thickness,sides?)` | A round ring. The axis goes through the hole. Thickness is the radius of the section. |
| `k.lathe(m,p,profile,sides)` | Revolve a closed profile of [X,radius] round X. Walk left to right on the outside, return on the inside. |
| `k.tuft(m,root,tip,width)` | A lock of hair, bristle or feather that splits into three up close. |
| `k.bolt(p,axis,r?)`, `k.studs(p,r,n,size,side?)` | A hex head on a washer, or a circle of them looking forward (side −1) or aft (+1). |
| `k.strap(a,b,r?,m?)` | A strap, clasp and end stops. |
| `k.grille(p,[w,h],slots?,m?)` | A recessed grille facing the front. |
| `k.pipe(points,r?,m?)` | A bent pipe with a dark bore at the last point. The frame has the working exhausts. |
| `k.sign(face,p,[w,h],back,pen => …)` | Printed panel with a back and four edges. See below. |
| `k.number(face,p,width?,back?)` | Start number in the driver's own paint scheme. Give the plate .004 clearance from the door. |
| `k.aerial(pin,height?,m?,key?)` | A steel whip with a coloured tip. Pick different keys for a pair. |
| `k.drape(rows,[w,h],back,draw,thickness?)` | Print a sign across folds. Give a rectangular grid of points, top row first, left to right as you face it. Thickness goes behind it, .004 m by default. It has a back and a hem on every edge. |
| `k.flag(key,pin,[w,h],m?)` | A springy pennant. Pin its top corner to a pole. |
| `k.flap(side,pin,w?,h?,m?)` | A rubber flap hanging down from its top edge. |
| `k.outside(draw)` | Hide a whole group from its own driver. All the fixed pieces share one extra part. Include the trim and any hinges that go with it. |
| `k.spring(key,pin,settings,draw)` | Hinge a group of solid parts. See below. |

`k.both(s => …)` draws once for −1 and again for +1. `face(s)` from `body.ts` gives the corresponding side of a sign. `k.rotate(pin,[x,y,z],draw)` rotates everything drawn in the callback about the pin, X then Y then Z. `k.dark(.68,draw)` shades a recess. `k.pick(16,9,5)` picks a count for the near, middle and far model. `k.lod` is 0, 1 or 2.

![The same rings with crisp and smooth edges, then a printed fold, a trailing lead and a gull](monster-fittings.webp)

In the first two pictures the eight points of each ring are identical. The difference is how each corner takes the light. Try this on a roof. Use `rail` in place of `skin` for the hard folds.

The game draws the outside of each solid. If the checker says **Inside out**, leave the rings in order and reverse the points around every ring of that piece. In particular, when you mirror a wing by changing the sign of X, reverse the points on the second wing too. Count Crocula’s [eyes and cape](../src/gfx/monsters/bodies/crocula.ts) use both sides of the truck.

```ts
const rings = [[-.46, .18], [-.34, .28], [-.04, .342], [.27, .27], [.48, .093]];
k.skin('primary', rings.map(([z, r]) => Array.from({ length: 8 }, (_, i) => {
  const a = (i + .5) * Math.PI / 4;
  return [r * Math.cos(a), k.roof + .10 + r * Math.sin(a) + .155 * z, k.cab + z];
})));
```

### Brushwork

![A slanted tuft, a drilled red one, a whole brush and three broad bands of nap](monster-brush.webp)

`k.bundle(colour,root,cut,axis,neck,rim,sides,strays?,hole?)` grows a round bunch from a hole in the backing. Give a hex colour, the centres of both ends, the normal to the backing and both radii. Move the cut sideways to lean the hairs. Both ends stay parallel. Give the last two arguments to let a few hairs escape and draw the dark lip of the hole.

```ts
const y = k.roof + .1, z = k.cab;
k.box('primary', [0, y, z], [1.29, .2, .69], .06);
for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) {
  const colour = Math.abs(i) > 2 ? '#cc3545' : Math.abs(i) > 1 ? '#ffb54f' : '#fff0bf';
  k.bundle(colour, [.173 * i, y + .104, z + .17 * j], [.195 * i, y + .26, z + .23 * j],
    [0, 1, 0], .062, .103, 7, 2, true);
}
```

At a distance, `k.nap('#ffb54f',[.92,0,.52],m => k.box(m,centre,size))` gives one solid the grain of a whole row. The vector sets the repeat across the surface. All colours and both tools share one texture.

### Common panels

`pickup(k,options?)` makes the whole pickup. `cabin(k,options?)` makes just the cab, glazing, roof, mirrors and window nets. Both take `paint`, `roof`, `back`, `brow`, `half` and `mirrors`. Back and brow measure from the eye to the back wall and the top of the windscreen. Half is half width at the door. The pickup also takes `stripe`, `flanks`, `lights`, `numbers` and `bumpers`. Turn a group off with `false` before fitting your own.

`k.deck(m?,width?,steps?)` covers all four pins. For your own wheel arches, turn off the steps and call `skirts(k,m?,half?,lip?)`. `k.lights(frontZ?,tailZ?,y?,x?,round?)` fits two headlamps and direction, reverse, tail and brake lenses. When fitting your own ones keep the names `lamp_head`, `lamp_tail`, `lamp_brake`, `lamp_reverse` and `lamp_indicator`, so they work at night.

### Paint, signs and numbers

Use `primary`, `secondary`, `accent` for the player's colours. Use six-digit hex strings for fixed colours. For real materials use `metal_dark`, `metal_bright`, `bronze`, `verdigris`, `trim`, `glass`, `mirror`, `wood`, `rubber`, `fabric`, `matt`, `fur`, `scales`, `privet`. For lilac cloth lit from behind in the dark use `torch`. Check a light and a dark paint job. The player's stripe can be exactly the same colour as the door.

Use `wool` for a matt red tuft or `fur` for a natural one. They share the same fibres. Helping Hand has two materials of its own, `crepe` for the ribbed bandage and `skin` for the player's first colour with a dull sheen.

For a small coloured bulb use a material such as `bulb_ffda83`. The six digits are its colour. A bright colour lights up with the instruments at night, even from the side. Use `lamp_drive` only on the nose.

Draw one name on both sides, facing the reader. The signwriter keeps each design in [names.ts](../src/gfx/monsters/names.ts). Use the short body id. For a straight board, pass its width in metres and let the letters set the height. For an existing panel, give both dimensions.

```ts
k.both(s => k.name(s < 0 ? 'left' : 'right', [s * 1.386, 2.212, 1.49], [2.516, .486], 'hometime', '#213442'));
```

Add `'cut'` as the last argument to saw the board to the shape of the name and put it on brackets. For a curved panel pass a function instead, such as `(u, v) => .08 * (1 - (2 * u - 1) ** 2)`. It takes fractions from the left and top and returns the rise in metres. Use `pen.name(id, x, y, w, h)` inside an existing print, such as a folded blanket. For overlapping feathers put the calls to `k.drape` inside `k.project(to, draw)`. Give each piece the same print. For each point in metres, `to` returns its place on the print as fractions from the left and top. The reverse stays plain. Leave the rest of the paintwork free of slogans.

To draw another name, follow `hometime(p: Press)` in [names.ts](../src/gfx/monsters/names.ts). Enter the width in heights and the drawing function in `marks`, as in `hometime: [6.25, hometime]`. Give the [test](../test/gfx/monster-names.test.ts) the garage name. Use your own units, right and down from the top left. Pass the corners as pairs in [`p.add('0 0 40 0 20 25')`](../src/gfx/monsters/press.ts). Use `Q` or `C` for a curve with one or two handles before its end, `/` for a hole and `|` for a new shape. The second argument is a radius for a round stroke. Set `p.bend` before drawing to lean the letters. A call like `p.print(0xffe568, 4, 0x182531)` fills them with yellow, adds a dark edge four units wide and starts a fresh layer.

![The corners of TIME, the tilted letters, the shading and the finished sign on Home Time](monster-names.webp)

Each sign has its own 100 by 100 drawing, origin at the upper left as you look at it. Faces are `front`, `back`, `left`, `right`, `top`. A matched pair costs one piece of the 1024 square sheet. Use only the three paint colours and six-digit hex on the sheet. The pen lays the name over the finished pattern.

```ts
k.both(s => k.sign(s < 0 ? 'left' : 'right', [1.04 * s, k.floor + .28, .13], [2.22, .46], 'primary', pen => {
  pen.fill('accent', [0, 8], [100, 8], [91, 95], [4, 90]);
  pen.name('hometime', 9, 18, 82, 64);
}));
```

- `text(ink,words,x?,y?,w?,h?,slant?,weight?)` fits capitals and digits into a box. See [the alphabet](../src/gfx/monsters/sign.ts) for punctuation.
- `line(ink,width,...points)` has round ends. Width is a percentage of the sign's height.
- `fill(ink,...points)`, `box(ink,x,y,w,h)` and `disc(ink,x,y,rx,ry?)` fill a polygon, rectangle and ellipse.

### Moving parts

A hinge pin is in the same coordinates as the drawing. Give each pin its own key, in the same order at all three distances. Don't put a hinge inside another. The frame and the body share 40 materials, including glass and lamps. Plan on about fifteen extra colours beyond the fittings.

| Setting | Units and meaning |
| --- | --- |
| `axis` | Direction of the pin. Default [1,0,0]. |
| `force` | Three angles in radians per g, for a push right, up or back. |
| `throttle`, `wind`, `flutter` | Radians with the pedal down, radians at 25 m/s, flutter amplitude. |
| `hz`, `damping`, `limit` | Cycles a second (up to 9), damping ratio (above 0 through 1), stop angle to either side. |
| `hang`, `lose` | Impact speed in m/s at which a clip breaks or the part comes away. Omit either to keep it on. |

### A second panel, a trailer and the gull

`k.words(face, at, [width,height], words, back?, ink?)` fits a line of text on a panel. Use it to try out a name, then fit the drawing with `k.name`. `k.plate(face, at, words, width?, back?, ink?)` has a border and takes up to seven letters or digits, spaces extra. Keep joke plates off the truck. Use `k.number` for the start number.

```ts
import { gull } from '../gull.ts';

// The gull has pinched a sandwich.
gull(k, [.74, k.belt + .048, k.tail - .64], beak => {
  k.box('#edca82', beak, [.082, .033, .055]);
});
```

The optional fourth argument takes `{scale, parent}` for a smaller gull or a moving perch. A scale of 1 fits the full-size bird. The perch is at its feet. Allow .27 m above them, .23 ahead and .21 behind. The gull has three pins, named `gull`, `gull-1` and `gull1`. Leave room for its wings and the thing in its beak. It hops when the horn goes. Call it once, outside the other moving parts.

`k.cable(key, points, radius?, material?, end?)` hangs a swinging lead from the first point. Draw the plug at the last one with `end(tip)`. The default is .021 m black rubber. Give it three bends, keep it clear of the wheels and let its end trail a little above the ground. The free end follows the rear wheels.

### The trick and the second joke

```ts
k.spring('lid', [0, k.belt, k.tail - .53], {
  low: 0, limit: .72, horn: .83, delay: .1, duration: .36, hz: 5, damping: .26,
  lose: 14, toss: [1.2, 2, 1],
  stop: [[0, .12, 560, 110, .5, 'clack']],
}, () => k.box('primary', [0, k.belt, k.tail - .79], [1.45, .046, .56], .015));
k.reveal('lid', () => k.box('accent', [0, k.floor + .23, k.tail - .8], [.32, .16, .35], .023));
```

- `rear` pulls by this many radians with full left on the rear wheels, the opposite on full right. Positive Y rotation turns the nose left. `horn` pulls by this many radians at the middle of the trick. `hop` moves the pin by [x,y,z] at the same instant. `delay` and `duration` override when the pull starts and how long it takes, in seconds. Default lengths are .61, 1.02 and 1.74 for Stilts, Pogo and Sixpence.
- `m.knock` is seconds since the last impact and `Infinity` before the first. `m.knockSpeed` is the jolt that reached the body in m/s. A post that gives way passes on less of the blow than a wall. When several things hit at once the hardest one counts. Both values follow the replay, even on rewind.
- `m.bend` is seconds since the last clean corner began, `Infinity` before the first or just after seeking on the film. `m.bendSpeed` is the speed at entry in m/s. The sound uses the same trigger.
- `m.toots` counts the tricks that went off, starting at 1 during the first trick. For a sleeping gull give `{ sleep: true }` as the fourth argument to `gull`.
- `motor` turns a pin continuously in radians per second, including in the garage. It adds to the angle after the stops, like `spin`. `m.side` is lateral velocity, positive to the right of the truck in m/s.
- `frontHub: -1` rides up and down with the front left wheel. Use `1` for the right. Draw the pin and everything hanging from it at full bump. Set it on the outermost hinge only. The pin follows the travel of the hub. It does not steer or turn with the wheel.
- `m.frontLeft` and `m.frontRight` give the travel of each front hub from rest, in metres. Positive is up.
- `m.pitch` is in radians, positive nose up. `m.landings` counts land events at 3 m/s or more, including on film. `m.pass` is −1 while a faster car is alongside on the left, +1 on the right, 0 at other times. It needs a race with other cars in the picture.
- Set `idle: true` on a hinge to let it move on display in the garage too. The hinge follows its target directly while parked.
- `move: m => …` returns extra radians for the spring. Read `m.horn` for progress from 0 to 1, 0 at rest. `m.front` and `m.rear` follow their own wheels, from +1 at left lock to −1 at right lock. `m.rpm` is the engine speed. `m.spin` is the wheel angle, `m.speed` is in m/s, `m.time` and `m.air` in seconds. `m.throttle` and `m.brake` run from 0 to 1. Try `move: m => .24 * m.rear + .07 * Math.sin(8 * m.time)`. Keep this function short and free of side effects. `spin: -.5` adds half the road wheel rotation after the spring, useful for a pulley. It has no end stops.
- `low` changes just the lower stop. Use zero for a lid. `stop` is a short sound on reaching a stop with some speed. `off` plays on release. `parent: 'lid'` attaches a second hinge to the first. Declare the child after the parent, outside its callback, in the same coordinates as the rest of the drawing.
- `lose: 8, hit: 3` breaks the fastener on the third knock of at least 8 m/s. Leave `hit` out for the first. For several parts to come off in order give each its own hinge and use the same speed with increasing `hit`. `k.reveal(key, draw)` draws what's under a lost part, only after it's gone. Use the original hinge key. A second knock on the same post counts only after .16 s.
- `drift: [1, 1.2, 2]` lets a leaf or feather blow clear while the truck is moving. The numbers give its initial speed across, up and back. It returns after 1.42 seconds. Stagger a few with different keys.
- Give `toss: [x,y,z]` in m/s to see the part fall away. This velocity is added to that of the truck. `float: true` for a light sheet. `roll: .3` for a ball with that radius. Give an upright bottle a pin at its centre, its rolling radius and `lay: Math.PI / 2` to turn it onto its side by the first bounce. Positive puts the top on the left as it rolls away. Without a toss the part simply goes. The next start puts everything back.
- Set `outside: true` on a hinge to hide it from the driver. For a high bonnet, `seatOffset: [0, -.2, 0]` lowers it and the parts riding on it by .2 m in the driving view. Check the result with `--views seat`. Keep the roof, and give every edge something to fasten to.
- Keep the keys, settings and pin positions identical at the three distances. Count one moving part for a reveal, too. Aim at a handful. There is space for up to 72 pieces, including the things you can only see after a crash, for a truck that sheds its load one item at a time. Keep the frame and shell within 128 together.

### Fields in the drawing file

- `line` is one short sentence for the garage. `say` is a line kept for later. Nobody speaks it.
- `paint: ['#692145', '#ffed93', '#d99925']` sets this body's three colours before the player changes them. Omit it to use the frame's.
- On Stilts `jet: true` replaces the hop. Hold the horn for thrust, up to four seconds. After it cuts out, let it cool and press afresh. Give the initial bark as `horn`. The vehicle sends `m.burn` (how far open) and `m.heat` (how hot), both 0 to 1, to the picture. A spring with `exhaust: m => m.burn` is hidden when cold. Return 0 to hide or up to 1 to show and move by that fraction of `hop`. Only these parts may trail another 4.5 metres behind the jet.
- Call `jet(k)` from [jet.ts](../src/gfx/monsters/jet.ts) for the engine and `afterburner(k)` for the glow and diamonds. Leave room for the pallet to turn on the front mounting. In the game the fire follows the `turbine` hinge out through the nozzle, including after a strap snaps. The range camera shows the solid parts. Check the soft flame from the chase camera in the game.
- `rim: 'accent'` paints the centres and rims of all the wheels together. Use any of the three paint colours, or leave the wheels as they came with the frame.
- `engine: 'hum'` substitutes a quiet motor and four batteries for the V8 and its pipes. Otherwise leave the field out.
- `bend(speed)` and `landing(speed)` can pick a sound on a clean turn or a hard landing. Return a list of steps made in advance, or undefined. Speed is m/s along the road for a bend and down on to it for a landing. The picture can pass on four different sounds at once.
- `horn`, `stop` and `off` take a list of steps. Each step is `[start, length, fromHz, toHz, amount, voice]`. Start and length are seconds, relative to the button or the knock. Start several at once for several pipes. Use 0 to 1 for amount, 12 to 9000 Hz, at most 48 steps in four seconds. Voices are `horn`, `sine`, `whine`, `noise`, `clack`, `ring` and `thump`. For a sound of your own see [the synthesiser](../src/audio/monster.ts). These two steps give a sleepy hoot with a rattle at the end.
- If the horn gets loud, the game turns it down to match the trumpets on the pickup. It keeps the balance between the notes.

```ts
horn: [[0, .47, 146, 102, .6, 'horn'], [.38, .14, 740, 165, .28, 'clack']],
```

### Check the drawing

```sh
bun art/range/look.ts pogo --body tophat --pose hang --views three,side,back --out shots/hat-hit.jpg
bun art/range/look.ts pogo --body tophat --lod 2 --primary '#eed214' --number 28 --views front,side,seat --out shots/hat-far.jpg
```

`--pose` takes `rest`, `lock`, `crab`, `bump`, `droop`, `drive`, `horn`, `hang` (11 m/s knock), `lost` (24 m/s), `lemon` or `cherry`. Use `--bare` for the frame, `--body-only` for the shell. For a very particular view use `--views 37:14:9:31` (angle, elevation, distance, field of view). Angles on this switch are degrees. The range is a quick shape check. Inspect the actual paint, lamps, mud and shadows in the game.

For a jet, `--pose horn` lights the flame. To compare cold, firing and cooling, leave out the pose and try `--time .45 --shed '1,0,0,0;.25,3,1,.75;.06,4.24,0,.94' --views 90:6:18:40`. The last two numbers in each row give the flame and heat.

Keep the source below 30,000 bytes compressed with Brotli. These limits are for the body alone, including fittings and every piece that can break off.

| Distance | Corners | Triangles |
| --- | ---: | ---: |
| Near | 39,000 | 29,000 |
| Middle | 18,300 | 12,200 |
| Far | 6,500 | 3,900 |

The following drawings have room for 45,000 / 16,000 / 4,500 triangles, with the same corner limits. Brushweiler (`paws`) has 14,000 bytes, Hissy Fit (`numbernine`) and Count Crocula (`crocula`) have 20,000 each and Matador (`matador`) has 16,000. Helping Hand (`helpinghand`) has 30,000 including its [mesh](../src/gfx/monsters/hand.ts) and [skin](../src/gfx/monsters/skin.ts).

[Helping Hand](../src/gfx/monsters/bodies/helpinghand.ts) starts with the right hand of a [spectator](../art/props/SOURCES.md). With the same CC0 MakeHuman data under `cache/props/mpfb`, run `blender -b --factory-startup -P art/monsters/hand.py` from the project root to rebuild it. The [script](../art/monsters/hand.py) poses the fingers and writes the four-sided faces, hinge outlines and nail beds. The game subdivides the whole hand twice up close, once in the middle and leaves it as it is in the distance. It puts the folds and tendons in before separating the fingers.

![Helping Hand on a gravel road, standing on its fingertips over the four wheels](helping-hand.webp)

The two sides of the hand share a drawing in the top half of the skin texture. The letters stain the skin without altering the pores or the sheen. In the lower half the first coordinate follows the grain and the second chooses a tint from vein to knuckle to palm. The hand fits both materials on two 512 by 256 layers. Two drivers share the relief and keep their own ink.

The three drawings together may use 40 materials and eight repeating textures, including the frame. All bristle colours take one slot. Wool and fur share another.

Spend the triangles where the silhouette changes. Reduce counts through `k.pick`, lose screws and bars in the distance, keep distinctive parts at every distance. The checker reports the load time and the full truck count too. Look again at all three sizes on the road.

### Put it in the garage

Import the default export in [rack.ts](../src/gfx/monsters/rack.ts) and add it to `bodies`. Keep the pickup first. The garage takes the order from this list and the fit from `frames`. The saved paint and the entry sent to the other driver carry just the short `id`. A missing name or a name on the wrong frame shows the pickup. Loading the model builds the frame and the selected body at all three distances, with one sheet for the signwriting.

Run `bun test ./test/gfx/monster-bodies.test.ts` to check all the bodies. [The garage test](../test/ui/shed.test.ts) changes the paint and the body, and [the test of a race together](../test/game/two-cars.test.ts) starts two trucks with the same frame and different bodies. There is no car file to export.
