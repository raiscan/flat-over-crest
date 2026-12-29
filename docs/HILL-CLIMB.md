# Hill climb

Pick **Race → Hill climb**. The three short hills are for bikes. [The Nosebleed](#the-nosebleed) is a race up a mountain road for the whole garage.

## The three hills

No bike? There's a Conker on loan. You have thirty metres of flat ground to gather speed and as long as you like to aim.

| | Bronze | Silver | Gold | From the gate |
|---|---:|---:|---:|---|
| Mount Sandwich | 16 m | 46 m | 76 m | Dark sand carries you. Pale sand takes the speed out of you. The long shoulder on the left is kindest. |
| Ben Slippy | 18 m | 44 m | 72 m | Follow a rut. It takes hold of both wheels. The gaps between the boulders are just wide enough. |
| The Cheese Grater | 14 m | 47 m | 79 m | One ledge. It's eight metres wide at the foot and less than three at the head. Keep something in hand for the steps. |

Left and right choose a hill. The shoulders of the controller, or **Q** and **E**, change the bike. Solo bikes from the shed can have a go for fun. They get no medals or saved marks. Your car stays in the hall.

**Up and down** change the help for this visit to the hills. The help on the road stays as you left it. With full help pick a line at the gate and hold the right trigger. On the keyboard hold **↑**. The rider will help you keep to your line and ease off as the front wheel comes up. Without help that bit is yours. Lift too late and you'll be sitting in the sand watching your bike come down. Lift too early and it may never get up there.

The rider throws both hands up on the summit. Miss it and you may have time to get up and bow while the bike is still coming down.

**Again** is the first button. Press **A** or **Enter** as soon as a ride ends. **View** or **R** takes you straight back to the gate even halfway up. Watch a replay or go back to **Hills** if you fancy a change.

### What counts

Ride past the flags. The boards show metres if you use km/h, feet if you use mph. The height is the highest point the back tyre reaches, measured straight up from the start. The clock starts when you set off. Only a rider over the lip gets a time and gold. Then try to beat the time for that bike. There's no prize for being quick halfway up.

The best of three is picked out. The fourth go begins the next three. Your best on the hill gets a flag and a ghost. Once over the top, the quickest time wins. Each hill has its own entry in `foc.v1.climb`. No hill costs a coin or counts towards a cup. If there's no room to save the film, there's still room for a flag on the hill for this visit.

## The Nosebleed

Choose the road on the right. Bring a car, a motorbike or a truck. Wait for the light. The first bend is by the lake and the flag is by the telescope, 6,727 metres away and 706 metres up.

On the cobbles, turn left at the church square. Take the hump of the bridge straight. The long right among the vines tightens. Once through the trees, listen for the bend in the tunnel. There's water on the left of the dam and a long way down on the right. Brake before you reach the rock at the far end.

The gravel starts at High Pasture. Follow the poles through the cloud. When the sun comes out, count the five hairpins across the hollow. The third is cobbled. The fourth has a bank to lean on. After the fifth comes Knife Edge. Take the crests straight. Slow down on the snow before you see blue ice. One more hairpin and the last pitch is one in five.

You get one set of tyres. The team fits gravel. Try stiff springs and short gears. On the last pitch an engine without a turbo is down seven per cent on power. A turbo loses a little over two per cent. An electric motor pulls just as hard at the top.

Race the seven other drivers in your class and your own best ghost. Each machine that races for medals has its own times, as in Dust Run. Times live in `foc.v1.ascent`. Real cars keep a separate record. The shed still has a few just for fun. **Again** takes you straight back to the lights. Times here earn no coins and count towards no cup or career.

## How to try the hills

```sh
bun tools/climb.ts --check --lines 25 --map hill-maps
bun tools/climb.ts --bike conker --hill grass
bun tools/climb.ts --shed --hill sand
```

Each dot in the SVG is where the back tyre set its mark. The JSON alongside it has the bike, line, riding style, speed at the foot in m/s, result, time and position for each ride. T means over the top, B over backwards, S stuck, R a rock and X outside the course. The white rings are ten rides with full help, late steering and the throttle held open. The other riders have the help off. They try flat out, nine tenths, backing off as the front rises, changing up early and a slow start.

`--check` asks that each garage bike tried can beat its time. In ten goes with full help the Conker should get at least bronze nine times and gold once or twice. Try the usual 25 lines before failing a time on the strength of a narrow search.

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
