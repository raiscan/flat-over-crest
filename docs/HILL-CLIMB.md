# Hill climb

Pick **Race → Hill climb**. No bike? There's a Conker on loan. You have thirty metres of flat ground to gather speed and as long as you like to aim.

| | Bronze | Silver | Gold | From the gate |
|---|---:|---:|---:|---|
| Mount Sandwich | 16 m | 46 m | 76 m | Dark sand carries you. Pale sand takes the speed out of you. The long shoulder on the left is kindest. |
| Ben Slippy | 18 m | 44 m | 72 m | Follow a rut. It takes hold of both wheels. The gaps between the boulders are just wide enough. |
| The Cheese Grater | 14 m | 47 m | 79 m | One ledge. It's eight metres wide at the foot and less than three at the head. Keep something in hand for the steps. |

Left and right choose a hill. The shoulders of the controller, or **Q** and **E**, change the bike. Solo bikes from the shed can have a go for fun. They get no medals or saved marks. Your car stays in the hall.

**Up and down** change the help for this visit to the hills. The help on the road stays as you left it. With full help pick a line at the gate and hold the right trigger. On the keyboard hold **↑**. The rider will help you keep to your line and ease off as the front wheel comes up. Without help that bit is yours. Lift too late and you'll be sitting in the sand watching your bike come down. Lift too early and it may never get up there.

On **Second Wind**, squeeze the left trigger, then the right, in a steady rhythm. On the keyboard try **S**, then **↑**. Each push fills the pink bag. Save the wind for the steep bit. Give the horn a short squeeze (**B** on the keyboard), then keep pedalling to fill up again. One long blast can flip you over. With full help, hold Go to pedal.

The rider throws both hands up on the summit. Miss it and you may have time to get up and bow while the bike is still coming down.

**Again** is the first button. Press **A** or **Enter** as soon as a ride ends. **View** or **R** takes you straight back to the gate even halfway up. Watch a replay or go back to **Hills** if you fancy a change.

## What counts

Ride past the flags. The boards show metres if you use km/h, feet if you use mph. The height is the highest point the back tyre reaches, measured straight up from the start. The clock starts when you set off. Only a rider over the lip gets a time and gold. Then try to beat the time for that bike. There's no prize for being quick halfway up.

The best of three is picked out. The fourth go begins the next three. Your best on the hill gets a flag and a ghost. Once over the top, the quickest time wins. Each hill has its own entry in `foc.v1.climb`. No hill costs a coin or counts towards a cup. If there's no room to save the film, there's still room for a flag on the hill for this visit.

## How to try the hills

```sh
bun tools/climb.ts --check --lines 25 --map hill-maps
bun tools/climb.ts --bike conker --hill grass
bun tools/climb.ts --shed --hill sand
bun tools/climb.ts --shed --bike secondwind --lines 25 --check
```

Each dot in the SVG is where the back tyre set its mark. The JSON alongside it has the bike, line, riding style, speed at the foot in m/s, result, time and position for each ride. T means over the top, B over backwards, S stuck, R a rock and X outside the course. The white rings are ten rides with full help, late steering and the throttle held open. The other riders have the help off. They try flat out, nine tenths, backing off as the front rises, changing up early and a slow start.

`--check` asks that each garage bike tried can beat its time. In ten goes with full help the Conker should get at least bronze nine times and gold once or twice. Try the usual 25 lines before failing a time on the strength of a narrow search.

With Second Wind the five runs on each line try legs alone, an early blast, a single full blast, short toots and a full blast each time the bag fills. The checks look for bronze on legs alone, silver with one good blast and a line over the top with short toots. The clumsy rider holds Go for ten tries with full help.

## Under the wheels

- [The hills](../src/shared/climb.ts) stand apart from the list of roads. [The land](../src/stage/climb.ts) is sampled every quarter metre on the face. The masks used to paint a rut or a hollow tell the tyre what's under it.
- [The ride](../src/sim/climb.ts) runs at 120 steps a second. The slope comes from the ground under the two ends of the bike. The rider's weight, the pull of the tyre and the length of the wheelbase decide when the front comes up. The engine and gears are the bike's own, with a shorter final drive. A different source of drive can supply the pull at the ground.
- [The results](../src/game/climb.ts) use one mark per hill. [The game](../src/game/index.ts) keeps the stage, the machine and the space for the film between tries. It closes the ghost at the mark and keeps filming as the bike comes down.
- [Tyre marks](../src/gfx/fx/tracks.ts) stay between tries and slowly fade. The ruts on Ben Slippy pull at the wheels. Fresh tracks leave the grip alone so that a rider chasing a ghost gets the same ground.
