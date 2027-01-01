# Dressing the crew

![The drivers of three monster trucks through the side window, before in the top row and now below](truck-crews.webp)

## Change a jacket

1. Find the machine in [the clothes list](../src/gfx/people/omit.ts). For the Conker, `['wax', 'rally', 'gold', 'cream']` gives the rider waxed cotton and the passenger a quilted suit. Gold and cream are the checks on their scarves. Some rows end with two joint names. Leave those alone when you change the clothes.
2. In a car, keep `belt` before the pair of outfits. The first is the driver's. For instance, `sixties` puts the driver in overalls and the reader in a pullover.
3. Follow the names into [the wardrobe](../src/gfx/people/wardrobe.ts). `dress` fits riders and `inCar` fits people in seat belts. A `Piece` is something to put on. Each `Panel` takes a dye with three values in linear light and the name of the cloth. For racing colours see `colours`.

## Weave a cloth

Add an entry before `Cloth.Count` in [cloth.ts](../src/gfx/people/cloth.ts) and a case in `swatches`. Set `h` for height, `value` for lightness and `polish` for shine. Join up opposite edges of the 128-pixel square. The last loop turns height into two slopes. In [surface.ts](../src/gfx/people/surface.ts) choose the repeat length in metres and how the cloth catches the light. Use it on a panel. Put broad creases in [folds.ts](../src/gfx/people/folds.ts) and changes to the outline in [the cut](../src/gfx/people/cut.ts).

A new cloth costs 87,380 bytes including the smaller copies for distant views. Make room under the four million bytes checked in [people.test.ts](../test/gfx/people.test.ts). A new colour needs only a dye.

## Dress the spectators

![Spectators in the desert, in the snow, by a wet coast and in the stands of the Mud City, before in the top row and now below](crowd.webp)

Choose a cut in [the four rows of clothes](../src/gfx/props/tailor.ts). Each row follows [the twenty sets of measurements](../src/gfx/props/pose.ts), starting at zero. A [worker](../src/crowd/worker.ts) fits the crew's two smaller patterns to those shoulders, elbows and knees while the road loads. [Faces](../src/gfx/props/faces.ts) travel once, with different hats for the snow. So `bare_head` in [the builder](../art/props/people/make.py) only takes away skin that every one of somebody's hats covers. When a hat moves on the [packed picture](../tools/portraits.ts), all three sets of coordinates go with it. [Outdoors](../src/gfx/props/outdoors.ts) gives the cloth its weave and [dyes.ts](../src/gfx/props/dyes.ts) chooses different jackets for neighbours. For a summer shirt, try a thread from its dye’s row. [The colour check](../test/props/clothes.test.ts) compares it to both bare arms in daylight and at sunset.

Try a crowded bend at speed, then photograph the back row. Check the sleeves with the flags up and the cuffs with the hands in pockets.

## Give them something to hold

Everybody at the road shares [one right hand](../art/props/people/hand.json). A left hand is its mirror image, and a glove is the same hand a little fatter.

1. Build the thing in [things.ts](../src/gfx/props/things.ts) from boxes and round parts, and give it a tile of its own.
2. Add a row to `BENDS` in [grip.ts](../src/gfx/props/grip.ts). It says in degrees how far each finger bends. `SEATS` says where the thing lies in that hand.
3. Say in [gestures.ts](../src/gfx/props/gestures.ts) when it comes up and where to. `carry` takes the thing to a place, `before` finds the face, and `hips`, `belly` and `chest` say how far today's coat reaches.

[hands.ts](../src/gfx/props/hands.ts) bends the arm to suit and keeps the elbows out of the ribs and out of the neighbours. [room.ts](../src/gfx/props/room.ts) moves people apart who would stand in one another, and lets nobody run through anybody, or into those on some low steps. On their way home they let each other by, and whoever has waited too long goes first.

[crowd.ts](../src/gfx/props/crowd.ts) sends them out of a car's way on their own legs, as soon as its next 1.4 seconds would bring it too near. A car never touches anybody: whoever has not made it by the time it is there gets moved. Try a change with a car that leaves the road and heads for them. Straight past, it always looks fine.

[The test](../test/props/hands.test.ts) dresses 288 people at random, lets them clap, drink, wave and run, and turns red when a hand goes into a coat, a leg or a face. It can't see whether a grip looks right. Look at a new one from the thumb’s side, in snow gloves too.

![A telephone, a cup, an air horn, a flag and a hand beside a neighbour, before in the top row and now below](hands.webp)

## Check the fit

A [worker](../src/people/worker.ts) makes [three levels of detail](../src/gfx/people/make.ts) once for the whole field. Open machines keep their old pivots. [The packer](../tools/lighter.ts) and [the loader](../src/gfx/carmodel.ts) both use `undress`. In a car [seats.ts](../src/gfx/people/seats.ts) measures the figures before taking them out. [Cabin](../src/gfx/people/cabin.ts) fits the new clothes to those marks.

[Truck cabs](../src/gfx/monsters/cockpit.ts) supply the wheel and helmet directly. `Seat.steer` finds the wrist from two fixed lengths. The fingers ease open as the spokes go by.

`bun art/range/look.ts teaspoon --dressed --pillion --views three,back,low` draws an open machine with both people on it in the clothes the game gives them. It needs no browser and no graphics card.

Look from the chase camera first. Try a photograph close to the shoulder, the driver's seat at full lock both ways and the view through the side window. Take the reader out too. Pack the page if you change what stays in the car.

```sh
bun tools/shaders.ts
bun run test test/gfx/people.test.ts test/gfx/crew-loading.test.ts test/gfx/arms.test.ts test/gfx/truck-crew.test.ts test/tools/lighter.test.ts
bun run test test/props test/tools/portraits.test.ts
```
