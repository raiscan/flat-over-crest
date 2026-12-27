# The driver's instruments

In **Options → Driving**, try **Instruments**. The example pulls through one gear. With
reduced motion it holds still. **Satnav** has a switch of its own, so an old van can have
directions and keep both its black clocks. Both choices start at **As in the car**.
**Speed in** sets the units for every face, the map, the trip and the car's papers.

## Which clocks belong to a car

`src/ui/hud/scales.ts` takes the first year in `LINES` for the design. The three fan cars
have their years there in `special`. A new Privateer car needs only its usual entry in
`src/shared/privateer/cars.ts`. A missing date falls back to 1995.

| Face | As fitted |
| --- | --- |
| Chrome and cream | Before 1970 and the Ladybird |
| Twin clocks | 1970–79 |
| Square eighties | 1980–89 |
| Digital eighties | Dado and Dorata |
| Nineties sport | 1990–99 |
| Deep tubes | 2000–12 |
| Wide screen | From 2013 |
| Works car | Fan cars, Cricket and Moonster |
| On the farm | The Bull |
| Plain | By choice |

The named cars take precedence. The big speed and gear stay in the same place on a
given face, even when the third figure comes in. A hand takes a few hundredths of a
second to settle. The starting lights sit below the largest pace note. In the cockpit
the clocks shrink so the windscreen stays clear. The numbers on the car's own dashboard
are painted on the model. Its shader can bring the red band down for an earlier limit.
The HUD can change the whole scale.

`installCar` gives the HUD the engine and gearbox actually fitted. The last number is
the first whole thousand above the limit. In Privateer the red band starts at the fitted limit, including any extra revs from balancing.
In the other races it starts 600 rpm earlier.
The lamp comes on at the gearbox's change point if there is another gear to take.
The electric car shows mechanical kilowatts at the driven wheels. Torque times angular
speed gives zero at rest, even with the pedal down. Charging reads below zero. The
pedal reading, the sound and the handling are unchanged.

## Two sorts of distance

The strip at the top follows the car along the course. It shows the next timing point
or the finish. The strip carries the trip reading only when the instrument shows
the car's lifetime mileage. In rallycross each of the other four cars has its own row
so all are visible on the grid. The trip counts travel in either direction. Being put
back on the road adds nothing. A reset can make the next split further away.

In Privateer the car has a clock of its own. The reading on the road is the
distance in the log book at the start plus `strain.metres`. The same metres go into the
book at the finish or on retirement. There is one book per `Motor`, even for two cars
of the same model. Replays and photographs add nothing.

* `miles` still holds whole miles. `partMile` holds the metres left over, from zero to
  just short of 1,609.344. `readMotor` takes a missing remainder as zero. Old saves
  keep all their miles and the same storage key.
* Five whole drums go back to zero after 99,999.9. The papers keep the full figure.
  The last drum turns all the time. Its neighbour starts to move as the nine rolls out.
  The Trophée's little counter inside the car has its own number of places and is
  marked in kilometres.
* The Bull also keeps `running` in seconds, including time spent standing still after
  the start. An old log book has no record of the engine hours before this change.
* Used cars get the last two figures and part of a mile from the car and the week
  after the price is set. This leaves the draw for the next advertisement alone.

## What lights up

Boost shows the fraction of boost the engine has made. The simulation has no pressure
reading in bars. Two lamps tell you when the handbrake or headlamps are on. The
snowflake comes on when a tyre touches snow or ice. A brief release of brake pressure,
cut in drive or correction to a slide lights ABS, TC or ESC for just under a quarter
of a second. Merely choosing the help leaves those lights out.

In Privateer a hot engine or fading brakes bring up red warnings when the heat starts
to cost power or braking. The oil, engine and tyre lamps follow the workshop's fault
threshold. The tyre lamp means wear. There is no puncture, fuel level, ambient
thermometer or battery state of charge to report.

## Finding the way

The satnav goes by the year on the papers, or the middle of the production run when
there are no papers. From 2005 it is a box on the windscreen, from 2013 a wide screen.
**Always** puts the box in earlier cars. **Never** leaves the corner free.

On a stage the map turns with the car. The arrow and distance take the next bend from
the notes. Arrival is an estimate of the reading on the stage clock at the finish.
It starts with the silver pace and gives more weight to the driver's own pace as the
miles go by. An excursion into a field has to last over a second to upset the box.
It leaves at least 35 seconds between complaints. Only its own directions give way.
On a circuit the whole lap stays still, with the longer way in purple. The automatic
map is smaller and lets the car alongside show through. **Always** keeps the big map.

The map uses one canvas and the road samples already in memory. It waits for movement,
then draws at up to about 30 pictures a second. Low quality halves the rate, uses
fewer samples and leaves out the grid. On a small touch screen it shares the top
corner with the trip and takes the place of the height profile. The pedals, wheel and
buttons keep their places. Photo mode and the replay use their own controls.

## Checks

Run `bunx tsc --noEmit -p .` and `bun run test test/ui test/game test/privateer test/sim test/gfx test/shared`.
The focused cases are `test/ui/{instruments,power,navigation}.test.ts`,
`test/sim/gauges.test.ts`, `test/privateer/odometer.test.ts` and `test/gfx/trip.test.ts`.
Use `tools/tour.ts` with `--hud` to see the clocks against a real road.
