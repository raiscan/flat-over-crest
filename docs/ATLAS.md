# The world on the workbench

Go through Race and Career with the grown-up career on. The brass labels belong to the model railway club. They have made the village to scale. Everything else had to fit round it.

## From the programme to a door

The first line opens the cheapest live advert, the next test, a job the car needs or an event that can be entered. A sprint fills the gap before the first rally. A short landing can point the way to the tuning shop or fresh tyres. The map knows what a guard and the entry will cost together. When the tin runs low it finds a paying drive. Below it come the weekend, home, the last four entries in the bank book and a directory of cups, circuits and works. Start over is still the last, quiet line and has the same second question. The album and the accounts have a door here and another under the bottom shelf of the cabinet.

- Up and Down read the programme. OK goes straight there. On the date, Left and Right turn through the four weekends. Looking ahead never spends a week.
- Dust Run has a line in the programme when it comes round. The motor club takes entries on the calendar. The desert is off the edge of the map. A Novice can read the card there and see what opens the Club class.
- "Explore the map", a row of the programme, brings the camera down to the last place one has looked at. Move in four directions. OK takes the door on the card. Back, or the arrow at the top of the ticket, shows the whole map with the same place marked in the programme. Back again goes to Race. Nobody needs the walk: every door is in the programme too.
- With a mouse or a finger, choose a label or a building and press the button on the ticket. Pressing a marked door again also goes in.
- The garage opens at the job card when there is something on it: the worst known fault, or the first sign of wear.

## Finding one's way

Every page works in the same way, and nothing is behind a key that is not on the screen.

- **Along the top** are the ten headings: Map, Calendar, Licences, Cups | Garage, Tuning, Set-up | Dealers, Paper | Bank. The shoulders (Q and E) go to the one before or after, round and round, from every page and out of every card. They do nothing else in this career. The heading one is on has a light field. Yellow is the marker, and there is only one.
- **Down the left** is one list, in the same place and as wide on every page (`--list`). Up and Down move the marker, and what it stands on shows beside it at once. Left and Right change the value of that row, and only that: little arrows stand beside it. In Tuning and at the dealers the value is the part or the car, on a strip along the foot with the arrows at its ends.
- **OK** goes over to the card, or does the one thing there is. In the card Left and Right walk along the buttons and Up and Down read on. Back leads to the list, from the list to the map, from the map to Race.
- **At the foot** stands what every key does here, always in the same order: move, change, do, back, page. `foot` in `kit.ts` makes that line, so no page can have an order of its own.
- Every page remembers the row one was on. A new week opens the paper, the calendar and the licences where it makes sense.

At the dealers the first row changes between new and second-hand cars, below it stand the makers. OK on a car opens the list of that car: the particulars, the paint, a comparison, the test drive, the part exchange, the bill. The calendar has the weekend in its first row. The paper has the cars in short in its list, and the pencil goes round the advert that belongs to the row. The cabinet lights up the cup, and the bank its week.

The marker is a full yellow field, and there is only one: a row, or a button on the card. While it is on the card, the row it came from is dark gold and the card has a bright upper edge. A single button with a yellow outline is one that OK presses from the list. On the map the recommended step stands under "Next step" in a gold frame, wherever the marker is.

**Nothing is bought by a second press.** After something has been done, the marker is back in the list, and until it is moved the next OK only goes to the button and lights it up (`Card.into` in `kit.ts`). In Tuning and in the paper OK never does more than that. A button that asks once more (`sure`) is never pressed from the list either: a car is bought, sold or given up on a button that has lit up first, and then it asks. Turning a value costs nothing, on any page. The question is taken back by Back, or as soon as the marker moves.

On the Dust Run card the eight stages read down the two columns. In camp, choose the way out to see them again. The stages behind have times, the next one is marked and those ahead still have distances. The first press lights up the button for payment, a job or leaving camp. The next press does it. A job that makes one late asks once more. Back from camp leads to the map. The first line takes one straight back to camp.

The start line, service, album and house clearance keep the screen to themselves, without the headings, and follow the same rules. Back from an adjustment on the way to the start line leads there again. Leaving for some other business ends that visit.

## Who lends the club a road

The cabinet has three shelves. The old five class rallies keep their prizes, signatures and cups. A rally in a middle class can fall on the same day as two others every time it is held. In that case its cup offers to put it on the calendar in the place of the smaller rally. This is for its next date only. The top class keeps its place. The usual programme can be put back on the calendar before paying.

There are twelve local cups. Choose one by its little clubhouse or from the cabinet. “Hold the sprint here” takes the road offered by this club for this week's sprint. The calendar shows the entry and has a line to put the original road back. The usual class, conditions, entry, prize money and one-week cost stand. The club lends its fastest driver as well. Taking any other event through to the end lets the invitation lapse.

- Finish three sprints at the same club, in any weeks. Take one road, then the other, then return to the first. On Tarrick Island there is one long lap each time and the second is in the evening.
- The six circuits share the Joker. Three finals make a season, wherever they are held. A heat settles the starting grid only.
- Score 10, 7, 5, 4, 3, 2, 1 or 0 from first to last. Rallycross stops at fifth. A missing driver scores nothing. Equal scores go to the better finish in the last round, then the round before.
- The result stays on the shelf until the first finish of another season. Win once and a gold cup stands on the model for good. A cup adds no money or licence requirement.

## What is kept

The key is still `foc.v1.privateer`. An old book has an empty cabinet. The save holds an optional host (`club`), a class by request (`request`) and the local score sheets (`cabinet`). Each sheet holds at most three lists of driver numbers in finishing order, the best season and the number won. The player is −1. At local sprints the home driver takes the place of rival zero. At the circuits the regulars keep their numbers, including when they miss a meeting. A broken sheet loses its rounds and keeps a sound record of its wins.

The 22 ordinary local roads have times in `src/shared/privateer/pace.ts`. Regenerate them with the other times using `bun tools/privateer.ts --times`. The reference drivers did not finish the island in the time allowed. Its club starts with the island gold medal time and allows more time for the slower classes, as recorded in `paceFor`.

## Under the lid

`src/shared/privateer/world.ts` gives both the drawing and the controls their positions. `sites` puts the flags at the first roads of the weekend, a dealer at each maker's home and a door at each ordinary circuit. A meeting takes the place of its own circuit door. The old airfield lies on the plain behind the port (`RUNWAY`). It has a flag on the weekends when there are drag races and only a wind sock on the others. The nearest door within a cone wins a direction, with a penalty for crossing the line of travel. Reversing the last move goes back through the same gap.

The programme works on its own. Only the map asks `World` for the model. The guest scene in `src/gfx/atlas` has its own sky, lamp and camera. It makes the plaster in strips, then adds the woods and landmarks a place at a time.

The club drew the waterline by hand in `coast.ts`. A second outline inside the first cuts a lake. Distance to the nearest shore gives the depth under the varnish. The mountains rise in a chain across the same cast, with a pass above the village and a river down each side of the plain. A new land needs a stop in `ways.ts` and a road or a ferry to a neighbour. Paint follows those lines, and so does the red wool, in stage order. The weekend changes the pins. Stavewick is the old port of the two works, still called `mainland` in the makers’ list.

The vertex shader takes the train round the village and up onto the viaduct. While the camera moves it returns the projection to the labels, so a second turn can begin half-way through the first. Low quality uses fewer pieces and omits the hanging clouds and lens blur. A lost context leaves the books usable and prevents the starter taking a fee until the game is reloaded.
