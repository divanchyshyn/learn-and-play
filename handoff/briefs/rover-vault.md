# Piece 5: Roveren and Hvelvet (`claude/learning-rover-vault`), only `src/games/rover/`, `src/games/vault/` and their browser tests

**Roveren** (`src/games/rover/`). Two tries, and the help from `src/teach/`. A way chosen at random is right in 5 to 10 % of cases today: keep it at most 1 in 10.
- The first yards are smaller and have fewer ways, so that the sum, and not the way, is the exercise. Say what comes at which level.
- A miss: the rover stops where its battery is empty or has too much left, without a number. Then it goes back to the start, and the help shows the sum of the first part of the
  way the player chose, with the rest left to be added. The last miss: it drives one right way, with the running sum beside it.
- The way can be changed freely until "drive" is pressed.
- 10 is never one of the numbers on the ground.

**Hvelvet** (`src/games/vault/`). **Three** tries, because the lamps are part of the puzzle: each try says something about the code. After a try the lamps show which clues hold and which do not.
- Fewer and simpler clues at the first levels; the clues always leave exactly one code. Test that, over 1,000 seeds for each level, by going through every code.
- Clues use the skills of the player that are open (to 20, to 100, doubling, tables), and some are about the number itself: between 30 and 40, even or odd, the tens are one more than the ones,
  closer to 50 than to 20. They are short, and can be read aloud.
- The help after the second miss takes one clue and draws what it leaves over on a number line or in a hundred square. After the third the game goes through the clues, one by one, and crosses out until one is left.
- A blind first try: at most 1 in 50.
- `clicked`: working out a code takes time. State a sensible limit, and say how you chose it.

Keep what is enjoyable: the rover that drives in real dust, the heavy door that opens.
