# Dressing the crew

![The drivers of three monster trucks through the side window, before in the top row and now below](truck-crews.webp)

## Change a jacket

1. Find the machine in [the clothes list](../src/gfx/people/omit.ts). For the Conker, `['wax', 'rally', 'gold', 'cream']` gives the rider waxed cotton and the passenger a quilted suit. Gold and cream are the checks on their scarves. Some rows end with two joint names. Leave those alone when you change the clothes.
2. In a car, keep `belt` before the pair of outfits. The first is the driver's. For instance, `sixties` puts the driver in overalls and the reader in a pullover.
3. Follow the names into [the wardrobe](../src/gfx/people/wardrobe.ts). `dress` fits riders and `inCar` fits people in seat belts. A `Piece` is something to put on. Each `Panel` takes a dye with three values in linear light and the name of the cloth. For racing colours see `colours`.

## Weave a cloth

Add an entry before `Cloth.Count` in [cloth.ts](../src/gfx/people/cloth.ts) and a case in `swatches`. Set `h` for height, `value` for lightness and `polish` for shine. Join up opposite edges of the 128-pixel square. The last loop turns height into two slopes. In [surface.ts](../src/gfx/people/surface.ts) choose the repeat length in metres and how the cloth catches the light. Use it on a panel. Put broad creases in [folds.ts](../src/gfx/people/folds.ts) and changes to the outline in [the cut](../src/gfx/people/cut.ts).

A new cloth costs 87,380 bytes including the smaller copies for distant views. Make room under the four million bytes checked in [people.test.ts](../test/gfx/people.test.ts). A new colour needs only a dye.

## Check the fit

A [worker](../src/people/worker.ts) makes [three levels of detail](../src/gfx/people/make.ts) once for the whole field. Open machines keep their old pivots. [The packer](../tools/lighter.ts) and [the loader](../src/gfx/carmodel.ts) both use `undress`. In a car [seats.ts](../src/gfx/people/seats.ts) measures the figures before taking them out. [Cabin](../src/gfx/people/cabin.ts) fits the new clothes to those marks.

[Truck cabs](../src/gfx/monsters/cockpit.ts) supply the wheel and helmet directly. `Seat.steer` finds the wrist from two fixed lengths. The fingers ease open as the spokes go by.

Look from the chase camera first. Try a photograph close to the shoulder, the driver's seat at full lock both ways and the view through the side window. Take the reader out too. Pack the page if you change what stays in the car.

```sh
bun tools/shaders.ts
bun run test test/gfx/people.test.ts test/gfx/crew-loading.test.ts test/gfx/arms.test.ts test/gfx/truck-crew.test.ts test/tools/lighter.test.ts
```
