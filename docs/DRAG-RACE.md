# Drag race

Pick **Race → Drag race**. Straight Face is an old airfield with two lanes, a set of lights and no bends at all. Race to a quarter of a mile, half a mile or the whole mile. If you play in km/h it's 402, 805 and 1,609 metres.

Bring anything from the garage or the shed. Somebody lines up beside you.

## A run

**The start.** Hold the gas and wait. The white light says you're in place. Then come three ambers, half a second apart, and green. With only the gas down, your machine sets off by itself a moment after the green.

There's a quicker way. Hold the gas and the brake together and let go of the brake on green. Done well, that saves nearly two tenths of a second. With the help on Medium or lower you can also let go too soon. Then your light turns red and the race is lost.

**The gears.** On the screen three ambers light up as the revs climb, then a green one. Press **A** on a controller, **Space** on a keyboard or **Gear** on a touchscreen as it turns green. Get it spot on and the change takes half as long. Your usual button for the next gear does the same. Don't press at all and the gearbox gets round to it by itself, late. If you've chosen to change gear yourself, it won't.

**The lane.** Stay on your side of the middle line. Over it, and the other one wins.

Whatever has one gear only has the start to worry about. On the Second Wind, wait for green and pedal as you do on the road.

Once you're over the line the car brakes by itself. There's another kilometre of runway for that.

## The other lane

At first you race **Fair**, somebody in another machine who's about as quick as you are. Lose, and the next race gets a little easier. Win, and they try harder.

Or choose any machine you know. Put a sofa beside a tank. With **Head start** on, the slower one gets the green light first, by up to twenty seconds. With it off, you both go together.

**Again** brings the same rival back. **Next rival** sends for another.

## The slip

As you come home you get a slip of paper. It says how long after green you left, when you passed twenty metres, halfway and the finish, how fast you crossed the line and how many changes were perfect. The better of the two numbers is marked in each row.

## Medals

Every machine has times of its own over each distance. Bronze is for arriving. Silver is for keeping your foot down. Gold takes a quick start and most of the changes on the light. A medal doesn't ask who won.

There are no coins in it and no cups. The best run of each machine over each distance is kept in `foc.v1.drag`. Real cars have runs of their own.

## How to time the machines

```sh
bun tools/drag.ts --only vesper,daft
bun tools/drag.ts --check --jobs 4
```

The first prints the times of two machines. The second compares all of them with [the table](../src/shared/drag-times.ts). Leave out `--check` to write the table again after changing a machine, the driving or the rules of the strip. There are two times for each distance. One driver holds the gas and does nothing else, the other one does everything right.

## Under the wheels

- [The runway](../src/shared/strip.ts) is one straight road. The middle of your lane is x = 0, the other lane runs 6.4 metres to the right of it and metres past the line are -z everywhere, so nobody needs a map to put something down there. The three races are three stages on the same ground.
- [The place](../src/stage/strip.ts) has the people, the stands, what is solid about the walls and the cameras for the film. [The buildings](../src/gfx/airfield.ts) are numbers in code, not files: masts with floodlights, the boards over the lines, hangars, a tower, two old planes and a tea bar. [One shader](../src/gfx/strip.ts) paints them all. A veil over the finished picture puts the light of the masts on whatever drives under them.
- [The race](../src/game/strip.ts) is two `Lane`s, each with a green light, a clock and a gearbox of its own. It knows nothing about pages or pictures, because the tool above times the machines with the same code. The longer the race, the longer the gears the team fits (`stripTuning`).
- [Who comes](../src/shared/drag.ts), when they mean to be home and what a fair head start is. Your rival drives a real car of the game's, dead straight, and changes gear on the light. Their time runs a little faster or slower than yours (`haste`) so that they come home when they mean to.
- [The day at the strip](../src/game/drag.ts) keeps the book of best runs. [The pages](../src/ui/strip.ts) are the choice of race, the lights on the screen and the slip.

## Top fuel

[Long Story](../art/range/longstory.ts) has six flats. The cutter leaves a scallop on each and the two sides each take two rows of print.
The rear wing is a book on four stays. Four loose corners lift off it and the bookmark bends in three places.
The wheels tell the paper how far the wind has blown, so the picture can run backwards. The rope comes out of the rubber.

[Flip Flop](../art/range/flipflop.ts) has a pin across the toe and two holes in the foam, for the blower and the driver.
The frame, the seat and the bucket stay down when the heel rises. The crab swings round the pin in its claw and the ticket turns on its string.
Both cars share [an eight, a set of slicks and a rev counter](../art/range/nitro.ts). The green lamp beside it comes on at 6,900 rpm.

[Shedload](../art/range/shedload.ts) has a jet down the left side and a stable door on the right.
Six lengths of weathered timber make up the overlapping boards. The compressor and the vane turn with the front wheels.
The [back door](../src/gfx/shed/shedload.ts) hangs from its top hinge and swings with the thrust. The felt still lifts when the driver cuts the jet.

[Early Riser](../art/range/earlyriser.ts) has a V-twin on each side behind the cab. The engine pipes run inboard of the back wheels.
At full pitch the rollers under the tail touch down and the belly reads the right way up from in front.
[The hammer](../src/gfx/shed/earlyriser.ts) starts with the float. The cockerel raises his wings with the nose. Alternate bottles rock in opposite directions.
