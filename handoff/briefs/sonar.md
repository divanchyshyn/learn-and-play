# Piece 7: Ekkoloddet, `src/games/sonar/` (topic for map and direction)

**The scene.** A survey boat on open water, its sea chart as a real, slightly worn chart on a table or screen on the bridge, and the sea floor below. The player
places the sonar on the chart; the boat goes there and lowers it, and the picture of the floor comes up line by line, like a real side-scan sonar: brown and amber,
grainy, with the wreck and its shadow when it is right (a fishing boat, an anchor, a plane, a cannon, containers, a car), and empty sand when it is not.
What has been found stays on the chart until the level is done.

**The tasks**, chosen with `choosePractice` among the skills that are open:
- `grid` (stage 1): "C4". A letter and a number, on a grid that grows from 5 × 5 to 8 × 8. In squares, as on a map.
- `steps` (2): from where the boat is, "3 øst, 2 nord" / "3 east, 2 north". A compass rose is always in view. Later three steps, or the way back.
- `distance` (3): pings from buoys: each says how many squares away the wreck is, along the grid (not across), and the numbers together leave one square. Two or
  three of them. The first clue is always small enough to be counted on the chart.
- `axes` (3): (x, y) on the crossings of the lines, from 0. In the help the x is drawn first along the bottom and then the y up.

**A miss.** The sonar shows empty sand there. Never how far off. The help: `grid` lights the column but not the row; `steps` draws the first leg and stops;
`distance` draws every square that fits the first clue; `axes` draws the line along x. Swapped (x, y) or letter and number: the help draws the way the player's
own answer was read, so that the mistake is seen. The last miss: the boat goes the way, leg by leg, counting aloud.

**Blind hit:** under 1 in 20 on all grids. Presses outside sensible squares cost nothing if the chart is big; but one press is one answer only after
"lower the sonar" is pressed: placing and moving the marker is free.

The grid must be large enough for a thumb at 375 × 812 (at least 40 px for each square at 8 × 8 including the gap), so the chart takes the width of the screen.
