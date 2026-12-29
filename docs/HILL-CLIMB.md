# Hill climb

Pick **Race → Hill climb**. The four short hills are for bikes. [The Nosebleed](#the-nosebleed) is a race up a mountain road for the whole garage.

## The four hills

No bike? There's a Conker on loan. You have thirty metres of flat ground to gather speed and as long as you like to aim.

| | Bronze | Silver | Gold | From the gate |
|---|---:|---:|---:|---|
| Mount Sandwich | 16 m | 46 m | 76 m | Dark sand carries you. Pale sand takes the speed out of you. The long shoulder on the left is kindest. |
| Ben Slippy | 18 m | 44 m | 72 m | Follow a rut. It takes hold of both wheels. The gaps between the boulders are just wide enough. |
| The Cheese Grater | 14 m | 47 m | 79 m | One ledge. It's eight metres wide at the foot and less than three at the head. Keep something in hand for the steps. |
| Hard Cheese | 12 m | 38 m | 64 m | The village is behind you. The cheese is at the top. It won't stay there. |

Left and right choose a hill. The shoulders of the controller, or **Q** and **E**, change the bike. Solo bikes from the shed can have a go for fun. They get no medals or saved marks. Your car stays in the hall.

**Up and down** change the help for this visit to the hills. The help on the road stays as you left it. With full help pick a line at the gate and hold the right trigger. On the keyboard hold **↑**. The rider will help you keep to your line and ease off as the front wheel comes up. Without help that bit is yours. Lift too late and you'll be sitting in the sand watching your bike come down. Lift too early and it may never get up there.

On **Second Wind**, squeeze the left trigger, then the right, in a steady rhythm. On the keyboard try **S**, then **↑**. Each push fills the pink bag. Save the wind for the steep bit. Give the horn a short squeeze (**B** on the keyboard), then keep pedalling to fill up again. One long blast can flip you over. With full help, hold Go to pedal.

The rider throws both hands up on the summit. Miss it and you may have time to get up and bow while the bike is still coming down.

**Again** is the first button. Press **A** or **Enter** as soon as a ride ends. **View** or **R** takes you straight back to the gate even halfway up. Watch a replay or go back to **Hills** if you fancy a change.

### What counts

Ride past the flags. The boards show metres if you use km/h, feet if you use mph. The height is the highest point the back tyre reaches, measured straight up from the start. The clock starts when you set off. Only a rider over the lip gets a time and gold. Then try to beat the time for that bike. There's no prize for being quick halfway up.

The best of three is picked out. The fourth go begins the next three. Your best on the hill gets a flag and a ghost. Once over the top, the quickest time wins. The first three hills keep their flags in `foc.v1.climb`. Hard Cheese keeps its own in `foc.v1.climb.cheese`. No hill costs a coin or counts towards a cup. If there's no room to save the film, there's still room for a flag on the hill for this visit.

## Hard Cheese

Look up. When the hats on the skyline dip, watch the grass just below them. The wheel leaves a track and you can hear which side it's coming from. The red ones skip, the blue ones change their minds and the white ones leave you with half your speed and a cloud of flies. When four people get behind one, leave plenty of room. With rumble on you can feel it coming.

There are five ways up. From the left, try the little wall with turf over it, the deep gully, the quick way up the middle, the steep rib or the hollow on the right. Cheese likes the gullies too. Pick your line before you give it the gas. If the way is blocked, shut the throttle and hold the brake to wait with a foot down. With steering help the rider will give the bars a nudge when a wheel is coming. Every first try has the same row, every second try another and every third try a third.

Your ghost shows how far and how fast you went, whichever row you face. It can ride straight through a cheese.

Get over the top once, on any bike, and **Race them down** opens for good. Pick it on **Hills**, or straight after the third try if one of the three got over. Aim before you go. The flag drops for the whole lot at once. There are seven of them and one of you. Try a little right on the bars. There's more grip beside the wet strip than on it. A long squeeze on the brakes can lock the wheels.

The chalk on the green is the finish. You can cross it on your bottom. Bronze for getting down, silver for beating four cheeses and gold for beating them all. The fastest time gets the ghost. Your best place and best time can come from different rides and neither moves your flag on the hill. The way down has its own book in `foc.v1.cheese`. A bike from the shed can open the race and take part for fun.

## The Nosebleed

Choose the road on the right. Bring a car, a motorbike, a quad or a truck. On **Ready?** you can change machine, set it up and choose the help. Wait for the light. The first bend is by the lake and the flag is by the telescope, 6,727 metres away and 706 metres up.

On the cobbles, turn left at the church square. Take the hump of the bridge straight. The long right among the vines tightens. Once through the trees, listen for the bend in the tunnel. There's water on the left of the dam and a long way down on the right. Brake before you reach the rock at the far end.

The gravel starts at High Pasture. Follow the poles through the cloud. When the sun comes out, count the five hairpins across the hollow. The third is cobbled. The fourth has a bank to lean on. After the fifth comes Knife Edge. Take the crests straight. Slow down on the snow before you see blue ice. One more hairpin and the last pitch is one in five.

You get one set of tyres. The team fits gravel. Try stiff springs and short gears. On the last pitch an engine without a turbo is down seven per cent on power. A turbo loses a little over two per cent. An electric motor pulls just as hard at the top.

Race the seven other drivers in your class and your own best ghost. Each machine that races for medals has its own times, as in Dust Run. The five quads race in the bike class. The three monster trucks in the shed run for fun, whichever body you choose. Times live in `foc.v1.ascent`. Real cars keep a separate record. The race only goes uphill. **Again** takes you straight back to the lights. Times here earn no coins and count towards no cup or career.

## How to try the hills

```sh
bun tools/climb.ts --check --lines 25 --map hill-maps
bun tools/climb.ts --bike conker --hill grass
bun tools/climb.ts --shed --hill sand
bun tools/climb.ts --shed --bike secondwind --lines 25 --check
bun tools/cheese.ts --shed --check
```

By default the first tool tries Mount Sandwich, Ben Slippy and The Cheese Grater. Each dot in the SVG is where the back tyre set its mark. The JSON alongside it has the bike, line, riding style, speed at the foot in m/s, result, time and position for each ride. T means over the top, B over backwards, S stuck, R a rock and X outside the course. Add `--hill cheese` to try the first row without dodging. C means knocked off by cheese. The white rings are ten rides with full help, late steering and the throttle held open. The other riders have the help off. They try flat out, nine tenths, backing off as the front rises, changing up early and a slow start.

`--check` asks that each garage bike tried can beat its time. In ten goes with full help the Conker should get at least bronze nine times and gold once or twice. Try the usual 25 lines before failing a time on the strength of a narrow search.

With Second Wind the five runs on each line try legs alone, an early blast, a single full blast, short toots and a full blast each time the bag fills. The checks look for bronze on legs alone, silver with one good blast and a line over the top with short toots. The clumsy rider holds Go for ten tries with full help.

On Hard Cheese the [second tool](../tools/cheese.ts) tries every line against every row, first looking up and then holding the line. The rider sees only what clears the ground in chase view and reacts a third of a second later. `+` means over the top, `c` hit by cheese, `s` stuck, `b` over backwards and `o` outside the tape. On Second Wind the rider pedals every 0.6 seconds and blows the horn when the bag fills. On the way down the first column gives the place with full help and Go held down. The next eleven give the places without help, from left to right as you face down the hill. An exclamation mark means a tumble. The tool checks that each bike can get up against all three rows, beat the whole field coming down upright and finish upright in the first four with full help.

### The mountain road

```sh
bun tools/clumsy.ts --one nose-1 --levels full --child --edge --cars vesper,conker,daft --tries 3
bun tools/nose.ts --only vesper,conker,daft
bun tools/nose.ts --check --jobs 2
```

The first sends a beginner up the mountain. Add `--held` to hold left, neither key, then right all the way. The second prints medal times for three machines. The third checks every [clock](../src/shared/nose-times.ts). Leave out `--check` to write the times after changing the road or the machines.

[The road](../src/stage/place/nose.ts) shares [ten names](../src/shared/ascent.ts) with the display. The co-driver joins pieces of the existing recordings. The moving cloud begins 301 metres up. On the way out you can look down through a gap and see the dam.

## Under the wheels

- [The hills](../src/shared/climb.ts) stand apart from the list of roads. [The land](../src/stage/climb.ts) is sampled every quarter metre on the face. The masks used to paint a rut or a hollow tell the tyre what's under it.
- [The ride](../src/sim/climb.ts) runs at 120 steps a second. The slope comes from the ground under the two ends of the bike. The rider's weight, the pull of the tyre and the length of the wheelbase decide when the front comes up. The engine and gears are the bike's own, with a shorter final drive. A different source of drive can supply the pull at the ground.
- [The results](../src/game/climb.ts) use one mark per hill. [The game](../src/game/index.ts) keeps the stage, the machine and the space for the film between tries. It closes the ghost at the mark and keeps filming as the bike comes down.
- [Tyre marks](../src/gfx/fx/tracks.ts) stay between tries and slowly fade. The ruts on Ben Slippy pull at the wheels. Fresh tracks leave the grip alone so that a rider chasing a ghost gets the same ground.
- On [the meadow](../src/stage/cheese.ts) the [wheels](../src/sim/cheese.ts) use the same ground as the rider. Twelve slots are enough. A replay rolls the wheels again from the row, the help, the step when the last pair at the top stands down and the step of each touch. [Coming down](../src/sim/downhill.ts), every bike gets the same shove as an ordinary wheel. The clock starts at the flag and measures the crossing of the middle of each wheel and the middle of the bike between steps.
