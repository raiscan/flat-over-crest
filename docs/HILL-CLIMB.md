# Hill climb

Pick **Race → Hill climb**. No bike? There's a Conker on loan. You have thirty metres of flat ground to gather speed and as long as you like to aim.

| | Bronze | Silver | Gold | From the gate |
|---|---:|---:|---:|---|
| Mount Sandwich | 16 m | 46 m | 76 m | Take the long shoulder on the left with the Conker. Aim a little right of centre for the quick way up. |
| Ben Slippy | 18 m | 44 m | 72 m | Find the striped flags on the left, then the right, then the left again. |
| The Cheese Grater | 14 m | 47 m | 79 m | The ledge winds under the wall and out over the drop. It narrows from eight metres to less than two. |
| Hard Cheese | 12 m | 38 m | 64 m | The village is behind you. The cheese is at the top. It won't stay there. |

Left and right choose a hill. The shoulders of the controller, or **Q** and **E**, change the bike. Solo bikes from the shed can have a go for fun. They get no medals or saved marks. Your car stays in the hall.

**Up and down** change the help for this visit to the hills. The help on the road stays as you left it. With full help, hold the right trigger or **↑** and steer. The rider helps you balance and takes the edge off the kick at a lip. Without help that bit is yours. Lift too late and you'll be sitting in the sand watching your bike come down. Lift too early and it may never get up there.

On **Mount Sandwich**, follow a dark ridge through the blue flags. Start turning left before the first pair. The pale bowls catch a spinning wheel. Ease off just before the yellow boards and get back on the gas as the front wheel comes over the lip. Turn right for the last pair of blue flags. A quick bike needs to start each turn sooner.

On **Ben Slippy**, aim between the left rut and the middle one. Start coming right as the mud gets dark. Ease off at the yellow boards. Line up the front wheel between the next pair of striped flags and turn back across the ruts for the last gap.

On **The Cheese Grater**, keep close to the wall through the first pair of blue flags. Ease the throttle at the step between the yellow boards. Come right, give the bike a little room on the loose stones and turn left for the last pair.

On **Second Wind**, squeeze the left trigger, then the right, in a steady rhythm. On the keyboard try **S**, then **↑**. Each push fills the pink bag. Save the wind for the steep bit. Give the horn a short squeeze (**B** on the keyboard), then keep pedalling to fill up again. One long blast can flip you over. With full help, hold Go to pedal.

The rider throws both hands up on the summit. Miss it and you may have time to get up and bow while the bike is still coming down.

**Again** is the first button. Press **A** or **Enter** as soon as a ride ends. **View** or **R** takes you straight back to the gate even halfway up. Watch a replay or go back to **Hills** if you fancy a change.

## What counts

Ride past the flags. The boards show metres if you use km/h, feet if you use mph. The height is the highest point the back tyre reaches, measured straight up from the start. The clock starts when you set off. Only a rider over the lip gets a time and gold. Then try to beat the time for that bike. If a hill changes shape you keep the best medal you ever won on it. The flag, clock and ghost start afresh. There's no prize for being quick halfway up.

The best of three is picked out. The fourth go begins the next three. Your best on the hill gets a flag and a ghost. Once over the top, the quickest time wins. The first three hills keep their flags in `foc.v1.climb`. Hard Cheese keeps its own in `foc.v1.climb.cheese`. No hill costs a coin or counts towards a cup. If there's no room to save the film, there's still room for a flag on the hill for this visit.

## Hard Cheese

Look up. When the hats on the skyline dip, watch the grass just below them. The wheel leaves a track and you can hear which side it's coming from. The red ones skip, the blue ones change their minds and the white ones leave you with half your speed and a cloud of flies. When four people get behind one, leave plenty of room. With rumble on you can feel it coming.

There are five ways up. From the left, try the little wall with turf over it, the deep gully, the quick way up the middle, the steep rib or the hollow on the right. Cheese likes the gullies too. Pick your line before you give it the gas. If the way is blocked, shut the throttle and hold the brake to wait with a foot down. With steering help the rider will give the bars a nudge when a wheel is coming. Every first try has the same row, every second try another and every third try a third.

Your ghost shows how far and how fast you went, whichever row you face. It can ride straight through a cheese.

Get over the top once, on any bike, and **Race them down** opens for good. Pick it on **Hills**, or straight after the third try if one of the three got over. Aim before you go. The flag drops for the whole lot at once. There are seven of them and one of you. Try a little right on the bars. There's more grip beside the wet strip than on it. A long squeeze on the brakes can lock the wheels.

The chalk on the green is the finish. You can cross it on your bottom. Bronze for getting down, silver for beating four cheeses and gold for beating them all. The fastest time gets the ghost. Your best place and best time can come from different rides and neither moves your flag on the hill. The way down has its own book in `foc.v1.cheese`. A bike from the shed can open the race and take part for fun.

## How to try the hills

```sh
bun tools/climb.ts --check --lines 25 --map hill-maps
bun tools/climb.ts --bike conker --hill grass
bun tools/climb.ts --shed --hill sand
bun tools/climb.ts --shed --bike secondwind --lines 25 --check
bun tools/cheese.ts --shed --check
```

On Mount Sandwich, Ben Slippy and The Cheese Grater the tool takes 25 aims with the bars still after the start, on every help setting, flat out, at nine tenths and easing as the front rises. Then it gives every bike 80 late rides on full help, 40 on a familiar line on each of Off, Light and Medium, and 40 precise rides on Medium. Nobody looks at earlier scores to pick the next line. The clock to beat allows a little over the middle time of the precise rides. White rings mark the first evening.

By default the first tool tries Mount Sandwich, Ben Slippy and The Cheese Grater. Each dot in the SVG is where the back tyre set its mark. The JSON alongside it has the bike, line, riding style, speed at the foot in m/s, result, time and position for each ride. On Hard Cheese T means over the top, B over backwards, S stuck, R a rock and X outside the course. Add `--hill cheese` to try the first row without dodging. C means knocked off by cheese. The white rings are ten rides with full help, late steering and the throttle held open. The other riders have the help off. They try flat out, nine tenths, backing off as the front rises, changing up early and a slow start.

`--check` asks that each garage bike tried can beat its time. In ten goes with full help the Conker should get at least bronze nine times and gold once or twice. Try the usual 25 lines before failing a time on the strength of a narrow search.

With Second Wind the five runs on each line try legs alone, an early blast, a single full blast, short toots and a full blast each time the bag fills. The checks look for bronze on legs alone, silver with one good blast and a line over the top with short toots. The clumsy rider holds Go for ten tries with full help.

On Hard Cheese the [second tool](../tools/cheese.ts) tries every line against every row, first looking up and then holding the line. The rider sees only what clears the ground in chase view and reacts a third of a second later. `+` means over the top, `c` hit by cheese, `s` stuck, `b` over backwards and `o` outside the tape. On Second Wind the rider pedals every 0.6 seconds and blows the horn when the bag fills. On the way down the first column gives the place with full help and Go held down. The next eleven give the places without help, from left to right as you face down the hill. An exclamation mark means a tumble. The tool checks that each bike can get up against all three rows, beat the whole field coming down upright and finish upright in the first four with full help.

## Under the wheels

- [The hills](../src/shared/climb.ts) stand apart from the list of roads. [The land](../src/stage/climb.ts) is sampled every quarter metre on the face. The masks used to paint a rut or a hollow tell the tyre what's under it.
- [The ride](../src/sim/climb.ts) runs at 120 steps a second. The slope comes from the ground under the two ends of the bike. The rider's weight, the pull of the tyre and the length of the wheelbase decide when the front comes up. The engine and gears are the bike's own, with a shorter final drive. A different source of drive can supply the pull at the ground.
- [The results](../src/game/climb.ts) use one mark per hill. [The game](../src/game/index.ts) keeps the stage, the machine and the space for the film between tries. It closes the ghost at the mark and keeps filming as the bike comes down.
- [Tyre marks](../src/gfx/fx/tracks.ts) stay between tries and slowly fade. The ruts on Ben Slippy pull at the wheels. Fresh tracks leave the grip alone so that a rider chasing a ghost gets the same ground.
- On [the meadow](../src/stage/cheese.ts) the [wheels](../src/sim/cheese.ts) use the same ground as the rider. Twelve slots are enough. A replay rolls the wheels again from the row, the help, the step when the last pair at the top stands down and the step of each touch. [Coming down](../src/sim/downhill.ts), every bike gets the same shove as an ordinary wheel. The clock starts at the flag and measures the crossing of the middle of each wheel and the middle of the bike between steps.
