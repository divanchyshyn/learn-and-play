# Piece 10: Signalmasten, `src/games/signals/` (topic for patterns)

**The scene.** A signal mast on the breakwater with a line of flags in the wind, the sea behind, and for the numbers a row of lamps or boards. Real cloth, rope and painted steel.
The flags are plain shapes and colours that can also be told apart without seeing colours (stripes, a cross, a square, a diagonal), not real signal flags with a meaning.

**The tasks**, chosen with `choosePractice` among the skills that are open:
- `repeat` (stage 1): a line that repeats: AB, AAB, ABB, ABC, AABB, ABBC. At least two whole rounds are shown, and the player hoists the next **three or four**, one by one, from a
  locker with all the flags of the pattern and one that does not belong. It may stop in the middle of a round. Later the gap is in the middle of the line.
- `fault` (2): one flag in the line is wrong. Press it and put the right one there. Two or more whole rounds on at least one side of the fault, so that there is only one answer. Test that.
- `skip2`, `skip5`, `skip10` (2): boards that count in 2s, 5s or 10s, from any start that fits the stage (4, 6, 8; 15, 20, 25; 30, 40; later 13, 23, 33), up and down. The player
  sets the next **two** numbers on wheels (tens and ones). No choices.
- `grow` (3): the step has to be found: 3, 7, 11; 2, 4, 8, 16; 1, 2, 4, 7 (the step grows by one). The next two numbers, or one in the middle and one at the end.

**A miss:** the flags that are wrong hang limp, or the board flickers and goes dark: it can be seen which, never what it should have been. The help: a bracket round one whole round of the pattern, and
for numbers the jumps between the boards drawn as arcs, with the first arc labelled. The last miss: the pattern is read aloud and hoisted flag by flag.

Each sign has a short name in both languages, used by the voice and the screen reader ("stripe, kryss, stripe, kryss").
