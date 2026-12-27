# Privateer: the career for grown-ups

Options, Game, "Grown-up career", then a sum. While it is on, the Career door behind Race in the main menu leads here. Off again without a sum. The child's career, its purse, cars, times and medals are never read or written; the save has a key of its own (`foc.v1.privateer`).

Before Atlas first writes over an older career, it keeps the original text once in `localStorage` under `foc.v1.privateer.before-atlas`, beside the live book. The page for trying things uses its own prefix for both. Atlas marks its books with `writer: "atlas"` and never replaces the copy. An older game can still open the live book, but when it writes it back, unfamiliar cars, guarantees, tuning parts, set-up notes and cup progress can disappear. Restoring the copy takes you back to that first day and loses all later changes.

## Where things are

| | |
|---|---|
| `src/shared/privateer/cars.ts` | one line for every car: years, price, weight, power, how dear its parts are |
| `tech.ts` | eight driver systems: what they do, since when, which car had them, what they need |
| `parts.ts` | twelve groups of parts, their prices, what each step weighs, what is seen of it |
| `faults.ts` | fifteen faults: feel, cause, price, minutes, the quick way, what sellers say; and what a knock breaks |
| `motor.ts` | a car somebody owns, and what it is worth |
| `paint.ts` | colours and what the paper calls them, trims, stickers |
| `paper.ts` | the ads of a week, haggling, second-hand parts, callers |
| `events.ts`, `pace.ts` | classes, fees, prizes, rivals, scrutineer, sprint, ice-cream round; measured times |
| `gains.ts` | what every part of every car is worth on gravel, tarmac and snow, driven by the bot |
| `service.ts` | the service park |
| `src/sim/road.ts` | the road car behind each of ours: limit, gears, how the power comes |
| `src/sim/workshop.ts` | what all that does to the driving, wear and breakage on the road, and the test bench |
| `src/game/privateer.ts` | the save, and everything one can do |
| `src/ui/privateer/` | the pages; `shelf.ts` is the mantelpiece |
| `tools/privateer.ts` | measures reference times (`--times`), cars (`--cars`), one car part by part (`--parts`), all parts on the clock (`--gains`), wear (`--wear`), and plays whole careers (`--careers`, with `--trace 60 --of 1` week by week) |
| `tools/screens.ts --only privateer-week` and `privateer-rally` | walks through this career with the keys |

A new car needs one line in `cars.ts` and one in `src/sim/road.ts`; it is for sale as soon as `CAR_SPEC` no longer says `soon`. The weight in that line is with two people in it, as in `tuning.ts`: a car from the dealer has to be heavier than the works made it. A car whose model does not exist yet borrows the body of a small one.

## Rules, and why

- **Real cars, always.** The dealer has the road car: engine, limit, gears and drag stand in `src/sim/road.ts`, weight, power and gear change in its line. With every part and no fault a rally car is, to the last digit, the car of the normal game with "Real cars" on (`test/privateer/workshop.test.ts`). Between the two each group of parts has its own fields, so the order in which one buys does not matter; gears are cogs, so a stronger engine that turns faster is quicker in every one of them, and the first better box has as many as that of the works. The option under Options has no say here.
- **Five have another last step** (`career` in `src/sim/tuning.ts`), because the works never made a rally car of them or hardly made it stronger: Citizen, Teatime and Twostep, and the two vans. The tractor is the tractor, untouched: a test keeps it so.
- **Two old diesels.** Errand and Big Dripper have some sixty horses and stop at four thousand. They have no sparks, so nothing gets damp (`canHave`), nothing burns in their exhaust, their parts have other words (`OIL` in `parts.ts`), and they share a sound of their own.
- **One is driven in front.** The Baram's road car; the first step of its drive is a back axle (`FRONT`).
- **Humble cars** never had a works version. Their parts go on where the works stopped: more than twice the power, a wing, a dog box. Sensible it is not.
- **Figures are measured.** Power, weight, seconds and metres in the workshop come from driving the car on a flat gravel runway (`bench`), a few milliseconds each. Who counts in miles gets bhp and 60 mph, everybody else kW and 100 km/h; both are driven, not converted. "Better brakes" may well stop no shorter from one stop: they stay cool.
- **Faults act through the physics**, not through a number: a slipping clutch holds less than the engine gives, bent steering turns the wheels, a hole in the radiator lets the temperature rise until the engine gives less, damp wires misfire after water. Whatever breaks, at walking pace enough is left to creep up the steepest road (`creep`): the worst car of all arrives, only late. What can be felt is on the job card after one drive. Rust cannot be felt; the scrutineer finds it, and then nobody pays. A part that is only worn is called by its own name ("Clutch"), and by that of the fault ("Slipping clutch") once it can be felt (`TROUBLE`, `called`).
- **New parts put things right** when the old ones come off with their fault (`cures` in `parts.ts`): a new gearbox has new synchros. A chip mends no piston rings, but there is a new exhaust in the same box. The card says what goes, and its figures are those of the car as it will be (`withPart`). What came off lies in the shed, as worn as it was, and goes back on when the part is taken off and sold (`old`, `withoutPart`); without that, fitting a second-hand part for a minute would be a repair at a tenth of its price.
- **What breaks, breaks at once**, on the road, where it was hit. The receipt says by what, and after how many metres.
- **Driving help** is what the car has. A system comes with the year, can be fitted, has a switch when it is old and a knob when it is new. The help level under Options has no say. If nothing helps for a whole event, there is a tenth more prize money.
- **Every event that is driven to its end takes a week**, and with the week come new ads, other second-hand parts, another sprint. The week's paper is fixed by the seed of the career. Going home in the middle does not end the week: otherwise somebody would set out with the ice-cream van and turn back, again and again, and turn the weeks like pages until the right car is in the paper.
- **The calendar** (`calendar.ts`) hangs four weekends on the wall. It comes from the seed and the number of the week, so nothing of it is saved. Rallies of a class are held every two or three weeks (`EVERY`), the rallycross people meet in every two weekends at least once, and when they want the same day as the rally of the best open class both pay a quarter more. Whoever drives in one thing has missed the others. There is a sprint on every weekend, and the examiner and Mr Frost are there in every week: nobody is ever stuck for want of a date.
- **A rallycross meeting** is a heat of three laps, the service park, and a final of four. The other four really drive, in the car that is usual in the class (`Class.ref`), each at a pace of their own (`crossPace`); nobody waits, hurries or takes heart, as they do in the normal game. The place in the heat is the place on the grid. Being late out of the service park costs no seconds here, but that place: last row. What another car has done stands on the bill with the name of its driver. No licence is needed, the entry is a fifth of the rally's, the purse half. It opens no class.
- **Two finished rallies** of a class open the next one, in whatever place: a slow driver sees everything, only later.
- **The others do not wait.** Each class has a reference car; the bot's time in it is the measure, and the seven drive behind it by a share that shrinks from class to class. Now and then one of them finds a ditch.
- **Distinctions.** Every test has a second, harder mark, shown with a star. All four of a class put a name on the board of honour, with some money, once.
- **Own times.** The best time on every road is kept, with the car it was driven in, and stands beside the road on every page.
- **Some sprints are for some cars only**: built before 1990, as the dealer sold them, or with nothing that helps. From the fourth week on, for two sprints in five, and for better money. A reason to keep more than one car.
- **What a part brings** stands on its card as seconds for a mile. After a change to the physics or to `parts.ts`, run `--gains` and then `--times`: both write their tables themselves. A part may cost time on the wrong ground; the card says that too.
- **A dealer's car has open differentials** and suspension made for roads: it loses grip where it is rough (`HOP` in `workshop.ts`).
- **Same roads, other names.** Test roads have names from a map here; the child's names stay with the child.
- **The mantelpiece** has the five cups, a photograph of every kind of car with the miles driven in it, and what all of it has cost. The paper opens with what the village makes of last week.
- **No dead end.** The ice-cream round needs neither car nor money and always pays something. The dealer always buys. When the money does not reach for the next step, the first row of the desk says how much is missing and names what can be paid: a smaller rally, or else Mr Frost. A test plays 500 careers of drivers who break everything.
- **Nobody lives on the paper alone.** The dealer never gives more than a seller can be talked down to, so buying from one and selling to the other is no trade. For eight weeks after somebody has bought a car, people ask why it is for sale again and offer up to a fifth less (`ASKED` in `paper.ts`). Before these two rules a careful trader who never drove had fifty thousand pounds after eighty weeks; now it is less than four thousand. A test keeps it there. Whoever strips a car, or bends it, loses the caller: they wanted the one in the ad.
- **Starting over** is the last row of the desk, and a dim one. A page lists what goes; the button that does it is in the far corner, where neither the row nor any other button was, and the keys begin on "Leave it as it is". Without a car and without the money for one it is also offered in the empty garage, after Mr Frost's van. "Wipe everything" under Options belongs to the normal game and leaves this career alone.
- **Rally roads are driven once.** Going home costs the entry, and the car keeps what it has. The pause page says so, by the kind of event, and asks once more; before the clock runs there is nothing to lose, and the way back to the desk is one press. Closing or reloading the page in the middle of a road gives that road again. Somebody could use that for a second try, and may: a browser that has crashed must not cost a rally.
- **Two windows.** The save is read again whenever the career is opened, and when another window has written to it, except while one of its cars is out on a road. Otherwise the older window would write over what has been bought in the other one.
- **The start line** is what "Ready?" is in the normal game: the page before a rally or a sprint. It shows the road, the car and its state, tyres, springs and gears with a word on whether they suit, what helps the driver, the fee and what is left in the tin. Nothing is paid before "Pay, and go". When the scrutineer says no, the card shows his list with what he misses, and its button leads to the part or to the job card. The normal page is never shown, because it offers a garage full of cars and levels of help. Between two roads the service park does the same job. Licence tests and the ice-cream round set off at once.
- **The service park** has fewer minutes than the car needs. Every fault has the proper way and, mostly, a quick one that leaves part of the trouble. A minute late costs ten seconds, and a job that makes one late asks first. On every road the page begins with the worst fault, never on the way out: somebody in a hurry would drive off with everything broken.

## The money

Aims: the first rally within twenty minutes, a decent club car after about two hours, the full machine after about ten. `bun tools/privateer.ts --careers 20` plays twenty careers for each of four drivers, who differ in how close they come to the bot (from 42 % slower down to 7 % at the start, 22 % to 2 % after much practice) and in how often they hit something. Hours include the pages in between; the second figure counts the rallies and sprints driven by then. Medians:

| | First rally | Money for a better banger | A proper club car | Rally-ready | World class open | Money for a modern car | Full works machine | World Cup won |
|---|---|---|---|---|---|---|---|---|
| Has a licence | 0.4 h, 2 | 0.8 h, 3 | 3.3 h, 22 | 5.3 h, 33 | not in 40 h | 11.7 h, 72 | 14.0 h, 81 | not in 40 h |
| Plays now and then | 0.3 h, 1 | 0.5 h, 2 | 2.2 h, 13 | 3.3 h, 18 | 7.2 h, 36 | 7.3 h, 38 | 8.6 h, 45 | not in 40 h |
| Plays a lot | 0.3 h, 1 | 0.5 h, 1 | 1.8 h, 8 | 2.2 h, 10 | 5.1 h, 24 | 4.5 h, 22 | 5.2 h, 24 | 14.0 h, 64 |
| One of the best | 0.3 h, 1 | 0.5 h, 1 | 1.4 h, 6 | 1.7 h, 7 | 4.2 h, 19 | 3.5 h, 15 | 3.9 h, 17 | 5.9 h, 25 |

These are made-up drivers with a sensible head: they buy the first quick car they can pay, mend what costs time and save on the rest. Nobody of flesh and blood has been timed yet. The best open the higher classes in the little Pip before they buy anything better; that is meant.

- **The way up** from the first banger was four hours for somebody who plays now and then, which felt like work. Novice prizes are a quarter higher now and Club prizes half as high again. Most go from the first Pip straight to a proper club car, often one from a barn. The Errand used to be the step in between; since it is the old diesel it looks like it is slower than any Pip, and bought by whoever likes vans. Its ad always says so. When the cars became real ones the money stayed as it was: played again, no milestone had moved by more than an hour, but for the World Cup, which the quick ones win sooner.
- **Barn finds.** From the second week on two papers in three have a proper car that has stood too long: four faults or more, for half to two thirds of its price. Mending all of it costs what was saved, but not on the first day.
- **A patron for every class** gives something once, for the first time among the first three: the butcher £600, the biscuit factory £20,000. It shortens the time in each class for whoever is quick enough for the next.
- **Ice-cream** is driven in the Big Dripper, which leans, and pays £46 at the most for three minutes. Driven like a rally it brings home about twenty cones of 24 (`--wear`): an old diesel cannot throw them about as it used to. It is a way out, not a living.
- **What is seen** is decided in `lookOf`: nodes of the model that are not there yet, and one colour without a number until the paint job. In most models the big driving lamps and the head lamps are one piece, so they are always there and stay dark until somebody has paid for them; `pod` in `cars.ts` names the piece where they are one of their own. Bent bodywork shows too (`battered` in the picture's frame): in the garage, in the paper before anybody has paid for a look underneath, and on the start line, until somebody has it put right. A cage shows in two cars only, in the others it belongs to the inside.
- **Paint.** The second step of the bodywork opens the paint shop on the garage page: colour, trim and stickers, free, as often as one likes. Gold cars stay gold, and the ice-cream vans keep what the works painted on them.
- **What a car costs** follows from what it can do, measured by `gains.ts`: as the dealer sells it, that is the price; with every part, that is the price and all parts together (`dear`). Nobody pays more for a car that is slower both ways (`test/privateer/money.test.ts`). Two kinds are left out: the first Pip, which has to cost next to nothing, and the vans, which are bought by whoever likes vans. Before, a price was what the car's elder brother would fetch outside: the Lama and the Twostep cost most of all, and an Oni at less than half the money was quicker.
- **The golden ones** (Dorata, Trophée) are never given away here: they are in the paper now and then, for more than three times what the dearest other car costs, and in full for about seventy per cent more. They have to be worth it all the same: the Dorata is the quickest car there is, as sold and with every part, and the Trophée, which is a little slower, costs a little less. (At first they were £64,000 and £88,000 with parts at three times the usual price: £147,000 and £183,000 in all, and the dearer one was slower than a Baram.)
- **Prizes** rise with the class, by the minute too: a win at National brought hardly more for a minute's work than one at Club, though it wants a cage, a harness and a much better car. National pays half as much again now, International a fifth more, World what it always did. Whoever plays now and then earns about £10,000 an hour in the end, the quick ones £18,000: a Dorata is an evening's saving for these, and two for the others.
- **Electric.** The same groups of parts, prices and effects, in other words (`groupOf`); what cannot break is in `faults.ts` (`canHave`). It has nothing to shift, so the two steps of its reduction gear win back a twentieth of the drive that the dealer's car loses. A test reads all its pages and looks for engines, oil and exhausts. Where a car has no place for a wing, `last` in `cars.ts` says what the last step of the bodywork is instead.

## Living together with the rest of the game

While the privateer's car is out, the settings of the normal game wait in `Rally.house`. `dress` puts a car in their place, `undress` puts them back: on the way to the main menu, and whenever something is started that is not an event of this career. What is changed under Options meanwhile goes to both; car, paint, horn and metal do not. `src/game/index.ts` has one place in each function a run goes through: `begin` calls `report`, `quit` tells the book that somebody went home, `finish` leaves before medals, records and coins. `test/privateer/house.test.ts` plays all of it with the keys, without a picture. `whole.test.ts` drives whole rallies on their real roads, from the entry to the receipt; `play.ts` is what both stand on.

A race against the computer (`against`) and an event of this career never meet: `Privateer` starts its roads without a rival, and the page behind Race has no "Rival" while this career is on (it is built anew when that changes). Every visit to the main menu ends the race mode of the stages page, so that Rally, Cups and the rest are about the clock.

The pages say nothing when the menus are read aloud (`says` is empty): there are no recordings, and half a row would be odd.

## Head to head (an idea, not built)

`src/game/foe.ts` drives a second car already.

- **What.** Every fifth week or so an envelope lies on the desk. One of the seven has heard the car go by and has an opinion about it. A stake, a road, Sunday at six, nobody is told. In the order of `FOES`: whoever has been beaten makes way for the next.
- **Rules.** A kind of event of its own, `duel`, beside the sprint and the meeting. It takes the week, counts for no signature and may be declined, so nobody is held up by it. The stake is twice the entry fee of the best class that is open and is paid in advance; the winner takes both. Whoever wins may have a second-hand part from that week's shelf instead, up to the same worth. Leaving the road costs the stake.
- **How quick.** Here nobody waits for anybody. `paceFor(gold, time, help)` already turns a time into a share of the bot's speed: give it the time of `rival(cls, who, seed, road)`, and give `FoeDriver` a switch that leaves out the waiting in front, the hurry behind and the kindness at the end. Its car should be the reference car of the class; `createVehicle` takes a whole tuning, so `tuned(cls.ref)` is enough.
- **Touching.** A knock is a knock: the bill names the culprit ("Axel Grease, 1.3 km in"). More than three of them, and he sends a bill for his door, taken from the winnings.
- **Where.** `StartOptions` with `privateer: true` and `against`, which `queue` and `begin` treat as they do now; in the block of `finish` the lead goes to `Privateer.finish` as one more figure. The road has to be wide enough at the start for two.

## Not there

A door in another colour is told, not seen. There is no fuel, no insurance and no skipping of weeks.
