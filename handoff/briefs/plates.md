# Piece 8: Platene, `src/games/plates/` (topic for shapes)

**The scene.** The yard: the side of a steel hull with a hole cut out, welding marks, primer, rivets, and a rack with steel plates. The player picks a plate, turns it and
flips it, and puts it in place, where it snaps to a grid. When the patch is right, a seam of sparks runs round it and it is painted over. Real steel, real light.

**The tasks**, chosen with `choosePractice` among the skills that are open:
- `shapes` (stage 1): "En trekant" / "A triangle", "fire like lange sider" / "four sides of the same length", "ingen hjørner" / "no corners". The plates lie turned and in different sizes,
  also long thin triangles and squares standing on a corner, because a shape is still itself when it is turned. Put **all** that fit, and only those, in the crate. So it is
  never a choice of one among four: with 6 to 8 plates and 2 to 4 that fit, a blind try is right far less than 1 time in 10.
- `compose` (1): fill a shape with some of the plates in the rack (half-square triangles, squares, rectangles, later parallelograms and trapezoids). Every solution that fills it
  exactly is right, also one you did not think of. Starts with 2 plates in the hole and grows to 5. There are always plates too many.
- `mirror` (2): one half of a hull seen from the front, or a propeller or a wheelhouse window, and a line: build the other half on the grid, square by square or with plates.
  First an upright line, later a level one.
- `parts` (2): paint a half, a quarter, three quarters of a plate that is divided in equal parts: 2, 4, 8, and 3 and 6. The parts need not be side by side.
  Also plates where the lines are not equal parts, and the question is which one is really divided in halves. Words first, then ½ and ¼.
- `area` (3): a hole drawn on the grid: how many squares of plate are needed? Build the number with rows and columns: the player drags out a rectangle of the right size, or for
  an L-shape two. The number is shown only when it is right. Ask also the other way: "a plate with 12 squares, 3 high: how long?"

**A miss** shows what is there: a gap where light comes through, a plate that sticks out, a mirror picture that does not meet. The help: `shapes` draws the corners as dots on the plates
that were put there; `compose` puts one right plate in place; `mirror` draws the distance to the line for one row; `parts` shows the whole cut in its equal parts; `area` shows one row.

Turning and flipping: buttons of at least 44 px beside the plate, and keys. Dragging is never the only way: press a plate, then press the place.
Generate by cutting a shape into known plates, so that a solution always exists, and check by covering squares and half-squares exactly.
