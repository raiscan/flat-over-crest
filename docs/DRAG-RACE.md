# Drag race

Pick **Race → Drag race**. Straight Face is an old airfield with two lanes, a set of lights and no bends at all. Race to a quarter of a mile, half a mile or the whole mile. If you play in km/h it's 402, 805 and 1,609 metres.

Bring anything from the garage or the shed. Somebody lines up beside you.

## A run

**The start.** Hold the gas and wait. The white light says you're in place. Then come three ambers, half a second apart, and green. With only the gas down, your machine sets off by itself a moment after the green.

There's a quicker way. Hold the gas and the brake together and let go of the brake on green. Done well, that saves nearly two tenths of a second. With the help on Medium or lower you can also let go too soon. Then your light turns red and the race is lost.

**The gears.** On the screen three ambers light up as the revs climb, then a green one. Press **A** on a controller, **Space** on a keyboard or **Gear** on a touchscreen as it turns green. Get it spot on and the change takes half as long. Your usual button for the next gear does the same. Don't press at all and the gearbox gets round to it by itself, late. If you've chosen to change gear yourself, it won't.

**The lane.** Stay on your side of the middle line. Over it, and the other one wins.

**The set-up.** You don't have to touch it. The team fits road tyres and the gears your machine is quickest with over that distance. Short ones push a slow machine harder, long ones suit whatever is still pulling at the far end. If you've chosen gears yourself you drive with those. The thumbs-up says whether they're right, and a **Fair** rival knows how your car is set up.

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

## In the career for grown-ups

Every other weekend the airfield opens its gate for **Run what you brung**. Bring your own car, whatever state it's in. Eight cars race two at a time, and whoever loses may help with the chairs. Three wins and the purse is yours.

The slower car leaves first. The club has timed both, so an old banger has a chance against anything. What the club hasn't counted is your start, your gears and whatever you've left broken. The start line tells you what the stopwatch says, and between two races there are ten minutes for a spanner.

Here you can always leave too soon, whatever the help is set to. There's one start, and no second try. The rules are in [PRIVATEER.md](PRIVATEER.md).

## How to time the machines

```sh
bun tools/drag.ts --only vesper,daft
bun tools/drag.ts --check --jobs 4
```

The first prints the times of two machines. The second compares all of them with [the table](../src/shared/drag-times.ts). Leave out `--check` to write the table again after changing a machine, the driving or the rules of the strip. It tries all three sets of gears and keeps the quickest. There are two times for each distance. One driver holds the gas and does nothing else, the other one does everything right.

## Under the wheels

- [The runway](../src/shared/strip.ts) is one straight road. The middle of your lane is x = 0, the other lane runs 6.4 metres to the right of it and metres past the line are -z everywhere, so nobody needs a map to put something down there. The three races are three stages on the same ground.
- [The place](../src/stage/strip.ts) has the people, the stands, what is solid about the walls and the cameras for the film. [The buildings](../src/gfx/airfield.ts) are numbers in code, not files: masts with floodlights, the boards over the lines, hangars, a tower, two old planes and a tea bar. [One shader](../src/gfx/strip.ts) paints them all. A veil over the finished picture puts the light of the masts on whatever drives under them.
- [The race](../src/game/strip.ts) is two `Lane`s, each with a green light, a clock and a gearbox of its own. It knows nothing about pages or pictures, because the tool above times the machines with the same code. The team fits the quickest set (`stripFit` in [fit.ts](../src/shared/fit.ts)) and a longer final drive the longer the race is (`stripTuning`).
- [Who comes](../src/shared/drag.ts), when they mean to be home and what a fair head start is. Your rival drives a real car of the game's, dead straight, and changes gear on the light. Their time runs a little faster or slower than yours (`haste`) so that they come home when they mean to.
- [A meeting in the career](../src/shared/privateer/strip.ts) says when, who and how quick. The car is timed with whatever has been done to it (`lane` and `gearing` in [privateer.ts](../src/game/privateer.ts)), and the race is the same `StripRace`.
- [The day at the strip](../src/game/drag.ts) keeps the book of best runs. [The pages](../src/ui/strip.ts) are the choice of race, the lights on the screen and the slip.
