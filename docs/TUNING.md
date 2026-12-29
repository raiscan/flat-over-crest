# In the tuning shop

In the grown-up career, choose a car in the garage. Up and down choose the shelf. Left and right choose a part. OK goes to the buttons, Back returns to the shelf. On a long card, up and down turn the page there. Click or tap a part, then its button. The shop remembers a place on every shelf.

A stage includes the work in the stages below it. Pay for each in turn. Each new step can go back in the shed when the one above it comes off. This week's second-hand steps are marked in the same shop. A part fitted in place of another comes with a trade-in. The price on the button is what changes hands. Look for the warning if the old trouble will come back with the old part.

## At the counter

The centre follows the shelf. On a phone, choose “Diagram” to see the drawing and “Back to car” for the car.

- On the gearbox, follow each gear up to the limiter and down into the next. The last point is the speed the gearing allows. The engine still has to beat the wind to get there.
- On the drive shelves, look down on the car. The figures show each tyre’s share of the torque. On the right-hand rollers the inside tyres are allowed to spin four radians a second faster, as they might in a tight right bend. See what gets through to the outside.
- The springs take an 80 mm bump at 36 km/h. The line is the movement of the nose compared with a run on the flat. Watch how soon it stays within 3 mm of home. The other drawing shows how far the car tips in a turn on dry tarmac. Change the height or bars in Set-up and look again.
- Try the brakes on three roads. The shortest of six stops at different pedal pressures goes on the chart. A tyre already at its limit cannot stop any harder. The job card also tells you how many stops it takes to get the discs too hot.
- Under Body & air the scales under all four tyres show the weight of the car and what the wind adds. The blue line is the force holding the car back on the straight.

## A pull on the rollers

The broken lines are the car on the ramp. The solid lines show the job on the card. On a sale, the solid lines show what would happen if the part came off. The rollers always run with the part in question. The yellow line reads on the left and the blue line on the right. Torque is the twist at the crank. Power is how fast it does work. A strong middle of the blue line can be worth more coming out of a bend than the last few points of the yellow one.

“Run it” winds the engine up to its limit in four seconds and lets the pedal go. On a phone, start a run to see the curves, then tap “Back to car” to see the car again. Listen for the belt winding up with the crank, the whistle coming in after the throttle, or the flutter when the air has nowhere to go. A blow-off valve gives it a way out. The curves show full load at each speed, with time to build pressure. Out on the road the wheels need time to spin up, the charge heats up, the clutch can slip and the driver has to find grip.

| Job | Try it when |
| --- | --- |
| Small single | You have little to spend and lots of second-gear bends. |
| Big single | There is room to hold each gear. Look after the rods and the fuel supply. |
| Twin-scroll | You want the middle of the dial and have room for only one turbo. |
| Parallel twins | Long straights, with plenty of flow through two turbines. |
| Sequential twins | A slow bend leads straight on to a long climb. |
| Roots | You want pull from the first turn for less than a screw costs. |
| Twin-screw | You want that pull for longer, with less heat. |
| Centrifugal | A light car spins its wheels too easily low down. It likes high revs. |
| Blower and turbo | You can afford both the price and the weight. |
| Electric compressor | Short bursts out of slow bends, modest peak power and little wear. |

A compressor takes the place of the standard one. Buy stronger internals, fuel supply and cooling if the car has to last a rally. The card gives the rate at which hard use wears the engine. A big turbo on stock rods is quite possible. The consequences turn up on the job card.

## Set-up and inspection

Choose the tyres, springs and gearing in Set-up. Fitted parts can also bring controls for boost, maps, damping, ride height, roll balance, brake balance and downforce. Pages A and B in the glove box belong to that car. Save one, change the car and look at that page to compare. Putting a page back moves only controls the car still has.

The scrutineer measures the car in good order at its most powerful setting. The ceilings in kW per tonne are 70 for Novice, 125 for Club, 145 for National and 170 for International. World is open. The club fits a restrictor free for a rally, a sprint or rallycross. The limit acts at the shaft even with an electric motor. Tests and the ice-cream round have their own arrangements. A rally already in progress keeps its old rules.

## For the timekeeper

The Lambkin Matador keeps the name `moonster` in the book, the timing tools and the saved drives. The timekeeper leaves its rear steering off and the jet cold. A driver can use either on a timed run.

- `src/shared/privateer/parts.ts` keeps the original step numbers. `specials.ts` describes the alternatives and their fittings. Old saves simply have no extra fittings, knobs or pages. A complete works car with nothing more on it still uses the works figures.
- `src/sim/workshop.ts` builds the car from new copies. `adjust.ts` makes the changes and prices their wear. `induction.ts` follows pressure in each rotor, load on the belt and heat in the charge. `powertrain.ts` applies the resulting torque. The shop and the road send the same fitted engine to the sound model.
- Run `bun tools/tuning.ts pip vesper citizen cricket cabbage moonster ladybird biscuit flatpack turnip twostep --all` to time single changes and four complete builds. Use `--plumbing` on a factory turbo for just its pipes, valves and cooling. The bot drives two gravel roads, one tarmac road and one snow road. Each time is compared with a sound car as sold. `split-times.ts` keeps the changes in hundredths of a second per mile. The old steps keep their figures in `gains.ts`. Combinations and similar cars use an estimate, scaled by their time per mile with diminishing returns for power parts. These are unrestricted times. On a build without a usable sample the column stays out.
