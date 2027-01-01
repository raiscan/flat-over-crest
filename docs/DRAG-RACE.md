# Drag race

Pick **Race → Drag race**. Straight Face is an old airfield with two lanes, a set of lights and no bends at all. Race to a quarter of a mile, half a mile or the whole mile. If you play in km/h it's 402, 805 and 1,609 metres.

Bring anything from the garage or the shed. Somebody lines up beside you.

## A run

**The start.** Hold the gas and wait. The white light says you're in place. Then come three ambers, half a second apart, and green. With only the gas down, your machine sets off by itself a moment after the green.

There's a quicker way. Hold the gas and the brake together and let go of the brake on green. Done well, that saves nearly two tenths of a second. With the help on Medium or lower you can also let go too soon. Then your light turns red and the race is lost.

**The gears.** On the screen three ambers light up as the revs climb, then a green one. Press **A** on a controller, **Space** on a keyboard or **Gear** on a touchscreen as it turns green. Get it spot on and the change takes half as long. Your usual button for the next gear does the same. Don't press at all and the gearbox gets round to it by itself, late. If you've chosen to change gear yourself, it won't.

**The lane.** Stay on your side of the middle line. Over it, and the other one wins. With the help on Medium or more your machine stays in its lane, whatever you do with the stick. With less than that it's all up to you, though the stick is gentler here than on the road, because there are no bends.

**The set-up.** You don't have to touch it. The team fits road tyres and the gears your machine is quickest with over that distance. Short ones push a slow machine harder, long ones suit whatever is still pulling at the far end. If you've chosen gears yourself you drive with those. The thumbs-up says whether they're right, and a **Fair** rival knows how your car is set up.

Whatever has one gear only has the start to worry about. On the Second Wind, wait for green and pedal as you do on the road.

Once you're over the line the car brakes by itself. There's another kilometre of runway for that.

## The other lane

At first you race **Fair**, somebody in another machine who's about as quick as you are. Lose, and the next race gets a little easier. Win, and they try harder. Nothing else is as slow as the push bike, so there you get the green light first.

Or choose any machine you know. Put a sofa beside a tank. With **Head start** on, the slower one gets the green light first, by up to twenty seconds. With it off, you both go together.

**Again** brings the same rival back. **Next rival** sends for another.

## The slip

As you come home you get a slip of paper. It says how long after green you left, when you passed twenty metres, halfway and the finish, how fast you crossed the line and how many changes were perfect. The better of the two numbers is marked in each row.

## Medals

Every machine has times of its own over each distance. Bronze is for arriving. Silver is for keeping your foot down. Gold takes a quick start and most of the changes on the light. A medal doesn't ask who won.

There are no coins in it, and the only cups are those of the top fuel evening. The best run of each machine over each distance is kept in `foc.v1.drag`. Real cars have runs of their own.

## The top fuel evening

The fourth picture lends you one of four machines with far too much power. Nobody sells them and you don't have to win anything first.

- **Long Story** is as long as a bus and has an open book for a wing.
- **Long Thong** is a beach sandal. The top half comes up with the wind, and there's a crab.
- **Shedload** is a garden shed with a jet engine in it.
- **Early Riser** is a milk float that does the whole race on its back wheels.

An evening is three races: a quarter of a mile, then half a mile, then the mile, each against another of the other three. Lose, and you race that one again. The third win brings a cup for this machine. It's gold if you never lost, silver if you lost once and bronze after that. You can stop halfway and go on another day.

They're too quick for their brakes. Over the line a sign comes up, and the button for the gears lets out a parachute. Forget it, and it comes out by itself a good two seconds later. Each machine has its own, and you see it best from in front, so the camera looks back until you've stopped.

## In the career for grown-ups

Every other weekend the airfield opens its gate for **Run what you brung**. Bring your own car, whatever state it's in. Eight cars race two at a time, and whoever loses may help with the chairs. Three wins and the purse is yours.

The slower car leaves first. The club has timed both, so an old banger has a chance against anything. What the club hasn't counted is your start, your gears and whatever you've left broken. The start line tells you what the stopwatch says, and between two races there are ten minutes for a spanner.

Here you can always leave too soon, whatever the help is set to. And only what is built into the car helps with the steering: a new one may hold its lane by itself, an old banger never will. There's one start, and no second try. The rules are in [PRIVATEER.md](PRIVATEER.md).

## How to time the machines

```sh
bun tools/drag.ts --only vesper,daft
bun tools/drag.ts --check --jobs 4
```

The first prints the times of two machines. The second compares all of them with [the table](../src/shared/drag-times.ts). Leave out `--check` to write the table again after changing a machine, the driving or the rules of the strip. It tries all three sets of gears and keeps the quickest. There are two times for each distance. One driver holds the gas and does nothing else, the other one does everything right.

## Under the wheels

- [The runway](../src/shared/strip.ts) is one straight road. The middle of your lane is x = 0, the other lane runs 6.4 metres to the right of it and metres past the line are -z everywhere, so nobody needs a map to put something down there. The three races are three stages on the same ground.
- [The place](../src/stage/strip.ts) has the people, the stands, what is solid about the walls and the cameras for the film. [The buildings](../src/gfx/airfield.ts) are numbers in code, not files: masts with floodlights, the boards over the lines, hangars, a tower, two old planes and a tea bar. [One shader](../src/gfx/strip.ts) paints them all. A veil over the finished picture puts the light of the masts on whatever drives under them. Smoke gets its share of it (`masts` in [the look of the air](../src/gfx/place/strip.ts)). The concrete is swept, so there is [no dust](../src/gfx/fx/index.ts), but anybody's tyres smoke when they spin.
- [The race](../src/game/strip.ts) is two `Lane`s, each with a green light, a clock and a gearbox of its own. It knows nothing about pages or pictures, because the tool above times the machines with the same code. The team fits the quickest set (`stripFit` in [fit.ts](../src/shared/fit.ts)) and a longer final drive the longer the race is (`stripTuning`).
- [Who comes](../src/shared/drag.ts), when they mean to be home and what a fair head start is. Your rival drives a real car of the game's, dead straight, and changes gear on the light. Their time runs a little faster or slower than yours (`haste`) so that they come home when they mean to. A fair rival goes by your last run. After each race you lose they mean to be home a little later, and after each one you win a little sooner, but never so soon that nearly everything right is not enough (`soonest`).
- [A meeting in the career](../src/shared/privateer/strip.ts) says when, who and how quick. The car is timed with whatever has been done to it (`lane` and `gearing` in [privateer.ts](../src/game/privateer.ts)), and the race is the same `StripRace`.
- [The day at the strip](../src/game/drag.ts) keeps the book of best runs. [The pages](../src/ui/strip.ts) are the choice of race, the lights on the screen and the slip.

## Under the four of top fuel

- [Who races whom](../src/shared/topfuel.ts) and where the parachute is tied on. `FuelBook` in [the day at the strip](../src/game/drag.ts) keeps the cups and how far each evening has got, in `foc.v1.topfuel`.
- [How they drive](../src/sim/shed/dragsters.ts). A jet pushes and its wheels only roll. Early Riser stands up by itself and is steered with its brakes. `car.shed` holds how fiercely it burns, how far the parachute is open and how far the nose, the lid or the door is up, so films and a second player see the same.
- [The fire](../src/gfx/nitro.ts) is one small cloud for each pipe, and the shader walks through it along the line of sight. It has a lamp for each lane, which [the light of the masts](../src/gfx/strip.ts) puts on the ground and the walls. The smoke beside it is lit by the same lamp (`Renderer.fire`). Whatever lies over the pipes gets a row in `LIDS`: the fire stops at its underside and comes out in front, behind and beside it.
- [The parachutes](../src/gfx/parachute.ts) are one round of cloth with four paintings on it. The shader throws it out, opens it, shakes it and lets it sink. The view called `chute` in [the camera](../src/game/camera.ts) keeps nose and cloth in one picture.
- [Their voices](../src/audio/dragsters.ts), and in [the noises of the shed](../src/audio/tricks.ts) the bang of the parachute and what each says after it.

## Their bodies

[Long Story](../art/range/longstory.ts) has six flats. The cutter leaves a scallop on each and the two sides each take two rows of print.
The rear wing is a book on four stays. Four loose corners lift off it and the bookmark bends in three places.
The wheels tell the paper how far the wind has blown, so the picture can run backwards. The rope comes out of the rubber.

[Long Thong](../art/range/flipflop.ts) has a pin across the toe and two holes in the foam, for the blower and the driver.
The frame, the seat and the bucket stay down when the heel rises. The crab swings round the pin in its claw and the ticket turns on its string.
Both cars share [an eight, a set of slicks and a rev counter](../art/range/nitro.ts). The green lamp beside it comes on at 6,900 rpm.

[Shedload](../art/range/shedload.ts) has a jet down the left side and a stable door on the right.
Six lengths of weathered timber make up the overlapping boards. The compressor and the vane turn with the front wheels.
The [back door](../src/gfx/shed/shedload.ts) hangs from its top hinge and swings with the thrust. The felt still lifts when the driver cuts the jet.

[Early Riser](../art/range/earlyriser.ts) has a V-twin on each side behind the cab. The engine pipes run inboard of the back wheels.
At full pitch the rollers under the tail touch down and the belly reads the right way up from in front.
[The hammer](../src/gfx/shed/earlyriser.ts) starts with the float. The cockerel raises his wings with the nose. Alternate bottles rock in opposite directions.
