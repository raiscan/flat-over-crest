# The world on the workbench

Go through Race and Career with the grown-up career on. The brass labels belong to the model railway club. They have made the village to scale. Everything else had to fit round it.

## From the programme to a door

The first line opens the cheapest live advert, the next test, a job the car needs or an event that can be entered. A sprint fills the gap before the first rally. A short landing can point the way to the tuning shop or fresh tyres. The map knows what a guard and the entry will cost together. When the tin runs low it finds a paying drive. Below it come the weekend, home, the last four entries in the bank book and a directory of cups, circuits and works. Start over is still the last, quiet line and has the same second question. The album and the accounts have a door here and another under the bottom shelf of the cabinet.

- Up and Down read the programme. OK goes straight there. On the date, Left and Right turn through the four weekends. Looking ahead never spends a week.
- Right from a place, or Explore, brings the camera down to it. Move in four directions. OK takes the door on the card. Back, or the arrow at the top of the ticket, shows the whole map with the same place marked in the programme. Back again goes to Race.
- With a mouse or a finger, choose a label or a building and press the button on the ticket. Pressing a marked door again also goes in. The headings at the top are buttons too.
- One shoulder, then a direction or OK, takes you straight to a page or the job card. The signs come up the moment the first button is pressed. Back folds the sign away.

| Shoulder | Left | Up | OK | Right | Down |
| --- | --- | --- | --- | --- | --- |
| Car, Q or LB | Dealers | Tuning | Garage | Service | Set-up |
| Club, E or RB | Paper | Licences | Calendar | Cups | Bank |

Service opens the garage at the worst known fault, or the first sign of wear, or the ramp. The tuning shop has all the parts. At the dealers, the shoulders change between new and second-hand cars. Back from the counter takes you to the map, where the signposts work again. The start line, service, album and house clearance keep their pages to themselves. Back from an adjustment on the way to the start line leads there again. Leaving for some other business ends that visit.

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

`src/shared/privateer/world.ts` gives both the drawing and the controls their positions. `sites` puts the flags at the first roads of the weekend, a dealer at each maker's home and a door at each ordinary circuit. A meeting takes the place of its own circuit door. The nearest door within a cone wins a direction, with a penalty for crossing the line of travel. Reversing the last move goes back through the same gap.

The programme works on its own. Only the map asks `World` for the model. The guest scene in `src/gfx/atlas` has its own sky, lamp and camera. It makes the plaster in strips, then adds the woods and landmarks a place at a time.

The club drew the waterline by hand in `coast.ts`. A second outline inside the first cuts a lake. Distance to the nearest shore gives the depth under the varnish. The mountains rise in a chain across the same cast, with a pass above the village and a river down each side of the plain. A new land needs a stop in `ways.ts` and a road or a ferry to a neighbour. Paint follows those lines, and so does the red wool, in stage order. The weekend changes the pins. Stavewick is the old port of the two works, still called `mainland` in the makers’ list.

The vertex shader takes the train round the village and up onto the viaduct. While the camera moves it returns the projection to the labels, so a second turn can begin half-way through the first. Low quality uses fewer pieces and omits the hanging clouds and lens blur. A lost context leaves the books usable and prevents the starter taking a fee until the game is reloaded.
