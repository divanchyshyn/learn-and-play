# Piece 9: Stabelen, `src/games/stack/` (topic for building)

**The scene.** The container area of the harbour: a gantry crane, asphalt with painted squares, real containers with corrugated sides and worn paint (containers of one square:
cubes, like real 10-foot ones, so that counting holds). The crane lifts each one into place when the player presses a square: on top of what stands there. One more press of a tool takes the top one
off. The player turns the view in quarter turns, and can see it from above.

**The tasks**, chosen with `choosePractice` among the skills that are open:
- `build` (stage 1): a drawing on the clipboard (the same stack drawn from one corner, as a clean line drawing on paper), build it. 3 to 8 containers on 3 × 3. In each drawing all can be seen or
  follow from what can be seen, and anything that gives the same drawing from that corner is right.
- `cubes` (2): a stack stands there, and some are hidden behind and below others. The ship takes them all: how many? The player sets the number on a counter of wheels (tens
  and ones), never picks from choices. The view cannot be turned at the first try; the help lifts the stack layer by layer. Nothing hangs in the air, and that is a
  rule the player can trust.
- `views` (3): three drawings: from the front, from the right side, and from above. Build a stack that gives all three. Every stack that does is right.
- `volume` (4): a container ship's hold, 4 long, 3 wide and 2 high: how many go in? One row, one layer and one column are filled. The number on the counter.

**A miss** shows the real thing beside the drawing: `build` and `views`: the drawing of what the player built is laid over the one asked for, and what differs is hatched, without saying how many.
`cubes`, `volume`: the ship leaves with some left over, or with empty places. The help: `build` shows the lowest layer as a plan with its squares; `cubes` takes the layers apart beside each other;
`views` marks the heights along one side; `volume` shows one layer as rows.

Many equal containers are drawn as one instanced mesh. The line drawings are made by the same code from the same stack (SVG), so that they can never disagree with it.
