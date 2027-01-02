# Piece 4: Tallfiske, Brua and Catapulten (`claude/learning-sums`), only `src/games/fishing/`, `bridge/`, `catapult/` and their browser tests

Today these three are the same exercise: make a sum from what is there. They show 10 often, a blind pick is right 15 % of the time, a wrong one is free and says how much is missing. Make them
three different exercises, each with two tries and the help from `src/teach/`.

**All three**
- **10 is never one of the choices**, and no set of choices gives the answer away by its last digit: at least three of the choices share the last digit of an answer, or the sum
  of two others does. Wrong choices come from mistakes people make: one off, ten off, swapped digits, the sign mixed up. Test it over 1,000 seeds for each level, and measure how
  often a blind first try is right: at most 1 in 8 for picking two or more, and never more than 1 in 6. State the numbers.
- After a miss the scene shows the result (too short, hangs low, a gap), never with a number. What was right stays for the second try where that makes sense.

**Tallfiske** (`src/games/fishing/`). Three orders that are really different:
- "Fill up": a **sealed crate** hangs on the scale with its weight on it. It cannot be opened or taken down. Catch what is missing. So nothing can be emptied out to start from zero.
- "Too much": the hold is closed, nothing more can be caught. Only take off, until it is right. What is taken off is right in one or a few ways.
- **New, `balance20`:** a beam scale with two sides, 8 + ? = 5 + 6. The beam must be level. The help shows both sides as bars. After that also with two sides that both have a gap, if it stays clear.
- The free order from today (catch to the sum) stays, without 10.

**Brua** (`src/games/bridge/`). Beams of given lengths over a gap. Sometimes one beam is fixed already, sometimes two of the same length are asked for (a table: 3 beams of 6), sometimes one beam is
too long and has to be cut (minus). The train or the truck still crosses, and it is still a real bridge.

**Catapulten** (`src/games/catapult/`). Keeps its shots with sums. **New: a range with a line that shows only its two ends**, 0 and 20 or 0 and 100 (`line20`, `line100`): "hit 37" by placing the aim on the
line. Close is right: within 1 on the line to 20, and within 5, later 4, on the line to 100. After a miss the stone lies where it landed, without a number; the help marks the middle (50), then the
quarters. The last miss shows the tens coming up one by one. Blind hit: say what it is, and keep it at most 1 in 8.

Do the games one by one, each in its own commits. Keep what is enjoyable: fish that swim and are hauled up, the train, the shot that flies and lands.
